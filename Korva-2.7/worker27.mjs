import { plan, take } from './plan26.mjs';
import { normalizeVi } from './vi_norm.mjs';
import { splitVi } from './split_vi.mjs';
import { alignWords } from './align.mjs';
import { identity, profile, begin, stage, finish } from './trace22.mjs';
import * as ort from './vendor/ort.webgpu.min.mjs';

// Adapted from dogenthq/KorvaTTS 0.1.3, Apache-2.0. See NOTICE.
const CACHE_NAME = 'korva-v2.7';
const instanceId = crypto.randomUUID();
const params = new URL(location.href).searchParams;
const requested = Number(params.get('limit'));
const limit = [8, 12, 16, 24, 32, 48, 64, 128].includes(requested) ? requested : 32;
const model = params.get('g') || 'fusion17';

ort.env.wasm.numThreads = Number(params.get('threads')) ||
  (self.crossOriginIsolated ? Math.max(1, Math.min(4, Math.floor((navigator.hardwareConcurrency || 2) / 2))) : 1);
const mjsUrl = new URL('./vendor/ort-wasm-simd-threaded.asyncify.mjs', import.meta.url).href;
let wasmBlobUrl = null;

const now = () => performance.now();
const F = (data, dims) => new ort.Tensor('float32', data, dims);
const mask = n => F(new Float32Array(n).fill(1), [1, 1, n]);
const scalar = n => F(Float32Array.of(n), [1]);

let feedback;
function readLead() {
  return new Promise(resolve => {
    const timer = setTimeout(() => feedback?.(0), 3000);
    feedback = value => { feedback = null; clearTimeout(timer); resolve(value); };
  });
}

async function fetchGzBytes(url, cache, contentType = 'application/octet-stream') {
  const abs = new URL(url, location.href).href;
  if (cache) {
    try {
      const hit = await cache.match(abs);
      if (hit) return { bytes: new Uint8Array(await hit.arrayBuffer()), cached: true };
    } catch {}
  }
  const res = await fetch(abs);
  if (!res.ok) throw Error(url + ' ' + res.status);
  const stream = res.body.pipeThrough(new DecompressionStream('gzip'));
  const buf = await new Response(stream).arrayBuffer();
  if (cache) {
    await cache.put(abs, new Response(buf.slice(0), { headers: { 'Content-Type': contentType } })).catch(() => {});
  }
  return { bytes: new Uint8Array(buf), cached: false };
}

function f16ToF32(u16) {
  const out = new Float32Array(u16.length);
  for (let i = 0; i < u16.length; i++) {
    const h = u16[i], s = (h & 0x8000) ? -1 : 1, e = (h >> 10) & 0x1f, m = h & 0x3ff;
    out[i] = e === 0 ? s * (m / 1024) * 2 ** -14 : e === 31 ? (m ? NaN : s * Infinity) : s * (1 + m / 1024) * 2 ** (e - 15);
  }
  return out;
}

const getJSON = async p => {
  const r = await fetch(p);
  if (!r.ok) throw Error(p + ' ' + r.status);
  return r.json();
};

const session = {}, styles = new Map();
let requestIndex = 0, cfg, table, gpu, adapter, initMs, fetchMs = 0, cacheHits = 0;
const status = msg => postMessage({ msg });

