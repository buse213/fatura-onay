# Fatura Onay Uygulaması

Tedarikçi faturalarının çok seviyeli onay sürecini yöneten bir **SAP CAP** uygulaması.
e-Fatura (UBL-TR) XML'lerini içe aktarır, tutara göre ikinci onay ister, her kararı kayıt altına alır.

![SAP CAP](https://img.shields.io/badge/SAP%20CAP-Node.js-0FAAFF)
![Fiori Elements](https://img.shields.io/badge/UI-Fiori%20Elements-0A6ED1)
![OData V4](https://img.shields.io/badge/API-OData%20V4-6E40C9)
![Tests](https://img.shields.io/badge/testler-10%20başarılı-2EA44F)

![İkinci onay akışı](docs/ikinci-onay.png)

## Özellikler

- **Onay akışı:** Faturalar onaylanır ya da gerekçeyle reddedilir.
- **İkinci onay:** 50.000 TL üstü faturalar ikinci onaya düşer. İkinci onayı ilk onaylayan kişi veremez.
- **Roller:** *Personel* faturaları görür ve e-Fatura yükler; *Yönetici* onaylar ve reddeder.
- **e-Fatura içe aktarma:** UBL-TR XML'inden fatura numarası, tarih, tutar, vade ve tedarikçi VKN'si okunur. Tedarikçi sistemde yoksa oluşturulur, aynı fatura iki kez yüklenemez.
- **Denetim izi:** Her karar (kim, hangi seviye, ne zaman, gerekçe) saklanır. Faturalar silinemez.
- **Fiori arayüzü:** Liste, filtreler, detay sayfası, durum renkleri ve Onayla / Reddet / İçe Aktar butonları.

## Mimari

```mermaid
flowchart LR
    UI["Fiori Elements<br/>(app/invoices)"] -- OData V4 --> SRV
    XML["e-Fatura XML<br/>(UBL-TR)"] -- importUBL --> SRV
    subgraph SRV["InvoiceService (srv/)"]
        direction TB
        A["approve / rejectInvoice<br/>iş kuralları"]
        P["ubl-parser<br/>XML okuma + doğrulama"]
        R["@restrict<br/>Personel / Yönetici"]
    end
    SRV --> DB[("Veritabanı<br/>Suppliers · Invoices · Approvals")]
```

### Onay akışı

```mermaid
stateDiagram-v2
    [*] --> Pending: Fatura oluşturuldu / içe aktarıldı
    Pending --> Approved: Onay (≤ 50.000 TL)
    Pending --> SecondApproval: Onay (> 50.000 TL)
    SecondApproval --> Approved: Farklı yöneticiden ikinci onay
    Pending --> Rejected: Red (gerekçe zorunlu)
    SecondApproval --> Rejected: Red (gerekçe zorunlu)
```

## Ekran görüntüleri

**e-Fatura içe aktarma:** Aynı fatura ikinci kez yüklenince sistem uyarı veriyor.

![e-Fatura içe aktarma](docs/efatura-ice-aktar.png)

## Teknolojiler

| Katman | Teknoloji |
|---|---|
| Backend | SAP Cloud Application Programming Model (CAP), Node.js |
| Veri modeli | CDS (Core Data Services) |
| API | OData V4 |
| Arayüz | SAP Fiori Elements (List Report + Object Page), SAPUI5 |
| Yetkilendirme | CAP `@restrict` / `@requires` |
| Veritabanı | SQLite (yerel); SAP HANA Cloud (planlanan) |
| Test | Node.js test runner, REST Client |

## Çalıştırma

```bash
npm i -g @sap/cds-dk
npm install
cds watch
```

- Uygulama: http://localhost:4004/invoices/webapp/index.html
- Servis: http://localhost:4004/invoice

Tarayıcı giriş istediğinde aşağıdaki kullanıcılardan birini kullan (şifre boş):

| Kullanıcı | Rol | Yapabilecekleri |
|---|---|---|
| `alice` | Yönetici | Görür, onaylar, reddeder, içe aktarır |
| `bob` | Yönetici | Görür, onaylar, reddeder, içe aktarır |
| `carol` | Personel | Görür, içe aktarır |

> Veriler bellekte tutulur. `cds watch` her yeniden başladığında `db/data` altındaki örnek verilere döner.

## Test

```bash
npm test
```

e-Fatura okuyucusu için 10 birim test çalışır: doğru okuma, VKN seçimi, namespace'siz XML, hatalı fatura numarası, eksik tutar gibi durumlar.

API uçtan uca senaryoları `test.http` dosyasında (VS Code **REST Client** eklentisiyle çalıştırılır): onay, ikinci onay, aynı kişinin ikinci onayı vermesi, gerekçesiz red, yetkisiz erişim ve e-Fatura yükleme.

## Proje yapısı

```
app/invoices/webapp/      Fiori Elements uygulaması
db/schema.cds             Veri modeli (Suppliers, Invoices, Approvals)
db/data/*.csv             Örnek veriler
srv/invoice-service.cds   OData servisi, action'lar ve yetkiler
srv/invoice-service.js    İş kuralları
srv/annotations.cds       Fiori arayüz tanımları
srv/lib/ubl-parser.js     e-Fatura (UBL-TR) XML okuyucu
samples/                  Örnek e-Fatura XML
test/                     Birim testler
test.http                 API test senaryoları
```

## Yol haritası

- [x] Veri modeli ve OData servisi
- [x] Onay / red, 50.000 TL üstü için ikinci onay
- [x] Fiori Elements arayüzü
- [x] Rol bazlı yetkilendirme
- [x] e-Fatura (UBL-TR) içe aktarma
- [ ] SAP BTP (Cloud Foundry) + SAP HANA Cloud'a deploy
- [ ] XSUAA ile gerçek kullanıcı girişi

## Notlar

- e-Fatura okuyucusu öğrenme amaçlı ve bağımlılıksız yazıldı. Gerçek bir projede tam bir XML kütüphanesi ve GİB XSD şema doğrulaması kullanılmalı.
- Örnek verilerdeki şirket adları, VKN'ler ve e-postalar gerçek değildir.
