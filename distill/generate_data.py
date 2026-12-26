#!/usr/bin/env python3
"""
Generate Rectified Flow distillation pairs (z0 -> x1_teacher) from KorvaTTS.

Works both locally (CPU / GTX 1050 Ti) and on Kaggle/Colab (CUDA T4 / P100).
Supports reading either uncompressed .onnx (Korva-2.5) or .onnx.gz (Korva-2.7).
"""
from __future__ import annotations

import argparse
import gzip
import json
import os
import re
import time
import unicodedata
from pathlib import Path
from typing import List, Tuple

import numpy as np
try:
    import torch as _torch
    _tlib = os.path.join(os.path.dirname(_torch.__file__), "lib")
    if os.path.isdir(_tlib):
        os.environ["PATH"] = _tlib + os.pathsep + os.environ.get("PATH", "")
        if hasattr(os, "add_dll_directory"):
            os.add_dll_directory(_tlib)
except Exception:
    pass
import onnxruntime as ort


SAMPLE_VI_TEXTS = [
    "Xin chào, đây là hệ thống tổng hợp giọng nói tiếng Việt chạy hoàn toàn trên trình duyệt.",
    "Hôm nay trời nắng đẹp, nhiệt độ khoảng hai mươi tám độ C ở thành phố Hồ Chí Minh.",
    "Trí tuệ nhân tạo và WebGPU giúp mô hình chạy nhanh gấp mười lần ngay trên thiết bị cá nhân.",
    "Dây câu này giữ được khoảng chín mươi lăm đến chín mươi tám phần trăm độ bền.",
    "Một hai ba bốn năm sáu bảy tám chín mười, kiểm tra tốc độ đọc số tự nhiên.",
    "Công nghệ flow matching kết hợp với vocoder bốn mươi bốn chấm một kilohertz cho âm thanh sắc nét.",
    "Bạn có thể sử dụng Python, PyTorch và ONNX Runtime để huấn luyện mô hình nhỏ gọn hơn.",
    "Sáng nay tôi uống một ly cà phê sữa đá trước khi bắt đầu buổi họp trực tuyến.",
]


def load_onnx_bytes(onnx_dir: Path, name: str) -> bytes:
    raw = onnx_dir / f"{name}.onnx"
    if raw.exists():
        return raw.read_bytes()
    gz = onnx_dir / f"{name}.onnx.gz"
    if gz.exists():
        return gzip.decompress(gz.read_bytes())
    raise FileNotFoundError(f"Could not find {raw} or {gz}")


def make_session(model_bytes: bytes, use_cuda: bool) -> ort.InferenceSession:
    opts = ort.SessionOptions()
    opts.graph_optimization_level = ort.GraphOptimizationLevel.ORT_ENABLE_ALL
    opts.log_severity_level = 3
    providers = ["CUDAExecutionProvider", "CPUExecutionProvider"] if use_cuda else ["CPUExecutionProvider"]
    return ort.InferenceSession(model_bytes, sess_options=opts, providers=providers)


def load_voice_styles(voice_dir: Path) -> List[Tuple[str, np.ndarray, np.ndarray]]:
    voices = []
    # Prefer compact FP16 .bin (Korva-2.7), fall back to .json (Korva-2.5)
    bin_files = sorted(voice_dir.glob("*.bin"))
    if bin_files:
        for p in bin_files:
            f16 = np.fromfile(p, dtype=np.float16).astype(np.float32)
            if f16.size != 12928:
                continue
            style_ttl = f16[:12800].reshape(1, 50, 256)
            style_dp = f16[12800:12928].reshape(1, 8, 16)
            voices.append((p.stem, style_ttl, style_dp))
        return voices

    for p in sorted(voice_dir.glob("*.json")):
        d = json.loads(p.read_text(encoding="utf-8"))
        ttl = np.asarray(d["style_ttl"]["data"], dtype=np.float32).reshape(d["style_ttl"]["dims"])
        dp = np.asarray(d["style_dp"]["data"], dtype=np.float32).reshape(d["style_dp"]["dims"])
        voices.append((p.stem, ttl, dp))
    return voices


