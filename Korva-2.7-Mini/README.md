# Korva Studio 2.7 Mini (Distilled 21.8M Student · 63.4 MB)

Standalone, offline-capable WebGPU + WASM Vietnamese TTS built by distilling KorvaTTS's **61M `fusion17`** denoiser into a **21.82M single-pass Rectified Flow student** (exact Supertonic 3 Fractional RoPE, no CFG double-pass, no `condition.onnx`, 3 Euler steps default).

## Highlights vs. Previous Versions

| Metric | v2.5 (FP32) | v2.7 (Compact) | **v2.7 Mini (Distilled `medium_v2`)** |
|---|---:|---:|---:|
| **Total Package Size** | 414.45 MB | 86.67 MB | **63.35 MB (−84.7%)** |
| **Flow Denoiser (`fusion17`)** | 244.5 MB (61M) | 45.91 MB (61M, Mix Q8/Q4) | **23.94 MB (21.82M, Q8)** |
| **Models Loaded** | 5 | 5 | **4** (`condition.onnx` removed) |
| **Largest Single File** | 244.5 MB | 45.91 MB | **23.94 MB (<25 MB Cloudflare Pages limit!)** |
| **Default Flow Steps** | 7 (CFG 2×) | 7 (CFG 2×) | **3 (Single-pass, no CFG)** |
| **Total Parameters** | ~99M | ~99M | **~58M** |
| **CPU ONNX Runtime Speed** | — | ~1.60× RT (WASM) | **14.19× RT** (296 ms for 4.20 s audio) |
| **WebGPU Compatibility** | FP32 | Zero `shader-f16` (GTX 1050 Ti / RX 580) | **Zero `shader-f16`, zero `Einsum`** |

## Model Breakdown (`onnx/`)
- `fusion17_student.onnx.gz`: `23.94 MB` (21.82M distilled `medium_v2` student @ Epoch 58, Fractional RoPE, Q8 `MatMulNBits` `block=64`, `corr=0.999998` vs FP32)
- `vocoder.onnx.gz`: `21.56 MB` (BlueCodec 44.1 kHz, per-channel INT8)
- `text_encoder.onnx.gz`: `6.96 MB` (INT8 `QUInt8`)
- `duration_predictor.onnx.gz`: `3.07 MB` (FP32)
- `vendor/ort-wasm-simd-threaded.asyncify.wasm.gz`: `6.78 MB`
- `voice_styles/*.bin`: `252.5 KB` total (all 10 Vietnamese voices in FP16 binary)

## Quick Start
- **Local Windows:** Double-click `Start-Korva27-Mini.bat` (or run `python start27.py 8812`) and open `http://127.0.0.1:8812/`.
- **Static Hosting (Cloudflare Pages / Netlify / GitHub Pages):** Upload the entire `Korva-2.7-Mini/` folder as-is. Every file is under 25 MB, and `_headers` + `coi-serviceworker.js` are preconfigured for COOP/COEP + multi-threaded WASM.
- **Drop-in Word Timings:** Includes `align.mjs` (`alignWords(pcm, sr, text, 'vi')`) and opt-in `timings: true` in `worker27.mjs`.
