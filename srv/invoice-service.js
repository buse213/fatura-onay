const cds = require('@sap/cds');
const { parseUBL } = require('./lib/ubl-parser');

const SECOND_APPROVAL_LIMIT = 50000; // Bu tutarın üstü ikinci onaya düşer

module.exports = class InvoiceService extends cds.ApplicationService {
  init() {
    const { Invoices } = this.entities;
    const { Approvals } = cds.entities('invoice.approval'); // doğrudan DB tablosu

    // Bound action'da fatura ID'sini al
    const getID = (req) => {
      const p = req.params[0];
      return p?.ID ?? p;
    };

    const loadInvoice = async (req) => {
      const inv = await SELECT.one.from(Invoices, getID(req));
      if (!inv) return req.reject(404, 'Fatura bulunamadı');
      return inv;
    };

    // ---------- ONAYLA ----------
    this.on('approve', Invoices, async (req) => {
      const inv = await loadInvoice(req);
      const user = req.user.id;

      if (inv.status === 'Pending') {
        // 1. onay
        const needsSecond = Number(inv.amount) > SECOND_APPROVAL_LIMIT;
        await INSERT.into(Approvals).entries({
          invoice_ID: inv.ID, level: 1, decision: 'Approved', approver: user
        });
        await UPDATE(Invoices, inv.ID).with({ status: needsSecond ? 'SecondApproval' : 'Approved' });
        if (needsSecond)
          req.info(`Tutar ${SECOND_APPROVAL_LIMIT} TL üstünde, ikinci onaya gönderildi`);

      } else if (inv.status === 'SecondApproval') {
        // 2. onay: ilk onaylayan kişi olamaz
        const first = await SELECT.one.from(Approvals)
          .where({ invoice_ID: inv.ID, level: 1, decision: 'Approved' });
        if (first?.approver === user)
          return req.reject(403, 'İkinci onayı farklı bir kişi vermeli');

        await INSERT.into(Approvals).entries({
          invoice_ID: inv.ID, level: 2, decision: 'Approved', approver: user
        });
        await UPDATE(Invoices, inv.ID).with({ status: 'Approved' });

      } else {
        return req.reject(400, 'Bu fatura zaten sonuçlanmış');
      }

      return this.read(Invoices, inv.ID); // after READ (renk) de çalışsın
    });

    // ---------- REDDET ----------
    this.on('rejectInvoice', Invoices, async (req) => {
      const { reason } = req.data;
      if (!reason?.trim()) return req.reject(400, 'Reddetme gerekçesi zorunludur');

      const inv = await loadInvoice(req);
      if (!['Pending', 'SecondApproval'].includes(inv.status))
        return req.reject(400, 'Bu fatura zaten sonuçlanmış');

      await INSERT.into(Approvals).entries({
        invoice_ID: inv.ID,
        level: inv.status === 'SecondApproval' ? 2 : 1,
        decision: 'Rejected',
        reason,
        approver: req.user.id
      });
      await UPDATE(Invoices, inv.ID).with({ status: 'Rejected' });
      return this.read(Invoices, inv.ID); // after READ (renk) de çalışsın
    });

    // Fiori'de durum rengi: 3 = yeşil, 2 = sarı, 1 = kırmızı, 0 = gri
    const CRITICALITY = { Approved: 3, Pending: 2, SecondApproval: 2, Rejected: 1 };
    this.after('READ', Invoices, (rows) => {
      for (const r of [].concat(rows ?? [])) {
        if (r?.status) r.statusCriticality = CRITICALITY[r.status] ?? 0;
      }
    });

    // ---------- e-FATURA (UBL-TR) İÇE AKTAR ----------
    this.on('importUBL', async (req) => {
      let data;
      try {
        data = parseUBL(req.data.xml);
      } catch (e) {
        return req.reject(400, `e-Fatura okunamadı: ${e.message}`);
      }

      const db = cds.entities('invoice.approval');

      // Tedarikçi VKN/TCKN ile bulunur, yoksa oluşturulur
      let supplier = await SELECT.one.from(db.Suppliers).where({ taxNumber: data.supplier.taxNumber });
      if (!supplier) {
        supplier = { ID: cds.utils.uuid(), ...data.supplier };
        await INSERT.into(db.Suppliers).entries(supplier);
      }

      // Aynı fatura iki kez yüklenemez
      const dup = await SELECT.one.from(db.Invoices)
        .where({ invoiceNo: data.invoiceNo, supplier_ID: supplier.ID });
      if (dup) return req.reject(409, `${data.invoiceNo} numaralı fatura zaten kayıtlı`);

      const ID = cds.utils.uuid();
      await INSERT.into(db.Invoices).entries({
        ID,
        invoiceNo: data.invoiceNo,
        supplier_ID: supplier.ID,
        issueDate: data.issueDate,
        dueDate: data.dueDate,
        amount: data.amount,
        currency: data.currency,
        description: data.description,
        status: 'Pending'
      });

      req.info(`${data.invoiceNo} numaralı fatura içe aktarıldı`);
      return this.read(Invoices, ID);
    });

    // Faturalar silinemez (denetim izi kaybolmasın)
    this.before('DELETE', Invoices, (req) => req.reject(403, 'Faturalar silinemez'));

    // Tutar pozitif olmalı
    this.before(['CREATE', 'UPDATE'], Invoices, (req) => {
      if (req.data.amount != null && req.data.amount <= 0)
        req.error(400, 'Tutar sıfırdan büyük olmalı', 'amount');
    });

    return super.init();
  }
};