def normalize_text(text: str, lang: str = "vi") -> str:
    s = unicodedata.normalize("NFKD", text)
    s = re.sub(r"[–‑—]", "-", s)
    s = re.sub(r"[“”]", '"', s)
    s = re.sub(r"[‘’´`]", "'", s)
    s = re.sub(r"[_\[\]|/#→←]", " ", s)
    s = re.sub(r"[♥☆♡©\\]", "", s)
    s = s.replace("@", " at ")
    s = re.sub(r" ([,.!?;:'])", r"\1", s)
    s = re.sub(r"\s+", " ", s).strip()
    if not s:
        return ""
    if not re.search(r"[.!?;:,'\"\)\]}…]$", s):
        s += "."
    return f"<{lang}>{s}</{lang}>"


def encode_text(text: str, table: List[int], lang: str = "vi") -> np.ndarray:
    norm = normalize_text(text, lang)
    if not norm:
        return np.zeros((0,), dtype=np.int64)
    ids = []
    tlen = len(table)
    for ch in norm:
        cp = ord(ch)
        if cp < tlen and table[cp] >= 0:
            ids.append(table[cp])
    return np.asarray(ids, dtype=np.int64)


class KorvaTeacher:
    def __init__(self, model_dir: Path, use_cuda: bool = True):
        onnx_dir = model_dir / "onnx"
        self.cfg = json.loads((onnx_dir / "tts.json").read_text(encoding="utf-8"))
        self.table = json.loads((onnx_dir / "unicode_indexer.json").read_text(encoding="utf-8"))
        self.sr = int(self.cfg["ae"]["sample_rate"])
        self.base_chunk = int(self.cfg["ae"]["base_chunk_size"])
        self.k = int(self.cfg["ttl"]["chunk_compress_factor"])
        self.d = int(self.cfg["ttl"]["latent_dim"]) * self.k  # 24 * 6 = 144

        self.dp = make_session(load_onnx_bytes(onnx_dir, "duration_predictor"), use_cuda=False)
        self.te = make_session(load_onnx_bytes(onnx_dir, "text_encoder"), use_cuda=False)
        self.cond = make_session(load_onnx_bytes(onnx_dir, "condition"), use_cuda=use_cuda)
        self.flow = make_session(load_onnx_bytes(onnx_dir, "fusion17"), use_cuda=use_cuda)
        self.voices = load_voice_styles(model_dir / "voice_styles")
        if not self.voices:
            raise RuntimeError(f"No voice styles found in {model_dir / 'voice_styles'}")

    def run_utterance(
        self,
        text: str,
        voice_idx: int,
        rng: np.random.Generator,
        steps: int = 5,
        speed: float = 1.0,
        lang: str = "vi",
        max_lat: int = 240,
    ):
        ids = encode_text(text, self.table, lang=lang)
        if ids.size < 4:
            return None

        _, style_ttl, style_dp = self.voices[voice_idx]
        text_ids = ids[None, :]
        text_mask = np.ones((1, 1, ids.size), dtype=np.float32)

        dur = float(self.dp.run(None, {"text_ids": text_ids, "text_mask": text_mask, "style_dp": style_dp})[0][0])
        sec = dur / speed
        if not (0.4 <= sec <= 15.0):
            return None

        n_lat = int(np.ceil(np.floor(sec * self.sr) / (self.base_chunk * self.k)))
        if n_lat < 4 or n_lat > max_lat:
            return None

        text_emb = self.te.run(None, {"text_ids": text_ids, "text_mask": text_mask, "style_ttl": style_ttl})[0]
        cond_outs = self.cond.run(None, {"text_emb": text_emb, "style_ttl": style_ttl})
        cond_names = [o.name for o in self.cond.get_outputs()]
        projected = dict(zip(cond_names, cond_outs))

        z0 = rng.standard_normal((1, self.d, n_lat)).astype(np.float32)
        latent_mask = np.ones((1, 1, n_lat), dtype=np.float32)
        total_step = np.asarray([float(steps)], dtype=np.float32)

        z = z0
        feed = {
            **projected,
            "text_emb": text_emb,
            "style_ttl": style_ttl,
            "text_mask": text_mask,
            "latent_mask": latent_mask,
            "total_step": total_step,
        }
        for i in range(steps):
            feed["noisy_latent"] = z
            feed["current_step"] = np.asarray([float(i)], dtype=np.float32)
            z = self.flow.run(None, feed)[0]

        if not np.isfinite(z).all():
            return None

        return {
            "text_emb": text_emb[0].astype(np.float16),   # [256, T_text]
            "voice_idx": np.int16(voice_idx),
            "z0": z0[0].astype(np.float16),               # [144, T_lat]
            "x1": z[0].astype(np.float16),                # [144, T_lat]
            "sec": np.float32(sec),
        }


