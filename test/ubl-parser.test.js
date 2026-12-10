// Çalıştırmak için: node --test
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { parseUBL } = require('../srv/lib/ubl-parser');

const sample = fs.readFileSync(path.join(__dirname, '..', 'samples', 'ornek-efatura.xml'), 'utf8');

test('örnek e-faturayı doğru okur', () => {
  const r = parseUBL(sample);
  assert.deepStrictEqual(r, {
    invoiceNo: 'KRD2026000000123',
    issueDate: '2026-12-05',
    dueDate: '2027-01-04',
    amount: 6000,
    currency: 'TRY',
    description: 'Ofis kırtasiye & sarf malzemesi',
    supplier: {
      taxNumber: '4445556667',  // MERSIS değil VKN seçilmeli
      name: 'Kardeşler Kırtasiye Ltd. Şti.',
      email: 'fatura@kardeslerkirtasiye.example'
    }
  });
});

test('müşterinin VKN\'sini tedarikçiyle karıştırmaz', () => {
  const r = parseUBL(sample);
  assert.notStrictEqual(r.supplier.taxNumber, '1112223334');
});

test('öneksiz (namespace prefix olmayan) XML\'i de okur', () => {
  const plain = sample.replace(/<(\/?)(cbc|cac|ext):/g, '<$1');
  assert.strictEqual(parseUBL(plain).invoiceNo, 'KRD2026000000123');
});

test('tek tırnaklı attribute\'ları okur', () => {
  const xml = sample.replace('schemeID="VKN"', "schemeID='VKN'");
  assert.strictEqual(parseUBL(xml).supplier.taxNumber, '4445556667');
});

test('vadesi olmayan faturayı kabul eder', () => {
  const xml = sample.replace(/<cbc:PaymentDueDate>.*<\/cbc:PaymentDueDate>/, '');
  assert.strictEqual(parseUBL(xml).dueDate, null);
});

test('hatalı fatura numarasını reddeder', () => {
  const xml = sample.replace('KRD2026000000123', 'KRD-123');
  assert.throws(() => parseUBL(xml), /GİB formatına uymuyor/);
});

test('tutarı olmayan faturayı reddeder', () => {
  const xml = sample.replace(/<cbc:PayableAmount[^>]*>.*<\/cbc:PayableAmount>/, '');
  assert.throws(() => parseUBL(xml), /PayableAmount/);
});

test('VKN olmayan tedarikçiyi reddeder', () => {
  const xml = sample.replace('schemeID="VKN"', 'schemeID="HIZMETNO"');
  assert.throws(() => parseUBL(xml), /VKN\/TCKN/);
});

test('fatura olmayan XML\'i reddeder', () => {
  assert.throws(() => parseUBL('<Order><ID>1</ID></Order>'), /Invoice/);
});

test('boş girdiyi reddeder', () => {
  assert.throws(() => parseUBL(''), /boş/);
});
