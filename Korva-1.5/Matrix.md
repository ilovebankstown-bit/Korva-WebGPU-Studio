# Korva Matrix 1.3

Extract the standalone ZIP or copy the patch beside start_sprint.py in an extracted Sprint 1.2 directory. No pip or internet connection is required for the app. Run Start-Matrix.bat on Windows or python start_matrix.py using Python 3.10+. The server opens http://127.0.0.1:8795/matrix.html on loopback. Use Chrome or Edge. Keep the terminal open. Press Ctrl+C to stop.

Allow 520 MiB of additional disk on first launch of the standalone package, or 260 MiB if Sprint is already prepared. The launcher builds the graphs from the original weights and verifies the output checksums. Use Start-Sprint.bat for the previous version.

## Choices

Matrix is the new experimental estimator. Optimized selects the Sprint 1.2 estimator. V1.0 control runs the original graph. The new page initially selects six WASM threads on systems reporting at least eight logical processors and Automatic otherwise. Six was best in a limited VM screen. Try Automatic or fewer threads if it is slower on your CPU. WASM thread count also affects CPU work within GPU mode. Keep seven steps to compare with Sprint. Studio 32 remains available.

To check your hardware, explicitly select WebGPU or CPU and open Compare Sprint and Matrix. Keep the tab visible. The tool runs one graph at a time, one warmup then three timed runs, with identical settings. Compare median synthesis times and play the two samples. Results include raw PCM hashes. A mismatch means further checks are needed. Download the JSON before navigating away. Fixed test order can bias times. The regular Auto mode can retry the CPU control on GPU errors. Stop releases a running worker.

## Implementation and scope

Matrix rewrites 51 pairs of width-one convolution layers as FP32 matrix multiplies with bias. The intermediate activation remains time-major across the two projections. The code retains the original error-function activation, spatial convolutions, sampler, iteration count, voice data and vocoder. The mathematical operations are equivalent. Different runtimes may round differently. Derived graphs and scripts adapt dogenthq/KorvaTTS, Apache 2.0. See LICENSE, NOTICE and MODEL_LICENSE.md. SHA256SUMS covers the original V1.0 files.

## VM CPU benchmark

Chromium 158.0.8127.0, Bảo Kim, 59 characters, Vietnamese, speed 1.05, seed 198, seven steps. Each arm used a separate tab, one initial request, and six warm requests with alternating order. The timed tab was foregrounded. All 21 PCM hashes matched. These are single-VM results.

| Graph | Threads | Median warm synthesis | Median host time in step loop |
|---|---:|---:|---:|
| Sprint | 4 | 1,435 ms | 1,205 ms |
| Sprint | 6 | 1,220 ms | 1,016 ms |
| Matrix | 6 | 1,066 ms | 888 ms |

The graph change reduced warm synthesis by 12.6% at six threads. The combined reduction versus four-thread Sprint was 25.7%. No physical GPU result is established by this test. Host times include waiting.

## Reproduction

After preparing the app, optional Python Playwright tests require CHROME pointing to Chromium. Run python race.py cpu 6 in a disposable copy for the CPU comparison. The harness injects worker choices into the Sprint page. Use validate_matrix.py for comparison UI and regression tests. swift.py gpu 1 point-4 fast-4 forces software rendering and tests cold requests only. Keep the original JSON files elsewhere before running. For rebuilding only, point.py and builddelta.py require ONNX and NumPy. They use the V1.1 unpadded graph and should run only in a disposable copy.

## Additional quality checks

The strict bit-equality assertion in validate_matrix.py failed on short Vietnamese speech. Run parity.py to quantify the differences. All five segments matched length. The main Bảo Kim prompt and Gia Bảo English matched exactly. RMS differences were 0.000000603 for “Xin chào.” and 0.00000200 and 0.00000283 for the two Khánh Vy segments. Maximum absolute difference across the CPU checks was 0.00008072 at unit scale. Small numerical differences can occur from changing floating-point evaluation order. This is not a listening study. Use the original Sprint graph if exact reproduction is required. The comparison screen, cancellation, and WAV download were also exercised.

Use the original V1.2 launcher for rollback. The included developer tests assume the Matrix launcher has prepared all graphs. Measurements in race.json and parity.json are from the VM. A hardware comparison on your computer is needed before assuming it will meet the same latency target.