async function init(mode, auto) {
  const start = now();
  cacheHits = 0;
  gpu = mode === 'gpu';
  if (gpu) {
    adapter = await navigator.gpu?.requestAdapter({ powerPreference: 'high-performance' });
    if (!adapter) throw Error('No WebGPU adapter');
    if (auto && (adapter.info?.isFallbackAdapter || adapter.info?.architecture === 'swiftshader')) {
      throw Error('Software GPU detected');
    }
    ort.env.webgpu.adapter = adapter;
  }

  const names = ['condition', model, 'vocoder', 'duration_predictor', 'text_encoder'];
  const cache = typeof caches !== 'undefined' ? await caches.open(CACHE_NAME).catch(() => null) : null;

  status('Loading runtime & 5 models in parallel…');
  const fetchStart = now();
  const [meta, wasmLoaded, loaded] = await Promise.all([
    Promise.all(['tts', 'unicode_indexer'].map(n => getJSON('onnx/' + n + '.json'))),
    fetchGzBytes('./vendor/ort-wasm-simd-threaded.asyncify.wasm.gz', cache, 'application/wasm'),
    Promise.all(names.map(n => fetchGzBytes('./onnx/' + n + '.onnx.gz', cache)))
  ]);
  fetchMs = now() - fetchStart;
  if (wasmLoaded.cached) cacheHits++;
  if (wasmBlobUrl) URL.revokeObjectURL(wasmBlobUrl);
  wasmBlobUrl = URL.createObjectURL(new Blob([wasmLoaded.bytes], { type: 'application/wasm' }));
  ort.env.wasm.wasmPaths = { mjs: mjsUrl, wasm: wasmBlobUrl };
  const [loadedCfg, loadedTable] = meta;

  for (let i = 0; i < names.length; i++) {
    const name = names[i];
    const { bytes, cached } = loaded[i];
    if (cached) cacheHits++;
    status('Compiling ' + name.replaceAll('_', ' ') + '…');
    const resident = gpu && (name === 'condition' || name === model);
    const accelerated = resident || (gpu && name === 'vocoder');
    session[name] = await ort.InferenceSession.create(bytes, {
      executionProviders: accelerated ? ['webgpu', 'wasm'] : ['wasm'],
      ...(resident ? { preferredOutputLocation: 'gpu-buffer' } : {}),
      ...(accelerated ? { extra: { ep: { webgpuexecutionprovider: { maxNumPendingDispatches: String(limit) } } } } : {}),
      graphOptimizationLevel: 'all',
      logSeverityLevel: 3
    });
  }
  cfg = loadedCfg;
  table = loadedTable;
  initMs = now() - start;
}

