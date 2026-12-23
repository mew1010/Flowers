'use strict';
// Piksel ambiyans temalarının ortak motoru (pixelfire, pixelrain, pixeltrain, pixellight): düşük çözünürlüklü tuval, tam sayı katıyla büyütülür.
// Sahne bir kez "malzeme + yansıtma + kabartma" olarak kurulur; her karede ışık haritaları toplanıp malzemenin sınırlı renk dizisine
// 8x8 Bayer taramasıyla indirilir. Işık değişince dokunun kendisi aydınlanır, üstüne yarı saydam leke konmaz.
const PIX = (() => {
  const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, mix = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
  // Tam sayılardan kararlı 0..1 sayı
  const hash = (x, y = 0, s = 0) => { let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s | 0, 1274126177); h = Math.imul(h ^ (h >>> 13), 1103515245); h = Math.imul(h ^ (h >>> 16), 2246822519); return ((h ^ (h >>> 13)) >>> 0) / 4294967296; };
  const noise = (x, y, s = 0) => { const X = Math.floor(x), Y = Math.floor(y); let u = x - X, v = y - Y; u *= u * (3 - 2 * u); v *= v * (3 - 2 * v); return mix(mix(hash(X, Y, s), hash(X + 1, Y, s), u), mix(hash(X, Y + 1, s), hash(X + 1, Y + 1, s), u), v); };
  const fbm = (x, y, s = 0, n = 4) => { let a = .5, r = 0, w = 0; for (let i = 0; i < n; i++) { r += a * noise(x, y, s + i); w += a; a *= .5; x *= 2.03; y *= 2.03; } return r / w; };
  const BAYER = (() => { let m = [0]; for (let n = 1; n < 8; n *= 2) { const k = []; for (let y = 0; y < 2 * n; y++) for (let x = 0; x < 2 * n; x++) k.push(4 * m[(y % n) * n + x % n] + [0, 2, 3, 1][(y >= n ? 2 : 0) + (x >= n ? 1 : 0)]); m = k; } return Float32Array.from(m, v => (v + .5) / 64); })();
  const rgb = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const pack = (r, g, b) => (255 << 24 | b << 16 | g << 8 | r) >>> 0;
  // Koyudan açığa renk dizisi: verilen duraklar arası n tona bölünür
  const ramp = (list, n = 14) => { const c = list.map(rgb); return Uint32Array.from({ length: n }, (_, i) => { const p = i / (n - 1) * (c.length - 1), k = Math.min(c.length - 2, Math.floor(p)), f = p - k; return pack(...[0, 1, 2].map(j => Math.round(mix(c[k][j], c[k + 1][j], f)))); }); };
  const blend = (dst, src, a) => { const ia = 1 - a; return (255 << 24 | ((dst >> 16 & 255) * ia + (src >> 16 & 255) * a) << 16 | ((dst >> 8 & 255) * ia + (src >> 8 & 255) * a) << 8 | (dst & 255) * ia + (src & 255) * a) >>> 0; };
  const add = (dst, r, g, b) => (255 << 24 | Math.min(255, (dst >> 16 & 255) + b) << 16 | Math.min(255, (dst >> 8 & 255) + g) << 8 | Math.min(255, (dst & 255) + r)) >>> 0;

  class Scene {
    constructor(W, H) { this.W = W; this.H = H; const n = W * H; this.mat = new Uint8Array(n); this.lum = new Float32Array(n); this.hgt = new Float32Array(n); this.obj = new Uint8Array(n); this.ramps = []; this.id = 0; }
    ramp(list, n) { this.ramps.push(ramp(list, n)); return this.ramps.length - 1; }
    // fn(x, y) → [malzeme, yansıtma 0..1, yükseklik] ya da null. Her çağrı ayrı nesnedir: kabartma yalnız aynı nesnenin içinde hesaplanır
    fill(x0, y0, x1, y1, fn, keep) {
      if (!keep) this.id = this.id % 250 + 1;
      for (let y = Math.max(0, Math.floor(y0)); y < Math.min(this.H, y1); y++) for (let x = Math.max(0, Math.floor(x0)); x < Math.min(this.W, x1); x++) {
        const r = fn(x, y); if (!r) continue;
        const i = y * this.W + x; this.mat[i] = r[0]; this.lum[i] = r[1]; this.hgt[i] = r[2] || 0; this.obj[i] = this.id;
      }
    }
    poly(p, fn, keep) {
      const xs = p.map(a => a[0]), ys = p.map(a => a[1]);
      this.fill(Math.min(...xs), Math.min(...ys), Math.max(...xs) + 1, Math.max(...ys) + 1, (x, y) => inside(p, x + .5, y + .5) ? fn(x, y) : null, keep);
    }
    slope(x, y) {                                      // yüzey eğimi: [dx, dy]
      const { W, H, hgt, obj } = this, i = y * W + x, o = obj[i], h = hgt[i];
      const l = x > 0 && obj[i - 1] === o ? hgt[i - 1] : h, r = x < W - 1 && obj[i + 1] === o ? hgt[i + 1] : h, u = y > 0 && obj[i - W] === o ? hgt[i - W] : h, d = y < H - 1 && obj[i + W] === o ? hgt[i + W] : h;
      return [(r - l) / 2, (d - u) / 2];
    }
    // Noktasal ışık haritası: (lx, ly) konumu, lz duvardan uzaklığı, R sönme yarıçapı; mask(x, y) ek gölge
    light(lx, ly, lz, R, mask) {
      const { W, H } = this, out = new Float32Array(W * H);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const k = mask ? mask(x, y) : 1; if (k <= 0) continue;
        const [sx, sy] = this.slope(x, y), dx = lx - x, dy = ly - y, d = Math.sqrt(dx * dx + dy * dy + lz * lz), n = Math.sqrt(sx * sx + sy * sy + 1);
        out[y * W + x] = k * Math.max(0, (-sx * dx - sy * dy + lz) / (d * n)) / (1 + d * d / (R * R)) * (1 + lz / R);
      }
      return out;
    }
    map(fn) { const { W, H } = this, out = new Float32Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) out[y * W + x] = fn(x, y, y * W + x); return out; }
    // out ← Σ ağırlık·ışık, malzemenin renk dizisine taranarak
    compose(out, maps, ks) {
      const { W, H, mat, lum, ramps } = this, n = maps.length;
      for (let y = 0, i = 0; y < H; y++) { const by = (y & 7) << 3; for (let x = 0; x < W; x++, i++) {
        let v = 0; for (let k = 0; k < n; k++) v += maps[k][i] * ks[k];
        const r = ramps[mat[i]], q = lum[i] * v * (r.length - 1) + BAYER[by | x & 7] * .85, m = r.length - 1;
        out[i] = r[q > m ? m : q | 0];
      } }
    }
  }
  const inside = (p, x, y) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > y) !== (p[j][1] > y) && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; };

  /* Tuval, döngü ve ana program bağlantısı. build(W, H) → draw(t, dt, out): out düşük çözünürlüklü RGBA (Uint32) tampon.
     İletiler: settings / reset (fps, cap30, interact dışındaki ayarlar yok sayılır) / pause / icons (yalnız önizlemede örnek simge) */
  function run(P, build, rows = 270, cols = 380) {
    const cv = document.getElementById('art'), g = cv.getContext('2d', { alpha: false }), QS = new URLSearchParams(location.search), PREVIEW = QS.has('preview');
    let draw, img, out, W, H, t = +QS.get('t') || 0, last = 0;
    function resize() {
      const k = devicePixelRatio || 1, w = Math.max(1, Math.round(innerWidth * k)), h = Math.max(1, Math.round(innerHeight * k)), S = Math.max(1, Math.round(Math.min(h / rows, w / cols)));
      W = Math.ceil(w / S); H = Math.ceil(h / S);
      cv.width = W; cv.height = H; cv.style.width = W * S / k + 'px'; cv.style.height = H * S / k + 'px';
      img = g.createImageData(W, H); out = new Uint32Array(img.data.buffer); draw = build(W, H, out);
    }
    const frame = dt => { t += dt; draw(t, dt, out); g.putImageData(img, 0, 0); };
    resize(); for (let i = 0; i < 40; i++) draw(t += .033, .033, out);          // ateş, dalga ve damlalar oturmuş başlasın
    let timer = 0; addEventListener('resize', () => { clearTimeout(timer); timer = setTimeout(() => { resize(); frame(.033); }, 100); });
    const gap = () => FlowersHost.stepLimit(P.fps, true);                       // piksel sanatında 30 kareden fazlası görünmez
    const loop = FlowersHost.createLoop(now => { if (now - last < gap()) return; const dt = last ? Math.min(.1, (now - last) / 1000) : .033; last = now; frame(dt); }, null, gap);
    const settings = v => { if (typeof v.fps === 'number') P.fps = v.fps; };
    FlowersHost.connect({ preview: PREVIEW, onMessage: m => {
      if (m.t === 'pause') { if (loop.setPaused(!PREVIEW && !!m.v)) last = 0; }
      else if (m.t === 'settings' || m.t === 'reset') settings(m.v || {});
      else if (m.t === 'icons' && PREVIEW) { const k = devicePixelRatio || 1; FlowersHost.drawGhosts(m.vis ? m.r.map(([l, t, r, b]) => ({ x: l / k, y: t / k, w: (r - l) / k, h: (b - t) / k })) : []); }
    } });
    flowersDaylight(1);
    if (QS.has('still')) { frame(0); window.pixStep = n => { for (let i = 0; i < n; i++) frame(.033); }; return; }   // sınama: ?still, pixStep(n)
    frame(0); loop.start();
  }
  return { clamp, mix, smooth, hash, noise, fbm, BAYER, rgb, pack, ramp, blend, add, inside, Scene, run };
})();
