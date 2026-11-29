/* Okyanus canlıları (sahil ve Maldivler): GL denizin üstünde saydam bir 2D katman. Üstten bakılan gerçekçi canlılar:
   köpek balığı, balina köpekbalığı, vatoz (manta), balık sürüleri (sürü hareketi), denizanası, dhoni teknesi, deniz uçağı gölgesi, bulut gölgeleri.
   Sayfa şunları verir: OceanLife.init({ theme, depth(x,y) (kıyıdan px, <0 kara), size() → [W,H], taskbar }), setLively(n), reset(),
   frame(dt, nightK, drawOnly). Duraklamada yalnız frame(0, k, true) çağrılır. */
(() => {
  'use strict';
  const TAU = Math.PI * 2, rand = (a, b) => a + Math.random() * (b - a), pick = l => l[Math.floor(Math.random() * l.length)];
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t;
  const dAng = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
  const cv = document.createElement('canvas');
  cv.style.cssText = 'position:fixed;left:0;top:0;width:100%;height:100%;pointer-events:none;z-index:2';
  const ctx = cv.getContext('2d');
  let cfg = null, W = 1920, H = 1080, S = 1, lively = 2, night = 0, T = 0;
  let sharks = [], whales = [], octopi = [], mantas = [], schools = [], jellies = [], boats = [], clouds = [], plane = null, planeWait = 40;
  const depth = (x, y) => cfg.depth(x, y);
  const maxY = () => H - (cfg.taskbar || 48);

  // Katman, gün filtresiyle (akşam / gündüz tonu) aynı renk dönüşümünü alır: tuvalin CSS filtresi kopyalanır
  function mirrorFilter() {
    const art = document.getElementById('art');
    if (!art) return;
    const sync = () => { cv.style.filter = art.style.filter; cv.style.transition = art.style.transition; };
    new MutationObserver(sync).observe(art, { attributes: true, attributeFilter: ['style'] });
    sync();
  }
  // Gece: renkleri koyulaştırır ve maviye çeker
  const col = (r, g, b, a = 1) => {
    const k = 1 - 0.58 * night;
    return `rgba(${Math.round(r * k * (1 - 0.1 * night))},${Math.round(g * k)},${Math.round(b * k * (1 + 0.08 * night))},${a})`;
  };

  /* ---------------- ortak: yön verme ---------------- */
  // Derinlik kuşağında kalır; kıyıdan ve ekran kenarından uzaklaşır; tehditten kaçar
  function steer(o, dt, lo, hi, turn, threat) {
    const look = o.look || 80, ax = o.x + Math.cos(o.h) * look, ay = o.y + Math.sin(o.h) * look;
    const edge = 40, held = o.steerT > 0;
    const out = ax < edge || ay < edge || ax > W - edge || ay > maxY() - edge, d = depth(ax, ay);
    const near = d < lo * (held ? 1.12 : 1), far = d > hi * (held ? 0.9 : 1);
    if (out || near || far) { o.steerT = 1; o.away = !out && far ? -1 : 1; o.edge = out; }
    else if (held) o.steerT -= dt;
    let want;
    if (o.steerT > 0) {
      let gx = (depth(o.x + 12, o.y) - depth(o.x - 12, o.y)) * o.away, gy = (depth(o.x, o.y + 12) - depth(o.x, o.y - 12)) * o.away;
      if (o.edge) { gx += (W / 2 - o.x) * 0.02; gy += (maxY() / 2 - o.y) * 0.02; }
      want = clamp(dAng(Math.atan2(gy, gx), o.h) * 2, -turn, turn);
    } else if (threat) want = clamp(dAng(Math.atan2(o.y - threat.y, o.x - threat.x), o.h) * 2.4, -turn * 2, turn * 2);
    else if (o.goal) want = clamp(dAng(Math.atan2(o.goal.y - o.y, o.goal.x - o.x), o.h) * 1.6, -turn, turn);
    else { o.wander = (o.wander || Math.random() * 100) + dt * 0.25; want = (Math.sin(o.wander * 1.7) * 0.6 + Math.sin(o.wander * 0.63 + 2) * 0.4) * turn; }
    o.w = (o.w || 0) + (want - (o.w || 0)) * Math.min(1, dt * 2.2);
    o.h += o.w * dt;
  }
  function spot(ok, tries = 300) {
    for (let t = 0; t < tries; t++) { const x = 30 + Math.random() * (W - 60), y = 30 + Math.random() * (maxY() - 60); if (ok(x, y)) return { x, y }; }
    return null;
  }

  /* ---------------- omurga tabanlı gövde ---------------- */
  function makeSpine(n, seg, x, y, h) { const s = []; for (let i = 0; i < n; i++) s.push({ x: x - Math.cos(h) * seg * i, y: y - Math.sin(h) * seg * i }); return s; }
  function dragSpine(sp, seg) {
    for (let i = 1; i < sp.length; i++) {
      const a = sp[i - 1], b = sp[i]; let dx = b.x - a.x, dy = b.y - a.y; const d = Math.hypot(dx, dy) || 1;
      b.x = a.x + dx / d * seg; b.y = a.y + dy / d * seg;
    }
  }
  // Dalga: gövde boyunca ilerleyen yanal salınım (baş az, kuyruk çok)
  function waved(sp, ph, amp, k = 0.55) {
    const n = sp.length, out = [];
    for (let i = 0; i < n; i++) {
      const a = sp[Math.max(0, i - 1)], b = sp[Math.min(n - 1, i + 1)]; let dx = a.x - b.x, dy = a.y - b.y; const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d;
      const o = Math.sin(ph - i * k) * amp * Math.pow(i / (n - 1), 1.4);
      out.push({ x: sp[i].x - dy * o, y: sp[i].y + dx * o, dx, dy, nx: -dy, ny: dx });
    }
    return out;
  }
  function contour(P, widths, sc, nose) {
    const L = [], R = [];
    P.forEach((p, i) => { const w = widths[i] * sc; L.push({ x: p.x + p.nx * w, y: p.y + p.ny * w }); R.push({ x: p.x - p.nx * w, y: p.y - p.ny * w }); });
    const f = P[0], tip = { x: f.x + f.dx * nose * sc, y: f.y + f.dy * nose * sc };
    return [tip, ...L, ...R.reverse()];
  }
  function smoothPath(pts) {
    ctx.beginPath(); ctx.moveTo((pts[0].x + pts[1].x) / 2, (pts[0].y + pts[1].y) / 2);
    for (let i = 1; i <= pts.length; i++) { const p = pts[i % pts.length], q = pts[(i + 1) % pts.length]; ctx.quadraticCurveTo(p.x, p.y, (p.x + q.x) / 2, (p.y + q.y) / 2); }
    ctx.closePath();
  }
  function fin(base, ang, len, wid, sweep, col, flap = 0) {   // basit yüzgeç: köke bağlı kıvrık üçgen
    const a = ang + flap, tx = base.x + Math.cos(a + sweep) * len, ty = base.y + Math.sin(a + sweep) * len;
    ctx.beginPath(); ctx.moveTo(base.x, base.y);
    ctx.quadraticCurveTo(base.x + Math.cos(a) * len * 0.55 + Math.cos(a + 1.57) * wid, base.y + Math.sin(a) * len * 0.55 + Math.sin(a + 1.57) * wid, tx, ty);
    ctx.quadraticCurveTo(base.x + Math.cos(a + sweep) * len * 0.4 - Math.cos(a + 1.57) * wid * 0.3, base.y + Math.sin(a + sweep) * len * 0.4 - Math.sin(a + 1.57) * wid * 0.3, base.x, base.y);
    ctx.fillStyle = col; ctx.fill();
  }
  // Suyun altındaki görünüm: gövdenin altına yumuşak gölge, üstüne hafif mavi çekim
  function shadow(P, widths, sc, nose, off, a) {
    smoothPath(contour(P.map(p => ({ ...p, x: p.x + off, y: p.y + off * 1.3 })), widths, sc, nose));
    ctx.fillStyle = `rgba(4,28,44,${a})`; ctx.fill();
  }

  /* ---------------- köpek balığı ---------------- */
  // Gri resif / kum köpek balığı (üstten): sivri burun, geniş göğüs yüzgeçleri (arka kenarı çentikli), iki sırt yüzgeci, yarım ay kuyruk (üst lob uzun)
  const SHARK_W = [0.8, 3.2, 6, 8.6, 10.4, 11, 10.4, 9.2, 7.8, 6.4, 5.2, 4.2, 3.4, 2.8, 2.3, 1.9, 1.5, 1.2];
  function spawnShark() {
    const at = spot((x, y) => depth(x, y) > 190); if (!at) return null;
    const h = rand(0, TAU), sc = rand(1.1, 1.35);
    return { ...at, h, sc, v: 28 * sc, ph: 0, look: 120, spine: makeSpine(18, 9.4 * sc, at.x, at.y, h), hunt: 0, wait: rand(25, 55), a: 0, yaw: 0 };
  }
  function stepShark(o, dt) {
    o.a = Math.min(1, o.a + dt * 0.5);
    if (o.hunt > 0) { o.hunt -= dt; const t = nearestSchool(o, 420); o.goal = t ? { x: t.x, y: t.y } : null; if (!t) o.hunt = 0; }
    else { o.goal = null; if ((o.wait -= dt) <= 0) { o.hunt = rand(7, 12); o.wait = rand(40, 80); } }
    steer(o, dt, 150, Infinity, o.hunt > 0 ? 0.5 : 0.26);
    const v = o.v * (o.hunt > 0 ? 1.7 : 1) * (1 - 0.3 * Math.min(1, Math.abs(o.w) * 2));
    o.x += Math.cos(o.h) * v * dt; o.y += Math.sin(o.h) * v * dt;
    o.ph += dt * (2.0 + v * 0.04);
    const s = o.spine; s[0].x = o.x; s[0].y = o.y; dragSpine(s, 9.4 * o.sc);
  }
  function drawShark(o) {
    const sc = o.sc, N = o.spine.length;
    const P = waved(o.spine, o.ph, 5.6 * sc, 0.42);
    // baş hafifçe kuyruğun tersine sallanır: gövde tek parça sert değil, yılan gibi değil, gerçek bir yüzme
    ctx.globalAlpha = o.a * 0.94;
    shadow(P, SHARK_W, sc, 8, 8, 0.17);
    const last = P[N - 1], ta = Math.atan2(last.y - P[N - 3].y, last.x - P[N - 3].x), sway = Math.sin(o.ph - N * 0.42) * 0.32;
    // kuyruk: yarım ay; üst lob uzun ve geriye süpürülmüş, alt lob kısa
    const tb = last, up = ta + sway - 0.62, lo = ta + sway + 0.55;
    ctx.beginPath(); ctx.moveTo(tb.x, tb.y);
    ctx.quadraticCurveTo(tb.x + Math.cos(up + 0.28) * 18 * sc, tb.y + Math.sin(up + 0.28) * 18 * sc, tb.x + Math.cos(up) * 36 * sc, tb.y + Math.sin(up) * 36 * sc);
    ctx.quadraticCurveTo(tb.x + Math.cos(ta + sway - 0.2) * 13 * sc, tb.y + Math.sin(ta + sway - 0.2) * 13 * sc, tb.x + Math.cos(ta + sway) * 9 * sc, tb.y + Math.sin(ta + sway) * 9 * sc);
    ctx.quadraticCurveTo(tb.x + Math.cos(lo - 0.1) * 12 * sc, tb.y + Math.sin(lo - 0.1) * 12 * sc, tb.x + Math.cos(lo) * 20 * sc, tb.y + Math.sin(lo) * 20 * sc);
    ctx.quadraticCurveTo(tb.x + Math.cos(lo - 0.3) * 6 * sc, tb.y + Math.sin(lo - 0.3) * 6 * sc, tb.x, tb.y);
    ctx.fillStyle = col(70, 88, 104); ctx.fill();
    // göğüs yüzgeçleri: geniş, hafif sarkık, arka kenarı çentikli
    const pf = P[4], flap = Math.sin(o.ph * 0.5) * 0.07;
    for (const sd of [-1, 1]) {
      const base = pf, a0 = Math.atan2(pf.dy, pf.dx) + Math.PI + sd * 0.95 + flap * sd;
      const tip = { x: base.x + Math.cos(a0 + sd * 0.1) * 40 * sc, y: base.y + Math.sin(a0 + sd * 0.1) * 40 * sc };
      const inner = { x: base.x + Math.cos(a0 + sd * 0.95) * 22 * sc, y: base.y + Math.sin(a0 + sd * 0.95) * 22 * sc };
      const lead = { x: base.x + Math.cos(a0 - sd * 0.38) * 21 * sc, y: base.y + Math.sin(a0 - sd * 0.38) * 21 * sc };
      ctx.beginPath(); ctx.moveTo(base.x - pf.dx * 2 * sc, base.y - pf.dy * 2 * sc); ctx.quadraticCurveTo(lead.x, lead.y, tip.x, tip.y);
      ctx.quadraticCurveTo((tip.x + inner.x) / 2 - Math.cos(a0) * 5 * sc, (tip.y + inner.y) / 2 - Math.sin(a0) * 5 * sc, inner.x, inner.y);
      ctx.quadraticCurveTo(base.x + pf.dx * 5 * sc, base.y + pf.dy * 5 * sc, base.x, base.y);
      ctx.fillStyle = col(86, 104, 120); ctx.fill();
      ctx.strokeStyle = col(40, 54, 68, 0.35); ctx.lineWidth = 0.7; ctx.stroke();
    }
    for (const sd of [-1, 1]) fin(P[10], Math.atan2(P[10].dy, P[10].dx) + Math.PI + sd * 1.1, 13 * sc, 3.6 * sc * sd, -sd * 0.45, col(88, 106, 122));   // karın yüzgeçleri
    // gövde: açık yan, koyu sırt (karşı gölgelenme); sırt çizgisi ve ışık bantları
    const g = ctx.createLinearGradient(P[0].x, P[0].y, last.x, last.y);
    g.addColorStop(0, col(116, 134, 150)); g.addColorStop(1, col(92, 110, 126));
    const body = () => smoothPath(contour(P, SHARK_W, sc, 8));
    body(); ctx.fillStyle = g; ctx.fill();
    smoothPath(contour(P, SHARK_W.map(w => w * 0.66), sc, 6)); ctx.fillStyle = col(66, 82, 98); ctx.fill();
    smoothPath(contour(P, SHARK_W.map(w => w * 0.34), sc, 4)); ctx.fillStyle = col(50, 64, 78); ctx.fill();
    ctx.save(); body(); ctx.clip();                                                                // suyun kırdığı ışık bantları gövdenin üstünde kayar
    ctx.strokeStyle = 'rgba(190,225,240,0.10)'; ctx.lineWidth = 3 * sc;
    for (let k = 0; k < 4; k++) { ctx.beginPath(); P.forEach((p, i) => { const off = Math.sin(T * 0.8 + i * 0.5 + k * 1.7) * SHARK_W[i] * sc * 0.5; i ? ctx.lineTo(p.x + p.nx * off, p.y + p.ny * off) : ctx.moveTo(p.x + p.nx * off, p.y + p.ny * off); }); ctx.stroke(); }
    ctx.strokeStyle = col(200, 214, 224, 0.4); ctx.lineWidth = 0.8;                                // yan çizgi
    for (const sd of [-1, 1]) { ctx.beginPath(); P.forEach((p, i) => { if (i < 3 || i > 14) return; const q = { x: p.x + p.nx * SHARK_W[i] * sc * 0.62 * sd, y: p.y + p.ny * SHARK_W[i] * sc * 0.62 * sd }; i === 3 ? ctx.moveTo(q.x, q.y) : ctx.lineTo(q.x, q.y); }); ctx.stroke(); }
    ctx.restore();
    // sırt yüzgeçleri: üstten bakınca gövde ekseninde ince koyu üçgenler; ucu hafif yana yatar
    const dorsal = (p, len, wid) => { ctx.fillStyle = col(44, 58, 72); ctx.beginPath(); ctx.moveTo(p.x + p.dx * len * 0.5, p.y + p.dy * len * 0.5); ctx.lineTo(p.x - p.dx * len * 0.5 + p.nx * wid, p.y - p.dy * len * 0.5 + p.ny * wid); ctx.lineTo(p.x - p.dx * len * 0.5 - p.nx * wid * 0.4, p.y - p.dy * len * 0.5 - p.ny * wid * 0.4); ctx.closePath(); ctx.fill(); };
    dorsal(P[6], 20 * sc, 2.6 * sc); dorsal(P[12], 8 * sc, 1.6 * sc);
    // solungaç yarıkları, ağız çizgisi, burun delikleri, gözler
    ctx.strokeStyle = col(36, 48, 60, 0.75); ctx.lineWidth = 0.8 * sc; ctx.lineCap = 'round';
    for (let i = 3; i < 6; i++) for (const sd of [-1, 1]) { const p = P[i]; ctx.beginPath(); ctx.moveTo(p.x + p.nx * 5 * sc * sd + p.dx * 1.2 * sc, p.y + p.ny * 5 * sc * sd + p.dy * 1.2 * sc); ctx.lineTo(p.x + p.nx * 7.2 * sc * sd - p.dx * 1.6 * sc, p.y + p.ny * 7.2 * sc * sd - p.dy * 1.6 * sc); ctx.stroke(); }
    ctx.fillStyle = '#0a1016'; for (const sd of [-1, 1]) { const p = P[2]; ctx.beginPath(); ctx.arc(p.x + p.nx * 4.4 * sc * sd, p.y + p.ny * 4.4 * sc * sd, 1 * sc, 0, TAU); ctx.fill(); }
    ctx.globalAlpha = 1;
  }

  /* ---------------- balina köpekbalığı ---------------- */
  const WHALE_W = [6.5, 10.5, 13, 14.5, 15, 14.5, 13.4, 12, 10.6, 9.2, 8, 6.8, 5.8, 4.8, 4, 3.3, 2.7, 2.2, 1.8, 1.4];
  function spawnWhale() {
    const at = spot((x, y) => depth(x, y) > 200); if (!at) return null;
    const h = rand(0, TAU), sc = rand(1.0, 1.15);
    const spots = []; for (let i = 1; i < 18; i++) for (let k = 0; k < 4; k++) spots.push({ i, off: rand(-0.85, 0.85), r: rand(0.5, 1.15), a: rand(0.55, 0.95) });
    return { ...at, h, sc, v: 12 * sc, ph: 0, look: 130, spine: makeSpine(20, 12 * sc, at.x, at.y, h), spots, a: 0 };
  }
  function stepWhale(o, dt) {
    o.a = Math.min(1, o.a + dt * 0.4);
    steer(o, dt, 170, Infinity, 0.14);
    o.x += Math.cos(o.h) * o.v * dt; o.y += Math.sin(o.h) * o.v * dt; o.ph += dt * 1.15;
    o.spine[0].x = o.x; o.spine[0].y = o.y; dragSpine(o.spine, 12 * o.sc);
  }
  function drawWhale(o) {
    const P = waved(o.spine, o.ph, 7 * o.sc, 0.42), sc = o.sc, N = P.length, last = P[N - 1];
    ctx.globalAlpha = o.a * 0.9;
    shadow(P, WHALE_W, sc, 6, 9, 0.15);
    const ta = Math.atan2(last.y - P[N - 3].y, last.x - P[N - 3].x), sway = Math.sin(o.ph - N * 0.42) * 0.3;
    ctx.beginPath(); ctx.moveTo(last.x, last.y);
    ctx.quadraticCurveTo(last.x + Math.cos(ta + sway - 0.55) * 20 * sc, last.y + Math.sin(ta + sway - 0.55) * 20 * sc, last.x + Math.cos(ta + sway - 0.4) * 44 * sc, last.y + Math.sin(ta + sway - 0.4) * 44 * sc);
    ctx.quadraticCurveTo(last.x + Math.cos(ta + sway) * 16 * sc, last.y + Math.sin(ta + sway) * 16 * sc, last.x + Math.cos(ta + sway + 0.45) * 26 * sc, last.y + Math.sin(ta + sway + 0.45) * 26 * sc);
    ctx.quadraticCurveTo(last.x + Math.cos(ta + sway + 0.35) * 8 * sc, last.y + Math.sin(ta + sway + 0.35) * 8 * sc, last.x, last.y);
    ctx.fillStyle = col(52, 74, 92); ctx.fill();
    const pf = P[5], flap = Math.sin(o.ph * 0.6) * 0.07;
    for (const sd of [-1, 1]) fin(pf, Math.atan2(pf.dy, pf.dx) + Math.PI + sd * 1.15, 40 * sc, 8 * sc * sd, -sd * 0.5, col(58, 80, 98), flap * sd);
    const g = ctx.createLinearGradient(P[0].x, P[0].y, last.x, last.y);
    g.addColorStop(0, col(70, 96, 116)); g.addColorStop(1, col(50, 72, 90));
    smoothPath(contour(P, WHALE_W, sc, 6)); ctx.fillStyle = g; ctx.fill();
    // sırt: çizgiler (boyuna sırtlar) ve beyaz benek ızgarası
    ctx.save(); smoothPath(contour(P, WHALE_W, sc, 6)); ctx.clip();
    ctx.strokeStyle = col(30, 46, 60, 0.35); ctx.lineWidth = 1.1 * sc;
    for (const o2 of [-0.55, -0.2, 0.2, 0.55]) { ctx.beginPath(); P.forEach((p, i) => { const q = { x: p.x + p.nx * WHALE_W[i] * sc * o2, y: p.y + p.ny * WHALE_W[i] * sc * o2 }; i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y); }); ctx.stroke(); }
    for (const sp of o.spots) { const p = P[sp.i]; ctx.fillStyle = col(226, 236, 240, sp.a); ctx.beginPath(); ctx.arc(p.x + p.nx * WHALE_W[sp.i] * sc * sp.off, p.y + p.ny * WHALE_W[sp.i] * sc * sp.off, sp.r * sc * 1.15, 0, TAU); ctx.fill(); }
    ctx.restore();
    ctx.fillStyle = col(36, 54, 68); ctx.beginPath(); ctx.ellipse(P[7].x, P[7].y, 7 * sc, 1.6 * sc, Math.atan2(P[7].dy, P[7].dx), 0, TAU); ctx.fill();   // sırt yüzgeci
    ctx.fillStyle = '#0c1218'; for (const sd of [-1, 1]) { const p = P[0]; ctx.beginPath(); ctx.arc(p.x + p.nx * 10.5 * sc * sd + p.dx * 2 * sc, p.y + p.ny * 10.5 * sc * sd + p.dy * 2 * sc, 1.1 * sc, 0, TAU); ctx.fill(); }
    ctx.globalAlpha = 1;
  }

  /* ---------------- ahtapot (derinlerde, loş; rengi seçilmez) ---------------- */
  function spawnOctopus() {
    const at = spot((x, y) => depth(x, y) > 230); if (!at) return null;
    const arms = []; for (let i = 0; i < 8; i++) arms.push({ ph: rand(0, TAU), len: rand(0.9, 1.1), curl: rand(-1, 1) });
    return { ...at, h: rand(0, TAU), sc: rand(1.15, 1.35), v: 0, jet: rand(2, 5), ph: 0, look: 120, arms, a: 0, trail: 0 };
  }
  function stepOctopus(o, dt) {
    o.a = Math.min(1, o.a + dt * 0.3);
    o.ph += dt * 1.1;
    o.jet -= dt;
    if (o.jet <= 0) { o.jet = rand(5, 10); o.v = 17 * o.sc; }          // seyrek, yumuşak hamle; arası süzülür
    o.v *= Math.exp(-dt * 0.55);
    steer(o, dt, 210, Infinity, 0.12);
    o.x += Math.cos(o.h) * (o.v + 2.2) * dt; o.y += Math.sin(o.h) * (o.v + 2.2) * dt;
  }
  function drawOctopus(o) {
    const sc = o.sc, c = Math.cos(o.h), s = Math.sin(o.h), speed = o.v / (17 * sc);
    const alpha = o.a * 0.58;                                         // derinde: belirsiz, koyu
    ctx.globalAlpha = alpha;
    const base = [58, 52, 70];
    // kollar: kökten uca incelen, hareketin tersine akar, dalgalanır ve uçlar kıvrılır
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const armCols = [col(...base), col(base[0] + 8, base[1] + 6, base[2] + 10)];
    o.arms.forEach((a, i) => {
      const ang = o.h + Math.PI + (i - 3.5) * 0.36 + Math.sin(o.ph * 0.7 + a.ph) * 0.1, N = 22, L = 88 * sc * a.len * (1 - 0.18 * speed);
      let x = o.x - c * 12 * sc + (i - 3.5) * s * -1.6 * sc, y = o.y - s * 12 * sc + (i - 3.5) * c * 1.6 * sc, dir = ang;
      for (let k = 0; k < N; k++) {
        const t = k / N, seg = L / N, wave = Math.sin(o.ph * 1.8 - t * 5.5 + a.ph) * (0.16 + t * 0.34) + a.curl * t * t * 1.15 * (0.6 + 0.4 * Math.sin(o.ph * 0.5 + a.ph));
        dir = ang + wave - (speed * (t * 0.25)) * 0;
        const nx = x + Math.cos(dir) * seg, ny = y + Math.sin(dir) * seg;
        ctx.strokeStyle = armCols[(k >> 2) & 1 ? 1 : 0]; ctx.lineWidth = Math.max(0.9, (7.2 * (1 - t) + 1) * sc);
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(nx, ny); ctx.stroke();
        if (k % 3 === 1 && k < N - 3) { ctx.fillStyle = 'rgba(205,190,215,0.22)'; ctx.beginPath(); ctx.arc(x, y, Math.max(0.6, (1.6 - t) * sc * 0.9), 0, TAU); ctx.fill(); }   // vantuzlar
        x = nx; y = ny;
      }
    });
    // mantle (baş): önde ovalin içinde, sırtında hafif lekeler; gözler yanlarda
    ctx.fillStyle = col(...base); ctx.beginPath(); ctx.ellipse(o.x - c * 3 * sc, o.y - s * 3 * sc, 24 * sc, 15 * sc, o.h, 0, TAU); ctx.fill();
    ctx.fillStyle = col(70, 62, 84); ctx.beginPath(); ctx.ellipse(o.x + c * 4 * sc, o.y + s * 4 * sc, 14 * sc, 11 * sc, o.h, 0, TAU); ctx.fill();
    ctx.fillStyle = col(48, 42, 60, 0.7);
    for (let i = 0; i < 9; i++) { const u = (i * 37 % 13) / 13 - 0.5, v = (i * 53 % 11) / 11 - 0.5; ctx.beginPath(); ctx.arc(o.x - c * (8 + u * 26) * sc - s * v * 16 * sc, o.y - s * (8 + u * 26) * sc + c * v * 16 * sc, (1.4 + (i % 3)) * sc, 0, TAU); ctx.fill(); }
    for (const sd of [-1, 1]) {
      const ex = o.x + c * 8 * sc - s * 8 * sd * sc, ey = o.y + s * 8 * sc + c * 8 * sd * sc;
      ctx.fillStyle = col(82, 74, 96); ctx.beginPath(); ctx.arc(ex, ey, 3.8 * sc, 0, TAU); ctx.fill();
      ctx.fillStyle = col(176, 156, 120, 0.9); ctx.beginPath(); ctx.arc(ex + c * 0.6, ey + s * 0.6, 1.9 * sc, 0, TAU); ctx.fill();
      ctx.fillStyle = '#050608'; ctx.beginPath(); ctx.ellipse(ex + c * 0.6, ey + s * 0.6, 0.6 * sc, 1.5 * sc, o.h + Math.PI / 2, 0, TAU); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  /* ---------------- vatoz (manta) ---------------- */
  function spawnManta() {
    const at = spot((x, y) => depth(x, y) > 130); if (!at) return null;
    return { ...at, h: rand(0, TAU), sc: rand(0.9, 1.25), v: 24, ph: rand(0, 6), look: 100, a: 0, glide: 0, trail: [] };
  }
  function stepManta(o, dt) {
    o.a = Math.min(1, o.a + dt * 0.5);
    steer(o, dt, 110, Infinity, 0.32);
    o.x += Math.cos(o.h) * o.v * dt; o.y += Math.sin(o.h) * o.v * dt;
    o.glide += dt; const flapping = (o.glide % 9) < 6;                 // 6 sn kanat çırpar, 3 sn süzülür
    o.ph += dt * (flapping ? 3.1 : 0.4);
    o.trail.push({ x: o.x, y: o.y }); if (o.trail.length > 16) o.trail.shift();
  }
  function drawManta(o) {
    const sc = o.sc, c = Math.cos(o.h), s = Math.sin(o.h), flap = Math.sin(o.ph), span = 44 * sc * (0.84 + 0.16 * Math.cos(flap * 1.1)), up = flap * 8 * sc;
    const pt = (u, v) => ({ x: o.x + c * u - s * v, y: o.y + s * u + c * v });   // u: ileri, v: yana
    ctx.globalAlpha = o.a * 0.92;
    // kanat: ön kenar başlangıçtan uca neredeyse düz, uç geriye süpürülür, arka kenar içbükey
    const wing = (sd, off, fill) => {
      const nose = pt(15 * sc, sd * 4 * sc), lead = pt(5 * sc - up * 0.4, sd * span * 0.52), tip = pt(-6 * sc - up, sd * span), back = pt(-17 * sc - up * 0.5, sd * span * 0.46), root = pt(-20 * sc, sd * 3 * sc);
      ctx.beginPath(); ctx.moveTo(nose.x + off, nose.y + off * 1.3);
      ctx.quadraticCurveTo(lead.x + off, lead.y + off * 1.3, tip.x + off, tip.y + off * 1.3);
      ctx.quadraticCurveTo(back.x + off, back.y + off * 1.3, root.x + off, root.y + off * 1.3);
      ctx.lineTo(nose.x + off, nose.y + off * 1.3); ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
    };
    for (const sd of [-1, 1]) wing(sd, 9, 'rgba(4,28,44,0.14)');
    const t0 = pt(-19 * sc, 0), t1 = pt(-48 * sc, Math.sin(o.ph * 0.5) * 5), t2 = pt(-72 * sc, Math.sin(o.ph * 0.5 - 1) * 9);    // ince kuyruk
    ctx.strokeStyle = col(28, 36, 46); ctx.lineWidth = 1.8 * sc; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(t0.x, t0.y); ctx.quadraticCurveTo(t1.x, t1.y, t2.x, t2.y); ctx.stroke();
    const g = ctx.createLinearGradient(pt(15 * sc, 0).x, pt(15 * sc, 0).y, pt(-20 * sc, 0).x, pt(-20 * sc, 0).y);
    g.addColorStop(0, col(44, 54, 68)); g.addColorStop(1, col(26, 34, 44));
    for (const sd of [-1, 1]) wing(sd, 0, g);
    ctx.strokeStyle = col(120, 132, 146, 0.35); ctx.lineWidth = 0.8;                       // kanat kenarı vurgusu
    for (const sd of [-1, 1]) { const nose = pt(15 * sc, sd * 4 * sc), lead = pt(5 * sc - up * 0.4, sd * span * 0.52), tip = pt(-6 * sc - up, sd * span); ctx.beginPath(); ctx.moveTo(nose.x, nose.y); ctx.quadraticCurveTo(lead.x, lead.y, tip.x, tip.y); ctx.stroke(); }
    for (const sd of [-1, 1]) {                                                           // açık omuz lekeleri
      const a = pt(9 * sc, sd * 7 * sc), b = pt(0, sd * 22 * sc), d = pt(-12 * sc, sd * 12 * sc), e = pt(-2 * sc, sd * 6 * sc);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.quadraticCurveTo(b.x, b.y, d.x, d.y); ctx.quadraticCurveTo(e.x, e.y, a.x, a.y); ctx.fillStyle = col(226, 232, 238, 0.85); ctx.fill();
    }
    ctx.fillStyle = col(28, 36, 46);                                                      // sefalik yüzgeçler ve gözler
    for (const sd of [-1, 1]) { const a = pt(13 * sc, sd * 3.5 * sc), b = pt(25 * sc, sd * (5 + Math.sin(o.ph * 0.8)) * sc), d = pt(15 * sc, sd * 1 * sc); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(d.x, d.y); ctx.fill(); const e = pt(10 * sc, sd * 8 * sc); ctx.fillStyle = '#0b1016'; ctx.beginPath(); ctx.arc(e.x, e.y, 1.1 * sc, 0, TAU); ctx.fill(); ctx.fillStyle = col(28, 36, 46); }
    ctx.globalAlpha = 1;
  }

  /* ---------------- balık sürüleri ---------------- */
  const SPECIES = {
    sardine: { n: [24, 44], len: [10, 14], v: 34, lo: 70, body: [196, 214, 226], back: [92, 128, 160], tail: [150, 180, 205], flash: true },
    tuna:    { n: [7, 12], len: [26, 34], v: 52, lo: 160, body: [150, 170, 190], back: [34, 66, 112], tail: [48, 84, 130], flash: false },
    tang:    { n: [10, 16], len: [15, 19], v: 20, lo: 55, hi: 260, body: [34, 110, 232], back: [18, 76, 190], tail: [255, 214, 40], flash: false },
    yellow:  { n: [12, 18], len: [14, 18], v: 18, lo: 50, hi: 240, body: [255, 214, 30], back: [236, 178, 14], tail: [255, 224, 70], flash: false },
    anthias: { n: [30, 50], len: [9, 12], v: 22, lo: 50, hi: 220, body: [255, 126, 92], back: [236, 70, 120], tail: [255, 150, 110], flash: false },
    snapper: { n: [10, 16], len: [19, 24], v: 28, lo: 90, body: [240, 196, 54], back: [214, 150, 40], tail: [230, 176, 50], flash: false },
    silver:  { n: [14, 22], len: [15, 20], v: 30, lo: 100, body: [220, 230, 236], back: [120, 150, 170], tail: [180, 200, 214], flash: true }
  };
  function spawnSchool(kind) {
    const sp = SPECIES[kind], at = spot((x, y) => { const d = depth(x, y); return d > sp.lo && d < (sp.hi || Infinity) && schools.every(o => Math.hypot(o.x - x, o.y - y) > 120); });
    if (!at) return null;
    const n = Math.round(rand(sp.n[0], sp.n[1])), h = rand(0, TAU), fish = [];
    for (let i = 0; i < n; i++) fish.push({ ox: rand(-1, 1), oy: rand(-1, 1), x: at.x, y: at.y, h, ph: rand(0, 6), len: rand(sp.len[0], sp.len[1]), dep: rand(0.6, 1), s: rand(0.85, 1.15), tone: rand(0.8, 1.15), lag: rand(0.8, 1.6) });
    return { ...at, kind, sp, h, v: sp.v * rand(0.85, 1.15), fish, look: 90, rx: sp.len[1] * 3.4 + n * 0.8, ry: sp.len[1] * 1.7 + n * 0.45, ball: 0, wander: rand(0, 100), flashT: 0, a: 0 };
  }
  function nearestSchool(o, r) { let best = null, bd = r; for (const s of schools) { const d = Math.hypot(s.x - o.x, s.y - o.y); if (d < bd) { bd = d; best = s; } } return best; }
  function stepSchool(o, dt) {
    o.a = Math.min(1, o.a + dt * 0.6);
    let threat = null;
    for (const p of predators()) if (Math.hypot(p.x - o.x, p.y - o.y) < (p.big ? 190 : 140)) { threat = p; break; }
    o.ball += ((threat ? 1 : 0) - o.ball) * Math.min(1, dt * 1.6);     // tehditte sürü topaklaşır
    steer(o, dt, o.sp.lo, o.sp.hi || Infinity, 0.5, threat);
    const v = o.v * (1 + o.ball * 1.1);
    o.x += Math.cos(o.h) * v * dt; o.y += Math.sin(o.h) * v * dt;
    o.flashT = Math.max(0, o.flashT - dt);
    if (o.sp.flash && Math.abs(o.w) > 0.28 && o.flashT <= 0 && Math.random() < 0.02) o.flashT = 0.5;   // dönerken gümüş parıltı
    const c = Math.cos(o.h), s = Math.sin(o.h), shrink = 1 - 0.5 * o.ball, breath = 1 + 0.12 * Math.sin(T * 0.7 + o.wander);
    for (const f of o.fish) {
      // her balık kendi ofsetine yaylanır; ofset sürü çerçevesinde yavaşça kayar (yeri değişen balıklar, canlı sürü)
      f.ox += Math.sin(T * 0.5 * f.lag + f.ph) * dt * 0.1; f.oy += Math.cos(T * 0.43 * f.lag + f.ph * 1.7) * dt * 0.1;
      f.ox = clamp(f.ox, -1, 1); f.oy = clamp(f.oy, -1, 1);
      const r = Math.hypot(f.ox, f.oy); const k = r > 1 ? 1 / r : 1;
      const lx = f.ox * k * o.rx * shrink * breath * 0.5, ly = f.oy * k * o.ry * shrink * breath * 0.5;
      const tx = o.x + c * lx - s * ly, ty = o.y + s * lx + c * ly;
      const px = f.x, py = f.y; const kk = 1 - Math.exp(-dt * 2.6 * f.lag);
      f.x += (tx - f.x) * kk; f.y += (ty - f.y) * kk;
      const mvx = f.x - px, mvy = f.y - py;
      if (mvx * mvx + mvy * mvy > 0.04) f.h += dAng(Math.atan2(mvy, mvx), f.h) * Math.min(1, dt * 7); else f.h += dAng(o.h, f.h) * Math.min(1, dt * 3);
      f.ph += dt * (7 + v * 0.1) * f.s;
    }
  }
  function drawSchool(o) {
    const sp = o.sp, flash = o.flashT > 0 ? Math.sin(o.flashT / 0.5 * Math.PI) : 0;
    ctx.globalAlpha = o.a * 0.88;
    for (const f of o.fish) {        // gölge
      ctx.fillStyle = 'rgba(4,28,44,0.14)'; ctx.beginPath(); ctx.ellipse(f.x + 4, f.y + 6, f.len * 0.55, f.len * 0.2, f.h, 0, TAU); ctx.fill();
    }
    for (const f of o.fish) {
      const L = f.len, c = Math.cos(f.h), s = Math.sin(f.h), wag = Math.sin(f.ph) * L * 0.18, nx = -s, ny = c;
      const tx = f.x - c * L * 0.5, ty = f.y - s * L * 0.5;
      const bright = 1 + (sp.flash ? flash * 0.5 : 0);
      ctx.fillStyle = col(sp.tail[0] * f.tone, sp.tail[1] * f.tone, sp.tail[2] * f.tone, 0.92);       // kuyruk
      ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(tx - c * L * 0.34 + nx * (L * 0.2 + wag), ty - s * L * 0.34 + ny * (L * 0.2 + wag)); ctx.lineTo(tx - c * L * 0.34 - nx * (L * 0.2 - wag), ty - s * L * 0.34 - ny * (L * 0.2 - wag)); ctx.closePath(); ctx.fill();
      ctx.fillStyle = col(Math.min(255, sp.body[0] * f.tone * bright), Math.min(255, sp.body[1] * f.tone * bright), Math.min(255, sp.body[2] * f.tone * bright));   // gövde
      ctx.beginPath(); ctx.moveTo(f.x + c * L * 0.5, f.y + s * L * 0.5);
      ctx.quadraticCurveTo(f.x + nx * L * 0.3 + c * L * 0.1, f.y + ny * L * 0.3 + s * L * 0.1, tx + nx * wag * 0.4, ty + ny * wag * 0.4);
      ctx.quadraticCurveTo(f.x - nx * L * 0.3 + c * L * 0.1, f.y - ny * L * 0.3 + s * L * 0.1, f.x + c * L * 0.5, f.y + s * L * 0.5); ctx.fill();
      ctx.strokeStyle = col(sp.back[0] * f.tone, sp.back[1] * f.tone, sp.back[2] * f.tone, 0.9); ctx.lineWidth = Math.max(1, L * 0.2);   // koyu sırt çizgisi
      ctx.beginPath(); ctx.moveTo(f.x + c * L * 0.38, f.y + s * L * 0.38); ctx.lineTo(tx + nx * wag * 0.3, ty + ny * wag * 0.3); ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  const predators = () => sharks;                              // yalnız köpek balıkları sürüleri ürkütür (balina köpekbalığı ve vatoz zararsız)

  /* ---------------- denizanası ---------------- */
  const JELLY = [[216, 236, 255, 0.3], [255, 198, 230, 0.3], [255, 214, 150, 0.32], [190, 255, 232, 0.28]];
  function spawnJelly() {
    const at = spot((x, y) => { const d = depth(x, y); return d > 45 && d < 380; }); if (!at) return null;
    return { ...at, r: rand(7, 15), ph: rand(0, 6), vx: rand(-4, 4), vy: rand(-4, 4), c: pick(JELLY), a: 0 };
  }
  function stepJelly(o, dt) {
    o.a = Math.min(1, o.a + dt * 0.4); o.ph += dt * 1.8;
    const push = Math.max(0, Math.sin(o.ph)) ** 2;               // her çarpışta ileri hamle
    o.x += (o.vx * (0.4 + push * 1.6) + Math.sin(T * 0.2 + o.r) * 2) * dt; o.y += (o.vy * (0.4 + push * 1.6) + Math.cos(T * 0.17 + o.r) * 2) * dt;
    const d = depth(o.x, o.y); if (d < 30) { o.vx += (depth(o.x + 10, o.y) - depth(o.x - 10, o.y)) * 0.4 * dt; o.vy += (depth(o.x, o.y + 10) - depth(o.x, o.y - 10)) * 0.4 * dt; }
    if (o.x < 20 || o.x > W - 20) o.vx = -o.vx; if (o.y < 20 || o.y > maxY() - 20) o.vy = -o.vy;
  }
  function drawJelly(o) {
    const r = o.r * (1 + 0.1 * Math.sin(o.ph)), [cr, cg, cb, ca] = o.c, mv = Math.atan2(o.vy + 0.001, o.vx + 0.001);
    ctx.globalAlpha = o.a;
    ctx.lineCap = 'round';
    for (let i = 0; i < 7; i++) {                         // dokunaçlar: hareketin tersine akan, dalgalı ince çizgiler
      const off = (i - 3) * r * 0.2, bx = o.x - Math.cos(mv) * r * 0.5 - Math.sin(mv) * off, by = o.y - Math.sin(mv) * r * 0.5 + Math.cos(mv) * off;
      ctx.strokeStyle = col(cr, cg, cb, 0.26 - Math.abs(i - 3) * 0.03); ctx.lineWidth = i % 2 ? 0.8 : 1.3;
      ctx.beginPath(); ctx.moveTo(bx, by);
      for (let k = 1; k <= 6; k++) { const d = k * r * 0.42, sw = Math.sin(o.ph * 0.9 - k * 0.9 + i) * (1.5 + k * 0.5); ctx.lineTo(bx - Math.cos(mv) * d - Math.sin(mv) * sw, by - Math.sin(mv) * d + Math.cos(mv) * sw); }
      ctx.stroke();
    }
    const g = ctx.createRadialGradient(o.x, o.y, r * 0.1, o.x, o.y, r);
    g.addColorStop(0, col(cr, cg, cb, ca * 0.45)); g.addColorStop(0.72, col(cr, cg, cb, ca)); g.addColorStop(1, col(cr, cg, cb, ca * 1.8));
    ctx.fillStyle = 'rgba(4,28,44,0.1)'; ctx.beginPath(); ctx.arc(o.x + 4, o.y + 6, r, 0, TAU); ctx.fill();
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(o.x, o.y, r, 0, TAU); ctx.fill();
    ctx.strokeStyle = col(cr, cg, cb, 0.25); ctx.lineWidth = 0.7;                            // kubbenin radyal kanalları
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; ctx.beginPath(); ctx.moveTo(o.x + Math.cos(a) * r * 0.25, o.y + Math.sin(a) * r * 0.25); ctx.lineTo(o.x + Math.cos(a) * r * 0.92, o.y + Math.sin(a) * r * 0.92); ctx.stroke(); }
    ctx.strokeStyle = col(255, 255, 255, 0.5); ctx.lineWidth = 1.1; ctx.beginPath(); ctx.arc(o.x, o.y, r - 0.5, 0, TAU); ctx.stroke();
    ctx.fillStyle = col(255, 190, 220, 0.5);
    for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + 0.5; ctx.beginPath(); ctx.ellipse(o.x + Math.cos(a) * r * 0.3, o.y + Math.sin(a) * r * 0.3, r * 0.2, r * 0.13, a, 0, TAU); ctx.fill(); }
    ctx.globalAlpha = 1;
  }

  /* ---------------- dhoni (Maldiv teknesi) ---------------- */
  function spawnBoat() {
    const at = spot((x, y) => depth(x, y) > 90); if (!at) return null;
    return { ...at, h: rand(0, TAU), v: rand(24, 32), look: 110, trail: [], tt: 0, a: 0, ph: rand(0, 6) };
  }
  function stepBoat(o, dt) {
    o.a = Math.min(1, o.a + dt * 0.5); o.ph += dt;
    steer(o, dt, 100, Infinity, 0.18);
    o.x += Math.cos(o.h) * o.v * dt; o.y += Math.sin(o.h) * o.v * dt;
    if ((o.tt -= dt) <= 0) { o.tt = 0.12; o.trail.push({ x: o.x - Math.cos(o.h) * 24, y: o.y - Math.sin(o.h) * 24, a: 1 }); if (o.trail.length > 45) o.trail.shift(); }
    for (const p of o.trail) p.a -= dt * 0.28;
    while (o.trail.length && o.trail[0].a <= 0) o.trail.shift();
  }
  function drawBoat(o) {
    ctx.globalAlpha = o.a;
    // köpük izi: iki yana açılan V
    const c = Math.cos(o.h), s = Math.sin(o.h);
    for (let i = 0; i < o.trail.length; i++) {
      const p = o.trail[i], age = 1 - p.a, sp = 3 + age * 22;
      ctx.fillStyle = `rgba(255,255,255,${(p.a * 0.34).toFixed(3)})`;
      for (const sd of [-1, 1]) { ctx.beginPath(); ctx.ellipse(p.x - s * sd * sp, p.y + c * sd * sp, 2.6 + age * 4, 1.4 + age * 2, o.h, 0, TAU); ctx.fill(); }
      ctx.fillStyle = `rgba(255,255,255,${(p.a * 0.2).toFixed(3)})`; ctx.beginPath(); ctx.ellipse(p.x, p.y, 3 + age * 5, 2 + age * 2, o.h, 0, TAU); ctx.fill();
    }
    ctx.save(); ctx.translate(o.x, o.y); ctx.rotate(o.h);
    const bob = Math.sin(o.ph * 1.6) * 0.04;
    ctx.rotate(bob);
    ctx.fillStyle = 'rgba(4,28,44,0.2)'; ctx.beginPath(); ctx.ellipse(4, 6, 36, 9, 0, 0, TAU); ctx.fill();
    // gövde: sivri, kalkık pruva ve geniş kıç
    ctx.beginPath(); ctx.moveTo(38, 0); ctx.bezierCurveTo(26, -9, 4, -10, -26, -9); ctx.lineTo(-30, -7); ctx.lineTo(-30, 7); ctx.lineTo(-26, 9); ctx.bezierCurveTo(4, 10, 26, 9, 38, 0); ctx.closePath();
    const g = ctx.createLinearGradient(0, -10, 0, 10); g.addColorStop(0, col(150, 100, 58)); g.addColorStop(0.5, col(190, 130, 76)); g.addColorStop(1, col(130, 84, 48)); ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = col(250, 244, 230); ctx.lineWidth = 1.6; ctx.stroke();                     // beyaz küpeşte
    ctx.strokeStyle = col(40, 110, 190); ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(34, 0); ctx.bezierCurveTo(22, -6, 0, -7, -22, -6); ctx.stroke();   // mavi şerit
    ctx.strokeStyle = 'rgba(70,40,20,0.35)'; ctx.lineWidth = 0.7; for (let x = -20; x < 28; x += 5) { ctx.beginPath(); ctx.moveTo(x, -7); ctx.lineTo(x, 7); ctx.stroke(); }   // güverte tahtaları
    ctx.fillStyle = col(246, 240, 226); ctx.fillRect(-22, -6, 18, 12);                           // kamara çatısı
    ctx.fillStyle = col(30, 110, 200); ctx.fillRect(-22, -6, 18, 2.2); ctx.fillRect(-22, 3.8, 18, 2.2);
    ctx.strokeStyle = 'rgba(90,70,50,0.5)'; ctx.lineWidth = 0.6; ctx.strokeRect(-22, -6, 18, 12);
    ctx.fillStyle = col(214, 60, 52); ctx.beginPath(); ctx.moveTo(-30, -2); ctx.lineTo(-37, -4 + Math.sin(o.ph * 5) * 1.4); ctx.lineTo(-37, 2 + Math.sin(o.ph * 5 + 1) * 1.4); ctx.lineTo(-30, 2); ctx.fill();   // bayrak
    ctx.restore(); ctx.globalAlpha = 1;
  }

  /* ---------------- deniz uçağı gölgesi ve bulut gölgeleri ---------------- */
  function stepPlane(dt) {
    if (!plane) {
      if ((planeWait -= dt) > 0) return;
      const left = Math.random() < 0.5, y = rand(0.15, 0.8) * maxY();
      plane = { x: left ? -120 : W + 120, y, dir: left ? 1 : -1, ang: rand(-0.25, 0.25), v: 150, t: 0 };
      planeWait = rand(70, 140);
    }
    const p = plane; p.t += dt; p.x += Math.cos(p.ang) * p.dir * p.v * dt; p.y += Math.sin(p.ang) * p.v * dt;
    if (p.x < -200 || p.x > W + 200) plane = null;
  }
  function drawPlane() {
    if (!plane) return;
    const p = plane; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(Math.atan2(Math.sin(p.ang) * p.v, Math.cos(p.ang) * p.dir * p.v));
    ctx.fillStyle = `rgba(2,30,48,${0.2 * (1 - night * 0.6)})`;
    ctx.beginPath(); ctx.ellipse(0, 0, 26, 3.6, 0, 0, TAU); ctx.fill();                            // gövde
    ctx.beginPath(); ctx.moveTo(4, -2); ctx.lineTo(-3, -44); ctx.lineTo(-9, -44); ctx.lineTo(-9, 44); ctx.lineTo(-3, 44); ctx.lineTo(4, 2); ctx.fill();   // kanat
    ctx.fillRect(-26, -12, 6, 24);                                                                  // kuyruk
    for (const sd of [-1, 1]) { ctx.beginPath(); ctx.ellipse(2, sd * 12, 20, 1.8, 0, 0, TAU); ctx.fill(); }   // şamandıralar
    for (const sd of [-1, 1]) { ctx.beginPath(); ctx.ellipse(8, sd * 24, 3, 6 + Math.sin(p.t * 40) * 1.5, 0, 0, TAU); ctx.fill(); }   // pervane
    ctx.restore();
  }
  function spawnCloud(i) { return { x: rand(-0.2, 1.2) * W, y: rand(0, 1) * H, r: rand(180, 340), sx: rand(0.7, 1.4), v: rand(5, 10), seed: i }; }
  function drawClouds(dt) {
    const a = 0.1 * (1 - night * 0.7);
    for (const c of clouds) {
      c.x += c.v * dt * 1; if (c.x - c.r * 1.6 > W) c.x = -c.r * 1.6;
      const g = ctx.createRadialGradient(c.x, c.y, 0, c.x, c.y, c.r);
      g.addColorStop(0, `rgba(2,28,48,${a})`); g.addColorStop(0.65, `rgba(2,28,48,${a * 0.55})`); g.addColorStop(1, 'rgba(2,28,48,0)');
      ctx.save(); ctx.translate(c.x, c.y); ctx.scale(c.sx, 0.62); ctx.translate(-c.x, -c.y); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(c.x, c.y, c.r, 0, TAU); ctx.fill(); ctx.restore();
    }
  }

  /* ---------------- sayılar ve yaşam döngüsü ---------------- */
  const PLAN = {
    beach: { octopus: [0, 0, 1, 1], shark: [0, 0, 1, 1], whale: [0, 0, 0, 0], manta: [0, 0, 1, 1], jelly: [0, 2, 5, 8], boat: [0, 0, 0, 0], plane: [0, 0, 0, 0], cloud: [0, 1, 2, 3],
             schools: [[], ['sardine', 'tuna'], ['sardine', 'sardine', 'tuna', 'silver', 'sardine'], ['sardine', 'sardine', 'tuna', 'silver', 'sardine', 'tuna', 'silver', 'sardine', 'sardine']] },
    maldives: { octopus: [0, 0, 0, 0], shark: [0, 0, 0, 0], whale: [0, 0, 0, 0], manta: [0, 1, 1, 2], jelly: [0, 1, 3, 6], boat: [0, 0, 1, 2], plane: [0, 0, 1, 1], cloud: [0, 1, 3, 4],
             schools: [[], ['tang', 'anthias', 'yellow'], ['tang', 'anthias', 'yellow', 'tang', 'snapper', 'silver'], ['tang', 'anthias', 'yellow', 'tang', 'snapper', 'silver', 'anthias', 'yellow', 'tang', 'silver']] }
  };
  function syncList(list, want, spawn, step) {
    while (list.length > want) list.pop();
    for (let tries = 0; list.length < want && tries < want * 3; tries++) { const o = spawn(list.length); if (o) list.push(o); else break; }
  }
  function sync() {
    if (!cfg) return;
    const p = PLAN[cfg.theme] || PLAN.beach, L = clamp(lively, 0, 3);
    syncList(octopi, p.octopus[L], spawnOctopus); syncList(sharks, p.shark[L], spawnShark); syncList(whales, p.whale[L], spawnWhale); syncList(mantas, p.manta[L], spawnManta);
    syncList(jellies, p.jelly[L], spawnJelly); syncList(boats, p.boat[L], spawnBoat);
    const want = p.schools[L];
    while (schools.length > want.length) schools.pop();
    for (let i = schools.length; i < want.length; i++) { const s = spawnSchool(want[i]); if (s) schools.push(s); else break; }
    while (clouds.length > p.cloud[L]) clouds.pop();
    while (clouds.length < p.cloud[L]) clouds.push(spawnCloud(clouds.length));
    if (!p.plane[L]) plane = null;
  }
  // Kıyıdan uzak ya da kıyıya girmiş canlılar silinir; eksikler birkaç saniyede başka yerde yeniden doğar
  function health() {
    const bad = (o, lo) => depth(o.x, o.y) < lo;
    octopi = octopi.filter(o => !bad(o, 120)); sharks = sharks.filter(o => !bad(o, 60)); whales = whales.filter(o => !bad(o, 60)); mantas = mantas.filter(o => !bad(o, 30));
    boats = boats.filter(o => !bad(o, 30)); jellies = jellies.filter(o => !bad(o, 8)); schools = schools.filter(o => !bad(o, 20));
  }

  const api = {
    init(c) {
      cfg = c; document.body.appendChild(cv); mirrorFilter();
      const prev = document.getElementById('ghosts'); if (prev) cv.style.zIndex = 1;
      this.resize();
    },
    resize() { if (!cfg) return; const [w, h, scale] = cfg.size(); W = w; H = h; S = scale || 1; cv.width = Math.round(W * S); cv.height = Math.round(H * S); },
    setLively(n) { lively = n; sync(); },
    reset() { sharks = []; octopi = []; whales = []; mantas = []; schools = []; jellies = []; boats = []; plane = null; sync(); },
    frame(dt, nightK, drawOnly) {
      if (!cfg) return;
      night = nightK || 0;
      if (!drawOnly) {
        T += dt; syncT = (syncT || 0) + dt;
        if (syncT > 4) { syncT = 0; health(); sync(); }
        octopi.forEach(o => stepOctopus(o, dt)); sharks.forEach(o => stepShark(o, dt)); whales.forEach(o => stepWhale(o, dt)); mantas.forEach(o => stepManta(o, dt));
        schools.forEach(o => stepSchool(o, dt)); jellies.forEach(o => stepJelly(o, dt)); boats.forEach(o => stepBoat(o, dt));
        if ((PLAN[cfg.theme] || PLAN.beach).plane[clamp(lively, 0, 3)]) stepPlane(dt);
      }
      ctx.setTransform(S, 0, 0, S, 0, 0); ctx.clearRect(0, 0, W, H);
      drawClouds(drawOnly ? 0 : dt);
      jellies.forEach(drawJelly); schools.forEach(drawSchool);
      octopi.forEach(drawOctopus); whales.forEach(drawWhale); sharks.forEach(drawShark); mantas.forEach(drawManta); boats.forEach(drawBoat);
      drawPlane();
    }
  };
  let syncT = 0;
  window.__ol = () => ({ shark: sharks.map(o => [o.x | 0, o.y | 0]), oct: octopi.map(o => [o.x | 0, o.y | 0]) });   // deneme için
  // Tehdit listesi: köpek balığı ve yunus değil, yalnız köpek balıkları sürüleri ürkütür (balina köpekbalığı zararsız)
  window.OceanLife = api;
})();
