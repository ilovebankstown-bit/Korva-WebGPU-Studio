# Korva Studio 2.2 · Schedule

Extract the full ZIP or copy the patch files into a working V2.1 folder beside Start-Fold.bat. Start-Schedule.bat launches the new version. Other platforms can run python3 start_schedule.py from the extracted folder. Python 3.10+ and a recent WebGPU browser are recommended. Keep the terminal open. The server runs locally on port 8804.

## Primary test

Use the original Vietnamese sentence, Bảo Kim, seed 198, speed 1.05 and seven FP32 steps. Select **Test worker scheduling**. Keep the tab visible, close competing GPU workloads and allow several minutes. Up to two models are loaded simultaneously. Click **Save comparison JSON** after Benchmark complete. Partial reports are available after each group. Review device details before sharing.

Generation stays on Fusion 32. Repeated Generate requests reuse the same worker while backend settings match. The experiment does not change your normal settings or automatically promote a thread count.

## How to read the 104 requests

- A warms once and runs five times alone. B warms once and stays idle for five more requests on A.
- A and B alternate sequentially for six pairs. Both run Fusion 32, isolating worker identity from graph choice. This differs from V2.1 where B ran Fold.
- B terminates. The original A immediately handles 20 consecutive requests. Then A terminates. C warms once and runs 20 consecutive requests. Fresh means one new worker for the block. Startup and warmups are excluded from the medians.
- C runs six more requests with pauses matching B's six response times. Compare this with the alternating and continuous blocks. The actual pauses are exported. This checks whether pacing alone might explain the change.
- Individual workers test 1, 2 and 4 WASM threads in randomized order followed by reversed order. Each block uses one warmup and four timed runs. Each reported thread median pools eight requests. The scheduling stages above always use two threads.
- A diagnostic worker warms once and then runs a plain profile and a profile with an explicit queue completion wait after the flow loop. These three requests are excluded from speed results.

The 3× target uses actual returned sample count divided by sample rate and three. Waveforms must have the same length and rate, RMS error at most 0.0001 and maximum error at most 0.001. A mismatch stops the comparison.

The single sequence can be affected by order, driver caches, competing workloads, and changing clocks. Repeating it helps. Worker termination does not guarantee instant release of all driver allocations.

## Diagnostics

sampledApiMs sums synchronous host durations inside selected WebGPU calls. It is a partial measure of encoding overhead. It excludes JS and WASM work outside those calls. fenceMs measures remaining queue completion latency at the boundary, including possible earlier work and host scheduling. The wait itself changes execution. gpuMs sums instrumented compute passes where supported. Do not add or subtract these overlapping intervals to estimate pure GPU waiting. The Profile shaders button runs a separate step-two shader breakdown.

## Optional WGSL lab

After the scheduling test, open the separate WGSL projection lab and click Test WGSL. Save its own JSON. It uses deterministic synthetic FP32 matrices with 64 rows and weight shapes 512 × 2048 and 2048 × 512. Simple and 16 × 16 tiled kernels are compared. For the second shape both use a separate bias, transpose, scale and residual pass. The fused variant incorporates that pass into the tiled kernel. Each variant checks 512 sampled outputs against a CPU calculation with absolute tolerance 0.00001 and records six submission-to-completion trials. This is a synthetic experiment outside synthesis. It cannot establish an ONNX Runtime speedup.

## VM verification

The software WebGPU probes produced equal PCM hashes with and without the queue wait at two and seven steps on Xin chào. Seven-step CPU hashes matched with 1, 2 and 4 threads. The lab passed numerical checks, with simple kernels fastest on SwiftShader. The full scheduling workflow was tested with simulated workers, including failure, cancellation and drift. Hardware scheduling performance remains unverified. Optional development tests require Python Playwright and CHROME pointing to a Chromium executable.
