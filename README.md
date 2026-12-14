# Flowers

Masaüstü simgelerini manzaranın parçası yapan, Windows için canlı duvar kâğıdı. İçinde Alive de var: görev çubuğunda dolaşan bir kedi.

## Kurulum

64 bit Windows 10/11 ve internet bağlantısı yeterli; yönetici yetkisi gerekmez.
[Flowers-Setup.exe](https://github.com/mew1010/Flowers/releases/latest/download/Flowers-Setup.exe) dosyasını indirip açın ve **Kur**'a basın
(Windows uyarı verirse **Ek bilgi › Yine de çalıştır**; aynı işi [Flowers-Kur.cmd](https://github.com/mew1010/Flowers/releases/latest/download/Flowers-Kur.cmd) da yapar). Kurucu eksikse WebView2'yi ve güncellemeler için git'i (programa özel MinGit)
kurar, programı `%LOCALAPPDATA%\Programs\Flowers` içine indirip derler, Başlat menüsüne ekler, Windows ile başlatır ve açar.
Kaldırmak için **Ayarlar › Uygulamalar › Flowers › Kaldır**; ayarlar `%LOCALAPPDATA%\Flowers` içinde kalır.

Aynı kurulum PowerShell'den:

```powershell
irm https://raw.githubusercontent.com/mew1010/Flowers/main/tools/install.ps1 -OutFile $env:TEMP\flowers-install.ps1; powershell -ExecutionPolicy Bypass -File $env:TEMP\flowers-install.ps1
```

### Elle derleme

Gerekenler: 64 bit Windows 10/11, Microsoft Edge WebView2 Runtime. İlk derlemede internet gerekir.

```powershell
powershell -ExecutionPolicy Bypass -File host\build.ps1
```

```powershell
host\bin\Flowers.exe
```

`host/` ve `prototype/` klasörleri birlikte kalmalı. Ayarlar ve günlük `%LOCALAPPDATA%\Flowers` içindedir.

Programı kapatıp eski duvar kâğıdına dönmek için tepsi menüsünü kullanın ya da:

```powershell
host\bin\Flowers.exe --exit
```

## Özellikler

- **Görüntü kalitesi:** Yüksek, Orta ya da Düşük; düşük kalite ekran kartını daha az yorar.
- **Ortam sesi:** her temanın hafif bir sesi var (dalga ve martı, kuş, orman, kasaba, uzay, akvaryum fokurtusu, volkanın gümbürtüsü ve lav çıtırtısı). Sesler uygulamada üretilir; yalnız sahil ve Maldivler’deki dalga sesi programla gelen bir kayıttır (“Small Waves, Froth and Beach”, Joseph SARDIN, [BigSoundBank](https://bigsoundbank.com/small-waves-froth-and-beach-s1447.html), CC0). Akvaryumdaki fokurtu da bir kayıttır (YouTube, “Relaxing Aquarium Fish Tank Sounds (NO MUSIC)”, g-_oTRmEaqw, 3:00–4:00); motor uğultusu ve vınlama süzülmüştür. Düzeyi dişli menüsündeki ya da hoparlör düğmesindeki sürgüyle ayarlanır; hoparlör düğmesinden kapatılır; duvar kâğıdı örtülüyken de çalar. Video, müzik gibi başka bir ses duyulunca susar, birkaç saniyelik sessizlikten sonra geri gelir (dişli menüsünden **Başka ses çalarken sus** ile kapatılır).
- **Akıllı duraklatma:** masaüstü görünmüyorken (pencerelerle örtülü, tam ekran, kilitli oturum, kapalı ekran) animasyon durur.
- **Pil ve boşta:** fiş çekiliyken ya da 5 dakika klavye ve fare kullanılmayınca duvar kâğıdı 15 fps'e iner.
- **Otomatik mevsim** (Orman): ağaçlar takvime uyar; güney yarımkürede mevsimler ters.
- **Otomatik günün saati:** Windows bölgenize göre güneşi izler. Ülkenin ya da saat diliminin ortası esas alındığı için gün batımı yaklaşık 45 dakika şaşabilir.

## Alive (canlılar)

Bütün pencerelerin üstünde dolaşan, görev çubuğunu zemin olarak kullanan bir kedi. Pencerelerin üstüne zıplar, kenarlarından aşağı bakar, mırlar, ara sıra ekrana çizik atar; tam ekran uygulamada, kilitli oturumda ve kapalı ekranda gizlenir. Ayar penceresinin başındaki cam anahtar **Flowers** ve **Alive** sayfaları arasında geçirir.

- **Tıklama:** kedi mırlar. **Basılı tutup sürükleme:** ensesinden kaldırılır, bırakınca fırlatıldığı hızla düşer. **Sağ tıklama** tepsi menüsünü açar.
- **Alive sekmesi:** on dört cins (tekir, British Shorthair, Scottish Fold, İran, Maine Coon, Ragdoll, Van, Ankara, Siyam, smokin, Bengal, Sfenks, Rus mavisi, Habeş) ve her birinin kürk renkleri, yetişkin ya da yavru, ad, boy, hareketlilik, pencerelerin üstüne çıkma, ekranla oynama, yazarken önünden çekilme, birden çok ekranda yaşayacağı ekran ve **Canlı görünsün** anahtarı.
- **Hatırlatmalar:** su iç (saatte bir) ve ayağa kalk (yarım saatte bir); kendi hatırlatmalarınız belli bir saatte ya da 20 dakika ile 4 saat arası aralıkla söylenir. Vakti gelince kedinin başında balon çıkar.
- Ayarlar `%LOCALAPPDATA%\Flowers\alive.json` içindedir; eski Alive.exe'nin `%LOCALAPPDATA%\Alive\settings.json` dosyası ilk açılışta okunur.
- Başlıktaki CPU, RAM ve GPU değeri Flowers sekmesinde tüm programı (WebView2 dahil), Alive ve Aura sekmelerinde yalnız kedinin ve efektlerin yaşadığı ana süreci gösterir (ikisi aynı süreçte olduğundan değer ortaktır).

## Aura (ekran efektleri)

Ayar penceresinin başındaki cam anahtarın üçüncü sekmesi. Ekrana kar, yağmur, sonbahar yaprakları, kiraz çiçekleri, kuzey ışıkları ya da ateş böcekleri yağdırır; **Hafif**, **Orta** ve **Yoğun** şiddet vardır. Efekt bütün pencerelerin üstünde süzülür, fare tıklamalarını engellemez; tam ekran bir oyun ya da video öndeyken, oturum kilitliyken ve ekran kapalıyken durur. Varsayılan olarak kapalıdır; bir efekte basınca açılır.

Piksel sanatı efektler açık kaynaklı [pixelfx](https://github.com/patch-gg/pixelfx) kitaplığından uyarlanmıştır (MIT; bkz. [THIRD-PARTY.md](THIRD-PARTY.md)).

## Güncelleme

Kurucuyla kurulan program kendini günceller. Elle kurulumda git gerekir: klasör `git clone` ile alınmalı; ZIP olarak indirilen kopya güncellenmez.

```powershell
git clone https://github.com/mew1010/Flowers
```

Programı bir kez derleyip açın (`host\build.ps1`), sonra tepsi simgesinin menüsünden (ya da ayar penceresindeki dişli menüsünden)
**Windows ile başlat** seçeneğini açın.

Tepsi simgesindeki menüden (ya da dişli menüsünden) **Güncellemeleri denetle** de seçilebilir: GitHub'daki sürüm numarası denetlenir; yeni sürüm yoksa
sürümün güncel olduğu bildirilir. Yeni sürüm varsa ayar penceresinde **Şimdi güncelle** düğmeli bir pencere çıkar; tepsi menüsünden denetlenince program
doğrudan güncellenip yeniden açılır.

Güncelleme sonucu
`%LOCALAPPDATA%\Flowers\update.log` içindedir. Bu klasörde kaydedilmemiş bir değişiklik ya da gönderilmemiş bir commit
güncellemeyle çakışırsa güncelleme alınmaz, eldeki sürüm çalışır.

## Tarayıcıda önizleme

```powershell
node prototype\serve.mjs
```

http://localhost:5178/settings.html

## Ekran desteği

- Birden çok ekran takılıysa ayar penceresinden hedef ekran veya **Tüm ekranlar** seçilebilir.
