import { fixtures } from './fixtures25.mjs';
import { fit } from './plan26.mjs';

const CACHE_NAME = 'korva-v2.7-mini-v2';
let calibration;
const modelKey = o => [o.mode, o.threads, o.limit, o.lang, o.voice, o.steps, o.speed].join('/');
const $ = id => document.getElementById(id);

const VOICES = {
  bao_kim: 'Bảo Kim (Female)',
  khanh_vy: 'Khánh Vy (Female)',
  ngoc_huyen: 'Ngọc Huyền (Female)',
  phuong_linh: 'Phương Linh (Female)',
  quynh_nhu: 'Quỳnh Như (Female)',
  gia_bao: 'Gia Bảo (Male)',
  hoang_nam: 'Hoàng Nam (Male)',
  huu_dat: 'Hữu Đạt (Male)',
  quang_huy: 'Quang Huy (Male)',
  thanh_phong: 'Thanh Phong (Male)'
};
for (const [id, label] of Object.entries(VOICES)) $('voice').add(new Option(label, id));

$('text').oninput = () => $('count').textContent = $('text').value.length + ' / 5000';
$('text').oninput();

let worker, backend, audioUrl, reportUrl;
const pageId = crypto.randomUUID(), historyLog = [];
function record(event, info = {}) {
  historyLog.push({ event, atMs: Math.round(performance.now()), ...info });
  if (historyLog.length > 40) historyLog.shift();
}
record('page opened', { navigation: performance.getEntriesByType('navigation')[0]?.type, coi: self.crossOriginIsolated });
document.addEventListener('visibilitychange', () => record(document.visibilityState));
function reset(reason) { if (worker) { record('worker released', { reason }); worker.terminate(); worker = null; } }
let repeat = null;

function busy(on) {
  if (!on) repeat = null;
  for (const id of ['twice', 'release', 'listen', 'demo', 'trace', 'pair', 'go', 'clearCache']) $(id).disabled = on;
  $('stop').hidden = !on;
  for (const el of document.querySelectorAll('textarea,input,select')) el.disabled = on;
}
function show(s) { $('status').textContent = s; }

function wave(pcm, sr, gain) {
  const buf = new ArrayBuffer(44 + pcm.length * 2), v = new DataView(buf);
  for (const [pos, s] of [[0, 'RIFF'], [8, 'WAVEfmt '], [36, 'data']]) {
    for (let i = 0; i < s.length; i++) v.setUint8(pos + i, s.charCodeAt(i));
  }
  for (const [pos, x] of [[4, buf.byteLength - 8], [16, 16], [24, sr], [28, 2 * sr], [40, pcm.length * 2]]) v.setUint32(pos, x, true);
  for (const [pos, x] of [[20, 1], [22, 1], [32, 2], [34, 16]]) v.setUint16(pos, x, true);
  for (let i = 0; i < pcm.length; i++) v.setInt16(44 + i * 2, Math.round(pcm[i] * gain * 32767), true);
  return new Blob([buf], { type: 'audio/wav' });
}

function draw(pcm) {
  const c = $('scope'), ctx = c.getContext('2d');
  ctx.clearRect(0, 0, c.width, c.height);
  ctx.fillStyle = '#bceaac';
  for (let x = 0; x < c.width; x += 5) {
    let max = 0;
    for (let i = Math.floor(x * pcm.length / c.width); i < Math.min(pcm.length, (x + 5) * pcm.length / c.width); i++) {
      max = Math.max(max, Math.abs(pcm[i]));
    }
    const h = Math.max(1, Math.sqrt(max) * 79);
    ctx.fillRect(x, 80 - h, 3, 2 * h);
  }
}

const spawn = (g, t, trace = false, limit = 32, detail = false) =>
  new Worker(`worker27.mjs?detail=${detail ? 1 : 0}&limit=${limit}&g=${g}&threads=${t}&trace=${trace ? 1 : 0}`, { type: 'module' });

function deviceLabel(s) {
  const i = s.adapterInfo;
  $('device').textContent = s.mode === 'gpu'
    ? `WebGPU · ${[i?.vendor, i?.architecture, i?.description].filter(Boolean).join(' ') || 'adapter ready'} · limit ${s.limit} · ${s.cacheHits}/5 cached`
    : `CPU · ${s.threads} WASM threads · ${s.cacheHits}/5 cached`;
}

