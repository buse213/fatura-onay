namespace invoice.approval;

using { cuid, managed } from '@sap/cds/common';

// Fatura durumu
type Status : String(20) enum {
  Pending;         // Beklemede
  SecondApproval;  // İkinci onay bekliyor (50.000 TL üstü)
  Approved;        // Onaylandı
  Rejected;  // Reddedildi
}

// Tedarikçiler
entity Suppliers : cuid, managed {
  name      : String(100) not null;
  taxNumber : String(11)  not null;  // VKN (10) veya TCKN (11)
  email     : String(100);
  invoices  : Association to many Invoices on invoices.supplier = $self;
}

// Faturalar
entity Invoices : cuid, managed {
  invoiceNo   : String(16) not null;  // GİB formatı: ABC2026000000001
  supplier    : Association to Suppliers not null;
  issueDate   : Date not null;
  dueDate     : Date;
  amount      : Decimal(15, 2) not null;
  currency    : String(3) default 'TRY';
  status      : Status default 'Pending';
  description : String(500);
  approvals   : Composition of many Approvals on approvals.invoice = $self;
}

// Onay geçmişi (kim, ne zaman, hangi kararı verdi)
entity Approvals : cuid, managed {
  invoice  : Association to Invoices;
  level    : Integer;      // 1 = ilk onay, 2 = ikinci onay
  decision : Status;
  reason   : String(500);  // reddetme gerekçesi
  approver : String(100);
}
