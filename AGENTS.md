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
