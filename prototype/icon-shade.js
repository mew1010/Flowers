'use strict';
// "Simgeleri gölgelendir": simge ve adlarının arkasına yumuşak gölge. Durağan DOM katmanı olduğundan kare başına maliyeti yoktur
(() => {
  const preview = new URLSearchParams(location.search).has('preview');
  const box = document.createElement('div');
  box.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:1';
  document.body.appendChild(box);                 // tuvalin üstünde, önizlemedeki örnek simgelerin altında
  let on = false, rects = [];
  const draw = () => {
    box.innerHTML = on ? rects.map(([x, y, w, h]) =>
      `<div style="position:absolute;left:${x - w * .2}px;top:${y - h * .15}px;width:${w * 1.4}px;height:${h * 1.3}px;` +
      'background:radial-gradient(closest-side,rgba(0,0,0,.38),rgba(0,0,0,.24) 55%,transparent)"></div>').join('') : '';
  };
  const handle = m => {
    if (m.t === 'icons') {
      const k = window.devicePixelRatio || 1;     // fiziksel piksel → CSS pikseli
      rects = m.vis ? m.r.map(([l, t, r, b]) => [l / k, t / k, (r - l) / k, (b - t) / k]) : [];
    } else if (m.v && typeof m.v.shade === 'number') on = m.v.shade === 1;
    else return;
    draw();
  };
  const host = window.chrome && window.chrome.webview;
  if (preview) addEventListener('message', e => { if (e.source === parent) handle(JSON.parse(e.data)); });
  else if (host) host.addEventListener('message', e => handle(JSON.parse(e.data)));
})();
