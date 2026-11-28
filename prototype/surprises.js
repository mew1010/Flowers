'use strict';
// Nadir sürprizler: gece kayan yıldız, gündüz göçen leylek sürüsü. Beklerken tek bir zamanlayıcı vardır; olay sırasında
// yalnız küçük öğeler CSS dönüşümüyle basamak basamak (saniyede en çok 27 adım) kayar, tuvale ve gölgelendiricilere dokunulmaz
(() => {
  const rand = (a, b) => a + Math.random() * (b - a);
  let paused = false, fauna = true, shown = null;

  function show(html, frames, ms) {
    shown?.remove();
    const el = shown = document.createElement('div');
    el.style.cssText = 'position:fixed;left:0;top:0;pointer-events:none';
    el.innerHTML = html;
    document.body.appendChild(el);
    el.animate(frames, { duration: ms, easing: `steps(${Math.round(ms / 37.5)})`, fill: 'both' }).onfinish = () => el.remove();
  }

  function star() {
    const x = rand(.15, .85) * innerWidth, y = rand(.05, .45) * innerHeight, a = rand(.35, .75), far = rand(380, 620);
    const h = x < innerWidth / 2 ? a : Math.PI - a;                 // ekranın geniş tarafına doğru, aşağı kayar
    const at = k => `translate(${x + Math.cos(h) * far * k}px,${y + Math.sin(h) * far * k}px) rotate(${h}rad)`;
    show('<div style="position:absolute;left:-200px;top:-1.5px;width:200px;height:3px;border-radius:2px;' +
      'background:linear-gradient(90deg,transparent,rgba(190,215,255,.55) 60%,#fff)"></div>' +
      '<div style="position:absolute;left:-3px;top:-3px;width:6px;height:6px;border-radius:50%;background:#fff;box-shadow:0 0 12px 5px rgba(180,210,255,.75)"></div>',
      [{ transform: at(0), opacity: 0 }, { transform: at(.15), opacity: 1, offset: .15 },
       { transform: at(.7), opacity: 1, offset: .7 }, { transform: at(1), opacity: 0 }], 1300);
  }

  // Üstten görünen kuş (burnu +x): kanatlar ayrı çizilir, yalnız onlar açılıp daralır
  const svg = (inner, style = '') => `<svg viewBox="-14 -17 28 34" width="28" height="34" style="position:absolute;left:-14px;top:-17px;${style}">${inner}</svg>`;
  // Kanat adımı 75 ms = iki kayma adımı: kuşlar aynı karede değişir, ekran daha az yeniden çizilir
  function bird([x, y], i, flap, wing, body, tip, beak) {
    return `<div style="position:absolute;left:${x}px;top:${y}px">` +
      svg(`<path fill="${wing}" d="M4 0Q2-8-6-16Q-3-7-4 0Q-3 7-6 16Q2 8 4 0Z"/><path fill="${tip}" d="M-6-16Q-1-11 0-8L-3.600-8ZM-6 16Q-1 11 0 8L-3.600 8Z"/>`,
        flap ? `animation:flap .9s steps(6) ${-(i * 2 % 12) * .075}s infinite` : '') +
      svg(`<ellipse fill="${body}" rx="8" ry="2.2"/><circle fill="${body}" cx="8.5" r="1.8"/><path fill="${beak}" d="M10-1L13.5 0L10 1Z"/>`) + '</div>';
  }
  function flock() {
    const style = document.getElementById('flap') || document.head.appendChild(Object.assign(document.createElement('style'), { id: 'flap' }));
    style.textContent = '@keyframes flap{50%{transform:scaleY(.5)}}';
    // V dizilişi: önde bir kuş, ardında sağlı sollu
    const spots = Array.from({ length: 7 + 2 * Math.floor(rand(0, 3)) }, (_, i) => {
      const row = Math.ceil(i / 2), side = i % 2 ? 1 : -1;
      return [-row * 30 + rand(-5, 5), side * row * 24 + rand(-5, 5)];
    });
    const right = Math.random() < .5, y0 = rand(.15, .7) * innerHeight, y1 = y0 + rand(-.25, .25) * innerHeight;
    const x0 = right ? -60 : innerWidth + 60, x1 = right ? innerWidth + 320 : -320;   // kuyruktaki kuşlar da ekrandan çıkar
    const turn = `rotate(${Math.atan2(y1 - y0, x1 - x0)}rad) scale(1.35)`;
    const group = (flap, colors, css) => `<div style="position:absolute;${css}">${spots.map((s, i) => bird(s, i, flap, ...colors)).join('')}</div>`;
    show(group(false, Array(4).fill('#000'), `transform:translate(40px,65px) ${turn};opacity:.22`) +      // yere düşen gölge
      group(true, ['#f4f4ee', '#fff', '#26282c', '#e8772e'], `transform:${turn}`),
      [{ transform: `translate(${x0}px,${y0}px)` }, { transform: `translate(${x1}px,${y1}px)` }], Math.hypot(x1 - x0, y1 - y0) / 95 * 1000);
  }

  const night = () => window.flowersPhase === 3;
  window.flowersSurprise = kind => (kind || (night() ? 'star' : 'flock')) === 'star' ? star() : flock();   // dışarıdan çağrı: sınama
  const host = window.chrome && window.chrome.webview;
  if (!host || new URLSearchParams(location.search).has('preview')) return;   // yalnız duvar kâğıdında kendiliğinden
  host.addEventListener('message', e => {
    const m = JSON.parse(e.data);
    if (m.t === 'pause') { paused = m.v; if (paused) shown?.remove(); return; }
    if (m.t === 'reset') fauna = true;
    if (typeof m.v?.lively === 'number') fauna = m.v.lively > 0;              // Canlılık "Yok" ya da Canlılar "Gizle": sürü de yok
    if (typeof m.v?.showFauna === 'number') fauna = m.v.showFauna === 1;
  });
  const wait = (a, b) => setTimeout(() => {
    if (!paused && !document.hidden && (night() || fauna)) window.flowersSurprise();
    wait(4, 10);
  }, rand(a, b) * 60000);                                                     // dakika
  wait(2, 6);
})();
