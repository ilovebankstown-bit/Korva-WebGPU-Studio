# Korva Studio 1.8 | Fusion stability benchmark

Extract the full archive or copy the patch into an existing 1.7 folder beside Start-Fusion.bat. Use Python 3.10+ and a WebGPU browser. Run Start-Stable.bat on Windows or python start_stable.py from this directory. Leave the console open. The local server uses port 8800. The older launcher still opens 1.7.

Generate voice starts with Fusion 64, FP32, seven steps, two WASM threads, Bảo Kim, speed 1.05 and seed 198. Use the original sentence to compare runs. CPU mode bypasses GPU dispatch tuning.

## Test on your computer

1. Close other GPU workloads. Click Run all 5 once and keep the tab visible. Allow several minutes. Stop releases the workers.
2. Review the ten warm synthesis times. The 1.5 second target requires ten hits out of ten. Startup, WAV export and playback are excluded. The nearest-rank p90 is the ninth sorted time.
3. Save comparison JSON. It contains device and timing diagnostics. Review before sharing. Generate voice reuses the selected warm worker with matching settings in this tab. Reload to reset.

Fusion 64 remains the control. Each challenger gets one warmup and three alternating pairs in a randomized challenger order. Both median and median paired improvement must reach 5%, with worst time at most 105% of the paired control maximum. The leader by paired gain repeats with opposite starting order. The table shows screening results. The JSON also contains confirmation and independent ten-run validation. Selection is relative, so a winner can still miss the absolute target. A hidden tab invalidates selection. PCM must match the control length with RMS difference at most 0.0001 and peak difference at most 0.001. The final trace runs separately.

## VM checks and limitations

SwiftShader with one denoising step produced identical PCM hashes across limits 32, 64, 96, 128 and 256. First-step submission counts were 52, 35, 28, 26 and 20. Fewer submissions alone do not predict speed. See smoke18.json. The simulated browser tests cover selection, ties, drift, failure and cancellation. Physical GPU performance remains unmeasured for 1.8.

The experimental capture18.py probe failed because the runtime requested an external buffer at input/output index 1. Capture stays disabled. Investigate preallocated GPU bindings for fixed shapes before retrying. This release reuses the Fusion graph from 1.7. It does not change model precision or reduce default steps.
