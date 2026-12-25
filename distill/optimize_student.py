#!/usr/bin/env python3
"""
Optimize & quantize fusion17_student.onnx for Korva-2.7-Mini WebGPU shipping.

Applies WebGPU-safe Q8 MatMulNBits (zero shader-f16, compatible with Pascal
GTX 1050 Ti and Polaris RX 580 as well as modern GPUs) to all MatMul linear
layers, verifies numerical correlation vs FP32 in ONNX Runtime, and writes
a gzipped .onnx.gz artifact.
"""
from __future__ import annotations

import argparse
import gzip
from pathlib import Path

import numpy as np
import onnx
from onnx import TensorProto, helper, numpy_helper
import onnxruntime as ort


def quantize_matmul_q8(model: onnx.ModelProto, block_size: int = 32, min_elems: int = 4096):
    inits = {i.name: i for i in model.graph.initializer}
    used_counts = {}
    for n in model.graph.node:
        for inp in n.input:
            used_counts[inp] = used_counts.get(inp, 0) + 1

    new_nodes = []
    removed_inits = set()
    n_quant = 0

    for idx, node in enumerate(model.graph.node):
        if node.op_type == "MatMul" and node.input[1] in inits and used_counts.get(node.input[1], 0) == 1:
            w = numpy_helper.to_array(inits[node.input[1]])
            if w.ndim == 2 and w.dtype == np.float32 and w.size >= min_elems:
                K, N = w.shape
                # MatMulNBits expects B of shape [N, n_blocks, block_size] (8-bit symmetric -> uint8 with zp=128)
                n_blocks = (K + block_size - 1) // block_size
                pad_k = n_blocks * block_size - K
                wt = w.T  # [N, K]
                if pad_k > 0:
                    wt = np.pad(wt, ((0, 0), (0, pad_k)), mode="constant")
                blocks = wt.reshape(N, n_blocks, block_size)
                amax = np.max(np.abs(blocks), axis=-1)  # [N, n_blocks]
                scale = np.where(amax > 0, amax / 127.0, 1.0).astype(np.float32)
                q = np.clip(np.round(blocks / scale[:, :, None]) + 128.0, 0, 255).astype(np.uint8)

                b_name = f"{node.input[1]}_q8_b"
                s_name = f"{node.input[1]}_q8_s"
                model.graph.initializer.append(numpy_helper.from_array(q, name=b_name))
                model.graph.initializer.append(numpy_helper.from_array(scale.reshape(-1), name=s_name))

                qnode = helper.make_node(
                    "MatMulNBits",
                    inputs=[node.input[0], b_name, s_name],
                    outputs=list(node.output),
                    name=f"{node.name or f'mm_{idx}'}_q8",
                    domain="com.microsoft",
                    K=int(K),
                    N=int(N),
                    bits=8,
                    block_size=int(block_size),
                )
                new_nodes.append(qnode)
                removed_inits.add(node.input[1])
                n_quant += 1
                continue
        new_nodes.append(node)

    del model.graph.node[:]
    model.graph.node.extend(new_nodes)

    kept_inits = [i for i in model.graph.initializer if i.name not in removed_inits]
    del model.graph.initializer[:]
    model.graph.initializer.extend(kept_inits)

    if not any(op.domain == "com.microsoft" for op in model.opset_import):
        model.opset_import.append(helper.make_opsetid("com.microsoft", 1))

    return model, n_quant


