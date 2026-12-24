# Korva Studio 2.7 · Compact WebGPU TTS (Parallel Cache)

Self-contained, offline-capable browser voice studio built on [KorvaTTS](https://github.com/dogenthq/KorvaTTS) (99M-parameter from-scratch [Supertonic 3](https://github.com/supertone-inc/supertonic) flow-matching architecture + [BlueCodec](https://github.com/maxmelichov/BlueTTS) 44.1 kHz vocoder for Vietnamese with natural English code-switching) and ONNX Runtime Web 1.31.1.

## What's New in v2.7

- **FP16 Binary Voice Styles (`voice_styles/*.bin`):** All 10 voices converted from JSON (`2.59 MB`) to little-endian FP16 binary (`252.5 KB`, **−90.5%**, `25.3 KB` per voice, lazy-loaded on demand), bringing total package size to **115.7 MB**.
- **Parallel Cache API Preload (`korva-v2.7`):** Fetches all 5 `.onnx` models concurrently via `Promise.all` (`80.8 ms` total cached fetch vs `562.8 ms` uncached — **7× faster load**), with `5 / 5` models cached locally and zero `.onnx` network requests on reload.
- **Configurable GPU Dispatch Batch (`32 / 64 / 128`):** Exposed in the Engine drawer (`32` default for `fusion17` Mix Q8/Asym-Q4, tunable per GPU).
- **Retuned v2.7 adaptive cost prior** (`400 ms + 6.5 ms/char`) and clean Studio UI.
- **Proven `fusion17` Mix Q8/Asym-Q4 + INT8 vocoder (~115.7 MB total, every file < 50 MB, zero `shader-f16`):**
  - **NVIDIA GTX 1050 Ti WebGPU:** `468–566 ms` warm (**7.3×–8.8× RT**), `3.82 s` cold init.
  - **AMD Radeon RX 580 WebGPU:** `871 ms` warm (**4.72× RT**, 2.02× faster than FP32), `2.36 s` cold init.
  - **Chrome CPU · WASM (6 threads):** `2,574 ms` warm (**1.60× RT**), `3.85 s` cold init.

## Run Locally

1. Install **Python 3.10+** and open Chrome, Edge, or Brave.
2. Double-click `Start-Korva27.bat` on Windows, or run `python start27.py`.
3. Open `http://127.0.0.1:8810/` and click **Read aloud** or **Generate WAV**.

## Deploy as a Static Website

Upload `Korva-2.7/` directly to **Cloudflare Pages / Netlify** (`_headers`) or **GitHub Pages** (`coi-serviceworker.js`).

## License

Independent browser adaptation of [dogenthq/KorvaTTS](https://huggingface.co/dogenthq/KorvaTTS) (Apache 2.0). See [LICENSE](LICENSE), [NOTICE](NOTICE), [MODEL_LICENSE.md](MODEL_LICENSE.md), and `vendor/` notices.
