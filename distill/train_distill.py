#!/usr/bin/env python3
"""
Rectified Flow distillation trainer for KorvaTTS StudentVectorField.

Designed for Kaggle Notebooks (2x T4 or 1x T4 / P100) and Google Colab:
- Mixed-precision FP16 training with GradScaler
- Automatic multi-GPU DataParallel when 2+ GPUs are visible
- Safe auto-checkpointing & resume across 12-hour Kaggle sessions
- Periodic WAV previews decoded through KorvaTTS vocoder.onnx
"""
from __future__ import annotations

import argparse
import copy
import gzip
import math
import time
import wave
from pathlib import Path
from typing import Dict, List

import numpy as np
import torch
import torch.nn as nn
import torch.nn.functional as F
from torch.utils.data import DataLoader, Dataset

from student_model import PRESETS, StudentVectorField, count_parameters


class LatentShardDataset(Dataset):
    """Loads sharded .npz teacher latent pairs into RAM (FP16 -> ~2-3 GB for 30k items)."""

    def __init__(self, data_dir: Path, max_shards: int = 0):
        voices_npz = np.load(data_dir / "voices.npz")
        self.voice_bank = voices_npz["style_ttl"]  # [V, 50, 256] fp16

        shard_paths = sorted(data_dir.glob("shard_*.npz"))
        if max_shards > 0:
            shard_paths = shard_paths[:max_shards]
        if not shard_paths:
            raise FileNotFoundError(f"No shard_*.npz found in {data_dir}")

        self.items: List[Dict[str, np.ndarray | int]] = []
        for sp in shard_paths:
            z = np.load(sp)
            cnt = int(z["count"])
            v_idx = z["voice_idx"]
            for i in range(cnt):
                self.items.append({
                    "te": z[f"te_{i}"],
                    "z0": z[f"z0_{i}"],
                    "x1": z[f"x1_{i}"],
                    "v": int(v_idx[i]),
                })

    def __len__(self) -> int:
        return len(self.items)

    def __getitem__(self, idx: int):
        it = self.items[idx]
        return it["te"], self.voice_bank[it["v"]], it["z0"], it["x1"]


def collate_latents(batch):
    B = len(batch)
    max_t = max(b[0].shape[1] for b in batch)
    max_l = max(b[2].shape[1] for b in batch)

    te = torch.zeros((B, 256, max_t), dtype=torch.float32)
    style = torch.zeros((B, 50, 256), dtype=torch.float32)
    z0 = torch.zeros((B, 144, max_l), dtype=torch.float32)
    x1 = torch.zeros((B, 144, max_l), dtype=torch.float32)
    t_mask = torch.zeros((B, 1, max_t), dtype=torch.float32)
    l_mask = torch.zeros((B, 1, max_l), dtype=torch.float32)

    for i, (b_te, b_st, b_z0, b_x1) in enumerate(batch):
        lt, ll = b_te.shape[1], b_z0.shape[1]
        te[i, :, :lt] = torch.from_numpy(b_te.astype(np.float32))
        style[i] = torch.from_numpy(b_st.astype(np.float32))
        z0[i, :, :ll] = torch.from_numpy(b_z0.astype(np.float32))
        x1[i, :, :ll] = torch.from_numpy(b_x1.astype(np.float32))
        t_mask[i, 0, :lt] = 1.0
        l_mask[i, 0, :ll] = 1.0

    return te, style, z0, x1, t_mask, l_mask


def sample_timesteps(batch_size: int, device: torch.device) -> torch.Tensor:
    # 75% logit-normal (focus on informative mid-steps) + 25% uniform [0, 1] (sharp endpoints)
    u = torch.rand(batch_size, device=device)
    ln = torch.sigmoid(torch.randn(batch_size, device=device))
    pick = (torch.rand(batch_size, device=device) < 0.75).float()
    return pick * ln + (1.0 - pick) * u


@torch.no_grad()
def update_ema(ema_model: nn.Module, model: nn.Module, decay: float) -> None:
    src = model.module if isinstance(model, nn.DataParallel) else model
    for p_ema, p in zip(ema_model.parameters(), src.parameters()):
        p_ema.mul_(decay).add_(p.data, alpha=1.0 - decay)