def verify_parity(fp32_path: Path, q8_path: Path):
    rng = np.random.default_rng(0)
    feed = {
        "noisy_latent": rng.standard_normal((1, 144, 48)).astype(np.float32),
        "text_emb": rng.standard_normal((1, 256, 32)).astype(np.float32),
        "style_ttl": rng.standard_normal((1, 50, 256)).astype(np.float32),
        "latent_mask": np.ones((1, 1, 48), dtype=np.float32),
        "text_mask": np.ones((1, 1, 32), dtype=np.float32),
        "current_step": np.asarray([1.0], dtype=np.float32),
        "total_step": np.asarray([3.0], dtype=np.float32),
    }
    s_ref = ort.InferenceSession(str(fp32_path), providers=["CPUExecutionProvider"])
    s_q8 = ort.InferenceSession(str(q8_path), providers=["CPUExecutionProvider"])
    y_ref = s_ref.run(None, feed)[0]
    y_q8 = s_q8.run(None, feed)[0]
    corr = float(np.corrcoef(y_ref.ravel(), y_q8.ravel())[0, 1])
    mae = float(np.mean(np.abs(y_ref - y_q8)))
    return corr, mae


def replace_outer_einsum(model: onnx.ModelProto):
    """Replace Einsum('i,j->ij', a, b) with Unsqueeze(a,[1]) * Unsqueeze(b,[0]) for WebGPU."""
    new_nodes = []
    n_rep = 0
    ax0_name = "_opt_axis_0"
    ax1_name = "_opt_axis_1"
    added_axes = False

    for idx, node in enumerate(model.graph.node):
        if node.op_type == "Einsum":
            eq = next((a.s.decode() for a in node.attribute if a.name == "equation"), "")
            if eq.replace(" ", "") == "i,j->ij" and len(node.input) == 2:
                if not added_axes:
                    model.graph.initializer.append(numpy_helper.from_array(np.array([0], dtype=np.int64), name=ax0_name))
                    model.graph.initializer.append(numpy_helper.from_array(np.array([1], dtype=np.int64), name=ax1_name))
                    added_axes = True
                a_unsq = f"_opt_einsum_a_{idx}"
                b_unsq = f"_opt_einsum_b_{idx}"
                new_nodes.append(helper.make_node("Unsqueeze", [node.input[0], ax1_name], [a_unsq], name=f"_opt_unsq_a_{idx}"))
                new_nodes.append(helper.make_node("Unsqueeze", [node.input[1], ax0_name], [b_unsq], name=f"_opt_unsq_b_{idx}"))
                new_nodes.append(helper.make_node("Mul", [a_unsq, b_unsq], list(node.output), name=f"_opt_outer_mul_{idx}"))
                n_rep += 1
                continue
        new_nodes.append(node)

    del model.graph.node[:]
    model.graph.node.extend(new_nodes)
    return model, n_rep


def main():
    ap = argparse.ArgumentParser(description="Quantize fusion17_student.onnx to WebGPU-safe Q8 MatMulNBits")
    ap.add_argument("--in-onnx", type=Path, required=True)
    ap.add_argument("--out-onnx", type=Path, required=True)
    ap.add_argument("--block-size", type=int, default=64)
    args = ap.parse_args()

    model = onnx.load(str(args.in_onnx))
    model, n_einsum = replace_outer_einsum(model)
    model, n_quant = quantize_matmul_q8(model, block_size=args.block_size)
    args.out_onnx.parent.mkdir(parents=True, exist_ok=True)
    onnx.save(model, str(args.out_onnx))

    gz_path = Path(str(args.out_onnx) + ".gz")
    gz_path.write_bytes(gzip.compress(args.out_onnx.read_bytes(), compresslevel=6))

    corr, mae = verify_parity(args.in_onnx, args.out_onnx)
    mb_in = args.in_onnx.stat().st_size / (1024 * 1024)
    mb_q8 = args.out_onnx.stat().st_size / (1024 * 1024)
    mb_gz = gz_path.stat().st_size / (1024 * 1024)
    print(f"[opt] replaced {n_einsum} Einsum ops, quantized {n_quant} MatMul layers to Q8 MatMulNBits (block={args.block_size})")
    print(f"[opt] size: {mb_in:.2f} MB FP32 -> {mb_q8:.2f} MB Q8 -> {mb_gz:.2f} MB .onnx.gz")
    print(f"[opt] parity vs FP32: corr={corr:.6f} mae={mae:.6f}")


if __name__ == "__main__":
    main()
