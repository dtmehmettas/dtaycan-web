# Cloudflare incelemesi ve randevu düzeltme adayı

Canlı Pages projesi dtaycan, üretim dağıtımı db5d3c3e-65db-4eea-bf92-3cc0910efa8f. Doğrudan yükleme kullanılıyor. GitHub deploy dalına bağlı bir otomatik yayın yok. Depodaki public/, PHP testleri ve cPanel yönergesi eski sürüme aittir. Bunları Pages'e yüklemeyin.

dtaycan.com.tr/form/* trafiği site-formlari Worker'ına gidiyor. www ayrı bir yönlendirme Worker'ı kullanıyor. Randevu yolu /form/randevu. Gönderim MAIL_DTAYCAN üzerinden yapılıyor. Eski kod gönderim hatasını ok:false olarak iletiyor, ancak talep ve IP bilgilerini kalıcı günlüklere yazıyor. Üç sitenin paylaştığı Worker kaynak kodu ve alıcı bilgileri bu depoya eklenmedi.

## Çevrimdışı doğrulama

Node 24 ile node cloudflare/test.mjs çalıştırın. D1 sorguları bellek içi SQLite üzerinde çalışır. Gerçek Cloudflare çalışma zamanı ve e-posta teslimi ayrıca sınanmalıdır.

Cloudflare kaynak haritasındaki özgün src/index.js dosyasını özel bir konuma alın. build.mjs yalnızca incelenen kaynak özetiyle eşleşirse yeni dosya üretir. Girdi ve çıktı dosyalarını depoya koymayın.

    node cloudflare/build.mjs /private/live.mjs /private/candidate.mjs
    DT_FIXTURE=/private/candidate.mjs node cloudflare/test.mjs

## Yayın koşulları

- Güncel Pages paketinde bütün form gönderimlerini inceleyin. Canlı HTML içinde 16 formda kvkk=on doğrulandı. Konu ve zaman seçenekleri pages dizininden üretildi. Yayın öncesinde test ortamında tarayıcıdan Worker’a uçtan uca doğrulayın.
- Ayrı bir test Worker'ı ve boş D1 üzerinde schema.sql uygulayın. DT_REQUESTS bağlantısı ve Worker secret olarak base64 kodlu rastgele 32 bayt DT_KEY gereklidir. Anahtarı Git'e koymayın. Anahtar değişiminden önce bekleyen kayıtları işleyin. Bağlantılar eksikse form 503 döndürür.
- Gönderim öncesi şifreli kayıt yazılır. E-posta kabulünde içerik temizlenir. pending başarısız, uzun süredir sending durumundaki kayıtlar belirsizdir. Kimlik ve zaman dışında kişisel veri göstermeyen bir operasyon alarmı kurun. Yetkili kişi teslimi kontrol etmeden tekrar göndermeyin. Otomatik tekrar gönderim yoktur. recover yalnızca yetkili özel ortamda kullanılmalıdır.
- Taslak süreler sent için 10 dakika, diğerleri için 7 gün ve hız sınırlaması için 20 saniyedir. Fiziksel silme scheduled görevinin çalışmasına bağlıdır. KVKK, veri aktarımı, yedekler, D1 Time Travel ve saklama süreleri onaylanmadan üretimde veri toplamaya başlamayın. Zamanlayıcı ve alarm henüz kurulmadı.
- Paylaşılan Worker'ın diğer siteleri, tüm bağlamaları, yönlendirmeleri ve ayarları korunmalı. Testte gerçek posta yerine sahte gönderici kullanın. Üretim için sürüm geri dönüş planı ve ayrı yayın onayı gerekir.

## Pages paketini karşılaştırma

Açılmış yayın klasörünü depodan ayrı tutun. `python3 cloudflare/check_pages.py /path/to/pages` komutu dosya değiştirmeden site haritasını, canonical ve hreflang bağlantılarını, sekiz dilde form alanlarını ve sunucu dosyalarını kontrol eder. İlk 20 bulguyu ve toplam sayıyı gösterir. Bu kontrol HTML form hedeflerini okur. JavaScript tarafından seçilen hedefleri, Pages yönlendirmelerini ve çalışma zamanı davranışını ayrıca doğrulayın. CI hem sentetik örnekleri hem de pages dizinindeki yayın kopyasını kontrol eder.

## Yerel D1 entegrasyonu

Proje kökünde Node 24 ile aşağıdaki komutları çalıştırın.

    npm ci --prefix cloudflare/integration --no-audit --no-fund
    node cloudflare/integration/d1.mjs

Test geçici Miniflare veritabanı, rastgele tek kullanımlık anahtar ve taklit e-posta hizmeti kullanır. Üretim hesabına bağlanmaz. Başarısız gönderimi, şifreli kaydı, hız sınırını, yeniden denemeyi ve başarılı teslimden sonra içeriğin kaldırılmasını doğrular.
