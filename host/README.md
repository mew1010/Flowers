# Flowers Windows ana programı

C# / .NET Framework ve WebView2 ile tema sayfalarını Windows masaüstü simgelerinin altına yerleştirir.

## Derleme ve çalıştırma

```powershell
powershell -ExecutionPolicy Bypass -File host\build.ps1
host\bin\Flowers.exe
```

Derleme betiği Windows ile gelen C# derleyicisini kullanır; ilk derlemede sabit sürümlü WebView2 geliştirme kitaplığını NuGet'ten indirir. Bağımlılıklar `host/lib/`, çıktı `host/bin/` altındadır; ikisi de depoya girmez.

## Sık kullanılan parametreler

| Parametre | Davranış |
| --- | --- |
| yok | Duvar kâğıdını başlatır ve ayarları açar; program açıksa ayarları açar |
| `--autostart` | Arka planda başlar, ayar penceresi açılmaz |
| `--settings` | Ayarları açar |
| `--menu` | Tepsi menüsünü açar |
| `--exit` | Düzgün kapanır, sistem duvar kâğıdını geri getirir |

## Davranış ve veriler

- Temalar `prototype/themes.json` dosyasından gelir; yalnız durumu `ready` olanlar yüklenir.
- Masaüstü simgelerinin yeri 400 ms'de bir denetlenir, tema sayfasına yalnız değişince bildirilir.
- Öndeki pencere ekranı kapladığında ya da tam ekran olduğunda, görünür pencereler birlikte masaüstünü örttüğünde, oturum kilitliyken ve ekran kapalıyken duraklar. Programın kendi pencereleri, görünmeyen, simge durumundaki, gizlenmiş (cloaked), katmanlı ve etkinleşmeyen pencereler ile masaüstünün altında kalanlar sayılmaz; tepsiden elle duraklatıp sürdürülebilir. Pencere başlıkları okunmaz, günlüğe yalnız pencere sınıfı yazılır.
- Duraklama 60 saniye sürerse WebView2'den bellek kullanımını azaltması istenir; sürdürülünce olağana döner.
- Pille çalışırken ya da 5 dakika klavye ve fare girdisi yokken kare hızı 15'e iner (ayar dosyasına yazılmaz). Oyun kumandası girdi sayılmaz.
- Windows 11 24H2 ve sonrasında Progman katmanlı alt penceresi, eski sistemlerde WorkerW kullanılır.
- Şimdilik yalnız ana ekranı kaplar; sistem duvar kâğıdı slayt gösterisi ya da Windows Spot Işığı resim değiştirirken kısa bir titreme olabilir.
- Ayarlar `%LOCALAPPDATA%\Flowers\settings.json` dosyasına, günlük aynı klasördeki `host.log` dosyasına yazılır.
- Güneş saati ve yarımküre yalnız Windows ülke/bölge ayarı ile saat diliminden hesaplanır: ağ ve konum izni yoktur, konum dosyaya ya da günlüğe yazılmaz.
- İmlecin yeri yalnız boş masaüstündeyken, kaydedilmeden duvar kâğıdı sayfasına iletilir.
- Hesap girişi yoktur. Güncelleme için ağa yalnız "Güncellemeleri denetle" seçildiğinde çıkılır.
- Tema sayfası değişince programı kapatıp yeniden açın; C# kodu değişince kapatıp yeniden derleyin.

Deneme için `FLOWERS_PROFILE_DIR` ortam değişkenine tam yol verilebilir: ayarlar, WebView2 önbelleği ve tek örnek olayları ayrılır, açılışta başlatma kaydı yazılmaz. Normal kullanımda bu değişken ayarlanmaz.

## Sayfa iletişimi

Ayar sayfası `hello`, `set`, `reset`, `theme`, `lang`, `pref` gibi iletiler gönderir; ana program başlangıç ayarlarını ve simge dikdörtgenlerini yollar.

Tema sayfası `ready` gönderince ana program sırayla ayarları ve simge yerlerini iletir; sonrasında ayar, simge ve duraklatma değişikliklerini bildirir. Ayar ve tema sayfaları aynı yerel sanal alan adından yüklenir.
- Canlı (Alive): `Pets.cs` (ayarlar, hatırlatmalar, ayar iletileri), `PetWindow.cs` (saydam pencere), `Brain.cs` (davranış), `Bubble.cs`, `Desktop.cs`, `Effects.cs`, `Reminders.cs`. Çizimler `prototype/alive/pets/` altında; yoksa canlı başlamaz, duvar kâğıdı etkilenmez. Ayarlar `%LOCALAPPDATA%\Flowers\alive.json`.
