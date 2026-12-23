// Sincap, panda ve kirpinin ortak iskeleti: boru biçimli gövde, iki eklemli bacaklar, tüy taramaları, gözler ve ortak duruşlar.
// pixel.js'in üstüne kurulur (export.mjs ikisini de canlınınkinden önce yükler). Hücre 96×96 mantıksal birim, canlı sağa bakar, zemin y=88.

const GY = 88;
const vadd = (a, b) => [a[0] + b[0], a[1] + b[1]], vsub = (a, b) => [a[0] - b[0], a[1] - b[1]], vmul = (a, k) => [a[0] * k, a[1] * k];
const vlen = a => Math.hypot(a[0], a[1]), vnorm = a => vmul(a, 1 / (vlen(a) || 1)), vmix = (a, b, k) => a.map((v, i) => lerp(v, b[i], k));
const vrot = (a, r) => [a[0] * cos(r) - a[1] * sin(r), a[0] * sin(r) + a[1] * cos(r)];
const wob = (t, n = 1, ph = 0) => sin((t * n + ph) * TAU);

// ---- Boru: [x, y, üst yarıçap, alt yarıçap] düğümlerinden geçen kapalı dış çizgi ----
function sides(nodes) {
  const n = nodes.length;
  return nodes.map((q, i) => {
    const d = vnorm(vsub(nodes[Math.min(n - 1, i + 1)], nodes[Math.max(0, i - 1)])), up = [d[1], -d[0]], rt = q[2], rb = q[3] == null ? q[2] : q[3];
    return { p: [q[0], q[1]], d, up, rt, rb };
  });
}
function tube(ctx, nodes, grow = 0) {
  const s = sides(nodes), a = s[0], z = s[s.length - 1], cap = (q, k) => vadd(q.p, vmul(q.d, k * ((q.rt + q.rb) / 2 + grow)));
  spline(ctx, [cap(a, -1), ...s.map(q => vadd(q.p, vmul(q.up, q.rt + grow))), cap(z, 1), ...s.map(q => vadd(q.p, vmul(q.up, -q.rb - grow))).reverse()]);
  ctx.closePath();
}
// Borunun üstünde adres: t uç uca 0..1, s üstte -1, altta +1. Tüy ve desen gövdeyle birlikte gider, kareden kareye titremez
function along(nodes) {
  const s = sides(nodes), n = s.length - 1;
  return (t, k) => {
    const f = clamp(t) * n, i = Math.min(n - 1, Math.floor(f)), u = f - i, a = s[i], b = s[i + 1];
    const p = vmix(a.p, b.p, u), up = vnorm(vmix(a.up, b.up, u)), r = k < 0 ? lerp(a.rt, b.rt, u) : lerp(a.rb, b.rb, u);
    return { p: vadd(p, vmul(up, -k * r)), up, d: vnorm(vmix(a.d, b.d, u)) };
  };
}
// Gövde içi tüy taraması: kuyruk yönüne yatık kısa çizgiler
function fuzz(ctx, at, n, cols, { t0 = 0, t1 = 1, s0 = -.95, s1 = .95, l = 4, w = .7, seed = 0, a = .55, lift = .25 } = {}) {
  ctx.save(); ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.globalAlpha = a;
  for (let i = 0; i < n; i++) {
    const q = at(lerp(t0, t1, hash(i, seed)), lerp(s0, s1, hash(i, seed + 1))), ll = l * (.6 + hash(i, seed + 2) * .8);
    const e = vadd(q.p, vadd(vmul(q.d, -ll), vmul(q.up, -ll * lift * (hash(i, seed + 3) * 1.6 - .3))));
    ctx.strokeStyle = cols[Math.floor(hash(i, seed + 4) * cols.length)]; ctx.beginPath(); ctx.moveTo(q.p[0], q.p[1]); ctx.lineTo(e[0], e[1]); ctx.stroke();
  }
  ctx.restore();
}
// Kenarda dışarı taşan tüy uçları (gövde dolgusundan önce çizilir)
function fringe(ctx, at, n, len, col, { t0 = 0, t1 = 1, side = -1, w = 1.6, seed = 0, back = .8 } = {}) {
  ctx.save(); ctx.strokeStyle = col; ctx.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const q = at(lerp(t0, t1, (i + hash(i, seed) * .7) / n), side * .86), l = len * (.6 + hash(i, seed + 1) * .7), o = vmul(q.up, -side);
    const e = vadd(q.p, vadd(vmul(o, l), vmul(q.d, -l * back)));
    ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(q.p[0], q.p[1]); ctx.lineTo(e[0], e[1]); ctx.stroke();
  }
  ctx.restore();
}

