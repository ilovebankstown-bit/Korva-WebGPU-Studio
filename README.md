# Korva WebGPU Studio (v1.0–v2.7)

Independent local browser port of [KorvaTTS](https://github.com/dogenthq/KorvaTTS) built on ONNX Runtime Web (WebGPU + threaded WASM fallback).

> **About KorvaTTS:** An open-source Vietnamese-focused TTS model with natural English code-switching (brand names, tech terms, mixed sentences) outputting 44.1 kHz audio. It is a from-scratch re-implementation of the 99M-parameter [Supertonic 3](https://github.com/supertone-inc/supertonic) flow-matching architecture with a [BlueCodec](https://github.com/maxmelichov/BlueTTS)-based vocoder trained on Vietnamese speech (no Supertonic checkpoint used).

All versions from **1.0** through **2.7** are included:

- **[Korva-2.7/](Korva-2.7/)** *(Latest — self-contained & ready to run)*: **86.7 MB total** (−79.1% vs FP32!) with gzipped quantized ONNX models + gzipped WASM runtime (all `< 46 MB`, decompressed natively via `DecompressionStream('gzip')` into Browser Cache API), **FP16 binary voice styles** (`252 KB` for all 10 voices), built-in **Vietnamese number/date/range normalizer** (`vi_norm.mjs`), **single-file drop-in word-timing API** (`align.mjs`), tunable GPU dispatch limit (`32 / 64 / 128`), zero `shader-f16` required, and static web hosting (`_headers` + `coi-serviceworker.js`).
- **[Korva-2.6/](Korva-2.6/)**: First compact 118 MB Mix Q8/Asym-Q4 release with sequential Cache API and fixed `limit=32`.
- **[Korva-1.0/](Korva-1.0/) through [Korva-2.5/](Korva-2.5/)**: Historical FP32 release folders and `*.patch` builders. *(Large `onnx/*.onnx` FP32 binaries are excluded from Git; place v1.0 base FP32 models in `<version>/onnx/` to run v1.0–v2.5 locally.)*

## Quick Start (v2.7 — Zero Setup)

1. Install **Python 3.10+** and use Chrome, Edge, or Brave.
2. Run `Korva-2.7/Start-Korva27.bat` on Windows (or `python Korva-2.7/start27.py`).
3. Open `http://127.0.0.1:8810/` and click **Read aloud** or **Generate WAV**.

*(Or deploy `Korva-2.7/` directly to Cloudflare Pages / Netlify / GitHub Pages as a 100% static web app.)*

## Version Overview

| Version | Folder | Launcher | Port | Summary | Doc |
| --- | --- | --- | --- | --- | --- |
| **1.0** | [Korva-1.0/](Korva-1.0/) | `Start-Korva.bat` / `start.py` | `8791` | Initial offline WebGPU + WASM port of KorvaTTS (32 steps, 10 voices, BASIC-optimized FP32 graphs) | [README.md](Korva-1.0/README.md) |
| **1.1** | [Korva-1.1/](Korva-1.1/) | `Start-Optimized.bat` / `start_optimized.py` | `8793` | Unpadded estimator & hoisted conditioning graph (1,659 vs 1,857 nodes) with GPU tensor binding | [V1.1.md](Korva-1.1/V1.1.md) |
| **1.2** | [Korva-1.2/](Korva-1.2/) | `Start-Sprint.bat` / `start_sprint.py` | `8794` | Defaults to 7 denoising steps for speed; adds in-app paired speed & sound comparison | [Sprint.md](Korva-1.2/Sprint.md) |
| **1.3** | [Korva-1.3/](Korva-1.3/) | `Start-Matrix.bat` / `start_matrix.py` | `8795` | Rewrites 51 pairs of 1×1 convolutions as FP32 MatMul + bias; adds WASM thread tuning | [Matrix.md](Korva-1.3/Matrix.md) |
| **1.4** | [Korva-1.4/](Korva-1.4/) | `Start-Adaptive.bat` / `start_adaptive.py` | `8796` | Adds in-app **Tune this device** (Sprint vs Matrix) and **Profile GPU** diagnostics | [Adaptive.md](Korva-1.4/Adaptive.md) |
| **1.5** | [Korva-1.5/](Korva-1.5/) | `Start-Batch.bat` / `start_batch.py` | `8797` | Graph cleanup + `maxNumPendingDispatches: 128` for GPU dispatch batching | [Batch.md](Korva-1.5/Batch.md) |
| **1.6–2.5** | [Korva-1.6 to 2.5/](Korva-1.6%20to%202.5/) | `Start-Tuner.bat` … `Start-Batch25.bat` | `8798–8808` | Cumulative v1.6–v2.5 suite (Tuner, Fusion, Stable, Pace, Resident, Fold, Schedule, Persist, Batch24/25) | [Batch25.md](Korva-1.6%20to%202.5/Batch25.md) |
| **2.5** | [Korva-2.5/](Korva-2.5/) | `Start-Batch25.bat` / `start_batch25.py` | `8808` | Standalone minimal v2.5 FP32 extraction (active `fusion17` runtime only) | [Batch25.md](Korva-2.5/Batch25.md) |
| **2.6** | [Korva-2.6/](Korva-2.6/) | `Start-Korva26.bat` / `start26.py` | `8809` | **118 MB** Mix Q8/Asym-Q4 + INT8 vocoder (all files <50 MB), Browser Cache API, clean UI, static web deploy | [README.md](Korva-2.6/README.md) |
| **2.7** | **[Korva-2.7/](Korva-2.7/)** | `Start-Korva27.bat` / `start27.py` | `8810` | **86.7 MB** total (`.onnx.gz` + `.wasm.gz` via `DecompressionStream`), **FP16 `.bin` voices** (`252 KB`), **parallel Cache API** (`99 ms`), UI GPU dispatch selector | [README.md](Korva-2.7/README.md) |

## Version-by-Version Summary

### v1.0 — Base Studio
- Local browser port of KorvaTTS with four FP32 ONNX models (`text_encoder`, `duration_predictor`, `vector_estimator`, `vocoder`), 10 voice styles, cross-origin isolated threaded WASM, and WebGPU acceleration with automatic CPU fallback.
- Vector estimator simplified offline with ONNX Runtime BASIC optimization (`3,677 → 1,857` nodes).
- Defaults to **32 denoising steps**, speed `1.05`, seed `198`, 44.1 kHz mono 16-bit WAV export, and includes a built-in accuracy check page (`verify.html`).

### v1.1 — Optimized FP32 ([V1.1.md](V1.1.md))
- Introduces a specialized single-segment unpadded estimator removing all-one mask multiplications and redundant attention branches while keeping convolution edge padding intact.
- Hoists 12 text and style projections into a 25-node `condition.onnx` graph run once per segment with GPU tensor binding.
- Reduces step graph from `1,857` to `1,659` nodes with no quantization, step reduction, or audio filtering.

### v1.2 — Sprint ([Sprint.md](Sprint.md))
- Reuses the v1.1 FP32 worker and models but changes the default preset to **7 denoising steps** for lower latency while keeping **Studio 32** available.
- Adds an in-app **Compare speed & sound** workflow (one warmup, three alternating timed pairs, median ratio and clip playback).

### v1.3 — Matrix ([Matrix.md](Matrix.md))
- Rewrites 51 pairs of 1×1 convolution layers into equivalent FP32 matrix multiplies with bias (time-major intermediate activations).
- Defaults to 6 WASM threads on machines with ≥8 logical processors.
- VM CPU benchmark (7 steps): reduced warm synthesis from `1,435 ms` (Sprint 4T) → `1,220 ms` (Sprint 6T) → `1,066 ms` (Matrix 6T), a **25.7%** combined reduction.

### v1.4 — Adaptive ([Adaptive.md](Adaptive.md))
- Adds **Tune this device** (sequential Sprint vs Matrix workers, 3 alternating pairs, 5% median/paired gain gate + strict waveform parity).
- Adds **Profile GPU** diagnostics reporting adapter info, JS-visible WebGPU API call counts, and `mapAsync`/`onSubmittedWorkDone` wait intervals.
- Includes offline `projection14.wgsl` synthetic kernel accuracy check (not injected into live synthesis).

### v1.5 — Batch ([Batch.md](Batch.md))
- Replaces no-op style expansions, fixed rotary half-width calculations, and redundant mask selections for batch-1 unpadded 64-wide attention heads.
- Configures ONNX Runtime WebGPU provider with `maxNumPendingDispatches: 128` to group GPU dispatches (not multi-text batching).
- Updates device tuning to compare Sprint vs Batch with automatic fallback to Sprint on inference errors.

### v1.6 — WebGPU Tuner ([Tuner.md](Tuner.md))
- Replaces binary tuning with a **Run all 8** benchmark covering both Sprint and Batch graphs at `maxNumPendingDispatches` ∈ `{16, 32, 64, 128}`.
- Randomized challenger order against a resident Sprint 16 reference, with reverse-order confirmation for the leading qualifying candidate and a separate final GPU profile.

### v1.7 — Fusion ([Fusion.md](Fusion.md))
- Combines v1.5's unpadded attention cleanup, v1.3's Matrix 1×1 convolution layout, and fused `GELU` operators (transposed weights, FP32, no quantization).
- Supports importing a saved v1.6 tuner JSON to compare the winning v1.6 config directly against Fusion under the same 5% gain and waveform parity criteria.
- Includes the optional **Compare-64** add-on ([Compare-64.md](Compare-64.md)) for automated Sprint 64 vs Fusion 64 comparison.

### v1.8 — Stable ([Stable.md](Stable.md))
- Switches default to **Fusion 64** (FP32, 7 steps, 2 WASM threads).
- Adds **Run all 5** dispatch-limit stability benchmark across limits with confirmation, worst-time guardrail (`≤105%` of control max), and an independent 10-run validation against a `1.5 s` target.
- Documents experimental graph-capture failure (`capture18.py`) due to external buffer index requirement.

### v1.9 — Pace ([Pace.md](Pace.md))
- Switches default to **Fusion 32** (FP32, 7 steps, 2 WASM threads).
- Adds **Run all 6** benchmark plus a 20-request consecutive test checking the **3× real-time** threshold (`1,370.14 ms` for 181,270 samples at 44.1 kHz) and 3 recovery requests after a 5-second idle pause.

### v2.0 — Resident ([Resident.md](Resident.md))
- Keeps Fusion 32 as reference and adds **Resident** mode: preallocates two ping-pong GPU latent buffers, reuses CPU-originating estimator input allocations across steps, and keeps condition outputs resident on GPU per segment.
- Adds **Compare GPU buffers** (6 screening + 6 confirmation pairs, 20-run 3× test, 5s recovery, and separate reference vs bound profiles).

### v2.1 — Fold ([Fold.md](Fold.md))
- Adds **Fold 32**: precomputes learned per-channel scale into the second linear projection and bias of 51 ConvNeXt blocks (FP32, no weight quantization).
- Adds **Profile shaders** diagnostic splitting step 2 into single-dispatch compute passes grouped by pipeline/shader fingerprint.

### v2.2 — Schedule ([Schedule.md](Schedule.md))
- 104-request diagnostic suite isolating worker identity, alternating vs continuous execution, pacing pauses, WASM thread count (1, 2, 4), and explicit queue-wait profiling (`sampledApiMs`, `fenceMs`, `gpuMs`).
- Includes an optional standalone **WGSL projection lab** comparing simple, `16×16` tiled, and fused kernels on synthetic FP32 matrices.

### v2.3 — Persist ([Persist.md](Persist.md))
- Keeps the Fusion 32 worker persistent in the tab across requests instead of reloading.
- Introduces **Read aloud** streaming narration (generates next clip while Web Audio plays queued clips, configurable 1- or 2-clip startup buffer).
- Adds a 112-request persistence benchmark covering warmup counts (0, 2, 4, 8), reused vs fresh blocks, and recovery after 5s, 15s, and 30s idle pauses.

### v2.3.1 — Worker Reuse Check ([Check.md](Check.md))
- Diagnostic page with **Read twice** to verify worker reuse across consecutive narrations (`workerId` match, sequential `requestIndex`, second `initMs === 0`, and `SamePCM` hash equality).

### v2.4 — Adaptive Sentence Batching ([Batch24.md](Batch24.md))
- Adds **Compare whole vs split** (1 warmup + 6 alternating pairs on a single Fusion 32 worker) measuring first-PCM latency, total synthesis time, and real-time factor.
- Adds **Adaptive** narration mode alongside **Split** and **Whole**: estimates ms/char from recent clips and batches up to `78%` of queued playback buffer (52–260 char cap).

### v2.5 — Calibrated Adaptive Batching ([Batch25.md](Batch25.md))
- Adds **Test 8 lengths** benchmark (32 requests across fixed Vietnamese passages) fitting a nonnegative linear latency model (`fixedMs + slopeMsPerChar * len`).
- Uses calibrated estimates for adaptive grouping: combines passages ≤160 chars, starts long passages with 60–100 chars, uses a conservative 60–95 char second group if `<5.5 s` is queued, then targets 120–240 chars (up to 300 if within `85%` of queued time).

### v2.6 — Compact Production Studio ([Korva-2.6/README.md](Korva-2.6/README.md))
- Compresses active runtime from **414.5 MB → 118.1 MB (−71.5%)** with **zero `shader-f16` requirement**:
  - `fusion17.onnx`: **49.24 MB** (44 Q8 + 44 asymmetric Q4 `MatMulNBits`)
  - `vocoder.onnx`: **24.50 MB** (per-channel INT8 `DequantizeLinear`, 99.99% correlation vs FP32)
  - `text_encoder.onnx`: **8.77 MB** (native INT8 WASM)
  - `duration_predictor.onnx`: **3.37 MB** (FP32 for exact duration)
  - `condition.onnx`: **1.44 MB** (8-bit `MatMulNBits`)
- Adds **Browser Cache API (`korva-v2.6`)** caching all 5 `.onnx` models locally after first load, clean Studio UI, retuned adaptive planner, and static hosting support (`_headers` + `coi-serviceworker.js`).
- **2-GPU WebGPU benchmark** (59-char Vietnamese, Bảo Kim, 7 steps, `4.11 s` audio):
  - **NVIDIA GTX 1050 Ti (Pascal):** `800.7 ms` (5.13× RT) FP32 → **`467.8 ms` (8.79× RT)** v2.6 (**1.71× faster**, cold init `7.85 s → 3.82 s`)
  - **AMD Radeon RX 580 (Polaris):** `1,763.0 ms` (2.33× RT) FP32 → **`871.3 ms` (4.72× RT)** v2.6 (**2.02× faster**, cold init `3.91 s → 2.36 s`)

### v2.7 — 86.7 MB Gzipped Package, Parallel Cache, FP16 Voices, Number Normalizer & Word Timings ([Korva-2.7/README.md](Korva-2.7/README.md))
- Losslessly compresses all 5 `.onnx` models and `ort-wasm-simd-threaded.asyncify.wasm` (`27.42 MB → 6.78 MB`) with `gzip -9`, decompressed natively in-browser via `DecompressionStream('gzip')` and cached as decompressed bytes in **Browser Cache API (`korva-v2.7`, 6 / 6 cached, `99 ms` reload fetch, zero network requests)**.
- Converts all 10 voice styles from `.json` (`2.59 MB`) to little-endian **FP16 `.bin`** (`252.5 KB`, **−90.5%**, `25.3 KB`/voice), bringing total folder size to **86.67 MB (−79.1% vs 414.5 MB FP32)**.
- Adds built-in **Vietnamese number/date/time/currency/range normalizer** ([vi_norm.mjs](Korva-2.7/vi_norm.mjs)) so raw digits (`25/12/2026`, `150.000đ`, `95–98%`, `5lần`, `28,5°C`, `v2.7`, phones) read naturally instead of garbling.
- Adds **single-file, zero-import word-level caption timing API** ([align.mjs](Korva-2.7/align.mjs) + opt-in worker `timings: true`) using PCM silence-gap snapping + syllable weighting (`< 1 ms`, works at 44.1 kHz / 48 kHz with any TTS engine).
- Hybrid execution: `condition`, `fusion17` (7 steps, GPU-resident latents), and `vocoder` run on **WebGPU**; lightweight `duration_predictor` + INT8 `text_encoder` (~50 ms) run on **WASM**.
- Adds a **GPU dispatch batch selector (`32 / 64 / 128`)** in the Engine drawer (`32` default), retuned adaptive cost prior (`400 ms + 6.5 ms/char`), and `fetchMs` telemetry.
- Live verified on **GTX 1050 Ti WebGPU**: **`392.4 ms`** warm synthesis (**`10.47×` real-time**, up to **`14.14×`** in 8-length sweep, **`12.41×`** on 555-char live narration) and **CPU · WASM (6 threads)**: **`1.60×` real-time**.

## v2.7 vs v2.5 Profile (86.7 MB, Up to 14.14× Real-Time)

### Footprint Comparison (−79.1%, every file < 46 MB)

| Component | v2.5 (FP32) | v2.7 (`Korva-2.7/`) | Format in v2.7 |
| --- | ---: | ---: | --- |
| `fusion17.onnx` | 244.46 MB | **45.91 MB** | 44 Q8 + 44 Asym-Q4 `MatMulNBits` (`.gz`) |
| `vocoder.onnx` | 96.67 MB | **21.56 MB** | Per-channel INT8 `DequantizeLinear` (`.gz`) |
| `text_encoder.onnx` | 33.98 MB | **6.96 MB** | Native INT8 `QUInt8` WASM (`.gz`) |
| `duration_predictor.onnx` | 3.37 MB | **3.07 MB** | FP32 *(exact timing)* (`.gz`) |
| `condition.onnx` | 5.03 MB | **1.36 MB** | 8-bit `MatMulNBits` (`.gz`) |
| `tts.json` + `unicode_indexer.json` | 0.27 MB | **0.27 MB** | JSON |
| **ONNX subtotal** | **383.78 MB** | **79.13 MB** | **−79.4%** |
| `vendor/` (ORT Web 1.31.1) | 27.86 MB | **7.22 MB** | `.wasm.gz` (`6.78 MB`) + JS |
| `voice_styles/` (10 voices) | 2.59 MB | **0.25 MB** | Little-endian FP16 `.bin` (`25.3 KB`/voice) |
| **Total folder** | **414.45 MB** | **86.67 MB** | **−79.1%** |

### 8-Length WebGPU Calibration Sweep (GTX 1050 Ti, 32 Requests, Bảo Kim, 7 Steps, Limit 32)

- **v2.5 FP32 linear fit:** `1,116.6 ms + 12.72 ms/char` (13 / 24 hits ≥ 3×)
- **v2.7 Compact linear fit:** **`215.9 ms + 3.44 ms/char`** (**24 / 24 hits ≥ 3×**)

| Chars | Audio (s) | v2.5 FP32 (ms) | v2.5 RTF | **v2.7 (ms)** | **v2.7 RTF** | **Speedup** |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 30 | 2.20 | 1,266 | 1.75× | **373** | **5.90×** | **3.40×** |
| 60 | 4.13 | 1,666 | 2.48× | **364** | **11.35×** | **4.58×** |
| 90 | 6.16 | 2,094 | 2.94× | **448** | **13.75×** | **4.68×** |
| 120 | 9.00 | 3,025 | 2.98× | **667** | **13.50×** | **4.54×** |
| 160 | 11.24 | 3,429 | 3.28× | **795** | **14.14×** | **4.31×** |
| 200 | 12.98 | 3,866 | 3.36× | **928** | **13.98×** | **4.16×** |
| 240 | 14.66 | 4,515 | 3.25× | **1,083** | **13.55×** | **4.17×** |
| 300 | 15.84 | 4,335 | 3.65× | **1,197** | **13.23×** | **3.62×** |

### 555-Char Live Adaptive Narration (`Read aloud`, Retained Calibrated Worker)

| Metric | v2.5 (FP32) | **v2.7 (86.67 MB)** | Improvement |
| --- | ---: | ---: | ---: |
| Total elapsed | 6,574 ms | **2,783 ms** (`synthMs: 2,733 ms`) | **2.36× faster** |
| Real-time factor | 5.62× | **12.41×** (`33.92 s` audio in `2.73 s`) | **2.21× higher** |
| First audio ready (`readyMs`) | 1,207 ms | **557 ms** | **2.17× faster** |
| Playback gaps (`totalGapMs`) | 0 ms | **0 ms** (3 clips, gapless) | — |

### 2-GPU & CPU/WASM Summary (59-char Vietnamese, Bảo Kim, 7 Steps)

| Hardware | Build | Cold `initMs` | Warm `synthMs` | Warm RTF | Speedup vs FP32 |
| --- | --- | ---: | ---: | ---: | ---: |
| **NVIDIA GTX 1050 Ti** *(WebGPU)* | v2.5 FP32 | 7,849 ms | 800.7 ms | 5.13× | — |
| **NVIDIA GTX 1050 Ti** *(WebGPU)* | **v2.7 Compact** | **3,931 ms** *(99 ms cache)* | **364–392 ms** | **10.47×–11.35×** | **~2.1×** |
| **AMD Radeon RX 580** *(WebGPU)* | v2.5 FP32 | 3,909 ms | 1,763.0 ms | 2.33× | — |
| **AMD Radeon RX 580** *(WebGPU)* | **v2.7 Compact** | **2,358 ms** | **871.3 ms** | **4.72×** | **2.02×** |
| **Chrome CPU · WASM (6T)** | **v2.7 Compact** | **3,854 ms** | **2,573.9 ms** | **1.60×** | — |

- **Why Mix Q8/Asym-Q4 won:** Neither Pascal (GTX 1050 Ti) nor Polaris (RX 580) exposes WebGPU `shader-f16`, so native FP16 graphs cannot run on them. Pure 4-bit `fusion17` degraded audio quality (`corr = 0.545`), while keeping attention + edge FFN blocks in 8-bit and using asymmetric 4-bit only on middle FFN blocks preserved natural sound while delivering **2×–4.7×** GPU speedups and **−79.1%** total size.
- **Browser Cache API (`korva-v2.7`):** Verified **6 / 6** binaries (5 `.onnx.gz` + `.wasm.gz`) cached locally as decompressed bytes (`cacheHits: 6`, `99 ms` reload fetch, zero `.gz` network requests on reload).

## v2.5 Profile (Size, Speed & Sample)

### Active Runtime Size (v2.5 / `fusion17`)

| Component | File | Size |
| --- | --- | ---: |
| Text encoder | `onnx/text_encoder.onnx` | 33.98 MB |
| Duration predictor | `onnx/duration_predictor.onnx` | 3.37 MB |
| Conditioning graph | `onnx/condition.onnx` | 5.03 MB |
| Vector estimator (Fusion) | `onnx/fusion17.onnx` | 244.46 MB |
| Vocoder | `onnx/vocoder.onnx` | 96.67 MB |
| Config & vocab | `onnx/tts.json` + `unicode_indexer.json` | 0.27 MB |
| **Active ONNX total** | | **383.78 MB** |
| ONNX Runtime Web (WASM + JS) | `vendor/` (incl. 27.42 MB `.wasm`) | 27.86 MB |
| Voice styles (10 voices) | `voice_styles/*.json` | 2.59 MB |
| **Total v2.5 runtime footprint** | | **~414.2 MB** |

*(The full folder keeps older estimators — `vector_estimator`, `unpadded`, `point`, `static15`, `fold21` at ~244.5 MB each — for cross-version comparison.)*

### 8-Length Speed Calibration

Settings: **Bảo Kim**, Vietnamese (`vi`), **7 FP32 steps**, speed `1.05`, seed `198`, **Fusion 32**, 2 WASM threads.
Sources: [Korva-Batch-1798103968637.json](Korva-Batch-1798103968637.json) (WebGPU) and [cpu25.json](cpu25.json) (CPU/WASM).

- **WebGPU linear fit:** `1,116.6 ms + 12.72 ms/char`
- **CPU/WASM linear fit:** `770.3 ms + 26.64 ms/char`

| Chars | Audio (s) | WebGPU (ms) | WebGPU RTF | Margin (ms) | CPU (ms) | CPU RTF |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 30 | 2.22 | 1,266 | **1.75×** | 952 | 1,135 | 1.96× |
| 60 | 4.13 | 1,666 | **2.48×** | 2,462 | 2,160 | 1.91× |
| 90 | 6.16 | 2,094 | **2.94×** | 4,064 | 3,109 | 1.98× |
| 120 | 9.00 | 3,025 | **2.98×** | 5,978 | 4,467 | 2.02× |
| 160 | 11.26 | 3,429 | **3.28×** | 7,831 | 5,502 | 2.05× |
| 200 | 12.98 | 3,866 | **3.36×** | 9,114 | 6,346 | 2.05× |
| 240 | 14.67 | 4,515 | **3.25×** | 10,149 | 7,157 | 2.05× |
| 300 | 15.84 | 4,335 | **3.65×** | 11,505 | 8,256 | 1.92× |

*(RTF = audio duration ÷ synthesis time.)*

### Live Narration Sample (555 chars, Adaptive Batching)

4-clip streaming narration (**36.79 s** total audio, `gain: 1.0`, same voice/settings):

| Metric | WebGPU ([Korva-Narration-1798104635562.json](Korva-Narration-1798104635562.json)) | CPU/WASM ([live25.json](live25.json)) |
| --- | ---: | ---: |
| Total elapsed | **6,574 ms** | 21,879 ms |
| Overall real-time | **5.62×** | 2.02× |
| First clip ready (`readyMs`) | **1,207 ms** | 5,879 ms |
| Playback gaps (`totalGapMs`) | **0 ms** | 0 ms |

*(Without the second-group guard, [unguarded25.json](unguarded25.json) stalled for **874.9 ms** of playback gap on CPU.)*

Sample fixtures are in [fixtures25.mjs](fixtures25.mjs) (8 Vietnamese passages, 30–300 chars):
- **30 chars:** *"Xin chào hôm nay trời đẹp quá!"*
- **300 chars:** *"Khi mùa thu đến, những con phố nhỏ trở nên yên tĩnh hơn. Lá vàng rơi trên vỉa hè, phủ kín lối vào quán sách cũ ở góc đường. Tôi thường ghé qua đó sau giờ làm việc, chọn một cuốn sách hay rồi tìm một chỗ ngồi bên cửa sổ. Từ đây, tôi có thể nhìn thấy mọi người thong thả đi về nhà trong buổi hoàng hôn."*

## Verification & Parity Rules

Across benchmark releases, candidate optimizations must meet:
- Identical sample rate (44.1 kHz) and output sample count
- Waveform parity vs reference: **RMS error ≤ 0.0001** and **max absolute error ≤ 0.001**
- Foreground tab visibility and matched device/backend/thread settings

## Attribution & License

Independent browser adaptation of [dogenthq/KorvaTTS](https://huggingface.co/dogenthq/KorvaTTS) (Apache 2.0). Browser runtime: ONNX Runtime Web 1.31.1. See [LICENSE](LICENSE), [NOTICE](NOTICE), [MODEL_LICENSE.md](MODEL_LICENSE.md), and `vendor/` notices.
