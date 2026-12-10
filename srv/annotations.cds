using InvoiceService from './invoice-service';

// ---------- Alan etiketleri ----------
annotate InvoiceService.Invoices with {
  invoiceNo   @title: 'Fatura No';
  supplier    @title: 'Tedarikçi'
              @Common.Text: supplier.name
              @Common.TextArrangement: #TextOnly;
  issueDate   @title: 'Fatura Tarihi';
  dueDate     @title: 'Vade Tarihi';
  amount      @title: 'Tutar';
  currency    @title: 'Para Birimi';
  status      @title: 'Durum';
  description @title: 'Açıklama';
};

// Buton sonrası ekranda nelerin yenileneceği
annotate InvoiceService.Invoices actions {
  @(Common.SideEffects: {
    TargetProperties: ['in/status', 'in/statusCriticality'],
    TargetEntities  : ['in/approvals']
  })
  approve;

  @(Common.SideEffects: {
    TargetProperties: ['in/status', 'in/statusCriticality'],
    TargetEntities  : ['in/approvals']
  })
  rejectInvoice(reason @title: 'Red Gerekçesi' @UI.MultiLineText);
};

// e-Fatura içe aktarma penceresindeki alan
annotate InvoiceService.importUBL with (
  xml @title: 'e-Fatura XML içeriği' @UI.MultiLineText
);

// "Sil" butonunu gizle
annotate InvoiceService.Invoices with @Capabilities.DeleteRestrictions.Deletable: false;

// ---------- Liste ve detay sayfası ----------
annotate InvoiceService.Invoices with @(
  UI.HeaderInfo: {
    TypeName      : 'Fatura',
    TypeNamePlural: 'Faturalar',
    Title         : { Value: invoiceNo },
    Description   : { Value: supplier.name }
  },

  // Üstteki filtre alanları
  UI.SelectionFields: [ status, supplier_ID, issueDate ],

  // Liste kolonları + tablo üstündeki butonlar
  UI.LineItem: [
    { $Type: 'UI.DataFieldForAction', Action: 'InvoiceService.EntityContainer/importUBL', Label: 'e-Fatura İçe Aktar' },
    { $Type: 'UI.DataFieldForAction', Action: 'InvoiceService.approve',       Label: 'Onayla' },
    { $Type: 'UI.DataFieldForAction', Action: 'InvoiceService.rejectInvoice', Label: 'Reddet' },
    { Value: invoiceNo },
    { Value: supplier_ID },
    { Value: issueDate },
    { Value: dueDate },
    { Value: amount },
    { Value: currency },
    { Value: status, Criticality: statusCriticality }
  ],

  // Detay sayfasının sağ üstündeki butonlar
  UI.Identification: [
    { $Type: 'UI.DataFieldForAction', Action: 'InvoiceService.approve',       Label: 'Onayla' },
    { $Type: 'UI.DataFieldForAction', Action: 'InvoiceService.rejectInvoice', Label: 'Reddet' }
  ],

  UI.FieldGroup #Main: {
    Data: [
      { Value: invoiceNo },
      { Value: supplier_ID },
      { Value: issueDate },
      { Value: dueDate },
      { Value: amount },
      { Value: currency },
      { Value: status, Criticality: statusCriticality },
      { Value: description }
    ]
  },

  UI.Facets: [
    { $Type: 'UI.ReferenceFacet', Label: 'Fatura Bilgileri', Target: '@UI.FieldGroup#Main' },
    { $Type: 'UI.ReferenceFacet', Label: 'Onay Geçmişi',     Target: 'approvals/@UI.LineItem' }
  ]
);

// ---------- Onay geçmişi tablosu ----------
annotate InvoiceService.Approvals with {
  level     @title: 'Seviye';
  decision  @title: 'Karar';
  approver  @title: 'Onaylayan';
  reason    @title: 'Gerekçe';
  createdAt @title: 'Tarih';
};

annotate InvoiceService.Approvals with @(
  UI.LineItem: [
    { Value: level },
    { Value: decision },
    { Value: approver },
    { Value: reason },
    { Value: createdAt }
  ]
);
