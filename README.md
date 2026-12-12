# Namaz Rehberi

Telefona uygulama gibi eklenen sesli namaz rehberi.

**Aç:** https://ekayack-ux.github.io/namaz-rehberi/

## Ne yapar

- Şehrine göre günün namaz vakitlerini, kerahat zamanlarını ve kıbleyi gösterir (Diyanet yöntemi, telefonda hesaplanır).
- Vakti ve farzı ya da sünneti seçip başlatınca erkek veya kadın sesiyle niyetten selama kadar kısa komutlarla yönlendirir.
- Kademeler: **Yeni başladım** (her hareketi söyler), **Öğreniyorum** (ne okunacağını ve rekâtı söyler), **Biliyorum** (sadece rekât, oturuş ve selam), **Kişiye özel** (sesin neleri söyleyeceğini sen seçersin).
- Bilmediğin duaları (Ettehiyyâtü, Salli, Bârik, Rabbenâ, Kunut…) ses akıcı biçimde okur, sen de birlikte okursun.
- Vakit girince, vaktin çıkmasına 30 dakika kala ve kerahat yaklaşınca uygulama açıkken uyarır.
- İlk açılıştan sonra internet olmadan da çalışır.

## Telefona ekleme

- **iPhone:** Safari'de linki aç, alttaki Paylaş düğmesine dokun, “Ana Ekrana Ekle”yi seç.
- **Android:** Chrome'da linki aç, sağ üstteki menüden “Uygulamayı yükle” ya da “Ana ekrana ekle”yi seç.

## Dosyalar

- `index.html`: uygulamanın tamamı
- `sw.js`, `manifest.webmanifest`, `icons/`: ana ekrana ekleme ve çevrimdışı çalışma
- `audio/m`, `audio/f`: erkek ve kadın sesi yönlendirme ve dua kayıtları (ElevenLabs ile üretildi)
- `vendor/adhan.umd.min.js`: vakit hesabı, [adhan-js](https://github.com/batoulapps/adhan-js) 4.4.6 (MIT lisansı `vendor/adhan.LICENSE.txt`)

Kılınış Diyanet Namaz İlmihali'ne (Hanefî) göredir. Kerahat süreleri yaklaşıktır.

Uygulamayı güncellerken `sw.js` içindeki `namaz-v1` sürüm adını artır; telefonlar eski önbelleği bırakır.
