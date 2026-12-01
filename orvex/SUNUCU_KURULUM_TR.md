# ORVEX sunucu etkinleştirmesi

ORVEX, `hakomatonline261` Firebase projesini kullanır. Bu klasördeki Firestore kuralları mevcut MatHako kurallarını korur ve ORVEX koleksiyonlarını güvenli şekilde ekler.

## Bir defalık etkinleştirme

Windows PowerShell'de:

```powershell
cd C:\Users\alimi\HakoSupport
git pull origin main
cd .\orvex
firebase.cmd deploy --only firestore:rules,firestore:indexes --project hakomatonline261
```

Bu işlem yalnızca Firestore güvenlik kurallarını ve sorgu indekslerini yayınlar; Cloud Functions veya ücretli Blaze yükseltmesi istemez. Firebase CLI oturumunun yetkili hesapla açık olması ve Firestore veritabanının `hakomatonline261` projesinde etkin olması gerekir.

## Şu an sunucuya bağlı olanlar

- Firebase Authentication: Google ve e-posta/şifre girişi
- E-posta doğrulaması zorunlu
- Gerçek, ortak Firestore gönderi akışı
- Gönderi oluşturma, beğeniler ve yorumlar
- Hashtag alanı ve sunucu sorgulu hashtag keşfi
- Takip etme ve takip edilenlerin canlı akışı
- Yalnızca iki sohbet katılımcısının okuyabildiği özel mesajlar
- Gönderi başına kullanıcı için 30 saniyelik sunucu tarafı paylaşım sınırı

## Henüz açılmayanlar

Fotoğraf/video yükleme için ortak medya deposu (R2), formlar, bildirimler ve yönetim/moderasyon API'leri henüz tamamlanmadı. Bu özellikler yerel taklit olarak çalıştırılmaz; sunucu uçları hazır olduğunda açılır.

Ücretli plana otomatik geçiş yapılmaz. R2 veya Firebase kota sınırlarına ulaşılırsa yükleme/işlem durdurulup açık hata gösterilmelidir.
