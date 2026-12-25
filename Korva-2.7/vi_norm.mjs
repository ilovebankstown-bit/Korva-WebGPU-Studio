// Lightweight Vietnamese number, date, time, currency & symbol normalizer
// Converts raw digits into natural spoken Vietnamese words for KorvaTTS.

const DIGITS = ['không', 'một', 'hai', 'ba', 'bốn', 'năm', 'sáu', 'bảy', 'tám', 'chín'];
const SCALES = ['', 'nghìn', 'triệu', 'tỷ', 'nghìn tỷ', 'triệu tỷ'];

function readThree(n, full) {
  const h = Math.floor(n / 100);
  const t = Math.floor((n % 100) / 10);
  const u = n % 10;
  const out = [];

  if (h > 0 || full) {
    out.push(DIGITS[h], 'trăm');
    if (t === 0 && u > 0) out.push('linh');
  }

  if (t > 1) {
    out.push(DIGITS[t], 'mươi');
    if (u === 1) out.push('mốt');
    else if (u === 4) out.push('tư');
    else if (u === 5) out.push('lăm');
    else if (u > 0) out.push(DIGITS[u]);
  } else if (t === 1) {
    out.push('mười');
    if (u === 5) out.push('lăm');
    else if (u > 0) out.push(DIGITS[u]);
  } else if (u > 0) {
    out.push(DIGITS[u]);
  }

  return out.join(' ');
}

export function viDigits(str) {
  return Array.from(str.replace(/\D/g, ''), d => DIGITS[+d]).join(' ');
}

export function viInt(str) {
  const clean = String(str).replace(/^0+(?=\d)/, '');
  if (!/^\d+$/.test(clean)) return str;
  if (clean === '0') return 'không';
  if (clean.length > 15) return viDigits(clean);

  const groups = [];
  for (let i = clean.length; i > 0; i -= 3) {
    groups.unshift(Number(clean.slice(Math.max(0, i - 3), i)));
  }

  const out = [];
  for (let i = 0; i < groups.length; i++) {
    const val = groups[i];
    if (val === 0) continue;
    const scale = SCALES[groups.length - 1 - i] || '';
    const full = out.length > 0;
    const words = readThree(val, full);
    if (words) out.push(scale ? words + ' ' + scale : words);
  }
  return out.join(' ');
}

function viDecimal(intPart, fracPart) {
  const intWords = viInt(intPart);
  const fracWords = fracPart.length <= 2 && !fracPart.startsWith('0')
    ? viInt(fracPart)
    : viDigits(fracPart);
  return intWords + ' phẩy ' + fracWords;
}

