// Korva drops or slurs words in long Vietnamese phrases, so keep them short and
// break at punctuation or before a linking word, not inside a compound word.
export const VI_PHRASE = 110;
const LINKS = new Set('giữa mà và với để nhưng hay hoặc khi nếu vì nên thì là của cho bằng trong trên từ đến như rồi vừa cũng tại về'.split(' '));

// Returns [{ text, open }]. `open` means the sentence continues in the next phrase.
export function splitVi(text, open = false) {
  text = text.trim();
  if (text.length <= VI_PHRASE) return text ? [{ text, open }] : [];
  let best = -1, score = Infinity;
  for (const match of text.matchAll(/\s+/g)) {
    const at = match.index, before = text.slice(0, at), after = text.slice(at + match[0].length);
    if (before.length < 20 || after.length < 20) continue;
    const next = after.match(/^[\p{L}\p{M}]+/u)?.[0].normalize('NFC').toLowerCase();
    const cost = Math.abs(at - text.length / 2) / text.length +
      (/[.!?…]["”’)]*$/.test(before) ? -0.1 : /[,;:]$/.test(before) ? 0 : LINKS.has(next) ? 0.18 : 0.4);
    if (cost < score) { score = cost; best = at; }
  }
  if (best < 0) {
    const pieces = text.match(/.{1,300}/gsu);
    return pieces.map((piece, i) => ({ text: piece, open: i + 1 < pieces.length || open }));
  }
  const head = text.slice(0, best).trim();
  return [...splitVi(head, !/[.!?…]["”’)]*$/.test(head)), ...splitVi(text.slice(best), open)];
}
