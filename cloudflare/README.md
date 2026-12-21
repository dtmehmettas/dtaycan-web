# Cloudflare yayın ve geri dönüş

Pages projesi dtaycan. Önceki dağıtım db5d3c3e-65db-4eea-bf92-3cc0910efa8f. Otomatik GitHub yayını yoktur. Yalnız pages/ paketini kullanın. public/ ve .cpanel.yml eski PHP sürümüdür.

## Randevu

- dtaycan.com.tr/form/* için bağımsız dtaycan-appointments Worker'ı worker.mjs, appointments.mjs ve choices.mjs dosyalarından oluşur. Önceki site-formlari Worker'ı diğer siteler için korunur. build.mjs yalnızca önceki ortak Worker üzerinde çevrimdışı karşılaştırma yapar. Canlıya yüklemeyin.
- Üretimde MAIL_DTAYCAN e-posta bağlantısı, DT_RECIPIENT ve DT_KEY gizli değerleri ve DT_REQUESTS D1 bağlantısı gerekir. Var olan anahtarı saklayın. Yeni anahtar bekleyen kayıtların çözülmesini engeller. Veritabanı dtaycan-appointments, EU kapsamındadır. Şema schema.sql içindedir.
- Başarılı teslimde şifreli içerik hemen temizlenir. sent işaretleri 10 dakika sonra, diğer kayıtlar 7 gün sonra temizliğe uygun olur. Zamanlayıcı 15 dakikada bir çalışır. D1 Time Travel, eski Worker günlükleri ve posta kutusu bağımsız saklama sürelerine tabidir.
- pending kayıtlar en az bir dakika bekledikten sonra beşerli gruplarla yeniden denenir. sending bir saatten uzun sürerse posta teslimini manuel kontrol edin. Belirsiz teslimler otomatik yinelenmez. Hatalar Worker günlüklerine kişisel veri olmadan yazılır. Harici alarm yoktur.
- Geri dönüşte Pages dağıtımını önceki sürüme ve yalnızca dtaycan.com.tr/form/* rotasını site-formlari hedefine döndürün. D1 veritabanını veya anahtarı silmeyin. Bekleyen talepleri takip edin.

## Çevrimdışı doğrulama

Node 24 ile node cloudflare/test.mjs ve python3 -B cloudflare/verify_pages.py çalıştırın.

## Pages paketini karşılaştırma

Açılmış yayın klasörünü depodan ayrı tutun. `python3 cloudflare/check_pages.py /path/to/pages` komutu dosya değiştirmeden site haritasını, canonical ve hreflang bağlantılarını, sekiz dilde form alanlarını ve sunucu dosyalarını kontrol eder. İlk 20 bulguyu ve toplam sayıyı gösterir. Bu kontrol HTML form hedeflerini okur. JavaScript tarafından seçilen hedefleri, Pages yönlendirmelerini ve çalışma zamanı davranışını ayrıca doğrulayın. CI hem sentetik örnekleri hem de pages dizinindeki yayın kopyasını kontrol eder.

## Yerel D1 entegrasyonu

Proje kökünde Node 24 ile aşağıdaki komutları çalıştırın.

    npm ci --prefix cloudflare/integration --no-audit --no-fund
    node cloudflare/integration/d1.mjs

Test geçici Miniflare veritabanı, rastgele tek kullanımlık anahtar ve taklit e-posta hizmeti kullanır. Üretim hesabına bağlanmaz. Başarısız gönderimi, şifreli kaydı, hız sınırını, yeniden denemeyi ve başarılı teslimden sonra içeriğin kaldırılmasını doğrular.
