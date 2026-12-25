'use strict';
/* Piksel Noel Kavşağı'nın yolu ve trafiği (pixelroundabout.html). Araç modelleri ve çizimi Orman Yolu'nundur (pixelroad-cars.js).
   Dünya metredir, ortası göbeğin ortası: x sağa, y ileriye. Trafik Türkiye'deki gibi sağdan akar, kavşak saat yönünün tersine döner. Kollar 0 KD, 1 KB, 2 GB, 3 GD; dönüş yönünde artar.
   Sağ şerit yalnız ilk çıkışa gider ve dış halkada kalır; sol şerit iç halkaya girer, karşıya ya da üçüncü çıkışa gider. Böylece halkadaki yollar kesişmez:
   tek öncelik kuralı, sol şeritten girenin iç halkadakine yol vermesidir */
const KAVSAK = (() => {
  const { clamp, mix } = PIX, TAU = Math.PI * 2, STILL = location.search.includes('still');
  const R0 = 15, R1 = 23.6, RIN = 17.3, ROUT = 21.4, LW = 3.6, STOP = 25.6, JOIN = 34;   // göbek, halkanın dışı, iki şeridin ekseni, şerit eni, yol verme çizgisi, girişin eğrilmeye başladığı yer
  const ARM = [0, 1, 2, 3].map(j => { const a = Math.PI / 4 + j * Math.PI / 2; return { a, x: Math.cos(a), y: Math.sin(a) }; });
  const med = t => mix(4.8, .7, clamp((t - 26) / 24));                               // orta adanın yarı eni: halkaya doğru açılan üçgen
  // Yolun kenarına uzaklık (içi eksi)
  const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k / 4; };
  const road = (x, y) => {
    const r = Math.hypot(x, y); let d = r - R1, isl = 99; for (const m of ARM) { const t = x * m.x + y * m.y; if (t < 0) continue; const q = Math.abs(x * m.y - y * m.x), w = med(t); d = smin(d, q - w - 2 * LW - .35, 13); isl = Math.min(isl, Math.max(q - w, R1 + 3 - r)); }
    return Math.max(d, R0 - r, -isl);
  };

  /* ---- Yollar: giriş şeridi, halkaya katılan eğri, yay, çıkan eğri, çıkış şeridi; çeyrek metrede bir örnek ---- */
  const side = (j, t, l, out) => { const m = ARM[j], q = (med(t) + (l ? .5 : 1.5) * LW) * (out ? -1 : 1); return [m.x * t - m.y * q, m.y * t + m.x * q]; };
  const path = (j, l, n, far) => {                                                 // far(kol): görüntünün dışına çıkılan uzaklık
    const k = (j + n) % 4, R = l ? RIN : ROUT, phi = l ? .68 : .72, a = ARM[j].a + phi, b = ARM[j].a + n * TAU / 4 - phi, on = (th, r = R) => [Math.cos(th) * r, Math.sin(th) * r], raw = [], T0 = far[j], T1 = far[k];
    const bend = (p, dp, q, dq) => { const m = Math.hypot(q[0] - p[0], q[1] - p[1]) * 1.05; for (let i = 1; i <= 80; i++) { const t = i / 80, u = t * t * (3 - 2 * t), h = t * (1 - t) ** 2 * m, g = t * t * (t - 1) * m; raw.push([mix(p[0], q[0], u) + dp[0] * h + dq[0] * g, mix(p[1], q[1], u) + dp[1] * h + dq[1] * g]); } };
    const dir = (p, q) => { const d = Math.hypot(q[0] - p[0], q[1] - p[1]); return [(q[0] - p[0]) / d, (q[1] - p[1]) / d]; }, ccw = th => [-Math.sin(th), Math.cos(th)];
    for (let t = T0; t >= JOIN; t -= .5) raw.push(side(j, t, l)); let e = raw[raw.length - 1]; bend(e, dir(raw[raw.length - 2], e), on(a), ccw(a)); const iA = raw.length;
    for (let th = a; th < b; th += .02) raw.push(on(th)); const iB = raw.length; const o = side(k, JOIN, l, 1); bend(on(b), ccw(b), o, dir(o, side(k, JOIN + .5, l, 1))); for (let t = JOIN + .5; t <= T1; t += .5) raw.push(side(k, t, l, 1));
    const X = [], Y = []; let left = 0, sA = 0, sB = 0, sG = 0, len = 0; for (let i = 1; i < raw.length; i++) { const [x0, y0] = raw[i - 1], [x1, y1] = raw[i], d = Math.hypot(x1 - x0, y1 - y0); if (!d) continue; let u = left; for (; u < d; u += .25) { X.push(mix(x0, x1, u / d)); Y.push(mix(y0, y1, u / d)); } left = u - d; len += d; if (!sA && i >= iA) sA = len; if (i <= iB) sB = len; if (!sG && Math.hypot(x1, y1) < STOP) sG = len; }
    const N = X.length, A = X.map((_, i) => { const p = Math.max(0, i - 3), q = Math.min(N - 1, i + 3); return Math.atan2(Y[q] - Y[p], X[q] - X[p]); }), turn = i => { const p = Math.max(0, i - 8), q = Math.min(N - 1, i + 8), d = A[q] - A[p]; return Math.abs(Math.atan2(Math.sin(d), Math.cos(d))) / ((q - p) * .25); };
    const V = X.map((_, i) => Math.min(10.5, Math.sqrt(2.5 / Math.max(.004, turn(i))))); for (let i = N - 2; i >= 0; i--) V[i] = Math.min(V[i], Math.sqrt(V[i + 1] ** 2 + 2 * 1.5 * .25));   // virajdan önce yavaşlar
    return { j, l, k, X, Y, A, V, a, b, R, sA, sB, sG, L: (N - 1) * .25 };
  };

  const MIX = { sedan: 13, oldSedan: 5, hatch: 15, city: 8, estate: 6, suv: 10, mpv: 6, coupe: 3, beetle: 2, taxi: 5, police: 1.6, pickup: 4, van: 10, minibus: 3, ambulance: 1, lorry: 8, flatbed: 2, semi: 3, bus: 4, moto: 1, loader: 1.2 }, SUM = Object.values(MIX).reduce((a, b) => a + b);
  const traffic = o => {
    const { W, H, p, sP, OX, OY } = o; let seed = o.seed || (STILL ? 11 : (Math.random() * 1e9) | 0); const rnd = () => PIX.hash(seed++, 3, 77), rand = (a, b) => a + rnd() * (b - a);
    const shown = (x, y, m) => { const u = OX + x * p, v = OY - y * sP * p; return u > -m * p && u < W + m * p && v > -m * p && v < H + m * p; };
    const far = ARM.map(m => { let t = 40; while (shown(m.x * t, m.y * t, 7)) t++; return t + 12; });       // kol görüntüden çıkana kadar uzar
    const LANES = ARM.flatMap((_, j) => [0, 1].map(l => ({ j, l, wait: rand(0, 6), paths: (l ? [2, 3] : [1]).map(n => path(j, l, n, far)) }))), cars = [];
    const name = () => { let r = rnd() * SUM; return Object.keys(MIX).find(k => (r -= MIX[k]) < 0) || 'hatch'; };
    const place = v => { const P = v.path, q = clamp(v.s, 0, P.L) * 4, i = Math.min(P.X.length - 2, q | 0), f = q - i, a = P.A[i]; ROAD.tow(v, mix(P.X[i], P.X[i + 1], f) + Math.sin(a) * v.off, mix(P.Y[i], P.Y[i + 1], f) - Math.cos(a) * v.off); };
    const spawn = ln => {
      const last = cars.filter(c => c.path.j === ln.j && c.path.l === ln.l).reduce((m, c) => Math.min(m, c.s - c.rear), 1e9); let n = name(); for (let k = 0; k < 5 && cars.some(c => c.name === n && 'police ambulance loader bus semi beetle'.includes(n)); k++) n = name();
      const v = ROAD.make(n), h = v.bodies[0]; v.nose = h.f - h.fa; v.rear = v.len - v.nose; if (last < v.nose + 6) return; v.path = ln.paths[ln.l && rnd() < .42 ? 1 : 0]; v.s = 0; v.id = seed; v.off = rand(-.12, .12); v.mood = rand(.9, 1.08) * Math.max(.8, v.v); v.gap = rand(1, 1.7); v.v = Math.min(8.5, last / 4); v.hold = 0; v.in = !ln.l;
      const P = v.path, a = P.A[0]; let q = 0; v.bodies.forEach((b, i) => { if (i) q -= v.bodies[i - 1].fa - b.hitch; const back = q - (b.fa - b.ra); b.rx = P.X[0] + Math.cos(a) * back; b.ry = P.Y[0] + Math.sin(a) * back; }); place(v); cars.push(v); ln.wait = rnd() < .3 ? rand(2.2, 4) : rand(5, 17);
    };
    // Başka bir aracın benim yolumdaki yeri (metre); yolumda değilse -1. İç halkada ortak ölçü dönüş yönündeki açıdır
    const turns = a => ((a % TAU) + TAU) % TAU;
    const seen = (v, c) => {
      const P = v.path, Q = c.path; if (P.l !== Q.l) return -1; if (P === Q) return c.s; if (!P.l) return -1; if (!c.in) return P.j === Q.j ? c.s : -1; if (P.j === Q.j && c.s <= Math.min(P.sB, Q.sB)) return c.s;
      if (P.k === Q.k && c.s >= Q.sB) return P.L - (Q.L - c.s); if (c.s - c.rear > Q.sB + 5) return -1;
      const C = TAU * P.R, w = v.s + turns((P.sA + (Q.a - P.a) * P.R + c.s - Q.sA - v.s) / P.R) * P.R; return w - v.s > C - 25 || w > P.sB + c.rear + 8 ? -1 : w;   // az önce çıkışımı geçen, kuyruğu hâlâ yakındaysa sayılır
    };
    const clear = v => cars.every(c => {                                             // iç halkada bana doğru gelen var mı
      if (c === v || !c.path.l || !c.in || c.path.j === v.path.j || c.s > c.path.sB) return true; const Q = c.path, th = Q.a + (c.s - Q.sA) / Q.R, up = turns(v.path.a - th) * Q.R; if (up > TAU * Q.R - 3) return true; return Q.sB - c.s < up - 2 || up > 9 + 2.3 * Math.max(2, c.v);
    });
    const drive = dt => {
      for (const ln of LANES) if ((ln.wait -= dt) <= 0) spawn(ln);
      for (const v of cars) {                                                        // akıllı sürücü modeli (IDM)
        const P = v.path, v0 = Math.max(2, P.V[Math.min(P.V.length - 1, v.s * 4 | 0)] * v.mood), free = 1 - (v.v / v0) ** 4; let acc = 1.5 * v.mood * (free < 0 ? Math.max(free, -1.6) : free); v.free = 30;
        for (const c of cars) { if (c === v) continue; const w = seen(v, c); if (w < 0 || w < v.s || w === v.s && c.id > v.id) continue; const gap = w - c.rear - v.s - v.nose; if (gap > 60) continue; v.free = Math.min(v.free, gap); const want = 1.7 + Math.max(0, v.v * v.gap + v.v * (v.v - c.v) / 3.4); let a = 1.5 * (free - (want / Math.max(.25, gap)) ** 2); if (c.s < c.path.sA && c.path.j !== P.j && Math.hypot(c.bodies[0].x - v.bodies[0].x, c.bodies[0].y - v.bodies[0].y) > 11) a = Math.max(a, -1.8); acc = Math.min(acc, a); }   // henüz katılan araca yumuşakça yer açılır
        if (!v.in) { const d = P.sG - v.s - v.nose; if (d < 2 + v.v * v.v / 3.2 && clear(v)) v.in = true; else { const want = .6 + v.v * .8 + v.v * v.v / 3.4; acc = Math.min(acc, 1.5 * (free - (want / Math.max(.2, d)) ** 2)); } }
        v.acc = clamp(acc, -6, 1.6);
      }
      for (const v of cars) { v.v = Math.max(0, v.v + v.acc * dt); v.s += v.v * dt; v.hold = v.acc < -.6 || v.v < .15 ? .35 : Math.max(0, v.hold - dt); v.br = v.hold > 0; place(v); }
      for (let i = cars.length - 1; i >= 0; i--) if (cars[i].s >= cars[i].path.L) cars.splice(i, 1);
    };
    for (let i = 0; i < 1100; i++) drive(.08);                                        // sahne akan trafikle başlar
    const items = [], glow = [], sound = [];                                         // glow: [x, y, açı, boy, kırmızı, yeşil, mavi, tür (0 far, 1 leke)]
    return (t, dt) => {
      drive(Math.min(dt, .1)); items.length = glow.length = sound.length = 0; const flash = (t * 2.2) % 1 > .5;
      for (const v of cars) {
        const h = v.bodies[0], e = v.bodies[v.bodies.length - 1]; if (!v.bodies.some(b => shown(b.x, b.y, b.f + 16))) continue;
        for (const b of v.bodies) items.push({ m: b.mesh, x: b.x, y: b.y, z: 0, a: b.a, brake: v.br, line: 1 });
        const c = Math.cos(h.a), s = Math.sin(h.a), ce = Math.cos(e.a), se = Math.sin(e.a); glow.push([h.x + c * h.f, h.y + s * h.f, h.a, clamp(v.free + 1.5, 5, 19), 1, .9, .66, 0], [e.x - ce * (e.b + .9), e.y - se * (e.b + .9), e.a, 3.4, v.br ? 1.5 : .22, .02, .015, 1]);
        if (flash && (v.name === 'police' || v.name === 'ambulance')) glow.push([h.x, h.y, 0, 13, .12, .34, 1.3, 1]); if (v.name === 'loader') glow.push([h.x, h.y, 0, 6, .5 * ((t * 1.4) % 1 > .55 ? 1 : .2), .25 * ((t * 1.4) % 1 > .55 ? 1 : .2), 0, 1]);
        sound.push({ id: v.id, x: h.x * p / W * 2, d: Math.hypot(h.x, h.y + 14, 5), v: v.v, kind: v.name === 'moto' || v.name === 'taxi' ? v.name : v.name === 'bus' ? 'bus' : v.len > 6.9 ? 'truck' : 'car' });
      }
      return { items, glow, sound, cars };
    };
  };
  return { traffic, road, med, path, ARM, R0, R1, LW, STOP, MIX };
})();
