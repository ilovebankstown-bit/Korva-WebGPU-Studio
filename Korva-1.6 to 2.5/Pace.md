# Korva Studio 1.9 · Pace

## Run locally

Extract the full ZIP, or copy the patch into your existing 1.8 folder beside Start-Stable.bat. Launch Start-Pace.bat with Python 3.10+ installed. On other platforms run python3 start_pace.py from the extracted folder. The server opens http://127.0.0.1:8801/studio19.html. Keep its terminal open. Start-Stable.bat still launches 1.8.

For everyday use, choose Generate voice. Fusion 32 is preselected with FP32, seven steps and two WASM threads. The model, pronunciation and audio path are unchanged from 1.8. Limit 64 remains available manually. The GPU limit controls pending dispatches and has no effect on CPU inference.

## Check your system

1. Leave the default short sentence, voice, speed and seed unchanged for comparison with 1.8. Close other GPU workloads and keep power settings constant.
2. Click **Run all 6** and keep the tab visible. Allow several minutes. Stop cancels the benchmark. The benchmark requires WebGPU.
3. Wait for **Benchmark complete** before using **Save comparison JSON**. Check that finished is true and hidden is false. The export contains browser and adapter diagnostics and per-run timings. Review it before sharing.
4. Generate voice reuses the selected worker until settings require a new one. The selection lasts for this tab only.

## Read the results

A warmed Fusion 32 worker alternates with each warmed challenger in randomized challenger order. Each comparison uses three pairs. A challenger needs at least 5% improvement in both median time and median paired saving, with a maximum time no more than 105% of the control maximum. The best qualifying paired saving gets three more pairs in reversed starting order. A failed confirmation keeps Fusion 32. The table shows screening medians, with the control pooled across challengers. Use the matching referenceMs in the JSON for comparisons.

A fresh single worker runs one warmup followed by 20 measured requests. Speed equals returned audio duration divided by synthesis time. For 181,270 samples at 44,100 Hz the 3× threshold is 1,370.14 ms. All 20 must meet the threshold to pass. The p90 is the 18th sorted time. Each block of five reports its median. Startup, playback and export are excluded. responseMs includes worker messaging and any initialization incurred on that request.

Three extra requests follow a five-second pause. Compare them with the last five consecutive requests to investigate whether speed persists. These observations cannot identify GPU clock changes or driver scheduling. Flow host time and vocoder plus wait are host-observed intervals. A separate profiled worker runs after recovery. No diagnostic run contributes to the speed target.

Every evaluated waveform is compared with the first control at the same sample rate and length. Allowed RMS difference is 0.0001 and maximum absolute difference is 0.001. This checks numerical consistency on the test input. Listen to the exported examples for subjective quality.

## Reproduction

The optional Python tests need Playwright and Chromium. Set CHROME to the executable path. flow19.py uses simulated workers to exercise the controller. ui19.py checks seven-step CPU synthesis. smoke19.py performs one-step software WebGPU checks across all six limits. The saved smoke19.json is a simulation of GPU execution and is unsuitable for predicting desktop GPU speed.