// Words before "24/7" or "1/2" that mark it as a calendar date.
const DATE_CUE = /(?:^|[^\p{L}])(?:ngày|hôm|sáng|trưa|chiều|tối|(?<!ngày )đêm|mùng|mồng|từ|đến|tới|trước|sau|vào|chủ nhật|thứ (?:hai|ba|tư|năm|sáu|bảy|[2-7]))[\s,(]*$/iu;
// Nouns after "1/2" that mark it as a fraction.
const FRACTION_UNIT = /^\s?(?:cốc|ly|chén|bát|thìa|muỗng|lít|kg|km|ml|cân|lạng|mét|quả|trái|củ|cái|chiếc|miếng|gói|hộp|chai|ổ|phần|số|tổng|diện tích|dân số|quãng đường|chặng đường|thời gian)(?![\p{L}\d])/iu;

export function normalizeVi(text) {
  let s = text.normalize('NFC');

  // 0. Drop unambiguous thousands separators: $1,000 / $1.000 / 1,250,000
  //    A lone "1,250" stays a decimal, as Vietnamese uses the comma for decimals.
  s = s.replace(/\$[1-9]\d{0,2}(?:(?:,\d{3})+|(?:\.\d{3})+)(?!\d)/g, m => m.replace(/[.,]/g, ''));
  s = s.replace(/(?<![\d.,])[1-9]\d{0,2}(?:,\d{3}){2,}(?!,?\d)/g, m => m.replaceAll(',', ''));

  // 1. Version numbers: v2.7, v1.1.0 -> vê hai chấm bảy
  s = s.replace(/\b[vV](\d+(?:\.\d+)+)\b/g, (_, ver) =>
    'vê ' + ver.split('.').map(viInt).join(' chấm ')
  );

  // 2. Time: 14:30, 08:05, 9:00 -> mười bốn giờ ba mươi phút
  s = s.replace(/\b([01]?\d|2[0-3]):([0-5]\d)\b/g, (_, hh, mm) => {
    const h = viInt(hh), m = Number(mm);
    return m === 0 ? `${h} giờ` : `${h} giờ ${viInt(mm)} phút`;
  });

  // 3. Full dates: 25/12/2026 or 25-12-2026
  s = s.replace(/\b(0?[1-9]|[12]\d|3[01])[/-](0?[1-9]|1[0-2])[/-](\d{4})\b/g, (_, d, m, y) =>
    `${viInt(d)} tháng ${viInt(m)} năm ${viInt(y)}`
  );

  // 3b. ISO dates: 2026-12-25
  s = s.replace(/(?<![\d-])([12]\d{3})-(0?[1-9]|1[0-2])-(0?[1-9]|[12]\d|3[01])(?![\d-])/g, (_, y, m, d) =>
    `${viInt(d)} tháng ${viInt(m)} năm ${viInt(y)}`
  );

  // 3c. "24/7" (round the clock), unless context makes it 24 July
  s = s.replace(/(?<![\d/.,-])24\/7(?![\d/]|\s?[–‑—-]\s?\d)/g, (m, at, all) =>
    DATE_CUE.test(all.slice(0, at)) ? m : 'hai mươi tư trên bảy'
  );

  // 3d. Fractions before a unit: 1/2 cốc, 3/4 kg
  s = s.replace(/(?<![\d/.,-])(\d{1,2})\/(\d{1,2})(?![\d/])/g, (m, a, b, at, all) =>
    +a > 0 && +a < +b && !DATE_CUE.test(all.slice(0, at)) && FRACTION_UNIT.test(all.slice(at + m.length))
      ? `${viInt(a)} phần ${+b === 4 ? 'tư' : viInt(b)}`
      : m
  );

  // 4. Short dates: 25/12
  s = s.replace(/\b(0?[1-9]|[12]\d|3[01])\/(0?[1-9]|1[0-2])\b/g, (_, d, m) =>
    `${viInt(d)} tháng ${viInt(m)}`
  );

  // 5. Vietnamese phone numbers starting with 0 (9-11 digits, optionally grouped)
  s = s.replace(/(?<!\d)(0\d{2,3}[.\s-]\d{3}[.\s-]\d{3,4}|0\d{8,10})(?!\d)/g, m => viDigits(m));

  // 5b. Numeric ranges: 95–98%, 5-10, 20–30°C -> "95 đến 98"
  s = s.replace(/\b(\d+(?:[.,]\d+)?)\s?[–‑—-]\s?(\d+(?:[.,]\d+)?)\b/g, '$1 đến $2');

  // 6. Currency: $50, $12.50, 150.000đ, 150.000₫, 150.000 VND
  s = s.replace(/\$(\d+(?:[.,]\d+)?)/g, (_, num) => {
    const m = num.match(/^(\d+)[.,](\d+)$/);
    return (m ? viDecimal(m[1], m[2]) : viInt(num)) + ' đô la';
  });
  s = s.replace(/\b(\d{1,3}(?:\.\d{3})+|\d+)\s?(?:₫|(?:đ|vnđ|vnd)(?![\p{L}\d]))/giu, (_, num) =>
    viInt(num.replace(/\./g, '')) + ' đồng'
  );

  // 7. Temperature: 28,5°C, 37°C, 28,5°
  s = s.replace(/(-?\d+(?:[.,]\d+)?)\s?°\s?[cC]\b/g, '$1 độ xê');
  s = s.replace(/(-?\d+(?:[.,]\d+)?)\s?°/g, '$1 độ');

  // 8. Percentages: 20%, 12,5%, 3.5%
  s = s.replace(/(-?\d+(?:[.,]\d+)?)\s?%/g, '$1 phần trăm');

  // 9. Thousands-separated integers: 150.000, 1.250.000
  s = s.replace(/\b(\d{1,3}(?:\.\d{3})+)\b/g, (_, num) => viInt(num.replace(/\./g, '')));

  // 10. Negative numbers (decimal or integer) at start or after space/open-paren
  s = s.replace(/(^|[\s(\[“"'])-(\d+)[,.](\d+)\b/g, (_, pre, a, b) => `${pre}âm ${viDecimal(a, b)}`);
  s = s.replace(/(^|[\s(\[“"'])-(\d+)\b/g, (_, pre, a) => `${pre}âm ${viInt(a)}`);

  // 11. Decimals: 28,5 or 3.14 (not followed by another dot)
  s = s.replace(/\b(\d+)[,.](\d+)\b/g, (_, a, b) => viDecimal(a, b));

  // 12. Remaining integers (including digits attached to letters like "5lần" -> "năm lần")
  s = s.replace(/(\p{L})?(\d+)(\p{L})?/gu, (_, pre = '', num, post = '') => {
    const words = num.length > 1 && num.startsWith('0') ? viDigits(num) : viInt(num);
    return (pre ? pre + ' ' : '') + words + (post ? ' ' + post : '');
  });

  // 13. Ensure space after sentence punctuation jammed against next word (e.g. "xỏ.hai.Quấn" -> "xỏ. hai. Quấn")
  s = s.replace(/([.!?;:])(?=\p{L})/gu, '$1 ');

  // 14. Standalone symbols
  s = s.replaceAll('%', ' phần trăm').replaceAll('₫', ' đồng');

  return s;
}
