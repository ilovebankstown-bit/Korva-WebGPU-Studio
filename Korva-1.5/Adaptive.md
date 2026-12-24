# Korva Studio 1.4 · Adaptive

Extract the full archive or copy the patch beside start_matrix.py in a clean Matrix 1.3 folder. Launch Start-Adaptive.bat or python start_adaptive.py with Python 3.10+. First launch builds and verifies local model files. Allow about 520 MiB extra disk. Open http://127.0.0.1:8796/studio14.html in Chrome or Edge. Keep the terminal open. Ctrl+C stops the server. The app needs no Internet access.

## Generate

Sprint with seven FP32 denoising steps is the default. Generating has no tuning delay. Auto prefers WebGPU and retries CPU on reported GPU errors. A failed Matrix render retries Sprint. Explicit GPU mode never silently selects CPU. Stop releases the worker. Use the original Sprint launcher for rollback.

## Tune this device

Choose a representative sentence of up to 300 characters. For a GPU-only comparison explicitly select WebGPU under Engine, speed and seed. Leave the tab visible and other GPU tasks idle. Press Tune this device. The app initializes two workers sequentially, keeps both in memory and warms each once. It times three alternating pairs at identical settings, excluding initialization and playback. Two loaded models can be too large for constrained devices. Use Stop and continue with Sprint if needed.

Matrix wins only if its median synthesis time is at least 5% lower, median paired reduction is at least 5%, all sample lengths match and every waveform stays within 0.0001 RMS and 0.001 peak absolute error from the first Sprint output. The reported backend, exposed adapter data and WASM thread count must match. Blank hardware identifiers can prevent physical adapter verification. Switching tabs invalidates selection. Failures and close results retain Sprint. Listen to both samples before relying on the result.

The chosen graph is applied in this tab. Changing engine, voice, language, speed, seed, step count or thread setting resets an automatic choice. Reload to clear it. The tuner releases its workers, so the next normal request includes startup. No global hardware preset is installed. Save comparison JSON includes all timings and errors without the input text.

## Profile GPU

Select the estimator to diagnose and press Profile GPU. This forces one WebGPU render, even if CPU is selected. Save run JSON below the waveform. Use a second profile for a warm run. Each report includes browser-exposed adapter fields, per-stage API call counts, and wall time until observed mapAsync and onSubmittedWorkDone promises resolve. Missing fields can reflect browser privacy limits. A missing call count means no call was observed by the hook. Internal driver work and runtime calls bypassing JavaScript are invisible. Wait intervals may overlap. These are not GPU timestamps. Profiling adds overhead and is disabled when tuning and during normal synthesis.

## Research

The UI and worker adapt Matrix 1.3. See LICENSE, NOTICE and MODEL_LICENSE.md. No model weights, inference math or audio processing were changed. Optional developer scripts require Python Playwright, Chromium via CHROME and NumPy for the shader test. Run the launcher once before testing. Run the scripts in a disposable copy to preserve recorded results.

validate14.py tests CPU synthesis and the tuner. probe14.py uses SwiftShader to test GPU tracing and Auto fallback. wgsl14.py checks projection14.wgsl on 34,816 synthetic FP32 outputs against a float64 reference. This experimental tiled kernel combines projection, bias and approximate GELU. Maximum absolute error was 8.58e-8 on this input. It is excluded from synthesis until real layer accuracy and performance are measured.
