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
- Piksel temaların sesleri [Blanket](https://github.com/rafaelmardojai/blanket) uygulamasından, kesilip sıkıştırılarak: ateş ezwa, [SoundBible 1543](https://soundbible.com/1543-Fireplace.html), kamu malı; yağmur alex36917, [Freesound 524605](https://freesound.org/s/524605/), CC BY; tren SDLx, [Freesound 259988](https://freesound.org/s/259988/), CC BY 3.0; fırtına digifishmusic, [Freesound 41739](https://freesound.org/s/41739/), CC BY. Gök gürültüsü: daveincamas, [Freesound 161519](https://freesound.org/s/161519/), CC0.

Aura sesleri (`prototype/aura/sounds/`, `studio/aura-sounds.py`) şu kayıtlar kesilip süzülerek, katmanlanarak ve döngüye çevrilerek yapıldı. Kayıtlar [Blanket](https://github.com/rafaelmardojai/blanket) uygulamasından ve [ESC-50](https://github.com/karolpiczak/ESC-50) derlemesindeki, tek tek CC0 işaretli kliplerden alındı:

- Yağmur (yağmur, cam damlaları): alex36917, [Freesound 524605](https://freesound.org/s/524605/), CC BY.
- Su (denizanaları): Luftrum, [Freesound 48412](https://freesound.org/s/48412/), CC BY; gluckose, [333987](https://freesound.org/s/333987/), CC0.
- Kuşlar: kvgarlic, [Freesound 156826](https://freesound.org/s/156826/), CC0. Rüzgâr: felix.blume, [217506](https://freesound.org/s/217506/), CC0.
- Cırcır böcekleri (ateş böcekleri, yıldız kayması): Lisa Redfern, [SoundBible 2083](https://soundbible.com/2083-Crickets-Chirping-At-Night.html), kamu malı.
- CC0 klipler (Freesound numarasıyla): rüzgâr klangfabrik 117504 ve 117773, eliasheuninck 29532; yaprakta adım soundmary 117630, Ryding 94342; damla l3ardoc 212604, hybu 139748; cama vuran yağmur j1987 73027, bsyapril88 72970; gök gürültüsü daveincamas 161519.

Öteki sesler uygulamada üretilir.
