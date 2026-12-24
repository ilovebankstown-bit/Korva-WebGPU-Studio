# Korva Studio 2.5 · Adaptive batching

Extract the full ZIP or put the patch files beside Start-Batch24.bat inside V2.4. Use Python 3.10+ and open Start-Batch25.bat on Windows or run python3 start_batch25.py in that folder. The local server uses port 8808. Keep the console and tab open. The old launcher still opens V2.4.

## Hardware test

1. Keep the defaults for comparison with prior versions. Bảo Kim, Vietnamese, speed 1.05, seed 198, seven FP32 steps, Fusion 32 and two WASM threads.
2. Click Test 8 lengths. Auto selects WebGPU for this benchmark. For a separate CPU run choose CPU in engine settings. Keep the page visible until completion. This can take several minutes.
3. Save comparison JSON. The test uses fixed Vietnamese passages in fixtures25.mjs and ignores the text area. There is no playback during this test.
4. Without reloading, click Load long passage and Read aloud with Adaptive selected. Save run JSON after the last clip. Check playback.totalGapMs, per-clip leadMs, gain, peak and bufferMs. If using a different voice, recalibrate first. Read twice can compare two runs on the same worker.
5. For a direct comparison on your own text, use the same passage and settings in Split or Whole. Changing sentence boundaries can affect voice rhythm, duration and pronunciation.

## What the results mean

Each length has one initial warmup and three timed requests. The first measured order is shuffled, the second reverses it, and the third rotates it by four places. One worker runs all 32 requests and stays available for the following narration. The test checks rate, clip lengths and waveform consistency against the warmup of the same length. Allowed RMS error is 0.0001 and peak absolute error is 0.001. The 3× goal uses returned audio duration divided by synthesis time. Peak is the largest absolute raw sample over the measured trials. A value above one triggers attenuation. Margin is the median audio duration minus the median response time. It estimates available time for a similar next batch. Use the live playback test for actual scheduling gaps. These metrics cannot detect all audible issues.

The calibration fits a straight line to median synthesis time versus character count. The intercept is constrained to be nonnegative and the slope positive. Each length uses a different text, so this is an approximation. Only matching backend, thread count, voice, language, step count and speed use the fitted model. Calibration stays in the tab. Before calibration the heuristic starts with 1,400 ms fixed and 12 ms per character. Live measurements adjust the estimate within a narration.

## Batching rules

Adaptive combines passages of up to 160 characters. Longer passages start with a target of 60–100 characters, preferring sentence boundaries. When the first clip leaves less than 5.5 seconds queued, the second group has a conservative 60–95 character target. Later groups target 120–240 characters, allowing up to 300 when estimated cost fits within 85% of queued time. Shorter groups can occur when the next sentence will not fit. The minimum target can exceed the available buffer. It is intended to avoid excessive short requests and cannot guarantee gapless playback. Two-clip startup can provide more headroom. Split and Whole remain available.

Peak handling is unchanged. Live audio uses per-clip attenuation when needed, while WAV export uses one gain for the whole passage. The saved PCM hash covers raw samples before attenuation. Review loudness by ear as well as checking peaks.

## Development

Optional CPU/WASM tests use Playwright with CHROME set to the Chromium executable. Run bench25.py for the length sweep and handoff, live25.py for a separate uncalibrated narration test and node testplan25.mjs for grouping and fit checks. The VM reports are examples, not measurements of your GPU.
