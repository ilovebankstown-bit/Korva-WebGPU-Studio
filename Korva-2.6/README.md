# Korva Studio 2.6 · Compact WebGPU TTS

Self-contained, offline-capable browser voice studio built on [KorvaTTS](https://github.com/dogenthq/KorvaTTS) and ONNX Runtime Web 1.31.1.

## What's New in v2.6

- **71.5% smaller (~118 MB total, every file < 50 MB):**
  - `fusion17.onnx`: **49.24 MB** (Mixed 8-bit `MatMulNBits` on attention/edge blocks + Asymmetric 4-bit `MatMulNBits` on middle FFN blocks)
  - `vocoder.onnx`: **24.50 MB** (Per-channel INT8 `DequantizeLinear`, 99.99% correlation vs FP32)
  - `text_encoder.onnx`: **8.77 MB** (Native INT8 WASM)
  - `duration_predictor.onnx`: **3.37 MB** (FP32 for exact duration/timing)
  - `condition.onnx`: **1.44 MB** (8-bit `MatMulNBits`)
- **Zero `shader-f16` required:** Works natively on older and newer WebGPU GPUs alike (tested on NVIDIA GTX 1050 Ti Pascal and AMD Radeon RX 580 Polaris) plus CPU/WASM fallback.
- **Browser Cache API (`korva-v2.6`):** Models cache automatically in the browser on first run for fast reloads on static hosting.
- **Static web deployment ready:** Includes `_headers` (Cloudflare Pages / Netlify COOP/COEP + immutable caching) and `coi-serviceworker.js` (GitHub Pages threaded-WASM fallback).
- **Clean Studio UI & retuned adaptive narration:** Developer benchmarks tucked into a collapsible drawer; adaptive batching retuned for v2.6 latency.

## Measured Hardware Speed (59-char Vietnamese, Bảo Kim, 7 steps, 4.11 s audio)

| GPU | Build | Folder Size | Cold Init | Warm Synthesis | Real-Time |
| --- | --- | ---: | ---: | ---: | ---: |
| **NVIDIA GTX 1050 Ti** | v2.5 FP32 | 414.45 MB | 7.85 s | 800.7 ms | 5.13× |
| **NVIDIA GTX 1050 Ti** | **v2.6 Mix Q8/Q4** | **~118 MB** | **3.82 s** | **467.8 ms** | **8.79×** |
| **AMD Radeon RX 580** | v2.5 FP32 | 414.45 MB | 3.91 s | 1,763.0 ms | 2.33× |
| **AMD Radeon RX 580** | **v2.6 Mix Q8/Q4** | **~118 MB** | **2.36 s** | **871.3 ms** | **4.72×** |

## Run Locally

1. Install **Python 3.10+** and open Chrome, Edge, or Brave.
2. Double-click `Start-Korva26.bat` on Windows, or run `python start26.py`.
3. Open `http://127.0.0.1:8809/` and click **Read aloud** or **Generate WAV**.

## Deploy as a Static Website (Zero Backend)

Upload the contents of `Korva-2.6/` to:
- **Cloudflare Pages / Netlify:** `_headers` automatically enables `Cross-Origin-Opener-Policy` and `Cross-Origin-Embedder-Policy` for threaded WASM and caches `onnx/*` and `vendor/*`.
- **GitHub Pages:** `coi-serviceworker.js` automatically enables cross-origin isolation on HTTPS.

## License

Independent browser adaptation of [dogenthq/KorvaTTS](https://huggingface.co/dogenthq/KorvaTTS) (Apache 2.0). See [LICENSE](LICENSE), [NOTICE](NOTICE), [MODEL_LICENSE.md](MODEL_LICENSE.md), and `vendor/` notices.
