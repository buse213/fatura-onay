using { invoice.approval as db } from '../db/schema';

// Servise sadece giriş yapmış kullanıcılar erişebilir
service InvoiceService @(path: '/invoice', requires: 'authenticated-user') {

  // Personel (Staff) görür, Yönetici (Manager) görür + onaylar/reddeder
  @(restrict: [
    { grant: 'READ',                      to: ['Staff', 'Manager'] },
    { grant: ['approve', 'rejectInvoice'], to: 'Manager' }
  ])
  entity Invoices as projection on db.Invoices {
    *,
    virtual null as statusCriticality : Integer  // Fiori'de durum rengi
  } actions {
    action approve() returns Invoices;
    action rejectInvoice(reason : String) returns Invoices;
  };

  // e-Fatura (UBL-TR) XML'inden fatura oluştur: Personel ve Yönetici yapabilir
  @(requires: ['Staff', 'Manager'])
  action importUBL(xml : LargeString) returns Invoices;

  @readonly @(requires: ['Staff', 'Manager'])
  entity Suppliers as projection on db.Suppliers;

  @readonly @(requires: ['Staff', 'Manager'])
  entity Approvals as projection on db.Approvals;
}
