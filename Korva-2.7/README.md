# Korva Studio 2.7 · Compact WebGPU TTS (Parallel Cache)

Self-contained, offline-capable browser voice studio built on [KorvaTTS](https://github.com/dogenthq/KorvaTTS) (99M-parameter from-scratch [Supertonic 3](https://github.com/supertone-inc/supertonic) flow-matching architecture + [BlueCodec](https://github.com/maxmelichov/BlueTTS) 44.1 kHz vocoder for Vietnamese with natural English code-switching) and ONNX Runtime Web 1.31.1.

## What's New in v2.7

- **86.7 MB Total Package (−79.1% vs FP32):** All 5 `.onnx` models and `ort-wasm-simd-threaded.asyncify.wasm` (`27.42 MB → 6.78 MB`) are stored as `.gz` and decompressed natively in-browser via `DecompressionStream('gzip')` on first load.
- **FP16 Binary Voice Styles (`voice_styles/*.bin`):** All 10 voices converted from JSON (`2.59 MB`) to little-endian FP16 binary (`252.5 KB`, **−90.5%**, `25.3 KB` per voice, lazy-loaded on demand).
- **Parallel Cache API Preload (`korva-v2.7`):** Fetches all 6 binaries concurrently via `Promise.all` (`99 ms` total cached fetch, **6 / 6 cached**, zero `.gz` network requests on reload).
- **Vietnamese Number & Symbol Normalizer (`vi_norm.mjs`):** Automatically converts raw digits, dates (`25/12/2026`), times (`08:30`), prices (`150.000đ`, `$19.99`), ranges (`95–98%`), temperatures (`28,5°C`), letter-attached digits (`5lần`), versions (`v2.7`), and phone numbers into natural spoken Vietnamese.
- **Short Vietnamese Phrases (`split_vi.mjs`):** Long Vietnamese sentences are read in phrases of up to about 110 characters, split at punctuation or before linking words, because the model drops or slurs words in longer ones. The benchmark still measures whole passages.
- **Drop-In Word-Level Caption Timing API (`align.mjs`):** Zero-import single-file module (`alignWords(pcm, sr, text, 'vi')`) + opt-in worker `timings: true` flag returning `[{ word, startMs, endMs, charStart, charEnd }]` in `< 1 ms` via PCM silence-gap snapping and syllable weighting.
- **Hybrid WebGPU + WASM Pipeline:** `condition`, `fusion17` (7 steps with GPU-resident latents), and `vocoder` run on WebGPU; lightweight `duration_predictor` + INT8 `text_encoder` (~50 ms) run on WASM.
- **Configurable GPU Dispatch Batch (`32 / 64 / 128`):** Exposed in the Engine drawer (`32` default for `fusion17` Mix Q8/Asym-Q4, tunable per GPU).
- **Retuned v2.7 adaptive cost prior** (`400 ms + 6.5 ms/char`) and clean Studio UI.
- **Proven `fusion17` Mix Q8/Asym-Q4 + INT8 vocoder (86.67 MB total, every file < 46 MB, zero `shader-f16`):**
  - **NVIDIA GTX 1050 Ti WebGPU (8-length sweep, 30–300 chars):** **`5.90× – 14.14×` RT** (`216 ms + 3.44 ms/char`, 24/24 hits ≥ 3×; **3.4×–4.7× faster** than v2.5 FP32).
  - **555-char Adaptive Live Narration:** **`12.41×` RT** (`33.92 s` audio in `2.73 s`, first clip ready in **`557 ms`**, `0 ms` gap).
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
