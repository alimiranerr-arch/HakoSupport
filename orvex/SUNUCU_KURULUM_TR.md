# ORVEX sunucu etkinleştirmesi

ORVEX, `hakomatonline261` Firebase projesini kullanır. Bu klasördeki kurallar ana MatHako kurallarını korur ve ORVEX koleksiyonları için doğrulanmış hesap erişimini ekler.

## Bir defalık etkinleştirme

Windows PowerShell'de HakoSupport deposunun içindeki ORVEX klasörüne gir:

```powershell
cd C:\Users\alimi\HakoSupport\orvex
firebase.cmd deploy --only firestore:rules,firestore:indexes --project hakomatonline261
```

Bu işlem yalnızca Firestore güvenlik kurallarını ve sorgu indekslerini yayınlar; Cloud Functions veya ücretli Blaze yükseltmesi istemez. Firebase CLI oturumunun yetkili hesapla açık olması ve Firestore veritabanının `hakomatonline261` projesinde etkin olması gerekir.

## Şu an sunucuya bağlı olanlar

- Firebase Authentication: Google ve e-posta/şifre girişi
- E-posta doğrulaması zorunlu
- Gerçek, ortak Firestore gönderi akışı
- Takip sistemi ve takip edilenlerin canlı akışı
- Yalnızca iki katılımcının erişebildiği özel sohbetler ve canlı mesajlar
- Gönderi oluşturma, beğeni kaydı ve yorum kaydı; gönderiler arasında 30 saniyelik sunucu kuralı
- Gönderilerde hashtag alanı ve sunucu sorgulu hashtag keşfi
- Takip etme ve takip edilenlerin canlı akışı
- Katılımcı listesiyle korunan özel sohbetler ve canlı mesajlar
- Firestore kurallarıyla kullanıcı başına 30 saniyelik gönderi sınırı

## Henüz açılmayanlar

Fotoğraf/video yükleme için ortak medya deposu (R2), formlar, bildirimler ve yönetim/moderasyon API'leri henüz tamamlanmadı. Bu özellikler yerel taklit olarak çalıştırılmaz; sunucu uçları hazır olduğunda açılır.

Ücretli plana otomatik geçiş yapılmaz. R2 veya Firebase kota sınırlarına ulaşılırsa yükleme/işlem durdurulup açık hata gösterilmelidir.
