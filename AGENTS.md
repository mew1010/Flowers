# Flowers geliştirme notları

- Proje sahibiyle Türkçe konuşulur.
- En büyük hedef gerçekçiliktir: her görsel, efekt, animasyon, fizik ayrıntısı ve etkileşim gerçek dünyaya en çok benzeyen doğal biçimde tasarlanır (yapay, bulanık ya da kaba kestirmelerden kaçınılır). Değişiklikler, etkiledikleri gerçek kullanım senaryolarıyla (örtüşen pencereler, sürükleme/küçültme/kapatma, açık ve koyu arka plan, yakın çekim) işin sonunda bir kez sınanır.
- main doğrudan kullanıcılara gider: tepsideki "Güncelle", kurucu ve `Flowers-Kur.cmd` main'deki `tools/install.ps1` ve `update.ps1`'i indirip çalıştırır. Bu yüzden main'e yalnız `bash scripts/check.sh`'den geçen kod girer.
- Denetimler: `bash scripts/check.sh` (Ubuntu'da; mono yoksa kurar). Windows derlemesi: `powershell -ExecutionPolicy Bypass -File host\build.ps1`, çıktı `host/bin/Flowers.exe`.
- Önizleme: `node prototype\serve.mjs`, `http://localhost:5178/settings.html`. Tema HTML/JS değişikliği derleme gerektirmez; programı kapatıp açmak yeter.
- Kod C# 5'te kalır, çünkü program kullanıcının bilgisayarında Windows'la gelen .NET Framework csc ile derlenir.
- `install.ps1` ve `update.ps1` UTF-8 BOM'lu kalır; Windows PowerShell 5.1 BOM'suz dosyadaki Türkçe harfleri bozar.
- Yayımlarken `tools/version.json` numarası artırılır ve `prototype/whatsnew.json`'a o sürümün maddeleri (tr + en) eklenir; güncellemeden sonra popup'ta gösterilir. Büyük yenilik (yeni tema, bölüm ya da görünüm) olan sürüme `"major": true` yazılır, ilk maddesi popup'ta en üstte yıldızlı çıkar.
- Ambiyans videosu değişince GitHub'a yeni adla yüklenir, çünkü aynı adla değiştirilirse indirmiş kullanıcılar eskisinde kalır; `themes.json`'da `video` adresi ve `mb` boyutu güncellenir.
- `prototype/thumbs/` elle tasarlanmıştır; istenmeden yeniden üretilmez.
- Kişisel veri, parola ve yerel yollar depoya girmez.
- Duvar kâğıdı, Alive ve Aura kullanıcının işini engellememeli: hedef 30 fps ve düşük işlemci, tam ekran uygulama öndeyken gizlenir. Aura varsayılan kapalıdır ve kapalıyken pencere ve zamanlayıcı hiç kurulmaz.
- Ayar sayfaları ana programla `prototype/app.html` kabuğu üzerinden konuşur; Alive iletileri `"app":"alive"`, Aura iletileri `"app":"aura"` taşır. İletiler her sayfanın başındaki yorumda listelidir; sayfa ve ana program birlikte güncellenir. Ortak stil ve davranış `liquid.css` ile `liquid.js`'tedir, kopyalanmaz.
- `host/Brain.cs`, `Reminders.cs` ve `AuraFx.cs` Windows'a bağlı olmamalı, çünkü Linux'ta testlerle denenirler; davranış değişikliği `tests/BrainTest.cs` ya da `tests/AuraTest.cs`'e test olarak eklenir. `AuraFx.cs` pixelfx'ten uyarlandı (bkz. `THIRD-PARTY.md`).
- Hayvan çizimleri `studio/*.js`'te kodla üretilen piksel sanatıdır (128 px hücre); değişince `node studio/export.mjs` çalıştırılır ve `prototype/alive/pets/*` birlikte gönderilir. Her cins yetişkin ve yavru sayfasıyla, aynı animasyon listesiyle gelir.
  Sincap, panda ve kirpi ortak `studio/mammal.js`'i, kuş ve balık ortak `studio/pixel.js`'i kullanır; `pet.json`'daki `"move": "fly" | "swim"` bütün ekranda gezmeyi açar (`Brain.cs` sonundaki bölüm).
- Aura küçük resimleri (`prototype/aura/thumbs/*.png`) `mono aura-test.exe dump <klasör>` çıktısındaki `*-3-dark` dosyasından (1920x1080) `ffmpeg -vf scale=320:180:flags=area` ile alınır.
  Küçük nesneli efektlerde (göçmen kuşlar, kelebekler, köpükler, yıldız kayması, cam damlaları, balonlar, denizanaları) önce `crop=960:540:x:y` ile ekranın bir çeyreği alınır, yoksa nesneler görünmez.
- Aura sesleri (`prototype/aura/sounds/*.wav`) `studio/aura-sounds.py` ile gerçek kayıtlardan üretilir; ses varsayılan kapalıdır.
- Piksel Şömine, Yağmur ve Orman Yolu'nun sesleri `python3 studio/theme-sounds.py` ile üretilir: zemin bir döngüdür, çıtırtı ve damlaları `prototype/ambient.js` düzensiz aralıkla çalar. Şöminedeki Noel ezgileri dosya değildir, `ambient.js`'teki `musicBox` notalardan çalar; yalnız telifi dolmuş ezgi eklenir.
- Piksel temalar (`prototype/pixel*.html`) ortak `prototype/pixel.js`'le çizilir; `?still&t=<sn>` ile açılıp `pixStep(n)` ile kare kare ilerletilir. Hareketli manzara, ışık ve alev `PIX.gpu` ile WebGL2'de her karede çizilir; `#art` tuvalinde yalnız oda, kedi ve küçük parçacıklar kalır. Ölçüler ekran boyunun 1/270'i birimiyle yazılır (`Scene`'in `K`'sı), renk ve gürültü taraması pikselde yapılır. `themes.json`'da `"cat": "cozy"` yazılır: videosuz olan "Pixel Temalar", videolu olan ambiyans satırında çıkar.
- Piksel Orman Yolu'nun araçları `prototype/pixelroad-cars.js`'tedir (yeni tür `KIND`'a eklenir); sürüş değişince `node tests/road-test.mjs` çalıştırılır. `?still&sky=0..5` havayı sabitler. Araçlar, geyik ve kuşlar `ROAD.painter` ile her karede ekran kartında kendi yeri ve açısıyla çizilir; hazır resme ya da tam piksele yuvarlanırsa titrer.
