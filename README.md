# Flowers

Masaüstü simgelerini manzaranın parçası yapan, Windows için canlı duvar kâğıdı.

## Kurulum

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
- **Ortam sesi:** her temanın hafif bir sesi var (dalga ve martı, kuş, orman, kasaba, uzay, akvaryum fokurtusu). Sesler uygulamada üretilir; yalnız sahil ve Maldivler’deki dalga sesi programla gelen bir kayıttır (“Small Waves, Froth and Beach”, Joseph SARDIN, [BigSoundBank](https://bigsoundbank.com/small-waves-froth-and-beach-s1447.html), CC0). Akvaryumdaki fokurtu da bir kayıttır (YouTube, “Relaxing Aquarium Fish Tank Sounds (NO MUSIC)”, g-_oTRmEaqw, 3:00–4:00); motor uğultusu ve vınlama süzülmüştür. Düzeyi dişli menüsündeki ya da hoparlör düğmesindeki sürgüyle ayarlanır; hoparlör düğmesinden ya da tepsi menüsünden kapatılır; duvar kâğıdı örtülüyken de çalar. Video, müzik gibi başka bir ses duyulunca susar, birkaç saniyelik sessizlikten sonra geri gelir (dişli menüsünden **Başka ses çalarken sus** ile kapatılır).
- **Akıllı duraklatma:** masaüstü görünmüyorken (pencerelerle örtülü, tam ekran, kilitli oturum, kapalı ekran) animasyon durur.
- **Pil ve boşta:** fiş çekiliyken ya da 5 dakika klavye ve fare kullanılmayınca duvar kâğıdı 15 fps'e iner.
- **Otomatik mevsim** (Orman): ağaçlar takvime uyar; güney yarımkürede mevsimler ters.
- **Otomatik günün saati:** Windows bölgenize göre güneşi izler. Ülkenin ya da saat diliminin ortası esas alındığı için gün batımı yaklaşık 45 dakika şaşabilir.

## Güncelleme

Gerekenler: git. Klasör `git clone` ile alınmalı; ZIP olarak indirilen kopya güncellenmez.

```powershell
git clone https://github.com/mew1010/Flowers
```

Klasörün içinde bir kez kısayolları kurun:

```powershell
powershell -ExecutionPolicy Bypass -File tools\update.ps1 -Install
```

Sonra masaüstündeki **Flowers güncelle** kısayolunu çalıştırın (ilk seferde programı derleyip açar) ve tepsi
simgesinin menüsünden (ya da ayar penceresindeki dişli menüsünden) **Windows ile başlat** seçeneğini açın.

Tepsi simgesindeki menüden (ya da dişli menüsünden) **Güncellemeleri denetle** de seçilebilir: GitHub'daki sürüm numarası denetlenir; yeni sürüm yoksa
sürümün güncel olduğu bildirilir. Yeni sürüm varsa ayar penceresinde **Şimdi güncelle** düğmeli bir pencere çıkar; tepsi menüsünden denetlenince program
doğrudan güncellenip yeniden açılır.

Her oturum açılışında son sürüm çekilir; masaüstündeki **Flowers güncelle** kısayolu aynı işi elle yapar. Sonuç
`%LOCALAPPDATA%\Flowers\update.log` içindedir. Bu klasörde kaydedilmemiş bir değişiklik ya da gönderilmemiş bir commit
güncellemeyle çakışırsa güncelleme alınmaz, eldeki sürüm çalışır.

## Tarayıcıda önizleme

```powershell
node prototype\serve.mjs
```

http://localhost:5178/settings.html

## Bilinen sınırlar

- Yalnız ana ekran.
