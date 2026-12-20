# Yayın öncesi kontroller

Bu dal üretilmiş dosyaları değiştirir. Şablon, dil metni ve varlık sürümü değişikliklerini yerel üreticiye taşıyıp aynı testleri yeniden çalıştırın. cPanel hedefi yalnızca public/ içeriği olmalıdır. ops/ ve tests/ web köküne kopyalanmaz.

## Test ortamı

1. Üretimden ayrı bir dizin ve posta test ortamı kullanın. PHP 8.2+, OpenSSL, geçerli CA deposu, DNS MX sorguları, dışarı TCP 25, dosya kilidi ve aynı dosya sisteminde yeniden adlandırmayı doğrulayın. Gerçek hasta verisi kullanmayın.
2. Belge kökünün bir üstünde dt-appointments dizini için PHP kullanıcısına özel 0700 izin, yeterli kota ve başka alan adlarından erişilemediğini doğrulayın. Dosyalar 0600 ve düz JSON. Disk ve yedek şifrelemesi hosting tarafında doğrulanmalı.
3. Apache gerçek istemci IP adresini güvenilir proxylerden geri yüklemeli. Aksi durumda ortak Cloudflare IP adresleri yanlış 429 yanıtı oluşturabilir. DT_CLOUDFLARE_ONLY=1 yalnızca doğrudan origin erişimi engellenmişse kullanılmalı. Form yanıtlarında no-store ve Cloudflare önbellek durumunu kontrol edin. PHP yollarına Cache Everything uygulamayın.
4. Mevcut MX ve info yönlendirmesini koruyun. Test ortamında TLS sertifikası, SMTP 250 kabulü ve nihai posta kutusu teslimini ayrı ayrı doğrulayın. SMTP kabulü gelen kutusuna teslim garantisi vermez. TLS başarısızsa şifresiz iletim yapılmaz.
5. Bildirim bekleyen kayıtlar *.pending, SMTP kabulü alanlar *.pending.sent. Bekleyenleri yetkili personel takip etmeli. Teslim belirsizse tekrar göndermeden önce posta kutusunu kontrol edin. Otomatik tekrar gönderim yoktur.
6. Günlük temizliği ve bekleyen kayıt alarmını cPanel'de ayrıca kurun. Önce yalnızca sayım yapan komutu çalıştırın.

    php /private/ops/retention.php /private/dt-appointments

Gerçek özel dizin yollarını kullanın. Beş dakikadan eski bekleyen kayıt veya silme hatasında çıkış kodu 2 olur. İzleme için düzenli kontrol edin. Saklama politikası onaylandıktan sonra günlük göreve --apply eklenirse 364 günü dolduran yeni kayıtlar ve bir günü geçen geçici dosyalar silinir. Eski randevu-talepleri.log artık güncellenmez ve önceki otomatik temizliği durur. Eski dosya, posta kutuları ve yedekler için bağımsız saklama ve silme planı yayın öncesinde gereklidir.

## KVKK ve Cloudflare

Aydınlatma metnindeki aktarım açıklamasını Cloudflare ve son posta sağlayıcısı, olası yurt dışı aktarımı ve not alanı bakımından hukuk danışmanıyla gözden geçirin. Yabancı dil formları hâlâ Türkçe aydınlatma metnine gider. Hukuki metin onayı ve çevirileri bekleniyor.

Cloudflare Free incelemesinde iki web adı proxy arkasında, Full (strict), TLS 1.3, HTTP/3 ve Brotli açık. En düşük TLS 1.0, Always Use HTTPS kapalı. Apache HTTPS yönlendirmesi mevcut. İstemci uyumluluğunu kontrol ettikten sonra TLS 1.2 alt sınırı ve uçta HTTPS yönlendirmesi ayrıca onaylanabilir. DMARC izleme modunda. SPF ve DKIM kayıtları mevcut, gerçek iletide kimlik doğrulama sonuçlarını ayrıca kontrol edin.

## Yayın ve geri dönüş

Testlerden ve açık yayın onayından sonra önce mevcut belge kökünü yedekleyin. cPanel kopyalaması atomik değildir. Yeni PHP bağımlılıkları ve JSON seçenekleri randevu.php öncesinde hazır olmalı. Mümkünse ayrı sürüm dizininde doğrulayıp belge kökünü değiştirin. Eski sürüme dönüşte özel kayıt dizinine dokunmayın ve bekleyen kayıtları takip etmeyi sürdürün. Bu PR dağıtım yapmaz.
