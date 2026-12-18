---
name: verify
description: Flowers'ta bir değişikliği gerçekten çalıştırarak dener (ayar sayfaları ve temalar tarayıcıda, Alive ve Aura testlerle). Commit'ten önce kullan.
---

# Değişikliği çalıştırarak dene

Ekransız bir Ubuntu'da, temiz klondan ve yalnız depodaki verilerle çalışır. Windows programının kendisi (host/bin/Flowers.exe) burada açılamaz; onun derlemesi CI'daki Windows işinde denenir.

1. Denetimler: `bash scripts/check.sh` (mono yoksa kendisi kurar, ~1 dakika). Geçmezse önce onu düzelt.
2. Neye dokunduğuna göre:
   - **Ayar sayfası, tema HTML/JS, i18n** (`prototype/`): `node prototype/serve.mjs &` ile sunucuyu aç (port 5178), sonra Playwright ile (`require('playwright')`, `chromium.launch()`) değişen sayfayı aç, 1–2 sn bekle, ekran görüntüsü al ve `pageerror` ile konsol hatalarını topla. Kabuk `app.html`, Flowers `settings.html`, Alive `alive/settings.html`, Aura `aura/settings.html`; temalar `prototype/<tema>.html`. Dil değiştiyse sayfayı iki dilde de aç. Bitince sunucuyu kapat.
   - **Alive davranışı** (`host/Brain.cs`, `Reminders.cs`): `tests/BrainTest.cs`'e değişikliği deneyen bir test ekle; check.sh onu koşar.
   - **Aura çizimleri** (`host/AuraFx.cs`): `mcs host/AuraFx.cs tests/AuraTest.cs -out:/tmp/aura-test.exe && mono /tmp/aura-test.exe dump /tmp/aura` ile .ppm'leri yaz, değişen efektin `*-3-dark` çıktısını `ffmpeg -i x.ppm x.png` ile çevirip bak.
   - **Hayvan çizimleri** (`studio/*.js`): `node studio/export.mjs` çalıştır, değişen `prototype/alive/pets/*` sayfalarına gözle bak.
3. Bozulması gereken bir şeyi de dene: örneğin geçersiz bir ayar değeri ya da eksik bir i18n anahtarı ver ve check.sh'nin ya da sayfanın bunu yakaladığını gör.
4. Raporda ne denediğini, komutların çıktısını ve ekran görüntülerinin yolunu göster. Deneyemediğin bir şey varsa (Windows'a bağlı kod gibi) açıkça söyle.
