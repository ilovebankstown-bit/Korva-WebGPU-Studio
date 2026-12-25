# KorvaTTS Distillation Kit (`distill/`)

Distills KorvaTTS's **61M `fusion17.onnx`** flow-matching denoiser into a **single-pass ~11.5M student** (no CFG double-pass, fewer Euler steps) using teacher-generated Rectified Flow latent pairs $(z_0 \to x_1)$.

## Parameter & Size Targets

| Preset | Params | FP32 ONNX | After Q8 + gzip | CFG Branches | Target Steps |
|---|---:|---:|---:|---:|---:|
| Teacher (`fusion17`) | ~61.0M | 244.5 MB | 45.9 MB (Mix Q8/Q4) | 2 (cond + uncond) | 5 |
| `tiny` | ~6.5M | ~26 MB | ~5–6 MB | **1** | 2–3 |
| **`small` (recommended)** | **~11.5M** | **~46 MB** | **~8–10 MB** | **1** | **2–3** |
| `medium` | ~22.0M | ~88 MB | ~16–18 MB | **1** | 2–3 |

## Files
- [kaggle_distill.ipynb](kaggle_distill.ipynb) — Ready-to-upload **Kaggle Notebook** (`GPU T4 x2`, free 30 hrs/week).
- [generate_data.py](generate_data.py) — Runs KorvaTTS teacher ONNX to generate sharded FP16 `(text_emb, voice_idx, z0, x1)` pairs.
- [student_model.py](student_model.py) — PyTorch `StudentVectorField` (dilated ConvNeXt + FiLM time + RoPE text cross-attn + style cross-attn) + `StudentFlowStepWrapper`.
- [train_distill.py](train_distill.py) — FP16 mixed-precision Rectified Flow trainer with EMA, auto-resume, `2× T4` DataParallel, and live WAV previews via `vocoder.onnx`.
- [export_onnx.py](export_onnx.py) — Exports `best.pt` EMA weights to `fusion17_student.onnx` (+ `.gz`) and verifies parity with ONNX Runtime.

## Quick Start on Kaggle (Free, $0)
1. Push this repo (or upload `distill/kaggle_distill.ipynb` to [kaggle.com/code](https://www.kaggle.com/code)).
2. In the right sidebar: set **Accelerator = `GPU T4 x2`**, **Internet = `ON`**, **Persistence = `Files only`**.
3. Run cells 1–7 (or click **Save Version → Save & Run All** to run unattended for up to 12 hours).
4. Download `/kaggle/working/fusion17_student.onnx` (or `.onnx.gz`) from the Kaggle output tab.
5. *(Optional)* Quantize `fusion17_student.onnx` to Q8 (`MatMulNBits`) to drop it from ~46 MB FP32 to **~8–10 MB** compressed, and test in `Korva-2.7`.

> **Tip for maximum teacher fidelity:** The Kaggle notebook clones `Korva-2.7` automatically for zero-setup convenience. If you want pure FP32 teacher latents instead of `Korva-2.7`'s Mix Q8/Q4 teacher, upload `Korva-2.5/onnx/fusion17.onnx` as a private Kaggle Dataset and point `--model-dir` to it.
