/* Günün saati: tema tuvaline CSS filtresi uygular; temaların gölgelendiricileri değişmez.
   mode: 0 güneşe (konum bilinmiyorsa saate) uyar, 1 gündüz (olduğu gibi), 2 akşam, 3 gece. */
(() => {
  // İki filtre aynı işlevleri aynı sırayla kullanır; geçiş ancak böyle yumuşak olur
  const FILTERS = [null,
    'none',
    'brightness(0.9) saturate(1.1) sepia(0.35) hue-rotate(-12deg)',
    'brightness(0.46) saturate(0.72) sepia(0) hue-rotate(14deg)'];
  const phaseOf = h => h >= 7 && h < 17.5 ? 1 : h >= 6 && h < 19 ? 2 : 3;
  console.assert([5.9, 6, 7, 17.5, 19].map(phaseOf).join() === '3,2,1,2,3', 'daylight phases');

  // Güneşin ufuktan yüksekliği, derece (NOAA'nın kısa formülü; birkaç dakikalık hata)
  function elevation(date, lat, lon) {
    const rad = Math.PI / 180;
    const g = 2 * Math.PI / 365 * ((date - Date.UTC(date.getUTCFullYear(), 0, 1)) / 864e5);
    const eqTime = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
    const decl = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g)
      - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
    const hour = ((date.getUTCHours() * 60 + date.getUTCMinutes() + eqTime) / 4 + lon - 180) * rad;   // saat açısı
    return Math.asin(Math.min(1, Math.sin(lat * rad) * Math.sin(decl) + Math.cos(lat * rad) * Math.cos(decl) * Math.cos(hour))) / rad;   // min: yuvarlama 1'i aşmasın
  }
  const phaseOfSun = e => e > 6 ? 1 : e > -6 ? 2 : 3;        // 6° üstü gündüz; ufkun çevresi (gün doğumu da) akşam ışığı
  const noonish = (m, h, lat, lon) => phaseOfSun(elevation(new Date(Date.UTC(2026, m, 21, h)), lat, lon));
  console.assert([noonish(5, 10, 40, 33), noonish(5, 22, 40, 33), noonish(2, 18, 0, 0)].join() === '1,3,2', 'sun phases');

  // Takvim mevsimi: 0 ilkbahar, 1 yaz, 2 sonbahar, 3 kış; güney yarımkürede altı ay kayar
  const seasonOf = (month, south) => (Math.floor((month + 10) % 12 / 3) + (south ? 2 : 0)) % 4;
  console.assert([2, 5, 8, 11, 1].map(m => seasonOf(m)).join() === '0,1,2,3,3' && seasonOf(11, true) === 1, 'seasons');

  let mode = 1, timer = 0, sun = null;                       // sun: [enlem, boylam], ana programdan
  function apply() {
    const cv = document.getElementById('art'), now = new Date();
    const phase = mode || (sun ? phaseOfSun(elevation(now, sun[0], sun[1])) : phaseOf(now.getHours() + now.getMinutes() / 60));
    window.flowersPhase = phase;                               // ambient.js: gece sesleri
    // flowersNight tanımlayan temalar geceyi kendisi boyar (ışıklar, ateş böcekleri yansın diye); burada filtre uygulanmaz
    const own = typeof window.flowersNight === 'function';
    cv.style.filter = own && phase === 3 ? FILTERS[1] : FILTERS[phase];
    if (own) window.flowersNight(phase === 3);
  }
  window.flowersSeason = () => seasonOf(new Date().getMonth(), !!sun && sun[0] < 0);
  window.flowersSun = s => {                                 // iletide konum yoksa eldeki kalır
    if (!Array.isArray(s) || String(s) === String(sun)) return;
    sun = s;
    if (!mode) apply();
  };
  window.flowersDaylight = m => {
    if (m === mode || !FILTERS.hasOwnProperty(m)) return;
    mode = m;
    document.getElementById('art').style.transition = 'filter 2s';
    clearInterval(timer);
    if (!m) timer = setInterval(apply, 60000);
    apply();
  };
})();
