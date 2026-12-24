// Zero-dependency PCM pause-aligned word timing estimator for Vietnamese & English.
// Usage: import { alignWords } from './align.mjs';
//   const words = alignWords(pcmFloat32, 44100, text, 'vi');
//   // -> [{ word, startMs, endMs, charStart, charEnd }, ...]
import { normalizeVi } from './vi_norm.mjs';

function syllableWeight(word, lang) {
  const clean = word.replace(/^[^\p{L}\d]+|[^\p{L}\d]+$/gu, '');
  if (!clean) return 0.4;
  // If Vietnamese and contains digits/symbols, count spoken Vietnamese words after normalization
  if (lang === 'vi' && /[\d%°₫$]/.test(word)) {
    const expanded = normalizeVi(word).trim().split(/\s+/).filter(Boolean);
    return Math.max(1, expanded.length);
  }
  // Vietnamese words with diacritics are almost always 1 syllable
  if (/[\u00C0-\u024F\u1E00-\u1EFF]/.test(clean)) return 1;
  // ASCII / English code-switched words: estimate syllables by vowel clusters
  const groups = clean.toLowerCase().replace(/(?:e|es|ed)$/, '').match(/[aeiouy]+/g);
  return Math.max(1, groups ? groups.length : 1);
}

function tokenize(text, lang) {
  const tokens = [];
  const re = /\S+/g;
  let m;
  while ((m = re.exec(text)) !== null) {
    const raw = m[0];
    const trail = raw.match(/([.!?;:,…]+)["'”’)\]]*$/)?.[1] || '';
    const isMajor = /[.!?…]/.test(trail);
    const isMinor = !isMajor && /[,;:]/.test(trail);
    tokens.push({
      word: raw,
      charStart: m.index,
      charEnd: m.index + raw.length,
      weight: syllableWeight(raw, lang),
      pauseWeight: isMajor ? 1.8 : isMinor ? 0.9 : 0,
      isBoundary: isMajor || isMinor
    });
  }
  return tokens;
}

function analyzePcm(pcm, sr) {
  const durationMs = (pcm.length / sr) * 1000;
  if (!pcm.length) return { startMs: 0, endMs: 0, gaps: [] };

  const frameLen = Math.max(1, Math.floor(sr * 0.02)); // 20 ms frames
  const nFrames = Math.floor(pcm.length / frameLen);
  const rms = new Float32Array(nFrames);
  let maxRms = 0;
  for (let i = 0; i < nFrames; i++) {
    let sum = 0;
    const base = i * frameLen;
    for (let j = 0; j < frameLen; j++) {
      const x = pcm[base + j];
      sum += x * x;
    }
    const r = Math.sqrt(sum / frameLen);
    rms[i] = r;
    if (r > maxRms) maxRms = r;
  }

  const thresh = Math.max(0.008, maxRms * 0.06);
  let first = 0, last = nFrames - 1;
  while (first < nFrames && rms[first] < thresh) first++;
  while (last > first && rms[last] < thresh) last--;

  const startMs = first * 20;
  const endMs = Math.min(durationMs, (last + 1) * 20);

  // Detect internal silence gaps >= 100 ms (5 frames)
  const gaps = [];
  let runStart = -1;
  for (let i = first; i <= last; i++) {
    if (rms[i] < thresh) {
      if (runStart < 0) runStart = i;
    } else if (runStart >= 0) {
      if (i - runStart >= 5) {
        gaps.push({ startMs: runStart * 20, endMs: i * 20, midMs: ((runStart + i) / 2) * 20 });
      }
      runStart = -1;
    }
  }
  return { startMs, endMs, gaps };
}

function distribute(tokens, startMs, endMs) {
  if (!tokens.length) return [];
  const span = Math.max(1, endMs - startMs);
  const totalW = tokens.reduce((s, t, idx) => s + t.weight + (idx < tokens.length - 1 ? t.pauseWeight : 0), 0);
  let cursor = startMs;
  return tokens.map((t, idx) => {
    const wDur = (t.weight / totalW) * span;
    const pDur = idx < tokens.length - 1 ? (t.pauseWeight / totalW) * span : 0;
    const item = {
      word: t.word,
      startMs: Math.round(cursor),
      endMs: Math.round(cursor + wDur),
      charStart: t.charStart,
      charEnd: t.charEnd
    };
    cursor += wDur + pDur;
    return item;
  });
}

export function alignWords(pcm, sr, text, lang = 'vi') {
  const tokens = tokenize(text, lang);
  if (!tokens.length || !pcm?.length) return [];

  const { startMs, endMs, gaps } = analyzePcm(pcm, sr);
  if (endMs <= startMs) return distribute(tokens, 0, (pcm.length / sr) * 1000);

  // Split tokens into clauses at punctuation boundaries (excluding final token)
  const clauses = [];
  let cur = [];
  for (let i = 0; i < tokens.length; i++) {
    cur.push(tokens[i]);
    if (tokens[i].isBoundary && i < tokens.length - 1) {
      clauses.push(cur);
      cur = [];
    }
  }
  if (cur.length) clauses.push(cur);

  // If we have multiple clauses and detected silence gaps, snap clause boundaries to closest gaps
  if (clauses.length > 1 && gaps.length > 0) {
    const totalW = tokens.reduce((s, t) => s + t.weight + t.pauseWeight, 0);
    const span = endMs - startMs;
    const matched = [];
    let cumW = 0;
    let minGapIdx = 0;

    for (let c = 0; c < clauses.length - 1; c++) {
      cumW += clauses[c].reduce((s, t) => s + t.weight + t.pauseWeight, 0);
      const expectedMs = startMs + (cumW / totalW) * span;
      let bestIdx = -1, bestDist = span * 0.18; // allow up to 18% drift snap window
      for (let g = minGapIdx; g < gaps.length; g++) {
        const dist = Math.abs(gaps[g].midMs - expectedMs);
        if (dist < bestDist) { bestDist = dist; bestIdx = g; }
      }
      if (bestIdx >= 0) {
        matched.push({ clauseIdx: c, gap: gaps[bestIdx] });
        minGapIdx = bestIdx + 1;
      }
    }

    if (matched.length > 0) {
      const out = [];
      let segStartClause = 0;
      let segStartMs = startMs;
      for (const m of matched) {
        const segTokens = clauses.slice(segStartClause, m.clauseIdx + 1).flat();
        out.push(...distribute(segTokens, segStartMs, m.gap.startMs));
        segStartClause = m.clauseIdx + 1;
        segStartMs = m.gap.endMs;
      }
      const tailTokens = clauses.slice(segStartClause).flat();
      out.push(...distribute(tailTokens, segStartMs, endMs));
      return out;
    }
  }

  return distribute(tokens, startMs, endMs);
}
