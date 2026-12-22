// Kuş ve balığın ortak çizim araçları: parça parça gölgelenen dolgular, 128 piksellik hücreye indirgeme, sayfa ve küçük resim üretimi.
// (Kedi, köpek, geyik ve tavşan kendi dosyalarındaki eski kopyayı kullanır.) export.mjs bu dosyayı canlınınkinden önce yükler.

const CELL = 128, LOGICAL = 96, SS = 4, BIG = CELL * SS;
const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const sin = Math.sin, cos = Math.cos, PI = Math.PI, TAU = PI * 2;
const smooth = t => { t = clamp(t); return t * t * (3 - 2 * t); };
const pulse = (t, a, b, e = .08) => smooth((t - a) / e) * (1 - smooth((t - b + e) / e));   // a..b arasında 1, uçlarda yumuşak
const hash = (i, j = 0) => { const v = sin(i * 127.1 + j * 311.7) * 43758.5453; return v - Math.floor(v); };
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const hex = c => '#' + c.map(v => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0')).join('');
const mix = (a, b, k) => { a = rgb(a); b = rgb(b); return hex(a.map((v, i) => lerp(v, b[i], k))); };
const dark = (c, k) => mix(c, '#140c1c', k), light = (c, k) => mix(c, '#fff6dc', k);
const rgba = (c, a) => `rgba(${rgb(c)},${a})`;

function spline(ctx, pts, closed = true) {
  const n = pts.length, at = i => closed ? pts[(i + n) % n] : pts[clamp(i, 0, n - 1)];
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2);
    ctx.bezierCurveTo(b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6, c[0] - (d[0] - b[0]) / 6, c[1] - (d[1] - b[1]) / 6, c[0], c[1]);
  }
}
const poly = (ctx, pts) => { pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath(); };
const circle = (ctx, x, y, r, r2 = r, a = 0) => ctx.ellipse(x, y, Math.max(.05, r), Math.max(.05, r2), a, 0, TAU);
function line(ctx, pts, col, w, curve = true) {
  ctx.beginPath(); if (curve) spline(ctx, pts, false); else pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]));
  ctx.strokeStyle = col; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.stroke();
}
// Bir parça: dolgu, içindeki desen, sol üstten ışık (shade: [x0,y0,x1,y1] ışıktan gölgeye), koyu iç kenar
function part(ctx, path, fill, { paint, shade, hi = .3, lo = .34, edge = 1.1, edgeA = .42 } = {}) {
  ctx.save(); ctx.beginPath(); path(ctx); ctx.fillStyle = fill; ctx.fill(); ctx.clip();
  if (paint) { ctx.save(); paint(ctx); ctx.restore(); }
  if (shade) {
    const g = ctx.createLinearGradient(...shade);
    g.addColorStop(0, `rgba(255,248,224,${hi})`); g.addColorStop(.38, 'rgba(255,248,224,0)');
    g.addColorStop(.55, 'rgba(24,14,44,0)'); g.addColorStop(1, `rgba(24,14,44,${lo})`);
    ctx.fillStyle = g; ctx.fillRect(-20, -20, 140, 140);
  }
  if (edge) { ctx.beginPath(); path(ctx); ctx.strokeStyle = `rgba(20,10,30,${edgeA})`; ctx.lineWidth = edge * 2; ctx.lineJoin = 'round'; ctx.stroke(); }
  ctx.restore();
}
function heart(ctx, x, y, s, a) {
  ctx.save(); ctx.globalAlpha = a > .5 ? 1 : 0; ctx.translate(x, y); ctx.scale(s, s); ctx.fillStyle = '#e8475a'; ctx.beginPath();
  ctx.moveTo(0, 4); ctx.bezierCurveTo(-7, -1, -4, -6, 0, -2.6); ctx.bezierCurveTo(4, -6, 7, -1, 0, 4); ctx.fill(); ctx.restore();
}
function zee(ctx, x, y, s, a) { ctx.save(); ctx.globalAlpha = a > .4 ? 1 : 0; line(ctx, [[x, y], [x + 5 * s, y], [x, y + 5 * s], [x + 5 * s, y + 5 * s]], '#cfe0ff', 1.5, false); ctx.restore(); }
const rising = (t, n, x, y, dx, dy, draw) => { for (let i = 0; i < n; i++) { const u = (t + i / n) % 1; draw(x + u * dx + sin(u * 7 + i) * 1.5, y - u * dy, u, i); } };

