# Fatura Onay Uygulaması (SAP CAP)

Tedarikçi faturalarının onay/ret sürecini yöneten SAP CAP (Node.js) uygulaması.

## Çalıştırma

```bash
npm i -g @sap/cds-dk
npm install
cds watch
```

Tarayıcıda: http://localhost:4004

## Yapı

```
db/schema.cds            Veri modeli (Suppliers, Invoices, Approvals)
db/data/*.csv            Örnek veriler
srv/invoice-service.cds  OData servisi + approve/reject action'ları
srv/invoice-service.js   İş kuralları
srv/lib/ubl-parser.js    e-Fatura (UBL-TR) XML okuyucu
samples/                 Örnek e-Fatura XML
test/                    Birim testler (npm test)
test.http                Örnek istekler (VS Code REST Client)
```

## Yol haritası

- [x] Veri modeli ve servis
- [x] Onayla / reddet action'ları
- [x] 50.000 TL üstü faturalarda ikinci onay
- [x] Fiori Elements arayüzü (liste + detay, Onayla/Reddet butonları)
- [x] Roller (Personel / Yönetici, mocked auth)
- [x] UBL-TR (e-Fatura) XML'den fatura içe aktarma
- [ ] SAP BTP'ye deploy
