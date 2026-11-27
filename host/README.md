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
- Öndeki pencere ekranı kapladığında ya da tam ekran olduğunda duraklar. Programın kendi penceresi, görünmeyen ve gizlenmiş (cloaked) pencereler duraklatmaz; tepsiden elle duraklatıp sürdürülebilir.
- Windows 11 24H2 ve sonrasında Progman katmanlı alt penceresi, eski sistemlerde WorkerW kullanılır.
- Şimdilik yalnız ana ekranı kaplar; sistem duvar kâğıdı slayt gösterisi ya da Windows Spot Işığı resim değiştirirken kısa bir titreme olabilir.
- Ayarlar `%LOCALAPPDATA%\Flowers\settings.json` dosyasına, günlük aynı klasördeki `host.log` dosyasına yazılır.
- Hesap girişi yoktur. Güncelleme için ağa yalnız "Güncelle" seçildiğinde ve `tools\update.ps1 -Install` ile kurulan oturum açılışı kısayolu çalıştığında çıkılır.
- Tema sayfası değişince programı kapatıp yeniden açın; C# kodu değişince kapatıp yeniden derleyin.

Deneme için `FLOWERS_PROFILE_DIR` ortam değişkenine tam yol verilebilir: ayarlar, WebView2 önbelleği ve tek örnek olayları ayrılır, açılışta başlatma kaydı yazılmaz. Normal kullanımda bu değişken ayarlanmaz.

## Sayfa iletişimi

Ayar sayfası `hello`, `set`, `reset`, `theme`, `lang`, `autostart` gibi iletiler gönderir; ana program başlangıç ayarlarını ve simge dikdörtgenlerini yollar.

Tema sayfası `ready` gönderince ana program sırayla ayarları ve simge yerlerini iletir; sonrasında ayar, simge ve duraklatma değişikliklerini bildirir. Ayar ve tema sayfaları aynı yerel sanal alan adından yüklenir.
