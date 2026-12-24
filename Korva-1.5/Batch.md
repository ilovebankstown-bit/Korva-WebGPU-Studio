# Korva Studio 1.5 · Batch

Use either the full ZIP or the patch. Copy patch files beside start_adaptive.py in an extracted V1.4 folder. Run Start-Batch.bat or python start_batch.py with Python 3.10+. Open http://127.0.0.1:8797/studio15.html in Chrome or Edge if needed. Allow 530 MiB of extra space for derived models in a new full install, or 250 MiB if Sprint 1.1 models are already prepared. All models and runtime files are local. Keep the terminal open until done.

## Test on your device

1. Under Engine, speed and seed, select WebGPU explicitly. Use the default sentence, Bảo Kim, seven steps, speed 1.05, seed 198. Keep the same thread setting across tests.
2. Click Tune this device. Keep this tab visible. This compares Sprint and Batch, never Matrix. It creates two workers sequentially, retains both, warms each once, then measures three alternating pairs. Listen to both samples and save the comparison JSON.
3. Sprint is the default. Batch is selected for this tab only if it improves both the median time and the median paired time by at least 5%, with matching sample lengths, RMS difference at most 0.0001 and maximum error at most 0.001 against the first Sprint output. A hidden tab, device inconsistency, or error blocks promotion. Browser privacy limits can hide adapter identity. A 240-second timeout applies to each tuning request. Two loaded workers require more memory. Use Stop if needed.
4. To measure normal warm speed, click Generate twice on your chosen estimator, then Save run JSON. For a diagnostic, choose Batch explicitly, click Profile GPU twice, and save the second report. Profiling forces WebGPU and can affect timings. It is disabled for tuning and ordinary requests.
5. The V1.4 launcher remains available. Batch automatically retries Sprint after reported inference failures outside profiling. Auto mode also allows a CPU fallback.

## Implementation

The new estimator is valid only for the bundled batch-one, unpadded inference path with 64-wide attention heads. The word Batch refers to grouping GPU dispatches, not synthesizing multiple texts in parallel. The graph replaces two no-op style expansions, fixed rotary half-width calculations and redundant mask selections. The worker configures the ONNX Runtime WebGPU provider to allow up to 128 pending dispatches. The model stays FP32. Sampling, the vocoder, voices and seven-step default are unchanged. This is a graph and scheduling experiment. No standalone custom shader is injected into speech synthesis.

Profile reports count calls visible in JavaScript. A zero or missing mapAsync count does not rule out internal synchronization. GPU timestamps cover observed compute passes when supported. They exclude gaps between passes and CPU work. They may be quantized. Check trace.gpuPassTimes.count and skipped before interpreting totals. If timestamps are unavailable, API counts remain useful. Host loop time can move into the final vocoder wait when readbacks are removed. Compare complete synthesis time.

This independent adaptation uses dogenthq/KorvaTTS and the original notices under Apache 2.0. See LICENSE, MODEL_LICENSE.md, NOTICE and the vendor licenses. Original checksums cover V1.0 assets only.

## Developer reproduction

Run the launcher once first. Optional tests need Playwright and Chromium with CHROME set to its executable. Use a disposable folder. probe15.py and bench15.py use SwiftShader explicitly. The former captures a diagnostic and the latter runs cold then warm per graph, Sprint first. validate15.py tests the CPU UI and tuner. parity15.py compares CPU samples via standalone worker copies. Developers rebuilding the patch can use rewrite15.py then delta15.py with ONNX and NumPy on the V1.1 graph. Keep the graph and weight versions fixed.
