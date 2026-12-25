// Run from Korva-2.7:  node --test tests/split_vi.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { splitVi, VI_PHRASE } from '../split_vi.mjs';

const LONG = 'Mất gần 2 tiếng đồng hồ nghiên cứu các phương án phối hợp hình học không gian giữa một mớ những đồ vật mà thằng bán nào cũng cam kết là cực kỳ nhỏ gọn.';
const join = parts => parts.map(p => p.text).join(' ');

test('breaks a long sentence before a linking word', () => {
  assert.deepEqual(splitVi(LONG), [
    { text: 'Mất gần 2 tiếng đồng hồ nghiên cứu các phương án phối hợp hình học không gian', open: true },
    { text: 'giữa một mớ những đồ vật mà thằng bán nào cũng cam kết là cực kỳ nhỏ gọn.', open: false }
  ]);
});
test('decomposed text breaks at the same place', () => {
  assert.equal(splitVi(LONG.normalize('NFD'))[1].text.normalize('NFC').split(' ')[0], 'giữa');
});
test('keeps every word and the length limit', () => {
  const text = Array(12).fill(LONG).join(' ');
  const parts = splitVi(text);
  assert.equal(join(parts), text);
  assert.ok(parts.every(p => p.text.length <= VI_PHRASE));
});
test('a full sentence end is not marked open', () => {
  const parts = splitVi('Sáng nay tôi thức dậy từ rất sớm và đi dạo bên hồ. Những tia nắng đầu tiên chiếu qua hàng cây xanh mướt ở bờ bên kia.');
  assert.deepEqual(parts.map(p => p.open), [false, false]);
});
test('short, blank and unbroken text', () => {
  assert.deepEqual(splitVi('Xin chào.'), [{ text: 'Xin chào.', open: false }]);
  assert.deepEqual(splitVi('  \n '), []);
  assert.deepEqual(splitVi('a'.repeat(700)).map(p => p.text.length), [300, 300, 100]);
});
