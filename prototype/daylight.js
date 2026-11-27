/* Günün saati: tema tuvaline CSS filtresi uygular; temaların gölgelendiricileri değişmez.
   mode: 0 saate uyar, 1 gündüz (olduğu gibi), 2 akşam, 3 gece. */
(() => {
  // İki filtre aynı işlevleri aynı sırayla kullanır; geçiş ancak böyle yumuşak olur
  const FILTERS = [null,
    'none',
    'brightness(0.9) saturate(1.1) sepia(0.35) hue-rotate(-12deg)',
    'brightness(0.46) saturate(0.72) sepia(0) hue-rotate(14deg)'];
  const phaseOf = h => h >= 7 && h < 17.5 ? 1 : h >= 6 && h < 19 ? 2 : 3;
  console.assert([5.9, 6, 7, 17.5, 19].map(phaseOf).join() === '3,2,1,2,3', 'daylight phases');
  let mode = 1, timer = 0;
  function apply() {
    const cv = document.getElementById('art'), now = new Date();
    const phase = mode || phaseOf(now.getHours() + now.getMinutes() / 60);
    // flowersNight tanımlayan temalar geceyi kendisi boyar (ışıklar, ateş böcekleri yansın diye); burada filtre uygulanmaz
    const own = typeof window.flowersNight === 'function';
    cv.style.filter = own && phase === 3 ? FILTERS[1] : FILTERS[phase];
    if (own) window.flowersNight(phase === 3);
  }
  window.flowersDaylight = m => {
    if (m === mode || !FILTERS.hasOwnProperty(m)) return;
    mode = m;
    document.getElementById('art').style.transition = 'filter 2s';
    clearInterval(timer);
    if (!m) timer = setInterval(apply, 60000);
    apply();
  };
})();
