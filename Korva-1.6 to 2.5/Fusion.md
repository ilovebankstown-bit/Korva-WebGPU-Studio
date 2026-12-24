# Korva Studio 1.7 · Fusion

## Test V1.6 and V1.7 from one folder

The full ZIP contains the original V1.6 tuner and the optional V1.7 comparison tool. If you already have the V1.6 folder, extract only the small patch into it, alongside start_tuner.py. Keep the original files. Use a writable folder and Python 3.10+. An unprepared folder needs about 800 MiB extra disk space, or about 250 MiB if V1.6 has prepared its graphs. No internet connection or pip packages are needed by either app.

1. Launch Start-Tuner.bat or python start_tuner.py. Run all 8 with the default sentence, then save the completed foreground comparison JSON. Close the tab and stop its server with Ctrl+C.
2. Launch Start-Fusion.bat or python start_fusion.py. If needed, open http://127.0.0.1:8799/studio17.html in Chrome or Edge. It reconstructs the additional model locally and verifies its checksum on startup.
3. Load the saved V1.6 comparison JSON under Compare V1.6 and Fusion. This copies only settings and the winner. It does not reuse timings. Confirm the text because the JSON omits it. Alternatively select Sprint or Batch manually as the V1.6 reference and choose a dispatch limit. Default is Sprint 16.
4. Press Compare versions. Stay on the tab with other GPU workloads idle. Auto and WebGPU compare GPU paths. Select CPU for a WASM comparison. Listen to both clips and save the comparison JSON. The regular Generate button uses the estimator currently selected. Use Stop to release a stalled worker.

## Method and limits

The reference uses the actual V1.6 worker and original models. Fusion uses V1.5's unpadded attention changes, the Matrix layout for 51 pairs of 1×1 convolutions and a GELU operator in place of each expanded activation. Matrix weights are transposed without quantization. The number of steps remains seven by default. Voice assets, vocoder and audio processing are unchanged. The runtime decides how to execute the operators. This is not a guarantee of fewer GPU dispatches. Floating-point rounding can change the waveform.

One untimed warmup per arm and three timed alternating pairs share a dispatch limit, engine settings and text. To qualify, Fusion must lower median and paired median synthesis time by at least 5%, keep sample length and stay within 0.0001 RMS and 0.001 peak absolute error from the reference. A qualifying candidate is checked again with three pairs in reverse order. The baseline worker stays resident and the candidate is reloaded. GPU profiling uses a separate worker after selection. The CPU test runs 8 or 15 renders. WebGPU runs 10 or 17, counting the profile and its warmup. Each request has a four-minute timeout. Allow memory for two loaded models. The reference is retained on failures, waveform mismatches or backgrounding. Compare the same configuration on each device. Reusing a winner from another device might be suboptimal.

All comparison timing excludes initialization and profiling. Browser-exposed adapter identity can be missing. The seven-step setting is a speed and quality tradeoff relative to Studio 32. To revert, reopen Start-Tuner.bat. No older file is replaced by the V1.7 patch.

## Reproduction

Developer scripts require Python Playwright and a Chromium executable specified by CHROME. Run the launcher once before testing. Tests can overwrite result files, so use a separate copy. ui17.py tests a sample import, cancellation and real CPU comparisons. flow17.py injects simulated worker outcomes to check selection and error handling. parity17.py compares CPU waveforms. smoke17.py and gpu17.py exercise software WebGPU, while bench17.py exports WAVs from the default prompt with SwiftShader. These emulator results cannot predict physical GPU speed. fusion17.py and delta17.py require NumPy and ONNX 1.24.0 to regenerate the optional patch from the original static15 graph.

Independent browser adaptation of dogenthq/KorvaTTS, Apache 2.0. See LICENSE, NOTICE, MODEL_LICENSE.md and vendor notices. The original checksum manifest covers only V1.0.