// Ayrı katman: yakın bacağın kökü gövdeye yumuşakça karışsın diye tepesi silinip bindirilir
let layerCtx = null;
function onLayer(ctx, draw, root, r0, r1) {
  if (!layerCtx) layerCtx = Object.assign(document.createElement('canvas'), { width: BIG, height: BIG }).getContext('2d');
  const L = layerCtx;
  L.setTransform(1, 0, 0, 1, 0, 0); L.globalCompositeOperation = 'source-over'; L.clearRect(0, 0, BIG, BIG); L.setTransform(ctx.getTransform());
  draw(L);
  L.globalCompositeOperation = 'destination-out';
  const g = L.createRadialGradient(root[0], root[1], r0, root[0], root[1], r1); g.addColorStop(0, '#000'); g.addColorStop(1, 'rgba(0,0,0,0)');
  L.fillStyle = g; L.beginPath(); circle(L, root[0], root[1], r1); L.fill();
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(L.canvas, 0, 0); ctx.restore();
}

// İki eklemli bacak. foot: [x, y, taban açısı]; bend: 1 diz öne (arka bacak), -1 dirsek arkaya (ön bacak)
function knee(a, b, l1, l2, bend) {
  const d = vsub(b, a), m = clamp(vlen(d), Math.abs(l1 - l2) + .2, l1 + l2 - .05), k = clamp((l1 * l1 + m * m - l2 * l2) / (2 * l1 * m), -1, 1);
  const g = Math.atan2(d[1], d[0]) - bend * Math.acos(k);
  return [a[0] + cos(g) * l1, a[1] + sin(g) * l1];
}
function legNodes(root, foot, o) {
  const h = o.w[2], a = foot[2] || 0, heel = vadd([foot[0], foot[1] - h], vrot([-o.foot, 0], a)), k = knee(root, heel, o.l1, o.l2, o.bend);
  if (foot[1] > GY - 3) { k[1] = Math.min(k[1], GY - o.w[1]); }
  return [[...root, o.w[0]], [...k, o.w[1]], [heel[0], heel[1] - h * .35, h * 1.02, h * 1.05], [foot[0], foot[1] - h * .92, h * .92, h * .9]];
}
function drawLimb(ctx, root, foot, o, col, { far = false, claw, paint, fade = [1.2, 1.9] } = {}) {
  const nodes = legNodes(root, foot, o), at = along(nodes), c = far ? dark(col, .3) : col, w0 = o.w[0];
  const draw = g => {
    part(g, q => tube(q, nodes), c, { edge: .8, edgeA: far ? .3 : .5, paint: q => {
      if (paint) paint(q, at, far, nodes);
      fuzz(q, at, 26, [dark(c, .22), light(c, .2)], { l: 3, a: .5, w: .6, seed: far ? 41 : 31, t1: .8 });
      const f = nodes[3], g2 = q.createLinearGradient(nodes[1][0] - w0, 0, nodes[1][0] + w0, 0);
      g2.addColorStop(0, 'rgba(20,10,30,.22)'); g2.addColorStop(.5, 'rgba(20,10,30,0)'); g2.addColorStop(1, 'rgba(255,244,214,.12)'); q.fillStyle = g2; q.fillRect(-20, -20, 140, 140);
      for (const dx of [-.1, .95]) line(q, [[f[0] + dx, f[1] + .2], [f[0] + dx + .3, f[1] + 2]], 'rgba(20,10,20,.4)', .45);   // parmak araları
    } });
    if (claw) for (let i = 0; i < 3; i++) { const p = vadd([foot[0], foot[1]], vrot([o.w[2] * .55 - i * 1.25, -.9 - (2 - i) * .25], foot[2] || 0)); line(g, [p, vadd(p, vrot([1.5, .75], foot[2] || 0))], far ? dark(claw, .3) : claw, .62); }
  };
  if (far) draw(ctx); else onLayer(ctx, draw, root, w0 * fade[0] * .6, w0 * fade[1]);
}

