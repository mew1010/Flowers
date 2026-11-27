// İtalyan kasabasında hareket edenler: yayalar, motosikletler ve küçük arabalar, güvercinler, kırlangıçlar, tekneler, su dalgaları, çeşme ve gece ışıkları.
// Az ve sakin; insanlar ve araçlar önce küçük görsellere çizilir, her karede yalnız basılır (güç tasarrufu).
const cityLife = (() => {
  const TAU = Math.PI * 2;
  const { rng, lineDist, inside, boat } = cityGen;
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
    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, dx: (b.x - a.x) / len, dy: (b.y - a.y) / len };
  }
  const onBridge = (p, x, y, m = 0) => p.bridges.some(b => {
    const u = b.vertical ? Math.abs(x - b.x) : Math.abs(y - b.y), v = b.vertical ? Math.abs(y - b.y) : Math.abs(x - b.x);
    return u < b.w / 2 + m && v < b.len / 2 + m;
  });

  // Şehir yerleştikten sonra bir kez hesaplanır: yürünebilen yollar ve su konumları
  function prepare(p, life) {
    const r = rng(p.seed ^ 5150);
    const covered = (x, y) => life.houses.some(h => inside(h, x, y, 3)) || (!onBridge(p, x, y) && lineDist(x, y, p.river.pts) < p.river.w / 2 + 4);
    const roads = p.hs.concat(p.vs).map(s => {
      const line = measure(s.pts);
      line.width = s.w;
      line.open = [];
      for (let d = 0; d <= line.length; d += 6) { const q = along(line, d); line.open.push(!covered(q.x, q.y)); }
      line.share = line.open.reduce((n, v) => n + (v ? 1 : 0), 0);
      return line;
    });
    const total = roads.reduce((n, l) => n + l.share, 0) || 1;
    const road = () => { let k = r() * total; for (const l of roads) { k -= l.share; if (k <= 0) return l; } return roads[0]; };
    const person = () => ({ coat: COATS[(r() * COATS.length) | 0], hair: HAIR[(r() * HAIR.length) | 0] });
    const walkers = Array.from({ length: 44 }, () => Object.assign(person(), { road: road(), s: r(), v: (8 + r() * 9) * (r() < 0.5 ? -1 : 1), side: (r() - 0.5) * 0.7, ph: r() * TAU }));
    // Meydan ve parkta gezinenler: büyük alanda daha çok kişi
    const strollers = [];
    for (const area of life.piazzas) for (let i = Math.min(4, Math.round(area.w * area.h / 14000)); i > 0; i--)
      strollers.push(Object.assign(person(), { area, ph: [r() * TAU, r() * TAU, r() * TAU, r() * TAU], w: 0.04 + r() * 0.07 }));
    strollers.sort(() => r() - 0.5);
    strollers.length = Math.min(strollers.length, 20);
    const vehicles = Array.from({ length: 6 }, () => ({ road: road(), s: r(), v: (30 + r() * 24) * (r() < 0.5 ? -1 : 1), car: r() < 0.45, color: CARS[(r() * CARS.length) | 0] }));
    const water = measure(p.river.pts);
    const ripples = Array.from({ length: Math.round(water.length / 48) }, () => ({ s: r(), off: (r() - 0.5) * 0.78, v: 7 + r() * 10, len: 6 + r() * 12, ph: r() * TAU }));
    const boats = Array.from({ length: 2 }, (_, i) => ({ s: (i + r() * 0.6) / 2, v: (11 + r() * 7) * (i % 2 ? -1 : 1), off: (i % 2 ? -0.2 : 0.2), color: CARS[(r() * CARS.length) | 0], length: (36 + r() * 12) * p.unit }));
    const flock = life.piazzas.filter(a => a.clear > 25).sort((a, b) => b.w * b.h - a.w * a.h)[0];
    const pigeons = flock ? Array.from({ length: 10 }, () => ({ ph: r() * TAU, r: r(), a: r() * TAU, tone: r() })) : [];
    return { walkers, strollers, vehicles, water, ripples, boats, flock, pigeons, shift: 0 };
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
  const vehicleSprite = (v, k, tint) => sprite2((v.car ? 'car' : 'moto') + v.color + tint('#ffffff'), 28, 20, k, c => {
    const box = (px, py, w, h, r, color) => { c.fillStyle = tint(color); c.beginPath(); c.roundRect(px, py, w, h, r); c.fill(); };
    if (v.car) {
      for (const wx of [-6, 5]) for (const wy of [-6.6, 4.6]) box(wx - 1, wy, 5, 2, 1, '#221c1a');
      box(-10, -5.5, 20, 11, 5, v.color); box(-5, -4.3, 10, 8.6, 3, '#3a4a54'); box(-3.5, -4.3, 5.5, 8.6, 2, v.color);
      box(8.4, -4, 1.8, 2, 1, '#fff2b8'); box(8.4, 2, 1.8, 2, 1, '#fff2b8');
    } else {
      box(-7.5, -1.2, 3, 2.4, 1, '#221c1a'); box(4.5, -1.2, 3, 2.4, 1, '#221c1a');
      box(-5.5, -2.4, 10.5, 4.8, 2.4, v.color); box(3.6, -3.4, 1.3, 6.8, 0.6, '#3a302c');
      c.fillStyle = tint('#34495e'); c.beginPath(); c.ellipse(-1.2, 0, 2.6, 3.2, 0, 0, TAU); c.fill();
      c.fillStyle = tint('#f1ead8'); c.beginPath(); c.arc(0, 0, 2.1, 0, TAU); c.fill();
    }
  });
  const stamp = (c, s, k, x, y, dx, dy, w, h) => {
    c.setTransform(dx * k, dy * k, -dy * k, dx * k, x * k, y * k);
    c.drawImage(s, -w / 2, -h / 2, w, h);
  };

  const mod = (v, m) => ((v % m) + m) % m;
  // Tüm hareketlileri çizer (gündüz renkleriyle; karartmayı sayfa yapar); farı yanan araçları döndürür, farlar karartmadan sonra yakılır
  // dark: zemin zaten tam gece görüntüsü; buradakiler koyu renkle çizilmeli
  function draw(c, p, life, a, t, night, opts, k, dark, cursor) {
    const busy = opts.life, lights = [], tint = dark ? nightTint : asIs;
    // Su dalgaları
    c.lineCap = 'round'; c.lineWidth = 1.2;
    const ripple = night > 0.5 ? '#ffd696' : '#e1faec';
    c.strokeStyle = tint(ripple) + (night > 0.5 ? '8c' : '66');
    c.beginPath();
    for (const w of a.ripples) {
      if (Math.sin(t * 0.9 + w.ph) <= 0.2) continue;
      const q = along(a.water, mod(w.s * a.water.length + w.v * t, a.water.length)), x = q.x - q.dy * w.off * p.river.w, y = q.y + q.dx * w.off * p.river.w;
      if (onBridge(p, x, y, 3) || life.houses.some(h => inside(h, x, y, 6))) continue;
      c.moveTo(x - q.dx * w.len / 2, y - q.dy * w.len / 2); c.quadraticCurveTo(x - q.dy * 1.6, y + q.dx * 1.6, x + q.dx * w.len / 2, y + q.dy * w.len / 2);
    }
    c.stroke();
    // Tekneler (köprünün altından geçer)
    if (opts.boats) for (const b of a.boats) {
      const q = along(a.water, mod(b.s * a.water.length + b.v * t, a.water.length)), x = q.x - q.dy * b.off * p.river.w, y = q.y + q.dx * b.off * p.river.w;
      if (onBridge(p, x, y, b.length * 0.5) || life.houses.some(h => inside(h, x, y, b.length * 0.55))) continue;
      const dir = Math.sign(b.v), angle = Math.atan2(q.dy * dir, q.dx * dir);
      boat(c, x, y, angle, b.color, b.length, tint);
      c.fillStyle = tint('#ebe7da'); c.beginPath(); c.arc(x - Math.cos(angle) * b.length * 0.24, y - Math.sin(angle) * b.length * 0.24, 3, 0, TAU); c.fill();
    }
    // Çeşme
    c.lineWidth = 1.1; c.strokeStyle = tint('#e8fcfa');
    const faded = c.globalAlpha;
    for (const f of life.fountains) for (let i = 0; i < 2; i++) {
      const q = mod(t * 0.4 + i / 2, 1);
      c.globalAlpha = faded * (1 - q) * 0.65; c.beginPath(); c.arc(f.x, f.y, f.r * (0.2 + 0.8 * q), 0, TAU); c.stroke();
    }
    c.globalAlpha = faded;
    // Yayalar ve araçlar: önce bu karede kimlerin çizileceği hesaplanır, gölgeler tek yolda bir kerede çizilir
    const people = [], cars = [];
    const nWalk = Math.round(a.walkers.length * busy * (1 - 0.6 * night));
    for (let i = 0; i < nWalk; i++) {
      const w = a.walkers[i], d = mod(w.s * w.road.length + w.v * t, w.road.length);
      if (!w.road.open[Math.round(d / 6)]) continue;
      const q = along(w.road, d), dir = Math.sign(w.v);
      people.push([w, q.x - q.dy * w.side * w.road.width, q.y + q.dx * w.side * w.road.width, q.dx * dir, q.dy * dir, Math.sin(t * 7 + w.ph) > 0]);
    }
    const nStroll = Math.round(a.strollers.length * busy * (1 - 0.55 * night));
    for (let i = 0; i < nStroll; i++) {
      const s = a.strollers[i], area = s.area, at = time => [
        area.x + area.w * (0.5 + 0.34 * Math.sin(time * s.w + s.ph[0]) + 0.14 * Math.sin(time * s.w * 2.3 + s.ph[1])),
        area.y + area.h * (0.5 + 0.34 * Math.sin(time * s.w * 1.31 + s.ph[2]) + 0.14 * Math.sin(time * s.w * 2.9 + s.ph[3]))];
      const u = at(t), v = at(t + 0.2), len = Math.hypot(v[0] - u[0], v[1] - u[1]) || 1;
      if (Math.hypot(u[0] - area.cx, u[1] - area.cy) < area.clear || life.houses.some(h => inside(h, u[0], u[1], 3))) continue;
      people.push([s, u[0], u[1], (v[0] - u[0]) / len, (v[1] - u[1]) / len, Math.sin(t * 6 + i) > 0]);
    }
    if (opts.vehicles) {
      const count = Math.round(a.vehicles.length * Math.min(1, busy * 1.5) * (1 - 0.5 * night));
      for (let i = 0; i < count; i++) {
        const v = a.vehicles[i], d = mod(v.s * v.road.length + v.v * t, v.road.length);
        if (!v.road.open[Math.round(d / 6)]) continue;
        const q = along(v.road, d), dir = Math.sign(v.v), side = v.road.width * 0.2 * dir;
        cars.push([v, q.x - q.dy * side, q.y + q.dx * side, q.dx * dir, q.dy * dir]);
      }
    }
    c.fillStyle = 'rgba(40,22,18,0.26)'; c.beginPath();
    // Her gölge kendi elipsinin başlangıç noktasından çizilir, yoksa sivri bir uç çıkar
    const shadow = (x, y, rx, ry, rot) => { c.moveTo(x + rx * Math.cos(rot), y + rx * Math.sin(rot)); c.ellipse(x, y, rx, ry, rot, 0, TAU); };
    for (const [, x, y] of people) shadow(x + 3.5, y + 4, 4.2, 2.6, 0.6);
    for (const [v, x, y] of cars) { const r = v.car ? 9 : 6; shadow(x + 4, y + 4, r, r * 0.55, 0.5); }
    c.fill();
    for (const [s, x, y, dx, dy, step] of people) stamp(c, personSprite(s.coat, s.hair, step ? 1 : 0, k, tint), k, x, y, dx, dy, 14, 14);
    for (const [v, x, y, dx, dy] of cars) {
      stamp(c, vehicleSprite(v, k, tint), k, x, y, dx, dy, 28, 20);
      if (night > 0.2) lights.push([x, y, Math.atan2(dy, dx)]);
    }
    c.setTransform(k, 0, 0, k, 0, 0);
    // Güvercinler: meydanda yem yer, arada bir hep birlikte havalanıp bir tur atar
    if (a.flock && night < 0.6) {
      const period = 29, f = a.flock;
      let local = mod(t + a.shift, period);
      // İmleç meydana gelince yerdeki sürü sıradaki kalkışı hemen yapar (saat ileri alınır)
      if (local >= 6 && cursor && Math.hypot(cursor.x - f.cx, cursor.y - f.cy) < Math.max(f.w, f.h) / 2 + 40) { a.shift += period - local; local = 0; }
      const flying = local < 6, u = flying ? local / 6 : 0, lift = Math.sin(u * Math.PI);
      const spread = Math.min(f.w, f.h) * 0.42, cycle = Math.floor((t + a.shift) / period + 1e-6);
      for (const [i, g] of a.pigeons.entries()) {
        const spot = n => { const ang = g.a + n * 2.4, d = f.clear + g.r * Math.max(10, spread - f.clear); return [f.cx + Math.cos(ang) * d * (f.w / Math.min(f.w, f.h)), f.cy + Math.sin(ang) * d * 0.8]; };
        const from = spot(cycle - 1), to = spot(cycle);
        let x = to[0] + Math.sin(t * 0.7 + g.ph) * 4, y = to[1] + Math.cos(t * 0.9 + g.ph) * 3, face = g.a + Math.sin(t * 0.5 + i);
        if (flying) {
          const e = u * u * (3 - 2 * u), swirl = g.ph + u * TAU * 1.2, radius = lift * (50 + g.r * 60);
          x = from[0] + (to[0] - from[0]) * e + Math.cos(swirl) * radius; y = from[1] + (to[1] - from[1]) * e + Math.sin(swirl) * radius * 0.65;
          face = swirl + Math.PI / 2;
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

  // Gökyüzü: arada bir geçen birkaç kırlangıç
  function sky(c, p, t, night) {
    if (night > 0.6) return;
    c.globalAlpha = 1 - night;
    for (let i = 0; i < 3; i++) {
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
  // Gece ışıkları (saydam zemin: sokak lambaları, pencereler, kubbe ışığı), karartılmış görüntünün üstüne bindirilir
  function nightLayer(width, height, life, k, glow) {
    const n = document.createElement('canvas'); n.width = width; n.height = height;
    const c = n.getContext('2d');
    c.setTransform(k, 0, 0, k, 0, 0); c.globalCompositeOperation = 'lighter';
    for (const [x, y] of life.lamps) { c.globalAlpha = 0.45; c.drawImage(glow, x - 30, y - 30, 60, 60); c.globalAlpha = 0.85; c.drawImage(glow, x - 5.5, y - 5.5, 11, 11); }
    for (const [x, y, w, h, v] of life.windows) {
      if (v > 0.62) continue;
      c.globalAlpha = 0.95; c.fillStyle = '#e8a84c'; c.fillRect(x, y, w, h);
      c.globalAlpha = 0.3; c.drawImage(glow, x + w / 2 - 11, y + h / 2 - 7, 22, 18);
    }
    if (life.dome) { const [x, y, r] = life.dome; c.globalAlpha = 0.42; c.drawImage(glow, x - r * 1.6, y - r * 1.6, r * 3.2, r * 3.2); }
    return n;
  }

  return { prepare, draw, darken, headlights, sky, sprite, nightLayer };
})();
