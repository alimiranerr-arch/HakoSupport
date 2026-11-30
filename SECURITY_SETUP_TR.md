# HakoSupport Security — Cloudflare Turnstile

## Şu anki entegrasyon

- Turnstile widget'ı için hostname: `alimiranerr-arch.github.io`.
- Widget modu: **Managed**.
- Public Site Key, `app.js` içindeki `TURNSTILE_SITE_KEY` sabitinde kullanılır. Site Key gizli değildir.
- HakoSupport arayüzünde doğrulama şu işlemlerden önce istenir: hesap girişi/kayıt, hata bildirimi, yeni destek talebi ve canlı sohbet başlatma.
- Tarayıcıdaki token, `https://hako-security.alimiranerr.workers.dev/verify` adresine gönderilir.
- Worker, token'ı Cloudflare Siteverify servisine sunucu tarafından doğrulatır ve hostname'in `alimiranerr-arch.github.io` olduğunu kontrol eder.
- ORVEX Form Studio ve ORVEX Clips bu sürümde yerel prototiptir; form gönderimi veya sunucuya video yükleme yapmadıkları için bu CAPTCHA akışına dahil değildir.

## Gerekli Cloudflare adımları

1. Cloudflare Dashboard → **Workers & Pages** bölümünden `hako-security` Worker'ını oluştur / GitHub deposuna bağla.
2. Kaynak klasörü olarak `security-worker` klasörünü kullan. Bu klasördeki `wrangler.toml` dosyası Worker adını `hako-security` olarak ayarlar.
3. Worker'ı deploy et. Yerel Wrangler kullanıyorsan terminalde `security-worker` klasörüne girip `npx wrangler deploy` çalıştır.
4. Worker → **Settings → Variables and Secrets** bölümünde `TURNSTILE_SECRET_KEY` adlı bir **Secret** oluştur ve Turnstile panelinden aldığın Secret Key değerini buraya yapıştır. Bu anahtar GitHub'a veya tarayıcı koduna yazılmaz.
5. Worker'ı yeniden deploy et / değişiklikleri kaydet.
6. HakoSupport'u açıp giriş/kayıt, hata bildirimi, destek talebi ve canlı sohbet başlatma alanlarının her birinde doğrulamayı dene.

## Önemli güvenlik sınırları

Bu entegrasyon token'ı sunucu tarafında doğrular; ancak mevcut Firebase yazma işlemleri doğrulamadan sonra yine tarayıcıdan Firebase'e yapılır. Bu nedenle CAPTCHA, normal arayüzde botlara karşı ek bir engeldir; tek başına doğrudan Firebase çağrılarını engelleyen kesin bir veri tabanı güvenlik kuralı değildir. Daha güçlü zorunlu koruma için hassas yazma işlemlerinin sunucu tarafında da doğrulanması veya Worker üzerinden yürütülmesi gerekir.

Firestore Security Rules, Firebase Authentication, dosya türü/boyutu kontrolleri ve rate limiting ayrı güvenlik katmanları olarak korunmalıdır. Worker henüz deploy edilmediyse veya `TURNSTILE_SECRET_KEY` eklenmediyse doğrulama başarısız olur; formlar güvenlik kontrolünü atlayarak gönderilmez.
