# KorvaTTS WebGPU 2.0 · Resident

Extract the full build or place the patch files next to Start-Pace.bat inside the 1.9 directory. On Windows run Start-Resident.bat with Python 3.10+ installed. Elsewhere run python3 start_resident.py. Keep the terminal open and use the local browser page on port 8802. No model download is required. Start-Pace.bat remains available.

## Measure the change

Keep the default Vietnamese sentence, Bảo Kim, seed 198, speed 1.05, two WASM threads and seven FP32 passes. Click **Compare GPU buffers** with the tab visible. Allow several minutes. After **Benchmark complete**, click **Save comparison JSON**. The export includes device diagnostics and timings. Review it before sharing.

Both arms run the same Fusion graph with pending dispatch limit 32. The reference keeps the 1.9 tensor management. Resident preallocates two latent buffers, alternates their input and output roles, and reuses allocations for CPU-originating estimator inputs across passes. Per-request data is refreshed even when dimensions match. A shape change replaces the pool. Condition outputs stay on the GPU for the segment. The app adds no per-pass CPU readback or explicit queue fence. No new operator fusion or FP16 conversion is included.

Each arm gets a warmup. Six alternating pairs screen the change. A candidate needs at least 5% median and paired improvement, a worst time within 105% of control worst time and matching waveform checks. Six new pairs with reversed starting order confirm a qualifying result. The reference worker remains loaded during confirmation. The candidate worker is recreated. A failed screen retains Fusion 32. Selection is temporary for this tab. You can also select Resident manually. If ordinary Resident synthesis throws an error the app retries the reference. Automatic mode can then retry CPU.

A new worker warms once then runs 20 times. The 3× target uses delivered PCM duration divided by three. Recovery follows a five-second pause. The separate profile runs compare both paths when available. Inspect profiles.reference and profiles.bound for submission, dispatch and copy counts. Host pass intervals include runtime work and waiting. Timestamp sums cover instrumented compute passes only. Do not subtract them from host time to infer queue wait. Missing timestamps are reported as null. Use unprofiled synthesis medians for decisions.

PCM length and rate must match. Maximum absolute difference must stay within 0.001 and RMS difference within 0.0001. This benchmark does not test every voice or input.

## Engineering notes

Graph capture is excluded from the UI. The experimental worker path named capture supplied external input and output buffers but the software WebGPU runtime failed during bind-group creation with an undefined GPU buffer. No replay speed claim is supported.

Optional development probes use Python Playwright and a Chromium executable specified by CHROME. Run probe20.py for two steps, replay20.py for repeated requests, seven20.py for seven steps and flow20.py for simulated controller tests. The saved software GPU traces are correctness checks. They do not predict hardware speed.