// Göz: open, half, closed, happy, wide
function eyeAt(ctx, x, y, r, mode, { iris = '#1a100c', lid = '#1a100c', ring, tilt = 0 } = {}) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(tilt);
  if (mode === 'closed') line(ctx, [[-r * 1.15, -.2], [0, r * .55], [r * 1.15, -.2]], lid, .95);
  else if (mode === 'happy') line(ctx, [[-r * 1.15, r * .4], [0, -r * .6], [r * 1.15, r * .4]], lid, 1);
  else {
    const k = mode === 'half' ? .5 : mode === 'wide' ? 1.16 : 1;
    if (ring) { ctx.fillStyle = ring; ctx.beginPath(); circle(ctx, 0, 0, r * 1.42 * Math.max(1, k), r * 1.36 * k); ctx.fill(); }
    ctx.fillStyle = iris; ctx.beginPath(); circle(ctx, 0, (1 - Math.min(1, k)) * r * .5, r * Math.max(1, k), r * k); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); circle(ctx, r * .3, -r * .34 * k, r * .38); ctx.fill();
    if (mode === 'half') line(ctx, [[-r * 1.2, -r * .05], [0, -r * .25], [r * 1.2, -r * .05]], lid, .8);
  }
  ctx.restore();
}
const whisk = (ctx, x, y, col, n = 3, l = 6) => { for (let i = 0; i < n; i++) line(ctx, [[x, y + i * .7], [x + l * .45, y - .9 + i * 1.2], [x + l, y - 1.2 + i * 1.9]], col, .3); };
function bowlAt(ctx, x, t, water = '#6fb6e4') {
  part(ctx, g => { g.moveTo(x - 9, 80.6); g.lineTo(x + 9, 80.6); g.quadraticCurveTo(x + 8, GY, x + 5, GY); g.lineTo(x - 5, GY); g.quadraticCurveTo(x - 8, GY, x - 9, 80.6); g.closePath(); }, '#4f86c0', { shade: [x - 9, 80, x + 9, 89], edge: .7 });
  ctx.fillStyle = water; ctx.beginPath(); circle(ctx, x, 80.8, 8.2, 1.5); ctx.fill();
  line(ctx, [[x - 3 - wob(t) * 1.4, 80.7], [x + 3 + wob(t) * 1.4, 80.7]], '#dff3ff', .6);
}

