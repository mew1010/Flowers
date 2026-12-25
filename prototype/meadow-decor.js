// Çayırın çevre ayrıntıları: patika, gölet, ağaçlar, taşlar ve çiçek öbekleri iki dokuya çizilir (yalnız tohum ya da boyut değişince ve simgeler ilk kez gelince yeniden çizilir);
// kelebek, kuş gölgesi ve ateş böceklerinin yeri her karede hesaplanıp gölgelendiriciye verilir.
// Tema sayfasından kullandıkları: gl, W, H, TASKBAR, icons, seed, P, decorEpoch (ve daylight.js'ten flowersSeason).
const meadowDecor = (() => {
  const TAU = Math.PI * 2;
  const rng = a => () => {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
  const segDist = (px, py, a, b) => {
    const dx = b.x - a.x, dy = b.y - a.y;
    const t = Math.max(0, Math.min(1, ((px - a.x) * dx + (py - a.y) * dy) / (dx * dx + dy * dy || 1)));
    return Math.hypot(px - a.x - dx * t, py - a.y - dy * t);
  };
  // Mevsim renkleri: 0 ilkbahar, 1 yaz (asıl görünüm), 2 sonbahar, 3 kış. ground: orta, açık, koyu çayır; trees: koyudan açığa taç katmanları
  const rgb = (r, g, b) => [r / 255, g / 255, b / 255];
  const LEAF = ['#3f6a2c', '#56853a', '#74a447', '#9cc35c'];
  const GREEN = {
    ink: rgb(61, 97, 46), shadow: rgb(143, 168, 133), tuft: ['rgba(62,98,40,0.80)', 'rgba(95,134,54,0.85)'], trees: [LEAF],
    speck: ['rgba(190,220,110,0.65)', 'rgba(36,66,26,0.50)'], treeShadow: 'rgba(46,80,38,0.30)',
    path: ['rgba(116,128,60,0.20)', 'rgba(163,145,92,0.55)', '#cbb983', 'rgba(226,210,163,0.65)'],
    bank: ['rgba(94,116,52,0.35)', '#a99a6c', '#7d7650'], water: ['#3f7c8c', '#5a9ba2', '#86bdb4'], reed: ['#4f7430', '#759642'],
    flowers: 1, flowerSize: 1,
  };
  const SEASONS = [
    { ...GREEN, ground: [rgb(145, 194, 107), rgb(189, 224, 140), rgb(117, 173, 92)], flowerSize: 1.6, blossom: ['#f7c6d8', '#fdeaf1'] },
    { ...GREEN, ground: [rgb(158, 191, 107), rgb(194, 212, 133), rgb(133, 173, 92)] },
    { ...GREEN, ground: [rgb(186, 168, 96), rgb(214, 194, 117), rgb(166, 134, 76)], ink: rgb(115, 84, 41), shadow: rgb(168, 148, 120),
      tuft: ['rgba(122,92,40,0.80)', 'rgba(160,124,56,0.85)'], speck: ['rgba(255,214,110,0.65)', 'rgba(96,44,18,0.45)'], treeShadow: 'rgba(96,70,32,0.30)',
      trees: [['#8a4a1e', '#b8641f', '#d98a2b', '#efb643'], ['#6f2a1c', '#98391f', '#c0532a', '#de7d3a'], ['#8a6a1e', '#b48d22', '#d6af2f', '#efd058']],
      reed: ['#8a6c30', '#a98c44'], flowers: 3, leaves: ['#c4561f', '#e09a2c', '#8f3a1d', '#e8c34a'] },
    { ground: [rgb(219, 227, 237), rgb(242, 245, 247), rgb(196, 212, 230)], ink: rgb(140, 148, 152), shadow: rgb(170, 186, 220),
      tuft: ['rgba(132,122,100,0.70)', 'rgba(168,158,132,0.70)'], trees: [['#4d5f52', '#7d9086', '#c9d6dc', '#f6f9fb']],
      speck: ['rgba(255,255,255,0.90)', 'rgba(60,76,66,0.40)'], treeShadow: 'rgba(96,118,150,0.30)',
      path: ['rgba(150,166,190,0.22)', 'rgba(158,156,156,0.45)', '#cfccc4', 'rgba(236,238,242,0.70)'],
      bank: ['rgba(150,170,195,0.35)', '#e9eef3', '#b9c8d6'], water: ['#9dbdd2', '#bdd6e4', '#e0edf3'], reed: ['#8d7c58', '#ab9a74'],
      flowers: 0, flowerSize: 1, snow: true },
  ];
  const seasonNow = () => P.season === 4 ? flowersSeason() : P.season;      // 4 = takvime uyar
  let look = SEASONS[1];
  let textures = null, signature = '', scene = null;

  /* ---------- Yerleşim ---------- */
  function layout() {
    const rnd = rng((seed | 0) ^ 0x5f3759df);
    const ground = H - TASKBAR;
    const cloudR = P.sigma * 1.15;
    const iconDist = (x, y) => {
      let d = 1e9;
      for (const ic of icons) d = Math.min(d, Math.hypot(Math.max(ic.x - x, 0, x - ic.x - ic.w), Math.max(ic.y - y, 0, y - ic.y - ic.h)));
      return d - cloudR;
    };
    const solids = [];                                          // büyük öğeler: birbirine binmez
    const solidDist = (x, y) => solids.reduce((d, s) => Math.min(d, Math.hypot(x - s.x, y - s.y) - s.r), 1e9);
    // Rastgele noktalar içinden simgelere ve diğer büyük öğelere en uzak olanı seçilir; yer yoksa konmaz
    const place = (r, tries = 220) => {
      let best = null, bestScore = -1e9;
      for (let i = 0; i < tries; i++) {
        const x = r * 0.8 + rnd() * Math.max(1, W - r * 1.6), y = r * 0.8 + rnd() * Math.max(1, ground - r * 1.6);
        const score = Math.min(iconDist(x, y), solidDist(x, y), r * 1.6) + rnd() * 8;
        if (score > bestScore) { best = { x, y, r }; bestScore = score; }
      }
      return bestScore > r * 0.35 ? best : null;
    };
    const unit = Math.max(0.6, Math.min(1.35, Math.min(W / 1920, ground / 1032)));

    let pond = null;
    for (const r of [135, 115, 95]) { pond = place(r * unit); if (pond) break; }
    if (pond) { pond.rx = pond.r; pond.ry = pond.r * (0.64 + rnd() * 0.12); solids.push(pond); }

    const trees = [];
    for (let i = 0; i < 3; i++) {
      const t = place((48 + rnd() * 26) * unit);
      if (t) { trees.push(t); solids.push(t); }
    }

    // Sincap yuvaları: birer ağacın dibinde (taç dışında), simgelerden uzak
    const nests = [];
    for (let i = 0; trees.length && i < 2; i++) {
      const tr = trees[Math.floor(rnd() * trees.length)];
      let best = null, bestScore = 8;
      for (let k = 0; k < 60; k++) {
        const a = rnd() * TAU, d = tr.r + 20 + rnd() * 36;
        const x = tr.x + Math.cos(a) * d, y = tr.y + Math.sin(a) * d * 0.85;
        if (x < 24 || x > W - 24 || y < 24 || y > ground - 24) continue;
        const score = Math.min(iconDist(x, y), solidDist(x, y) + 6, 50) + rnd() * 5;
        if (score > bestScore) { best = { x, y, r: 16 }; bestScore = score; }
      }
      if (best) { nests.push(best); solids.push(best); }
    }

    // Patika: bir kenardan karşı kenara; simgelerin ve büyük öğelerin en az üstünden geçen seçilir
    let path = null, pathScore = Infinity;
    for (let i = 0; i < 90; i++) {
      const across = rnd() < 0.65;
      const a = across ? { x: -40, y: ground * (0.1 + rnd() * 0.85) } : { x: W * (0.1 + rnd() * 0.8), y: -40 };
      const d = across ? { x: W + 40, y: ground * (0.1 + rnd() * 0.85) } : { x: W * (0.1 + rnd() * 0.8), y: H + 40 };
      const b = across ? { x: W * (0.2 + rnd() * 0.2), y: ground * rnd() } : { x: W * rnd(), y: ground * (0.2 + rnd() * 0.2) };
      const c = across ? { x: W * (0.6 + rnd() * 0.2), y: ground * rnd() } : { x: W * rnd(), y: ground * (0.6 + rnd() * 0.2) };
      const points = [];
      let score = 0;
      for (let k = 0; k <= 60; k++) {
        const t = k / 60, u = 1 - t;
        const x = u * u * u * a.x + 3 * u * u * t * b.x + 3 * u * t * t * c.x + t * t * t * d.x;
        const y = u * u * u * a.y + 3 * u * u * t * b.y + 3 * u * t * t * c.y + t * t * t * d.y;
        points.push({ x, y });
        score += Math.max(0, -iconDist(x, y)) * 0.25;
        for (const s of solids) score += Math.max(0, s.r + 30 - Math.hypot(x - s.x, y - s.y));
      }
      if (score < pathScore) { path = points; pathScore = score; }
    }
    const pathDist = (x, y) => {
      let d = 1e9;
      for (let k = 1; k < path.length; k++) d = Math.min(d, segDist(x, y, path[k - 1], path[k]));
      return d - 20;
    };

    // Küçük öğeler: suya, ağaca, patikaya binmez; olabildiğince bulutun örtmediği yere
    const scatter = (count, margin) => {
      const out = [];
      for (let i = 0; i < count * 12 && out.length < count; i++) {
        const x = rnd() * W, y = rnd() * ground;
        if (solidDist(x, y) < margin || pathDist(x, y) < margin * 0.6 || iconDist(x, y) < -cloudR * 0.4) continue;
        out.push({ x, y });
      }
      return out;
    };
    const area = Math.max(0.5, W * ground / (1920 * 1032));
    return {
      rnd, unit, pond, trees, nests, path,
      flowers: scatter(Math.round(24 * area), 30),
      stones: scatter(Math.round(12 * area), 16),
      tufts: scatter(Math.round(150 * area), 6),
      clovers: scatter(Math.round(18 * area), 14),
    };
  }

  /* ---------- Dokuları çiz ---------- */
  function blob(ctx, x, y, rx, ry, wobble, rnd, n = 26) {
    const pts = [];
    for (let i = 0; i < n; i++) {
      const a = i / n * TAU, k = 1 - wobble / 2 + wobble * rnd();
      pts.push([x + Math.cos(a) * rx * k, y + Math.sin(a) * ry * k]);
    }
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const p = pts[i], q = pts[(i + 1) % n], mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2;
      if (!i) { const o = pts[n - 1]; ctx.moveTo((o[0] + p[0]) / 2, (o[1] + p[1]) / 2); }
      ctx.quadraticCurveTo(p[0], p[1], mx, my);
    }
    ctx.closePath();
  }
  const dot = (ctx, x, y, rx, ry, color, rot = 0) => {
    ctx.fillStyle = color; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rot, 0, TAU); ctx.fill();
  };
  // Sincap yuvası: toprak höyük, koyu delik, çevresinde meşe palamudu ve kabuk kırıntıları
  function drawNest(ctx, n, rnd) {
    const snow = look.snow, st = (rnd() * 1e9) | 0;
    ctx.fillStyle = 'rgba(40,30,16,0.24)'; blob(ctx, n.x + 3, n.y + 5, 17, 11, 0.25, rng(st), 12); ctx.fill();
    const g = ctx.createRadialGradient(n.x - 4, n.y - 4, 2, n.x, n.y, 17);
    if (snow) { g.addColorStop(0, '#fbfcfe'); g.addColorStop(1, '#cfd9e4'); }
    else { g.addColorStop(0, look.leaves ? '#9a7447' : '#a8854f'); g.addColorStop(1, look.leaves ? '#6c4c2b' : '#7a5c35'); }
    ctx.fillStyle = g; blob(ctx, n.x, n.y, 16, 10.5, 0.2, rng(st), 12); ctx.fill();
    ctx.strokeStyle = 'rgba(60,40,20,0.45)'; ctx.lineWidth = 0.9; ctx.stroke();
    const h = ctx.createRadialGradient(n.x, n.y + 1, 1, n.x, n.y + 1, 6.5);
    h.addColorStop(0, '#120a05'); h.addColorStop(1, '#2d1d10');
    ctx.fillStyle = h; ctx.beginPath(); ctx.ellipse(n.x, n.y + 1, 6.4, 4.4, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(190,160,110,0.55)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(n.x, n.y + 0.4, 6.8, 4.7, 0, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
    for (let i = 0; i < 5; i++) {                                    // delik kenarında çalı çırpı
      const a = rnd() * TAU, r = 8 + rnd() * 7;
      ctx.strokeStyle = 'rgba(92,66,36,0.8)'; ctx.lineWidth = 1.1; ctx.beginPath();
      ctx.moveTo(n.x + Math.cos(a) * r, n.y + Math.sin(a) * r * 0.7); ctx.lineTo(n.x + Math.cos(a + 0.35) * (r + 6), n.y + Math.sin(a + 0.35) * (r + 6) * 0.7); ctx.stroke();
    }
    for (let i = 0; i < 4; i++) {                                    // palamutlar
      const a = rnd() * TAU, r = 14 + rnd() * 9, x = n.x + Math.cos(a) * r, y = n.y + Math.sin(a) * r * 0.75;
      dot(ctx, x + 1, y + 1.5, 3.2, 1.6, 'rgba(40,30,16,0.28)');
      dot(ctx, x, y, 3.1, 3.9, '#b07a34', rnd() * 3); dot(ctx, x, y - 2.2, 3.4, 2, '#6e4a1e');
    }
    for (let i = 0; i < 7; i++) {                                    // kırık kabuk parçaları
      const a = rnd() * TAU, r = 10 + rnd() * 16;
      dot(ctx, n.x + Math.cos(a) * r, n.y + Math.sin(a) * r * 0.75, 1.5, 0.9, snow ? '#e8e1d2' : '#d2b277', rnd() * 3);
    }
  }
  function drawPath(ctx, s) {
    const { path, rnd } = s;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const stroke = (width, color, jitter = 0) => {
      ctx.strokeStyle = color; ctx.lineWidth = width; ctx.beginPath();
      path.forEach((p, i) => ctx[i ? 'lineTo' : 'moveTo'](p.x + (rnd() - 0.5) * jitter, p.y + (rnd() - 0.5) * jitter));
      ctx.stroke();
    };
    stroke(38, look.path[0], 5);
    stroke(29, look.path[1], 3);
    stroke(24, look.path[2], 2);
    stroke(14, look.path[3], 5);
    for (let k = 1; k < path.length; k++) {
      const a = path[k - 1], b = path[k], len = Math.hypot(b.x - a.x, b.y - a.y) || 1, nx = -(b.y - a.y) / len, ny = (b.x - a.x) / len;
      for (let i = 0; i < len / 7; i++) {
        const t = rnd(), off = (rnd() - 0.5) * 22, x = a.x + (b.x - a.x) * t + nx * off, y = a.y + (b.y - a.y) * t + ny * off;
        dot(ctx, x, y, 0.8 + rnd() * 1.8, 0.7 + rnd() * 1.2, rnd() < 0.5 ? 'rgba(125,108,70,0.55)' : 'rgba(240,229,193,0.8)', rnd() * 3);
      }
      for (const side of [-1, 1]) if (rnd() < 0.75) {
        const t = rnd(), off = side * (12 + rnd() * 4), x = a.x + (b.x - a.x) * t + nx * off, y = a.y + (b.y - a.y) * t + ny * off;
        tuft(ctx, x, y, 0.65, rnd);
      }
    }
  }
  function tuft(ctx, x, y, k, rnd) {
    ctx.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      const dx = (i - 2.5) * 2.1 * k, len = (6 + rnd() * 7) * k;
      ctx.strokeStyle = look.tuft[i % 2];
      ctx.lineWidth = 1.25;
      ctx.beginPath(); ctx.moveTo(x + dx * 0.4, y);
      ctx.quadraticCurveTo(x + dx, y - len * 0.65, x + dx * 1.8, y - len * (0.7 + rnd() * 0.3));
      ctx.stroke();
    }
  }
  function stone(ctx, x, y, r, rnd) {
    const ry = r * (0.65 + rnd() * 0.2), state = (rnd() * 1e9) | 0;
    ctx.fillStyle = 'rgba(48,72,36,0.30)'; blob(ctx, x + r * 0.3, y + ry * 0.45, r, ry, 0.22, rng(state), 11); ctx.fill();
    const g = ctx.createLinearGradient(x - r, y - ry, x + r, y + ry);
    g.addColorStop(0, '#dedacb'); g.addColorStop(0.55, '#b8b3a2'); g.addColorStop(1, '#8c897d');
    ctx.fillStyle = g; blob(ctx, x, y, r, ry, 0.22, rng(state), 11); ctx.fill();
    ctx.strokeStyle = 'rgba(70,70,55,0.50)'; ctx.lineWidth = 0.9; ctx.stroke();
    dot(ctx, x - r * 0.28, y - ry * 0.3, r * 0.28, ry * 0.18, 'rgba(255,253,240,0.55)', -0.4);
    if (look.snow) dot(ctx, x - r * 0.08, y - ry * 0.34, r * 0.74, ry * 0.5, 'rgba(250,252,255,0.94)', -0.15);
  }
  function clover(ctx, x, y, rnd) {
    for (let i = 0; i < 16; i++) {
      const cx = x + (rnd() - 0.5) * 34, cy = y + (rnd() - 0.5) * 24, a = rnd() * TAU, r = 2.1 + rnd() * 1.3;
      const color = rnd() < 0.5 ? '#5f8f3c' : '#729f47';
      for (let k = 0; k < 3; k++) dot(ctx, cx + Math.cos(a + k * TAU / 3) * r, cy + Math.sin(a + k * TAU / 3) * r, r, r * 0.86, color, a + k * TAU / 3);
      dot(ctx, cx, cy, 0.8, 0.8, 'rgba(215,232,170,0.8)');
    }
  }
  const FLOWER_TYPES = [
    { petals: 8, color: '#fffdf4', center: '#f4c531', r: 3.7, narrow: 0.34 },   // papatya
    { petals: 5, color: '#dd4a32', center: '#33221c', r: 3.9, narrow: 0.72 },   // gelincik
    { petals: 5, color: '#f8d53e', center: '#d9901c', r: 3.0, narrow: 0.62 },   // düğün çiçeği
    { petals: 4, color: '#9c8be0', center: '#f3ecb8', r: 2.8, narrow: 0.55 },   // mor-mavi küçük çiçek
  ];
  function flowerCluster(ctx, x, y, rnd) {
    const type = FLOWER_TYPES[Math.floor(rnd() * FLOWER_TYPES.length)];
    const count = Math.round((7 + Math.floor(rnd() * 18)) * look.flowerSize), spread = (18 + rnd() * 26) * Math.sqrt(look.flowerSize);
    for (let i = 0; i < count; i++) {
      const a = rnd() * TAU, d = Math.sqrt(rnd()) * spread, fx = x + Math.cos(a) * d * 1.3, fy = y + Math.sin(a) * d * 0.85;
      const r = type.r * (0.65 + rnd() * 0.55), turn = rnd() * TAU;
      ctx.strokeStyle = 'rgba(58,92,36,0.75)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(fx, fy); ctx.quadraticCurveTo(fx + 1.5, fy + r, fx + 0.5, fy + r * 2); ctx.stroke();
      dot(ctx, fx + 2, fy + r * 1.9, r * 0.8, r * 0.35, 'rgba(45,70,30,0.25)');
      for (let k = 0; k < type.petals; k++) {
        const t = turn + k * TAU / type.petals;
        dot(ctx, fx + Math.cos(t) * r * 0.62, fy + Math.sin(t) * r * 0.62, r * 0.68, r * type.narrow, type.color, t);
      }
      dot(ctx, fx, fy, r * 0.34, r * 0.34, type.center);
    }
  }
  function drawPond(ctx, s) {
    const { pond: p, rnd } = s;
    const state = (rnd() * 1e9) | 0, shape = (grow) => blob(ctx, p.x, p.y, p.rx + grow, p.ry + grow, 0.2, rng(state));
    [15, 7, 2].forEach((grow, i) => { ctx.fillStyle = look.bank[i]; shape(grow); ctx.fill(); });
    const g = ctx.createRadialGradient(p.x + p.rx * 0.12, p.y + p.ry * 0.12, p.ry * 0.1, p.x, p.y, p.rx);
    g.addColorStop(0, look.water[0]); g.addColorStop(0.6, look.water[1]); g.addColorStop(1, look.water[2]);
    ctx.fillStyle = g; shape(-2); ctx.fill();
    ctx.save(); shape(-2); ctx.clip();
    ctx.filter = 'blur(7px)';
    dot(ctx, p.x - p.rx * 0.32, p.y - p.ry * 0.34, p.rx * 0.42, p.ry * 0.2, 'rgba(232,246,250,0.38)', -0.3);
    ctx.strokeStyle = 'rgba(22,52,50,0.45)'; ctx.lineWidth = 9; ctx.beginPath();
    ctx.ellipse(p.x, p.y + 6, p.rx * 0.96, p.ry * 0.96, 0, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
    ctx.filter = 'none'; ctx.restore();
    ctx.strokeStyle = 'rgba(42,74,56,0.55)'; ctx.lineWidth = 1.2; shape(-2); ctx.stroke();
    if (look.snow) {                                       // buz üstünde ince çatlaklar
      ctx.save(); shape(-2); ctx.clip(); ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 1;
      for (let i = 0; i < 7; i++) {
        let x = p.x + (rnd() - 0.5) * p.rx * 1.4, y = p.y + (rnd() - 0.5) * p.ry * 1.4, a = rnd() * TAU;
        ctx.beginPath(); ctx.moveTo(x, y);
        for (let k = 0; k < 4; k++) { a += (rnd() - 0.5) * 1.2; x += Math.cos(a) * p.rx * 0.13; y += Math.sin(a) * p.ry * 0.13; ctx.lineTo(x, y); }
        ctx.stroke();
      }
      ctx.restore();
    }
    // nilüfer
    const pads = look.snow ? 0 : 6 + Math.floor(rnd() * 4), side = rnd() * TAU;
    for (let i = 0; i < pads; i++) {
      const a = side + (rnd() - 0.5) * 2.2, d = 0.35 + rnd() * 0.45;
      const x = p.x + Math.cos(a) * p.rx * d, y = p.y + Math.sin(a) * p.ry * d, r = 6 + rnd() * 6, cut = rnd() * TAU;
      const pad = (ox, oy, color) => { ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(x + ox, y + oy); ctx.ellipse(x + ox, y + oy, r, r * 0.8, 0, cut + 0.35, cut + TAU - 0.15); ctx.closePath(); ctx.fill(); };
      pad(2.5, 3.5, 'rgba(20,50,45,0.35)'); pad(0, 0, rnd() < 0.5 ? '#628f40' : '#77a44a');
      ctx.strokeStyle = 'rgba(200,225,150,0.45)'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(cut + Math.PI) * r * 0.75, y + Math.sin(cut + Math.PI) * r * 0.6); ctx.stroke();
      if (i % 3 === 0 && !look.leaves) {
        for (let k = 0; k < 7; k++) { const t = k * TAU / 7; dot(ctx, x + Math.cos(t) * 3, y - 1 + Math.sin(t) * 2.4, 3.2, 1.5, '#f6cbd8', t); }
        dot(ctx, x, y - 1, 1.8, 1.5, '#f4c531');
      }
    }
    // Kıyıdaki sazlar ve taşlar
    for (let c = 0; c < 4; c++) {
      const a = rnd() * TAU, bx = p.x + Math.cos(a) * (p.rx + 1), by = p.y + Math.sin(a) * (p.ry + 1);
      for (let i = 0; i < 13; i++) {
        const x = bx + (rnd() - 0.5) * 30, y = by + (rnd() - 0.5) * 13, len = 14 + rnd() * 20, lean = (rnd() - 0.35) * 12;
        ctx.strokeStyle = look.reed[i % 2]; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + lean * 0.3, y - len * 0.6, x + lean, y - len); ctx.stroke();
        if (i % 4 === 0) dot(ctx, x + lean, y - len, 1.9, 4.6, '#7a4e2c', lean * 0.03);
      }
    }
    for (let i = 0; i < 9; i++) {
      const a = rnd() * TAU, grow = 3 + rnd() * 6;
      stone(ctx, p.x + Math.cos(a) * (p.rx + grow), p.y + Math.sin(a) * (p.ry + grow), 4 + rnd() * 7, rnd);
    }
  }
  function drawTree(ctx, t, rnd, index) {
    const { x, y, r } = t;
    ctx.save(); ctx.filter = 'blur(5px)';
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * TAU;
      dot(ctx, x + r * 0.5 + Math.cos(a) * r * 0.55, y + r * 0.66 + Math.sin(a) * r * 0.46, r * 0.44, r * 0.38, look.treeShadow);
    }
    dot(ctx, x + r * 0.5, y + r * 0.66, r * 0.8, r * 0.66, look.treeShadow);
    ctx.restore();
    const clump = (cx, cy, cr, color) => { ctx.fillStyle = color; blob(ctx, cx, cy, cr, cr * 0.93, 0.26, rnd, 15); ctx.fill(); };
    const leaf = look.trees[index % look.trees.length];
    const layers = [[leaf[0], 0.74, 0.44, 0], [leaf[1], 0.55, 0.38, 0.1], [leaf[2], 0.36, 0.29, 0.22], [leaf[3], 0.2, 0.19, 0.34]];
    clump(x, y, r * 0.8, leaf[0]);
    for (const [color, spread, size, lift] of layers) {
      const n = Math.round(6 + spread * 12);
      for (let i = 0; i < n; i++) {
        const a = i / n * TAU + rnd() * 0.5, d = spread * r * (0.55 + rnd() * 0.5);
        const cx = x - lift * r * 0.6 + Math.cos(a) * d, cy = y - lift * r * 0.75 + Math.sin(a) * d * 0.9, cr = r * size * (0.75 + rnd() * 0.45);
        clump(cx, cy, cr, color);
        ctx.strokeStyle = 'rgba(32,58,22,0.30)'; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.arc(cx, cy, cr * 0.82, 0.15, 1.9); ctx.stroke();
      }
    }
    for (let i = 0; i < r * 3.2; i++) {
      const a = rnd() * TAU, d = Math.sqrt(rnd()) * r * 0.95, light = Math.cos(a) * -0.6 + Math.sin(a) * -0.8;
      dot(ctx, x + Math.cos(a) * d, y + Math.sin(a) * d * 0.9, 2.4, 1.2, look.speck[light + rnd() * 0.8 > 0.45 ? 0 : 1], rnd() * 3);
    }
    if (look.blossom) for (let i = 0; i < r * 1.6; i++) {  // ilkbahar çiçekleri tacın ışık alan yanında
      const a = rnd() * TAU, d = Math.sqrt(rnd()) * r * 0.8;
      dot(ctx, x - r * 0.12 + Math.cos(a) * d, y - r * 0.14 + Math.sin(a) * d * 0.9, 2.1, 1.9, look.blossom[i % 2]);
    }
  }

  function upload(index, canvas) {
    gl.activeTexture(gl.TEXTURE9 + index);
    gl.bindTexture(gl.TEXTURE_2D, textures[index]);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }
  function build(k) {
    if (!textures) textures = [gl.createTexture(), gl.createTexture()];
    scene = layout();
    const make = () => {
      const c = document.createElement('canvas');
      c.width = Math.round(W * k); c.height = Math.round(H * k);
      const ctx = c.getContext('2d'); ctx.scale(c.width / W, c.height / H);
      return [c, ctx];
    };
    const [groundCanvas, g] = make(), [floraCanvas, f] = make();
    if (P.showDecor === 1) {
      const rnd = scene.rnd;
      drawPath(g, scene);
      if (!look.leaves && !look.snow) for (const c of scene.clovers) clover(g, c.x, c.y, rnd);
      if (look.leaves) for (const c of scene.clovers.concat(scene.trees, scene.trees, scene.trees)) {   // dökülen yapraklar
        for (let i = 0; i < 26; i++) {
          const a = rnd() * TAU, d = (c.r || 4) * 0.7 + rnd() * (c.r ? c.r * 0.9 : 26);
          dot(g, c.x + Math.cos(a) * d, c.y + Math.sin(a) * d * 0.8, 3, 1.7, look.leaves[Math.floor(rnd() * 4)], rnd() * 3);
        }
      }
      for (const t of scene.tufts) tuft(g, t.x, t.y, 0.8 + rnd() * 0.5, rnd);
      for (const p of scene.stones) {
        const n = 1 + Math.floor(rnd() * 4);
        for (let i = 0; i < n; i++) stone(g, p.x + (rnd() - 0.5) * 30, p.y + (rnd() - 0.5) * 18, (i ? 3 : 7) + rnd() * 6, rnd);
      }
      if (scene.pond) drawPond(g, scene);
      for (const n of scene.nests) drawNest(g, n, rnd);                 // ağaç gölgesi ve taç üstüne binebilsin diye ağaçtan önce
      scene.trees.forEach((t, i) => drawTree(g, t, rnd, i));
      if (look.flowers) scene.flowers.forEach((p, i) => { if (i % look.flowers === 0) flowerCluster(f, p.x, p.y, rnd); });
    }
    upload(0, groundCanvas); upload(1, floraCanvas);
  }

  /* ---------- Hareketli küçük şeyler (yerleri yalnız zamana ve tohuma bağlı) ---------- */
  const flies = new Float32Array(6 * 4), flyColors = new Float32Array(6 * 3), birds = new Float32Array(5 * 4), glows = new Float32Array(32 * 3);
  const FLY_COLORS = [[1, 0.98, 0.9], [0.98, 0.66, 0.18], [0.45, 0.68, 0.98], [0.99, 0.86, 0.26], [0.95, 0.45, 0.3], [0.98, 0.96, 0.92]];
  const hash = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7 + (seed % 1009) * 0.173) * 43758.5453; return v - Math.floor(v); };
  function animate(t, night) {
    let flyN = 0, birdN = 0, glowN = 0;
    if (P.showFauna === 1) {
      const L = P.lively === undefined ? 2 : P.lively, flyMax = [0, 3, 6, 6][L], glowMax = [0, 12, 32, 32][L], period = Math.max([38, 80, 38, 20][L], (W + 340) / 112 + 6);   // canlılık: kelebek, ateş böceği ve kuş sürüsü sıklığı
      const ground = H - TASKBAR, flowerHomes = scene.flowers;   // manzara gizliyken de bu noktalar kelebek ve ateş böceklerinin "yuvası" olur
      if (night < 1 && !look.snow && flowerHomes.length) for (let i = 0; i < flyMax; i++) {
        const home = flowerHomes[Math.floor(hash(i, 1) * flowerHomes.length)];
        const at = time => [
          home.x + 85 * Math.sin(time * (0.21 + 0.09 * hash(i, 2)) + i * 2.1) + 28 * Math.sin(time * 1.13 + i),
          home.y + 55 * Math.sin(time * (0.27 + 0.08 * hash(i, 3)) + i * 4.7) + 20 * Math.cos(time * 1.37 + i * 3),
        ];
        const a = at(t), b = at(t + 0.1), flap = 0.28 + 0.72 * Math.abs(Math.sin(t * (7 + 2 * hash(i, 4)) + i));
        flies.set([a[0], a[1], Math.atan2(b[0] - a[0], -(b[1] - a[1])), flap], flyN * 4);
        flyColors.set(FLY_COLORS[i], flyN * 3); flyN++;
      }
      // Kuş sürüsü: arada bir ekranın dışından gelip geçer
      const cycle = Math.floor(t / period), local = t - cycle * period - 6;
      if (night < 1 && local > 0) {
        const leftToRight = hash(cycle, 7) < 0.5, angle = (hash(cycle, 8) - 0.5) * 0.7, speed = 120 + 50 * hash(cycle, 9);
        const dx = (leftToRight ? 1 : -1) * Math.cos(angle), dy = Math.sin(angle);
        const startX = leftToRight ? -120 : W + 120, startY = ground * (0.15 + 0.7 * hash(cycle, 10));
        const count = 3 + Math.floor(hash(cycle, 11) * 3);
        for (let i = 0; i < count; i++) {
          const row = Math.ceil(i / 2), side = i % 2 ? 1 : -1;
          const x = startX + dx * (speed * local - row * 42) - dy * side * row * 30;
          const y = startY + dy * (speed * local - row * 42) + dx * side * row * 30;
          birds.set([x, y, Math.atan2(dx, -dy), Math.sin(t * 6.5 + i * 1.7)], birdN * 4); birdN++;
        }
      }
      if (night > 0.01 && !look.snow) {
        const homes = P.showDecor === 1 ? scene.flowers.concat(scene.trees, scene.pond ? [scene.pond, scene.pond, scene.pond] : []) : scene.tufts;
        for (let i = 0; i < glowMax && homes.length; i++) {
          const home = homes[Math.floor(hash(i, 21) * homes.length)], spread = 40 + (home.r || 20);
          const x = home.x + spread * (hash(i, 22) - 0.5) * 2 + 24 * Math.sin(t * 0.31 + i) + 9 * Math.sin(t * 0.93 + i * 5);
          const y = home.y + spread * (hash(i, 23) - 0.5) * 1.4 + 18 * Math.cos(t * 0.27 + i * 2) + 7 * Math.sin(t * 1.1 + i);
          const pulse = Math.max(0, Math.sin(t * (0.8 + hash(i, 24)) + i * 2.4));
          glows.set([x, y, night * (0.12 + 0.88 * pulse * pulse)], glowN * 3); glowN++;
        }
      }
    }
    return { flies, flyColors, flyN, birds, birdN, glows, glowN };
  }

  return {
    // Bu karede gölgelendiriciye verilecekleri döndürür; doku eskidiyse önce yeniden çizer
    prepare(t, night, k) {
      const season = seasonNow();
      const next = [W, H, seed, P.showDecor, decorEpoch, k, season].join(',');
      if (next !== signature) { signature = next; look = SEASONS[season] || SEASONS[1]; build(k); }
      const p = P.showDecor === 1 && !look.snow && scene.pond;        // buzda halka ve parıltı olmaz
      return Object.assign({ textures, look, season, pond: p ? [p.x, p.y, p.rx, p.ry] : [-1e4, -1e4, 1, 1], signature }, animate(t, night));
    },
    // Kedinin yatacağı yer sudan ve ağaçlardan uzak olmalı
    obstacles(withNests = true) {
      if (!scene || P.showDecor !== 1) return [];
      return scene.trees.concat(scene.pond ? [scene.pond] : [], withNests ? scene.nests : []);
    },
    nests() { return scene && P.showDecor === 1 ? scene.nests : []; },
    get signature() { return signature; },
  };
})();
