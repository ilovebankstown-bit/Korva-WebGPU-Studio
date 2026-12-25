// Run from Korva-2.7:  node --test tests/vi_norm.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeVi } from '../vi_norm.mjs';

function table(name, cases) {
  for (const [input, expected] of cases) {
    test(`${name}: ${input}`, () => assert.equal(normalizeVi(input), expected));
  }
}

table('comma thousands', [
  ['$1,000', 'một nghìn đô la'],
  ['$1.000', 'một nghìn đô la'],
  ['$1,250.50', 'một nghìn hai trăm năm mươi phẩy năm mươi đô la'],
  ['$1,250,000', 'một triệu hai trăm năm mươi nghìn đô la'],
  ['1,250,000', 'một triệu hai trăm năm mươi nghìn'],
  ['1,250,000đ', 'một triệu hai trăm năm mươi nghìn đồng'],
  ['1,250,000, rồi', 'một triệu hai trăm năm mươi nghìn, rồi']
]);

table('decimals stay decimals', [
  ['1,250', 'một phẩy hai năm không'],
  ['28,5°C', 'hai mươi tám phẩy năm độ xê'],
  ['$19.99', 'mười chín phẩy chín mươi chín đô la'],
  ['$0.125', 'không phẩy một hai năm đô la']
]);

table('ISO dates', [
  ['2026-12-25', 'hai mươi lăm tháng mười hai năm hai nghìn không trăm hai mươi sáu'],
  ['2026-01-05', 'năm tháng một năm hai nghìn không trăm hai mươi sáu']
]);

table('24/7', [
  ['Hỗ trợ 24/7.', 'Hỗ trợ hai mươi tư trên bảy.'],
  ['suốt ngày đêm 24/7', 'suốt ngày đêm hai mươi tư trên bảy'],
  ['ngày 24/7', 'ngày hai mươi tư tháng bảy'],
  ['Thứ Sáu, 24/7', 'Thứ Sáu, hai mươi tư tháng bảy'],
  ['24/7/2026', 'hai mươi tư tháng bảy năm hai nghìn không trăm hai mươi sáu'],
  ['24/7-30/7', 'hai mươi tư tháng bảy-ba mươi tháng bảy']
]);

table('fractions', [
  ['1/2 cốc nước', 'một phần hai cốc nước'],
  ['3/4 kg', 'ba phần tư kg'],
  ['ngày 1/2', 'ngày một tháng hai'],
  ['Họp 1/2 nhé', 'Họp một tháng hai nhé'],
  ['1/2 lyric', 'một tháng hai lyric']
]);

table('existing behaviour', [
  ['25/12/2026', 'hai mươi lăm tháng mười hai năm hai nghìn không trăm hai mươi sáu'],
  ['25/12', 'hai mươi lăm tháng mười hai'],
  ['95–98%', 'chín mươi lăm đến chín mươi tám phần trăm'],
  ['150.000đ', 'một trăm năm mươi nghìn đồng'],
  ['5lần', 'năm lần'],
  ['08:30', 'tám giờ ba mươi phút'],
  ['v2.7', 'vê hai chấm bảy'],
  ['0912 345 678', 'không chín một hai ba bốn năm sáu bảy tám'],
  ['nhiệt độ -5', 'nhiệt độ âm năm']
]);
