/* Orman hayvanları (yandan görünüm, ormanın resim diliyle uyumlu): geyik sürüsü (boğa, dişiler, yavru), tavşan, tilki, kirpi, baykuş.
   Sayfa verir: ForestLife.init({ ground(x,y) → bölge uzaklığı (negatif = açıklık içi), size() → [W,H,scale], icons() → dikdörtgenler, taskbar }),
   setLively(n), reset(), frame(dt, nightK, drawOnly). Hayvanlar açıklıkta (simgelerin çevresindeki açık alan) gezinir. */
(() => {
  'use strict';
  const TAU = Math.PI * 2, rand = (a, b) => a + Math.random() * (b - a), pick = l => l[Math.floor(Math.random() * l.length)];
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const cv = document.createElement('canvas');
  cv.style.cssText = 'position:fixed;left:0;top:0;width:100%;height:100%;pointer-events:none;z-index:2';
  const ctx = cv.getContext('2d');
  let cfg = null, W = 1920, H = 1080, S = 1, lively = 2, night = 0, T = 0, animals = [];
  const PLAN = { deer: [0, 3, 5, 8], rabbit: [0, 2, 4, 7], fox: [0, 0, 1, 2], hog: [0, 1, 2, 3], owl: [0, 0, 1, 1] };
  const maxY = () => H - (cfg.taskbar || 48);
  const clearOfIcons = (x, y, pad = 18) => cfg.icons().every(ic => x < ic.x - pad || x > ic.x + ic.w + pad || y < ic.y - 10 || y > ic.y + ic.h + 40);
  // Hayvanın durabileceği yer: açıklık içi (zemin < 10), simge dışı, ekran içi
  const okSpot = (x, y, lo = -9999, hi = 12) => x > 30 && x < W - 30 && y > 50 && y < maxY() - 12 && cfg.ground(x, y) < hi && cfg.ground(x, y) > lo && clearOfIcons(x, y);
  function findSpot(near, r, lo, hi) {
    for (let i = 0; i < 160; i++) {
      const x = near ? near.x + rand(-r, r) : rand(30, W - 30), y = near ? near.y + rand(-r * 0.6, r * 0.6) : rand(50, maxY() - 12);
      if (okSpot(x, y, lo, hi)) return { x, y };
    }
    return null;
  }
  const col = (r, g, b, a = 1) => { const k = 1 - 0.55 * night; return `rgba(${Math.round(r * k)},${Math.round(g * k)},${Math.round(b * (k + 0.1 * night))},${a})`; };
  function mirrorFilter() {
    const art = document.getElementById('art'); if (!art) return;
    const sync = () => { cv.style.filter = art.style.filter; cv.style.transition = art.style.transition; };
    new MutationObserver(sync).observe(art, { attributes: true, attributeFilter: ['style'] }); sync();
  }

  /* ---- bacak ve gövde çizimi (yan görünüm; yerel koordinat: ayak tabanı 0, yukarı eksi, yüz sağa) ---- */
  function leg(x0, y0, len, swing, lift, w, c1, c2) {      // iki parçalı bacak: kalça → diz → toynak
    const up = len * 0.52, lo = len * 0.52;
    const kx = x0 + Math.sin(swing) * up, ky = y0 + Math.cos(swing) * up;
    const a2 = swing * 0.5 - lift * 1.2, fx = kx + Math.sin(a2) * lo, fy = Math.min(0, ky + Math.cos(a2) * lo - lift * 6);
    ctx.lineCap = 'round'; ctx.strokeStyle = c1; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(kx, ky); ctx.stroke();
    ctx.strokeStyle = c2; ctx.lineWidth = w * 0.78; ctx.beginPath(); ctx.moveTo(kx, ky); ctx.lineTo(fx, fy); ctx.stroke();
    ctx.fillStyle = col(40, 30, 24); ctx.beginPath(); ctx.ellipse(fx + 0.8, fy, w * 0.55, w * 0.38, 0, 0, TAU); ctx.fill();
  }
  function shadowEllipse(rx, ry) { ctx.fillStyle = 'rgba(20,34,20,0.22)'; ctx.beginPath(); ctx.ellipse(-2, 1, rx, ry, 0, 0, TAU); ctx.fill(); }

  /* ---------------- geyik ---------------- */
  function drawDeer(o) {
    const sc = o.sc, ph = o.ph, walk = o.state === 'walk' ? 1 : o.state === 'run' ? 1.8 : 0, sw = walk * 0.45 * (o.state === 'run' ? 1.5 : 1);
    ctx.save(); ctx.translate(o.x, o.y); ctx.scale(o.face * sc, sc);
    shadowEllipse(30, 5);
    const body = o.stag ? [138, 94, 52] : [168, 118, 66], belly = [226, 202, 164], dark = [100, 66, 36];
    const bob = walk ? Math.abs(Math.sin(ph)) * -1.4 : 0;
    ctx.translate(0, bob);
    // uzak bacaklar (koyu), sonra gövde, sonra yakın bacaklar
    const yb = -22, hx = -17, fx = 15, L = 30;
    leg(hx + 2, yb, L, -Math.sin(ph) * sw, Math.max(0, Math.cos(ph)) * walk, 3.4, col(...dark), col(...dark));
    leg(fx + 2, yb, L, Math.sin(ph) * sw, Math.max(0, -Math.cos(ph)) * walk, 3.2, col(...dark), col(...dark));
    // kuyruk
    ctx.fillStyle = col(236, 226, 206); ctx.beginPath(); ctx.ellipse(-26, -36, 3.4, 5.2, -0.5, 0, TAU); ctx.fill();
    // gövde
    const g = ctx.createLinearGradient(0, -48, 0, -20); g.addColorStop(0, col(...body)); g.addColorStop(0.65, col(...body)); g.addColorStop(1, col(...belly));
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-26, -34);
    ctx.bezierCurveTo(-27, -46, -8, -50, 10, -48); ctx.bezierCurveTo(22, -47, 26, -40, 24, -32); ctx.bezierCurveTo(22, -22, 10, -19, 0, -19); ctx.bezierCurveTo(-14, -19, -26, -22, -26, -34); ctx.fill();
    if (o.fawn) { ctx.fillStyle = col(250, 240, 220, 0.9); for (let i = 0; i < 11; i++) { ctx.beginPath(); ctx.arc(-20 + (i % 6) * 8 + (i > 5 ? 4 : 0), -42 + Math.floor(i / 6) * 7, 1.4, 0, TAU); ctx.fill(); } }
    // boyun ve baş (otlarken eğilir, tetikteyken kalkar)
    const head = o.head;   // 0 otlama, 1 dik
    const nx0 = 18, ny0 = -42, nx1 = 28 + 4 * head, ny1 = -50 - 20 * head + (1 - head) * 36, hx0 = nx1 + 6, hy0 = ny1 - 2 + (1 - head) * 4;
    ctx.strokeStyle = col(...body); ctx.lineWidth = 9; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(nx0, ny0); ctx.lineTo(nx1, ny1); ctx.stroke();
    ctx.lineWidth = 6.5; ctx.beginPath(); ctx.moveTo(nx1 - 3, ny1 + 1); ctx.lineTo(nx1 + 1, ny1); ctx.stroke();
    ctx.save(); ctx.translate(hx0, hy0); ctx.rotate(0.35 + (1 - head) * 0.9);
    ctx.fillStyle = col(...body); ctx.beginPath(); ctx.ellipse(0, 0, 8.5, 4.6, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(7, 1.2, 4.6, 3.1, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = col(30, 22, 18); ctx.beginPath(); ctx.arc(11, 0.6, 1.5, 0, TAU); ctx.fill();   // burun
    ctx.fillStyle = col(20, 14, 12); ctx.beginPath(); ctx.arc(2.4, -1.2, 1.1, 0, TAU); ctx.fill();   // göz
    ctx.fillStyle = col(...body); ctx.beginPath(); ctx.ellipse(-3, -4.4, 2.2, 4.8 + Math.sin(T * 3 + o.seed) * 0.4 * head, -0.5 + o.ear, 0, TAU); ctx.fill();   // kulak
    ctx.fillStyle = col(226, 190, 170); ctx.beginPath(); ctx.ellipse(-3, -4.4, 1.1, 3.4, -0.5 + o.ear, 0, TAU); ctx.fill();
    if (o.stag) {                                         // boynuzlar: iki dallı
      ctx.strokeStyle = col(206, 186, 150); ctx.lineWidth = 1.7;
      ctx.beginPath(); ctx.moveTo(-1, -5); ctx.lineTo(-6, -17); ctx.moveTo(-3.4, -10); ctx.lineTo(1, -16); ctx.moveTo(-5, -14); ctx.lineTo(-11, -18); ctx.moveTo(-6, -17); ctx.lineTo(-5, -24); ctx.stroke();
    }
    ctx.restore();
    // yakın bacaklar (açık)
    leg(hx - 3, yb, L, Math.sin(ph) * sw, Math.max(0, -Math.cos(ph)) * walk, 3.8, col(...body), col(...dark));
    leg(fx - 3, yb, L, -Math.sin(ph) * sw, Math.max(0, Math.cos(ph)) * walk, 3.6, col(...body), col(...dark));
    ctx.restore();
  }
  /* ---------------- tavşan ---------------- */
  function drawRabbit(o) {
    const sc = o.sc, hop = o.state === 'hop' ? Math.sin(o.u * Math.PI) : 0, stretch = o.state === 'hop' ? 1 + 0.18 * hop : 1;
    ctx.save(); ctx.translate(o.x, o.y); ctx.scale(o.face * sc, sc);
    ctx.fillStyle = 'rgba(20,34,20,0.2)'; ctx.beginPath(); ctx.ellipse(0, 1, 9 - hop * 2, 2.4, 0, 0, TAU); ctx.fill();
    ctx.translate(0, -hop * 14);
    const c = o.c;
    ctx.fillStyle = col(...c); ctx.beginPath(); ctx.ellipse(-1, -8, 9 * stretch, 6.4 / Math.sqrt(stretch), -0.1 * hop, 0, TAU); ctx.fill();   // gövde
    ctx.beginPath(); ctx.ellipse(8, -12, 4.6, 4, 0, 0, TAU); ctx.fill();                                                                         // baş
    const ear = o.alert ? 0.1 : 0.5;
    for (const k of [0, 1]) { ctx.save(); ctx.translate(7 + k * 1.6, -15); ctx.rotate(-0.3 - ear + k * 0.35); ctx.fillStyle = col(...c); ctx.beginPath(); ctx.ellipse(0, -5, 1.9, 6.4, 0, 0, TAU); ctx.fill(); ctx.fillStyle = col(236, 180, 176); ctx.beginPath(); ctx.ellipse(0, -5, 0.9, 4.6, 0, 0, TAU); ctx.fill(); ctx.restore(); }
    ctx.fillStyle = col(244, 240, 232); ctx.beginPath(); ctx.arc(-10, -9, 2.8, 0, TAU); ctx.fill();   // pamuk kuyruk
    ctx.fillStyle = col(20, 14, 12); ctx.beginPath(); ctx.arc(10, -13, 0.9, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.arc(12.6, -11.4, 0.8, 0, TAU); ctx.fill();
    ctx.strokeStyle = col(...c.map(v => v * 0.8)); ctx.lineWidth = 2.6; ctx.lineCap = 'round';        // arka ve ön bacaklar
    ctx.beginPath(); ctx.moveTo(-5, -5); ctx.lineTo(-7 - hop * 3, -1); ctx.lineTo(-2 + hop * 4, -0.6 + hop * -2); ctx.moveTo(5, -6); ctx.lineTo(8 + hop * 2, -1); ctx.stroke();
    ctx.restore();
  }
  /* ---------------- tilki ---------------- */
  function drawFox(o) {
    const sc = o.sc, walk = o.state === 'walk' ? 1 : 0, ph = o.ph, sw = 0.55 * walk;
    ctx.save(); ctx.translate(o.x, o.y); ctx.scale(o.face * sc, sc);
    shadowEllipse(26, 4.4);
    const bob = walk ? Math.abs(Math.sin(ph)) * -1.1 : 0; ctx.translate(0, bob);
    const body = [214, 108, 38], dark = [58, 40, 34], yb = -17, L = 20;
    leg(-13, yb, L, -Math.sin(ph) * sw, Math.max(0, Math.cos(ph)) * walk, 2.8, col(...dark), col(...dark));
    leg(11, yb, L, Math.sin(ph) * sw, Math.max(0, -Math.cos(ph)) * walk, 2.8, col(...dark), col(...dark));
    // kuyruk: gür, uçta beyaz
    ctx.save(); ctx.translate(-19, -24); ctx.rotate(0.3 + Math.sin(ph * 0.5) * 0.1 * walk);
    ctx.fillStyle = col(...body); ctx.beginPath(); ctx.moveTo(0, 0); ctx.bezierCurveTo(-12, -10, -26, -6, -30, 4); ctx.bezierCurveTo(-20, 5, -8, 7, 0, 3); ctx.fill();
    ctx.fillStyle = col(246, 240, 230); ctx.beginPath(); ctx.moveTo(-23, -7); ctx.bezierCurveTo(-27, -4, -30, 0, -30, 4); ctx.bezierCurveTo(-26, 5, -22, 5, -20, 4); ctx.fill(); ctx.restore();
    ctx.fillStyle = col(...body); ctx.beginPath(); ctx.moveTo(-20, -24); ctx.bezierCurveTo(-18, -34, -2, -36, 10, -32); ctx.bezierCurveTo(16, -30, 18, -22, 12, -17); ctx.bezierCurveTo(2, -13, -16, -14, -20, -24); ctx.fill();
    ctx.fillStyle = col(244, 232, 214); ctx.beginPath(); ctx.ellipse(6, -17, 9, 3.2, 0, 0, TAU); ctx.fill();            // göğüs / karın açık
    ctx.fillStyle = col(...body); ctx.beginPath(); ctx.ellipse(18, -32, 6.6, 4.8, 0.15, 0, TAU); ctx.fill();            // baş
    ctx.beginPath(); ctx.moveTo(22, -35); ctx.lineTo(30, -31); ctx.lineTo(23, -28); ctx.fill();                          // burun
    ctx.fillStyle = col(244, 232, 214); ctx.beginPath(); ctx.ellipse(21, -29.5, 5, 2.2, 0.2, 0, TAU); ctx.fill();
    ctx.fillStyle = col(...dark); ctx.beginPath(); ctx.arc(29.5, -31, 1.3, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.arc(19.5, -33.6, 0.9, 0, TAU); ctx.fill();
    ctx.fillStyle = col(...body); ctx.beginPath(); ctx.moveTo(13, -36); ctx.lineTo(14.6, -45); ctx.lineTo(19, -37); ctx.fill();   // kulak
    ctx.fillStyle = col(...dark); ctx.beginPath(); ctx.moveTo(14.4, -40); ctx.lineTo(14.9, -44.4); ctx.lineTo(17, -39.5); ctx.fill();
    leg(-15, yb, L, Math.sin(ph) * sw, Math.max(0, -Math.cos(ph)) * walk, 3, col(...body), col(...dark));
    leg(9, yb, L, -Math.sin(ph) * sw, Math.max(0, Math.cos(ph)) * walk, 3, col(...body), col(...dark));
    ctx.restore();
  }
  /* ---------------- kirpi ---------------- */
  function drawHog(o) {
    const sc = o.sc; ctx.save(); ctx.translate(o.x, o.y); ctx.scale(o.face * sc, sc);
    ctx.fillStyle = 'rgba(20,34,20,0.22)'; ctx.beginPath(); ctx.ellipse(0, 1, 11, 2.6, 0, 0, TAU); ctx.fill();
    const step = o.state === 'walk' ? Math.sin(o.ph) : 0;
    ctx.fillStyle = col(86, 62, 44); for (const x of [-5, 3]) { ctx.beginPath(); ctx.ellipse(x + step * 2 * (x < 0 ? -1 : 1), -1.2, 1.9, 1.3, 0, 0, TAU); ctx.fill(); }
    ctx.fillStyle = col(204, 170, 130); ctx.beginPath(); ctx.ellipse(9, -5, 5.2, 3.4, 0.1, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.arc(14, -4.4, 1.2, 0, TAU); ctx.fillStyle = col(30, 22, 18); ctx.fill();   // burun
    ctx.fillStyle = col(20, 14, 12); ctx.beginPath(); ctx.arc(11, -6.4, 0.8, 0, TAU); ctx.fill();
    ctx.fillStyle = col(98, 74, 52); ctx.beginPath(); ctx.ellipse(-2, -7, 10.5, 7.4, 0, 0, TAU); ctx.fill();    // dikenli sırt
    ctx.strokeStyle = col(58, 42, 30); ctx.lineWidth = 1; ctx.beginPath();
    for (let i = 0; i < 22; i++) { const a = Math.PI + i / 21 * Math.PI * 1.15 - 0.15; ctx.moveTo(-2 + Math.cos(a) * 8, -7 + Math.sin(a) * 5.4); ctx.lineTo(-2 + Math.cos(a) * 12.5, -7 + Math.sin(a) * 9); }
    ctx.stroke(); ctx.strokeStyle = col(176, 150, 112, 0.8); ctx.beginPath();
    for (let i = 0; i < 11; i++) { const a = Math.PI + (i + 0.5) / 11 * Math.PI * 1.15 - 0.1; ctx.moveTo(-2 + Math.cos(a) * 9, -7 + Math.sin(a) * 6); ctx.lineTo(-2 + Math.cos(a) * 12.2, -7 + Math.sin(a) * 8.6); }
    ctx.stroke(); ctx.restore();
  }
  /* ---------------- baykuş (ağaç dalında; geceleri başını çevirir) ---------------- */
  function drawOwl(o) {
    ctx.save(); ctx.translate(o.x, o.y); ctx.scale(o.sc, o.sc);
    ctx.fillStyle = col(112, 84, 56); ctx.beginPath(); ctx.ellipse(0, -14, 9, 13, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = col(214, 190, 150); ctx.beginPath(); ctx.ellipse(0, -11, 6, 9, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = col(98, 72, 48); ctx.beginPath(); ctx.arc(0, -25, 8.5, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-8, -29); ctx.lineTo(-6, -36); ctx.lineTo(-2, -31); ctx.moveTo(8, -29); ctx.lineTo(6, -36); ctx.lineTo(2, -31); ctx.fill();
    const look = Math.sin(T * 0.4 + o.seed) * 2, blink = (Math.sin(T * 0.9 + o.seed) > 0.97) ? 0.15 : 1;
    for (const x of [-3.6, 3.6]) { ctx.fillStyle = col(250, 232, 150); ctx.beginPath(); ctx.ellipse(x, -25, 3.2, 3.2 * blink, 0, 0, TAU); ctx.fill(); ctx.fillStyle = col(20, 14, 10); ctx.beginPath(); ctx.ellipse(x + look * 0.4, -25, 1.4, 1.4 * blink, 0, 0, TAU); ctx.fill(); }
    ctx.fillStyle = col(226, 160, 60); ctx.beginPath(); ctx.moveTo(-1.6, -23); ctx.lineTo(1.6, -23); ctx.lineTo(0, -19.4); ctx.fill();
    ctx.restore();
  }

  /* ---------------- davranış ---------------- */
  const ZOOM = 1.3;                                          // hayvanlar ağaçlara göre okunaklı olsun
  function make(kind, at, extra) { const o = { kind, x: at.x, y: at.y, face: Math.random() < 0.5 ? -1 : 1, state: 'idle', t: rand(1, 4), ph: rand(0, 6), a: 0, seed: Math.random() * 100, head: 0, ear: 0, sc: 1, u: 0, ...extra }; o.sc *= ZOOM; return o; }
  function findSpotApart(near, r, d) {                       // sürü üyeleri birbirinden en az d px uzakta doğar
    for (let i = 0; i < 160; i++) { const p = findSpot(near, r, -9999, 4); if (p && animals.every(m => Math.hypot(m.x - p.x, m.y - p.y) > d)) return p; }
    return findSpot(near, r, -9999, 4);
  }
  function spawn(kind, herd, idx) {
    if (kind === 'deer') {
      const at = herd ? findSpotApart(herd, 130, 46) : findSpot(null, 0, -9999, 4); if (!at) return null;
      return make('deer', at, { stag: idx === 0 && (herd ? herd.stagWanted : true), fawn: idx === 3, sc: idx === 3 ? 0.62 : idx === 0 ? 1.12 : 1, herdId: herd ? herd.herdId : (nextHerd++), state: 'graze', head: 0 });
    }
    const at = findSpot(null, 0, -9999, kind === 'owl' ? 40 : 6); if (!at) return null;
    if (kind === 'rabbit') return make('rabbit', at, { sc: rand(0.9, 1.1), c: pick([[196, 166, 126], [168, 140, 108], [210, 196, 176]]) });
    if (kind === 'fox') return make('fox', at, { sc: 1.0 });
    if (kind === 'hog') return make('hog', at, { sc: 1.0 });
    return null;
  }
  let nextHerd = 1;
  function walkTo(o, to, speed, dt) {
    const dx = to.x - o.x, dy = to.y - o.y, d = Math.hypot(dx, dy);
    if (d < 3) return true;
    const nx = o.x + dx / d * speed * dt, ny = o.y + dy / d * speed * dt;
    if (!okSpot(nx, ny, -9999, 14)) return true;       // engel ya da açıklık sınırı: dur
    o.x = nx; o.y = ny; if (Math.abs(dx) > 2) o.face = dx > 0 ? 1 : -1; return false;
  }
  function step(o, dt) {
    o.a = Math.min(1, o.a + dt * 1.2);
    if (!okSpot(o.x, o.y, -9999, 22) && o.kind !== 'owl' && o.state !== 'hop') { o.dead = true; return; }     // altına simge geldi / açıklık kaydı: yeniden doğar
    o.t -= dt;
    if (o.kind === 'deer') {
      const herd = animals.filter(m => m.kind === 'deer' && m.herdId === o.herdId);
      const lead = herd[0];
      o.ear = Math.sin(T * 2 + o.seed) * 0.15;
      if (o.state === 'graze') {
        o.head += (0 - o.head) * Math.min(1, dt * 3); o.ph += dt * 0.5;
        if (o.t <= 0) { const r = Math.random(); if (r < 0.25) { o.state = 'alert'; o.t = rand(1.5, 3); } else { o.state = 'walk'; o.t = rand(3, 7); o.goal = o === lead ? findSpot(o, 140, -9999, 4) : (lead ? { x: lead.x + rand(-50, 50), y: lead.y + rand(-22, 22) } : null); } }
      } else if (o.state === 'alert') {
        o.head += (1 - o.head) * Math.min(1, dt * 4);
        if (o.t <= 0) { o.state = 'graze'; o.t = rand(5, 11); }
      } else if (o.state === 'walk' || o.state === 'run') {
        o.head += (0.55 - o.head) * Math.min(1, dt * 2);
        const sp = o.state === 'run' ? 62 : 17; o.ph += dt * (o.state === 'run' ? 10 : 4.2);
        const done = !o.goal || walkTo(o, o.goal, sp, dt);
        if (done || o.t <= 0) { o.state = 'graze'; o.t = rand(5, 11); }
      }
    } else if (o.kind === 'rabbit') {
      o.alert = o.state === 'idle' && Math.sin(T * 0.7 + o.seed) > 0.4;
      if (o.state === 'idle') { if (o.t <= 0) { o.goal = findSpot(o, 90, -9999, 6); if (o.goal) { o.state = 'hop'; o.u = 0; o.fx = o.x; o.fy = o.y; o.hops = 2 + Math.floor(Math.random() * 3); o.face = o.goal.x > o.x ? 1 : -1; } else o.t = 3; } }
      else {
        o.u += dt * 4.2;
        const e = Math.min(1, o.u); o.x = o.fx + (o.goal.x - o.fx) * ((o.hopI || 0) + e) / o.hops; o.y = o.fy + (o.goal.y - o.fy) * ((o.hopI || 0) + e) / o.hops;
        if (o.u >= 1) { o.u = 0; o.hopI = (o.hopI || 0) + 1; if (o.hopI >= o.hops) { o.state = 'idle'; o.hopI = 0; o.t = rand(2.5, 8); } }
      }
    } else if (o.kind === 'fox' || o.kind === 'hog') {
      const fox = o.kind === 'fox', sp = fox ? 26 : 7;
      if (o.state === 'idle') { if (o.t <= 0) { o.goal = findSpot(o, fox ? 220 : 80, -9999, 6); if (o.goal) { o.state = 'walk'; o.t = rand(5, 12); } else o.t = 3; } }
      else { o.ph += dt * (fox ? 7 : 5); if (walkTo(o, o.goal, sp, dt) || o.t <= 0) { o.state = 'idle'; o.t = rand(fox ? 4 : 5, fox ? 10 : 14); } }
    } else if (o.kind === 'owl') { /* yerinde */ }
  }

  function sync() {
    if (!cfg) return;
    const L = clamp(lively, 0, 3);
    for (const k of ['deer', 'rabbit', 'fox', 'hog', 'owl']) {
      const want = PLAN[k][L], have = animals.filter(a => a.kind === k);
      if (k === 'deer') {                                              // sürü: ilk hayvan boğa/öncü; dişiler ve yavru ona eşlik eder
        let herd = have; const n = want;
        while (herd.length > n) { const x = herd.pop(); animals.splice(animals.indexOf(x), 1); }
        while (herd.length < n) {
          const lead = herd[0], a = spawn('deer', lead ? { x: lead.x, y: lead.y, herdId: lead.herdId, stagWanted: true } : null, !herd.some(d => d.stag) ? 0 : herd.length > 2 && !herd.some(d => d.fawn) ? 3 : 1);   // eksilen hangisiyse o gelir
          if (!a) break; animals.push(a); herd.push(a);
        }
        continue;
      }
      for (let i = have.length; i > want; i--) animals.splice(animals.indexOf(have[i - 1]), 1);
      for (let i = have.length, tries = 0; i < want && tries < 10; i++, tries++) { const a = spawn(k); if (!a) break; animals.push(a); }
    }
  }
  function drawOne(o) {
    ctx.globalAlpha = o.kind === 'owl' ? o.a * clamp((night - 0.25) * 2, 0, 1) : o.a;
    if (o.kind === 'deer') drawDeer(o); else if (o.kind === 'rabbit') drawRabbit(o); else if (o.kind === 'fox') drawFox(o); else if (o.kind === 'hog') drawHog(o); else drawOwl(o);
    ctx.globalAlpha = 1;
  }
  const api = {
    init(c) { cfg = c; document.body.appendChild(cv); mirrorFilter(); this.resize(); },
    resize() { if (!cfg) return; const [w, h, sc] = cfg.size(); W = w; H = h; S = sc || 1; cv.width = Math.round(W * S); cv.height = Math.round(H * S); },
    setLively(n) { lively = n; sync(); },
    reset() { animals = []; sync(); },
    pointer(x, y, clicked) {
      if (!cfg) return;
      for (const o of animals) {
        const d = Math.hypot(o.x - x, o.y - y);
        if (d > (clicked ? 140 : 80)) continue;
        if (o.kind === 'deer' && o.state === 'graze') { o.state = 'alert'; o.t = rand(1.5, 3); }
        else if (o.kind === 'rabbit' && o.state === 'idle' && clicked) {
          o.goal = findSpot(o, 110, -9999, 6);
          if (o.goal) { o.state = 'hop'; o.u = 0; o.fx = o.x; o.fy = o.y; o.hops = 2 + Math.floor(Math.random() * 2); o.face = o.goal.x > o.x ? 1 : -1; }
        }
      }
    },
    frame(dt, nightK, drawOnly) {
      if (!cfg) return;
      night = nightK || 0;
      if (!drawOnly) {
        T += dt; syncT += dt;
        for (const o of animals) step(o, dt);
        if (animals.some(o => o.dead) || syncT > 3) { animals = animals.filter(o => !o.dead); syncT = 0; sync(); }
      }
      ctx.setTransform(S, 0, 0, S, 0, 0); ctx.clearRect(0, 0, W, H);
      for (const o of animals.slice().sort((a, b) => a.y - b.y)) drawOne(o);
    }
  };
  let syncT = 0;
  window.ForestLife = api;
})();
