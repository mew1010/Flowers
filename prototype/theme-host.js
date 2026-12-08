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

  // Duraklatılınca requestAnimationFrame / setTimeout hiç planlanmaz (gerçek sıfır CPU); devam edince ya da dürtülünce uyanır
  function createLoop(onStep, isActive = () => true) {
    let paused = false, raf = 0, lastT = 0;
    const tick = now => {
      raf = 0;
      if (paused || !isActive()) { lastT = 0; return; }
      raf = requestAnimationFrame(tick);
      onStep(now, lastT);
      lastT = now;
    };
    const poke = () => { if (!paused && !raf && isActive()) raf = requestAnimationFrame(tick); };
    const setPaused = v => {
      const next = !!v;
      if (next === paused) return false;
      paused = next;
      if (paused) { if (raf) { cancelAnimationFrame(raf); raf = 0; } lastT = 0; }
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

  window.FlowersHost = { stepLimit, bindContextLoss, drawGhosts, createLoop, connect };
})();
