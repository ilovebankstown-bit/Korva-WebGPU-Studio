export function plan(text, mode) {
  const parts = text.trim().split(/\n+|(?<=[.!?。！？])\s+/u).map(s => s.trim()).filter(Boolean);
  if (mode === 'whole') return [parts.join(' ')];
  if (mode === 'adaptive' && parts.join(' ').length <= 160) return [parts.join(' ')];
  const units = [];
  for (const part of parts) {
    let line = part;
    while (line.length) {
      const cap = mode === 'adaptive' ? (units.length ? 260 : 90) : 300;
      if (line.length <= cap) { units.push(line); break; }
      let cut = line.lastIndexOf(' ', cap);
      if (cut <= 0) cut = cap;
      if (/[\uD800-\uDBFF]/.test(line[cut - 1])) cut--;
      units.push(line.slice(0, cut));
      line = line.slice(cut).trimStart();
    }
  }
  return units;
}

export function fit(points) {
  const avg = k => points.reduce((s, p) => s + p[k], 0) / points.length;
  const x = avg('characters'), y = avg('ms');
  const variance = points.reduce((s, p) => s + (p.characters - x) ** 2, 0);
  const slope = variance ? points.reduce((s, p) => s + (p.characters - x) * (p.ms - y), 0) / variance : 7;
  const perChar = Math.max(1, Math.min(y / x, slope));
  return { fixed: Math.max(0, y - perChar * x), perChar };
}

export function take(units, ix, bufferMs, model) {
  const budget = (bufferMs * 0.85 - model.fixed) / model.perChar;
  const cap = !ix
    ? 90
    : ix === 1 && bufferMs < 3500
      ? Math.min(110, Math.max(60, Math.floor(budget)))
      : Math.max(140, Math.min(budget >= 300 ? 300 : 260, Math.floor(budget)));
  let str = units.shift();
  while (units.length && str.length + units[0].length + 1 <= cap) {
    if (!ix && str.length >= 55) break;
    str += ' ' + units.shift();
  }
  return str;
}