// ---- Ortak duruşlar ----
// K: türün ölçüleri. stand/sit/lie: { hip, sho, head:[x,y,açı], hn, hf, fn, ff } (n yakın, f uzak bacak; [x, y, taban açısı])
const clonePose = o => { const r = Array.isArray(o) ? [] : {}; for (const k in o) r[k] = o[k] && typeof o[k] === 'object' ? clonePose(o[k]) : o[k]; return r; };
function posesOf(K) {
  const st = (o = {}) => Object.assign(clonePose(K.stand), o), si = (o = {}) => Object.assign(clonePose(K.sit), o), li = (o = {}) => Object.assign(clonePose(K.lie), o);
  const mv = (p, dy, dx = 0) => { for (const k of ['hip', 'sho', 'head']) { p[k][0] += dx; p[k][1] += dy; } return p; };
  const hd = (p, dx, dy, r = 0) => { p.head[0] += dx; p.head[1] += dy; p.head[2] += r; return p; };
  const blendPose = (a, b, k) => {
    const r = clonePose(a);
    for (const q of ['hip', 'sho', 'head', 'hn', 'hf', 'fn', 'ff']) r[q] = [0, 1, 2].map(i => lerp(a[q][i] || 0, b[q][i] || 0, k));
    r.arch = lerp(a.arch || 0, b.arch || 0, k); r.tail = vmix(a.tail, b.tail, k); r.sit = lerp(a.sit || 0, b.sit || 0, k); if (k > .5) r.eye = b.eye;
    return r;
  };
  // Adım: duty süresince ayak yerde geriye kayar, sonra kalkıp öne gelir
  const step = (x, ph, stride, lift, duty) => { ph = ((ph % 1) + 1) % 1; if (ph < duty) return [x + stride * (.5 - ph / duty), GY, 0]; const u = (ph - duty) / (1 - duty), s = smooth(u); return [x + stride * (s - .5), GY - sin(u * PI) * lift, sin(u * TAU) * .5 + .15]; };
  const gait = (t, stride, lift, duty, o = {}) => {
    const p = st(o);
    p.hn = step(K.stand.hn[0], t, stride, lift, duty); p.fn = step(K.stand.fn[0], t + .75, stride, lift, duty);
    p.hf = step(K.stand.hf[0], t + .5, stride, lift, duty); p.ff = step(K.stand.ff[0], t + .25, stride, lift, duty);
    return p;
  };
  const blink = (t, a = .86) => t > a && t < a + .1 ? 'closed' : 'open';
  const breathe = (p, t, k = .5) => { p.breath = wob(t) * k; p.head[1] -= wob(t) * k * .5; return p; };
  const P = {
    stand: t => { const p = breathe(st(), t); p.eye = blink(t); p.tail[0] += wob(t) * .06; p.sniff = wob(t, 3) * .4; return p; },
    walk: t => { const p = gait(t, K.stride, K.lift, .64); mv(p, -Math.abs(wob(t)) * .9 + .4); hd(p, wob(t, 2) * .4, wob(t, 2, .1) * .5, wob(t, 2) * .02); p.hip[1] += wob(t, 2) * .4; p.tail[0] += wob(t) * .08; return p; },
    trail: t => { const p = gait(t, K.stride * .6, K.lift * .6, .64); mv(p, 1.5); p.head = clonePose(K.low); p.head[0] += wob(t, 2) * .8; p.sniff = wob(t, 4); return p; },
    run: t => {      // sıçramalı koşu: gövde toplanıp açılır
      const p = st(), u = t * TAU, g = cos(u), R = K.run;
      p.arch = (K.stand.arch || 0) + R.arch * (.5 - g * .5); p.hip = vadd(p.hip, [-g * 1.5 + 1, -R.up * Math.max(0, sin(u + 1)) + sin(u) * 1.6]); p.sho = vadd(p.sho, [g * 1.5, -R.up * Math.max(0, sin(u + 1)) - sin(u) * 1.6]);
      p.head = [p.sho[0] + K.stand.head[0] - K.stand.sho[0] + R.out, p.sho[1] + K.stand.head[1] - K.stand.sho[1] + R.down, K.stand.head[2] + .12 * sin(u)];
      const f = (x, ph, r) => [x + cos(u + ph) * r, Math.min(GY, GY - 4 - sin(u + ph) * R.lift), sin(u + ph) * .55];
      p.fn = f(K.stand.fn[0] + 3, 0, R.reach); p.ff = f(K.stand.ff[0] + 3, -.5, R.reach);
      p.hn = f(K.stand.hn[0] - 1, PI, R.reach); p.hf = f(K.stand.hf[0] - 1, PI - .5, R.reach); p.tail = clonePose(K.tailRun); p.tail[0] += sin(u) * .15; p.tailK = .72; return p; },
    sit: t => { const p = breathe(si(), t); p.eye = blink(t); p.sniff = wob(t, 2) * .4; p.tail[0] += wob(t) * .05; return p; },
    groom: t => { const p = si(), a = wob(t, 2); p.eye = 'closed'; hd(p, -1.5, 3, .3 + a * .06); p.fn = [p.head[0] + K.muzzle[0] - 1 + a * 1.2, p.head[1] + K.muzzle[1] + 1 + a * 2, -1.1]; p.ff = [p.head[0] + K.muzzle[0] + 2 - a, p.head[1] + K.muzzle[1] + 1 - a * 2, -1.1]; return p; },
    stretch: t => { const k = pulse(t, .12, .86, .22), p = st(); p.sho = vadd(p.sho, [2 * k, K.stretch * k]); p.head = vadd(p.head, [3 * k, K.stretch * .9 * k]).concat(p.head[2] - .3 * k); p.hip = vadd(p.hip, [-1 * k, -1 * k]); p.fn[0] += 9 * k; p.ff[0] += 9 * k; p.arch -= 4 * k; p.eye = k > .5 ? 'closed' : 'open'; p.mouth = k > .7 ? .4 : 0; p.tail[0] += .2 * k; return p; },
    sleep: t => { const p = li(); p.head = clonePose(K.sleepHead); p.eye = 'closed'; p.breath = wob(t) * .8; p.z = t; return p; },
    sleepside: t => { const p = li(); p.head = clonePose(K.sleepHead); p.eye = 'closed'; p.breath = wob(t) * .8; p.z = t; p.hn = vadd(p.hn, [6, 0]).concat(0); p.fn = vadd(p.fn, [4, 0]).concat(0); return p; },
    loaf: t => { const p = breathe(li(), t, .6); p.eye = t > .3 && t < .75 ? 'half' : 'open'; return p; },
    purr: t => { const p = si(); p.eye = 'happy'; hd(p, wob(t, 2) * .7, -1 + wob(t, 2) * .4, -.1 + wob(t, 2) * .05); p.hearts = t; return p; },
    slowblink: t => { const p = si(); const k = pulse(t, .2, .8, .2); p.eye = k > .7 ? 'closed' : k > .25 ? 'half' : 'open'; hd(p, 0, k * .8, k * .06); return p; },
    watch: t => { const p = si(); hd(p, 1.5, -1.5 + wob(t) * .3, -.08); p.eye = 'wide'; p.ear = .3; p.sniff = wob(t, 2) * .6; return p; },
    peek: t => { const p = st(); p.head = clonePose(K.low); p.head[1] += 1; p.eye = 'wide'; p.ear = .3; p.head[0] += wob(t) * .8; p.sniff = wob(t, 2); return p; },
    yawn: t => { const k = pulse(t, .18, .82, .2), p = si(); hd(p, -k, -2 * k, -.35 * k); p.mouth = k; p.eye = k > .4 ? 'closed' : 'half'; return p; },
    knead: t => { const p = li(), a = wob(t); p.eye = 'half'; p.fn[1] -= Math.max(0, a) * 2.4; p.ff[1] -= Math.max(0, -a) * 2.4; p.hearts = null; hd(p, 0, a * .5); return p; },
    itch: t => { const k = pulse(t, .1, .9, .1), a = wob(t, 6), p = si(); hd(p, -1 * k, 6 * k, .3 * k + a * .05 * k); p.eye = k > .5 ? 'happy' : 'open'; p.hn = [lerp(p.hn[0], p.head[0] + 1, k) + a * 1.4 * k, lerp(p.hn[1], p.head[1] + K.muzzle[1] + 5, k) + a * 1.8 * k, lerp(p.hn[2] || 0, -1.1, k)]; p.itch = k > .3; return p; },
    shake: t => { const k = pulse(t, .05, .9, .15), a = wob(t, 4), p = st(); p.twist = a * k; hd(p, a * 1.6 * k, 0, a * .22 * k); p.tail[0] += a * .3 * k; p.eye = 'closed'; p.ear = -a * .8 * k; return p; },
    sniff: t => { const p = st(), k = pulse(t, .05, .92, .2); p.head = [0, 1, 2].map(i => lerp(K.stand.head[i], K.reach[i], k)); p.sho[1] -= k; p.sniff = wob(t, 5) * k; return p; },
    tap: t => { const p = si(), k = pulse(t, .1, .85, .12), a = wob(t, 5); p.fn = [lerp(p.fn[0], K.tapAt[0], k) + a * 1.5 * k, lerp(p.fn[1], K.tapAt[1], k), -.9 * k]; p.eye = 'wide'; hd(p, k * 1.5, 0); return p; },
    scratch: t => { const p = si(), k = pulse(t, .15, .8, .15), u = smooth((t - .35) / .3); p.fn = [lerp(p.fn[0], K.scratchAt[0], k), lerp(p.fn[1], K.scratchAt[1] - 6 + u * 14, k), -1 * k]; p.sho[1] -= 2 * k; hd(p, k, -2 * k, -.1 * k); p.eye = 'wide'; return p; },
    hiss: t => { const k = pulse(t, .08, .9, .12), p = st(); p.arch += 5 * k; p.mouth = k * .9; p.eye = 'wide'; hd(p, -2 * k, 1 * k + wob(t, 6) * .3, -.1 * k); p.ear = -1 * k; p.puff = k; return p; },
    pounce: t => { const k = smooth(t / .25), a = wob(t, 6) * smooth((t - .3) / .2), p = st(); p.sho = vadd(p.sho, [0, K.stretch * .8 * k]); p.head = vadd(p.head, [1, K.stretch * .8 * k]).concat(K.stand.head[2]); p.hip = vadd(p.hip, [a * .9, 1.5 * k]); p.eye = 'wide'; p.tail[0] += a * .1; return p; },
    tailchase: t => { const p = st(), a = wob(t); p.head = vadd(p.head, [-6 + a, 4]).concat(.5); p.arch += 3; const g = gait(t, K.stride, K.lift, .55); p.hn = g.hn; p.hf = g.hf; p.fn = g.fn; p.ff = g.ff; p.tail[0] -= .3; return p; },
    welcome: t => { const p = gait(t * 2, K.stride * .8, K.lift, .6); mv(p, -Math.abs(wob(t, 2)) * 2); hd(p, 0, -1.5, -.1 + wob(t, 3) * .07); p.eye = 'happy'; p.tail[0] += wob(t, 3) * .2; return p; },
    drink: t => { const p = st(); p.head = clonePose(K.drink); p.head[1] += wob(t, 2) * .5; p.eye = 'half'; p.tongue = Math.max(0, wob(t, 2)); p.bowl = t; return p; },
    dig: t => { const p = st(), k = pulse(t, .02, .95, .08), a = wob(t, 4); p.sho[1] += 3 * k; p.head = vadd(vmix(K.stand.head, K.low, k * .9), [0, a * .5 * k, 0]).concat(lerp(K.stand.head[2], K.low[2], k)); p.fn = [K.stand.fn[0] + 3 + a * 4 * k, GY - Math.max(0, wob(t, 4, .25)) * 4 * k, .4 * a * k]; p.ff = [K.stand.ff[0] + 3 - a * 4 * k, GY - Math.max(0, wob(t, 4, .75)) * 4 * k, -.4 * a * k]; p.dirt = k > .4 ? t * 4 : null; return p; },
    roll: t => { const up = smooth(t / .3) * (1 - smooth((t - .72) / .26)), p = blendPose(st(), li(), Math.min(1, up * 2)); p.flip = up; p.tail = vmix(p.tail, K.tailBack || [-.3, -.4, .9], Math.min(1, up * 2)); p.tailK = 1 - .42 * Math.min(1, up * 2); const a = wob(t, 3) * up; if (up > .5) { p.hn = vadd(p.hip, [10 + a * 2, 17, 0]); p.hf = vadd(p.hip, [14 - a * 2, 16, 0]); p.ear = -1.3; p.head[1] -= 1; p.fn = vadd(p.sho, [2 - a * 2, 16, 0]); p.ff = vadd(p.sho, [6 + a * 2, 15, 0]); p.eye = 'happy'; } return p; },
    held: t => {      // enseden asılı: gövde aşağı sarkar; kareler sarkmanın yönüne göre dizili, ortadaki dik
      const a = (Math.round(t * 9) - 4) / 4 * .42, H = K.held, p = st(); p.arch = 2; const o = K.held.sho; const sw = q => vadd(o, vrot(vsub(q, o), a * .5));
      p.sho = [...o]; p.hip = sw(H.hip); p.head = clonePose(H.head); p.fn = [...vadd(o, vrot(vsub(H.fn, o), a)), 1.1 + a]; p.ff = [...vadd(o, vrot(vsub(H.ff, o), a)), 1.1 + a]; p.hn = [...vadd(p.hip, vrot(vsub(H.hn, H.hip), a * 1.2)), .9 + a]; p.hf = [...vadd(p.hip, vrot(vsub(H.hf, H.hip), a * 1.2)), .9 + a]; p.tail = clonePose(H.tail); p.tail[0] += a; p.tailK = K.heldTail || .52; p.eye = 'wide'; p.air = true; return p; },
    fall: t => { const p = st(), a = wob(t); mv(p, -6); p.hn = [K.stand.hn[0] - 6, GY - 8 + a, .7]; p.hf = [K.stand.hf[0] - 6, GY - 9 - a, .7]; p.fn = [K.stand.fn[0] + 7, GY - 8 - a, -.2]; p.ff = [K.stand.ff[0] + 7, GY - 9 + a, -.2]; p.eye = 'wide'; p.tail = clonePose(K.tailRun); p.tail[0] += .35 + a * .1; p.tailK = .72; p.air = true; return p; },
    jump: t => { const p = st(), a = wob(t) * .6; mv(p, -8); p.sho[1] -= 5; p.head[1] -= 6; p.head[2] -= .15; p.hn = [K.stand.hn[0] - 8, GY - 4 + a, .9]; p.hf = [K.stand.hf[0] - 8, GY - 6 - a, .9]; p.fn = [K.stand.fn[0] + 8, GY - 17, -.3]; p.ff = [K.stand.ff[0] + 8, GY - 18, -.3]; p.tail = clonePose(K.tailRun); p.tailK = .72; p.air = true; return p; },
    land: t => { const k = 1 - smooth(t), p = mv(st(), 5 * k); p.arch += 2 * k; p.eye = k > .5 ? 'closed' : 'open'; return p; },
  };
  return Object.assign(P, { _: { st, si, li, mv, hd, gait, blendPose, breathe, blink } });
}
const zoomed = (K, p) => [48 + (p[0] - 48) * (K.zoom || 1), GY + (p[1] - GY) * (K.zoom || 1)].map(v => Math.round(v * 10) / 10);
const MAMMAL_ANIMS = K => ({
  stand: { frames: 16, fps: 7, loop: true }, walk: { frames: 12, fps: 12, loop: true, speed: Math.round(K.stride * (K.zoom || 1) / .64) }, run: { frames: 8, fps: 14, loop: true, speed: K.runSpeed },
  sit: { frames: 12, fps: 6, loop: true }, groom: { frames: 12, fps: 10, loop: true }, stretch: { frames: 12, fps: 8, loop: false }, sleep: { frames: 12, fps: 4, loop: true }, purr: { frames: 12, fps: 8, loop: false },
  held: { frames: 9, fps: 8, loop: true, anchor: zoomed(K, [K.held.sho[0], K.held.sho[1] - K.nape]) }, fall: { frames: 4, fps: 10, loop: true }, land: { frames: 4, fps: 14, loop: false }, jump: { frames: 4, fps: 10, loop: true },
  watch: { frames: 8, fps: 6, loop: true }, peek: { frames: 8, fps: 6, loop: true }, pounce: { frames: 16, fps: 12, loop: false }, knead: { frames: 8, fps: 6, loop: true }, yawn: { frames: 14, fps: 8, loop: false },
  tailchase: { frames: 8, fps: 12, loop: true }, scratch: { frames: 12, fps: 12, loop: false, hit: zoomed(K, K.scratchAt) }, tap: { frames: 18, fps: 12, loop: false, hit: zoomed(K, K.tapAt) }, sniff: { frames: 16, fps: 9, loop: false, hit: zoomed(K, [K.reach[0] + K.muzzle[0] + 3, K.reach[1] + K.muzzle[1]]) },
  hiss: { frames: 14, fps: 10, loop: false }, loaf: { frames: 12, fps: 4, loop: true }, itch: { frames: 18, fps: 14, loop: false }, shake: { frames: 12, fps: 16, loop: false }, roll: { frames: 20, fps: 11, loop: false },
  sleepside: { frames: 12, fps: 4, loop: true }, slowblink: { frames: 12, fps: 6, loop: false }, welcome: { frames: 16, fps: 12, loop: false }, drink: { frames: 12, fps: 8, loop: true },
  trail: { frames: 12, fps: 12, loop: true, speed: Math.round(K.stride * .6 * (K.zoom || 1) / .64) }, dig: { frames: 16, fps: 12, loop: false },
});

