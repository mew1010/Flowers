# Flowers geliştirme notları

- Proje sahibiyle Türkçe konuşulur.
- Derleme: `powershell -ExecutionPolicy Bypass -File host\build.ps1`; çıktı `host/bin/Flowers.exe`.
- Önizleme: `node prototype\serve.mjs`, `http://localhost:5178/settings.html`.
- Tema HTML/JS değişikliği derleme gerektirmez; programı kapatıp açmak yeter.
- Tepsideki "Güncelle" yeni sürümü `tools/version.json` numarasından anlar; yayımlarken numarayı artır ve `prototype/whatsnew.json`'a o sürümün maddelerini (tr + en) ekle; güncellemeden sonra popup'ta gösterilir.
- Büyük yenilik (yeni tema, bölüm ya da görünüm) olan sürüme `"major": true` yazılır; ilk maddesi popup'ta en üstte, yıldızlı çıkar.
- `themes.json`, parametre varsayılanları ve `i18n/*.json` tutarlı kalmalı.
- Duvar kâğıdı arka planda çalışır; hedef tümleşik grafikte 30 fps.
- Ambiyans videosu değişince GitHub'a yeni adla yüklenir (aynı adla değiştirilirse indirmiş kullanıcılar eskisinde kalır); `themes.json`'da `video` adresi ve `mb` boyutu güncellenir.
- `prototype/thumbs/` elle tasarlanmıştır; istenmeden yeniden üretilmez.
- `host/bin/`, `host/lib/`, kişisel veri, parola ve yerel yollar depoya girmez.
- Ayar penceresi `prototype/app.html` kabuğudur: Flowers (`settings.html`) ve Alive (`alive/settings.html`) sayfaları iki iframe, başlıktaki cam anahtar sekme seçer. Ana programla iletiler kabuktan geçer, Alive'ın iletileri `"app":"alive"` taşır; iletiler her sayfanın başındaki yorumda listelidir, sayfayla ana program birlikte güncellenir. Üst çubuk, güncelleme/istatistik/sürüm pencereleri kabuğundur; ortak stil ve davranış `prototype/liquid.css` ile `liquid.js`'tedir (iki sayfa da bağlar, kopyalanmaz).
- Alive (canlı): kod `host/Pets.cs`, `PetWindow.cs`, `Brain.cs`, `Bubble.cs`, `Desktop.cs`, `Effects.cs`, `Reminders.cs`; sayfa ve çizimler `prototype/alive/`. `Brain.cs` ve `Reminders.cs` Windows'a bağlı olmamalı; davranış değişikliği `tests/BrainTest.cs` ile denenir (komut dosyanın başında).
- Canlı her zaman üstte çalışır: kullanıcının işini engellememeli, tam ekranda gizlenmeli, hedef 30 fps ve düşük işlemci. Çizimler `studio/cat.js` ve `studio/dog.js`'te kodla üretilir; değişince `node studio/export.mjs` çalıştırılır ve `prototype/alive/pets/*` birlikte gönderilir. Çizimler piksel sanatıdır (128 px hücre); her cins yetişkin ve yavru sayfasıyla, aynı animasyon listesiyle gelir.
- Kod C# 5'tir (.NET Framework csc): `$"..."`, `?.`, `=>` üyeler, `out var` kullanılmaz. Linux'ta derleme denetimi `mcs -langversion:5` ile yapılır (komut `tools/webview2-stub.cs` başında); yayımlamadan önce `node tools/check.mjs` çalıştırılır.
- Aura (ekran efektleri): kod `host/Aura.cs` (pencere, ayarlar, ana program bağı) ve `host/AuraFx.cs` (çizimler; Windows'a bağlı değil, pixelfx'ten uyarlandı, bkz. `THIRD-PARTY.md`); sayfa `prototype/aura/`. Ayar sayfası iletileri `"app":"aura"` taşır. Varsayılan kapalıdır; kapalıyken pencere ve zamanlayıcı hiç kurulmaz. Tam ekran uygulama öndeyken gizlenir (`PetHost.FullscreenFront`), hedef 30 fps. Çizim değişince `mcs host/AuraFx.cs tests/AuraTest.cs -out:aura-test.exe && mono aura-test.exe` çalıştırılır; `mono aura-test.exe dump <klasör>` gözle bakmak için .ppm yazar ve `prototype/aura/thumbs/*.png` bu çıktıdan (`*-3-dark`, 640x360) `ffmpeg -vf scale=320:180:flags=area` ile küçültülerek alınır. Tuval yüksekliği `AuraWindow.TargetRows` (360) ile belirlenir: parçacık boyu buradan ayarlanır. Yeni efekt eklenince `AuraEffect.Ids`, iki dildeki `effect_<id>` / `effect_<id>_d` metinleri ve küçük resim birlikte eklenir (`node tools/check.mjs` denetler).
