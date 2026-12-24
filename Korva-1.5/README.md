# Korva WebGPU Studio

Independent local browser port of [KorvaTTS](https://github.com/dogenthq/KorvaTTS). The complete ZIP includes the four models, all ten voice styles, vocabulary and runtime. No model download, pip packages or cloud speech service required.

## Start

1. Extract the entire ZIP to a normal folder. Use a current desktop Chrome or Edge with hardware acceleration enabled and Python 3.10+ installed.
2. On Windows double-click Start-Korva.bat. Alternatively run `python start.py` or `python3 start.py` in the extracted folder. Keep the console open. If necessary open http://127.0.0.1:8791/ in Chrome. Opening index.html directly will not work.
3. Click Generate voice. Use the player to listen and Save WAV to export mono 44.1 kHz 16-bit audio. Stop cancels inference and releases the worker. Press Ctrl+C in the console to stop the server.

The server only listens on loopback. Keep private files outside the served folder. Text and generated speech stay in your browser. Save run JSON exports timings and settings without the text. The check page exports its own fixed test sentence.

## Quality and speed

Keep Studio (32 steps), 1.05 speed and seed 198 for the sample. The default input is “Xin chào, hôm nay trời đẹp quá. Chúc bạn một ngày thật vui!” Use Vietnamese for Vietnamese passages and English for English text. Use blank lines to separate paragraphs. Long inputs split into chunks of up to 300 characters with 300 ms of silence between chunks. The player waits for the complete clip.

Preview and Balanced trade model iterations for speed and can sound rougher. There is no low-bit weight compression or added noise suppression. The worker applies tail cleanup and a short fade, then the exporter attenuates the whole clip only if its peak exceeds full scale. Browser seed values use a different Gaussian generator from NumPy.

Auto requests a high-performance WebGPU adapter. It retries on WASM if GPU setup or inference reports an error. If a driver stalls, click Stop and choose CPU explicitly. Explicit WebGPU mode surfaces errors. For stable repeat tests leave the tab open and use the same backend. On memory-constrained devices try shorter paragraphs. GPU support, speed and sound may vary.

## Implementation and measurement

- The text encoder and duration predictor use WASM. The vector estimator and vocoder request WebGPU with WASM support for unsupported operations. Each denoising step hands its GPU tensor directly to the next step, then to the vocoder. Internal runtime transfers are still possible.
- Sessions initialize in sequence and persist across requests. Only selected voice styles load, then remain cached. The local server enables cross-origin isolation for threaded WASM.
- The four FP32 ONNX graphs were simplified offline with ONNX Runtime BASIC optimization. The vector estimator went from 3,677 nodes to 1,857. Node counts alone cannot predict speed.
- Open Check audio accuracy to compare two consecutive runs with a stored little-endian float32 WASM waveform. Both use “Xin chào.”, Bảo Kim and 32 steps. Lower RMS and peak error indicate closer waveforms. Differences in waveform length or timing need listening checks. This test cannot measure naturalness.
- Save results for each backend. Compare synthMs on the second run and initMs on the first. For hardware comparisons run several rounds in alternating order, keep other GPU work idle and record the actual adapter from the browser. flowHostMs measures host time. vocoderAndWaitMs includes waiting for outstanding GPU work. Neither is an isolated GPU timestamp.
- A development check with identical initial noise and the default prompt measured RMS error 5.49e-7 between browser WASM and original Python inference across 181,270 samples. The shared-noise fixture was only used for validation. Physical GPU performance has not been established.

## Attribution

See LICENSE, NOTICE, MODEL_LICENSE.md and vendor notices. Original assets from [dogenthq/KorvaTTS](https://huggingface.co/dogenthq/KorvaTTS). The browser runtime is ONNX Runtime Web 1.31.1. Use voices responsibly and disclose synthetic speech where appropriate.
