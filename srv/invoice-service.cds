using { invoice.approval as db } from '../db/schema';

service InvoiceService @(path: '/invoice') {

  entity Invoices as projection on db.Invoices actions {
    action approve() returns Invoices;
   action rejectInvoice(reason : String) returns Invoices;
  };

  @readonly entity Suppliers as projection on db.Suppliers;
  @readonly entity Approvals as projection on db.Approvals;
}