// Yuvarlanma: 0 ayakta, 1 sırtüstü. Gövde kâğıt gibi incelmesin diye en çok yarıya basılır, sonra ters döner; hep zemine oturur (top: sırtın y'si)
function flipBody(ctx, flip, top) {
  const s = cos(flip * PI), k = Math.max(.66, Math.abs(s));
  if (s >= 0) { ctx.translate(0, GY); ctx.scale(1, k); ctx.translate(0, -GY); } else { ctx.translate(0, GY); ctx.scale(1, -k); ctx.translate(0, -top); }
}

// Zemin gölgesi: pixelate'ten sonra, ayakların altına yarı saydam iki tonlu elips (kedi ve geyiktekiyle aynı)
function groundShadow(cv, air) {
  const ctx = cv.getContext('2d'), im = ctx.getImageData(0, 0, CELL, CELL), d = im.data;
  let x0 = CELL, x1 = -1;
  if (air) return cv;
  for (let y = 112; y <= 118; y++) for (let x = 0; x < CELL; x++) if (d[(y * CELL + x) * 4 + 3]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); }
  if (x1 < x0) return cv;
  const cx = (x0 + x1) / 2, rx = Math.max(8, (x1 - x0) / 2 + 2);
  for (let y = 115; y <= 121; y++) for (let x = Math.max(0, Math.floor(cx - rx)); x <= Math.min(CELL - 1, cx + rx); x++) {
    const p = (y * CELL + x) * 4; if (d[p + 3]) continue;
    const q = ((x - cx) / rx) ** 2 + ((y - 117.8) / 2.1) ** 2; if (q > 1) continue;
    d[p] = 12; d[p + 1] = 16; d[p + 2] = 24; d[p + 3] = q < .52 ? 58 : 28;
  }
  ctx.putImageData(im, 0, 0);
  return cv;
}
// Sayfadaki kare: pozu kur, çiz, piksele indir, gölgeyi ekle. draw(ctx, renkler, poz, cins)
// Birbirine çok yakın renkler birleşir: sayfa 256 renge sığar, dosya küçülür
const slims = new Map();
function slim(id, colors) {
  if (!slims.has(id)) slims.set(id, palette(id, colors).reduce((keep, c) => { if (!keep.some(k => Math.hypot(k[0] - c[0], (k[1] - c[1]) * 1.4, k[2] - c[2]) < 15)) keep.push(c); return keep; }, []));
  return slims.get(id);
}