function run(opts, start, fallback = '') {
  if (opts.live && opts.batching === 'adaptive' && calibration?.key === modelKey(opts)) opts.model = calibration.model;
  const live = opts.live ? player : null;
  const parts = [];
  let count = 0, sr;
  const key = [opts.mode, opts.graph, opts.limit, opts.threads, opts.trace, opts.auto].join('/');
  if (worker && backend !== key) reset('settings changed');
  if (!worker) { worker = spawn(opts.graph, opts.threads, opts.trace, opts.limit, opts.trace); backend = key; record('spawn', { key }); }
  else record('reuse', { key });

  const w = worker;
  function fail(reason) {
    if (w !== worker) return;
    reset('worker failure ' + reason);
    if (opts.mode === 'gpu' && opts.auto && !count) {
      show('Retrying on CPU…');
      return run({ ...opts, mode: 'cpu', graph: 'fusion17_student' }, start, reason);
    }
    stopLive(); busy(false); show('Stopped · ' + reason);
  }

  w.onerror = e => fail(e.message || 'Worker error. Try CPU mode.');
  w.onmessage = async ({ data: d }) => {
    if (w !== worker) return;
    if (d.error) return fail(d.error);
    if (d.msg) return show((fallback ? 'Fallback · ' : '') + d.msg);
    if (d.pcm) {
      sr = d.sr;
      if (live) {
        try {
          live.add(d);
          if (d.needLead) w.postMessage({ kind: 'lead', ms: live.buffered() });
        } catch (e) { return fail(e.message); }
      }
      if (count && !live && !d.joined) parts.push(new Float32Array(Math.round(sr * 0.3)));
      parts.push(d.pcm); count++;
      return;
    }
    if (!d.done) return;

    const pcm = new Float32Array(parts.reduce((a, b) => a + b.length, 0));
    let i = 0;
    for (const part of parts) { pcm.set(part, i); i += part.length; }
    const peak = Math.max(...d.stats.runs.map(r => r.peak));
    const gain = peak > 1 ? 0.999 / peak : 1;
    const blob = wave(pcm, sr, gain), seconds = pcm.length / sr;

    if (audioUrl) URL.revokeObjectURL(audioUrl);
    audioUrl = URL.createObjectURL(blob);
    $('player').src = $('wav').href = audioUrl;
    $('wav').download = 'Korva-2.7-Mini-' + opts.voice + '.wav';
    $('who').textContent = $('voice').selectedOptions[0].text;
    const elapsed = performance.now() - start;
    $('meta').textContent = `${seconds.toFixed(2)} s · ${opts.mode === 'gpu' ? 'WebGPU' : 'CPU WASM'} · ${opts.steps} steps · 21.8M Student Q8 · limit ${opts.limit}`;
    $('result').hidden = false;
    draw(pcm);
    deviceLabel(d.stats);

    const { text, ...settings } = opts;
    const frameBytes = pcm.buffer;
    $('report').hidden = true;
    const report = { settings, characters: text.length, elapsedMs: elapsed, audioSeconds: seconds, realTime: 1000 * seconds / d.stats.synthMs, gain, fallback, ...d.stats };

    if (live) {
      show('Finishing playback…');
      await live.finish();
      if (worker !== w) return;
      report.playback = live.metrics;
      stopLive();
      $('liveinfo').textContent = `${live.metrics.clips.length} clips · ${Math.round(live.metrics.totalGapMs)} ms gaps · request ${d.stats.requestIndex}`;
    }
    if (opts.trace) showKernels(d.stats.trace);
    try {
      report.pcmSHA256 = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', frameBytes)), x => x.toString(16).padStart(2, '0')).join('');
    } catch { report.pcmSHA256 = null; }
    if (worker !== w) return;

    record('completed', { instanceId: report.instanceId, requestIndex: report.requestIndex, initMs: report.initMs });
    report.pageId = pageId; report.events = historyLog.slice();

    let output = report;
    if (repeat) {
      repeat.push(report);
      if (repeat.length === 1) { show('Starting second playback…'); return generate(false, true); }
      const [a, b] = repeat;
      const reused = a.instanceId === b.instanceId && b.requestIndex === a.requestIndex + 1 && b.initMs === 0;
      output = { pageId, reused, samePCM: !!a.pcmSHA256 && a.pcmSHA256 === b.pcmSHA256, runs: repeat };
      $('liveinfo').textContent = `${reused ? 'Same worker' : 'Worker changed'} · requests ${a.requestIndex} → ${b.requestIndex} · 2nd init ${Math.round(b.initMs)} ms`;
      repeat = null;
    }

    $('report').download = 'Korva-2.7-Mini-' + Date.now() + '.json';
    $('log').textContent = JSON.stringify(output, null, 2);
    if (reportUrl) URL.revokeObjectURL(reportUrl);
    $('report').href = reportUrl = URL.createObjectURL(new Blob([$('log').textContent], { type: 'application/json' }));
    $('report').hidden = $('diag').hidden = false;
    show(`${fallback ? 'Fallback · ' : ''}${(elapsed / 1000).toFixed(2)} s · ${report.realTime.toFixed(2)}× real-time`);
    busy(false);
  };
  w.postMessage(opts);
}

