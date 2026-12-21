# dtaycan.com.tr

- **pages/** Cloudflare Pages üzerinde erişilebilen yayın dosyalarından hazırlanan çalışma kopyası. İlk 588 dosyalık kopya 255a011 commit'inde. Sonraki commit düzeltmeleri içerir.
- **cloudflare/** Worker düzeltme adayı ve [test, yayın, veri saklama notları](cloudflare/README.md).
- **public/** ve **.cpanel.yml** eski PHP ve Apache yayını. Cloudflare'a yüklemeyin.

## Yayın sınırları

Site haritasındaki 457 sayfa, 404, robots.txt, sitemap.xml, llms.txt, CSS, JS, favicon ve başvurulan resim ve fontlar HTTPS üzerinden alındı. Bu kopyada özgün site üreticisi, yayın paketinde link verilmeyen dosyalar, Cloudflare'ın doğrudan sunmadığı _headers ve _redirects kuralları eksik olabilir. GitHub otomatik yayın yapmıyor. Özgün yönlendirme, başlık ve doğrulama dosyalarını kontrol etmeden tüm Pages dağıtımını değiştirmeyin.

## İnceleme

- Canlı www ana sayfası ana alana 301 yönlendirmesi yapıyor. pages.dev kök yanıtında noindex var. Canlı ana sayfa yeniden doğrulama, JS 4 saat önbellek kullanıyor. İnceleme sırasında ana sayfa yanıtında CSP, HSTS ve X-Frame-Options görülmedi. Üretim ayarları değiştirilmedi.
- Sekiz dil ve 16 formda 320 piksel genişliğinde taşma doğrulandı. Düzeltilen kopyada menü, Esc, hata sonrası veri koruma ve başarılı gönderim sonrası temizleme sahte yanıtlarla test edildi. Gerçek hasta verisi veya e-posta kullanılmadı.
- Güncel form yolu /form/randevu. Yabancı dil düğmeleri, kaynak açıklamaları ve menü etiketleri yerelleştirildi. Ana başlık JavaScript olmadan da görünüyor. KVKK aktarım metni teknik taslaktır. Gerçek veri akışı, sağlayıcılar, günlükler, veri aktarımının hukuki dayanağı ve saklama koşulları yayın öncesinde doğrulanmalıdır. Yedi yeni yerelleştirilmiş aydınlatma taslağıyla aday sürümde 464 URL bulunuyor. Çeviriler, hukuki dayanaklar, belirtilen süreler ve tıbbi dil uzman kontrolü bekliyor.

## Yerel testler

    python3 -B cloudflare/verify_pages.py
    node --check pages/site.js
    node cloudflare/test.mjs
    python3 cloudflare/mobile.py

Son komut Playwright ve Chromium gerektirir. Seçenekler değiştiğinde python3 -B cloudflare/verify_pages.py --generate ile Worker seçeneklerini yeniden üretin.