def save_wav(path: Path, pcm: np.ndarray, sr: int = 44100) -> None:
    pcm = np.clip(pcm, -1.0, 1.0)
    pcm16 = (pcm * 32767.0).astype(np.int16)
    with wave.open(str(path), "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sr)
        wf.writeframes(pcm16.tobytes())


@torch.no_grad()
def render_eval_samples(
    ema_model: StudentVectorField,
    sample_batch,
    vocoder_path: Path | None,
    out_dir: Path,
    epoch: int,
    device: torch.device,
) -> Dict[str, float]:
    ema_model.eval()
    te, style, z0, x1, t_mask, l_mask = [x[:1].to(device) for x in sample_batch]
    metrics = {}

    voc_sess = None
    if vocoder_path is not None and vocoder_path.exists():
        import onnxruntime as ort
        raw = gzip.decompress(vocoder_path.read_bytes()) if vocoder_path.suffix == ".gz" else vocoder_path.read_bytes()
        voc_sess = ort.InferenceSession(raw, providers=["CPUExecutionProvider"])

    for steps in (2, 3, 5):
        z = z0.clone()
        dt = 1.0 / steps
        for i in range(steps):
            t = torch.full((1,), i * dt, device=device)
            v = ema_model(z, te, style, l_mask, t_mask, t)
            z = (z + v * dt) * l_mask

        l1 = float((z - x1).abs().sum() / (l_mask.sum() * 144.0))
        metrics[f"l1_{steps}step"] = l1

        if voc_sess is not None:
            wav = voc_sess.run(None, {"latent": z.cpu().numpy().astype(np.float32)})[0][0]
            save_wav(out_dir / f"ep{epoch:04d}_{steps}step.wav", wav)

    if voc_sess is not None and not (out_dir / "teacher_ref.wav").exists():
        wav_ref = voc_sess.run(None, {"latent": x1.cpu().numpy().astype(np.float32)})[0][0]
        save_wav(out_dir / "teacher_ref.wav", wav_ref)

    return metrics


def main():
    ap = argparse.ArgumentParser(description="Train distilled KorvaTTS StudentVectorField")
    ap.add_argument("--data-dir", type=Path, default=Path("distill/data"))
    ap.add_argument("--out-dir", type=Path, default=Path("distill/runs/small"))
    ap.add_argument("--preset", choices=list(PRESETS.keys()), default="small")
    ap.add_argument("--epochs", type=int, default=120)
    ap.add_argument("--batch-size", type=int, default=32)
    ap.add_argument("--grad-accum", type=int, default=1, help="Gradient accumulation steps")
    ap.add_argument("--lr", type=float, default=5e-4)
    ap.add_argument("--ema-decay", type=float, default=0.998)
    ap.add_argument("--num-workers", type=int, default=2)
    ap.add_argument("--eval-every", type=int, default=10)
    ap.add_argument("--vocoder", type=Path, default=Path("Korva-2.7/onnx/vocoder.onnx.gz"))
    ap.add_argument("--resume", action="store_true", help="Resume from out-dir/latest.pt if present")
    ap.add_argument("--max-shards", type=int, default=0, help="Limit shards for quick debug runs")
    args = ap.parse_args()

    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    use_amp = device.type == "cuda"
    args.out_dir.mkdir(parents=True, exist_ok=True)
    eval_dir = args.out_dir / "samples"
    eval_dir.mkdir(exist_ok=True)

    ds = LatentShardDataset(args.data_dir, max_shards=args.max_shards)
    n_val = max(1, min(256, int(len(ds) * 0.02)))
    n_train = len(ds) - n_val
    train_ds, val_ds = torch.utils.data.random_split(
        ds, [n_train, n_val], generator=torch.Generator().manual_seed(42)
    )
    train_loader = DataLoader(
        train_ds, batch_size=args.batch_size, shuffle=True,
        num_workers=args.num_workers, pin_memory=use_amp, collate_fn=collate_latents, drop_last=True,
    )
    val_loader = DataLoader(
        val_ds, batch_size=min(args.batch_size, n_val), shuffle=False,
        num_workers=0, collate_fn=collate_latents,
    )

    cfg = PRESETS[args.preset]
    base_model = StudentVectorField(cfg).to(device)
    ema_model = copy.deepcopy(base_model).to(device)
    print(f"[train] preset={args.preset} params={count_parameters(base_model)/1e6:.2f}M "
          f"device={device} gpus={torch.cuda.device_count()} train={n_train} val={n_val}")

    model: nn.Module = nn.DataParallel(base_model) if torch.cuda.device_count() > 1 else base_model
    opt = torch.optim.AdamW(model.parameters(), lr=args.lr, betas=(0.9, 0.98), weight_decay=1e-2)
    scaler = torch.amp.GradScaler("cuda", enabled=use_amp)

    steps_per_epoch = max(1, len(train_loader) // max(1, args.grad_accum))
    total_steps = max(1, args.epochs * steps_per_epoch)
    warmup_steps = min(500, total_steps // 10)

    def lr_lambda(step: int) -> float:
        if step < warmup_steps:
            return float(step + 1) / float(max(1, warmup_steps))
        prog = (step - warmup_steps) / float(max(1, total_steps - warmup_steps))
        return 0.05 + 0.95 * 0.5 * (1.0 + math.cos(math.pi * min(1.0, prog)))

    sched = torch.optim.lr_scheduler.LambdaLR(opt, lr_lambda)

    start_epoch = 1
    best_val = float("inf")
    global_step = 0
    latest_ckpt = args.out_dir / "latest.pt"
    if args.resume and latest_ckpt.exists():
        ck = torch.load(latest_ckpt, map_location=device, weights_only=False)
        base_model.load_state_dict(ck["model"])
        ema_model.load_state_dict(ck["ema"])
        opt.load_state_dict(ck["opt"])
        sched.load_state_dict(ck["sched"])
        start_epoch = ck["epoch"] + 1
        best_val = ck["best_val"]
        global_step = ck["global_step"]
        print(f"[train] resumed from epoch {ck['epoch']} (best_val={best_val:.4f})")

    val_preview_batch = next(iter(val_loader))

    for epoch in range(start_epoch, args.epochs + 1):
        t0 = time.perf_counter()
        model.train()
        train_loss_sum = 0.0
        n_batches = 0

        opt.zero_grad(set_to_none=True)
        accum = max(1, args.grad_accum)
        for b_idx, (te, style, z0, x1, t_mask, l_mask) in enumerate(train_loader):
            te = te.to(device, non_blocking=True)
            style = style.to(device, non_blocking=True)
            z0 = z0.to(device, non_blocking=True)
            x1 = x1.to(device, non_blocking=True)
            t_mask = t_mask.to(device, non_blocking=True)
            l_mask = l_mask.to(device, non_blocking=True)

            t = sample_timesteps(te.shape[0], device)
            zt = (1.0 - t[:, None, None]) * z0 + t[:, None, None] * x1
            v_target = x1 - z0

            with torch.amp.autocast("cuda", dtype=torch.float16, enabled=use_amp):
                v_pred = model(zt, te, style, l_mask, t_mask, t)
                diff = (v_pred - v_target) * l_mask
                denom = l_mask.sum() * 144.0 + 1e-6
                # Velocity L1 + MSE + endpoint x1 reconstruction L1 (reduces latent noise)
                x1_pred = zt + (1.0 - t[:, None, None]) * v_pred
                x1_l1 = ((x1_pred - x1) * l_mask).abs().sum() / denom
                loss = diff.abs().sum() / denom + 0.5 * (diff.pow(2).sum() / denom) + 0.25 * x1_l1

            scaler.scale(loss / accum).backward()
            train_loss_sum += float(loss.item())
            n_batches += 1

            if (b_idx + 1) % accum == 0 or (b_idx + 1) == len(train_loader):
                scaler.unscale_(opt)
                torch.nn.utils.clip_grad_norm_(model.parameters(), 1.0)
                scaler.step(opt)
                scaler.update()
                opt.zero_grad(set_to_none=True)
                sched.step()
                update_ema(ema_model, model, args.ema_decay)
                global_step += 1

        # Validation with EMA weights
        ema_model.eval()
        val_loss_sum = 0.0
        val_batches = 0
        with torch.no_grad():
            for te, style, z0, x1, t_mask, l_mask in val_loader:
                te, style, z0, x1, t_mask, l_mask = [x.to(device) for x in (te, style, z0, x1, t_mask, l_mask)]
                t = torch.full((te.shape[0],), 0.5, device=device)
                zt = 0.5 * (z0 + x1)
                v_pred = ema_model(zt, te, style, l_mask, t_mask, t)
                diff = (v_pred - (x1 - z0)) * l_mask
                denom = l_mask.sum() * 144.0 + 1e-6
                val_loss_sum += float((diff.abs().sum() / denom).item())
                val_batches += 1

        train_loss = train_loss_sum / max(1, n_batches)
        val_loss = val_loss_sum / max(1, val_batches)
        dt = time.perf_counter() - t0
        lr_now = sched.get_last_lr()[0]

        extra = ""
        if epoch == 1 or epoch % args.eval_every == 0 or epoch == args.epochs:
            m = render_eval_samples(ema_model, val_preview_batch, args.vocoder, eval_dir, epoch, device)
            extra = " | " + " ".join(f"{k}={v:.4f}" for k, v in m.items())

        print(f"ep {epoch:03d}/{args.epochs} | train={train_loss:.4f} val_l1={val_loss:.4f} lr={lr_now:.2e} {dt:.1f}s{extra}")

        state = {
            "preset": args.preset,
            "epoch": epoch,
            "global_step": global_step,
            "best_val": min(best_val, val_loss),
            "model": base_model.state_dict(),
            "ema": ema_model.state_dict(),
            "opt": opt.state_dict(),
            "sched": sched.state_dict(),
        }
        torch.save(state, latest_ckpt)
        if val_loss < best_val:
            best_val = val_loss
            torch.save(state, args.out_dir / "best.pt")


if __name__ == "__main__":
    main()
