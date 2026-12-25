/* Ortak arayüz davranışları: Flowers ve Alive sayfaları kullanır (stiller liquid.css'te) */
(() => {
  'use strict';
  // 1) .seg ve .tabs: seçili düğmenin arkasında yaylanarak kayan cam hap
  const place = box => {
    const on = box.querySelector('[aria-pressed="true"], [aria-selected="true"]');
    let th = box.querySelector(':scope > .seg-thumb');
    if (!on || !on.offsetWidth) { if (th) th.style.opacity = 0; return; }
    if (!th) {
      th = document.createElement('span'); th.className = 'seg-thumb'; th.setAttribute('aria-hidden', 'true');
      th.style.transition = 'none'; box.prepend(th);                       // ilk yerleşimde kayma yok
      requestAnimationFrame(() => requestAnimationFrame(() => { th.style.transition = ''; }));
    }
    th.style.opacity = 1;
    th.style.width = on.offsetWidth + 'px'; th.style.height = on.offsetHeight + 'px';
    th.style.transform = 'translate(' + on.offsetLeft + 'px,' + on.offsetTop + 'px)';
  };
  const boxes = new Set(), ro = new ResizeObserver(entries => entries.forEach(e => place(e.target)));
  let queued = false;
  const scan = () => {
    queued = false;
    document.querySelectorAll('.seg, .tabs').forEach(b => { if (!boxes.has(b)) { boxes.add(b); ro.observe(b); } place(b); });
  };
  const later = () => { if (!queued) { queued = true; requestAnimationFrame(scan); } };
  new MutationObserver(later).observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ['aria-pressed', 'aria-selected'] });
  addEventListener('load', later); addEventListener('resize', later);
  if (document.fonts) document.fonts.ready.then(later);
  later();

  // 2) Değişen kontrolün köşesinde kısa "tamam" tiki (yalnız kullanıcı eylemi; anahtar, kaydırıcı, açılır liste). Seçimi kendiliğinden belli olan kartlarda, hapta ve bayraklarda yok
  const tick = el => {
    if (!el) return;
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const d = document.createElement('div');
    d.className = 'lg-tick'; d.textContent = '✓';
    d.style.left = Math.min(innerWidth - 28, r.right - 11) + 'px'; d.style.top = Math.max(2, r.top - 11) + 'px';
    document.body.append(d);
    setTimeout(() => d.remove(), 1400);
  };
  document.addEventListener('change', e => {
    if (!e.isTrusted) return;
    const i = e.target;
    if (i.matches && i.matches('input[type=checkbox]')) tick(i.parentElement.querySelector('.switch') || i);
    else if (i.matches && i.matches('input[type=range]')) tick(i);
  }, true);
  document.addEventListener('click', e => {
    if (!e.isTrusted || !e.target.closest) return;
    const li = e.target.closest('.dd-list li');
    if (li) { tick(document.querySelector('.dd-btn[aria-expanded="true"]')); return; }
  }, true);
  // 3) Cam ipucu: yerel title balonu yerine (title değişince hemen data-tip'e alınır, yerel balonla çakışmaz; dokunmatikte yoktur)
  let tip = null, tipFor = null, tipTimer = 0;
  const tipHide = () => { clearTimeout(tipTimer); tipFor = null; if (tip) tip.classList.remove('on'); };
  const stripTitle = el => {
    if (!el || el.nodeType !== 1 || el.tagName === 'IFRAME' || !el.hasAttribute('title')) return;
    if (el.title) { el.dataset.tip = el.title; if (el.title !== el.getAttribute('aria-label')) el.setAttribute('aria-description', el.title); }   // ekran okuyucu açıklamayı yine duyar
    else { delete el.dataset.tip; el.removeAttribute('aria-description'); }
    el.removeAttribute('title');
    if (el === tipFor && tip && tip.classList.contains('on')) {
      if (el.dataset.tip) tip.textContent = el.dataset.tip; else tipHide();
    }
  };
  document.querySelectorAll('[title]').forEach(stripTitle);
  new MutationObserver(muts => {
    for (const m of muts) {
      if (m.type === 'attributes') stripTitle(m.target);
      else for (const n of m.addedNodes) if (n.nodeType === 1) { stripTitle(n); n.querySelectorAll && n.querySelectorAll('[title]').forEach(stripTitle); }
    }
  }).observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ['title'] });
  const tipOf = node => {
    for (let el = node && node.closest && node.closest('[title], [data-tip]'); el; el = el.parentElement && el.parentElement.closest('[title], [data-tip]')) {
      stripTitle(el);
      if (el.dataset.tip) return el;
    }
    return null;
  };
  const tipShow = el => {
    if (!el.dataset.tip) return;
    if (!tip) { tip = document.createElement('div'); tip.className = 'lg-tip'; tip.setAttribute('role', 'tooltip'); document.body.append(tip); }
    tip.textContent = el.dataset.tip;
    const r = el.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight;
    tip.style.left = Math.max(6, Math.min(innerWidth - w - 6, r.left + r.width / 2 - w / 2)) + 'px';
    tip.style.top = (r.bottom + 8 + h > innerHeight - 4 ? Math.max(4, r.top - h - 8) : r.bottom + 8) + 'px';
    tip.classList.add('on');
  };
  const tipArm = (el, wait) => { if (el === tipFor) return; tipHide(); tipFor = el; if (el) tipTimer = setTimeout(() => tipShow(el), wait); };
  document.addEventListener('pointerover', e => { if (e.pointerType !== 'touch') tipArm(tipOf(e.target), 420); }, true);
  document.addEventListener('focusin', e => { const el = e.target.matches && e.target.matches(':focus-visible') ? tipOf(e.target) : null; if (el) tipArm(el, 0); }, true);
  document.addEventListener('pointerout', e => { if (tipFor && (!e.relatedTarget || !tipFor.contains(e.relatedTarget))) tipHide(); }, true);
  document.documentElement.addEventListener('pointerleave', tipHide);
  for (const ev of ['pointerdown', 'keydown', 'focusout', 'wheel']) document.addEventListener(ev, tipHide, true);
  addEventListener('scroll', tipHide, true); addEventListener('blur', tipHide);
})();