const big = typeof document !== 'undefined' ? Object.assign(document.createElement('canvas'), { width: BIG, height: BIG }).getContext('2d', { willReadFrequently: true }) : null;
const palettes = new Map();
// Bir cinsin renk merdiveni: her renk gölgede soğuğa, ışıkta sıcağa kayar. Sayfanın toplam rengi 256'yı geçmez
function palette(id, colors) {
  if (palettes.has(id)) return palettes.get(id);
  const out = new Map();
  for (const c of new Set(colors)) for (const s of [dark(c, .72), dark(c, .52), dark(c, .34), dark(c, .17), c, light(c, .2), light(c, .42)]) out.set(s, rgb(s));
  const p = [...out.values()];
  palettes.set(id, p);
  return p;
}
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
// draw(ctx) 96 birimlik ızgarada çizer; yarı saydam alanlar (yüzgeç zarı) tek saydamlık düzeyine iner
function pixelate(draw, pal) {
  big.setTransform(1, 0, 0, 1, 0, 0); big.globalAlpha = 1; big.clearRect(0, 0, BIG, BIG); big.save(); big.scale(BIG / LOGICAL, BIG / LOGICAL); draw(big); big.restore();
  const src = big.getImageData(0, 0, BIG, BIG).data, idx = new Int16Array(CELL * CELL).fill(-1), thin = new Uint8Array(CELL * CELL);
  const near = (r, g, b) => { let best = 0, bd = 1e9; for (let k = 0; k < pal.length; k++) { const p = pal[k], dr = r - p[0], dg = g - p[1], db = b - p[2], d = dr * dr * 2 + dg * dg * 4 + db * db * 3; if (d < bd) { bd = d; best = k; } } return best; };
  for (let y = 0; y < CELL; y++) for (let x = 0; x < CELL; x++) {
    let r = 0, g = 0, b = 0, a = 0, n = 0;
    for (let yy = 0; yy < SS; yy++) for (let xx = 0; xx < SS; xx++) {
      const i = ((y * SS + yy) * BIG + x * SS + xx) * 4, al = src[i + 3]; if (al < 60) continue;
      n++; a += al; r += src[i] * al; g += src[i + 1] * al; b += src[i + 2] * al;
    }
    if (n < 8) continue;
    const dz = (BAYER[(y & 3) * 4 + (x & 3)] - 7.5) * .7, p = y * CELL + x;
    idx[p] = near(r / a + dz, g / a + dz, b / a + dz); thin[p] = a / n < 236 ? 1 : 0;
  }
  // tek başına kalan pikseli komşularına uydur
  const cl = idx.slice();
  for (let y = 1; y < CELL - 1; y++) for (let x = 1; x < CELL - 1; x++) {
    const p = y * CELL + x, v = idx[p]; if (v < 0) continue;
    const nb = [idx[p - 1], idx[p + 1], idx[p - CELL], idx[p + CELL]];
    if (!nb.some(k => k >= 0)) cl[p] = -1;
  }
  const img = new ImageData(CELL, CELL), d = img.data;
  const put = (p, c, a) => { d[p * 4] = c[0]; d[p * 4 + 1] = c[1]; d[p * 4 + 2] = c[2]; d[p * 4 + 3] = a; };
  for (let y = 0; y < CELL; y++) for (let x = 0; x < CELL; x++) {
    const p = y * CELL + x;
    if (cl[p] >= 0) { put(p, pal[cl[p]], thin[p] ? 214 : 255); continue; }
    // dış çizgi: komşu rengin koyusu; zaten koyuysa koyu arka planda erimesin diye soğuk gri
    const q = x > 0 && cl[p - 1] >= 0 ? p - 1 : x < CELL - 1 && cl[p + 1] >= 0 ? p + 1 : y > 0 && cl[p - CELL] >= 0 ? p - CELL : y < CELL - 1 && cl[p + CELL] >= 0 ? p + CELL : -1;
    if (q < 0) continue;
    const c = pal[cl[q]], l = c[0] * .299 + c[1] * .587 + c[2] * .114;
    put(p, l < 52 ? [66, 72, 84] : pal[near(c[0] * .4, c[1] * .38, c[2] * .44)], thin[q] ? 190 : 255);
  }
  const out = document.createElement('canvas'); out.width = out.height = CELL; out.getContext('2d').putImageData(img, 0, 0);
  return out;
}

// frame(anim, i, coat, young) → tuval. Canlı dosyası COATS, ANIMS ve bu işlevi verir; geri kalanı ortaktır
function buildPet({ id, name, feet, move, scale, kitten, COATS, ANIMS, groups, frame }) {
  const sheetOf = (coat, young = false) => {
    const keys = Object.keys(ANIMS), cv = document.createElement('canvas');
    cv.width = CELL * Math.max(...keys.map(k => ANIMS[k].frames)); cv.height = CELL * keys.length;
    const ctx = cv.getContext('2d');
    keys.forEach((k, row) => { for (let i = 0; i < ANIMS[k].frames; i++) ctx.drawImage(frame(k, i, coat, young), i * CELL, row * CELL); });
    return cv;
  };
  const strip = (w, h, rows, draw) => {
    const coats = Object.keys(COATS), cv = document.createElement('canvas'); cv.width = coats.length * w; cv.height = h * rows;
    const ctx = cv.getContext('2d');
    for (let r = 0; r < rows; r++) coats.forEach((c, i) => draw(ctx, c, i * w, r * h, r === 1));
    return cv;
  };
  const petJson = () => {
    const anims = {};
    Object.keys(ANIMS).forEach((k, row) => { anims[k] = Object.assign({ row }, ANIMS[k]); });
    return { id, name, move, logical: LOGICAL, feet, cell: CELL, kitten, scale, coats: Object.keys(COATS), groups, anims };
  };
  Object.assign(window, { COATS, ANIMS, renderFrame: frame, buildSheet: sheetOf, petJson,
    buildThumbs: () => strip(CELL, CELL, 2, (ctx, c, x, y, young) => ctx.drawImage(frame('stand', 0, c, young), x, y)),
    buildIconStrip: (s = 32) => strip(s, s, 1, (ctx, c, x, y) => { ctx.imageSmoothingQuality = 'high'; ctx.drawImage(frame('stand', 0, c, false), 12, 8, 104, 104, x, y, s, s); }) });
}
