// İtalyan kasabası: planlama ve durağan görüntü. Sahildeki gibi her şey simgelerin uzaklık alanından doğar:
// nehir ve sokaklar evlerin çevresinden kıvrılarak geçer, kalan yerler koru, bahçe, meydan olur.
// Nehrin, ana caddelerin ve meydanların yeri oturum boyunca sabittir (plan.base); simge oynayınca yalnız çevresi değişir.
const cityPlan = (() => {
  const TAU = Math.PI * 2, G = 12;
  const rng = a => () => {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
  const mixIn = (h, n) => Math.imul(h ^ Math.round(n), 1274126177) ^ (h >>> 13);
  const hash = (a, b, c) => mixIn(mixIn(mixIn(2166136261, a), b), c) >>> 0;
  const pick = (r, list) => list[Math.floor(r() * list.length)];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const ss = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

  // Değer gürültüsü (0-1)
  function noise(seed) {
    const at = (x, y) => (hash(seed, x, y) % 100003) / 100003;
    return (x, y) => {
      const i = Math.floor(x), j = Math.floor(y), u = ss(0, 1, x - i), v = ss(0, 1, y - j);
      return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v;
    };
  }
  const len2d = (x, y) => Math.sqrt(x * x + y * y);             // Math.hypot'tan çok daha hızlı; sıcak döngülerde
  const rectDist = (x, y, r) => len2d(Math.max(r.x - x, 0, x - r.x - r.w), Math.max(r.y - y, 0, y - r.y - r.h));
  const segDist = (x, y, a, b) => {
    const dx = b.x - a.x, dy = b.y - a.y, t = clamp(((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1), 0, 1);
    return len2d(x - a.x - dx * t, y - a.y - dy * t);
  };
  const lineDist = (x, y, pts) => { let d = 1e9; for (let i = 1; i < pts.length; i++) d = Math.min(d, segDist(x, y, pts[i - 1], pts[i])); return d; };

  /* ---------- Izgarada en ucuz yol (Dijkstra, 8 komşu) ---------- */
  function route(cols, rows, sources, cost, isEnd, endCost = () => 0) {
    const g = new Float64Array(cols * rows).fill(Infinity), from = new Int32Array(cols * rows).fill(-1), heap = [];
    const push = (d, i) => {
      let k = heap.push([d, i]) - 1;
      while (k && heap[(k - 1) >> 1][0] > d) { heap[k] = heap[(k - 1) >> 1]; k = (k - 1) >> 1; }
      heap[k] = [d, i];
    };
    const pop = () => {
      const top = heap[0], last = heap.pop();
      if (heap.length) {
        let k = 0;
        for (;;) {
          let c = 2 * k + 1;
          if (c >= heap.length) break;
          if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++;
          if (heap[c][0] >= last[0]) break;
          heap[k] = heap[c]; k = c;
        }
        heap[k] = last;
      }
      return top;
    };
    for (const [i, d] of sources) { g[i] = d; push(d, i); }
    let best = -1, bestCost = Infinity;
    while (heap.length) {
      const [d, i] = pop();
      if (d > g[i]) continue;
      if (d >= bestCost) break;
      if (isEnd(i) && d + endCost(i) < bestCost) { best = i; bestCost = d + endCost(i); }
      const x = i % cols, y = (i / cols) | 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx, ny = y + dy;
        if ((!dx && !dy) || nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
        const n = ny * cols + nx, nd = d + (dx && dy ? 1.414 : 1) * cost(n);
        if (nd < g[n]) { g[n] = nd; from[n] = i; push(nd, n); }
      }
    }
    const path = [];
    for (let i = best; i >= 0; i = from[i]) path.push(i);
    return { path: path.reverse(), cost: bestCost };
  }

  // Köşeli ızgara yolunu yumuşak eğriye çevirir (seyrelt → Chaikin → eşit aralık)
  function smooth(pts, every = 4) {
    let q = pts.filter((_, i) => i % every === 0 || i === pts.length - 1);
    for (let it = 0; it < 4 && q.length > 2; it++) {
      const n = [q[0]];
      for (let i = 0; i + 1 < q.length; i++) {
        const a = q[i], b = q[i + 1];
        n.push({ x: a.x * 0.75 + b.x * 0.25, y: a.y * 0.75 + b.y * 0.25 }, { x: a.x * 0.25 + b.x * 0.75, y: a.y * 0.25 + b.y * 0.75 });
      }
      n.push(q[q.length - 1]);
      q = n;
    }
    const out = [q[0]];
    for (const p of q) if (Math.hypot(p.x - out[out.length - 1].x, p.y - out[out.length - 1].y) >= 7) out.push(p);
    if (out.length < 2) out.push(q[q.length - 1]);
    return out;
  }

  /* ======================================================================
     Plan
     ====================================================================== */
  // Simge yoksa (gizli ya da uyum kapalı) kasaba boş kalmasın: tohumdan gelen öbekler simge yerine geçer
  function hamlets(seed, W, H) {
    const rnd = rng(seed ^ 0x6a09), spots = new Map();
    for (let n = Math.round(W * H / 220000) + 3; n > 0; n--) {
      const c = Math.round(rnd() * (W - 240) / 76), r = Math.round(rnd() * (H - 300) / 100), cols = 1 + (rnd() * 3 | 0), rows = 1 + (rnd() * 3 | 0);
      for (let i = c; i < c + cols; i++) for (let j = r; j < r + rows; j++) spots.set(i + ',' + j, { x: 4 + i * 76, y: 6 + j * 100, w: 76, h: 92 });
    }
    return [...spots.values()];
  }

  const unitOf = (W, H) => clamp(Math.min(W / 1920, H / 1080), 0.7, 1.25);
  // Kayıtlı iskeleti ekran boyutuna uyarlar; her çağrıda taze kopya (plan() üstüne yazar)
  function fit(saved, W, H) {
    const at = q => ({ ...q, x: q.x * W / saved.W, y: q.y * H / saved.H }), k = unitOf(W, H) / unitOf(saved.W, saved.H);
    return {
      river: { across: saved.river.across, pts: saved.river.pts.map(at) }, mains: saved.mains.map(m => m.map(at)),
      places: saved.places.map(q => ({ ...at(q), r: q.r * k, R: q.R * k })), second: saved.second,
    };
  }

  // base: önceki planın sabit iskeleti (nehir, ana caddeler, meydanlar); yoksa yeniden kurulur
  function plan(seed, W, H, icons, base) {
    const bare = !icons.length;
    if (bare) icons = hamlets(seed, W, H);
    const rnd = rng((seed | 0) ^ 0x2c1b3c6d), unit = unitOf(W, H);
    const wind = noise(seed ^ 11), meander = noise(seed ^ 29);
    // Evin kapladığı yer simgeden büyüktür (çatı yukarı taşar): sokak, nehir ve ağaç bunun dışında kalır
    const lots = icons.map(r => ({ x: r.x - 6, y: r.y - 30, w: r.w + 12, h: r.h + 36 }));
    const iconDist = (x, y) => { let d = 600; for (const r of lots) { const v = rectDist(x, y, r); if (v < d) d = v; } return d; };
    // Izgara ekranın dışına da taşar: nehir ve sokaklar kenardan girip çıksın
    const M = 5, cols = Math.ceil(W / G) + 1 + M * 2, rows = Math.ceil(H / G) + 1 + M * 2, N = cols * rows;
    const px = i => (i % cols - M) * G, py = i => (((i / cols) | 0) - M) * G;
    const dist = new Float32Array(N), riverGap = new Float32Array(N).fill(999), roadGap = new Float32Array(N).fill(999);
    for (let i = 0; i < N; i++) dist[i] = iconDist(px(i), py(i));
    // Bir çizginin kenarına uzaklığı alana işler
    const stamp = (field, pts, half, reach = 90) => pts.forEach((p, k) => {
      const h = typeof half === 'number' ? half : half[k], R = Math.ceil((h + reach) / G), cx = Math.round(p.x / G) + M, cy = Math.round(p.y / G) + M;
      for (let y = Math.max(0, cy - R); y <= Math.min(rows - 1, cy + R); y++) for (let x = Math.max(0, cx - R); x <= Math.min(cols - 1, cx + R); x++) {
        const i = y * cols + x, d = len2d(px(i) - p.x, py(i) - p.y) - h;
        if (d < field[i]) field[i] = d;
      }
    });
    // Eğriyi simgelerden en az "room" kadar uzağa iter
    const nudge = (pts, room) => pts.forEach(p => {
      for (let it = 0; it < 3; it++) {
        const need = room - iconDist(p.x, p.y);
        if (need <= 0) break;
        const gx = iconDist(p.x + 3, p.y) - iconDist(p.x - 3, p.y), gy = iconDist(p.x, p.y + 3) - iconDist(p.x, p.y - 3), len = Math.hypot(gx, gy);
        if (!len) break;
        p.x += gx / len * need; p.y += gy / len * need;
      }
    });
    // Sabit bir yolun üstüne simge gelirse: içeride kalan parça tek geniş kavisle aynı yana alınır, sonra gerilmiş ip gibi yumuşatılır
    const pushOut = (pts, room) => {
      const raw = pts.map(p => ({ x: p.x, y: p.y })), last = pts.length - 1, keep = room * 0.75;
      const at = [0];
      for (let k = 1; k <= last; k++) at.push(at[k - 1] + len2d(raw[k].x - raw[k - 1].x, raw[k].y - raw[k - 1].y));
      for (let pass = 0; pass < 2; pass++) {
        const from = pts.map(p => ({ x: p.x, y: p.y })), runs = [], move = from.map(() => ({ x: 0, y: 0, d: 0 }));
        from.forEach((p, k) => {
          if (iconDist(p.x, p.y) > 0) return;
          const run = runs[runs.length - 1];
          if (run && at[k] - at[run[1]] < 170) run[1] = k; else runs.push([k, k]);   // yakın parçalar tek kavis olur
        });
        if (!runs.length) break;
        for (const [s, e] of runs) {
          const a = from[Math.max(0, s - 8)], b = from[Math.min(last, e + 8)], len = len2d(b.x - a.x, b.y - a.y) || 1;
          const sides = [1, -1].map(side => {
            const nx = -(b.y - a.y) / len * side, ny = (b.x - a.x) / len * side;
            let D = 0;
            for (let k = s; k <= e; k++) {
              if (iconDist(from[k].x, from[k].y) > 0) continue;
              let d = 6;
              while (d < 600 && iconDist(from[k].x + nx * d, from[k].y + ny * d) < keep) d += 6;
              D = Math.max(D, d);
            }
            return { nx, ny, D };
          });
          const { nx, ny, D } = sides[0].D <= sides[1].D ? sides[0] : sides[1], T = clamp(D * 2.6, 90, 320);
          for (let k = 0; k <= last; k++) {
            const d = D * (1 - ss(0, T, Math.max(at[s] - at[k], at[k] - at[e], 0)));
            if (d > move[k].d) move[k] = { x: nx * d, y: ny * d, d };
          }
        }
        move.forEach((v, k) => { pts[k].x += v.x; pts[k].y += v.y; });
      }
      nudge(pts, room);
      const moved = pts.map((p, k) => Math.abs(p.x - raw[k].x) + Math.abs(p.y - raw[k].y) > 0.5);
      if (!moved.includes(true)) return;
      const touched = [];
      for (let k = 1; k < last; k++) if (moved.slice(Math.max(0, k - 8), k + 9).includes(true)) touched.push(k);
      for (let it = 0; it < 40; it++) for (const k of touched) {
        const p = pts[k], x = p.x + ((pts[k - 1].x + pts[k + 1].x) / 2 - p.x) * 0.5, y = p.y + ((pts[k - 1].y + pts[k + 1].y) / 2 - p.y) * 0.5, d = iconDist(x, y);
        if (d >= keep || d >= iconDist(p.x, p.y)) { p.x = x; p.y = y; }
      }
    };

    /* Nehir: karşı kenara, simgelerden uzak ve kıvrılarak. Yatay ve dikey adaylardan ucuz olanı */
    const flow = across => {
      const a = (across ? H : W) * (0.2 + rnd() * 0.6), b = (across ? H : W) * (0.2 + rnd() * 0.6);
      const side = i => across ? i % cols : (i / cols) | 0, last = (across ? cols : rows) - 1, other = i => across ? py(i) : px(i);
      const sources = [];
      for (let i = 0; i < N; i++) if (side(i) === 0) sources.push([i, Math.abs(other(i) - a) / G * 0.8]);
      const r = route(cols, rows, sources, i => {
        const d = dist[i], edge = across ? Math.min(py(i), H - py(i)) : Math.min(px(i), W - px(i));
        return 0.4 + wind(px(i) / 190, py(i) / 190) ** 2 * 6 + (d < 30 ? 400 : d < 130 ? (130 - d) / 100 * 5 : 0) + (edge < 90 ? 2.5 : 0);
      }, i => side(i) === last, i => Math.abs(other(i) - b) / G * 0.8);
      return { across, path: r.path, score: r.cost / (across ? cols : rows) * (across ? 1 : 1.2) };
    };
    // Nehrin simgeler itmeden önceki hali
    const course = () => {
      const h = flow(true), v = flow(false), way = h.score <= v.score ? h : v;
      const rpts = smooth(way.path.map(i => ({ x: px(i), y: py(i) })), 6);
      // Açık yerde ek salınım
      let s = 0, turn = rnd() * TAU;
      return { across: way.across, pts: rpts.map((p, k) => {
        const a = rpts[Math.max(0, k - 3)], b = rpts[Math.min(rpts.length - 1, k + 3)], len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
        const ds = k ? Math.hypot(p.x - rpts[k - 1].x, p.y - rpts[k - 1].y) : 0;
        s += ds; turn += ds / (unit * (75 + meander(s / 420, 9) * 90));       // dalga boyu yol boyunca değişir: düzenli yılan kıvrımı olmaz
        const amp = clamp(iconDist(p.x, p.y) - 100, 0, 62) * Math.sin(turn);
        return { x: p.x - (b.y - a.y) / len * amp, y: p.y + (b.x - a.x) / len * amp };
      }) };
    };
    const bed = base ? base.river : course(), moved = bed.pts.map(p => ({ x: p.x, y: p.y }));
    pushOut(moved, 40);
    // Genişliğine göre dar kalan dönemeçler yayılır (iç kıyıda köşe olmaz)
    const radius = k => {
      const a = moved[Math.max(0, k - 4)], b = moved[k], c = moved[Math.min(moved.length - 1, k + 4)];
      const area = Math.abs((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)) / 2;
      return area < 1 ? Infinity : len2d(b.x - a.x, b.y - a.y) * len2d(c.x - b.x, c.y - b.y) * len2d(c.x - a.x, c.y - a.y) / (4 * area);
    };
    for (let it = 0; it < 40; it++) {
      const sharp = moved.map((_, k) => radius(k) < 85);
      if (!sharp.includes(true)) break;
      for (let k = 1; k + 1 < moved.length; k++) if (sharp.slice(Math.max(0, k - 5), k + 6).includes(true)) {
        const p = moved[k], x = p.x + ((moved[k - 1].x + moved[k + 1].x) / 2 - p.x) * 0.5, y = p.y + ((moved[k - 1].y + moved[k + 1].y) / 2 - p.y) * 0.5, d = iconDist(x, y);
        if (d >= 30 || d >= iconDist(p.x, p.y)) { p.x = x; p.y = y; }
      }
    }
    // Genişlik boş yere göre değişir: açıkta koy gibi yayılır, evlerin arasında daralır
    let half = moved.map((p, k) => clamp((iconDist(p.x, p.y) - 34) * 0.7, 24, (46 + meander(k / 18, 3) * 56) * unit));
    for (let it = 0; it < 6; it++) half = half.map((w, k) => (w + (half[k - 1] ?? w) + (half[k + 1] ?? w)) / 3);
    // Dar yerde ve keskin dönemeçte incelir; değişim noktadan noktaya yavaştır (kıyıda boğum ve çıkıntı olmaz)
    const bend = moved.map((b, k) => {
      const a = moved[Math.max(0, k - 3)], c = moved[Math.min(moved.length - 1, k + 3)];
      const area = Math.abs((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)) / 2;
      return area < 1 ? Infinity : len2d(b.x - a.x, b.y - a.y) * len2d(c.x - b.x, c.y - b.y) * len2d(c.x - a.x, c.y - a.y) / (4 * area);
    });
    half = half.map((w, k) => Math.max(14, Math.min(w, Math.min(...bend.slice(Math.max(0, k - 2), k + 3)) * 0.8 - 24, iconDist(moved[k].x, moved[k].y) - 12)));
    for (let k = 1; k < half.length; k++) half[k] = Math.min(half[k], half[k - 1] + 1.6);
    for (let k = half.length - 2; k >= 0; k--) half[k] = Math.min(half[k], half[k + 1] + 1.6);
    const river = { pts: moved, half, across: bed.across };
    stamp(riverGap, river.pts, river.half);

    const sample = field => (x, y) => {                       // dört komşu hücreden ara değer
      const gx = clamp(x / G + M, 0, cols - 1.001), gy = clamp(y / G + M, 0, rows - 1.001), i = gx | 0, j = gy | 0, u = gx - i, v = gy - j, k = j * cols + i;
      return (field[k] * (1 - u) + field[k + 1] * u) * (1 - v) + (field[k + cols] * (1 - u) + field[k + cols + 1] * u) * v;
    };
    const coast = noise(seed ^ 139), townDist = (x, y) => iconDist(x, y) + (coast(x / 58, y / 58) - 0.5) * 52 + (coast(x / 23 + 31, y / 23) - 0.5) * 14 - 24;

    /* Köprüler: düz ve nehre dik. Yaklaşan yol eğriyle bağlanır; yakında köprü varsa ondan geçilir */
    const bridges = [], most = Math.max(2, Math.round(W / 640)), gapAt = sample(riverGap);
    const nearest = q => { let best = 0, top = Infinity; river.pts.forEach((v, k) => { const d = (v.x - q.x) ** 2 + (v.y - q.y) ** 2; if (d < top) { top = d; best = k; } }); return best; };
    const normal = k => {                                      // nehre dik birim yön
      const a = river.pts[Math.max(0, k - 5)], b = river.pts[Math.min(river.pts.length - 1, k + 5)], len = len2d(b.x - a.x, b.y - a.y) || 1;
      return { x: -(b.y - a.y) / len, y: (b.x - a.x) / len };
    };
    const sideOf = q => { const k = nearest(q), n = normal(k); return (q.x - river.pts[k].x) * n.x + (q.y - river.pts[k].y) * n.y < 0 ? -1 : 1; };
    const wet = q => { const k = nearest(q); return len2d(river.pts[k].x - q.x, river.pts[k].y - q.y) - river.half[k]; };
    // a'dan (yönü u) b'ye (yönü v) yumuşak eğri
    const curve = (a, u, b, v) => {
      const d = len2d(b.x - a.x, b.y - a.y), n = Math.max(1, Math.round(d / 7)), h = d * 0.4;
      return Array.from({ length: n + 1 }, (_, i) => {
        const t = i / n, s = 1 - t, k0 = s * s * s, k1 = 3 * s * s * t, k2 = 3 * s * t * t, k3 = t * t * t;
        return { x: a.x * (k0 + k1) + u.x * h * k1 + b.x * (k2 + k3) - v.x * h * k2, y: a.y * (k0 + k1) + u.y * h * k1 + b.y * (k2 + k3) - v.y * h * k2 };
      });
    };
    const heading = (pts, k) => { const a = pts[Math.max(0, k - 2)], b = pts[Math.min(pts.length - 1, k + 2)], len = len2d(b.x - a.x, b.y - a.y) || 1; return { x: (b.x - a.x) / len, y: (b.y - a.y) / len }; };
    // Yolun k noktası ile köprü ucu (end) arasındaki yaklaşım; keskin dönüyorsa, simgeye ya da suya değiyorsa daha geriden denenir
    const approach = (pts, k, step, end, dir) => {
      for (let j = k, n = 0; j >= 0 && j < pts.length && n < 14; j += step * 4, n++) {
        const gap = len2d(pts[j].x - end.x, pts[j].y - end.y);
        if (gap < 45) continue;
        // Gidiş yönünde: yol → kiriş → köprü (ya da tersi) arasında geri dönüş olmaz
        const h = heading(pts, j), s = step < 0 ? 1 : -1, cx = (end.x - pts[j].x) / gap * s, cy = (end.y - pts[j].y) / gap * s;
        if (cx * h.x + cy * h.y < 0.4 || cx * dir.x + cy * dir.y < 0.25) continue;
        const path = step < 0 ? curve(pts[j], h, end, dir) : curve(end, dir, pts[j], h);
        if (path.every(q => len2d(q.x - end.x, q.y - end.y) < 14 || (iconDist(q.x, q.y) >= 4 && wet(q) > 6))) return { j, path };
      }
      return null;
    };
    // k yakınında simgeye değmeyen yeni köprü yeri
    const sites = (k, width) => [0, 4, -4, 9, -9, 15, -15, 22, -22].flatMap(o => {
      const c = river.pts[k + o];
      if (!c || bridges.some(b => len2d(b.x - c.x, b.y - c.y) < 250)) return [];
      const n = normal(k + o), L = river.half[k + o] + 22, ends = [-1, 1].map(s => ({ x: c.x + n.x * L * s, y: c.y + n.y * L * s })), parts = Math.ceil(L / 4);
      const pts = Array.from({ length: parts + 1 }, (_, i) => lerp(ends[0], ends[1], i / parts));
      return pts.every(q => iconDist(q.x, q.y) >= width / 2 + 6) ? [{ x: c.x, y: c.y, ends, pts, w: 0 }] : [];
    });
    // Yolun suya değen yerlerini düzenler; geçilemeyen yerde yol kıyıda biter. Dönen: yol parçaları
    const span = (pts, width, start = 0) => {
      let i = start;
      while (i < pts.length && !(gapAt(pts[i].x, pts[i].y) < 17)) i++;
      if (i === pts.length) return [pts];
      let j = i, deep = false;
      for (; j < pts.length && gapAt(pts[j].x, pts[j].y) < 17; j++) if (wet(pts[j]) < -2) deep = true;
      if (!deep) return span(pts, width, j);                                // yalnız rıhtıma yanaşıyor
      const cut = () => (i > 1 ? [pts.slice(0, i)] : []).concat(j < pts.length - 1 ? span(pts.slice(j), width) : []);
      if (i === 0 || j === pts.length) return cut();                        // suda başlayan ya da biten uç atılır
      if (sideOf(pts[i - 1]) === sideOf(pts[j])) return cut();
      const k = nearest(pts[(i + j) >> 1]), mid = river.pts[k], from = sideOf(pts[i - 1]);
      const far = b => len2d(b.x - mid.x, b.y - mid.y);
      let near = bridges.filter(b => far(b) < 250).sort((a, b) => far(a) - far(b));
      if (!near.length && bridges.length < most) near = sites(k, width);
      for (const b of near) {
        const [A, B] = from === sideOf(b.ends[0]) ? b.ends : [b.ends[1], b.ends[0]], len = len2d(B.x - A.x, B.y - A.y) || 1, dir = { x: (B.x - A.x) / len, y: (B.y - A.y) / len };
        const into = approach(pts, i - 1, -1, A, dir), out = into && approach(pts, j, 1, B, dir);
        if (!out) continue;
        if (!bridges.includes(b)) bridges.push(b);
        b.w = Math.max(b.w, width + 6);
        const parts = Math.ceil(len / 7), deck = Array.from({ length: parts - 1 }, (_, t) => lerp(A, B, (t + 1) / parts));
        const done = pts.slice(0, into.j).concat(into.path, deck, out.path);
        return span(done.concat(pts.slice(out.j + 1)), width, done.length);   // aynı yol nehri bir daha geçebilir
      }
      return cut();
    };

    /* Sokaklar */
    const roads = [], rough = new Float64Array(N).fill(-1);
    const roadCost = i => {
      const d = dist[i];
      if (rough[i] < 0) rough[i] = wind(px(i) / 95 + 40, py(i) / 95) ** 2 * 1.2;
      return (0.35 + rough[i] + (d < 12 ? 600 : d < 26 ? 0.8 : 0) + (riverGap[i] < 16 ? 7 : riverGap[i] < 34 ? 1.5 : 0)) * (roadGap[i] < 2 ? 0.28 : 1);
    };
    const lay = (raw, width, kind) => {
      const pts = raw.map(p => ({ x: p.x, y: p.y }));
      pushOut(pts, width / 2 + 12);
      // İtmeye rağmen bir evin üstünde kalan kısım kesilir
      let run = [];
      for (const q of [...pts, null]) {
        if (q && (q.x < 0 || q.y < 0 || q.x > W || q.y > H || iconDist(q.x, q.y) >= 4)) { run.push(q); continue; }
        if (run.length > 1) for (const part of span(run, width)) if (part.length > 1) { roads.push({ pts: part, w: width, kind }); stamp(roadGap, part, width / 2, 60); }
        run = [];
      }
    };
    const addRoad = (cells, width, kind) => {
      if (cells.length < 3) return null;
      const raw = smooth(cells.map(i => ({ x: px(i), y: py(i) })), kind === 'alley' ? 4 : 5);
      lay(raw, width, kind);
      return raw;
    };
    const open = (x, y, room = 24) => {                       // verilen noktaya en yakın boş hücre
      let best = -1, bd = Infinity;
      for (let i = 0; i < N; i++) { if (dist[i] < room || riverGap[i] < 20) continue; const d = (px(i) - x) ** 2 + (py(i) - y) ** 2; if (d < bd) { bd = d; best = i; } }
      return best;
    };
    // Geniş caddeler: kenardan kenara
    const edge = (side, t) => open(side === 'l' ? -50 : side === 'r' ? W + 50 : t * W, side === 't' ? -50 : side === 'b' ? H + 50 : t * H, 40);
    const mainRoads = () => {
      const mains = river.across
        ? [['l', 0.15 + rnd() * 0.3, 'r', 0.55 + rnd() * 0.35], ['t', 0.35 + rnd() * 0.4, 'b', 0.25 + rnd() * 0.5]]
        : [['t', 0.15 + rnd() * 0.3, 'b', 0.55 + rnd() * 0.35], ['l', 0.35 + rnd() * 0.4, 'r', 0.25 + rnd() * 0.5]];
      mains.push(['l', 0.75 + rnd() * 0.2, 't', 0.7 + rnd() * 0.25]);
      return mains.map(([a, ta, b, tb]) => {
        const start = edge(a, ta), end = edge(b, tb);
        return start >= 0 && end >= 0 ? addRoad(route(cols, rows, [[start, 0]], roadCost, i => i === end).path, 34 * unit, 'main') : null;
      }).filter(Boolean);
    };
    if (base) for (const raw of base.mains) lay(raw, 34 * unit, 'main');
    const mains = base ? base.mains : mainRoads();
    // Hedeften en yakın sokağa bağlan
    const connect = (start, width, kind) => {
      if (start < 0 || roadGap[start] < 14) return;
      const cost = i => roadCost(i) + (riverGap[i] < 0 && roadGap[i] >= 2 ? 25 : 0);   // sokaklar yeni köprü istemez
      addRoad(route(cols, rows, [[start, 0]], cost, i => roadGap[i] < -2).path, width, kind);
    };
    // Ev kümeleri: birbirine yakın simgeler bir mahalle
    const group = icons.map((_, i) => i), root = i => group[i] === i ? i : (group[i] = root(group[i]));
    icons.forEach((a, i) => icons.forEach((b, j) => { if (j > i && Math.max(b.x - a.x - a.w, a.x - b.x - b.w) < 46 && Math.max(b.y - a.y - a.h, a.y - b.y - b.h) < 46) group[root(i)] = root(j); }));
    const clusters = new Map();
    icons.forEach((ic, i) => { const k = root(i); if (!clusters.has(k)) clusters.set(k, []); clusters.get(k).push(ic); });
    for (const list of [...clusters.values()].sort((a, b) => b.length - a.length)) {
      const x0 = Math.min(...list.map(r => r.x)), x1 = Math.max(...list.map(r => r.x + r.w)), y0 = Math.min(...list.map(r => r.y)), y1 = Math.max(...list.map(r => r.y + r.h));
      connect(open((x0 + x1) / 2, y1 + 30), 21 * unit, 'street');
      if (list.length > 3) { connect(open(x1 + 34, (y0 + y1) / 2), 21 * unit, 'street'); connect(open((x0 + x1) / 2, y0 - 30), 15 * unit, 'alley'); }
    }
    // Ara sokaklar: boş alanlardan. Her ağ gözü kendi tohumunu kullanır: simge oynayınca uzaktakiler değişmez
    const S = 170 * unit;
    for (let gy = 0; gy * S < H; gy++) for (let gx = 0; gx * S < W; gx++) {
      const salt = hash(seed ^ 0x51, gx, gy), r = rng(salt);
      const x = (gx + 0.1 + r() * 0.8) * S, y = (gy + 0.1 + r() * 0.8) * S, i = (Math.round(y / G) + M) * cols + Math.round(x / G) + M;
      if (x > W || y > H || dist[i] < 26 || riverGap[i] < 40 || roadGap[i] < 70 || townDist(x, y) > 50) continue;
      const wide = r() < 0.25;
      connect(i, (wide ? 20 : 12) * unit, wide ? 'street' : 'alley');
    }

    // İkinci köprü: ekranın alt yarısında, en aşağıdan başlayarak; iki ayağı en yakın sokağa bağlanır. Sığmazsa denenen yol geri alınır
    let second = base ? base.second : undefined;              // önceki planda tutan yer: önce o denenir (köprü zıplamaz, arama kısalır)
    if (bridges.length < 2) {
      const dry = i => roadCost(i) + (riverGap[i] < 8 ? 500 : 0);
      const lower = river.pts.map((c, k) => ({ c, k }))
        .filter(({ c }) => c.x > 60 && c.x < W - 60 && c.y > H * 0.45 && c.y < H - 50)
        .sort((a, b) => b.c.y - a.c.y);
      // Köprü ucundan "reach" kadar düz ilerleyip oradan en yakın sokağa
      const leg = (b, e, reach) => {
        const far = lerp(b, e, 1 + reach), start = open(far.x, far.y, 20);
        if (start < 0 || sideOf({ x: px(start), y: py(start) }) !== sideOf(e) || len2d(px(start) - far.x, py(start) - far.y) > 70) return null;
        const cells = route(cols, rows, [[start, 0]], dry, i => roadGap[i] < -2).path, pts = cells.map(i => ({ x: px(i), y: py(i) }));
        return !cells.length ? null : pts.length > 2 ? smooth(pts, 5) : pts;
      };
      const tries = lower.filter((_, n) => n % 4 === 0).map(v => v.k);
      if (second !== undefined) tries.unshift(second);
      for (const k of tries) {
        if (bridges.length >= 2) break;
        if (bridges.some(b => len2d(b.x - river.pts[k].x, b.y - river.pts[k].y) < 300)) continue;
        const [b] = sites(k, 15 * unit);
        if (!b) continue;
        for (const reach of [0.6, 1.6]) {
          const legs = b.ends.map(e => leg(b, e, reach));
          if (!legs[0] || !legs[1]) continue;
          const [A, B] = b.ends, parts = Math.ceil(len2d(B.x - A.x, B.y - A.y) / 7);
          const deck = Array.from({ length: parts + 1 }, (_, t) => lerp(A, B, t / parts));
          const had = bridges.length, count = roads.length, gaps = roadGap.slice(), widths = bridges.map(q => q.w);
          lay(legs[0].slice().reverse().concat(deck, legs[1]), 15 * unit, 'street');
          const made = bridges[had], mid = made && made.pts[made.pts.length >> 1];
          if (mid && roads.slice(count).some(r => lineDist(mid.x, mid.y, r.pts) < 5)) { second = k; break; }
          bridges.length = had; roads.length = count; roadGap.set(gaps);
          widths.forEach((w, n) => { bridges[n].w = w; });
        }
      }
    }

    // Boşlukta biten sokak ucu: ekran kenarına, kasabaya ya da başka yola vardığı yere kadar kısaltılır
    const arrives = (q, self) => q.x < 14 || q.y < 14 || q.x > W - 14 || q.y > H - 14 || townDist(q.x, q.y) < 22 || roads.some(o => o !== self && lineDist(q.x, q.y, o.pts) < o.w / 2 + 6);
    for (let pass = 0; pass < 2; pass++) for (let n = roads.length - 1; n >= 0; n--) {
      const r = roads[n];
      if (r.kind === 'main') continue;
      let a = 0, b = r.pts.length - 1;
      while (a < b && !arrives(r.pts[a], r)) a++;
      while (b > a && !arrives(r.pts[b], r)) b--;
      r.pts = r.pts.slice(a, b + 1);
      r.loose = [r.pts[0], r.pts[r.pts.length - 1]].map(q => !(q.x < 14 || q.y < 14 || q.x > W - 14 || q.y > H - 14 || roads.some(o => o !== r && lineDist(q.x, q.y, o.pts) < o.w / 2 + 6)));
      if (r.pts.length < (r.loose[0] || r.loose[1] ? 16 : 4)) roads.splice(n, 1);      // boşta biten parça en az ~110 px
    }
    roadGap.fill(999);
    for (const r of roads) stamp(roadGap, r.pts, r.w / 2, 60);

    /* Meydanlar ve kilise: en geniş boşluklar */
    const places = [];
    const widest = (need, nearRoad, home) => {             // home: en geniş yer yerine o noktaya en yakın yeterli yer
      let best = null, top = -Infinity;
      for (let i = 0; i < N; i++) {
        const x = px(i), y = py(i);
        if (x < 80 || y < 80 || x > W - 80 || y > H - 120) continue;
        let room = Math.min(dist[i] - 20, riverGap[i] - 24, nearRoad ? 999 : roadGap[i] - 6);
        for (const q of places) room = Math.min(room, Math.hypot(q.x - x, q.y - y) - q.r - 130);
        if (nearRoad && roadGap[i] > 40) continue;
        room = Math.min(room, 120 * unit) + wind(x / 60, y / 60) * 6;
        const score = home ? -Math.hypot(x - home.x, y - home.y) : room;
        if (room > need && score > top) { top = score; best = { x, y, r: Math.min(room, 112 * unit) }; }
      }
      if (best) places.push(best);
      return best;
    };
    if (!base) {
      const church = widest(70 * unit, false); if (church) church.kind = 'church';
      for (let k = 0; k < 2; k++) { const q = widest(52 * unit, true); if (q) { q.kind = 'piazza'; q.r *= 0.85; } }
      for (const q of places) q.R = q.r;
    } else {
      const lost = [];
      for (const q of base.places) {                          // simge ya da nehir yaklaşınca küçülür, çok sıkışırsa taşınır
        const i = (Math.round(q.y / G) + M) * cols + Math.round(q.x / G) + M, r = Math.min(q.R, dist[i] - 14, riverGap[i] - 18);   // widest'in 6 px'lik gürültü payı
        if (r >= q.R * (q.kind === 'church' ? 0.8 : 0.6)) places.push({ ...q, r }); else lost.push(q);
      }
      for (const old of lost) {                               // base değişmez: yer açılınca eski noktasına döner
        const church = old.kind === 'church', need = (church ? 70 : 52) * unit;
        const q = widest(Math.max(need, old.R * 0.8), !church, old) || widest(need, !church, old);
        if (q) { q.kind = old.kind; if (!church) q.r *= 0.85; q.R = q.r; }
      }
    }

    const p = { seed, W, H, unit, icons, bare, river, roads, places, dist: sample(dist), riverGap: sample(riverGap), roadGap: sample(roadGap), iconDist, townDist };
    p.base = base || { river: bed, mains, places: places.map(q => ({ ...q })) };
    p.base.second = second;
    p.bridges = bridges.filter(b => { const m = b.pts[b.pts.length >> 1]; return roads.some(r => lineDist(m.x, m.y, r.pts) < 5); });
    p.homes = town(p);
    return p;
  }
  /* ======================================================================
     Fırçalar
     ====================================================================== */
  const disc = (c, x, y, r, color, ry = r, rot = 0) => { c.fillStyle = color; c.beginPath(); c.ellipse(x, y, r, ry, rot, 0, TAU); c.fill(); };
  const box = (c, x, y, w, h, color, round = 0) => { c.fillStyle = color; c.beginPath(); c.roundRect(x, y, w, h, round); c.fill(); };
  const line = (c, pts, width, color) => {
    c.strokeStyle = color; c.lineWidth = width; c.lineJoin = c.lineCap = 'round';
    c.beginPath(); pts.forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](p.x, p.y)); c.stroke();
  };
  const shade = (hex, k) => {
    const n = parseInt(hex.slice(1), 16), f = v => clamp(Math.round(k > 0 ? v + (255 - v) * k : v * (1 + k)), 0, 255);
    return `rgb(${f(n >> 16)},${f(n >> 8 & 255)},${f(n & 255)})`;
  };

  /* ---------- Zemin: evlerin dibi taşlık, çevresi toprak, sonra yeşil; hepsi yumuşak geçişle ---------- */
  function ground(c, p) {
    const S = 3, w = Math.ceil(p.W / S), h = Math.ceil(p.H / S), img = new ImageData(w, h);
    const big = noise(p.seed ^ 61), mid = noise(p.seed ^ 67), fine = noise(p.seed ^ 71), edge = noise(p.seed ^ 139);
    const PAVE = [212, 188, 150], EARTH = [188, 160, 112], GRASS = [132, 160, 82], DEEP = [88, 128, 66];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const X = x * S, Y = y * S, built = p.homes.density(X, Y - 8);          // taşlık ev dibinin biraz önüne taşar
      const wavy = built ? (edge(X / 31, Y / 31) - 0.5) * 0.34 + (edge(X / 11 + 31, Y / 11) - 0.5) * 0.16 : 0;
      const green = big(X / 210, Y / 210) * 0.72 + mid(X / 55, Y / 55) * 0.28;
      const grass = ss(0.30, 0.46, green), deep = ss(0.55, 0.72, green);
      const soil = built ? ss(0.02, 0.34, built + wavy * 0.6) : 0, pave = built ? ss(0.26, 0.66, built + wavy) : 0;
      const tuft = ((hash(p.seed ^ 79, x, y) % 1000) / 1000 - 0.5) * (8 + 10 * grass);                       // çim tutamları, toprakta kum tanesi
      const dry = ss(0.55, 0.8, mid(X / 140 + 50, Y / 140)) * grass * (1 - deep) * 18;                         // yer yer sararmış çim
      const grain = (fine(X / 9, Y / 9) - 0.5) * 22 + (fine(X / 3.5 + 90, Y / 3.5) - 0.5) * 14 + tuft, o = (y * w + x) * 4;
      for (let k = 0; k < 3; k++) {
        let v = EARTH[k] + (GRASS[k] - EARTH[k]) * grass;
        v += (DEEP[k] - v) * deep; v += (EARTH[k] - v) * soil; v += (PAVE[k] - v) * pave;
        img.data[o + k] = v + grain * (k === 2 ? 0.7 : 1) + dry * (k === 0 ? 1 : k === 1 ? 0.55 : -0.3);
      }
      img.data[o + 3] = 255;
    }
    const low = document.createElement('canvas'); low.width = w; low.height = h;
    low.getContext('2d').putImageData(img, 0, 0);
    c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
    c.drawImage(low, 0, 0, w * S, h * S);
  }

  /* ---------- Sokaklar ---------- */
  function streets(c, p) {
    const order = [...p.roads].sort((a, b) => a.w - b.w);
    // Boşta biten uç son 60 px'de incelir: sokak birden kesilmez, patikaya döner
    const thin = order.map(r => {
      const at = [0];
      for (let i = 1; i < r.pts.length; i++) at.push(at[i - 1] + Math.hypot(r.pts[i].x - r.pts[i - 1].x, r.pts[i].y - r.pts[i - 1].y));
      return at.map(d => 0.3 + 0.7 * Math.min(r.loose?.[0] ? ss(0, 60, d) : 1, r.loose?.[1] ? ss(0, 60, at[at.length - 1] - d) : 1));
    });
    const paint = (extra, color) => order.forEach((r, n) => {
      const k = thin[n], width = r.w + extra(r);
      if (!r.loose?.includes(true)) return line(c, r.pts, width, color(r));
      for (let i = 1; i < r.pts.length; i++) line(c, [r.pts[i - 1], r.pts[i]], width * (k[i - 1] + k[i]) / 2, color(r));
    });
    paint(r => r.kind === 'main' ? 11 : 5, () => '#a88f6d');
    paint(() => 0, r => r.kind === 'main' ? '#e8d9b8' : r.kind === 'street' ? '#e2d0aa' : '#d6c096');
    order.forEach((r, n) => { for (let i = 1; i < r.pts.length; i++) {   // parke taşları
      const a = r.pts[i - 1], b = r.pts[i], len = Math.hypot(b.x - a.x, b.y - a.y) || 1, rnd = rng(hash(p.seed ^ 83, a.x, a.y)), w = r.w * thin[n][i];
      for (let k = 0; k < w * len / 26; k++) {
        const t = rnd(), off = (rnd() - 0.5) * Math.max(0, w - 4), tone = rnd();
        disc(c, a.x + (b.x - a.x) * t - (b.y - a.y) / len * off, a.y + (b.y - a.y) * t + (b.x - a.x) / len * off, 0.9 + rnd() * 1.3,
          tone < 0.4 ? 'rgba(140,108,72,0.24)' : tone < 0.8 ? 'rgba(255,246,222,0.32)' : 'rgba(95,80,62,0.22)', 0.8 + rnd() * 0.9, rnd() * 3);
      }
    } });
    for (const r of order) if (r.kind === 'main') { c.setLineDash([2, 13]); line(c, r.pts, 3, 'rgba(150,116,78,0.45)'); c.setLineDash([]); }
  }

  /* ---------- Nehir ve köprüler ---------- */
  // Kıyı katmanları parça parça yuvarlak uçlu kalın çizgidir: dönemeç ne kadar keskin olsa da katlanıp çıkıntı yapmaz
  function band(c, p, extra, color, scale = 1, wobble = 0) {
    const { pts, half } = p.river, n = noise(p.seed ^ 97);
    for (let k = 1; k < pts.length; k++) line(c, [pts[k - 1], pts[k]], 2 * Math.max(2, (half[k - 1] + half[k]) / 2 * scale + extra + (n(k / 4, 1) - 0.5) * wobble), color);
  }
  function water(c, p) {
    const rnd = rng(p.seed ^ 101), { pts, half } = p.river;
    band(c, p, 17, '#dcc9a2', 1, 7);                                 // kıyı yürüyüş yolu
    band(c, p, 8, '#8f7658', 1, 6); band(c, p, 5, '#cdb68c', 1, 5);  // taş rıhtım
    for (let k = 1; k < pts.length; k++) {                           // rıhtım taşları: kıyı boyunca derzler
      const a = pts[k - 1], b = pts[k], len = Math.hypot(b.x - a.x, b.y - a.y) || 1, nx = -(b.y - a.y) / len, ny = (b.x - a.x) / len, h2 = (half[k - 1] + half[k]) / 2;
      for (let t = 0; t < len; t += 8) for (const sd of [-1, 1]) {
        const x = a.x + (b.x - a.x) * t / len + nx * sd * (h2 + 6.5), y = a.y + (b.y - a.y) * t / len + ny * sd * (h2 + 6.5);
        line(c, [{ x: x - nx * 2.2, y: y - ny * 2.2 }, { x: x + nx * 2.2, y: y + ny * 2.2 }], 0.8, 'rgba(90,70,48,0.35)');
      }
    }
    band(c, p, 0, '#3fb8b4', 1, 7);                                  // sığ turkuaz kenar
    band(c, p, -6, '#24a3ad', 0.94, 10); band(c, p, -3, '#168c9f', 0.66, 14); band(c, p, 0, '#11788f', 0.34, 12);
    for (let i = 0; i < pts.length * 3; i++) {                       // akıntı çizgileri: suyun yönünde kısa, ince, kıvrık izler
      const k = 2 + Math.floor(rnd() * (pts.length - 4)), a = pts[k - 1], b = pts[k + 1], ang = Math.atan2(b.y - a.y, b.x - a.x), off = (rnd() - 0.5) * half[k] * 1.6;
      const x = pts[k].x - Math.sin(ang) * off, y = pts[k].y + Math.cos(ang) * off, L = 8 + rnd() * 22, bend = (rnd() - 0.5) * 6;
      c.strokeStyle = rnd() < 0.6 ? 'rgba(210,250,244,0.22)' : 'rgba(6,58,74,0.18)'; c.lineWidth = 0.8 + rnd() * 0.7;
      c.beginPath(); c.moveTo(x - Math.cos(ang) * L / 2, y - Math.sin(ang) * L / 2);
      c.quadraticCurveTo(x - Math.sin(ang) * bend, y + Math.cos(ang) * bend, x + Math.cos(ang) * L / 2, y + Math.sin(ang) * L / 2); c.stroke();
    }
    for (let i = 0; i < pts.length * 2.2; i++) {                     // su pırıltıları
      const k = 1 + Math.floor(rnd() * (pts.length - 1)), a = pts[k - 1], b = pts[k], len = Math.hypot(b.x - a.x, b.y - a.y) || 1, off = (rnd() - 0.5) * half[k] * 1.7;
      disc(c, a.x - (b.y - a.y) / len * off, a.y + (b.x - a.x) / len * off, 3 + rnd() * 13, rnd() < 0.55 ? 'rgba(190,246,232,0.20)' : 'rgba(6,60,78,0.14)', 0.8 + rnd() * 1.5, Math.atan2(b.y - a.y, b.x - a.x));
    }
  }
  function bridges(c, p) {
    for (const { pts, w } of p.bridges) {
      const A = pts[0], B = pts[pts.length - 1], len = Math.hypot(B.x - A.x, B.y - A.y) || 1;
      let nx = -(B.y - A.y) / len, ny = (B.x - A.x) / len;
      if (ny < 0) { nx = -nx; ny = -ny; }                                    // n: bize bakan (alttaki) yan
      const at = (t, off = 0, drop = 0) => ({ x: A.x + (B.x - A.x) * t + nx * off, y: A.y + (B.y - A.y) * t + ny * off + drop });
      const arches = clamp(Math.round((len - 44) / 48), 1, 3), edge = 20 / len, step = (1 - edge * 2) / arches, half = w / 2;
      c.strokeStyle = 'rgba(6,44,52,0.32)'; c.lineWidth = w; c.lineCap = 'butt'; c.beginPath(); c.moveTo(A.x + 10, A.y + 19); c.lineTo(B.x + 10, B.y + 19); c.stroke();
      for (let i = 1; i < arches; i++) for (const s of [-1, 1]) {            // suyu yaran sivri ayaklar
        const t = edge + step * i, d = 9 / len;
        poly(c, [at(t - d, s * (half - 2), 5), at(t, s * (half + 11), 7), at(t + d, s * (half - 2), 5)], s > 0 ? '#8d7458' : '#b39a78');
      }
      poly(c, [at(0, half), at(1, half), at(1, half, 12), at(0, half, 12)], '#b59a76');      // yan yüz
      for (let i = 0; i < arches; i++) {                                      // kemer boşlukları
        const a = at(edge + step * (i + 0.08), half, 12), b = at(edge + step * (i + 0.92), half, 12), m = at(edge + step * (i + 0.5), half, -1);
        c.fillStyle = '#0f4f60'; c.beginPath(); c.moveTo(a.x, a.y); c.quadraticCurveTo(m.x, m.y, b.x, b.y); c.fill();
        c.strokeStyle = '#e6d6b4'; c.lineWidth = 1.6; c.stroke();
      }
      for (const [t, d] of [[0, 1 / len], [1, -1 / len]]) poly(c, [at(t - d * 6, half + 7), at(t + d * 10, half), at(t + d * 10, -half), at(t - d * 6, -half - 7)], '#b8a07f');   // kıyıya açılan başlıklar
      const deck = k => [at(0, k), at(1, k), at(1, -k), at(0, -k)];
      poly(c, deck(half + 0.5), '#d9c39c'); poly(c, deck(half - 4), '#e6d5b0');
      { const rnd = rng(hash(p.seed ^ 89, Math.round(A.x), Math.round(A.y)));                 // eskimiş taş döşeme
        for (let i = 0; i < len * w / 14; i++) { const q = at(rnd(), (rnd() - 0.5) * (w - 9)); disc(c, q.x, q.y, 0.9 + rnd() * 1.4, rnd() < 0.5 ? 'rgba(150,118,80,0.25)' : 'rgba(255,248,226,0.35)', 0.8 + rnd()); } }
      c.strokeStyle = 'rgba(140,108,72,0.35)'; c.lineWidth = 1; c.beginPath();
      for (let s = 7; s < len - 4; s += 7) { const a = at(s / len, half - 5), b = at(s / len, 5 - half); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); }
      c.stroke();
      const posts = Math.max(1, Math.round(len / 18));
      for (const s of [-1, 1]) {                                              // taş korkuluk
        line(c, [at(0, s * (half - 1)), at(1, s * (half - 1))], 4.5, '#8c7358');
        line(c, [at(0, s * (half - 1), -2), at(1, s * (half - 1), -2)], 2.6, '#f2e6c8');
        for (let k = 0; k <= posts; k++) { const q = at(k / posts, s * (half - 1), -2); disc(c, q.x, q.y, 2.4, '#f7edd3'); }
      }
    }
  }
  function boats(c, p) {
    const { pts, half } = p.river, COLORS = ['#f4efe2', '#f4efe2', '#f4efe2', '#d9682f', '#2e6f9e', '#c0392f', '#e8c04a', '#3d8a62'];
    for (let k = 4; k < pts.length - 4; k += 3) {
      const rnd = rng(hash(p.seed ^ 107, k, 0));
      if (rnd() > 0.55 || half[k] < 22 || p.roadGap(pts[k].x, pts[k].y) < half[k] + 26) continue;
      const a = pts[k - 2], b = pts[k + 2], angle = Math.atan2(b.y - a.y, b.x - a.x), moored = rnd() < 0.72;
      const off = (rnd() < 0.5 ? -1 : 1) * (moored ? half[k] - 13 : rnd() * half[k] * 0.45);
      const x = pts[k].x - Math.sin(angle) * off, y = pts[k].y + Math.cos(angle) * off;
      boat(c, x, y, angle + (moored ? (rnd() < 0.5 ? 0.9 : -0.9) + (rnd() - 0.5) * 0.4 : (rnd() - 0.5) * 0.3), pick(rnd, COLORS), (moored ? 18 + rnd() * 12 : 30 + rnd() * 18) * p.unit);
    }
  }
  // tint: hava kararınca tekne rengini koyulaştırır
  function boat(c, x, y, angle, color, length, tint = v => v) {
    c.save(); c.translate(x, y); c.rotate(angle);
    const L = length, B = length * 0.2;
    const hull = (ox, oy, k, fill) => { c.fillStyle = fill; c.beginPath(); c.moveTo(ox - L * k, oy); c.quadraticCurveTo(ox - L * 0.3, oy - B * 1.7 * k, ox + L * k, oy); c.quadraticCurveTo(ox - L * 0.3, oy + B * 1.7 * k, ox - L * k, oy); c.fill(); };
    hull(3, 4, 0.5, 'rgba(10,35,40,0.35)'); hull(0, 0, 0.5, tint(color)); hull(0, 0, 0.36, tint('#c99a6a'));
    c.fillStyle = tint('#7b5436'); c.fillRect(-L * 0.12, -B * 0.5, 3, B); c.fillRect(L * 0.1, -B * 0.42, 3, B * 0.84);
    c.restore();
  }

  /* ---------- Bitkiler ---------- */
  function tree(c, x, y, r, rnd, kind) {
    if (kind === 'cypress') {
      disc(c, x + r * 1.1, y + r * 1.4, r * 0.55, 'rgba(30,36,18,0.28)', r * 1.7, -0.68);
      disc(c, x, y, r * 0.62, '#28492e', r * 1.55); disc(c, x - r * 0.15, y - r * 0.25, r * 0.42, '#3d6a40', r * 1.1); disc(c, x - r * 0.25, y - r * 0.55, r * 0.18, '#648f50', r * 0.5);
      return;
    }
    const colors = kind === 'pine' ? ['#2f5233', '#44703c', '#6b9449'] : kind === 'olive' ? ['#5f7658', '#80966b', '#a7b98c'] : kind === 'lemon' ? ['#3f6b30', '#5b8a3a', '#84ad49'] : ['#47703a', '#639148', '#8bb65a'];
    disc(c, x + r * 0.5, y + r * 0.65, r, 'rgba(36,44,20,0.28)', r * 0.78);
    colors.forEach((color, layer) => {
      const n = 7 - layer * 2;
      for (let i = 0; i < n; i++) {
        const a = i / n * TAU + rnd() * 1.4, d = r * (0.5 - layer * 0.14);
        disc(c, x - layer * r * 0.12 + Math.cos(a) * d, y - layer * r * 0.17 + Math.sin(a) * d * (kind === 'pine' ? 0.7 : 1), r * (0.55 - layer * 0.1), color, r * (0.55 - layer * 0.1) * (kind === 'pine' ? 0.74 : 0.95));
      }
    });
    for (let i = 0; i < 6 + r * 0.6; i++) {                          // yaprak dokusu: üst solda ışık benekleri, içte koyu boşluklar
      const a = rnd() * TAU, d = rnd() * r * 0.75, lx = x + Math.cos(a) * d, ly = y + Math.sin(a) * d * 0.9;
      const lit = (Math.cos(a) * -0.6 + Math.sin(a) * -0.8) * d / r;
      disc(c, lx, ly, 0.9 + rnd() * 1.4, lit > 0.15 ? 'rgba(235,245,170,0.35)' : 'rgba(20,40,16,0.22)');
    }
    if (kind === 'lemon') for (let i = 0; i < 6; i++) disc(c, x + (rnd() - 0.5) * r * 1.3, y + (rnd() - 0.5) * r * 1.1, 1.7, '#f4cf3e');
  }
  function flowers(c, x, y, r, rnd, color) {
    disc(c, x + 2, y + 3, r, 'rgba(40,40,20,0.22)', r * 0.7);
    for (let i = 0; i < 9; i++) disc(c, x + (rnd() - 0.5) * r * 1.7, y + (rnd() - 0.5) * r, 2 + rnd() * 2.4, rnd() < 0.35 ? '#4f7f38' : color);
  }
  function greenery(c, p, taken) {
    const grove = noise(p.seed ^ 61), kindN = noise(p.seed ^ 127), items = [];
    const clear = (x, y, m, r = 0) => !taken(x, y) && !taken(x, y - r) && p.iconDist(x, y) > m && p.riverGap(x, y) > m + 8 && p.roadGap(x, y) > Math.max(m * 0.75, r + 3) && !p.places.some(q => Math.hypot(q.x - x, q.y - y) < q.r + m * 0.6);
    // Her hücre kendi tohumunu kullanır: simge oynayınca uzaktaki bitkiler değişmez
    for (let gy = -10; gy < p.H + 20; gy += 21) for (let gx = -10; gx < p.W + 20; gx += 21) {
      const salt = hash(p.seed ^ 113, gx, gy), rnd = rng(salt);
      const x = gx + (rnd() - 0.5) * 19, y = gy + (rnd() - 0.5) * 19, g = grove(x / 210, y / 210), k = kindN(x / 130, y / 130), roll = rnd(), size = rnd();
      const put = (r, kind, m) => { if (clear(x, y, m, kind === 'flower' ? 0 : r)) items.push({ x, y, r, kind, salt }); };
      if (g > 0.5 && roll < (g - 0.46) * 3) put(8 + size * 10, k < 0.36 ? 'pine' : k > 0.66 ? 'olive' : roll < 0.07 ? 'cypress' : 'round', 15);
      else if (g > 0.4 && g <= 0.5 && roll < 0.28) put(6 + size * 5, k < 0.5 ? 'lemon' : 'cypress', 13);
      else if (roll > 0.955) put(5 + size * 5, 'flower', 9);
      else if (roll < 0.3 && p.homes.density(x, y) > 0.05 && p.homes.density(x, y) < 0.34) put(4 + size * 4, k < 0.5 ? 'round' : 'olive', 6);   // ev kenarı çalıları
      else if (roll > 0.91 && p.iconDist(x, y) < 34) put(5 + size * 4, 'flower', 8);
    }
    // Bağ / sebze sıraları: yeşilin az olduğu açık toprakta eğri sıralar
    for (let t = 0; t < 40; t++) {
      const rnd = rng(hash(p.seed ^ 115, t, 0)), x = rnd() * p.W, y = rnd() * p.H;
      if (grove(x / 210, y / 210) > 0.4 || !clear(x, y, 46)) continue;
      const a = (rnd() - 0.5) * 1.4, bend = (rnd() - 0.5) * 0.012;
      for (let row = -3; row <= 3; row++) for (let u = -40; u <= 40; u += 8) {
        const ox = x + u * Math.cos(a) - (row * 12 + u * u * bend) * Math.sin(a), oy = y + u * Math.sin(a) + (row * 12 + u * u * bend) * Math.cos(a);
        if (clear(ox, oy, 7)) disc(c, ox, oy, 3.6, rnd() < 0.5 ? '#5d8a3a' : '#77a047', 3);
      }
    }
    items.sort((a, b) => a.y - b.y);
    for (const t of items) {
      const rnd = rng(t.salt ^ 7);
      if (t.kind === 'flower') flowers(c, t.x, t.y, t.r, rnd, pick(rnd, ['#d8467e', '#e86a4a', '#f2c94c', '#9b6bc4', '#f6efe0'])); else tree(c, t.x, t.y, t.r, rnd, t.kind);
    }
  }

  /* ---------- Meydan ve kilise ---------- */
  function blob(c, x, y, r, color, seed, ry = 1) {
    const n = noise(seed);
    c.fillStyle = color; c.beginPath();
    for (let i = 0; i <= 40; i++) { const a = i / 40 * TAU, k = r * (0.84 + n(Math.cos(a) * 2 + 5, Math.sin(a) * 2 + 5) * 0.32); c[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * k, y + Math.sin(a) * k * ry); }
    c.fill();
  }
  function piazza(c, p, q) {
    const rnd = rng(hash(p.seed, q.x, q.y)), { x, y, r } = q;
    blob(c, x, y, r + 6, '#a88f6d', p.seed ^ 131, 0.85); blob(c, x, y, r + 2, '#e9d8b2', p.seed ^ 131, 0.85);
    c.strokeStyle = 'rgba(150,114,76,0.32)'; c.lineWidth = 2;
    for (let k = 20; k < r * 0.85; k += 13) { c.setLineDash([9, 3]); c.beginPath(); c.ellipse(x, y, k, k * 0.85, 0, 0, TAU); c.stroke(); }
    c.setLineDash([]);
    for (let k = 24; k < r * 0.95; k += 4.2) {                       // yelpaze döşeli taşlar: halka halka küçük taş, ton farklı
      const n = Math.round(TAU * k / 5);
      for (let i = 0; i < n; i++) {
        const a = (i + (Math.round(k) % 2) * 0.5) / n * TAU, tone = rnd();
        if (tone > 0.55) continue;
        disc(c, x + Math.cos(a) * k, y + Math.sin(a) * k * 0.85, 1.6, tone < 0.25 ? 'rgba(150,114,76,0.18)' : 'rgba(255,248,230,0.28)', 1.2, a);
      }
    }
    disc(c, x + 4, y + 6, 19, 'rgba(70,45,25,0.25)', 15); disc(c, x, y, 19, '#bda884', 16); disc(c, x, y - 1, 16, '#f0e5ca', 13); disc(c, x, y - 1, 12, '#39a9ac', 10); disc(c, x - 2, y - 3, 7, '#7bd0c8', 5); disc(c, x, y - 4, 4, '#e8dcbd');
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * TAU + rnd() * 0.6, ux = x + Math.cos(a) * r * 0.66, uy = y + Math.sin(a) * r * 0.52, colors = pick(rnd, [['#c4452f', '#f6ecd8'], ['#2f7a5a', '#f6ecd8'], ['#e0962f', '#fbf1da'], ['#f6ecd8', '#e8dcc0']]);
      if (rnd() < 0.25) { tree(c, ux, uy, 11, rnd, 'lemon'); continue; }
      disc(c, ux + 5, uy + 8, 12, 'rgba(60,40,20,0.25)', 9);
      for (let k = 0; k < 8; k++) { c.fillStyle = colors[k % 2]; c.beginPath(); c.moveTo(ux, uy); c.ellipse(ux, uy, 13, 11, 0, k / 8 * TAU, (k + 1) / 8 * TAU); c.fill(); }
      disc(c, ux, uy - 1, 1.8, '#5a3524');
    }
    for (let i = 0; i < r / 5; i++) { const a = rnd() * TAU, k = 26 + rnd() * (r * 0.62), ux = x + Math.cos(a) * k, uy = y + Math.sin(a) * k * 0.85; disc(c, ux + 2, uy + 3, 3, 'rgba(60,40,20,0.3)', 2); disc(c, ux, uy, 2.6, pick(rnd, ['#b8483a', '#3d6c96', '#f1ece0', '#3d7a5c', '#6c5484']), 3.4); disc(c, ux, uy - 3, 1.9, pick(rnd, ['#3b2418', '#8a5a2b', '#c9a15a'])); }
  }
  function church(c, p, q) {
    const rnd = rng(hash(p.seed, q.x, 3)), k = clamp(q.r / 82, 0.8, 1.3);
    blob(c, q.x, q.y + 6, q.r, '#e3d0a8', p.seed ^ 137, 0.86);
    c.save(); c.translate(q.x, q.y); c.scale(k, k);
    c.fillStyle = 'rgba(50,28,20,0.28)'; c.beginPath(); c.moveTo(-34, 42); c.lineTo(40, 42); c.lineTo(66, 58); c.lineTo(-8, 58); c.fill();
    c.beginPath(); c.moveTo(36, 40); c.lineTo(58, 40); c.lineTo(86, 62); c.lineTo(66, 62); c.fill();
    // Nef (yandan) ve cephe
    box(c, -36, -44, 62, 40, '#a9503a', 8); tiles(c, { x: -36, y: -4 }, { x: 26, y: -4 }, { x: -36, y: -44 }, { x: 26, y: -44 }, rng(hash(p.seed, q.x, 77))); box(c, -8, -46, 5, 44, '#c76a4c', 2);
    c.fillStyle = '#ecc87e'; c.beginPath(); c.moveTo(-38, 42); c.lineTo(-38, -6); c.quadraticCurveTo(-30, -10, -24, -12); c.lineTo(-5, -30); c.lineTo(14, -12); c.quadraticCurveTo(22, -10, 28, -6); c.lineTo(28, 42); c.closePath(); c.fill();
    c.strokeStyle = '#f8ecd0'; c.lineWidth = 3; c.stroke();
    weather(c, { x: -38, y: 42 }, { x: 28, y: 42 }, 50, hash(p.seed, q.x, 79));
    for (const x of [-30, -18, 8, 20]) box(c, x, -4, 3.5, 44, '#f8ecd0');
    disc(c, -5, -8, 8, '#f8ecd0'); disc(c, -5, -8, 5.5, '#4a5a78'); disc(c, -5, -8, 2, '#e9c46a');
    box(c, -13, 18, 16, 24, '#f8ecd0', [8, 8, 0, 0]); box(c, -11, 21, 12, 21, '#6a3f2a', [6, 6, 0, 0]);
    // Çan kulesi
    box(c, 32, -58, 24, 100, '#d9804f', 2);
    for (let y = -56; y < 42; y += 3.2) box(c, 32, y, 24, 0.6, 'rgba(110,40,18,0.22)');            // tuğla sıraları
    for (let y = -56, r2 = 0; y < 42; y += 3.2, r2++) for (let x = 33 + (r2 % 2) * 2.5; x < 56; x += 5) box(c, x, y, 0.5, 3.2, 'rgba(110,40,18,0.16)');
    weather(c, { x: 32, y: 42 }, { x: 56, y: 42 }, 100, hash(p.seed, q.x, 81));
    box(c, 49, -58, 7, 100, 'rgba(70,24,10,0.22)');
    for (const y of [-44, -16, 14]) { box(c, 30, y + 15, 28, 3, '#f4dfba'); box(c, 38, y, 5, 11, '#4b362e', [3, 3, 0, 0]); box(c, 46, y, 5, 11, '#4b362e', [3, 3, 0, 0]); }
    c.fillStyle = '#8f4433'; c.beginPath(); c.moveTo(28, -58); c.lineTo(44, -84); c.lineTo(60, -58); c.fill(); c.fillStyle = '#b8604a'; c.beginPath(); c.moveTo(28, -58); c.lineTo(44, -84); c.lineTo(44, -58); c.fill(); disc(c, 44, -85, 2.4, '#e9c46a');
    c.restore();
    for (const [dx, dy] of [[-0.82, 0.1], [-0.7, -0.42], [0.86, 0.25], [0.7, -0.45]]) tree(c, q.x + q.r * dx, q.y + q.r * dy, 9, rnd, 'cypress');
  }

  /* ======================================================================
     Binalar: simgelerin altında karışık bir kasaba. Aralıklı duran, avluyu saran geniş halkalar; aralarında
     düzgün biçimli küçük evler ve apartmanlar. Yerler sabit bir ağın tohumundan gelir: simge oynayınca yalnız çevresi değişir
     ====================================================================== */
  const WALLS = ['#e9a23b', '#d95f3b', '#c9463a', '#efb59a', '#f2cd6e', '#e7855a', '#f3e0b8', '#b7bf8c', '#e89a86', '#f0b45a', '#8fb3bd', '#cf6f55'];
  const SLABS = ['#d9d3c4', '#c6c2b8', '#e0cfae', '#bdc4bd', '#d6bda6', '#c3ccd0'];        // uzun blokların soluk sıvaları
  const ROOFS = ['#bc5f3d', '#a84a33', '#cb764c', '#93503f', '#9a928a', '#b86a4e'];
  const SHUTTERS = ['#2f6b4a', '#3c7f5a', '#24563f', '#4f7d4a', '#3a6478'];
  const AWNINGS = ['#2f7a5a', '#c4452f', '#e0962f', '#f6ecd8', '#356f9c'];
  const DOORS = ['#5a3524', '#2f5a48', '#35506a', '#7a3a28'];

  const poly = (c, pts, color, seal) => {
    c.fillStyle = color; c.beginPath(); pts.forEach((q, i) => c[i ? 'lineTo' : 'moveTo'](q.x, q.y)); c.closePath(); c.fill();
    if (seal) { c.strokeStyle = color; c.lineWidth = 0.9; c.stroke(); }     // komşu dilimler arasında çizgi kalmasın
  };
  const lerp = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
  const up = (v, k) => ({ x: v.x, y: v.y - k });
  // Köşeleri yumuşatır
  const soften = (pts, r) => pts.flatMap((v, i) => {
    const a = pts[(i + pts.length - 1) % pts.length], b = pts[(i + 1) % pts.length];
    const p0 = lerp(v, a, Math.min(0.42, r / (Math.hypot(a.x - v.x, a.y - v.y) || 1))), p1 = lerp(v, b, Math.min(0.42, r / (Math.hypot(b.x - v.x, b.y - v.y) || 1)));
    return [0, 0.35, 0.65, 1].map(t => lerp(lerp(p0, v, t), lerp(v, p1, t), t));
  });
  // Halka üzerinde nokta: açı t, omurgadan dışa uzaklık off
  const on = (h, t, off = 0) => {
    const k = 1 + h.wa * Math.sin(2 * t + h.p1) + h.wb * Math.sin(3 * t + h.p2);   // yarıçap dalgalanır: hiçbir halka tam elips değil
    return { x: h.cx + Math.cos(t) * (h.rx * k + off), y: h.cy + Math.sin(t) * (h.ry * k + off) };
  };

  // Küçük evin ayak izi: köşeleri hafif yumuşatılmış, eğik dikdörtgen
  function footprint(h) {
    const W2 = h.w / 2, D2 = h.d / 2, cos = Math.cos(h.a), sin = Math.sin(h.a);
    const q = soften([{ x: -W2, y: -D2 }, { x: W2, y: -D2 }, { x: W2, y: D2 }, { x: -W2, y: D2 }], 3);
    return q.map(v => ({ x: h.x + v.x * cos - v.y * sin, y: h.y + v.x * sin + v.y * cos }));
  }

  // Küme içindeki binalar: önce aralıklı halkalar, kalan yerlere küçük ev ve apartman. Sokağa, nehre, meydana
  // ve başka binaya taşan yapılmaz (halkada o dilimler kesilir)
  function town(p) {
    const u = p.unit, CELL = 6, M = 40, cols = Math.ceil(p.W / CELL) + M * 2, rows = Math.ceil(p.H / CELL) + M * 2, occ = new Uint8Array(cols * rows), list = [];
    const key = (x, y) => clamp((y / CELL | 0) + M, 0, rows - 1) * cols + clamp((x / CELL | 0) + M, 0, cols - 1);
    // Sokak kaldırımı, rıhtım yolu ve meydanın dalgalı kenarı boş kalır
    const free = (x, y, pad = 0) => p.roadGap(x, y) > 8 + pad && p.riverGap(x, y) > 21 + pad && !p.places.some(q => len2d(q.x - x, q.y - y) < q.r * 1.16 + 8 + pad);
    const fits = (h, t) => {
      const m = on(h, t + h.da / 2);
      if (p.townDist(m.x, m.y) > 14) return false;
      const half = h.D / 2 + 3, top = h.H + h.rise, steps = Math.ceil(top / 8);
      for (const a of [t, t + h.da / 2, t + h.da]) for (const off of [-half, -half / 2, 0, half / 2, half]) {
        const v = on(h, a, off);
        if (occ[key(v.x, v.y)] || occ[key(v.x, v.y - h.H / 2)]) return false;
        for (let s = 0; s <= steps; s++) if (!free(v.x, v.y - top * s / steps)) return false;
      }
      return true;
    };
    // Halka: yayın en az yarısından çoğu sığmalı; ağzı hep açık kalır
    const ring = (cx, cy, R, D, salt) => {
      const rnd = rng(salt), H = (34 + rnd() * 12) * u, N = Math.max(6, Math.round(TAU * (R * 0.9 + D * 0.25) / (17 * u)));
      const h = { cx, cy, rx: R, ry: R * (0.7 + rnd() * 0.2), D, H, rise: D * 0.3, da: TAU / N, salt, wa: 0.02 + rnd() * 0.04, wb: 0.01 + rnd() * 0.02, p1: rnd() * TAU, p2: rnd() * TAU };
      const base = Math.round(rnd() * TAU / h.da);
      const ok = Array.from({ length: N }, (_, i) => fits(h, (base + i) * h.da));
      let from = 0, len = 0;
      for (let i = 0, run = 0; i < N * 2; i++) { run = ok[i % N] ? run + 1 : 0; if (run > len && run <= N) { len = run; from = i - run + 1; } }
      const cap = Math.floor(N * 0.82);
      if (len < Math.ceil(N * 0.55)) return;
      if (len > cap) { from += (len - cap) >> 1; len = cap; }
      Object.assign(h, { a0: (base + from) * h.da, n: len, wall: pick(rnd, WALLS), roof: pick(rnd, ROOFS), shutter: pick(rnd, SHUTTERS), awning: rnd() < 0.6 ? pick(rnd, AWNINGS) : null, door: pick(rnd, DOORS), arched: rnd() < 0.35 });
      const edge = off => Array.from({ length: len + 1 }, (_, i) => on(h, h.a0 + i * h.da, off));
      h.spine = edge(0); h.base = edge(D / 2).concat(edge(-D / 2).reverse());
      const xs = h.base.map(v => v.x), ys = h.base.map(v => v.y);
      h.x = (Math.min(...xs) + Math.max(...xs)) / 2; h.y = (Math.min(...ys) + Math.max(...ys)) / 2;
      h.w = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) / 2 + 2;
      // Kapladığı yer (aralık payıyla, çatı yüksekliğine kadar) ve avlusu dolu sayılır
      for (let t = h.a0; t <= h.a0 + len * h.da + 1e-6; t += h.da / 4) for (let off = -D / 2 - 9; off <= D / 2 + 9; off += CELL) {
        const v = on(h, t, off);
        for (let s = 0; s <= H; s += CELL) occ[key(v.x, v.y - s)] = 1;
      }
      for (let y = -h.ry; y <= h.ry; y += CELL) for (let x = -h.rx; x <= h.rx; x += CELL) if (Math.hypot(x / (h.rx - D / 2), y / (h.ry - D / 2)) < 1) occ[key(cx + x, cy + y)] = 1;
      list.push(h);
    };
    // Küçük yapıyı yere oturtur: ekranda kapladığı alanın tamamı boşsa işgal edip listeye ekler
    const settle = h => {
      h.base = footprint(h);
      // Tabandan çatı tepesine sık aralıkla denenir
      const edge = h.base.flatMap((v, i) => { const next = h.base[(i + 1) % h.base.length], n = Math.ceil(len2d(next.x - v.x, next.y - v.y) / 6) || 1; return Array.from({ length: n }, (_, j) => lerp(v, next, j / n)); });
      const at = [h, ...edge.flatMap(v => [1.07, 0.5].map(f => lerp(h, v, f)))], top = h.H + h.d * 0.22, steps = Math.ceil(top / 6);
      for (let s = 0; s <= steps; s++) if (!at.every(v => { const yy = v.y - top * s / steps; return !occ[key(v.x, yy)] && free(v.x, yy); })) return false;
      h.spine = [{ x: h.x, y: h.y }];
      for (const v of at.concat(edge.map(v => lerp(h, v, 1.16)))) for (let s = 0; s <= h.H * 0.75; s += CELL) occ[key(v.x, v.y - s)] = 1;
      list.push(h);
      return true;
    };
    // Küçük ev ya da apartman: sığmazsa küçülür
    const bendN = noise(p.seed ^ 149);
    const house = (x, y, salt, turn) => {
      const rnd = rng(salt), apt = rnd() < 0.3, size = rnd();
      const jitter = (rnd() - 0.5) * 0.14, a = turn ?? (bendN(x / 190, y / 190) - 0.5) * 0.8 + jitter;   // komşular aynı yöne bakar
      const w = (apt ? 62 + size * 22 : 40 + size * 16) * u, d = (apt ? 22 + rnd() * 5 : 18 + rnd() * 6) * u, H = (apt ? 44 + rnd() * 14 : 26 + rnd() * 12) * u;
      const look = { wall: pick(rnd, WALLS), roof: pick(rnd, ROOFS), shutter: pick(rnd, SHUTTERS), door: pick(rnd, DOORS), terrace: !apt && rnd() < 0.12, striped: rnd() < 0.55 };
      for (const k of [1, 0.84, 0.7]) {
        if (settle({ x, y, a, w: w * k, d: d * k, H: H * (0.4 + k * 0.6), salt, ...look })) return true;
      }
      return false;
    };
    // Uzun sıra blok (Sovyet tipi): düz çatılı, yinelenen pencereli
    const block = (x, y, a, salt) => {
      const rnd = rng(salt), w = (138 + rnd() * 62) * u, d = (24 + rnd() * 5) * u, H = (38 + rnd() * 16) * u, wall = pick(rnd, SLABS), door = pick(rnd, DOORS);
      for (const k of [1, 0.84, 0.7]) {
        const along = f => ({ x: x + Math.cos(a) * w * k * f, y: y + Math.sin(a) * w * k * f }), spine = [-0.4, -0.2, 0, 0.2, 0.4].map(along);
        if (spine.some(v => p.townDist(v.x, v.y) > 30)) continue;
        const h = { x, y, a, w: w * k, d, H, salt, block: true, wall, door };
        if (settle(h)) { h.spine = spine; return h; }
      }
      return null;
    };
    // Aday merkezler: tohumdan gelen sabit sıra
    const grid = (gx, gy, jx, jy, mix) => {
      const out = [];
      for (let j = -1; j * gy < p.H + gy; j++) for (let i = -1; i * gx < p.W + gx; i++) {
        const salt = hash(p.seed ^ mix, i, j), rnd = rng(salt ^ 3), x = i * gx + (j & 1) * gx / 2 + (rnd() - 0.5) * jx, y = j * gy + (rnd() - 0.5) * jy;
        out.push({ x, y, salt, order: rnd() });
      }
      return out.sort((a, b) => a.order - b.order);
    };
    // Halkalar birbirinden uzak durur: aralarına küçük evler girsin
    const spots = grid(30 * u, 30 * u, 30 * u, 30 * u, 0).filter(q => p.townDist(q.x, q.y) < 40);
    for (const R of [114, 90]) for (const q of spots)
      if (!list.some(o => Math.hypot(o.cx - q.x, o.cy - q.y) < o.rx + (R + 160) * u)) ring(q.x, q.y, R * u, (44 + q.salt % 11) * u, q.salt ^ R);
    // Bloklar halkalardan azdır ve birbirinden uzaktır; çoğunun ardında ikinci bir sıra
    let blocks = 0;
    const most = Math.max(1, Math.round(p.W * p.H / 1200000));
    for (const q of grid(64 * u, 52 * u, 40 * u, 30 * u, 23)) {
      if (blocks >= most) break;
      if (list.some(o => o.block && Math.hypot(o.x - q.x, o.y - q.y) < 420 * u)) continue;
      const a = (bendN(q.x / 190, q.y / 190) - 0.5) * 0.5, first = block(q.x, q.y, a, q.salt ^ 31);
      if (!first) continue;
      blocks++;
      const step = first.H + first.d + 12 * u;
      if (q.salt % 3) block(q.x - Math.sin(a) * step, q.y + Math.cos(a) * step, a, q.salt ^ 31);
    }
    // Aralara küçük evler; kıvrılan dar geçitler boş kalır
    const lane = noise(p.seed ^ 151);
    for (const q of grid(52 * u, 46 * u, 20 * u, 18 * u, 11))
      if (p.townDist(q.x, q.y) <= 30 && Math.abs(lane(q.x / 135, q.y / 135) - 0.5) >= 0.035) house(q.x, q.y, q.salt);
    // Yanında bina olmayan simgenin altına ev; sığmazsa düz çevrilip hemen yakınında denenir
    // shortcut: halka ile sokak arasına sıkışan simgede (nadir) ev çıkmayabilir; gerekirse o halka kısaltılır
    const near = (x, y) => list.some(h => h.spine.some(v => Math.hypot(v.x - x, v.y - y) < 62));
    const steps = [];
    for (let dy = -48; dy <= 48; dy += 12) for (let dx = -60; dx <= 60; dx += 12) steps.push([dx, dy]);
    steps.sort((m, n) => Math.hypot(...m) - Math.hypot(...n));                 // en yakın boşluk önce
    for (const ic of p.icons) {
      const x = ic.x + ic.w / 2, y = ic.y + ic.h * 0.74, salt = hash(p.seed ^ 9, ic.x / 6, ic.y / 6);
      if (near(x, y)) continue;
      if (!house(x, y, salt)) steps.some(([dx, dy]) => house(x + dx, y + dy, salt, 0));
    }
    // Binaların arasında kalan taşlıkta tek tük ağaç
    const trees = [];
    for (const q of spots) {
      const r = (8 + q.salt % 5) * u;
      if (q.order < 0.3 && p.townDist(q.x, q.y) < 0 && !occ[key(q.x, q.y)] && !occ[key(q.x, q.y - r)] && free(q.x, q.y - 5, r * 1.3)) trees.push({ x: q.x, y: q.y, r, salt: q.salt, tree: ['cypress', 'lemon', 'olive'][q.salt % 3] });
    }
    // Binaların kapladığı yerin bulanık hali (0-1): iki geçişli kutu bulanıklığı
    let soft = Float32Array.from(occ);
    const R = 4;
    for (let pass = 0; pass < 2; pass++) for (const [step, len, lines, stride] of [[1, cols, rows, cols], [cols, rows, cols, 1]]) {
      const out = new Float32Array(soft.length);
      for (let l = 0; l < lines; l++) for (let i = -R, sum = 0; i < len; i++) {
        if (i + R < len) sum += soft[l * stride + (i + R) * step];
        if (i - R > 0) sum -= soft[l * stride + (i - R - 1) * step];
        if (i >= 0) out[l * stride + i * step] = sum / (2 * R + 1);
      }
      soft = out;
    }
    const density = (x, y) => {
      const gx = clamp(x / CELL + M - 0.5, 0, cols - 1.001), gy = clamp(y / CELL + M - 0.5, 0, rows - 1.001), i = gx | 0, j = gy | 0, u = gx - i, v = gy - j, k = j * cols + i;
      const d = (soft[k] * (1 - u) + soft[k + 1] * u) * (1 - v) + (soft[k + cols] * (1 - u) + soft[k + cols + 1] * u) * v;
      return d < 0.004 ? 0 : d;
    };
    return { list, trees, density, taken: (x, y) => occ[key(x, y)] === 1 };
  }

  let scene;                                                    // çizilen görüntünün ışık ve çeşme kayıtları (draw doldurur)
  // Açık pencere: gece yanabilsin diye duvar eğimiyle birlikte saklanır
  const pane = (at, ux, uy, w, top, h, salt) => scene.windows.push([at.x, at.y, ux, uy, w, top, h, salt % 100 / 100]);

  // Avlu: taş döşeme, ortada çeşme, ağaç ya da şemsiyeli masalar
  function courtyard(c, p, h) {
    const rx = h.rx - h.D / 2 - 4, ry = h.ry - h.D / 2 - 4, rnd = rng(h.salt ^ 17);
    if (ry < 10 || p.roadGap(h.cx, h.cy) < ry * 0.7 || p.riverGap(h.cx, h.cy) < rx + 12 || p.places.some(q => Math.hypot(q.x - h.cx, q.y - h.cy) < q.r + rx)) return;
    // Binanın olmadığı yönde içeri çekilir; sokağa ve rıhtıma da taşmaz
    const floor = Array.from({ length: 64 }, (_, i) => {
      const t = i / 64 * TAU, v = on(h, t, -h.D / 2 - 3), built = ((t - h.a0) % TAU + TAU) % TAU <= h.n * h.da;
      return [built ? 1 : 0.8, 0.6, 0.4].map(k => lerp({ x: h.cx, y: h.cy }, v, k)).find((q, j) => (built && !j) || (p.roadGap(q.x, q.y) > 4 && p.riverGap(q.x, q.y) > 18)) || { x: h.cx, y: h.cy };
    });
    poly(c, floor, '#e6d3ab'); poly(c, floor.map(v => lerp({ x: h.cx, y: h.cy }, v, 0.66)), '#dcc597');
    if (rx > 30 && rnd() < 0.5) { scene.fountains.push({ x: h.cx, y: h.cy, r: 8.5 }); disc(c, h.cx + 2, h.cy + 3, 12, 'rgba(70,45,25,0.25)', 9); disc(c, h.cx, h.cy, 12, '#f0e5ca', 9.5); disc(c, h.cx, h.cy, 8.5, '#39a9ac', 6.5); disc(c, h.cx, h.cy - 2, 3, '#e8dcbd'); }
    else tree(c, h.cx, h.cy - 4, Math.min(16, rx * 0.4), rnd, pick(rnd, ['lemon', 'olive', 'round']));
    for (let i = 0; i < rx / 9; i++) { const t = rnd() * TAU, x = h.cx + Math.cos(t) * rx * 0.72, y = h.cy + Math.sin(t) * ry * 0.72; if (rnd() < 0.35) { const col = pick(rnd, AWNINGS); for (let k = 0; k < 6; k++) { c.fillStyle = k % 2 ? '#f6ecd8' : col; c.beginPath(); c.moveTo(x, y); c.ellipse(x, y, 8, 6.5, 0, k / 6 * TAU, (k + 1) / 6 * TAU); c.fill(); } } else flowers(c, x, y, 5 + rnd() * 4, rnd, pick(rnd, ['#d8467e', '#e86a4a', '#f2c94c'])); }
  }

  // Duvarın bir bölmesi: kat sırasıyla pencereler, kapı, tente, balkon. a solda, b sağda (taban noktaları)
  function bay(c, h, a, b, i, rnd, H) {
    const len = Math.hypot(b.x - a.x, b.y - a.y), ux = (b.x - a.x) / (len || 1), uy = (b.y - a.y) / (len || 1);
    if (len < 7 || ux < 0.34) return;
    const k = h.D < 32 ? 0.85 : 1, w = Math.min(6, len * 0.38) * k, floors = Math.max(2, Math.floor((H - 5) / 13)), fh = (H - 6) / floors, mid = lerp(a, b, 0.5);
    c.save(); c.transform(ux, uy, 0, 1, mid.x, mid.y);
    box(c, -len / 2 - 0.5, -fh - 2.5, len + 1, 1.8, '#f6e8c8');             // kat silmesi
    for (let f = 0; f < floors; f++) {
      const y = -H + 6.5 + f * fh, wh = Math.min(8.5, fh - 4.5);
      if (f === floors - 1 && i % 5 === 2) { box(c, -w, -12.5, w * 2, 12.5, '#f2e0bc', [w, w, 0, 0]); box(c, -w + 1.4, -11, w * 2 - 2.8, 11, h.door, [w - 1.4, w - 1.4, 0, 0]); continue; }
      const closed = rnd() < 0.14;
      box(c, -w / 2 - 1, y - 1, w + 2, wh + 2, '#f6e8c8', h.arched ? [4, 4, 1, 1] : 1);
      box(c, -w / 2, y, w, wh, closed ? h.shutter : rnd() < 0.18 ? '#7d98ad' : '#37424f', h.arched ? [3, 3, 0, 0] : 0.5);
      if (!closed) pane(mid, ux, uy, w, y, wh, hash(h.salt, i, f));
      if (!closed && len > 11) { box(c, -w / 2 - 3, y - 0.5, 1.9, wh + 1, h.shutter); box(c, w / 2 + 1.1, y - 0.5, 1.9, wh + 1, h.shutter); }
      if (rnd() < 0.1) { disc(c, -1.5, y + wh + 0.8, 1.8, '#4f8038'); disc(c, 1.4, y + wh + 0.2, 1.7, pick(rnd, ['#d8374f', '#e0527f', '#f08a3c'])); }
      if (f === 0 && i % 6 === 4) { box(c, -w, y + wh + 0.8, w * 2, 1.6, '#e8d6b2'); for (let x = -w + 0.5; x < w; x += 2.4) box(c, x, y + wh - 3.2, 0.7, 4.2, '#3c3a36'); box(c, -w, y + wh - 3.8, w * 2, 0.9, '#3c3a36'); }
    }
    if (h.awning && i % 5 !== 2 && i % 3 === 0) {
      const y = -fh + 1.5;
      box(c, -w - 0.5, y + 2.5, w * 2 + 1, 3, 'rgba(50,16,6,0.25)', 1.5);
      for (let j = 0; j < 4; j++) poly(c, [{ x: -w - 1 + j * (w + 1) / 2, y: y - 2.5 }, { x: -w - 1 + (j + 1) * (w + 1) / 2, y: y - 2.5 }, { x: -w - 1 + (j + 1) * (w + 1) / 2, y: y + 2.5 }, { x: -w - 1 + j * (w + 1) / 2, y: y + 2.5 }], j % 2 ? '#f8efdc' : h.awning);
    }
    c.restore();
  }

  // Binanın bir dilimi: görünen duvarlar, iki yana eğimli kiremit çatı, uçlarda kalkan duvarı
  function slice(c, h, i) {
    const j = (Math.round(h.a0 / h.da) + i) % Math.round(TAU / h.da);   // halkadaki mutlak yer: yay kısalsa da dilim aynı görünür
    const t0 = h.a0 + i * h.da, t1 = t0 + h.da, rnd = rng(hash(h.salt, j, 5)), D2 = h.D / 2, H = h.H;
    const p0 = on(h, t0), p1 = on(h, t1), pl = Math.hypot(p1.x - p0.x, p1.y - p0.y) || 1, tan = { x: (p1.x - p0.x) / pl, y: (p1.y - p0.y) / pl };
    const out = { x: tan.y, y: -tan.x };                             // dışa dik yön
    for (const side of [1, -1]) {                                    // dış cephe ve avlu cephesi: yalnız bize bakan
      if (out.y * side <= 0.04) continue;
      let a = on(h, t0, D2 * side), b = on(h, t1, D2 * side);
      if (a.x > b.x) [a, b] = [b, a];
      poly(c, [a, b, up(b, H), up(a, H)], shade(h.wall, -clamp(out.x * side * 0.24 + 0.1, 0, 0.34)), true);
      weather(c, a, b, H, hash(h.salt, j, 9 + side));
      poly(c, [a, b, up(b, 4), up(a, 4)], 'rgba(70,24,8,0.20)');
      poly(c, [up(a, H - 5), up(b, H - 5), up(b, H), up(a, H)], 'rgba(60,18,6,0.26)');   // saçak gölgesi
      bay(c, h, a, b, j, rnd, H);
    }
    const ridge = [up(on(h, t0), H + h.rise), up(on(h, t1), H + h.rise)];
    for (const side of out.y > 0 ? [-1, 1] : [1, -1]) {              // uzaktaki yüz önce
      const e = [up(on(h, t0, (D2 + 3.5) * side), H), up(on(h, t1, (D2 + 3.5) * side), H)];
      poly(c, [e[0], e[1], ridge[1], ridge[0]], shade(h.roof, clamp(-out.x * side * 0.22 - out.y * side * 0.13, -0.28, 0.24)), true);
      tiles(c, e[0], e[1], ridge[0], ridge[1], rng(hash(h.salt, j, 990 + side)));
      const s = lerp(e[0], e[1], 0.5), r = lerp(ridge[0], ridge[1], 0.5);
      if (out.y * side > 0.04) line(c, [{ x: e[0].x, y: e[0].y + 0.6 }, { x: e[1].x, y: e[1].y + 0.6 }], 1.6, '#f2e2c0');
      if (out.y * side > 0.5 && j % 4 === 1 && h.D >= 40) {          // çatı penceresi
        const v = lerp(s, r, 0.42);
        box(c, v.x - 4.5, v.y - 5, 9, 9, '#f2e0bc', 1); box(c, v.x - 2.5, v.y - 3, 5, 6, '#37424f'); poly(c, [{ x: v.x - 6, y: v.y - 4 }, { x: v.x, y: v.y - 10 }, { x: v.x + 6, y: v.y - 4 }], shade(h.roof, -0.18));
      }
    }
    line(c, ridge, 2.6, shade(h.roof, 0.34));
    if (j % 5 === 3 && rnd() < 0.8) { const v = lerp(ridge[0], ridge[1], 0.5); box(c, v.x - 3, v.y - 9, 6, 10, '#d8a57c', 1); box(c, v.x - 4, v.y - 11.5, 8, 3, '#7c4634', 1); }
    // Halkanın iki ucu: kalkan duvarı
    for (const [end, at, dir] of [[0, t0, -1], [h.n - 1, t1, 1]]) {
      if (i !== end || tan.y * dir <= 0.05) continue;
      let a = on(h, at, -D2), b = on(h, at, D2);
      if (a.x > b.x) [a, b] = [b, a];
      const peak = up(on(h, at), H + h.rise);
      poly(c, [a, b, up(b, H), peak, up(a, H)], shade(h.wall, -clamp(tan.x * dir * 0.24 + 0.14, 0, 0.36)), true);
      line(c, [up(a, H), peak, up(b, H)], 2.4, '#f2e2c0');
      const m = lerp(a, b, 0.5);
      disc(c, m.x, m.y - H - h.rise * 0.28, 3.4, '#f6e8c8'); disc(c, m.x, m.y - H - h.rise * 0.28, 2.2, '#37424f');
      const len = Math.hypot(b.x - a.x, b.y - a.y) || 1, half = { x: (b.x - a.x) / len * h.D * 0.14, y: (b.y - a.y) / len * h.D * 0.14 };
      for (const k of [0.3, 0.7]) { const q = lerp(a, b, k); bay(c, h, { x: q.x - half.x, y: q.y - half.y }, { x: q.x + half.x, y: q.y + half.y }, 0, rnd, H); }
    }
  }

  /* ---------- Küçük ev ve apartman ---------- */
  // Görünen duvarlar; dönen: pencerelerin dizileceği uzun ön cephe
  function facades(c, h) {
    const { base: q, H } = h, edges = [];
    for (let i = 0; i < q.length; i++) {
      const a = q[i], b = q[(i + 1) % q.length], len = Math.hypot(b.x - a.x, b.y - a.y);
      if (len < 0.4) continue;
      const nx = (b.y - a.y) / len, ny = -(b.x - a.x) / len;
      if (ny > 0.03) edges.push({ a: b, b: a, len, nx });          // a solda, b sağda
    }
    edges.sort((m, n) => (m.a.y + m.b.y) - (n.a.y + n.b.y));
    for (const e of edges) {
      poly(c, [e.a, e.b, up(e.b, H), up(e.a, H)], shade(h.wall, e.nx < 0 ? -e.nx * 0.18 : -e.nx * 0.34), true);
      weather(c, e.a, e.b, H, hash(h.salt, Math.round(e.a.x), 3));
      poly(c, [e.a, e.b, up(e.b, 4), up(e.a, 4)], 'rgba(70,24,8,0.20)');
      poly(c, [up(e.a, H - 5), up(e.b, H - 5), up(e.b, H), up(e.a, H)], 'rgba(60,18,6,0.26)');   // saçak gölgesi
    }
    return edges.reduce((m, e) => !m || e.len > m.len ? e : m, null);
  }
  // Pencereler, kapı, tente ve balkon
  function walls(c, h, rnd) {
    // Pencereler yalnız uzun ön cephede, duvarın eğimine uyarak: yumuşak köşede yamuk pencere olmaz
    const H = h.H, front = facades(c, h);
    if (!front) return;
    const columns = Math.max(1, Math.floor(front.len / 11.5)), floors = Math.max(1, Math.floor((H - 5) / 12)), fh = (H - 5) / floors;
    const door = Math.floor(rnd() * columns), arched = rnd() < 0.3, awning = rnd() < 0.5 ? pick(rnd, AWNINGS) : null, balcony = rnd() < 0.4 ? Math.floor(rnd() * floors) : -1;
    const ux = (front.b.x - front.a.x) / front.len, uy = (front.b.y - front.a.y) / front.len;
    for (let k = 0; k < columns; k++) {
      const at = lerp(front.a, front.b, (k + 0.5) / columns);
      c.save(); c.transform(ux, uy, 0, 1, at.x, at.y);
      for (let f = 0; f < floors; f++) {
        const y = -H + 6.5 + f * fh, wh = Math.min(7.5, fh - 4);
        if (f === floors - 1 && k === door) { box(c, -4, -11, 8, 11, '#f2e0bc', [4, 4, 0, 0]); box(c, -2.8, -9.8, 5.6, 9.8, h.door, [3, 3, 0, 0]); continue; }
        box(c, -3.2, y - 1, 6.4, wh + 2, '#f6e8c8', arched ? [3, 3, 1, 1] : 1);
        const closed = rnd() < 0.18;
        box(c, -2.2, y, 4.4, wh, closed ? h.shutter : rnd() < 0.18 ? '#7d98ad' : '#37424f', arched ? [2, 2, 0, 0] : 0.5);
        if (!closed) pane(at, ux, uy, 4.4, y, wh, hash(h.salt, k, f));
        if (!closed) { box(c, -5.2, y - 0.5, 2, wh + 1, h.shutter); box(c, 3.2, y - 0.5, 2, wh + 1, h.shutter); }
        if (rnd() < 0.1) { disc(c, -1.5, y + wh + 0.5, 1.6, '#4f8038'); disc(c, 1.2, y + wh, 1.5, pick(rnd, ['#d8374f', '#e0527f', '#f08a3c'])); }
        if (f === balcony) { box(c, -6, y + wh + 0.8, 12, 1.6, '#e8d6b2'); for (let x = -5.5; x < 6; x += 2.6) box(c, x, y + wh - 3, 0.7, 4, '#3c3a36'); box(c, -6, y + wh - 3.6, 12, 0.9, '#3c3a36'); }
      }
      if (awning && k % 3 !== 2 && k !== door) {
        const y = -Math.min(13, H * 0.42);
        box(c, -5, y + 3, 11, 3, 'rgba(50,16,6,0.25)', 1.5);
        for (let i = 0; i < 4; i++) box(c, -5.5 + i * 2.75, y - 3, 2.8, 5.5, i % 2 && h.striped ? '#f8efdc' : awning, [0, 0, 1.4, 1.4]);
      }
      c.restore();
    }
  }

  // Kiremit (alaturka): saçaktan mahyaya oluk kanalları, saçağa koşut sıralar, eskime lekeleri ve yosun. a-b saçak, ra-rb mahya
  function tiles(c, a, b, ra, rb, rnd) {
    const eave = Math.hypot(b.x - a.x, b.y - a.y), rise = Math.max(Math.hypot(ra.x - a.x, ra.y - a.y), Math.hypot(rb.x - b.x, rb.y - b.y));
    if (eave < 2 || rise < 2) return;
    c.save(); c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.lineTo(rb.x, rb.y); c.lineTo(ra.x, ra.y); c.closePath(); c.clip();
    const n = Math.max(2, Math.round(eave / 3.2));
    for (let i = 0; i <= n; i++) {
      const u = i / n, e = lerp(a, b, u), r = lerp(ra, rb, u), e2 = lerp(a, b, u + 0.45 / n), r2 = lerp(ra, rb, u + 0.45 / n);
      c.lineWidth = 1.1; c.strokeStyle = 'rgba(80,24,10,0.24)'; c.beginPath(); c.moveTo(e.x, e.y); c.lineTo(r.x, r.y); c.stroke();
      c.lineWidth = 0.9; c.strokeStyle = 'rgba(255,222,186,0.16)'; c.beginPath(); c.moveTo(e2.x, e2.y); c.lineTo(r2.x, r2.y); c.stroke();
    }
    const m = Math.max(2, Math.round(rise / 3));
    c.strokeStyle = 'rgba(70,20,8,0.17)'; c.lineWidth = 0.7; c.beginPath();
    for (let k = 1; k < m; k++) { const q1 = lerp(a, ra, k / m), q2 = lerp(b, rb, k / m); c.moveTo(q1.x, q1.y); c.lineTo(q2.x, q2.y); }
    c.stroke();
    for (let i = 0, spots = Math.round(eave * rise / 55); i < spots; i++) {
      const u = rnd(), q = lerp(lerp(a, b, u), lerp(ra, rb, u), rnd()), k = rnd();
      disc(c, q.x, q.y, 1.1 + rnd() * 2, k < 0.45 ? 'rgba(60,18,6,0.17)' : k < 0.8 ? 'rgba(255,214,168,0.15)' : 'rgba(96,104,44,0.2)', 0.8 + rnd() * 0.9);
    }
    c.restore();
  }
  // Duvar eskimesi: saçak altından inen yağmur izleri, sıva lekeleri
  function weather(c, a, b, H, salt) {
    const rnd = rng(salt), len = Math.hypot(b.x - a.x, b.y - a.y);
    if (len < 6) return;
    c.save(); c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.lineTo(b.x, b.y - H); c.lineTo(a.x, a.y - H); c.closePath(); c.clip();
    for (let i = 0, n = Math.round(len / 13); i < n; i++) {
      const q = lerp(a, b, rnd()), w = 1.5 + rnd() * 4.5, d = H * (0.25 + rnd() * 0.6), g = c.createLinearGradient(0, q.y - H, 0, q.y - H + d);
      g.addColorStop(0, 'rgba(70,40,20,0.15)'); g.addColorStop(1, 'rgba(70,40,20,0)');
      c.fillStyle = g; c.fillRect(q.x - w / 2, q.y - H, w, d);
    }
    for (let i = 0, n = Math.round(len / 18); i < n; i++) { const q = lerp(a, b, rnd()); disc(c, q.x, q.y - rnd() * H, 2 + rnd() * 4, rnd() < 0.55 ? 'rgba(255,246,226,0.13)' : 'rgba(96,56,34,0.09)', 1.4 + rnd() * 2); }
    c.restore();
  }

  // Çatı: kenarlar mahyaya bağlanır, her yüz ışığa göre tonlanır; ya da çiçekli teras
  function roof(c, h, rnd) {
    const { base, H } = h, top = base.map(v => ({ x: h.x + (v.x - h.x) * 1.07, y: h.y - H + (v.y - h.y) * 1.07 }));
    if (h.terrace) {
      poly(c, top, '#f0e0bd'); c.strokeStyle = '#a9805c'; c.lineWidth = 1; c.stroke();
      poly(c, top.map(v => lerp(v, { x: h.x, y: h.y - H }, 0.2)), rnd() < 0.5 ? '#d49069' : '#dcc7a0');
      for (let i = 0, n = 3 + Math.floor(rnd() * 5); i < n; i++) { const v = lerp({ x: h.x, y: h.y - H }, top[Math.floor(rnd() * top.length)], 0.35 + rnd() * 0.4); disc(c, v.x + 1.5, v.y + 2, 3.5, 'rgba(60,30,10,0.25)', 2.5); disc(c, v.x, v.y, 2.5 + rnd() * 2.5, rnd() < 0.6 ? '#4f7d3a' : '#6f9a44'); }
      return;
    }
    const rise = h.d * 0.22, half = Math.max(0, h.w - h.d) * 0.55;
    const cos = Math.cos(h.a), sin = Math.sin(h.a);
    const spine = u => ({ x: h.x + half * u * cos, y: h.y - H - rise + half * u * sin });
    // Saçaktaki noktanın mahyadaki karşılığı
    const ridge = v => spine(half ? clamp(((v.x - h.x) * cos + (v.y + H - h.y) * sin) / half, -1, 1) : 0);   // kare evde mahya tek nokta
    const faces = top.map((a, i) => { const b = top[(i + 1) % top.length], len = Math.hypot(b.x - a.x, b.y - a.y) || 1; return { a, b, nx: (b.y - a.y) / len, ny: -(b.x - a.x) / len }; });
    faces.sort((m, n) => (m.a.y + m.b.y) - (n.a.y + n.b.y));
    for (const f of faces) {
      const ra = ridge(f.a), rb = ridge(f.b);
      poly(c, [f.a, f.b, rb, ra], shade(h.roof, clamp(-f.nx * 0.22 - f.ny * 0.12, -0.28, 0.24)), true);
      tiles(c, f.a, f.b, ra, rb, rng(hash(h.salt, Math.round(f.a.x), 991)));
    }
    line(c, [spine(-1), spine(1)], 2.2, shade(h.roof, 0.34));
    c.strokeStyle = '#f2e2c0'; c.lineWidth = 1.4; c.beginPath();
    for (const f of faces) if (f.ny > 0.03) { c.moveTo(f.a.x, f.a.y + 0.6); c.lineTo(f.b.x, f.b.y + 0.6); }
    c.stroke();
    if (rnd() < 0.5) { const v = lerp(spine(0), top[Math.floor(rnd() * top.length)], 0.4); box(c, v.x - 2.5, v.y - 8, 5, 9, '#d8a57c', 1); box(c, v.x - 3.5, v.y - 10, 7, 2.8, '#7c4634', 1); }
  }

  // Uzun sıra blok: kat çizgileri, sık ve düzenli pencereler, aralıklı merdiven kapıları, düz çatı
  function slab(c, h) {
    const { base, H } = h, front = facades(c, h);
    if (!front) return;
    const columns = Math.max(1, Math.floor((front.len - 4) / 9.5)), floors = Math.max(2, Math.floor((H - 6) / 9.5)), fh = (H - 6) / floors, cw = (front.len - 4) / columns;
    const ux = (front.b.x - front.a.x) / front.len, uy = (front.b.y - front.a.y) / front.len, stair = k => k % 5 === 2;
    for (let k = 0; k < columns; k++) {
      const at = lerp(front.a, front.b, (2 + (k + 0.5) * cw) / front.len);
      c.save(); c.transform(ux, uy, 0, 1, at.x, at.y);
      if (stair(k)) box(c, -cw / 2, -H + 1, cw, H - 1, 'rgba(70,50,40,0.14)');
      for (let f = 0; f < floors; f++) {
        const y = -H + 5.5 + f * fh, wh = Math.min(5.5, fh - 3.4), ground = f === floors - 1;
        box(c, -cw / 2 - 0.3, y + wh + 1.4, cw + 0.6, 0.9, 'rgba(255,250,235,0.55)');       // kat silmesi
        if (stair(k) && ground) { box(c, -4.5, -9.5, 9, 2, '#8d877c'); box(c, -2.6, -7.8, 5.2, 7.8, h.door, 0.8); continue; }
        const ww = stair(k) ? 2.4 : 4.8, lit = hash(h.salt, k, f);
        box(c, -ww / 2 - 0.7, y - 0.7, ww + 1.4, wh + 1.4, '#ece6d8');
        box(c, -ww / 2, y, ww, wh, lit % 7 === 0 ? '#7d98ad' : '#3b4550');
        pane(at, ux, uy, ww, y, wh, lit);
        if (!stair(k) && !ground && (k + f * 2) % 7 === 4) box(c, -ww / 2 - 1.2, y + wh * 0.55, ww + 2.4, wh * 0.45 + 1, shade(h.wall, -0.2));   // balkon
      }
      c.restore();
    }
    const top = base.map(v => ({ x: h.x + (v.x - h.x) * 1.02, y: h.y - H + (v.y - h.y) * 1.05 }));
    poly(c, top, '#ece6d6');
    poly(c, top.map(v => ({ x: h.x + (v.x - h.x) * 0.96, y: h.y - H + (v.y - h.y + H) * 0.78 })), '#9f9a90');
    const cos = Math.cos(h.a), sin = Math.sin(h.a), n = Math.max(2, Math.round(h.w / 46));
    for (let i = 0; i < n; i++) {                                       // merdiven kulübeleri ve antenler
      const f = ((i + 0.5) / n - 0.5) * h.w * 0.86, x = h.x + cos * f, y = h.y - H + sin * f;
      box(c, x - 3, y - 2, 10, 7, 'rgba(40,30,25,0.22)', 1); box(c, x - 5, y - 5, 10, 7, '#cfc8b8', 1); box(c, x - 5, y - 5, 10, 2.4, '#7f7a70', 1);
      if (hash(h.salt, i, 41) % 2) line(c, [{ x: x + 10, y }, { x: x + 10, y: y - 9 }], 0.8, '#4a4640');
    }
  }

  function houses(c, p, { list, trees }) {
    for (const h of list) poly(c, h.base.map(v => ({ x: v.x + 9, y: v.y + 6 })), 'rgba(60,30,14,0.26)');   // zemin gölgeleri
    for (const h of list) if (h.n) courtyard(c, p, h);            // n: halkanın dilim sayısı
    // Bütün dilimler ve ağaçlar arkadan öne
    const items = trees.map(t => ({ y: t.y, paint: () => tree(c, t.x, t.y - 5, t.r, rng(t.salt), t.tree) }));
    for (const h of list) {
      if (h.block) items.push({ y: h.y, paint: () => slab(c, h) });
      else if (!h.n) items.push({ y: h.y, paint: () => { const rnd = rng(h.salt ^ 5); walls(c, h, rnd); roof(c, h, rnd); } });
      for (let i = 0; i < (h.n || 0); i++) items.push({ y: on(h, h.a0 + (i + 0.5) * h.da).y, paint: () => slice(c, h, i) });
    }
    items.sort((m, n) => m.y - n.y).forEach(it => it.paint());
  }
  // Windows'un çizdiği simge adının arkası biraz koyulaştırılır
  function labelShade(c, ic) {
    c.save(); c.translate(ic.x + ic.w / 2, ic.y + ic.h * 0.76); c.scale(ic.w * 0.55, ic.h * 0.27);
    const g = c.createRadialGradient(0, 0, 0.2, 0, 0, 1);
    g.addColorStop(0, 'rgba(28,10,8,0.32)'); g.addColorStop(1, 'rgba(28,10,8,0)');
    c.fillStyle = g; c.fillRect(-1, -1, 2, 2); c.restore();
  }

  const inside = (q, x, y) => q.reduce((n, a, i) => { const b = q[(i + 1) % q.length]; return (a.y > y) !== (b.y > y) && x < a.x + (b.x - a.x) * (y - a.y) / (b.y - a.y) ? !n : n; }, false);

  // Meydanlarda gezinilecek alanlar ve sokak, rıhtım lambaları. Lambaların gündüz direği çizilmez, yalnız gece halesi yanar
  function plazas(p) {
    return p.places.map(q => q.kind === 'church'
      ? { x: q.x - q.r * 0.8, y: q.y + 44 * clamp(q.r / 82, 0.8, 1.3), w: q.r * 1.6, h: 20, cx: -1e4, cy: -1e4, clear: 0 }
      : { x: q.x - q.r * 0.8, y: q.y - q.r * 0.68, w: q.r * 1.6, h: q.r * 1.36, cx: q.x, cy: q.y, clear: 26 });
  }
  function lampSpots(p) {
    const out = [];
    const put = (pts, i, off, side) => {
      const a = pts[i - 1], b = pts[i + 1], q = pts[i], len = Math.hypot(b.x - a.x, b.y - a.y) || 1, x = q.x - (b.y - a.y) / len * side * off, y = q.y + (b.x - a.x) / len * side * off;
      if (x > 0 && y > 0 && x < p.W && y < p.H && !p.homes.taken(x, y) && p.riverGap(x, y) > 6) out.push([x, y]);
    };
    for (const r of p.roads) if (r.kind !== 'alley') for (let i = 3; i < r.pts.length - 1; i += 8) put(r.pts, i, r.w / 2 + 4, i % 16 < 8 ? 1 : -1);
    for (let i = 6; i < p.river.pts.length - 1; i += 12) put(p.river.pts, i, p.river.half[i] + 17, i % 24 < 12 ? 1 : -1);
    for (const q of p.places) out.push([q.x - q.r * 0.7, q.y + q.r * 0.2], [q.x + q.r * 0.7, q.y + q.r * 0.2]);
    return out;
  }

  // c: p.W × p.H koordinatlı bağlam. Dönen: hareket ve gece katmanı için çeşme, meydan, lamba, pencere
  function draw(c, p) {
    const homes = p.homes, built = homes.list;
    scene = { windows: [], fountains: p.places.filter(q => q.kind === 'piazza').map(q => ({ x: q.x, y: q.y - 1, r: 12 })), piazzas: plazas(p), lamps: lampSpots(p) };
    ground(c, p);
    greenery(c, p, homes.taken);
    streets(c, p);
    water(c, p);
    bridges(c, p);
    boats(c, p);
    for (const q of p.places) (q.kind === 'church' ? church : piazza)(c, p, q);
    houses(c, p, homes);
    if (!p.bare) for (const ic of p.icons) labelShade(c, ic);
    // Öz denetim: sokak ortaları ne simgenin ne evin altında kalır, her simgenin yanında ev vardır
    // shortcut: ekran neredeyse tamamen simgeyle doluysa nehir evlerin altından geçer; gerekirse liman/gölet yapılır
    const bad = p.roads.reduce((n, l) => n + l.pts.slice(1).filter((b, i) => [0.25, 0.5, 0.75].some(t => { const q = lerp(l.pts[i], b, t); return q.x > 0 && q.y > 0 && q.x < p.W && q.y < p.H && p.iconDist(q.x, q.y) < 2; })).length, 0);
    console.assert(!bad, 'city-plan: ' + bad + ' nokta simgenin üstünde');
    const covered = built.filter(h => p.roads.some(l => l.pts.some(q => Math.abs(q.x - h.x) < h.w && Math.abs(q.y - h.y) < h.H + h.w && [0, 0.25, 0.5, 0.75, 1].some(t => inside(h.base, q.x, q.y + h.H * t))))).length;
    console.assert(!covered, 'city-plan: ' + covered + ' ev sokağın üstünde');
    const blocked = p.bridges.filter(b => b.pts.some(q => p.iconDist(q.x, q.y) < 4)).length;
    console.assert(!blocked, 'city-plan: ' + blocked + ' köprü simgenin üstünde');
    const homeless = (p.bare ? [] : p.icons).filter(ic => {
      const x = ic.x + ic.w / 2, y = ic.y + ic.h * 0.74;
      // Geniş halkanın avlusundaki simge de evin içinde sayılır
      return p.riverGap(x, y) > 40 && !built.some(h => (h.n && Math.hypot((x - h.cx) / h.rx, (y - h.cy) / h.ry) < 0.75) || h.spine.some(v => Math.hypot(v.x - x, v.y - y) < 75));
    });
    console.assert(!homeless.length, 'city-plan: simgenin altında ev yok: ' + homeless.map(ic => ic.x + ',' + ic.y).join(' '));
    return Object.assign(scene, { bad: bad + covered + blocked + homeless.length });
  }

  return { plan, fit, draw, rng, lineDist, boat };
})();
