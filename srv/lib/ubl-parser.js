/**
 * UBL-TR (e-Fatura) XML okuyucu.
 *
 * Bağımlılıksız, sadece ihtiyacımız olan alanları okuyan basit bir okuyucu.
 * Not: Gerçek projede tam bir XML kütüphanesi (ör. fast-xml-parser) ve
 * GİB şema (XSD) doğrulaması kullanılır. Burada amaç mantığı öğrenmek.
 */

// "cbc:ID" ya da sadece "ID" gibi önekli/öneksiz etiketleri yakalar
const tag = (name) =>
  new RegExp(`<(?:[\\w-]+:)?${name}\\b([^>]*)>([\\s\\S]*?)</(?:[\\w-]+:)?${name}>`, 'g');

const decode = (s) => s
  .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
  .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
  .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(parseInt(d, 10)))
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>')
  .replace(/&quot;/g, '"').replace(/&apos;/g, "'")
  .replace(/&amp;/g, '&')
  .trim();

const attrs = (raw) => {
  const out = {};
  for (const m of raw.matchAll(/([\w:-]+)\s*=\s*("([^"]*)"|'([^']*)')/g))
    out[m[1].replace(/^[\w-]+:/, '')] = m[3] ?? m[4];
  return out;
};

// İlk eşleşen elemanın içeriği
const first = (xml, name) => {
  if (!xml) return null;
  const m = tag(name).exec(xml);
  return m ? { attrs: attrs(m[1]), inner: m[2] } : null;
};

// Tüm eşleşen elemanlar
const all = (xml, name) =>
  xml ? [...xml.matchAll(tag(name))].map((m) => ({ attrs: attrs(m[1]), inner: m[2] })) : [];

// Yol boyunca in: path('AccountingSupplierParty', 'Party', 'PartyName', 'Name')
const path = (xml, ...names) => {
  let cur = { inner: xml };
  for (const n of names) {
    cur = first(cur.inner, n);
    if (!cur) return null;
  }
  return cur;
};

const text = (el) => (el ? decode(el.inner) : null);

const INVOICE_NO = /^[A-Z0-9]{3}\d{13}$/;   // ABC + 2026 + 9 hane
const DATE = /^\d{4}-\d{2}-\d{2}$/;

function parseUBL(xml) {
  if (typeof xml !== 'string' || !xml.trim()) throw new Error('XML boş');

  // Yorumları ve imza bloğunu (UBLExtensions) at
  xml = xml.replace(/<!--[\s\S]*?-->/g, '');
  xml = xml.replace(tag('UBLExtensions'), '');

  const root = first(xml, 'Invoice');
  if (!root) throw new Error('Geçerli bir UBL-TR fatura değil (<Invoice> bulunamadı)');

  // Kök seviyedeki cbc alanları, ilk cac elemanından önce gelir (UBL şema sırası)
  const head = root.inner.split(/<(?:[\w-]+:)?[A-Z]\w*Party\b|<cac:/)[0];

  const invoiceNo   = text(first(head, 'ID'));
  const issueDate   = text(first(head, 'IssueDate'));
  const currency    = text(first(head, 'DocumentCurrencyCode')) || 'TRY';
  const description = text(first(head, 'Note'));

  // Tedarikçi
  const party = path(root.inner, 'AccountingSupplierParty', 'Party');
  if (!party) throw new Error('Tedarikçi bilgisi (AccountingSupplierParty) bulunamadı');

  const taxId = all(party.inner, 'PartyIdentification')
    .map((p) => first(p.inner, 'ID'))
    .find((id) => id && /^(VKN|TCKN)$/i.test(id.attrs.schemeID || ''));

  const supplier = {
    taxNumber: text(taxId),
    name:
      text(path(party.inner, 'PartyName', 'Name')) ||
      [text(path(party.inner, 'Person', 'FirstName')), text(path(party.inner, 'Person', 'FamilyName'))]
        .filter(Boolean).join(' ') || null,
    email: text(path(party.inner, 'Contact', 'ElectronicMail'))
  };

  // Tutar ve vade
  const payable = path(root.inner, 'LegalMonetaryTotal', 'PayableAmount');
  const amount  = payable ? Number(text(payable)) : NaN;
  const dueDate = text(path(root.inner, 'PaymentMeans', 'PaymentDueDate'));

  // ---------- Doğrulamalar ----------
  const errors = [];
  if (!invoiceNo || !INVOICE_NO.test(invoiceNo))
    errors.push(`Fatura numarası GİB formatına uymuyor: ${invoiceNo ?? '(yok)'}`);
  if (!issueDate || !DATE.test(issueDate)) errors.push('Fatura tarihi (IssueDate) geçersiz');
  if (dueDate && !DATE.test(dueDate)) errors.push('Vade tarihi (PaymentDueDate) geçersiz');
  if (!supplier.taxNumber || !/^\d{10,11}$/.test(supplier.taxNumber))
    errors.push('Tedarikçi VKN/TCKN bulunamadı veya geçersiz');
  if (!supplier.name) errors.push('Tedarikçi adı bulunamadı');
  if (!(amount > 0)) errors.push('Ödenecek tutar (PayableAmount) geçersiz');
  if (errors.length) throw new Error(errors.join('; '));

  return { invoiceNo, issueDate, dueDate, amount, currency, description, supplier };
}

module.exports = { parseUBL };
