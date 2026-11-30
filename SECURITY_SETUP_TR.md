# HakoSupport Security — Turnstile

Bu klasör, HakoSupport ve ORVEX için ortak Cloudflare Turnstile doğrulama servisini içerir.

## Güvenlik modeli

- Turnstile site key tarayıcıda kullanılabilir; secret key yalnızca Cloudflare Worker Secret olarak tutulur.
- Tarayıcıdan gelen token, bu Worker'ın `/verify` uç noktasına gönderilir.
- Worker token'ı Cloudflare Siteverify API'sine sunucu tarafında doğrulatır.
- Başarı için hem `success=true` hem beklenen hostname kontrol edilir.
- Bilinmeyen origin, eksik token, yanlış hostname veya doğrulama servisi hatası reddedilir.
- Site key veya secret key kaynak koda, GitHub deposuna ya da istemci JavaScript'ine yazılmaz.

## Cloudflare kurulumu

1. Cloudflare Dashboard → Turnstile → Add widget.
2. Widget hostname olarak `alimiranerr-arch.github.io` ekle.
3. Site key'i güvenli biçimde ön yüzdeki yapılandırmaya aktar; bu anahtar gizli değildir.
4. Widget'ın **secret key** değerini Worker → Settings → Variables and Secrets → Add → Secret altında `TURNSTILE_SECRET_KEY` adıyla kaydet.
5. `hako-security` Worker'ını bu klasörden deploy et (`npx wrangler deploy`).
6. Beklenen doğrulama adresi: `https://hako-security.<hesap-alt-alan-adı>.workers.dev/verify`.
7. Ön yüz entegrasyonunda her formun Turnstile token'ı alınmalı ve bu adrese gönderilmeli; yalnızca `{ok:true}` yanıtında formun asıl gönderim fonksiyonu çağrılmalıdır.

## Önemli

Bu Worker tek başına formlara CAPTCHA eklemez. Canlı koruma için Cloudflare widget site key'i ve Worker secret key'i tanımlanmalı, ardından HakoSupport ve ORVEX formları bu doğrulama akışına bağlanmalıdır. Anahtarlar henüz bu depoda bulunmadığı için entegrasyon güvenli biçimde kapalı tutulur; doğrulama yapılandırılmadığında işlem başarısız olmalıdır (fail closed).

Turnstile tek savunma katmanı değildir. Firestore Security Rules, Firebase Authentication, dosya türü/boyutu doğrulaması ve sunucu tarafı rate limiting ayrıca korunmalıdır.
