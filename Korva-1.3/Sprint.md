# Korva Sprint 1.2

Copy the patch beside start_optimized.py in an extracted Korva Studio 1.1 directory. The standalone ZIP already includes everything. Run Start-Sprint.bat or python start_sprint.py with Python 3.10+. Open http://127.0.0.1:8794/sprint.html in Chrome or Edge. For first-time model preparation, allow 260 MiB of writable space and keep the terminal open.

The new launcher defaults to seven denoising steps. This is a speed preset using the V1.1 FP32 worker, unchanged models, 44.1 kHz audio and a smaller iteration budget. Audio differs from 32 steps. Listen for noise, dropped consonants and pronunciation changes. Choose Studio 32 for the original quality setting or use Start-Optimized.bat to return to V1.1. No synthesis results are cached.

## Compare on your PC

Choose WebGPU or CPU explicitly under Engine, speed and seed. Choose a single sentence and one of the faster quality settings. Open Compare speed & sound and run the comparison. Leave this tab visible. The test keeps a single worker, warms each setting once, alternates three timed pairs and presents the ratio of median synthesis times. It excludes initialization, file export and playback. Listen to both clips before selecting a preset. Save comparison JSON exports timings, character count and settings without the text. The comparison releases its worker at the end.

## Reproduce the VM screen

Optional Python scripts require Playwright. Set CHROME to the Chromium executable. Run python sweep.py cpu 6 in a disposable copy to compare 32, 10, 9, 8, 7 and 6 steps with the original V1.1 worker. It inserts the extra choices into the original UI, warms each once, then alternates the order across six timed rounds. The software GPU script gpu_pair.py uses SwiftShader, a six-step warmup followed by two timed pairs in opposite order. Both scripts generate WAVs and JSON. The physical GPU is best tested through the in-app comparison.
