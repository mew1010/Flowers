// İtalyan kasabasında hareket edenler: yayalar, motosikletler ve küçük arabalar, güvercinler, kırlangıçlar, tekneler, su dalgaları, çeşme ve gece ışıkları.
// Az ve sakin; insanlar ve araçlar önce küçük görsellere çizilir, her karede yalnız basılır (güç tasarrufu).
const cityLife = (() => {
  const TAU = Math.PI * 2;
  const { rng, lineDist, boat } = cityPlan;
  const COATS = ['#b8483a', '#3d6c96', '#ebe7da', '#3d7a5c', '#c98a3a', '#6c5484', '#44566a', '#cf7086'];
  const HAIR = ['#3b2418', '#1e1a18', '#8a5a2b', '#c9a15a'];
  const CARS = ['#a8453a', '#ece4d2', '#37647a', '#d6ac46', '#54724f', '#7fb0aa'];

  // Kırık çizgi üzerinde gidilen yola göre nokta bulur
  function measure(pts) {
    const at = [0];
    for (let i = 1; i < pts.length; i++) at.push(at[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
    return { pts, at, length: at[at.length - 1] };
  }
  function along(line, s) {
    const { pts, at } = line;
    let lo = 0, hi = at.length - 1;
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (at[mid] <= s) lo = mid; else hi = mid; }
    const a = pts[lo], b = pts[hi], len = at[hi] - at[lo] || 1, t = (s - at[lo]) / len;
    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, dx: (b.x - a.x) / len, dy: (b.y - a.y) / len, i: lo };
  }
  const shown = (line, d) => { const i = Math.floor(d / 6), a = line.vis[i] || 0, b = line.vis[i + 1] || 0; return a + (b - a) * (d / 6 - i); };
  const onBridge = (p, x, y, m = 0) => p.bridges.some(b => lineDist(x, y, b.pts) < b.w / 2 + m);

  // Şehir her yerleştiğinde bir kez hesaplanır: yürünebilen yollar ve su konumları
  function prepare(p, life) {
    const covered = (x, y) => p.homes.taken(x, y) || (!onBridge(p, x, y) && p.riverGap(x, y) < 4);
    const roads = p.roads.map(s => {
      const line = measure(s.pts);
      line.width = s.w; line.kind = s.kind;
      line.open = [];
      for (let d = 0; d <= line.length; d += 6) { const q = along(line, d); line.open.push(!covered(q.x, q.y)); }
      // Yolun ucunda ve örtülen yerin kıyısında 0'a inen görünürlük: gelen geçen bir anda yok olmaz, yumuşakça belirip söner
      line.vis = line.open.map(o => o ? 1 : 0);
      for (let i = 0, k = -1; i < line.vis.length; i++) { k = line.vis[i] ? k + 1 : -1; line.vis[i] = Math.max(0, Math.min(1, k / 3)); }
      for (let i = line.vis.length, k = -1; i--;) { k = line.vis[i] || line.open[i] ? k + 1 : -1; line.vis[i] = Math.min(line.vis[i], Math.max(0, k / 3)); }
      return line;
    });
    const wide = roads.filter(l => l.kind !== 'alley');           // araçlar dar ara sokağa girmez
    // Her yaya ve araç ekranda kendine ait bir noktanın en yakınındaki yolda gezer: simge oynayınca uzaktakiler yerinde kalır
    const road = (r, list) => {
      const x = r() * p.W, y = r() * p.H;
      let best = list[0], top = Infinity;
      for (const l of list) for (let i = 0; i < l.pts.length; i += 3) {
        const q = l.pts[i], d = (q.x - x) ** 2 + (q.y - y) ** 2;
        if (d < top && l.open[Math.round(l.at[i] / 6)]) { top = d; best = l; }
      }
      return best;
    };
    // Her topluluk kendi tohumunu kullanır: birinin sayısı değişince ötekiler karışmaz
    const seeded = k => rng(p.seed ^ (5150 + k));
    const person = r => ({ coat: COATS[(r() * COATS.length) | 0], hair: HAIR[(r() * HAIR.length) | 0] });
    let r = seeded(0);
    const walkers = roads.length ? Array.from({ length: 44 }, () => Object.assign(person(r), { road: road(r, roads), s: r(), v: (8 + r() * 9) * (r() < 0.5 ? -1 : 1), side: (r() - 0.5) * 0.7, ph: r() * TAU })) : [];
    // Meydanda gezinenler: büyük alanda daha çok kişi
    r = seeded(1);
    const strollers = [];
    for (const area of life.piazzas) for (let i = Math.min(8, Math.round(area.w * area.h / 2500)); i > 0; i--)
      strollers.push(Object.assign(person(r), { area, ph: [r() * TAU, r() * TAU, r() * TAU, r() * TAU], w: 0.04 + r() * 0.07 }));
    strollers.sort(() => r() - 0.5);
    strollers.length = Math.min(strollers.length, 20);
    r = seeded(2);
    const KINDS = ['car', 'car', 'car', 'moto', 'moto', 'bike', 'bike', 'bike', 'van', 'bus', 'car', 'bike'];   // sırayla: sayı arttıkça yeni türler eklenir
    const vehicles = wide.length ? Array.from({ length: 12 }, (_, n) => { const kind = KINDS[n], slow = kind === 'bike' ? 0.45 : kind === 'bus' ? 0.75 : 1; return ({ road: road(r, wide), s: r(), v: (30 + r() * 24) * slow * (r() < 0.5 ? -1 : 1), kind, car: kind === 'car', color: CARS[(r() * CARS.length) | 0] }); }) : [];
    r = seeded(3);
    const water = measure(p.river.pts);
    // Dar yerde su hızlanır: yol, genişliğe göre ölçeklenmiş "akış mesafesi"nde eşit adımla gidilir
    const warp = [0];
    for (let i = 1; i < water.pts.length; i++) warp.push(warp[i - 1] + (water.at[i] - water.at[i - 1]) * Math.max(0.55, Math.min(1.8, p.river.half[i] / 32)));
    const flow = { pts: water.pts, at: warp, length: warp[warp.length - 1] };
    // Akıntı çizgileri: nehir boyunca üç ince şerit; köprü ve ev altında kesilir
    const currents = new Path2D();
    for (const [off, wave] of [[-0.42, 0], [0.04, 2.1], [0.46, 4.2]]) {
      let pen = false;
      water.pts.forEach((v, i) => {
        const q = along(water, water.at[i]), side = (off + Math.sin(water.at[i] / 90 + wave) * 0.09) * p.river.half[i], x = v.x - q.dy * side, y = v.y + q.dx * side;
        if (onBridge(p, x, y, 3) || p.homes.taken(x, y)) pen = false;
        else { currents[pen ? 'lineTo' : 'moveTo'](x, y); pen = true; }
      });
    }
    const ripples = Array.from({ length: Math.round(water.length / 22) }, () => ({ s: r(), off: (r() - 0.5) * 0.78, v: 9 + r() * 8, len: 5 + r() * 12, ph: r() * TAU }));
    const boats = Array.from({ length: 2 }, (_, i) => ({ s: (i + r() * 0.6) / 2, v: (11 + r() * 7) * (i % 2 ? -1 : 1), off: (i % 2 ? -0.2 : 0.2), color: CARS[(r() * CARS.length) | 0], length: (36 + r() * 12) * p.unit }));
    r = seeded(5);
    const ducks = Array.from({ length: 5 }, (_, i) => ({ s: r(), v: (3.5 + r() * 3.5) * (r() < 0.5 ? -1 : 1), off: (r() - 0.5) * 0.6, n: 3 + ((r() * 3) | 0), ph: r() * TAU, kind: i % 3 === 2 ? 'swan' : 'duck' }));
    r = seeded(4);
    const flock = life.piazzas.filter(a => a.clear > 25).sort((a, b) => b.w * b.h - a.w * a.h)[0];
    const pigeons = flock ? Array.from({ length: 10 }, () => ({ ph: r() * TAU, r: r(), a: r() * TAU, tone: r() })) : [];
    return { walkers, strollers, vehicles, water, flow, currents, ripples, boats, flock, pigeons, ducks };
  }

  /* ---------- İnsan ve araç görselleri (+x yönüne bakar) ---------- */
  const sprites = new Map();
  function sprite2(key, w, h, k, paint) {
    key = key + '@' + k;
    let s = sprites.get(key);
    if (!s) {
      s = document.createElement('canvas'); s.width = Math.ceil(w * k * 1.5); s.height = Math.ceil(h * k * 1.5);
      const c = s.getContext('2d'); c.translate(s.width / 2, s.height / 2); c.scale(s.width / w, s.height / h); paint(c);
      sprites.set(key, s);
    }
    return s;
  }
  // Gece renkleri: darken() ile tüm resmi koyulaştırmakla aynı sonuç (hava kararınca zemin hazır koyu görseldir, hareketliler doğrudan koyu renkle çizilir)
  const asIs = color => color;
  const nightTint = hex => {
    const n = parseInt(hex.slice(1), 16), f = (v, mul, add) => Math.round(v * mul / 255 * 0.76 + add * 0.24);
    return `#${[f(n >> 16, 0x4c, 8), f(n >> 8 & 255, 0x58, 12), f(n & 255, 0x94, 36)].map(v => v.toString(16).padStart(2, '0')).join('')}`;
  };
  const personSprite = (coat, hair, step, k, tint) => sprite2(coat + hair + step + tint('#ffffff'), 14, 14, k, c => {
    c.fillStyle = tint('#4a342a');
    for (const side of [-1, 1]) { c.beginPath(); c.arc((step ? 2 : -2) * side, side * 1.6, 1.2, 0, TAU); c.fill(); }
    c.fillStyle = tint(coat); c.beginPath(); c.ellipse(0, 0, 2.7, 3.9, 0, 0, TAU); c.fill();
    c.fillStyle = tint(hair); c.beginPath(); c.arc(0.6, 0, 2.15, 0, TAU); c.fill();
  });
  const VSIZE = { car: [28, 20], moto: [28, 20], bike: [20, 14], van: [34, 20], bus: [44, 20] };
  const vehicleSprite = (v, k, tint) => { const [w, h] = VSIZE[v.kind] || VSIZE.car; return { w, h, s: sprite2(v.kind + v.color + tint('#ffffff'), w, h, k, c => {
    const box = (px, py, bw, bh, r, color) => { c.fillStyle = tint(color); c.beginPath(); c.roundRect(px, py, bw, bh, r); c.fill(); };
    if (v.kind === 'car') {
      for (const wx of [-6, 5]) for (const wy of [-6.6, 4.6]) box(wx - 1, wy, 5, 2, 1, '#221c1a');
      box(-10, -5.5, 20, 11, 5, v.color); box(-5, -4.3, 10, 8.6, 3, '#3a4a54'); box(-3.5, -4.3, 5.5, 8.6, 2, v.color);
      box(8.4, -4, 1.8, 2, 1, '#fff2b8'); box(8.4, 2, 1.8, 2, 1, '#fff2b8');
    } else if (v.kind === 'van') {                                      // teslimat minibüsü: kutu kasa, ön cam
      for (const wx of [-10, 7]) for (const wy of [-7.8, 5.8]) box(wx - 1, wy, 5, 2, 1, '#221c1a');
      box(-15, -6.6, 30, 13.2, 3.4, v.color); box(-14, -5.6, 20, 11.2, 2.4, '#efe8d8'); box(8, -5, 5.6, 10, 2, '#3a4a54');
      box(14, -4.6, 1.8, 2, 1, '#fff2b8'); box(14, 2.6, 1.8, 2, 1, '#fff2b8');
    } else if (v.kind === 'bus') {                                      // küçük şehir otobüsü: uzun, çatı pencereleri
      for (const wx of [-14, 12]) for (const wy of [-8.4, 6.4]) box(wx - 1, wy, 6, 2, 1, '#221c1a');
      box(-20, -7.4, 40, 14.8, 4, '#d9a33a'); box(-18, -6.2, 28, 12.4, 2.6, '#efe3c2');
      for (let n = 0; n < 6; n++) box(-16.4 + n * 4.6, -5, 3.6, 10, 1, '#587a8c');
      box(12, -5.4, 6, 10.8, 2, '#3a4a54'); box(19, -5.2, 1.8, 2, 1, '#fff2b8'); box(19, 3.2, 1.8, 2, 1, '#fff2b8');
    } else if (v.kind === 'bike') {                                     // bisikletli: ince tekerlekler, üstten sürücü
      c.strokeStyle = tint('#221c1a'); c.lineWidth = 1.1; c.beginPath(); c.moveTo(-6, 0); c.lineTo(6.4, 0); c.moveTo(3.4, -3); c.lineTo(3.4, 3); c.stroke();
      c.fillStyle = tint(v.color); c.beginPath(); c.ellipse(-0.4, 0, 3.8, 2.4, 0, 0, TAU); c.fill();
      c.fillStyle = tint('#f0d4b0'); c.beginPath(); c.arc(1.4, 0, 1.8, 0, TAU); c.fill();
      c.fillStyle = tint('#3b2a1e'); c.beginPath(); c.arc(1.1, 0, 1.6, 0, TAU); c.fill();
    } else {
      box(-7.5, -1.2, 3, 2.4, 1, '#221c1a'); box(4.5, -1.2, 3, 2.4, 1, '#221c1a');
      box(-5.5, -2.4, 10.5, 4.8, 2.4, v.color); box(3.6, -3.4, 1.3, 6.8, 0.6, '#3a302c');
      c.fillStyle = tint('#34495e'); c.beginPath(); c.ellipse(-1.2, 0, 2.6, 3.2, 0, 0, TAU); c.fill();
      c.fillStyle = tint('#f1ead8'); c.beginPath(); c.arc(0, 0, 2.1, 0, TAU); c.fill();
    }
  }) }; };
  const stamp = (c, s, k, x, y, dx, dy, w, h) => {
    c.setTransform(dx * k, dy * k, -dy * k, dx * k, x * k, y * k);
    c.drawImage(s, -w / 2, -h / 2, w, h);
  };

  const mod = (v, m) => ((v % m) + m) % m;
  // Tüm hareketlileri çizer (gündüz renkleriyle; karartmayı sayfa yapar); farı yanan araçları döndürür, farlar karartmadan sonra yakılır
  // dark: zemin zaten tam gece görüntüsü; buradakiler koyu renkle çizilmeli
  function draw(c, p, life, a, t, night, opts, k, dark) {
    const busy = opts.life, lights = [], tint = dark ? nightTint : asIs;
    // Su dalgaları
    c.lineCap = 'round'; c.lineWidth = 1.2;
    const ripple = night > 0.5 ? '#ffd696' : '#e1faec';
    c.strokeStyle = tint(ripple) + '30';
    c.setLineDash([26, 17, 11, 31]); c.lineDashOffset = -mod(t * 13, 85); c.stroke(a.currents); c.setLineDash([]);
    // Her dalga yumuşakça belirip söner: parlaklık üç kademede toplanır, kademe başına tek çizim
    const bands = [new Path2D(), new Path2D(), new Path2D()];
    for (const w of a.ripples) {
      const glow = Math.sin(t * 0.9 + w.ph);
      if (glow <= 0) continue;
      const q = along(a.flow, mod(w.s * a.flow.length + w.v * t, a.flow.length)), n = Math.hypot(q.dx, q.dy) || 1, dx = q.dx / n, dy = q.dy / n;
      const span = 2 * p.river.half[q.i], x = q.x - dy * w.off * span, y = q.y + dx * w.off * span;
      if (onBridge(p, x, y, 3) || p.homes.taken(x, y)) continue;
      const path = bands[Math.min(2, glow * 3 | 0)];
      path.moveTo(x - dx * w.len / 2, y - dy * w.len / 2); path.quadraticCurveTo(x - dy * 1.6, y + dx * 1.6, x + dx * w.len / 2, y + dy * w.len / 2);
    }
    bands.forEach((path, i) => { c.strokeStyle = tint(ripple) + (night > 0.5 ? ['3c', '66', '90'] : ['2c', '4c', '72'])[i]; c.stroke(path); });
    // Tekneler köprünün altından geçer: köprülerin üstü kırpılır, tekne kenarda kesilip öbür yandan çıkar
    c.save(); c.beginPath(); c.rect(-1e4, -1e4, 2e4 + p.W, 2e4 + p.H);
    for (const b of p.bridges) {
      const A = b.pts[0], B = b.pts[b.pts.length - 1], L = Math.hypot(B.x - A.x, B.y - A.y) || 1, m = b.w / 2 + 3, nx = -(B.y - A.y) / L * m, ny = (B.x - A.x) / L * m, s = ny < 0 ? -1 : 1;
      c.moveTo(A.x + nx * s, A.y + ny * s + 10); c.lineTo(B.x + nx * s, B.y + ny * s + 10); c.lineTo(B.x - nx * s, B.y - ny * s); c.lineTo(A.x - nx * s, A.y - ny * s); c.closePath();   // +10: bize bakan yan yüz
    }
    c.clip('evenodd');
    if (opts.boats) for (const b of a.boats) {
      const q = along(a.water, mod(b.s * a.water.length + b.v * t, a.water.length)), half = p.river.half[q.i], x = q.x - q.dy * b.off * 2 * half, y = q.y + q.dx * b.off * 2 * half;
      if (half < 18 || p.homes.taken(x, y)) continue;      // dar boğazda tekne görünmez
      const dir = Math.sign(b.v), angle = Math.atan2(q.dy * dir, q.dx * dir);
      boat(c, x, y, angle, b.color, b.length, tint);
      c.fillStyle = tint('#ebe7da'); c.beginPath(); c.arc(x - Math.cos(angle) * b.length * 0.24, y - Math.sin(angle) * b.length * 0.24, 3, 0, TAU); c.fill();
    }
    c.restore();
    // Ördekler ve kuğular: akıntıyla yavaşça sürüklenir, dalgacık bırakır
    for (const g of a.ducks.slice(0, opts.ducks || 0)) {
      const q = along(a.water, mod(g.s * a.water.length + g.v * t, a.water.length)), half = p.river.half[q.i];
      if (half < 20) continue;
      const dir = Math.sign(g.v), ang = Math.atan2(q.dy * dir, q.dx * dir), swan = g.kind === 'swan';
      for (let n = 0; n < g.n; n++) {
        const lead = n === 0 ? 0 : -10 - n * 3.4, side = g.off * 2 * half + (n === 0 ? 0 : (n % 2 ? 1 : -1) * (3 + n * 1.5)) + Math.sin(t * 0.5 + g.ph + n) * 2;
        const x = q.x - q.dy * side + q.dx * lead * dir, y = q.y + q.dx * side + q.dy * lead * dir;
        if (onBridge(p, x, y, 4) || p.homes.taken(x, y)) continue;
        c.strokeStyle = tint('#e1faec') + '44'; c.lineWidth = 0.8; c.beginPath(); c.ellipse(x, y, 7 + Math.sin(t * 1.1 + n + g.ph) * 1.2, 4.4, ang, 0, TAU); c.stroke();
        c.fillStyle = tint(swan ? '#f4f2ea' : n === 0 ? '#8a6a3c' : '#c7ad84'); c.beginPath(); c.ellipse(x, y, swan ? 5.4 : 3.6, swan ? 3.2 : 2.4, ang, 0, TAU); c.fill();
        c.fillStyle = tint(swan ? '#f4f2ea' : n === 0 ? '#2f6a4a' : '#8a6a3c'); c.beginPath(); c.arc(x + Math.cos(ang) * (swan ? 5.6 : 3.2), y + Math.sin(ang) * (swan ? 5.6 : 3.2), swan ? 1.5 : 1.3, 0, TAU); c.fill();
        c.fillStyle = tint('#e0883a'); c.beginPath(); c.arc(x + Math.cos(ang) * (swan ? 7.2 : 4.4), y + Math.sin(ang) * (swan ? 7.2 : 4.4), 0.8, 0, TAU); c.fill();
      }
    }
    // Çeşme
    c.lineWidth = 1.1; c.strokeStyle = tint('#e8fcfa');
    const faded = c.globalAlpha;
    for (const f of life.fountains) for (let i = 0; i < 2; i++) {
      const q = mod(t * 0.4 + i / 2, 1);
      c.globalAlpha = faded * (1 - q) * 0.65; c.beginPath(); c.ellipse(f.x, f.y, f.r * (0.2 + 0.8 * q), f.r * (0.16 + 0.64 * q), 0, 0, TAU); c.stroke();
    }
    c.globalAlpha = faded;
    // Yayalar ve araçlar: önce bu karede kimlerin çizileceği hesaplanır, gölgeler tek yolda bir kerede çizilir
    const people = [], cars = [];
    const nWalk = Math.round(a.walkers.length * busy * (1 - 0.6 * night));
    for (let i = 0; i < nWalk; i++) {
      const w = a.walkers[i], d = mod(w.s * w.road.length + w.v * t, w.road.length);
      const a1 = shown(w.road, d); if (a1 < 0.02) continue;
      const q = along(w.road, d), dir = Math.sign(w.v);
      people.push([w, q.x - q.dy * w.side * w.road.width, q.y + q.dx * w.side * w.road.width, q.dx * dir, q.dy * dir, Math.sin(t * 7 + w.ph) > 0, a1]);
    }
    const nStroll = Math.round(a.strollers.length * busy * (1 - 0.55 * night));
    for (let i = 0; i < nStroll; i++) {
      const s = a.strollers[i], area = s.area, at = time => [
        area.x + area.w * (0.5 + 0.34 * Math.sin(time * s.w + s.ph[0]) + 0.14 * Math.sin(time * s.w * 2.3 + s.ph[1])),
        area.y + area.h * (0.5 + 0.34 * Math.sin(time * s.w * 1.31 + s.ph[2]) + 0.14 * Math.sin(time * s.w * 2.9 + s.ph[3]))];
      const u = at(t), v = at(t + 0.2), len = Math.hypot(v[0] - u[0], v[1] - u[1]) || 1;
      if (Math.hypot(u[0] - area.cx, u[1] - area.cy) < area.clear || p.homes.taken(u[0], u[1])) continue;
      people.push([s, u[0], u[1], (v[0] - u[0]) / len, (v[1] - u[1]) / len, Math.sin(t * 6 + i) > 0, 1]);
    }
    if (opts.vehicles) {
      const count = Math.round(Math.min(a.vehicles.length, opts.vcount) * (1 - 0.5 * night));
      for (let i = 0; i < count; i++) {
        const v = a.vehicles[i], d = mod(v.s * v.road.length + v.v * t, v.road.length);
        const a1 = shown(v.road, d); if (a1 < 0.02) continue;
        const q = along(v.road, d), dir = Math.sign(v.v), side = v.road.width * 0.2 * dir;
        cars.push([v, q.x - q.dy * side, q.y + q.dx * side, q.dx * dir, q.dy * dir, a1]);
      }
    }
    c.fillStyle = 'rgba(40,22,18,0.26)'; c.beginPath();
    // Her gölge kendi elipsinin başlangıç noktasından çizilir, yoksa sivri bir uç çıkar
    const shadow = (x, y, rx, ry, rot) => { c.moveTo(x + rx * Math.cos(rot), y + rx * Math.sin(rot)); c.ellipse(x, y, rx, ry, rot, 0, TAU); };
    for (const [, x, y, , , , a1] of people) if (a1 > 0.6) shadow(x + 3.5, y + 4, 4.2, 2.6, 0.6);
    for (const [v, x, y, , , a1] of cars) if (a1 > 0.6) { const r = v.kind === 'bus' ? 16 : v.kind === 'van' ? 12 : v.kind === 'car' ? 9 : 6; shadow(x + 4, y + 4, r, r * (v.kind === 'bike' ? 0.4 : 0.55), 0.5); }
    c.fill();
    for (const [s, x, y, dx, dy, step, a1] of people) c.globalAlpha = faded * a1, stamp(c, personSprite(s.coat, s.hair, step ? 1 : 0, k, tint), k, x, y, dx, dy, 14, 14);
    for (const [v, x, y, dx, dy, a1] of cars) {
      c.globalAlpha = faded * a1;
      const vs = vehicleSprite(v, k, tint);
      stamp(c, vs.s, k, x, y, dx, dy, vs.w, vs.h);
      if (night > 0.2 && v.kind !== 'bike' && a1 > 0.6) lights.push([x, y, Math.atan2(dy, dx)]);
    }
    c.globalAlpha = faded;
    c.setTransform(k, 0, 0, k, 0, 0);
    // Güvercinler: meydanda yem yer, arada bir hep birlikte havalanıp bir tur atar
    if (a.flock && night < 0.6) {
      const period = 29, f = a.flock;
      const local = mod(t, period);
      const flying = local < 6, u = flying ? local / 6 : 0, lift = Math.sin(u * Math.PI);
      const spread = Math.min(f.w, f.h) * 0.42, cycle = Math.floor(t / period + 1e-6);
      for (const [i, g] of a.pigeons.slice(0, opts.pigeons === undefined ? 10 : opts.pigeons).entries()) {
        const spot = n => { const ang = g.a + n * 2.4, d = f.clear + g.r * Math.max(10, spread - f.clear); return [f.cx + Math.cos(ang) * d * (f.w / Math.min(f.w, f.h)), f.cy + Math.sin(ang) * d * 0.8]; };
        const from = spot(cycle - 1), to = spot(cycle);
        let x = to[0] + Math.sin(t * 0.7 + g.ph) * 4, y = to[1] + Math.cos(t * 0.9 + g.ph) * 3, face = g.a + Math.sin(t * 0.5 + i);
        if (flying) {
          const e = u * u * (3 - 2 * u), swirl = g.ph + u * TAU * 1.2, radius = lift * (50 + g.r * 60);
          x = from[0] + (to[0] - from[0]) * e + Math.cos(swirl) * radius; y = from[1] + (to[1] - from[1]) * e + Math.sin(swirl) * radius * 0.65;
          const k = Math.min(1, lift * 4), turn = swirl + Math.PI / 2 - face;                   // kalkışta ve inişte yerdeki duruşa yumuşakça bağlanır
          x += Math.sin(t * 0.7 + g.ph) * 4 * (1 - k); y += Math.cos(t * 0.9 + g.ph) * 3 * (1 - k);
          face += Math.atan2(Math.sin(turn), Math.cos(turn)) * k;
        }
        c.fillStyle = g.tone < 0.75 ? '#7d8592' : '#e8e4da'; c.beginPath(); c.ellipse(x, y, 3.4, 2.1, face, 0, TAU); c.fill();
        if (flying && lift > 0.08) {
          const flap = 2 + Math.abs(Math.sin(t * 22 + g.ph)) * 5, px = -Math.sin(face) * flap, py = Math.cos(face) * flap;
          c.beginPath(); c.moveTo(x + Math.cos(face), y + Math.sin(face)); c.lineTo(x + px - Math.cos(face) * 3, y + py - Math.sin(face) * 3); c.lineTo(x - px - Math.cos(face) * 3, y - py - Math.sin(face) * 3); c.fill();
        }
        c.fillStyle = '#515866'; c.beginPath(); c.arc(x + Math.cos(face) * 3, y + Math.sin(face) * 3, 1.4, 0, TAU); c.fill();
      }
    }
    return lights;
  }
  // Gece: tüm resim (insanlar, araçlar, tekneler dahil) maviye çalarak koyulaşır
  function darken(c, width, height, night) {
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = night;
    c.globalCompositeOperation = 'multiply'; c.fillStyle = '#4c5894'; c.fillRect(0, 0, width, height);
    c.globalCompositeOperation = 'source-over'; c.fillStyle = 'rgba(8,12,36,0.24)'; c.fillRect(0, 0, width, height);
    c.restore();
  }
  function headlights(c, lights, night, beam) {
    for (const [x, y, angle] of lights) {
      c.save(); c.translate(x, y); c.rotate(angle); c.globalCompositeOperation = 'lighter'; c.globalAlpha = night * 0.8;
      c.drawImage(beam, 4, -15, 40, 30); c.restore();
    }
  }

  // Gökyüzü: kırlangıçlar ve ara sıra geçen üç renkli (İtalyan bayrağı) sıcak hava balonu; balonun gölgesi kasabanın üstünden kayar
  function sky(c, p, t, night, opts = {}) {
    if (night > 0.6) return;
    c.globalAlpha = 1 - night;
    const balloon = opts.balloon;
    if (balloon) {
      const period = 150, u = mod(t, period) / period, x = -50 + (p.W + 100) * u, y = p.H * (0.3 + 0.18 * Math.sin(u * 5.5 + 1)), r = 30, bob = Math.sin(t * 0.8) * 1.5;
      c.fillStyle = 'rgba(40,22,18,0.2)'; c.beginPath(); c.ellipse(x + 46, y + 78, r * 0.95, r * 0.8, 0, 0, TAU); c.fill();      // yere düşen gölge
      c.save(); c.translate(x, y + bob);
      c.fillStyle = '#5b4026'; c.fillRect(-4, r * 0.62, 8, 6);                                                                    // sepet
      c.strokeStyle = 'rgba(70,50,30,0.8)'; c.lineWidth = 0.8; c.beginPath(); c.moveTo(-r * 0.5, r * 0.28); c.lineTo(-3.4, r * 0.62); c.moveTo(r * 0.5, r * 0.28); c.lineTo(3.4, r * 0.62); c.stroke();
      const cols = ['#2f8a4f', '#f2eee2', '#cf3a32', '#2f8a4f', '#f2eee2', '#cf3a32'];
      for (let i = 0; i < 6; i++) {                                                                                               // dilimler: zarf yukarıdan dar
        const a0 = -Math.PI * 0.5 + (i / 6 - 0.5) * TAU * 0.5 - 0.0, a1 = -Math.PI * 0.5 + ((i + 1) / 6 - 0.5) * TAU * 0.5;
        c.fillStyle = cols[i]; c.beginPath(); c.moveTo(0, r * 0.5);
        c.bezierCurveTo(Math.cos(a0) * r * 1.5, Math.sin(a0) * r * 1.25 - r * 0.2, Math.cos(a0) * r * 1.1, -r * 1.1, 0, -r * 1.02);
        c.bezierCurveTo(Math.cos(a1) * r * 1.1, -r * 1.1, Math.cos(a1) * r * 1.5, Math.sin(a1) * r * 1.25 - r * 0.2, 0, r * 0.5); c.fill();
      }
      c.fillStyle = 'rgba(255,255,255,0.18)'; c.beginPath(); c.ellipse(-r * 0.32, -r * 0.35, r * 0.2, r * 0.46, 0.5, 0, TAU); c.fill();
      c.restore();
    }
    for (let i = 0; i < (opts.swallows === undefined ? 3 : opts.swallows); i++) {
      const pos = time => [
        p.W * (0.5 + 0.46 * Math.sin(time * (0.09 + i * 0.008) + i * 1.9) + 0.08 * Math.sin(time * 0.71 + i)),
        p.H * (0.45 + 0.4 * Math.sin(time * (0.12 + i * 0.006) + i * 3.1) + 0.07 * Math.cos(time * 0.83 + i * 2))];
      const a = pos(t), b = pos(t + 0.1), angle = Math.atan2(b[1] - a[1], b[0] - a[0]), flap = Math.sin(t * 11 + i * 2) * 3;
      c.save(); c.translate(a[0], a[1]); c.rotate(angle); c.fillStyle = '#2a2f45'; c.beginPath();
      c.moveTo(6, 0); c.quadraticCurveTo(0, -2, -4, -9 - flap); c.quadraticCurveTo(-1, -2, -7, -2.5); c.lineTo(-3, 0); c.lineTo(-7, 2.5); c.quadraticCurveTo(-1, 2, -4, 9 + flap); c.quadraticCurveTo(0, 2, 6, 0); c.fill(); c.restore();
    }
    c.globalAlpha = 1;
  }

  // Yumuşak bir ışık halesi (sokak lambası, far)
  function sprite(inner, w = 64, h = 64) {
    const s = document.createElement('canvas'); s.width = w; s.height = h;
    const c = s.getContext('2d'); c.translate(w / 2, h / 2); c.scale(w / 2, h / 2);
    const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, inner); g.addColorStop(1, inner.replace(/[\d.]+\)$/, '0)'));
    c.fillStyle = g; c.fillRect(-1, -1, 2, 2);
    return s;
  }
  // Gece ışıkları (saydam zemin: sokak lambaları, pencereler), karartılmış görüntünün üstüne bindirilir
  function nightLayer(width, height, life, k, glow) {
    const n = document.createElement('canvas'); n.width = width; n.height = height;
    const c = n.getContext('2d');
    c.setTransform(k, 0, 0, k, 0, 0); c.globalCompositeOperation = 'lighter';
    for (const [x, y] of life.lamps) { c.globalAlpha = 0.45; c.drawImage(glow, x - 30, y - 30, 60, 60); c.globalAlpha = 0.85; c.drawImage(glow, x - 5.5, y - 5.5, 11, 11); }
    for (const [x, y, ux, uy, w, top, h, v] of life.windows) {
      if (v > 0.62) continue;
      c.setTransform(k * ux, k * uy, 0, k, k * x, k * y);        // duvarın eğimiyle
      c.globalAlpha = 0.95; c.fillStyle = '#e8a84c'; c.fillRect(-w / 2, top, w, h);
      c.globalAlpha = 0.3; c.drawImage(glow, -11, top + h / 2 - 7, 22, 18);
    }
    return n;
  }

  return { prepare, draw, darken, headlights, sky, sprite, nightLayer };
})();
