# Korva Studio 2.3 · Persistent engine

Extract the full ZIP or copy the patch beside Start-Schedule.bat in a complete V2.2 installation. Launch Start-Persist.bat with Python 3.10+ or run python3 start_persist.py from the extracted folder. Keep the terminal and browser tab open. The local server uses port 8805. Start-Schedule.bat still opens V2.2.

## Everyday narration

Paste text and choose Read aloud. Each newline or sentence ending followed by whitespace starts a new clip. Abbreviations can cause extra splits. The worker generates the next clip while Web Audio plays scheduled clips. Start after one clip for lower first latency or two for a larger safety margin. No silent spacer is inserted between narration clips. Generate voice retains the earlier paragraph workflow. Different segmentation can change pronunciation and prosody.

The engine stays in the current tab between requests. Changing the backend or WASM threads, profiling, starting the benchmark, pressing Stop or Release engine, or reloading the page can discard it. Stop ends playback and releases the worker. No hidden warmup loop runs during ordinary use.

## Reproduce the performance test

1. Leave the short reference sentence and defaults unchanged. Run persistence test with the tab visible for several minutes. The test uses Fusion 32 and two WASM threads. Up to two model workers are active. The regular default is seven FP32 steps.
2. When Benchmark complete appears, save the comparison JSON. If interrupted, save the partial results and check finished and error. Switching tabs invalidates the run.
3. Without reloading, choose Load test passage and Read aloud. Save run JSON after the last clip. For a second comparison select two clips and repeat. The playback report lists clip readiness, duration, scheduled start time and gaps. totalGapMs excludes initial buffering and silence inside speech. It measures Web Audio scheduling, not acoustic output at the speakers.

## Interpret the 112 requests

- Three separate profile requests come first so an interrupted run can retain queue diagnostics. The explicit queue wait changes scheduling. GPU timestamps, synchronous API time and host latency overlap.
- Four new workers each get 0, 2, 4 or 8 warmups in shuffled order, followed by four timed requests. warmups includes the time spent warming and the first response from worker creation. Zero warmups includes model setup in response time. Table medians use synthesis time only.
- Two blocks compare reused then fresh, followed by fresh then reused. Fresh gets one warmup. Reused gets one warmup and six alternating pairs with a second warmed worker. The peer terminates before ten consecutive timed requests. Each condition has two groups of ten. A pooled 20/20 result does not mean 20 consecutive requests on a single worker. This design tests the complete conditioning procedure. It cannot isolate the effect of each component.
- The last reused worker remains loaded for three recovery requests after each of 5, 15 and 30 seconds. Check the first request separately from the median. The same GPU worker is handed to Read aloud and Generate voice, with two threads selected. requestIndex increments and initMs should be zero on reuse.

At 44.1 kHz the 181,270-sample reference clip needs synthesis within 1,370.14 ms for 3× playback speed. The benchmark verifies equal length and sample rate, peak difference at most 0.001 and RMS difference at most 0.0001 on the repeated sentence. It does not compare different sentences for waveform parity.

## Tests

Optional development tests require Python Playwright and CHROME pointing to Chromium. flow23.py uses simulated workers with shortened delays. probe23.py checks two-step software WebGPU with and without a queue wait. demo23.py runs actual seven-step CPU/WASM playback with two and four clips. These tests do not establish a physical GPU speedup.