function normalized(s, l) {
  if (l === 'vi') s = normalizeVi(s);
  s = s.normalize('NFKD')
    .replace(/[\u{1f600}-\u{1f64f}\u{1f300}-\u{1f5ff}\u{1f680}-\u{1f6ff}\u{1f700}-\u{1faff}☀-⛿✀-➿\u{1f1e6}-\u{1f1ff}]/gu, '')
    .replace(/[–‑—]/g, '-').replace(/[“”]/g, '"').replace(/[‘’´\x60]/g, "'")
    .replace(/[_\[\]|\/#→←]/g, ' ').replace(/[♥☆♡©\\]/g, '')
    .replaceAll('@', ' at ').replaceAll('e.g.,', 'for example, ').replaceAll('i.e.,', 'that is, ')
    .replace(/ ([,.!?;:'])/g, '$1').replace(/(["'])\1+/g, '$1').replace(/\s+/g, ' ').trim();
  if (!s) throw Error('Please enter readable text.');
  if (!/[.!?;:,'"\)\]}…。」』】〉》›»]$/.test(s)) s += '.';
  return '<' + l + '>' + s + '</' + l + '>';
}

function split(text) {
  const out = [];
  for (const p of text.trim().split(/\n\s*\n+/)) {
    let buf = '';
    const add = t => { if (buf && buf.length + t.length + 1 > 300) { out.push(buf); buf = ''; } buf += (buf ? ' ' : '') + t; };
    for (let s of p.trim().split(/(?<!\b(?:Mr|Mrs|Ms|Dr|Prof|Sr|Jr|Ph\.D|etc|e\.g|i\.e|vs|Inc|Ltd|Co|Corp|St|Ave|Blvd|[A-Z])\.)(?<=[.!?])\s+/)) {
      if (s.length <= 300) add(s);
      else for (let w of s.split(/\s+/)) for (let k = 0; k < w.length; k += 300) add(w.slice(k, k + 300));
    }
    if (buf) out.push(buf);
  }
  return out;
}

function tail(a, sr) {
  let gap = -1, run = 0, best = -1;
  for (let i = Math.max(0, a.length - Math.floor(0.6 * sr)), f = Math.floor(0.02 * sr); i < a.length - f; i += f) {
    let sum = 0; for (let j = i; j < i + f; j++) sum += a[j] * a[j];
    if (sum / f < 0.0001) { if (!run) gap = i; run += f; }
    else { if (run >= 0.05 * sr) best = gap; run = 0; }
  }
  if (run >= 0.05 * sr) best = gap;
  if (best >= 0) {
    let j = best + Math.floor(0.05 * sr), peak = 0;
    for (let k = j; k < a.length; k++) peak = Math.max(peak, Math.abs(a[k]));
    if (peak < 0.05 || (a.length - j <= Math.floor(0.35 * sr) && peak >= 0.4)) a = a.slice(0, j);
  }
  const n = Math.min(a.length, Math.floor(0.03 * sr));
  for (let i = 0; i < n; i++) a[a.length - n + i] *= n === 1 ? 1 : (n - 1 - i) / (n - 1);
  return a;
}

function gaussian(seed) {
  const rand = () => { seed = (Math.imul(1664525, seed) + 1013904223) >>> 0; return (seed + 0.5) / 4294967296; };
  return () => Math.sqrt(-2 * Math.log(rand())) * Math.cos(2 * Math.PI * rand());
}

async function synth(o) {
  const cold = !cfg;
  if (cold) await init(o.mode, o.auto);
  begin();
  const start = now(), sr = cfg.ae.sample_rate;
  // `raw` keeps text as given, so the benchmark measures one clip per passage.
  const phrases = o.lang === 'vi' && !o.raw
    ? o.text.split(o.live && o.batching === 'split' ? /\n+|(?<=[.!?])\s+/ : /\n\s*\n+/).flatMap(t => splitVi(t))
    : null;
  if (phrases && !phrases.length) throw Error('Please enter readable text.');
  const seq = phrases ? phrases.map(p => p.text)
    : o.live && o.batching !== 'whole' ? plan(o.text, o.batching) : split(o.live ? o.text.replace(/\s+/g, ' ') : o.text);
  const noise = gaussian(o.seed), runs = [];
  if (!styles.has(o.voice)) {
    const res = await fetch('voice_styles/' + o.voice + '.bin');
    if (!res.ok) throw Error('voice_styles/' + o.voice + '.bin ' + res.status);
    const buf = await res.arrayBuffer();
    if (buf.byteLength !== 25856) throw Error('Invalid voice style file: ' + o.voice);
    const f32 = f16ToF32(new Uint16Array(buf));
    styles.set(o.voice, {
      style_ttl: F(f32.subarray(0, 12800), [1, 50, 256]),
      style_dp: F(f32.subarray(12800, 12928), [1, 8, 16])
    });
  }
  const { style_ttl, style_dp } = styles.get(o.voice);
  let bufferMs = 0;
  let cost = { ...(o.model || { fixed: 400, perChar: 6.5 }) };
  const adaptive = !phrases && o.live && o.batching === 'adaptive';

  for (let ix = 0; seq.length; ix++) {
    const str = adaptive ? take(seq, ix, bufferMs, cost) : seq.shift();
    const count = ix + 1 + seq.length;
    stage('frontend');
    const t = now();
    // A comma keeps the voice from ending the sentence at a mid-sentence break.
    const spoken = phrases?.[ix].open && /[\p{L}\p{M}\p{N}]$/u.test(str) ? str + ',' : str;
    const ids = Array.from(normalized(spoken, o.lang), c => table[c.codePointAt(0)]).filter(i => i >= 0);
    if (!ids.length) throw Error('Please enter readable text.');
    const base = { text_ids: new ort.Tensor('int64', BigInt64Array.from(ids, BigInt), [1, ids.length]), text_mask: mask(ids.length) };
    const { duration } = await session.duration_predictor.run({ ...base, style_dp });
    const sec = Math.fround(duration.data[0] / o.speed);
    if (!(sec > 0 && sec < 100)) throw Error('Unexpected duration. Split the text into shorter paragraphs.');
    const { text_emb } = await session.text_encoder.run({ ...base, style_ttl });
    const k = cfg.ttl.chunk_compress_factor, d = cfg.ttl.latent_dim * k;
    const n = Math.ceil(Math.floor(Math.fround(sec * sr)) / (cfg.ae.base_chunk_size * k));
    let z = F(Float32Array.from({ length: d * n }, noise), [1, d, n]);

    stage('condition');
    const projected = await session.condition.run({ text_emb, style_ttl });
    if (Object.keys(projected).length !== 12 || (gpu && Object.values(projected).some(t => t.location !== 'gpu-buffer'))) {
      throw Error('Projection cache binding failed');
    }
    const feed = { ...projected, text_emb, style_ttl, text_mask: base.text_mask, latent_mask: mask(n), total_step: scalar(o.steps) };
    const e = now(), passMs = [];
    for (let i = 0; i < o.steps; i++) {
      status('Pass ' + (i + 1) + ' / ' + o.steps + (count > 1 ? ' · clip ' + (ix + 1) + ' / ' + count : ''));
      stage('step' + (i + 1));
      const tick = now(), old = z;
      z = (await session[model].run({ ...feed, noisy_latent: z, current_step: scalar(i) })).denoised_latent;
      if (gpu && z.location !== 'gpu-buffer') throw Error('GPU output binding unavailable');
      old.dispose();
      passMs.push(now() - tick);
    }
    for (const t of Object.values(projected)) t.dispose();

    const v = now();
    let fenceMs = null;
    if (profile() && o.fence && gpu) {
      stage('flowFence');
      const before = now();
      await ort.env.webgpu.device.queue.onSubmittedWorkDone();
      fenceMs = now() - before;
    }

    stage('vocoder');
    const vocStart = now();
    status('Rendering waveform…');
    const wav = (await session.vocoder.run({ latent: z })).wav_tts;
    z.dispose();
    const pcm = tail(wav.data.slice(0, Math.floor(sec * sr)), sr);
    wav.dispose();

    let peak = 0;
    for (const f of pcm) peak = Math.max(peak, Math.abs(f));
    if (!Number.isFinite(peak) || peak < 1e-6) throw Error('Invalid waveform');

    runs.push({
      characters: str.length, bufferMs, cost, passMs, fenceMs, sec, peak, samples: pcm.length,
      frontendMs: e - t, flowHostMs: v - e, vocoderAndWaitMs: now() - vocStart
    });

    const words = o.timings ? alignWords(pcm, sr, str, o.lang, o.lang === 'vi' ? normalizeVi : null) : null;
    const next = adaptive && seq.length ? readLead() : null;
    const ratio = Math.min(2, Math.max(0.5, (now() - t) / (cost.fixed + cost.perChar * str.length)));
    const kCost = 0.75 + 0.25 * ratio;
    cost = { fixed: cost.fixed * kCost, perChar: cost.perChar * kCost };
    postMessage({ pcm, sr, index: ix, total: count, text: str, words, needLead: !!next, joined: !!phrases?.[ix - 1]?.open }, [pcm.buffer]);
    if (next) bufferMs = await next;
  }

  const synthMs = now() - start;
  await finish();
  postMessage({
    done: true,
    stats: {
      version: '2.7', instanceId, requestIndex: ++requestIndex, path: 'fusion17-mix-q8q4', limit,
      cacheHits, fetchMs: cold ? fetchMs : 0, adapterInfo: identity(adapter), browser: navigator.userAgent,
      trace: profile(), mode: o.mode, adapter: adapter?.info?.architecture,
      threads: ort.env.wasm.numThreads, initMs: cold ? initMs : 0, synthMs, runs
    }
  });
}

self.onmessage = ({ data }) =>
  data.kind === 'lead'
    ? feedback?.(data.ms)
    : synth(data).catch(e => postMessage({ error: String(e?.message || e) }));