async function generate(trace = false, live = false) {
  if (!live) repeat = null;
  if (location.protocol === 'file:') return show('Open via Start-Korva27-Mini.bat or an HTTPS static host.');
  if (!$('text').value.trim()) return show('Enter some text first.');
  for (const id of ['speed', 'seed']) if (!$(id).value || !$(id).checkValidity()) return show('Check ' + id + ' in settings.');
  const mode = trace ? 'gpu' : $('mode').value;
  $('report').hidden = true; $('diag').hidden = true; $('player').pause();
  busy(true); show('Preparing engine…');
  const start = performance.now(); stopLive();
  if (live) {
    try {
      const q = player = liveQueue(start, +$('depth').value);
      await q.ctx.resume();
      if (q !== player) return;
    } catch (err) { stopLive(); busy(false); show(err.message); return; }
  }
  run({
    trace, live,
    batching: live ? $('batching').value : 'whole',
    limit: +$('limit').value,
    graph: 'fusion17_student',
    threads: +$('threads').value,
    auto: mode === 'auto',
    text: $('text').value.trim(),
    lang: $('lang').value,
    voice: $('voice').value,
    steps: +$('steps').value,
    speed: +$('speed').value,
    seed: +$('seed').value,
    mode: mode === 'auto' ? (navigator.gpu ? 'gpu' : 'cpu') : mode
  }, start);
}

$('stop').onclick = () => { repeat = null; stopLive(); reset('Stop clicked'); busy(false); show('Cancelled · engine released'); };
$('go').onclick = () => generate(false, false);
$('listen').onclick = () => { repeat = null; generate(false, true); };
$('twice').onclick = () => { repeat = []; generate(false, true); };
$('trace').onclick = () => generate(true, false);
$('release').onclick = () => { stopLive(); reset('Release clicked'); show('Engine released'); };

$('clearCache').onclick = async () => {
  if (typeof caches !== 'undefined') {
    await caches.delete(CACHE_NAME);
    show('Browser model cache cleared');
  } else {
    show('Cache API unavailable on this origin');
  }
};

$('demo').onclick = () => {
  $('text').value = [fixtures[1], fixtures[2], fixtures[3], fixtures[0], fixtures[4], fixtures[2]].join(' ');
  $('text').oninput(); $('lang').value = 'vi';
  show('Long passage loaded · click Read aloud');
};

const median = v => { const x = [...v].sort((a, b) => a - b); return (x[Math.floor((x.length - 1) / 2)] + x[Math.floor(x.length / 2)]) / 2; };
const pct = x => (100 * x).toFixed(1) + '%';
let abort = null, savedUrl;
$('stop').addEventListener('click', () => abort?.());

function render(r) {
  const body = $('results').tBodies[0]; body.replaceChildren();
  for (const v of r.scores) {
    const row = body.insertRow();
    for (const s of [v.characters, Math.round(v.ms) + ' ms', Math.round(v.firstMs) + ' ms', v.speed.toFixed(2) + '×', v.peak.toFixed(2), Math.round(v.marginMs) + ' ms', v.hits + '/3']) {
      row.insertCell().textContent = s;
    }
  }
  if (savedUrl) URL.revokeObjectURL(savedUrl);
  $('raw').href = savedUrl = URL.createObjectURL(new Blob([JSON.stringify(r, null, 2)], { type: 'application/json' }));
  $('raw').hidden = false;
}