def load_corpus(corpus_path: Path | None, limit: int) -> List[str]:
    if corpus_path is None:
        return (SAMPLE_VI_TEXTS * ((limit // len(SAMPLE_VI_TEXTS)) + 1))[:limit]
    lines = []
    with corpus_path.open("r", encoding="utf-8") as f:
        for line in f:
            s = line.strip()
            if 15 <= len(s) <= 180:
                lines.append(s)
                if len(lines) >= limit:
                    break
    return lines


def save_shard(path: Path, items: List[dict]) -> None:
    payload = {}
    for i, it in enumerate(items):
        payload[f"te_{i}"] = it["text_emb"]
        payload[f"z0_{i}"] = it["z0"]
        payload[f"x1_{i}"] = it["x1"]
    payload["voice_idx"] = np.asarray([it["voice_idx"] for it in items], dtype=np.int16)
    payload["sec"] = np.asarray([it["sec"] for it in items], dtype=np.float32)
    payload["count"] = np.int32(len(items))
    np.savez(path, **payload)


def main():
    ap = argparse.ArgumentParser(description="Generate teacher latent pairs for KorvaTTS distillation")
    ap.add_argument("--model-dir", type=Path, default=Path("Korva-2.5"), help="Path to Korva-2.5 or Korva-2.7")
    ap.add_argument("--corpus", type=Path, default=None, help="UTF-8 text file (one sentence per line)")
    ap.add_argument("--out-dir", type=Path, default=Path("distill/data"), help="Output shard directory")
    ap.add_argument("--num-samples", type=int, default=20000, help="Total utterances to generate")
    ap.add_argument("--shard-size", type=int, default=256, help="Utterances per .npz shard")
    ap.add_argument("--steps", type=int, default=5, help="Teacher Euler steps (default 5)")
    ap.add_argument("--seed", type=int, default=42)
    ap.add_argument("--cpu", action="store_true", help="Force CPU execution")
    args = ap.parse_args()

    use_cuda = (not args.cpu) and ("CUDAExecutionProvider" in ort.get_available_providers())
    print(f"[gen] model_dir={args.model_dir} cuda={use_cuda} providers={ort.get_available_providers()}")
    teacher = KorvaTeacher(args.model_dir, use_cuda=use_cuda)

    args.out_dir.mkdir(parents=True, exist_ok=True)
    # Save voice bank once so shards don't duplicate [50, 256] style_ttl tensors
    voice_bank = np.stack([v[1][0] for v in teacher.voices], axis=0).astype(np.float16)  # [V, 50, 256]
    voice_names = [v[0] for v in teacher.voices]
    np.savez(args.out_dir / "voices.npz", style_ttl=voice_bank, names=np.asarray(voice_names))

    texts = load_corpus(args.corpus, args.num_samples)
    if not texts:
        raise RuntimeError("No valid lines in corpus.")
    print(f"[gen] loaded {len(texts)} prompts, {len(teacher.voices)} voices, shard_size={args.shard_size}")

    rng = np.random.default_rng(args.seed)
    n_shards = (len(texts) + args.shard_size - 1) // args.shard_size
    t0 = time.perf_counter()
    total_done = 0
    total_audio_sec = 0.0

    for s_idx in range(n_shards):
        shard_path = args.out_dir / f"shard_{s_idx:04d}.npz"
        if shard_path.exists():
            print(f"[gen] skip existing {shard_path.name}")
            continue
        batch_texts = texts[s_idx * args.shard_size : (s_idx + 1) * args.shard_size]
        items = []
        for k_i, txt in enumerate(batch_texts):
            v_idx = (s_idx * args.shard_size + k_i) % len(teacher.voices)
            speed = float(rng.uniform(0.92, 1.08))
            rec = teacher.run_utterance(txt, v_idx, rng, steps=args.steps, speed=speed)
            if rec is not None:
                items.append(rec)
                total_audio_sec += float(rec["sec"])
        if items:
            save_shard(shard_path, items)
            total_done += len(items)
            dt = time.perf_counter() - t0
            rtf = total_audio_sec / max(dt, 1e-6)
            print(
                f"[gen] saved {shard_path.name} ({len(items)} items) | "
                f"total={total_done} audio={total_audio_sec/60:.1f}m elapsed={dt:.1f}s ({rtf:.1f}x RT)"
            )


if __name__ == "__main__":
    main()