// Yuvarlanan beden her karede yere değer: en alttaki piksel ayak hizasına çekilir
function settle(cv) {
  const x = cv.getContext('2d'), d = x.getImageData(0, 0, CELL, CELL), foot = Math.round(GY * CELL / LOGICAL); let low = CELL - 1;
  while (low > 0) { let n = 0; for (let k = 0; k < CELL; k++) n += d.data[(low * CELL + k) * 4 + 3] > 200; if (n > 2) break; low--; }
  x.clearRect(0, 0, CELL, CELL); x.putImageData(d, 0, foot - low);
}
function mammalFrame(ANIMS, poseOf, COATS, extra, draw, zoom = 1) {
  const cols = c => Object.values(c).flat().filter(x => typeof x === 'string' && x[0] === '#');
  return (anim, i, id, young) => {
    const c = Object.assign({}, COATS[id], young ? COATS[id].kit : null), A = ANIMS[anim], t = A.loop ? i / A.frames : i / Math.max(1, A.frames - 1), p = poseOf(c, young)[anim](anim === 'held' ? i / A.frames : t);
    p.eye = p.eye || 'open';
    const cv = pixelate(ctx => {
      ctx.translate(48, GY); ctx.scale(zoom, zoom); ctx.translate(-48, -GY);
      ctx.save(); draw(ctx, c, p, young); ctx.restore();
      const h = p.head;
      if (p.hearts != null) rising(p.hearts, 2, Math.min(80, h[0] + 6), h[1] - 9, 5, 14, (x, y, u) => heart(ctx, x, y, .6 + .3 * u, 1 - u * .6));
      if (p.z != null) rising(p.z, 2, Math.min(80, h[0] + 9), h[1] - 11, 6, 18, (x, y, u) => zee(ctx, x, y, .6 + u * .4, 1 - u * .7));
      if (p.dirt != null) for (let k = 0; k < 12; k++) { const u = (p.dirt + k * .29) % 1; ctx.fillStyle = k % 2 ? '#7a5636' : '#5c3e26'; ctx.beginPath(); circle(ctx, (p.dirtX == null ? p.fn[0] - 3 : p.dirtX) - u * (14 + k * 2.2), GY - 1 - sin(u * PI) * (4 + k * .9), 1.5 - u * .5); ctx.fill(); }
    }, slim(id + (young ? '*' : ''), cols(c).concat(extra)));
    if (p.spin != null || p.flip > .02 || p.ball > .3) settle(cv);
    return groundShadow(cv, p.air);
  };
}
