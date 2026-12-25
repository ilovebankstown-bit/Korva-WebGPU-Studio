#!/usr/bin/env python3
"""
Export a trained StudentVectorField checkpoint (EMA weights) to ONNX + .onnx.gz
and verify numerical parity with ONNX Runtime.
"""
from __future__ import annotations

import argparse
import gzip
from pathlib import Path

import numpy as np
import onnxruntime as ort
import torch

from student_model import PRESETS, StudentFlowStepWrapper, StudentVectorField, count_parameters


def main():
    ap = argparse.ArgumentParser(description="Export distilled KorvaTTS student to ONNX")
    ap.add_argument("--ckpt", type=Path, required=True, help="Path to best.pt or latest.pt")
    ap.add_argument("--out", type=Path, default=Path("distill/fusion17_student.onnx"))
    ap.add_argument("--opset", type=int, default=17)
    ap.add_argument("--gzip", action="store_true", help="Also write <out>.gz")
    args = ap.parse_args()

    ck = torch.load(args.ckpt, map_location="cpu", weights_only=False)
    preset = ck.get("preset", "small")
    model = StudentVectorField(PRESETS[preset]).eval()
    model.load_state_dict(ck["ema"])
    wrapper = StudentFlowStepWrapper(model).eval()
    print(f"[export] preset={preset} params={count_parameters(model)/1e6:.2f}M epoch={ck.get('epoch')}")

    T_lat, T_text = 48, 32
    dummy = (
        torch.randn(1, 144, T_lat),
        torch.randn(1, 256, T_text),
        torch.randn(1, 50, 256),
        torch.ones(1, 1, T_lat),
        torch.ones(1, 1, T_text),
        torch.tensor([0.0]),
        torch.tensor([3.0]),
    )
    input_names = [
        "noisy_latent",
        "text_emb",
        "style_ttl",
        "latent_mask",
        "text_mask",
        "current_step",
        "total_step",
    ]
    output_names = ["denoised_latent"]
    dynamic_axes = {
        "noisy_latent": {2: "T_lat"},
        "text_emb": {2: "T_text"},
        "style_ttl": {1: "T_ref"},
        "latent_mask": {2: "T_lat"},
        "text_mask": {2: "T_text"},
        "denoised_latent": {2: "T_lat"},
    }

    args.out.parent.mkdir(parents=True, exist_ok=True)
    torch.onnx.export(
        wrapper,
        dummy,
        str(args.out),
        input_names=input_names,
        output_names=output_names,
        dynamic_axes=dynamic_axes,
        opset_version=args.opset,
        do_constant_folding=True,
    )

    # Verify parity with ONNX Runtime
    with torch.no_grad():
        ref = wrapper(*dummy).numpy()
    sess = ort.InferenceSession(str(args.out), providers=["CPUExecutionProvider"])
    got = sess.run(None, {k: v.numpy() for k, v in zip(input_names, dummy)})[0]
    max_diff = float(np.max(np.abs(ref - got)))
    size_mb = args.out.stat().st_size / (1024 * 1024)
    print(f"[export] saved {args.out} ({size_mb:.2f} MB FP32) | ORT max_abs_diff={max_diff:.2e}")

    if args.gzip:
        gz_path = Path(str(args.out) + ".gz")
        gz_path.write_bytes(gzip.compress(args.out.read_bytes(), compresslevel=6))
        print(f"[export] saved {gz_path} ({gz_path.stat().st_size / (1024 * 1024):.2f} MB gzip)")


if __name__ == "__main__":
    main()
