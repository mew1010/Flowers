# Flowers

Windows için canlı duvar kâğıdı: masaüstü simgeleri manzaranın parçası olur. Görev çubuğunda dolaşan bir kedi, köpek, panda, sincap ya da kirpi, ekranın tamamında gezen bir kuş ya da balık (Alive) ve kar, yağmur, göçmen kuşlar gibi ekran efektleri (Aura) de içindedir.

## Kurulum

Gerekenler: 64 bit Windows 10/11 ve internet bağlantısı. Yönetici yetkisi gerekmez.

1. [Flowers-Setup.exe](https://github.com/mew1010/Flowers/releases/latest/download/Flowers-Setup.exe) dosyasını indirip açın.
2. **Kur**'a basın. Windows uyarı verirse **Ek bilgi › Yine de çalıştır**'ı seçin.

Kurucu eksikse WebView2'yi ve güncellemeler için git'i kurar, programı `%LOCALAPPDATA%\Programs\Flowers` içine indirip derler, Başlat menüsüne ekler ve Windows ile başlatır. Program kendini tepsi menüsündeki **Güncelle** ile günceller. Kaldırmak için **Ayarlar › Uygulamalar › Flowers › Kaldır**.

### Diğer yollar

**Komut dosyasıyla:** [Flowers-Kur.cmd](https://github.com/mew1010/Flowers/releases/latest/download/Flowers-Kur.cmd) dosyasını indirip çift tıklayın; kurucuyla aynı işi yapar.

**PowerShell'den:**

```powershell
irm https://raw.githubusercontent.com/mew1010/Flowers/main/tools/install.ps1 -OutFile $env:TEMP\flowers-install.ps1; powershell -ExecutionPolicy Bypass -File $env:TEMP\flowers-install.ps1
```

**Elle (git ile):** Microsoft Edge WebView2 Runtime ve git gerekir.

```powershell
git clone https://github.com/mew1010/Flowers
```

```powershell
powershell -ExecutionPolicy Bypass -File Flowers\host\build.ps1
```

```powershell
Flowers\host\bin\Flowers.exe
```

ZIP olarak indirilen kopya da derlenip çalışır ama kendini güncelleyemez.
