# Üçüncü taraf kodu

## pixelfx (Aura)

`host/AuraFx.cs`, Aura'nın kar, yağmur, sonbahar yaprakları, kiraz çiçekleri, kuzey ışıkları ve ateş böceği çizimlerini pixelfx kitaplığının hava durumu efektlerinden uyarlar (hareket formülleri, katmanlar, yaprak ve taç yaprağı biçimleri, renk dizileri). Kaynak: https://github.com/patch-gg/pixelfx (`src/fx/weather/`). pixelfx, Sprite Fusion'ın açık kaynaklı piksel efektlerinden de uyarlanmıştır (https://www.spritefusion.com/pixel-art-vfx).

```
MIT License

Copyright (c) 2026 Patch
Copyright (c) 2026 Hugo Duprez

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## Ses kayıtları

- Sahil ve Maldivler'deki dalga sesi: "Small Waves, Froth and Beach", Joseph SARDIN, [BigSoundBank](https://bigsoundbank.com/small-waves-froth-and-beach-s1447.html), CC0.
- Akvaryumdaki fokurtu: YouTube, "Relaxing Aquarium Fish Tank Sounds (NO MUSIC)", g-_oTRmEaqw, 3:00–4:00; motor uğultusu ve vınlama süzülmüştür.
- Piksel temaların sesleri [Blanket](https://github.com/rafaelmardojai/blanket) uygulamasından, kesilip sıkıştırılarak: yağmur alex36917, [Freesound 524605](https://freesound.org/s/524605/), CC BY (yavaşlatıldı, süzüldü); tren SDLx, [Freesound 259988](https://freesound.org/s/259988/), CC BY 3.0; fırtına aynı yağmurla felix.blume'un rüzgârından ([217506](https://freesound.org/s/217506/), CC0) karıştırıldı. Gök gürültüsü: daveincamas, [Freesound 161519](https://freesound.org/s/161519/), CC0.
- Piksel Şömine'nin ateşi ve çıtırtıları ile Piksel Yağmur'un tek tek damlaları (`studio/theme-sounds.py`), [ESC-50](https://github.com/karolpiczak/ESC-50) derlemesindeki CC0 kliplerden (Freesound numarasıyla): ateş Everard 17808, sagetyrtle 145774, SoundCollectah 158476, Adam_N 164661, kingsrow 181563, 182368 ve 182369, Vurca 189212; damla jakobhandersen 73260, silencyo 81731, sagetyrtle 87781, nialldoran 101676, bsyapril88 72970, gynation 82367.
- Piksel Orman Yolu'nun kuşları (`studio/theme-sounds.py`; zemin hışırtısı ayıklandı): koro kvgarlic, [Freesound 156826](https://freesound.org/s/156826/), CC0; tek öten kuşlar [ESC-50](https://github.com/karolpiczak/ESC-50) derlemesindeki CC0 kliplerden (Freesound numarasıyla): urupin 122616, keweldog 181132, 182795 ve 223127. Esintisi felix.blume, [217506](https://freesound.org/s/217506/), CC0.
- Piksel Noel Kavşağı (`studio/theme-sounds.py`): şehir zemini gezortenplotz, [Freesound 44796](https://freesound.org/s/44796/), CC BY (konuşmasız ve kornasız aralıkları alındı, süzüldü, yayıldı); altındaki kalabalık mırıltısı stephan, [SoundBible 1664](https://soundbible.com/1664-Restaurant-Ambiance.html), kamu malı (süzüldü); ikisi de [Blanket](https://github.com/rafaelmardojai/blanket) uygulamasından. Motorlar, korna ve çan [ESC-50](https://github.com/karolpiczak/ESC-50) derlemesindeki CC0 kliplerden (Freesound numarasıyla): jpkweli 154758, fastson 243773, lmbubec 119455, ibirdfilm 128160, toiletrolltube 179860, thaighaudio 125825.

Aura sesleri (`prototype/aura/sounds/`, `studio/aura-sounds.py`) şu kayıtlar kesilip süzülerek, katmanlanarak ve döngüye çevrilerek yapıldı. Kayıtlar [Blanket](https://github.com/rafaelmardojai/blanket) uygulamasından ve [ESC-50](https://github.com/karolpiczak/ESC-50) derlemesindeki, tek tek CC0 işaretli kliplerden alındı:

- Yağmur (yağmur, cam damlaları): alex36917, [Freesound 524605](https://freesound.org/s/524605/), CC BY.
- Su (denizanaları): Luftrum, [Freesound 48412](https://freesound.org/s/48412/), CC BY; gluckose, [333987](https://freesound.org/s/333987/), CC0.
- Kuşlar: kvgarlic, [Freesound 156826](https://freesound.org/s/156826/), CC0. Rüzgâr: felix.blume, [217506](https://freesound.org/s/217506/), CC0.
- Cırcır böcekleri (ateş böcekleri, yıldız kayması): Lisa Redfern, [SoundBible 2083](https://soundbible.com/2083-Crickets-Chirping-At-Night.html), kamu malı.
- CC0 klipler (Freesound numarasıyla): kuru yaprak MentalSanityOff 218304; damla l3ardoc 212604, hybu 139748; cama vuran yağmur j1987 73027, bsyapril88 72970.

Öteki sesler uygulamada üretilir.
