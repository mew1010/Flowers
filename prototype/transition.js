'use strict';
// Temalar arası yumuşak geçiş (sayfalar arası View Transition): yeni sahne ilk karelerini çizene dek eski sahnenin son görüntüsü durur, sonra biri diğerinde erir.
// Her tema sayfasının <head>'inde, gövdeden önce yüklenir. Desteklemeyen WebView2'de sayfa eskisi gibi doğrudan açılır.
(() => {
  const css = document.createElement('style');
  css.textContent = `@view-transition { navigation: auto; }
    ::view-transition-group(root) { animation: none; }
    ::view-transition-old(root) { animation: vtOut .9s ease-in-out both paused; mix-blend-mode: normal; z-index: 1; }
    ::view-transition-new(root) { animation: none; mix-blend-mode: normal; opacity: 1; }
    html.scene-drawn::view-transition-old(root) { animation-play-state: running; }
    @keyframes vtOut { to { opacity: 0; } }`;
  document.head.append(css);
  addEventListener('pagereveal', e => {
    if (!e.viewTransition) return;
    const go = () => document.documentElement.classList.add('scene-drawn');
    e.viewTransition.finished.catch(() => { }).then(() => document.documentElement.classList.remove('scene-drawn'));
    const t0 = performance.now(), video = document.querySelector('video');
    let last = t0, calm = 0;
    // Sahne hazır: sayfa yüklendi, (varsa) video ilk karesini açtı ve gölgelendirici derlemesi bitip kareler akmaya başladı
    const step = now => {
      calm = document.readyState === 'complete' && (!video || video.readyState >= 2) && now - last < 70 ? calm + 1 : 0;
      last = now;
      if (calm >= 6 || now - t0 > 2500) go(); else requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
})();
