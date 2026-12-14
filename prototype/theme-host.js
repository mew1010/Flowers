'use strict';
// Ortak tema yardımcıları: WebGL bağlam kurtarma, gerçek sıfır-CPU duraklatma döngüsü, hayalet simgeler, ana program iletişimi
(() => {
  const stepLimit = (fps, cap30) => (fps === 15 ? 64 : cap30 ? 31 : 13);
  console.assert(stepLimit(15, true) === 64 && stepLimit(30, true) === 31 && stepLimit(60, false) === 13, 'stepLimit');

  function bindContextLoss(canvas) {
    if (!canvas) return;
    // shortcut: bağlam geri gelince sayfa yeniden yüklenir, geçiş gerekirse doku ve gölgelendiriciler yerinde yeniden kurulur
    canvas.addEventListener('webglcontextlost', e => e.preventDefault());
    canvas.addEventListener('webglcontextrestored', () => location.reload());
  }

  function drawGhosts(icons, names) {
    let box = document.getElementById('ghosts');
    if (!box) { box = document.createElement('div'); box.id = 'ghosts'; document.body.appendChild(box); }
    box.innerHTML = icons.map((ic, i) => `<div class="ghost" style="left:${ic.x}px;top:${ic.y}px;width:${ic.w}px;height:${ic.h}px">` +
      (names ? `<i style="background:hsl(${i * 47 % 360} 55% 66%)"></i><span>${names[i % names.length]}</span>` : '<i></i><b></b>') + '</div>').join('');
  }

  // Sıradaki kareye iki ekran yenilemesinden fazla varsa (144 Hz ekranda 30 kare) o ana dek uyur, sonra kare ister:
  // her yenilemede boşuna uyanılmaz. 60 Hz'de 30 karede bekleme iki yenilemeden kısadır, davranış eskisiyle aynıdır.
  // Pay (en az iki yenileme, en az 17 ms) Windows'un pilde zamanlayıcıyı 15,6 ms'ye yuvarlamasını karşılar.
  function frameClock(tick) {
    let vsync = 16.7, prev = 0, direct = true, raf = 0, timer = 0;
    const run = now => {
      raf = 0;
      if (direct && prev && now > prev) vsync += (Math.min(now - prev, 50) - vsync) * 0.2;   // yenileme aralığı yalnız art arda istenen karelerden ölçülür
      prev = now;
      tick(now);
    };
    const wake = () => { timer = 0; raf = requestAnimationFrame(run); };
    return {
      next(due = 0) {                                 // due: sıradaki karenin çizileceği ana kalan ms
        if (raf || timer) return;
        const wait = due - Math.max(2 * vsync, 17);
        direct = !(wait > 4);
        if (direct) raf = requestAnimationFrame(run); else timer = setTimeout(wake, wait);
      },
      cancel() { cancelAnimationFrame(raf); clearTimeout(timer); raf = timer = 0; prev = 0; },
      busy: () => !!(raf || timer)
    };
  }

  // Duraklatılınca requestAnimationFrame / setTimeout hiç planlanmaz (gerçek sıfır CPU); devam edince ya da dürtülünce uyanır
  // gap: iki kare arası en kısa süre (ms); tema da aynı kuralla çizer: now - son çizim >= gap
  function createLoop(onStep, isActive, gap = () => 0) {
    isActive = isActive || (() => true);
    let paused = false, lastT = 0, drawnAt = 0;
    const clock = frameClock(now => {
      if (paused || !isActive()) { lastT = 0; return; }
      const g = gap();
      if (!drawnAt || now - drawnAt >= g) drawnAt = now;
      clock.next(drawnAt + g - now);
      onStep(now, lastT);
      lastT = now;
    });
    const poke = () => { if (!paused && !clock.busy() && isActive()) clock.next(0); };
    const setPaused = v => {
      const next = !!v;
      if (next === paused) return false;
      paused = next;
      if (paused) { clock.cancel(); lastT = 0; }
      else poke();
      return true;
    };
    return {
      poke,
      setPaused,
      isPaused: () => paused,
      resetTime: () => { lastT = 0; },
      markTime: now => { lastT = now; },
      start: () => { poke(); }
    };
  }

  function connect({ preview, onMessage, wantPointer = false }) {
    if (preview) {
      document.body.classList.add('preview');
      if (!document.getElementById('ghosts')) {
        const g = document.createElement('div'); g.id = 'ghosts'; document.body.appendChild(g);
      }
      addEventListener('message', ev => {
        if (ev.source !== parent) return;
        onMessage(typeof ev.data === 'string' ? JSON.parse(ev.data) : ev.data);
      });
      parent.postMessage(JSON.stringify({ t: 'ready' }), '*');
      return null;
    }
    const host = window.chrome && window.chrome.webview;
    if (!host) return null;
    host.addEventListener('message', ev => onMessage(typeof ev.data === 'string' ? JSON.parse(ev.data) : ev.data));
    host.postMessage('ready');
    if (wantPointer) host.postMessage('pointer');
    return host;
  }

  window.FlowersHost = { stepLimit, bindContextLoss, drawGhosts, frameClock, createLoop, connect };
})();
