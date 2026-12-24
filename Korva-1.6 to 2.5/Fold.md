# Korva Studio 2.1 · Fold

Extract the full ZIP, or copy the patch files beside Start-Resident.bat in a 2.0 folder. Run Start-Fold.bat on Windows with Python 3.10+ installed, or python3 start_fold.py from this directory. Keep the console open. The server opens port 8803. The first launch reconstructs a 245 MiB graph locally with a SHA-256 check. The old launcher remains available.

## Test with one click

Use **Compare projections** in a visible WebGPU tab. Keep the original sentence, Bảo Kim, seed 198, speed 1.05, two threads and seven steps. Wait for Benchmark complete and use **Save comparison JSON**. The JSON contains device and timing diagnostics. Review before sharing.

Fusion 32 remains the reference. Fold 32 precomputes the learned per-channel scale in the second linear projection of 51 ConvNeXt blocks. Scaling each output column and bias before the matrix multiply changes FP32 rounding. The model weights on disk in the original build are unchanged. No precision or step reduction is used. Resident buffers and graph capture are excluded.

The two arms alternate for six pairs. Selection needs both median and median paired savings of at least 5%, a maximum no more than 105% of the reference maximum, and waveform parity. Six new pairs confirm a qualifying result. The reference worker stays open during screening and confirmation. A fresh selected worker gets one warmup, 20 timed requests and three recovery requests after five seconds idle. The speed goal uses delivered audio duration divided by three. The selection lasts for this tab. A manual Fold selection bypasses comparison. Use the reference for untested content if exact reproducibility matters.

## Profiling

The two ordinary diagnostic profiles record submissions, copies and timestamped compute passes. A separate final shader probe splits step two into single-dispatch compute passes and groups by pipeline or shader label and source fingerprint. It displays the eight most expensive groups. Use **Profile shaders** and **Save run JSON** for a manual probe. The comparison export includes the detailed row under stage profile shaders, trace.gpuPassTimes.kernels. Lack of timestamp support can leave this empty. Fingerprints are implementation specific. One model operator may launch several dispatches and many nodes can share one shader. The split changes scheduling and adds overhead. Use unprofiled pairs for speed decisions.

## VM checks

The seven-step SwiftShader probe used Xin chào. and returned 38,192 samples per arm. Peak absolute difference was 0.00001033 and RMS difference was 0.0000009363, inside the 0.001 and 0.0001 acceptance limits. The samples differ. No listening study or physical GPU benchmark has been performed. Step dispatch totals were 8,092 and 7,735. This misses the 6,000 target. The separate two-step probe measured 1,156 and 1,105 dispatches in step two. The largest MatMul shader group took approximately 83% of measured step-two time in both arms on SwiftShader. Probe workloads overlapped on the VM, so the wall times cannot establish a speed improvement.

The optional seven21.py and detail21.py probes require Python Playwright and Chromium specified via CHROME. flow21.py tests the UI with simulated workers. fold21.py and delta21.py are developer rebuild tools requiring ONNX. Normal startup requires no pip installation.
