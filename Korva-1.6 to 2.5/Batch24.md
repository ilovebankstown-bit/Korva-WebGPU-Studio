# Korva Studio 2.4 · Adaptive sentence batching

Extract the full archive or copy the patch beside Start-Persist.bat in a complete V2.3 or V2.3.1 installation. Launch Start-Batch24.bat with Python 3.10+ or run python3 start_batch24.py from that folder. The local server opens port 8807. Keep the terminal open. Older launchers are unchanged.

## Compare on your hardware

1. Leave the original 59-character Vietnamese passage, Bảo Kim, seed 198, speed 1.05 and seven steps unchanged. Keep the tab visible and close competing GPU workloads.
2. Click Compare whole vs split. Auto uses WebGPU. Selecting CPU runs the same comparison with WASM. The test sets two threads and uses one Fusion 32 worker for all 14 requests. It does not play sound.
3. After Comparison complete, save the comparison JSON. The app retains that worker and selects the tested backend and thread count for the next request.
4. Choose Load test passage and Read aloud with Adaptive selected. Save run JSON after playback. Try Split or Whole with the same passage to compare pacing and pronunciation. Read twice exports two consecutive playbacks together.

## Understand the comparison

One warmup per mode precedes six pairs in alternating order. First PCM is the time from sending the request until the first clip reaches the page. Synthesis time ends when the worker finishes all clips. Real-time speed uses the actual duration produced in each run. A faster complete synthesis may still delay first audio. The comparison reports median paired savings using split synthesis as the denominator.

The text is normalized for whitespace and limited to 300 characters. Each mode checks its own repeat outputs against its warmup for clip count, sample rate, length, RMS error at most 0.0001 and maximum absolute error at most 0.001. The two segmentations can produce different duration, pronunciation and prosody. These checks do not replace listening.

## Narration modes

- Adaptive keeps passages up to 80 characters together. Longer passages start with a sentence or a short portion of a long sentence. After each clip, the page reports queued playback time. The worker estimates milliseconds per character from recent generation and uses 78% of buffered time as a planning budget. The grouping cap varies from 52 to 260 characters. A single longer unit can exceed the budget. These are experimental heuristics.
- Split uses individual sentences or lines. Punctuation followed by whitespace can also split abbreviations.
- Whole groups text up to 300 characters per inference and collapses whitespace. Generate voice retains the earlier paragraph handling independently of the narration selector.

The worker can continue if feedback times out. The two-clip playback option can give more headroom at the cost of a later start. Scheduled gaps measure source timing in Web Audio, not physical speaker output. Audio segmentation is the only model input change. No precision or denoising step reduction was made.

## Verification

Developer tests use Python Playwright with the CHROME executable path. bench24.py runs the real paired CPU check and verifies handoff. test24.py checks CPU narration, probe24.py checks software WebGPU and testplan24.mjs uses Node to test grouping at different buffer levels. VM timings may overlap other tests and cannot predict hardware WebGPU speed.
