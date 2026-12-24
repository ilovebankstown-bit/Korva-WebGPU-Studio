# Korva Studio 1.6 · WebGPU tuner

Use the standalone ZIP or copy the patch beside start_batch.py in an extracted Korva Batch 1.5 folder. Run Start-Tuner.bat or python start_tuner.py with Python 3.10+. Keep the console open. The app runs locally at http://127.0.0.1:8798/studio16.html in Chrome or Edge. Allow about 530 MiB extra for the derived graphs on a fresh standalone install. No Internet access or pip packages are needed for normal use.

## One benchmark, one report

1. Keep the default Vietnamese sentence, Bảo Kim, seed 198, 1.05 speed and seven steps for comparison with the earlier runs. Use one short paragraph. Leave other GPU workloads idle.
2. Press Run all 8. It forces WebGPU even when the normal engine setting is Auto or CPU. Keep the tab visible for several minutes. Two sets of sessions can be resident at once. Stop cancels the benchmark. An error retains Sprint 16 and allows a partial report.
3. Read the highlighted result and listen to the reference and final selection. Save comparison JSON downloads korva-tuner-1.6.json, including timings and the final profile. The text and audio are excluded. Save run JSON belongs to normal renders and is a different report.
4. The result applies in the current tab. Reload to return to Sprint 16. Changing synthesis settings clears an automatic choice. Manual estimator and limit controls are always available when idle. Normal generation can use CPU fallback in Auto mode. The dispatch limit has no effect on CPU.

## Method

All eight configurations run the existing Sprint or Batch graph with the WebGPU provider's maxNumPendingDispatches explicitly set to 16, 32, 64 or 128 across accelerated sessions. This setting caps pending dispatches. The provider may flush earlier. No change to weights, steps, vocoder, or sampler is involved. Matrix and older launchers remain available in the full ZIP.

The tuner keeps one warm Sprint 16 reference. Seven challengers run in randomized order, one worker at a time alongside the reference. Each worker gets an untimed warmup. Within each block three timed pairs alternate the starting arm. Each pair is sequential. Timed runs disable profiling. The table shows each arm's median synthesis time, with the reference row pooled over the screen. The percentage uses the median of the three within-pair time reductions. Use each block's referenceMs for its local baseline. Startup, PCM comparison and playback are excluded.

Qualification requires at least 5% improvement in both the ratio of medians and median paired reduction, consistent device information and matching sample counts, RMS error at most 0.0001 and maximum absolute error at most 0.001 versus the first Sprint waveform. The best qualifying paired reduction is retested with a fresh candidate worker and three new pairs with reversed order. The selection must qualify twice. The baseline worker stays loaded through confirmation. A hidden tab invalidates selection. A reference mismatch or backend error stops the test. Browser privacy can obscure device identity. Passing waveform checks does not establish perceptual quality.

The selected configuration is profiled in a separate worker with a warmup and a second recorded profile. Both rows are diagnostic only. Total work is 52 renders with no confirmation or 59 with confirmation. The timeout is four minutes per render. Profiling uses the V1.5 trace module and depends on available WebGPU features. The regular Profile current button can profile a manual selection.

## Developer checks

The package includes optional Playwright tests. Set CHROME to a Chromium binary and run from a writable copy. ui16.py checks real seven-step CPU inference and cancellation. flow16.py uses deterministic simulated worker outcomes for winner selection, ties, waveform drift, failures, and cancellation. smoke16.py uses SwiftShader with a single diagnostic step on each graph and limit to validate runtime configuration. Its timings are not hardware speed measurements. The full multi-pair GPU benchmark is intended for the target device.

This browser adaptation uses dogenthq/KorvaTTS under Apache 2.0. V1.6 changes the worker configuration, launcher, UI and benchmarking. See LICENSE, MODEL_LICENSE.md, NOTICE and runtime notices. The original SHA256SUMS applies to original files only.
