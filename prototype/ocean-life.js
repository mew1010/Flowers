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
  let sharks = [], whales = [], octopi = [], mantas = [], schools = [], jellies = [], boats = [], kayaks = [], clouds = [], plane = null, planeWait = 40;
  let ripples = [], ptr = { x: 0, y: 0, until: 0, lastRip: 0 };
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
  // Gece: renkleri abisal gece lacivertine çeker; biyolüminesan efektler ayrıca parlak çizilir
  // absorb: suyun içindeki cisim ne kadar su rengine karışır (derinde çok); shadowK: deniz tabanına düşen gölgenin gücü (derinde yok)
  let absorb = 0, shadowK = 1;
  const col = (r, g, b, a = 1) => {
    const k = 1 - 0.76 * night, w = cfg.water || [20, 90, 140];
    if (absorb) { r = r * (1 - absorb) + w[0] * absorb; g = g * (1 - absorb) + w[1] * absorb; b = b * (1 - absorb) + w[2] * absorb; }
    return `rgba(${Math.round(r * k * (1 - 0.35 * night) + 3 * night)},${Math.round(g * k * (1 - 0.1 * night) + 10 * night)},${Math.round(b * k * (1 + 0.32 * night) + 26 * night)},${a})`;
  };
  const submerge = o => { const d = depth(o.x, o.y); absorb = clamp(0.2 + d / 1000, 0.2, 0.44); shadowK = clamp(1.15 - d / 280, 0.08, 1); };
  // Suyun kırdığı ışık: yalnız çizili canlıların üstüne (source-atop) yavaşça kayan açık ve koyu bantlar
  function shimmer() {
    ctx.save(); ctx.globalCompositeOperation = 'source-atop';
    for (let i = 0; i < 9; i++) {
      const y0 = (i / 9) * H, ph = T * 0.55 + i * 1.9;
      ctx.strokeStyle = i % 2 ? `rgba(220,250,255,${0.07 * (1 - night * 0.6)})` : 'rgba(0,30,60,0.06)'; ctx.lineWidth = 26 + (i % 3) * 14;
      ctx.beginPath();
      for (let x = -40; x <= W + 40; x += 60) { const y = y0 + Math.sin(x * 0.006 + ph) * 38 + Math.sin(x * 0.017 - ph * 1.3) * 14; x === -40 ? ctx.moveTo(x, y) : ctx.lineTo(x, y); }
      ctx.stroke();
    }
    ctx.restore();
  }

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
    ctx.fillStyle = `rgba(4,28,44,${(a * shadowK).toFixed(3)})`; ctx.fill();
  }

  /* ---------------- köpek balığı ---------------- */
  // Gri resif köpek balığı (üstten): torpil gövde, sivri burun, uzun orak biçimli göğüs yüzgeçleri (geriye süpürülmüş, arka kenarı içbükey),
  // gövde ekseninde ince sırt yüzgeçleri, küçük karın yüzgeçleri, yarım ay kuyruk (üst lob uzun, alt lob kısa)
  const SHARK_W = [0.6, 2.6, 5.2, 7.6, 9.4, 10.2, 9.8, 8.8, 7.6, 6.4, 5.2, 4.2, 3.4, 2.7, 2.2, 1.8, 1.4, 1.1];
  function spawnShark() {
    const at = spot((x, y) => depth(x, y) > 270); if (!at) return null;
    const h = rand(0, TAU), sc = rand(1.15, 1.35);
    return { ...at, h, sc, v: 14 * sc, ph: 0, look: 150, spine: makeSpine(18, 9.6 * sc, at.x, at.y, h), hunt: 0, wait: rand(30, 60), a: 0 };
  }
  function stepShark(o, dt) {
    o.a = Math.min(1, o.a + dt * 0.5);
    if (o.hunt > 0) { o.hunt -= dt; const t = nearestSchool(o, 420); o.goal = t && depth(t.x, t.y) > 250 ? { x: t.x, y: t.y } : null; if (!o.goal) o.hunt = 0; }
    else { o.goal = null; if ((o.wait -= dt) <= 0) { o.hunt = rand(7, 12); o.wait = rand(45, 90); } }
    steer(o, dt, 250, Infinity, o.hunt > 0 ? 0.28 : 0.14);
    const v = o.v * (o.hunt > 0 ? 1.45 : 1) * (1 - 0.3 * Math.min(1, Math.abs(o.w) * 3));
    o.x += Math.cos(o.h) * v * dt; o.y += Math.sin(o.h) * v * dt;
    o.ph += dt * (1.15 + v * 0.05);
    const s = o.spine; s[0].x = o.x; s[0].y = o.y; dragSpine(s, 9.6 * o.sc);
  }
  function drawShark(o) {
    const sc = o.sc, N = o.spine.length;
    const P = waved(o.spine, o.ph, 5.2 * sc, 0.4);
    submerge(o);
    ctx.globalAlpha = o.a * 0.95;
    shadow(P, SHARK_W, sc, 8, 7, 0.15);
    const last = P[N - 1], ta = Math.atan2(last.y - P[N - 3].y, last.x - P[N - 3].x), sway = Math.sin(o.ph - N * 0.4) * 0.3;
    const at = (B, u, v) => ({ x: B.x + B.dx * u + B.nx * v, y: B.y + B.dy * u + B.ny * v });   // yerel çerçeve: u ileri, v yana
    // kuyruk: yarım ay
    const T0 = last, tl = (ang, len) => ({ x: T0.x + Math.cos(ta + sway + ang) * len * sc, y: T0.y + Math.sin(ta + sway + ang) * len * sc, bx: T0.x + Math.cos(ta + sway + ang * 0.5) * len * 0.55 * sc, by: T0.y + Math.sin(ta + sway + ang * 0.5) * len * 0.55 * sc });
    const up = tl(-0.5, 36), lo = tl(0.55, 20);
    ctx.beginPath(); ctx.moveTo(T0.x, T0.y);
    ctx.quadraticCurveTo(up.bx + Math.cos(ta + sway - 1.2) * 7 * sc, up.by + Math.sin(ta + sway - 1.2) * 7 * sc, up.x, up.y);
    ctx.quadraticCurveTo(T0.x + Math.cos(ta + sway - 0.1) * 11 * sc, T0.y + Math.sin(ta + sway - 0.1) * 11 * sc, T0.x + Math.cos(ta + sway + 0.1) * 8 * sc, T0.y + Math.sin(ta + sway + 0.1) * 8 * sc);
    ctx.quadraticCurveTo(lo.bx + Math.cos(ta + sway + 1.2) * 4 * sc, lo.by + Math.sin(ta + sway + 1.2) * 4 * sc, lo.x, lo.y);
    ctx.quadraticCurveTo(T0.x + Math.cos(ta + sway + 0.6) * 4 * sc, T0.y + Math.sin(ta + sway + 0.6) * 4 * sc, T0.x, T0.y);
    ctx.closePath(); ctx.fillStyle = col(72, 90, 106); ctx.fill();
    // göğüs yüzgeçleri: gövdenin yanından çıkan, geriye süpürülmüş uzun orak (uç sivri, ön kenar dışbükey, arka kenar içbükey)
    const flap = Math.sin(o.ph * 0.5) * 0.08;
    for (const sd of [-1, 1]) {
      const B = P[5], w = SHARK_W[5] * sc * sd, f = 1 + flap * sd;
      const root1 = at(B, 5 * sc, w * 0.9), tip = at(B, -33 * sc * f, w + 31 * sc * sd * f), lead = at(B, -5 * sc, w + 20 * sc * sd), root2 = at(B, -11 * sc, w * 0.9), trail = at(B, -15 * sc * f, w + 15 * sc * sd * f);
      ctx.beginPath(); ctx.moveTo(root1.x, root1.y); ctx.quadraticCurveTo(lead.x, lead.y, tip.x, tip.y); ctx.quadraticCurveTo(trail.x, trail.y, root2.x, root2.y); ctx.closePath();
      const g = ctx.createLinearGradient(root1.x, root1.y, tip.x, tip.y); g.addColorStop(0, col(92, 110, 126)); g.addColorStop(1, col(62, 78, 94));
      ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = col(40, 54, 68, 0.4); ctx.lineWidth = 0.7; ctx.stroke();
      ctx.strokeStyle = col(210, 224, 232, 0.5); ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(root1.x, root1.y); ctx.quadraticCurveTo(lead.x, lead.y, tip.x, tip.y); ctx.stroke();
    }
    for (const sd of [-1, 1]) {                    // karın yüzgeçleri: küçük üçgenler
      const B = P[11], w = SHARK_W[11] * sc * sd, a = at(B, 4 * sc, w), b = at(B, -9 * sc, w + 8 * sc * sd), c = at(B, -6 * sc, w * 0.9);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.closePath(); ctx.fillStyle = col(78, 96, 112); ctx.fill();
    }
    // gövde: açık yanlar, koyu sırt (karşı gölgelenme)
    const g = ctx.createLinearGradient(P[0].x, P[0].y, last.x, last.y);
    g.addColorStop(0, col(124, 142, 156)); g.addColorStop(1, col(96, 114, 128));
    const body = () => smoothPath(contour(P, SHARK_W, sc, 8));
    body(); ctx.fillStyle = g; ctx.fill();
    smoothPath(contour(P, SHARK_W.map(w => w * 0.66), sc, 6)); ctx.fillStyle = col(70, 86, 102); ctx.fill();
    smoothPath(contour(P, SHARK_W.map(w => w * 0.3), sc, 4)); ctx.fillStyle = col(52, 66, 80); ctx.fill();
    ctx.save(); body(); ctx.clip();
    ctx.strokeStyle = col(205, 220, 230, 0.35); ctx.lineWidth = 0.8;
    for (const sd of [-1, 1]) { ctx.beginPath(); P.forEach((p, i) => { if (i < 3 || i > 15) return; const q = { x: p.x + p.nx * SHARK_W[i] * sc * 0.6 * sd, y: p.y + p.ny * SHARK_W[i] * sc * 0.6 * sd }; i === 3 ? ctx.moveTo(q.x, q.y) : ctx.lineTo(q.x, q.y); }); ctx.stroke(); }
    ctx.restore();
    const dorsal = (B, len, wid) => { const a = at(B, len * 0.55, 0), b = at(B, -len * 0.45, wid), c = at(B, -len * 0.45, -wid * 0.5); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.closePath(); ctx.fillStyle = col(46, 60, 74); ctx.fill(); };
    dorsal(P[7], 16 * sc, 2.4 * sc); dorsal(P[13], 7 * sc, 1.5 * sc);
    ctx.strokeStyle = col(34, 46, 58, 0.7); ctx.lineWidth = 0.8 * sc; ctx.lineCap = 'round';
    for (let i = 3; i < 6; i++) for (const sd of [-1, 1]) { const p = P[i], w = SHARK_W[i] * sc; ctx.beginPath(); ctx.moveTo(p.x + p.nx * w * 0.55 * sd + p.dx * 1.4 * sc, p.y + p.ny * w * 0.55 * sd + p.dy * 1.4 * sc); ctx.lineTo(p.x + p.nx * w * 0.88 * sd - p.dx * 1.4 * sc, p.y + p.ny * w * 0.88 * sd - p.dy * 1.4 * sc); ctx.stroke(); }
    ctx.fillStyle = '#0a1016'; for (const sd of [-1, 1]) { const q = at(P[2], 1 * sc, SHARK_W[2] * sc * 0.8 * sd); ctx.beginPath(); ctx.arc(q.x, q.y, 0.9 * sc, 0, TAU); ctx.fill(); }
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
    submerge(o);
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
    const at = spot((x, y) => depth(x, y) > 280); if (!at) return null;
    const arms = []; for (let i = 0; i < 8; i++) arms.push({ ph: rand(0, TAU), len: rand(0.9, 1.1), curl: rand(-1, 1) });
    return { ...at, h: rand(0, TAU), sc: rand(1.15, 1.35), v: 0, jet: rand(2, 5), ph: 0, look: 120, arms, a: 0, trail: 0 };
  }
  function stepOctopus(o, dt) {
    o.a = Math.min(1, o.a + dt * 0.3);
    o.ph += dt * 0.8;
    o.jet -= dt;
    if (o.jet <= 0) { o.jet = rand(6, 12); o.v = 8.5 * o.sc; }          // seyrek, yumuşak hamle; arası süzülür
    o.v *= Math.exp(-dt * 0.55);
    steer(o, dt, 260, Infinity, 0.08);
    o.x += Math.cos(o.h) * (o.v + 1.1) * dt; o.y += Math.sin(o.h) * (o.v + 1.1) * dt;
  }
  function drawOctopus(o) {
    submerge(o);
    const sc = o.sc, c = Math.cos(o.h), s = Math.sin(o.h), speed = o.v / (8.5 * sc);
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
    const at = spot((x, y) => depth(x, y) > 240); if (!at) return null;
    return { ...at, h: rand(0, TAU), sc: rand(0.9, 1.25), v: 12, ph: rand(0, 6), look: 100, a: 0, glide: 0, trail: [] };
  }
  function stepManta(o, dt) {
    o.a = Math.min(1, o.a + dt * 0.5);
    steer(o, dt, 220, Infinity, 0.16);
    o.x += Math.cos(o.h) * o.v * dt; o.y += Math.sin(o.h) * o.v * dt;
    o.glide += dt; const flapping = (o.glide % 9) < 6;                 // 6 sn kanat çırpar, 3 sn süzülür
    o.ph += dt * (flapping ? 1.7 : 0.25);
    o.trail.push({ x: o.x, y: o.y }); if (o.trail.length > 16) o.trail.shift();
  }
  function drawManta(o) {
    submerge(o);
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
    for (const sd of [-1, 1]) wing(sd, 9, `rgba(4,28,44,${(0.14 * shadowK).toFixed(3)})`);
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
    if (!threat && T < ptr.until && Math.hypot(ptr.x - o.x, ptr.y - o.y) < 115) threat = ptr;
    o.ball += ((threat ? 1 : 0) - o.ball) * Math.min(1, dt * 1.6);     // tehditte sürü topaklaşır
    o.look = 90 * (1 + o.ball);                        // kaçarken hızlı: dönüş yarıçapı büyür, kıyıyı daha erken görmeli
    steer(o, dt, o.sp.lo, o.sp.hi || Infinity, 0.5, threat);
    const v = o.v * (1 + o.ball * 1.1), px0 = o.x, py0 = o.y;
    o.x += Math.cos(o.h) * v * dt; o.y += Math.sin(o.h) * v * dt;
    if (depth(o.x, o.y) < o.sp.lo * 0.5) {             // yine de kıyıya girdiyse adımı geri al ve denize çevir
      o.x = px0; o.y = py0; o.steerT = 1; o.away = 1; o.edge = false;
      o.h = Math.atan2(depth(o.x, o.y + 10) - depth(o.x, o.y - 10), depth(o.x + 10, o.y) - depth(o.x - 10, o.y));
    }
    o.flashT = Math.max(0, o.flashT - dt);
    if (o.sp.flash && Math.abs(o.w) > 0.28 && o.flashT <= 0 && Math.random() < 0.02) o.flashT = 0.5;   // dönerken gümüş parıltı
    const c = Math.cos(o.h), s = Math.sin(o.h), shrink = 1 - 0.5 * o.ball, breath = 1 + 0.12 * Math.sin(T * 0.7 + o.wander);
    for (const f of o.fish) {
      // her balık kendi ofsetine yaylanır; ofset sürü çerçevesinde yavaşça kayar (yeri değişen balıklar, canlı sürü)
      f.ox += Math.sin(T * 0.5 * f.lag + f.ph) * dt * 0.1; f.oy += Math.cos(T * 0.43 * f.lag + f.ph * 1.7) * dt * 0.1;
      f.ox = clamp(f.ox, -1, 1); f.oy = clamp(f.oy, -1, 1);
      const r = Math.hypot(f.ox, f.oy); const k = r > 1 ? 1 / r : 1;
      const lx = f.ox * k * o.rx * shrink * breath * 0.5, ly = f.oy * k * o.ry * shrink * breath * 0.5;
      let tx = o.x + c * lx - s * ly, ty = o.y + s * lx + c * ly;
      for (let i = 0; i < 4 && depth(tx, ty) < 12; i++) { tx = (tx + o.x) / 2; ty = (ty + o.y) / 2; }   // kıyıya düşen balık sürü merkezine yaklaşır
      const px = f.x, py = f.y; const kk = 1 - Math.exp(-dt * 2.6 * f.lag);
      f.x += (tx - f.x) * kk; f.y += (ty - f.y) * kk;
      const mvx = f.x - px, mvy = f.y - py;
      if (mvx * mvx + mvy * mvy > 0.04) f.h += dAng(Math.atan2(mvy, mvx), f.h) * Math.min(1, dt * 7); else f.h += dAng(o.h, f.h) * Math.min(1, dt * 3);
      f.ph += dt * (7 + v * 0.1) * f.s;
    }
  }
  function drawSchool(o) {
    submerge(o);
    const sp = o.sp, flash = o.flashT > 0 ? Math.sin(o.flashT / 0.5 * Math.PI) : 0;
    ctx.globalAlpha = o.a * 0.88;
    if (night > 0.05) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const f of o.fish) {
        const L = f.len;
        const g = ctx.createRadialGradient(f.x, f.y, 0.5, f.x, f.y, L * 1.45);
        g.addColorStop(0, `rgba(90,196,255,${(0.24 * night * o.a).toFixed(3)})`);
        g.addColorStop(0.55, `rgba(30,96,220,${(0.11 * night * o.a).toFixed(3)})`);
        g.addColorStop(1, 'rgba(15,45,120,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(f.x, f.y, L * 1.45, 0, TAU); ctx.fill();
      }
      ctx.restore();
    }
    for (const f of o.fish) {        // gölge
      ctx.fillStyle = `rgba(4,28,44,${(0.14 * shadowK * (1 - night * 0.7)).toFixed(3)})`; ctx.beginPath(); ctx.ellipse(f.x + 4, f.y + 6, f.len * 0.55, f.len * 0.2, f.h, 0, TAU); ctx.fill();
    }
    for (const f of o.fish) {
      const L = f.len, c = Math.cos(f.h), s = Math.sin(f.h), wag = Math.sin(f.ph) * L * 0.18, nx = -s, ny = c;
      const tx = f.x - c * L * 0.5, ty = f.y - s * L * 0.5;
      const bright = 1 + (sp.flash ? flash * 0.5 : 0);
      ctx.fillStyle = night > 0.4 ? `rgba(58,145,235,${(0.68 * o.a).toFixed(3)})` : col(sp.tail[0] * f.tone, sp.tail[1] * f.tone, sp.tail[2] * f.tone, 0.92);       // kuyruk
      ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(tx - c * L * 0.34 + nx * (L * 0.2 + wag), ty - s * L * 0.34 + ny * (L * 0.2 + wag)); ctx.lineTo(tx - c * L * 0.34 - nx * (L * 0.2 - wag), ty - s * L * 0.34 - ny * (L * 0.2 - wag)); ctx.closePath(); ctx.fill();
      ctx.fillStyle = night > 0.4 ? `rgba(98,192,255,${(0.62 * o.a).toFixed(3)})` : col(Math.min(255, sp.body[0] * f.tone * bright), Math.min(255, sp.body[1] * f.tone * bright), Math.min(255, sp.body[2] * f.tone * bright));   // gövde
      ctx.beginPath(); ctx.moveTo(f.x + c * L * 0.5, f.y + s * L * 0.5);
      ctx.quadraticCurveTo(f.x + nx * L * 0.3 + c * L * 0.1, f.y + ny * L * 0.3 + s * L * 0.1, tx + nx * wag * 0.4, ty + ny * wag * 0.4);
      ctx.quadraticCurveTo(f.x - nx * L * 0.3 + c * L * 0.1, f.y - ny * L * 0.3 + s * L * 0.1, f.x + c * L * 0.5, f.y + s * L * 0.5); ctx.fill();
      ctx.strokeStyle = night > 0.4 ? `rgba(175,230,255,${(0.55 * o.a).toFixed(3)})` : col(sp.back[0] * f.tone, sp.back[1] * f.tone, sp.back[2] * f.tone, 0.9); ctx.lineWidth = Math.max(1, L * 0.2);   // koyu sırt çizgisi
      ctx.beginPath(); ctx.moveTo(f.x + c * L * 0.38, f.y + s * L * 0.38); ctx.lineTo(tx + nx * wag * 0.3, ty + ny * wag * 0.3); ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  const predators = () => sharks;                              // yalnız köpek balıkları sürüleri ürkütür (balina köpekbalığı ve vatoz zararsız)

  /* ---------------- denizanası (gece biyolüminesan mavi parıltı) ---------------- */
  const JELLY = [[216, 236, 255, 0.3], [255, 198, 230, 0.3], [255, 214, 150, 0.32], [190, 255, 232, 0.28]];
  function spawnJelly() {
    // Bazıları mevcut bir denizanasına yakın küçük kümeler halinde doğar (gerçek denizdeki gibi)
    let at = null;
    if (jellies.length && Math.random() < 0.55) {
      const ref = pick(jellies);
      for (let i = 0; i < 16; i++) {
        const a = rand(0, TAU), dist = rand(28, 84);
        const x = clamp(ref.x + Math.cos(a) * dist, 30, W - 30), y = clamp(ref.y + Math.sin(a) * dist, 30, maxY() - 30);
        const d = depth(x, y);
        if (d > 40 && d < 420) { at = { x, y }; break; }
      }
    }
    if (!at) at = spot((x, y) => { const d = depth(x, y); return d > 45 && d < 420; });
    if (!at) return null;
    return { ...at, r: rand(6.5, 13.5), ph: rand(0, 6), vx: rand(-3.6, 3.6), vy: rand(-3.6, 3.6), c: pick(JELLY), a: 0 };
  }
  function stepJelly(o, dt) {
    o.a = Math.min(1, o.a + dt * 0.4); o.ph += dt * 1.8;
    const push = Math.max(0, Math.sin(o.ph)) ** 2;               // her çarpışta ileri hamle
    o.x += (o.vx * (0.4 + push * 1.6) + Math.sin(T * 0.2 + o.r) * 2) * dt; o.y += (o.vy * (0.4 + push * 1.6) + Math.cos(T * 0.17 + o.r) * 2) * dt;
    const d = depth(o.x, o.y); if (d < 30) { o.vx += (depth(o.x + 10, o.y) - depth(o.x - 10, o.y)) * 0.4 * dt; o.vy += (depth(o.x, o.y + 10) - depth(o.x, o.y - 10)) * 0.4 * dt; }
    if (o.x < 20 || o.x > W - 20) o.vx = -o.vx; if (o.y < 20 || o.y > maxY() - 20) o.vy = -o.vy;
  }
  function drawJelly(o) {
    submerge(o);
    const pulse = 0.5 + 0.5 * Math.sin(o.ph);
    const r = o.r * (1 + 0.1 * Math.sin(o.ph)), [cr, cg, cb, ca] = o.c, mv = Math.atan2(o.vy + 0.001, o.vx + 0.001);
    ctx.globalAlpha = o.a;
    ctx.lineCap = 'round';
    if (night > 0.05) {
      const nk = night, gl = 0.72 + 0.28 * pulse;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      // Geniş kobalt-periwinkle dış hale
      const hg = ctx.createRadialGradient(o.x, o.y, r * 0.15, o.x, o.y, r * 2.7);
      hg.addColorStop(0, `rgba(147,197,253,${(0.46 * nk * gl).toFixed(3)})`);
      hg.addColorStop(0.38, `rgba(59,130,246,${(0.28 * nk * gl).toFixed(3)})`);
      hg.addColorStop(0.75, `rgba(29,78,216,${(0.10 * nk * gl).toFixed(3)})`);
      hg.addColorStop(1, 'rgba(13,40,120,0)');
      ctx.fillStyle = hg; ctx.beginPath(); ctx.arc(o.x, o.y, r * 2.7, 0, TAU); ctx.fill();
      // Parlayan ince dokunaçlar
      for (let i = 0; i < 7; i++) {
        const off = (i - 3) * r * 0.2, bx = o.x - Math.cos(mv) * r * 0.45 - Math.sin(mv) * off, by = o.y - Math.sin(mv) * r * 0.45 + Math.cos(mv) * off;
        ctx.strokeStyle = `rgba(110,180,255,${((0.36 - Math.abs(i - 3) * 0.04) * nk * gl).toFixed(3)})`;
        ctx.lineWidth = i % 2 ? 0.75 : 1.15;
        ctx.beginPath(); ctx.moveTo(bx, by);
        for (let k = 1; k <= 6; k++) { const d = k * r * 0.44, sw = Math.sin(o.ph * 0.9 - k * 0.9 + i) * (1.5 + k * 0.55); ctx.lineTo(bx - Math.cos(mv) * d - Math.sin(mv) * sw, by - Math.sin(mv) * d + Math.cos(mv) * sw); }
        ctx.stroke();
      }
      // Yarı saydam elektrik mavi kubbe + parlak radyal çekirdek
      const bg = ctx.createRadialGradient(o.x, o.y, r * 0.05, o.x, o.y, r);
      bg.addColorStop(0, `rgba(210,242,255,${(0.78 * nk * gl).toFixed(3)})`);
      bg.addColorStop(0.45, `rgba(96,165,250,${(0.54 * nk * gl).toFixed(3)})`);
      bg.addColorStop(0.85, `rgba(59,130,246,${(0.42 * nk * gl).toFixed(3)})`);
      bg.addColorStop(1, `rgba(147,197,253,${(0.68 * nk * gl).toFixed(3)})`);
      ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(o.x, o.y, r, 0, TAU); ctx.fill();
      ctx.strokeStyle = `rgba(186,230,253,${(0.65 * nk * gl).toFixed(3)})`; ctx.lineWidth = 0.9;
      ctx.beginPath(); ctx.arc(o.x, o.y, r - 0.5, 0, TAU); ctx.stroke();
      ctx.restore();
      if (night > 0.85) { ctx.globalAlpha = 1; return; }
    }
    for (let i = 0; i < 7; i++) {                         // dokunaçlar: hareketin tersine akan, dalgalı ince çizgiler
      const off = (i - 3) * r * 0.2, bx = o.x - Math.cos(mv) * r * 0.5 - Math.sin(mv) * off, by = o.y - Math.sin(mv) * r * 0.5 + Math.cos(mv) * off;
      ctx.strokeStyle = col(cr, cg, cb, (0.26 - Math.abs(i - 3) * 0.03) * (1 - night)); ctx.lineWidth = i % 2 ? 0.8 : 1.3;
      ctx.beginPath(); ctx.moveTo(bx, by);
      for (let k = 1; k <= 6; k++) { const d = k * r * 0.42, sw = Math.sin(o.ph * 0.9 - k * 0.9 + i) * (1.5 + k * 0.5); ctx.lineTo(bx - Math.cos(mv) * d - Math.sin(mv) * sw, by - Math.sin(mv) * d + Math.cos(mv) * sw); }
      ctx.stroke();
    }
    const g = ctx.createRadialGradient(o.x, o.y, r * 0.1, o.x, o.y, r);
    g.addColorStop(0, col(cr, cg, cb, ca * 0.45 * (1 - night))); g.addColorStop(0.72, col(cr, cg, cb, ca * (1 - night))); g.addColorStop(1, col(cr, cg, cb, ca * 1.8 * (1 - night)));
    ctx.fillStyle = `rgba(4,28,44,${(0.1 * shadowK * (1 - night)).toFixed(3)})`; ctx.beginPath(); ctx.arc(o.x + 4, o.y + 6, r, 0, TAU); ctx.fill();
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(o.x, o.y, r, 0, TAU); ctx.fill();
    ctx.strokeStyle = col(cr, cg, cb, 0.25 * (1 - night)); ctx.lineWidth = 0.7;                            // kubbenin radyal kanalları
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; ctx.beginPath(); ctx.moveTo(o.x + Math.cos(a) * r * 0.25, o.y + Math.sin(a) * r * 0.25); ctx.lineTo(o.x + Math.cos(a) * r * 0.92, o.y + Math.sin(a) * r * 0.92); ctx.stroke(); }
    ctx.strokeStyle = col(255, 255, 255, 0.5 * (1 - night)); ctx.lineWidth = 1.1; ctx.beginPath(); ctx.arc(o.x, o.y, r - 0.5, 0, TAU); ctx.stroke();
    ctx.fillStyle = col(255, 190, 220, 0.5 * (1 - night));
    for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + 0.5; ctx.beginPath(); ctx.ellipse(o.x + Math.cos(a) * r * 0.3, o.y + Math.sin(a) * r * 0.3, r * 0.2, r * 0.13, a, 0, TAU); ctx.fill(); }
    ctx.globalAlpha = 1;
  }

  /* ---------------- kanolar: gündüz sarı kano, gece karanlık siluet + uzun V-biyolüminesan dümen suyu ve kıvılcımlar ---------------- */
  function spawnKayak() {
    const at = spot((x, y) => depth(x, y) > 75 && kayaks.every(k => Math.hypot(k.x - x, k.y - y) > 170));
    if (!at) return null;
    return { ...at, h: rand(0, TAU), v: rand(16, 21), ph: rand(0, TAU), look: 110, a: 0, wake: [], sparks: [], wt: 0, st: 0 };
  }
  function stepKayak(o, dt) {
    o.a = Math.min(1, o.a + dt * 0.5);
    steer(o, dt, 68, Infinity, 0.26);
    for (const q of kayaks) {
      if (q === o) continue;
      const dx = o.x - q.x, dy = o.y - q.y, d = Math.hypot(dx, dy);
      if (d > 1 && d < 120) o.h += dAng(Math.atan2(dy, dx), o.h) * (1 - d / 120) * dt * 0.8;
    }
    const prevPh = o.ph;
    o.ph += dt * 2.5;
    const surge = 1 + 0.14 * Math.abs(Math.sin(o.ph));
    o.x += Math.cos(o.h) * o.v * surge * dt;
    o.y += Math.sin(o.h) * o.v * surge * dt;
    const c = Math.cos(o.h), s = Math.sin(o.h), nx = -s, ny = c;
    // Dümen suyu düğümleri
    if ((o.wt -= dt) <= 0) {
      o.wt = 0.09;
      o.wake.push({ x: o.x - c * 15, y: o.y - s * 15, nx, ny, age: 0, life: 4.8 });
      if (o.wake.length > 64) o.wake.shift();
    }
    // Kürek vuruşunda ve kıçta plankton kıvılcımları
    if ((o.st -= dt) <= 0) {
      o.st = 0.055;
      const side = Math.random() < 0.5 ? 1 : -1, spread = rand(0.5, 5.5) * side;
      o.sparks.push({ x: o.x - c * rand(10, 20) + nx * spread, y: o.y - s * rand(10, 20) + ny * spread,
        vx: -c * rand(1, 4) + nx * side * rand(2.5, 9), vy: -s * rand(1, 4) + ny * side * rand(2.5, 9),
        r: rand(0.9, 2.2), age: 0, life: rand(1.4, 3.6), ph: rand(0, TAU) });
      if (o.sparks.length > 96) o.sparks.shift();
    }
    // Kürek suya dalınca (sin geçişi) ekstra küçük kıvılcım öbeği
    if (Math.floor(prevPh / Math.PI) !== Math.floor(o.ph / Math.PI)) {
      const side = Math.sin(o.ph) >= 0 ? 1 : -1;
      for (let i = 0; i < 4; i++) {
        o.sparks.push({ x: o.x + c * rand(-2, 4) + nx * side * rand(8, 13), y: o.y + s * rand(-2, 4) + ny * side * rand(8, 13),
          vx: -c * rand(2, 5) + nx * side * rand(3, 8), vy: -s * rand(2, 5) + ny * side * rand(3, 8),
          r: rand(1.0, 2.1), age: 0, life: rand(1.1, 2.4), ph: rand(0, TAU) });
      }
    }
    for (const w of o.wake) w.age += dt;
    while (o.wake.length && o.wake[0].age >= o.wake[0].life) o.wake.shift();
    for (const sp of o.sparks) { sp.age += dt; sp.x += sp.vx * dt; sp.y += sp.vy * dt; sp.vx *= 1 - Math.min(1, dt * 1.1); sp.vy *= 1 - Math.min(1, dt * 1.1); }
    o.sparks = o.sparks.filter(sp => sp.age < sp.life);
  }
  function drawKayak(o) {
    ctx.globalAlpha = o.a;
    const c = Math.cos(o.h), s = Math.sin(o.h);
    // Dümen suyu (gündüz ince beyaz V-izi, gece parlak elektrik-mavi biyolüminesan koni + kıvılcımlar)
    if (night > 0.05) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const nk = night;
      for (let i = 0; i < o.wake.length; i++) {
        const w = o.wake[i], u = w.age / w.life, fade = (1 - u) * (1 - u);
        const rad = 5 + u * 22;
        const g = ctx.createRadialGradient(w.x, w.y, 0.5, w.x, w.y, rad);
        g.addColorStop(0, `rgba(92,225,255,${(0.32 * fade * nk).toFixed(3)})`);
        g.addColorStop(0.42, `rgba(29,111,232,${(0.20 * fade * nk).toFixed(3)})`);
        g.addColorStop(1, 'rgba(13,71,161,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(w.x, w.y, rad, 0, TAU); ctx.fill();
        // V-kanat kenarları (konik dümen izi)
        const spread = 3 + u * 15;
        for (const sd of [-1, 1]) {
          const ex = w.x + w.nx * sd * spread, ey = w.y + w.ny * sd * spread;
          ctx.fillStyle = `rgba(56,189,248,${(0.18 * fade * nk).toFixed(3)})`;
          ctx.beginPath(); ctx.arc(ex, ey, 2.2 + u * 3.8, 0, TAU); ctx.fill();
        }
      }
      // Kano gövdesinin çevresindeki yakın su çalkantısı halesi
      const bg = ctx.createRadialGradient(o.x - c * 4, o.y - s * 4, 2, o.x - c * 4, o.y - s * 4, 24);
      bg.addColorStop(0, `rgba(92,225,255,${(0.42 * nk).toFixed(3)})`);
      bg.addColorStop(0.5, `rgba(29,111,232,${(0.22 * nk).toFixed(3)})`);
      bg.addColorStop(1, 'rgba(13,71,161,0)');
      ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(o.x - c * 4, o.y - s * 4, 24, 0, TAU); ctx.fill();
      // Plankton kıvılcımları
      for (const sp of o.sparks) {
        const u = sp.age / sp.life, tw = 0.6 + 0.4 * Math.sin(T * 5 + sp.ph);
        const a = (1 - u) * (1 - u * 0.4) * tw * nk;
        ctx.fillStyle = `rgba(186,238,255,${(0.9 * a).toFixed(3)})`;
        ctx.beginPath(); ctx.arc(sp.x, sp.y, sp.r * (1 - u * 0.35), 0, TAU); ctx.fill();
      }
      ctx.restore();
    } else {
      for (const w of o.wake) {
        const u = w.age / w.life, fade = (1 - u) * (1 - u);
        const spread = 2 + u * 11;
        ctx.fillStyle = `rgba(245,252,255,${(0.22 * fade).toFixed(3)})`;
        for (const sd of [-1, 1]) { ctx.beginPath(); ctx.arc(w.x + w.nx * sd * spread, w.y + w.ny * sd * spread, 1.4 + u * 2.2, 0, TAU); ctx.fill(); }
      }
    }
    // Kano gövdesi ve kürek
    ctx.save(); ctx.translate(o.x, o.y); ctx.rotate(o.h);
    const k = 0.92;
    if (night < 0.8) {
      ctx.fillStyle = `rgba(4,28,44,${(0.22 * (1 - night)).toFixed(3)})`;
      ctx.beginPath(); ctx.ellipse(4, 6, 19 * k, 4.8 * k, 0, 0, TAU); ctx.fill();
    }
    // Gövde (mekik)
    ctx.beginPath();
    ctx.moveTo(19 * k, 0); ctx.quadraticCurveTo(6 * k, -5.2 * k, -19 * k, 0);
    ctx.quadraticCurveTo(6 * k, 5.2 * k, 19 * k, 0); ctx.closePath();
    if (night > 0.5) {
      ctx.fillStyle = '#071326'; ctx.fill();
      ctx.strokeStyle = `rgba(92,225,255,${(0.55 * night).toFixed(3)})`; ctx.lineWidth = 0.9; ctx.stroke();
    } else {
      const hg = ctx.createLinearGradient(0, -5 * k, 0, 5 * k);
      hg.addColorStop(0, col(246, 196, 36)); hg.addColorStop(0.5, col(255, 224, 96)); hg.addColorStop(1, col(218, 152, 22));
      ctx.fillStyle = hg; ctx.fill();
      ctx.strokeStyle = col(180, 118, 16, 0.7); ctx.lineWidth = 0.7; ctx.stroke();
    }
    // Kokpit ve kürekçi
    ctx.fillStyle = night > 0.5 ? '#030812' : col(58, 46, 40);
    ctx.beginPath(); ctx.ellipse(-1 * k, 0, 5.4 * k, 2.5 * k, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = night > 0.5 ? '#102442' : col(238, 128, 38);
    ctx.beginPath(); ctx.arc(-1.2 * k, 0, 2.6 * k, 0, TAU); ctx.fill();
    ctx.fillStyle = night > 0.5 ? '#040a16' : col(44, 34, 32);
    ctx.beginPath(); ctx.arc(0.3 * k, 0, 1.6 * k, 0, TAU); ctx.fill();
    // Çift palalı kürek
    const sw = Math.sin(o.ph) * 0.42;
    ctx.rotate(sw);
    ctx.strokeStyle = night > 0.5 ? 'rgba(120,185,240,0.45)' : col(66, 56, 60); ctx.lineWidth = 1.1;
    ctx.beginPath(); ctx.moveTo(0, -13 * k); ctx.lineTo(0, 13 * k); ctx.stroke();
    ctx.fillStyle = night > 0.5 ? 'rgba(92,225,255,0.65)' : col(224, 68, 54);
    ctx.beginPath(); ctx.ellipse(0, -13.5 * k, 1.5 * k, 3.3 * k, 0, 0, TAU); ctx.ellipse(0, 13.5 * k, 1.5 * k, 3.3 * k, 0, 0, TAU); ctx.fill();
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  /* ---------------- olta balıkçısı teknesi ---------------- */
  // Küçük ahşap tekne arada bir yer değiştirir, sonra durup olta atar: yem suya düşer, şamandıra sallanır, bir balık vurur, olta çekilir, balık sepete girer
  const HULLS = [['#e8e2d2', '#2f6db0'], ['#d9c7a0', '#b0382c'], ['#f0ece0', '#2f8a6a'], ['#c9a878', '#3a4a60']];
  function spawnBoat() {
    const at = spot((x, y) => depth(x, y) > 130 && boats.every(b => Math.hypot(b.x - x, b.y - y) > 220)); if (!at) return null;
    const hull = pick(HULLS);
    return { ...at, h: rand(0, TAU), hull, side: Math.random() < 0.5 ? 1 : -1, look: 120, trail: [], tt: 0, a: 0, ph: rand(0, 6), mode: 'fish', modeT: rand(8, 30), ft: rand(0, 4), bite: rand(7, 14), ripples: [], v: 0, hasFish: 0 };
  }
  function stepBoat(o, dt) {
    o.a = Math.min(1, o.a + dt * 0.5); o.ph += dt;
    o.modeT -= dt;
    if (o.modeT <= 0) { o.mode = o.mode === 'fish' ? 'move' : 'fish'; o.modeT = o.mode === 'fish' ? rand(40, 80) : rand(10, 22); if (o.mode === 'fish') { o.ft = 0; o.bite = rand(7, 14); } }
    o.v += ((o.mode === 'move' ? 6 : 0) - o.v) * Math.min(1, dt * 0.7);
    if (o.v > 0.3) { steer(o, dt, 120, Infinity, 0.12); o.x += Math.cos(o.h) * o.v * dt; o.y += Math.sin(o.h) * o.v * dt; }
    if (o.mode === 'fish') o.ft += dt; else o.ft = 0;
    if (o.v > 1 && (o.tt -= dt) <= 0) { o.tt = 0.25; o.trail.push({ x: o.x - Math.cos(o.h) * 24, y: o.y - Math.sin(o.h) * 24, a: 1 }); if (o.trail.length > 24) o.trail.shift(); }
    for (const p of o.trail) p.a -= dt * 0.35;
    while (o.trail.length && o.trail[0].a <= 0) o.trail.shift();
    for (const r of o.ripples) r.t += dt;
    o.ripples = o.ripples.filter(r => r.t < r.life);
    // oltanın evreleri: atış → bekleme (arada küçük halkalar) → ısırma → çekme → balık → yeniden atış
    const ph = o.ft, B = o.bite, T1 = 1.3, T2 = T1 + B, T3 = T2 + 1.6, T4 = T3 + 2.6, T5 = T4 + 1.6;
    o.stage = ph < T1 ? 'cast' : ph < T2 ? 'wait' : ph < T3 ? 'bite' : ph < T4 ? 'reel' : ph < T5 ? 'show' : 'recast';
    o.u = o.stage === 'cast' ? ph / T1 : o.stage === 'bite' ? (ph - T2) / 1.6 : o.stage === 'reel' ? (ph - T3) / 2.6 : o.stage === 'show' ? (ph - T4) / 1.6 : 0;
    if (o.stage === 'wait' && Math.random() < dt * 0.4) o.ripples.push({ t: 0, life: 2.2, r: 9 });
    if (o.stage === 'bite' && Math.random() < dt * 5) o.ripples.push({ t: 0, life: 1.6, r: 12 });
    if (o.stage === 'recast') { o.ft = 0; o.bite = rand(7, 14); }
  }
  function drawBoat(o) {
    ctx.globalAlpha = o.a;
    const c = Math.cos(o.h), s = Math.sin(o.h), L = (u, v) => ({ x: o.x + c * u - s * v, y: o.y + s * u + c * v }), sd = o.side;
    // yürürken köpük / gece yakamoz izi
    for (const p of o.trail) {
      ctx.fillStyle = night > 0.3 ? `rgba(56,189,248,${(p.a * 0.35 * night).toFixed(3)})` : `rgba(255,255,255,${(p.a * 0.26).toFixed(3)})`;
      ctx.beginPath(); ctx.ellipse(p.x, p.y, 3 + (1 - p.a) * 6, 2 + (1 - p.a) * 2, o.h, 0, TAU); ctx.fill();
    }
    // olta ucu ve şamandıra konumu (tekne çerçevesinde)
    const tip = L(-4, sd * 24), idle = o.mode !== 'fish', reach = 52 + (o.bite % 1) * 14;
    const bobFar = L(-12, sd * (24 + reach)), bobNear = tip;
    let bob = bobFar, bobDip = 0, line = true, fishUp = false;
    if (idle) { bob = L(-6, sd * 28); line = false; }
    else if (o.stage === 'cast') { const u = o.u, e = u * u * (3 - 2 * u); bob = { x: bobNear.x + (bobFar.x - bobNear.x) * e, y: bobNear.y + (bobFar.y - bobNear.y) * e - Math.sin(u * Math.PI) * 18 }; }
    else if (o.stage === 'bite') bobDip = Math.abs(Math.sin(o.u * Math.PI * 4)) * 0.8 + (o.u < 0.9 ? 0 : 0);
    else if (o.stage === 'reel') { const e = o.u * o.u * (3 - 2 * o.u); bob = { x: bobFar.x + (bobNear.x - bobFar.x) * e, y: bobFar.y + (bobNear.y - bobFar.y) * e }; bobDip = 0.6 * (1 - e); }
    else if (o.stage === 'show') { bob = { x: bobNear.x, y: bobNear.y + 7 }; fishUp = true; }
    // dalgacıklar ve şamandıranın suya vuruşu
    ctx.lineWidth = 0.8;
    for (const r of o.ripples) { const a = 1 - r.t / r.life; ctx.strokeStyle = night > 0.3 ? `rgba(92,225,255,${(0.65 * a).toFixed(3)})` : `rgba(240,252,255,${(0.5 * a).toFixed(3)})`; ctx.beginPath(); ctx.ellipse(bobFar.x, bobFar.y, r.r * (0.3 + r.t / r.life), r.r * 0.8 * (0.3 + r.t / r.life), o.h, 0, TAU); ctx.stroke(); }
    // gölge ve gövde
    ctx.save(); ctx.translate(o.x, o.y); ctx.rotate(o.h + Math.sin(o.ph * 1.3) * 0.015);
    const k = 0.78;
    ctx.fillStyle = 'rgba(4,28,44,0.2)'; ctx.beginPath(); ctx.ellipse(4, 6, 33 * k + 6, 9 * k + 3, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.moveTo(38 * k, 0); ctx.bezierCurveTo(26 * k, -10 * k, 4 * k, -11 * k, -26 * k, -10 * k); ctx.lineTo(-31 * k, -7 * k); ctx.lineTo(-31 * k, 7 * k); ctx.lineTo(-26 * k, 10 * k); ctx.bezierCurveTo(4 * k, 11 * k, 26 * k, 10 * k, 38 * k, 0); ctx.closePath();
    const g = ctx.createLinearGradient(0, -11, 0, 11); g.addColorStop(0, col(150, 104, 60)); g.addColorStop(0.5, col(194, 140, 84)); g.addColorStop(1, col(128, 86, 50)); ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = night > 0.5 ? col(120, 150, 190, 0.7) : o.hull[0]; ctx.lineWidth = 1.8; ctx.stroke();                                           // boyalı küpeşte
    ctx.strokeStyle = night > 0.5 ? col(60, 110, 175, 0.7) : o.hull[1]; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(33 * k, 0); ctx.bezierCurveTo(22 * k, -7.5 * k, 2 * k, -8.5 * k, -24 * k, -7.5 * k); ctx.stroke();
    ctx.strokeStyle = 'rgba(70,40,20,0.35)'; ctx.lineWidth = 0.7; for (let x = -22; x < 26; x += 5) { ctx.beginPath(); ctx.moveTo(x * k, -8 * k); ctx.lineTo(x * k, 8 * k); ctx.stroke(); }
    ctx.fillStyle = col(240, 236, 224); ctx.fillRect(-26 * k, -6 * k * -sd - (sd > 0 ? 0 : 0) - 6 * k, 0, 0);
    ctx.fillStyle = col(218, 214, 204); ctx.fillRect(-27 * k, -6 * k, 14 * k, 12 * k);                          // kıçta küçük kamara
    ctx.fillStyle = night > 0.5 ? col(60, 110, 175, 0.7) : o.hull[1]; ctx.fillRect(-27 * k, -6 * k, 14 * k, 2.2); ctx.fillRect(-27 * k, 6 * k - 2.2, 14 * k, 2.2);
    ctx.fillStyle = col(46, 118, 188); ctx.beginPath(); ctx.arc(8 * k, -sd * 3, 3.6, 0, TAU); ctx.fill();         // kova
    ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.beginPath(); ctx.arc(7 * k, -sd * 4, 1.4, 0, TAU); ctx.fill();
    // balıkçı: omuzlar, baş (hasır şapka), olta tutan kol
    const px = 2 * k, py = sd * 3 * k;
    ctx.fillStyle = col(236, 128, 36); ctx.beginPath(); ctx.ellipse(px, py, 4.8, 8.6 * k + 1, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = col(210, 150, 100); ctx.lineWidth = 2.3; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(px - 1, py + sd * 5); ctx.lineTo(-2, sd * 11.5 * k + sd * 5); ctx.stroke();
    ctx.fillStyle = col(214, 184, 128); ctx.beginPath(); ctx.arc(px + 0.6, py, 5.8, 0, TAU); ctx.fill(); ctx.strokeStyle = col(160, 128, 80); ctx.lineWidth = 0.7; ctx.stroke();
    ctx.fillStyle = col(236, 208, 160); ctx.beginPath(); ctx.arc(px + 0.6, py, 2.4, 0, TAU); ctx.fill();
    ctx.restore();
    // olta kamışı: kökten uca ince, uç yükü taşıyınca eğilir; kamış ve misina
    const hand = L(-2 * 0.78 - 1, sd * 11.5 * 0.78 + sd * 5);
    const bend = o.stage === 'bite' ? Math.sin(o.u * Math.PI * 6) * 3 : o.stage === 'reel' ? 3.5 : fishUp ? 4 : 0;
    const mid = { x: (hand.x + tip.x) / 2 + s * bend * -1 * sd * 0, y: (hand.y + tip.y) / 2 };
    const tipB = { x: tip.x + (-s) * -bend * sd * 0.4 + c * 0, y: tip.y + c * bend * 0.4 * sd };
    ctx.strokeStyle = col(64, 46, 30); ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(hand.x, hand.y); ctx.quadraticCurveTo(mid.x, mid.y + (idle ? 0 : bend * 0.3), tipB.x, tipB.y); ctx.stroke();
    if (!idle && line) {
      ctx.strokeStyle = 'rgba(245,250,255,0.55)'; ctx.lineWidth = 0.6;
      const sag = o.stage === 'wait' ? 0.1 : 0.3;
      ctx.beginPath(); ctx.moveTo(tipB.x, tipB.y); ctx.quadraticCurveTo((tipB.x + bob.x) / 2, (tipB.y + bob.y) / 2 + (bob.y > tipB.y ? 3 : -3) * (1 + sag * 6), bob.x, bob.y); ctx.stroke();
      if (fishUp) {                                                                                         // yakalanan balık misinanın ucunda sallanır
        const fx = tipB.x + Math.sin(o.ph * 12) * 1.5, fy = tipB.y + 8, fa = Math.PI / 2 + Math.sin(o.ph * 14) * 0.5;
        ctx.save(); ctx.translate(fx, fy); ctx.rotate(fa);
        ctx.fillStyle = col(210, 224, 232); ctx.beginPath(); ctx.moveTo(6, 0); ctx.quadraticCurveTo(0, -3, -4, -1.5); ctx.lineTo(-7, -3); ctx.lineTo(-7, 3); ctx.lineTo(-4, 1.5); ctx.quadraticCurveTo(0, 3, 6, 0); ctx.fill();
        ctx.fillStyle = col(70, 100, 130); ctx.beginPath(); ctx.moveTo(5, -0.5); ctx.quadraticCurveTo(0, -2.5, -4, -1.2); ctx.lineTo(-4, -0.2); ctx.quadraticCurveTo(0, -0.5, 5, -0.5); ctx.fill();
        ctx.restore();
      } else {
        const dip = bobDip * 3, bx = bob.x, by = bob.y;                                                      // şamandıra: kırmızı beyaz
        ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.beginPath(); ctx.arc(bx, by, 2.6 - dip * 0.35, 0, TAU); ctx.fill();
        ctx.fillStyle = '#d63a2e'; ctx.beginPath(); ctx.arc(bx, by, 1.6 - dip * 0.3, 0, TAU); ctx.fill();
        if (o.stage === 'bite') { ctx.strokeStyle = 'rgba(240,252,255,0.6)'; ctx.lineWidth = 0.7; ctx.beginPath(); ctx.arc(bx, by, 4 + o.u * 6, 0, TAU); ctx.stroke(); }
        if (o.stage === 'reel') { ctx.fillStyle = col(150, 170, 186, 0.5); ctx.beginPath(); ctx.ellipse(bx + c * 3, by + s * 3, 4, 1.8, o.h + 1.3, 0, TAU); ctx.fill(); }   // suyun altındaki balığın gölgesi
      }
    }
    ctx.globalAlpha = 1;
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
    beach: { octopus: [0, 0, 1, 1], shark: [0, 0, 1, 1], whale: [0, 0, 0, 0], manta: [0, 0, 1, 1], jelly: [0, 3, 7, 11], boat: [0, 0, 1, 2], kayak: [0, 1, 1, 2], plane: [0, 0, 0, 0], cloud: [0, 1, 2, 3],
             schools: [[], ['sardine', 'tuna'], ['sardine', 'sardine', 'tuna', 'silver', 'sardine'], ['sardine', 'sardine', 'tuna', 'silver', 'sardine', 'tuna', 'silver', 'sardine', 'sardine']] },
    maldives: { octopus: [0, 0, 0, 0], shark: [0, 0, 0, 0], whale: [0, 0, 0, 0], manta: [0, 1, 1, 2], jelly: [0, 3, 7, 11], boat: [0, 1, 1, 2], kayak: [0, 1, 2, 3], plane: [0, 0, 1, 1], cloud: [0, 1, 3, 4],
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
    syncList(jellies, p.jelly[L], spawnJelly); syncList(boats, p.boat[L], spawnBoat); syncList(kayaks, p.kayak[L], spawnKayak);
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
    octopi = octopi.filter(o => !bad(o, 150)); sharks = sharks.filter(o => !bad(o, 130)); whales = whales.filter(o => !bad(o, 60)); mantas = mantas.filter(o => !bad(o, 120));
    boats = boats.filter(o => !bad(o, 30)); kayaks = kayaks.filter(o => !bad(o, 25)); jellies = jellies.filter(o => !bad(o, 8)); schools = schools.filter(o => !bad(o, 20));
  }

  function drawRipples() {
    for (const rp of ripples) {
      if (night > 0.05) {
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = `rgba(92,225,255,${(rp.a * 1.15 * night).toFixed(3)})`;
        ctx.lineWidth = 2.0; ctx.beginPath(); ctx.arc(rp.x, rp.y, rp.r, 0, TAU); ctx.stroke();
        ctx.strokeStyle = `rgba(29,111,232,${(rp.a * 0.65 * night).toFixed(3)})`;
        ctx.lineWidth = 5.0; ctx.beginPath(); ctx.arc(rp.x, rp.y, rp.r, 0, TAU); ctx.stroke();
        ctx.restore();
      } else {
        ctx.strokeStyle = `rgba(235,250,255,${rp.a.toFixed(3)})`;
        ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.arc(rp.x, rp.y, rp.r, 0, TAU); ctx.stroke();
      }
    }
  }

  const api = {
    init(c) {
      cfg = c; document.body.appendChild(cv); mirrorFilter();
      const prev = document.getElementById('ghosts'); if (prev) cv.style.zIndex = 1;
      this.resize();
    },
    resize() { if (!cfg) return; const [w, h, scale] = cfg.size(); W = w; H = h; S = scale || 1; cv.width = Math.round(W * S); cv.height = Math.round(H * S); },
    setLively(n) { lively = n; sync(); },
    reset() { sharks = []; octopi = []; whales = []; mantas = []; schools = []; jellies = []; boats = []; kayaks = []; ripples = []; plane = null; sync(); },
    pointer(x, y, clicked) {
      if (!cfg) return;
      ptr.x = x; ptr.y = y; ptr.until = T + 1.8;
      if (depth(x, y) > 5 && (clicked || T - ptr.lastRip > 0.28) && ripples.length < 24) {
        ptr.lastRip = T;
        ripples.push({ x, y, r: 4, a: clicked ? 0.55 : 0.3, maxR: clicked ? 44 : 26 });
      }
    },
    frame(dt, nightK, drawOnly) {
      if (!cfg) return;
      night = nightK || 0;
      if (!drawOnly) {
        T += dt; syncT = (syncT || 0) + dt;
        if (syncT > 4) { syncT = 0; health(); sync(); }
        octopi.forEach(o => stepOctopus(o, dt)); sharks.forEach(o => stepShark(o, dt)); whales.forEach(o => stepWhale(o, dt)); mantas.forEach(o => stepManta(o, dt));
        schools.forEach(o => stepSchool(o, dt)); jellies.forEach(o => stepJelly(o, dt)); boats.forEach(o => stepBoat(o, dt)); kayaks.forEach(o => stepKayak(o, dt));
        for (let i = ripples.length - 1; i >= 0; i--) {
          const rp = ripples[i]; rp.r += dt * 34; rp.a -= dt * 0.42;
          if (rp.a <= 0 || rp.r > rp.maxR) ripples.splice(i, 1);
        }
        if ((PLAN[cfg.theme] || PLAN.beach).plane[clamp(lively, 0, 3)]) stepPlane(dt);
      }
      ctx.setTransform(S, 0, 0, S, 0, 0); ctx.clearRect(0, 0, W, H);
      jellies.forEach(drawJelly); schools.forEach(drawSchool);
      octopi.forEach(drawOctopus); whales.forEach(drawWhale); sharks.forEach(drawShark); mantas.forEach(drawManta);
      shimmer();                                  // suyun ışığı yalnız suyun altındaki canlılara düşer
      absorb = 0; shadowK = 1;
      drawRipples();
      drawClouds(drawOnly ? 0 : dt);
      kayaks.forEach(drawKayak);
      boats.forEach(drawBoat);
      drawPlane();
    }
  };
  let syncT = 0;
  window.__ol = () => ({ shark: sharks.map(o => [o.x | 0, o.y | 0]), oct: octopi.map(o => [o.x | 0, o.y | 0]), boat: boats.map(o => [o.x | 0, o.y | 0, o.stage]), kayak: kayaks.map(o => [o.x | 0, o.y | 0]), land: schools.reduce((n, o) => n + o.fish.filter(f => depth(f.x, f.y) < 0).length, 0) });   // deneme için
  // Tehdit listesi: köpek balığı ve yunus değil, yalnız köpek balıkları sürüleri ürkütür (balina köpekbalığı zararsız)
  window.OceanLife = api;
})();
