# Hata Kodları ve Teknik Destek Rehberi

Bu katalog HakoSupport deposunda kaynak kodu incelenerek oluşturulmuştur. Kodların anlamı ile kök neden aynı şey değildir: Firebase/sağlayıcı hata metni ayrıca kaydedilmelidir. "Olası neden" alanları kesin teşhis sayılmaz.

## Site katalogları
- HakoSupport: `HAKO-xxxx`
- Matematik Macerası: mevcut `0101`, `0102`, `0108`, `0110`, `0112`, `0114`, `0116`, `0117`, `0118`, `0120`
- OCTOPUS AquaWorld: mevcut `AQUA-xxxx`
- ORVEX: `ORVEX-xxxx`

Tam katalog: [../errors/catalog.json](../errors/catalog.json)  
Kullanıcıya açık katalog: [../error-codes.html](../error-codes.html)

## Hata bildirirken ekle
1. Site ve sayfa adresi.
2. Hata kodu ve ekranda görünen tam mesaj.
3. Hatanın oluştuğu adımlar.
4. Tarih/saat ve tarayıcı.
5. Varsa Firebase `error.code` değeri. Şifre, API anahtarı, oturum belirteci veya kişisel veri ekleme.

## Kapsam ve dürüstlük
HakoSupport kodları mevcut `app.js` içindeki Authentication hata eşlemeleri, Firestore listener hata yolları, H.E.L.P.Y çağrısı ve hesap aktarımı akışına göre tanımlanmıştır. ORVEX kodları yeni oluşturucu için ayrılmıştır; henüz canlı backend veya dosya depolama entegrasyonunun çalıştığı anlamına gelmez. AquaWorld kodları `functions/index.js` içindeki mevcut yerleşik bilgi tabanına dayanır. Matematik Macerası kodlarının ayrıntıları mevcut HakoSupport bilgi tabanında bulunan açıklamalara göre aktarılmıştır.
