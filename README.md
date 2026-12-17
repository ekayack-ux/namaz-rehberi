# Namaz Rehberi

Telefona uygulama gibi eklenen sesli namaz rehberi.

**Aç:** https://ekayack-ux.github.io/namaz-rehberi/

## Ne yapar

- Bulunduğun konuma ya da seçtiğin şehre göre günün namaz vakitlerini, kerahat zamanlarını ve kıbleyi gösterir (Diyanet yöntemi, telefonda hesaplanır).
- Vakti ve farzı ya da sünneti seçip başlatınca erkek veya kadın sesiyle niyetten selama kadar kısa komutlarla yönlendirir.
- Kademeler: **Yeni başladım** (her hareketi söyler), **Öğreniyorum** (ne okunacağını ve rekâtı söyler), **Biliyorum** (sadece rekât, oturuş ve selam), **Kişiye özel** (sesin neleri söyleyeceğini sen seçersin).
- Bilmediğin duaları (Ettehiyyâtü, Salli, Bârik, Rabbenâ, Kunut…) ses akıcı biçimde okur, sen de birlikte okursun.
- Hız ayarı: ses Normal, Hızlı (1,2×) ya da Çok hızlı (1,4×) okur; sen okurken bekleme süresi %50–%150 arasında ayarlanır.
- Bildirimler: vakit girince haber verir, farzı kılana kadar 15 dakikada bir hatırlatır (30 dk, saatte bir ya da kapalı da seçilebilir), vaktin çıkmasına 30 dakika kala ve kerahat başlayınca uyarır. Gece 23.00'ten sonra yatsı hatırlatması yapmaz. “Farzını kıldım” deyince o vaktin hatırlatmaları durur.
- Kıble pusulası: telefonun pusulasıyla kıbleyi gösterir, kıbleye dönünce haber verir. Telefon pusulası manyetik kuzeyi verdiği için aradaki fark (Türkiye'de yaklaşık 6°) düzeltilir.
- Kamera ile takip (deneme): Ayarlar'daki “Kamerayı dene” ekranı, telefon yanında ya da önünde yerde dururken duruşunu (ayakta, rükû, secde, oturuş) görüp görmediğini gösterir. Görüntü kaydedilmez, telefondan çıkmaz; vücut modeli telefonda çalışır. Henüz rehbere bağlı değil.
- İlk açılıştan sonra internet olmadan da çalışır.

## Telefona ekleme

- **iPhone:** Safari'de linki aç, alttaki Paylaş düğmesine dokun, “Ana Ekrana Ekle”yi seç.
- **Android:** Chrome'da linki aç, sağ üstteki menüden “Uygulamayı yükle” ya da “Ana ekrana ekle”yi seç.

## Dosyalar

- `index.html`: uygulamanın tamamı
- `sw.js`, `manifest.webmanifest`, `icons/`: ana ekrana ekleme, çevrimdışı çalışma ve bildirimler
- `plan.js`: bildirim planı (hangi saatte hangi bildirim); sayfa ve `sw.js` ortak kullanır
- `sunucu/`: uygulama kapalıyken bildirim gönderen Supabase Edge Function (`namaz-bildirim`) ve tablolar (`kurulum.sql`). Telefon 14 günlük planı gönderir, `pg_cron` her dakika vakti gelenleri Web Push ile yollar. `index.html` içindeki `SUNUCU` bu fonksiyonun adresidir; boş bırakılırsa bildirimler sadece uygulama açıkken gelir.
- `audio/m`, `audio/f`: erkek ve kadın sesi yönlendirme ve dua kayıtları (ElevenLabs ile üretildi)
- `audio/m-12`, `audio/m-14`, `audio/f-12`, `audio/f-14`: aynı kayıtların 1,2× ve 1,4× hızlı kopyaları; `tools/hizli.sh` ffmpeg ile üretir (perde korunur)
- `vendor/adhan.umd.min.js`: vakit hesabı, [adhan-js](https://github.com/batoulapps/adhan-js) 4.4.6 (MIT lisansı `vendor/adhan.LICENSE.txt`)
- `durus.js`: kameradan gelen iskeletten duruş çıkaran kurallar
- `kamera.js`: kamera denemesi (ön kamera, model, iskelet çizimi); yalnızca ekran açılınca yüklenir
- `vendor/mediapipe/`: [MediaPipe Tasks Vision](https://www.npmjs.com/package/@mediapipe/tasks-vision) 1.4.0 ve `pose_landmarker_lite.task` vücut modeli (Apache 2.0, `vendor/mediapipe/LICENSE` ve `NOTICE`). Yalnızca kamera açılınca iner (yaklaşık 10 MB sıkıştırılmış), `namaz-model` önbelleğinde kalır.
- `vendor/magvar.min.js`: pusula için manyetik sapma, [magvar](https://github.com/dpyeates/magvar) 2.2.0, Dünya Manyetik Modeli 2025–2030 (MIT lisansı `vendor/magvar.LICENSE.txt`)

Kılınış Diyanet Namaz İlmihali'ne (Hanefî) göredir. Kerahat süreleri yaklaşıktır.

Uygulamayı güncellerken `sw.js` içindeki `namaz-v4` sürüm adını artır; telefonlar eski önbelleği bırakır (kamera modeli `namaz-model` önbelleğinde kalır, yeniden inmez).
