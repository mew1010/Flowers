# İnceleme talimatları

Bu depoda en kötü hata, kullanıcının bilgisayarındaki programın bozulmasıdır: main'deki kod tepsideki "Güncelle" ve kurucu üzerinden doğrudan kullanıcılara gider. Güncellemeyi, kurulumu ya da açılışı bozabilecek her şey (tools/install.ps1, tools/update.ps1, tools/version.json, host/build.ps1, UTF-8 BOM, C# 5 dışı sözdizimi) her zaman Important'tır.

- Davranışla ilgili bir iddia dosya ve satırla kanıtlanır.
- Bir hata bir kalıbın parçasıysa söyle, bütün örnekleri düzeltilsin.
- Canlı (Alive) ve Aura değişince: tam ekranda gizleniyor mu, 30 fps hedefi ve düşük işlemci korunuyor mu, kapalıyken pencere ve zamanlayıcı kuruluyor mu?
- Sürüm numarası artınca prototype/whatsnew.json'da tr ve en maddeleri var mı?
- Kilit dosyalarını, prototype/alive/pets/ altındaki üretilmiş çizimleri ve tools/check.mjs'nin zaten denetlediği şeyleri (i18n anahtarları, C# 5 sözdizimi) atla.
- Üslup ve adlandırma Nit'tir. En fazla beş tane yaz.
