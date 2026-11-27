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

## Güncelleme

Gerekenler: git. Klasör `git clone` ile alınmalı; ZIP olarak indirilen kopya güncellenmez.

```powershell
git clone https://github.com/mew1010/Flowers
```

Klasörün içinde bir kez kısayolları kurun:

```powershell
powershell -ExecutionPolicy Bypass -File tools\update.ps1 -Install
```

Sonra masaüstündeki **Flowers güncelle** kısayolunu çalıştırın (ilk seferde programı derleyip açar) ve ayar
penceresinden **Windows ile başlat** seçeneğini açın.

Tepsi simgesindeki menüden **Güncelle** de seçilebilir: GitHub'daki sürüm numarası denetlenir; yeni sürüm varsa program
kendiliğinden güncellenip yeniden açılır, yoksa "en son sürümü kullanıyorsunuz" denir.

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
