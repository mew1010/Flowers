/* Günün saati: tema tuvaline CSS filtresi uygular; temaların gölgelendiricileri değişmez.
   mode: 0 güneşe (konum bilinmiyorsa saate) uyar, 1 gündüz (olduğu gibi), 2 akşam, 3 gece. */
(() => {
  // İki filtre aynı işlevleri aynı sırayla kullanır; geçiş ancak böyle yumuşak olur
  const FILTERS = [null,
    'brightness(1) saturate(1) sepia(0) hue-rotate(0deg)',
    'brightness(0.92) saturate(1.12) sepia(0.24) hue-rotate(-10deg)',
    'brightness(0.46) saturate(0.72) sepia(0) hue-rotate(14deg)'];
  const PARAMS = [null, [1, 1, 0, 0], [0.92, 1.12, 0.24, -10], [0.46, 0.72, 0, 14]];
  const lerp = (a, b, t) => a + (b - a) * t;
  function smoothFilter(e) {
    if (e >= 8) return 'none';
    if (e <= -6) return FILTERS[3];
    const [A, B, t] = e >= 1 ? [PARAMS[1], PARAMS[2], (8 - e) / 7] : [PARAMS[2], PARAMS[3], (1 - e) / 7];
    return `brightness(${lerp(A[0], B[0], t).toFixed(3)}) saturate(${lerp(A[1], B[1], t).toFixed(3)}) sepia(${lerp(A[2], B[2], t).toFixed(3)}) hue-rotate(${lerp(A[3], B[3], t).toFixed(2)}deg)`;
  }
  console.assert(smoothFilter(12) === 'none' && smoothFilter(-8) === FILTERS[3] && smoothFilter(1).includes('sepia(0.240)'), 'daylight smoothFilter');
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
    const elev = !mode && sun ? elevation(now, sun[0], sun[1]) : null;
    const phase = mode || (elev !== null ? phaseOfSun(elev) : phaseOf(now.getHours() + now.getMinutes() / 60));
    window.flowersPhase = phase;                               // ambient.js: gece sesleri
    // flowersNight tanımlayan temalar geceyi kendisi boyar (ışıklar, ateş böcekleri yansın diye); burada gece filtresi uygulanmaz
    const own = typeof window.flowersNight === 'function';
    if (own && phase === 3) cv.style.filter = 'none';
    else if (elev !== null && !own) cv.style.filter = smoothFilter(elev);
    else if (elev !== null && own) cv.style.filter = elev >= 8 ? 'none' : smoothFilter(Math.max(elev, 1));
    else cv.style.filter = phase === 1 ? 'none' : FILTERS[phase];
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