$('pair').onclick = async () => {
  if (['speed', 'seed'].some(id => !$(id).value || !$(id).checkValidity())) return show('Check speed and seed.');
  const lim = +$('limit').value;
  const opts = { live: true, auto: false, mode: $('mode').value === 'cpu' ? 'cpu' : 'gpu', steps: +$('steps').value, threads: 2, limit: lim, seed: +$('seed').value, speed: +$('speed').value, voice: $('voice').value, lang: 'vi' };
  const r = { version: '2.7-mini', settings: opts, rows: [], scores: [], finished: false, hidden: document.hidden };
  $('player').pause(); stopLive(); reset('batch test'); busy(true); $('kernels').replaceChildren();
  $('meter').hidden = false; $('meter').value = 0; $('raw').download = 'Korva-2.7-Mini-Bench-' + Date.now() + '.json';
  $('report').hidden = true; $('outcome').textContent = 'Warming 21.8M Student Q8 engine…'; render(r);

  let rejectNow, stopped = false, w;
  const refs = {};
  abort = () => { stopped = true; rejectNow?.(Error('Cancelled')); };
  const track = () => { if (document.hidden) { r.hidden = true; rejectNow?.(Error('Tab hidden')); } };
  document.addEventListener('visibilitychange', track);

  async function once(characters, round) {
    const text = fixtures.find(t => t.length === characters), batching = 'whole';
    if (stopped || r.hidden) throw Error('Interrupted');
    const at = performance.now(), clips = [];
    const stats = await new Promise((resolve, reject) => {
      const timer = setTimeout(() => fail(Error('Worker timeout')), 240000);
      function fail(e) { clearTimeout(timer); reject(e); }
      rejectNow = fail;
      w.onerror = e => fail(Error(e.message || 'Worker failure'));
      w.onmessage = ({ data: d }) => {
        if (d.error) return fail(Error(d.error));
        if (d.msg) show(d.msg);
        if (d.pcm) clips.push({ pcm: d.pcm, sr: d.sr, readyMs: performance.now() - at });
        if (d.done) { clearTimeout(timer); resolve(d.stats); }
      };
      w.postMessage({ ...opts, text, batching, raw: true });
    });
    const responseMs = performance.now() - at;
    r.instanceId ??= stats.instanceId;
    deviceLabel(stats);
    refs[characters] ??= clips;
    const ref = refs[characters];
    let sum = 0, max = 0, n = 0, durationMs = 0;
    if (ref.length !== clips.length) throw Error('Clip count changed');
    for (const [i, c] of clips.entries()) {
      if (c.sr !== ref[i].sr || c.pcm.length !== ref[i].pcm.length || !c.pcm.length) throw Error('Clip size changed');
      for (let j = 0; j < c.pcm.length; j++) { const diff = c.pcm[j] - ref[i].pcm[j]; sum += diff * diff; max = Math.max(max, Math.abs(diff)); }
      n += c.pcm.length; durationMs += 1000 * c.pcm.length / c.sr;
    }
    const rms = Math.sqrt(sum / n), ok = rms <= 0.0001 && max <= 0.001;
    const row = { ...stats, characters, batching, round, firstMs: clips[0].readyMs, responseMs, durationMs, speed: durationMs / stats.synthMs, rms, maxAbs: max, ok };
    r.rows.push(row); $('meter').value = r.rows.length; render(r);
    if (!ok) throw Error('Waveform drift detected');
    return row;
  }

  try {
    w = spawn('fusion17_student', 2, false, lim);
    const lengths = fixtures.map(t => t.length);
    const order = [...lengths];
    for (let i = 7; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
    r.order = [lengths, order, [...order].reverse(), order.slice(4).concat(order.slice(0, 4))];
    for (const [round, group] of r.order.entries()) {
      for (const len of group) {
        $('outcome').textContent = `${round ? 'Round ' + round + ' / 3' : 'Warmup'} · ${len} chars`;
        await once(len, round);
      }
    }
    for (const characters of lengths) {
      const rows = r.rows.filter(x => x.characters === characters && x.round);
      const ms = median(rows.map(x => x.synthMs)), durationMs = median(rows.map(x => x.durationMs));
      r.scores.push({ characters, ms, durationMs, firstMs: median(rows.map(x => x.firstMs)), speed: median(rows.map(x => x.speed)), peak: Math.max(...rows.map(x => x.runs[0].peak)), marginMs: durationMs - median(rows.map(x => x.responseMs)), hits: rows.filter(x => x.speed >= 3).length });
    }
    r.model = fit(r.scores); r.finished = true;
    calibration = { key: modelKey(opts), model: r.model };
    worker = w; w = null; backend = [opts.mode, 'fusion17_student', lim, 2, false, false].join('/');
    $('mode').value = opts.mode; $('threads').value = '2';
    $('outcome').textContent = `Calibrated: ${Math.round(r.model.fixed)} ms + ${r.model.perChar.toFixed(2)} ms/char.`;
    show('Benchmark complete · worker retained');
  } catch (e) { r.error = e.message; show('Benchmark stopped'); $('outcome').textContent = e.message; }
  finally { document.removeEventListener('visibilitychange', track); w?.terminate(); abort = null; busy(false); render(r); }
};

function showKernels(trace) {
  const kernels = trace?.gpuPassTimes?.kernels || {};
  const rows = Object.entries(kernels).sort((a, b) => b[1].ms - a[1].ms);
  const total = rows.reduce((s, [, k]) => s + k.ms, 0);
  const el = $('kernels'); el.replaceChildren();
  if (!rows.length || !total) { el.textContent = 'Shader timing unavailable on this adapter.'; return; }
  const table = document.createElement('table'); el.append(table);
  for (const fields of [['Shader', 'Calls', 'GPU ms', 'Share'], ...rows.slice(0, 8).map(([name, k]) => [name, k.count, k.ms.toFixed(2), pct(k.ms / total)])]) {
    const row = table.insertRow(); for (const f of fields) row.insertCell().textContent = f;
  }
}

let player = null;
function stopLive() { const p = player; player = null; if (p) p.ctx.close().catch(() => {}); }
function liveQueue(start, depth) {
  const ctx = new AudioContext(), pending = [], metrics = { depth, clips: [], contextRate: ctx.sampleRate };
  let end = null, last = null, finished = false;
  function schedule() {
    while (pending.length) {
      const { buffer, entry } = pending.shift(), source = ctx.createBufferSource();
      source.buffer = buffer; source.connect(ctx.destination);
      const tNow = ctx.currentTime, when = end === null ? tNow + 0.025 : Math.max(tNow, end);
      entry.leadMs = end === null ? null : (end - tNow) * 1000;
      entry.gapMs = end === null ? 0 : Math.max(0, (when - end) * 1000);
      entry.at = when; end = when + buffer.duration; last = source;
      source.onended = () => { if (source === last) finished = true; };
      finished = false; source.start(when);
    }
  }
  return {
    ctx, metrics,
    buffered() { return end === null ? pending.reduce((s, v) => s + v.buffer.duration * 1000, 0) : Math.max(0, 1000 * (end - ctx.currentTime)); },
    add(d) {
      const buffer = ctx.createBuffer(1, d.pcm.length, d.sr);
      const peak = d.pcm.reduce((p, x) => Math.max(p, Math.abs(x)), 0);
      buffer.copyToChannel(peak > 1 ? d.pcm.map(x => x * 0.999 / peak) : d.pcm, 0);
      const entry = { peak, gain: peak > 1 ? 0.999 / peak : 1, index: d.index, readyMs: performance.now() - start, durationMs: buffer.duration * 1000 };
      pending.push({ buffer, entry }); metrics.clips.push(entry);
      if (end !== null || pending.length >= depth || d.index + 1 === d.total) schedule();
    },
    async finish() {
      schedule();
      metrics.totalGapMs = metrics.clips.reduce((s, c) => s + c.gapMs, 0);
      if (!finished && last) await new Promise(done => { const prior = last.onended; last.onended = () => { prior(); done(); }; });
      metrics.completed = true;
    }
  };
}
