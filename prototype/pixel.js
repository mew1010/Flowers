'use strict';
// Piksel ambiyans temalarının ortak motoru (pixelfire, pixelrain, pixeltrain, pixellight): düşük çözünürlüklü tuval, tam sayı katıyla büyütülür.
// Tren ve deniz fenerinin manzarası GPU'da çizilir (gpu), oda ve eşyalar tuvalde kalır.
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
    constructor(W, H, K = 1) { this.W = W; this.H = H; this.K = K; const n = W * H; this.mat = new Uint8Array(n); this.lum = new Float32Array(n); this.hgt = new Float32Array(n); this.obj = new Uint8Array(n); this.ramps = []; this.id = 0; }
    ramp(list, n) { this.ramps.push(ramp(list, n)); return this.ramps.length - 1; }
    // K: çizim birimi başına piksel. Sahne K'dan bağımsız ölçülerle kurulur, K büyüdükçe aynı eşya daha ince piksellerle çizilir.
    // fn(x, y) → [malzeme, yansıtma 0..1, yükseklik] ya da null. Her çağrı ayrı nesnedir: kabartma yalnız aynı nesnenin içinde hesaplanır
    fill(x0, y0, x1, y1, fn, keep) {
      if (!keep) this.id = this.id % 250 + 1;
      const K = this.K, h = .5 / K - .5;
      for (let y = Math.max(0, Math.floor(y0 * K)); y < Math.min(this.H, y1 * K); y++) for (let x = Math.max(0, Math.floor(x0 * K)); x < Math.min(this.W, x1 * K); x++) {
        const r = fn(x / K + h, y / K + h); if (!r) continue;
        const i = y * this.W + x; this.mat[i] = r[0]; this.lum[i] = r[1]; this.hgt[i] = (r[2] || 0) * K; this.obj[i] = this.id;
      }
    }
    poly(p, fn, keep) {
      const xs = p.map(a => a[0]), ys = p.map(a => a[1]);
      this.fill(Math.min(...xs), Math.min(...ys), Math.max(...xs) + 1, Math.max(...ys) + 1, (x, y) => inside(p, x + .5, y + .5) ? fn(x, y) : null, keep);
    }
    slope(i) {                                         // i. pikselin yüzey eğimi: [dx, dy]
      const { W, H, hgt, obj } = this, x = i % W, y = (i - x) / W, o = obj[i], h = hgt[i];
      const l = x > 0 && obj[i - 1] === o ? hgt[i - 1] : h, r = x < W - 1 && obj[i + 1] === o ? hgt[i + 1] : h, u = y > 0 && obj[i - W] === o ? hgt[i - W] : h, d = y < H - 1 && obj[i + W] === o ? hgt[i + W] : h;
      return [(r - l) / 2, (d - u) / 2];
    }
    // Noktasal ışık haritası: (lx, ly) konumu, lz duvardan uzaklığı, R sönme yarıçapı; mask(x, y) ek gölge
    light(lx, ly, lz, R, mask) {
      const { W, H, K } = this, h = .5 / K - .5, out = new Float32Array(W * H);
      for (let j = 0, i = 0; j < H; j++) for (let l = 0; l < W; l++, i++) {
        const x = l / K + h, y = j / K + h, k = mask ? mask(x, y) : 1; if (k <= 0) continue;
        const [sx, sy] = this.slope(i), dx = lx - x, dy = ly - y, d = Math.sqrt(dx * dx + dy * dy + lz * lz), n = Math.sqrt(sx * sx + sy * sy + 1);
        out[i] = k * Math.max(0, (-sx * dx - sy * dy + lz) / (d * n)) / (1 + d * d / (R * R)) * (1 + lz / R);
      }
      return out;
    }
    map(fn) { const { W, H, K } = this, h = .5 / K - .5, out = new Float32Array(W * H); for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) out[i] = fn(x / K + h, y / K + h, i); return out; }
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

  /* GPU katmanı: #art tuvalinin arkasında ekran boyunda bir WebGL2 tuvali. Kayan manzara burada büyük piksellerle, ama ekranın kendi
     pikselleri kadar ince adımlarla kayar: yavaş hareket takılmaz, işlemci boş kalır. lowRes: tuval düşük çözünürlükte kalır.
     g.tex(ad, w, h, bayt kanalları (5: RGBA yarım kayan nokta), veri, { linear, repeat }) doku; g.sub(ad, x, w) dokunun o sütunlarını yeniler; g.draw({ ad: sayı | dizi | Float32Array (vec4 dizisi) }) */
  const GLSL = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform vec2 uR; uniform float uS; out vec4 oC;
float bay(ivec2 p) { int x = p.x & 7, y = p.y & 7, a = x ^ y; return (float((a & 1) << 5 | (y & 1) << 4 | (a & 2) << 2 | (y & 2) << 1 | (a & 4) >> 1 | (y & 4) >> 2) + .5) / 64.; }
float hash(ivec2 p, int s) { uint h = uint(p.x) * 374761393u ^ uint(p.y) * 668265263u ^ uint(s) * 1274126177u; h = (h ^ (h >> 13)) * 1103515245u; h = (h ^ (h >> 16)) * 2246822519u; return float((h ^ (h >> 13)) >> 8) / 16777216.; }
vec2 pix() { return vec2(gl_FragCoord.x, 0.) / uS + vec2(0., uR.y - gl_FragCoord.y / uS); }
`;
  let gc = null, gl = null, made = [];
  function gpu(W, H, S, frag, lowRes) {
    if (!gl) {
      gc = document.createElement('canvas'); gc.style.cssText = 'position:fixed;left:0;top:0;display:block;image-rendering:pixelated'; document.body.insertBefore(gc, document.getElementById('art'));
      gl = gc.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'low-power', preserveDrawingBuffer: location.search.includes('still') });
      if (!gl) throw new Error('WebGL2 yok'); FlowersHost.bindContextLoss(gc);
    }
    for (const f of made) f(); made = [];
    const k = devicePixelRatio || 1, q = lowRes ? 1 : S > 4 ? S / 2 : S;          // 4K ekranda yarım çözünürlük yeter: adım yine iki ekran pikseli
    gc.width = Math.round(W * q); gc.height = Math.round(H * q); gc.style.width = W * S / k + 'px'; gc.style.height = H * S / k + 'px';
    const pr = gl.createProgram(), sh = (type, src) => { const o = gl.createShader(type); gl.shaderSource(o, src); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); gl.attachShader(pr, o); gl.deleteShader(o); };
    sh(gl.VERTEX_SHADER, '#version 300 es\nvoid main() { gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1., 0., 1.); }'); sh(gl.FRAGMENT_SHADER, GLSL + frag);
    gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr)); gl.useProgram(pr); gl.viewport(0, 0, gc.width, gc.height); made.push(() => gl.deleteProgram(pr));
    const loc = {}, at = n => n in loc ? loc[n] : loc[n] = gl.getUniformLocation(pr, n), T = {}; let units = 0;
    gl.uniform2f(at('uR'), W, H); gl.uniform1f(at('uS'), q); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    const F = [0, [gl.R8, gl.RED], [gl.RG8, gl.RG], 0, [gl.RGBA8, gl.RGBA], [gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT]];
    return {
      gl, T, made,                                                 // sayfanın kendi ara geçişi (pixelroad-cars.js): çizdiği doku T[ad].t'dir
      tex(n, w, h, ch, data, o = {}) {
        const t = gl.createTexture(), u = units++, f = o.linear ? gl.LINEAR : gl.NEAREST, r = o.repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE; T[n] = { t, u, w, h, ch, data }; made.push(() => gl.deleteTexture(t));
        gl.activeTexture(gl.TEXTURE0 + u); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, F[ch][0], w, h, 0, F[ch][1], F[ch][2] || gl.UNSIGNED_BYTE, data);
        for (const [p, v] of [[gl.TEXTURE_MIN_FILTER, f], [gl.TEXTURE_MAG_FILTER, f], [gl.TEXTURE_WRAP_S, r], [gl.TEXTURE_WRAP_T, r]]) gl.texParameteri(gl.TEXTURE_2D, p, v);
        gl.uniform1i(at(n), u);
      },
      sub(n, x, w) { const t = T[n]; gl.activeTexture(gl.TEXTURE0 + t.u); gl.pixelStorei(gl.UNPACK_ROW_LENGTH, t.w); gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, x); gl.texSubImage2D(gl.TEXTURE_2D, 0, x, 0, w, t.h, F[t.ch][1], gl.UNSIGNED_BYTE, t.data); gl.pixelStorei(gl.UNPACK_ROW_LENGTH, 0); gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, 0); },
      draw(us) { gl.useProgram(pr); gl.viewport(0, 0, gc.width, gc.height); for (const n in us) { const v = us[n]; typeof v === 'number' ? gl.uniform1f(at(n), v) : v instanceof Float32Array ? gl.uniform4fv(at(n), v) : gl['uniform' + v.length + 'fv'](at(n), v); } gl.drawArrays(gl.TRIANGLES, 0, 3); }
    };
  }

  /* Tuval, döngü ve ana program bağlantısı. build(W, H, out, S) → draw(t, dt, out): out düşük çözünürlüklü RGBA (Uint32) tampon.
     draw bir dikdörtgen [x, y, w, h] döndürürse yalnız orası, false döndürürse hiçbir yer tuvale yazılmaz.
     İletiler: settings / reset (fps ve P.lang varsa lang dışındaki ayarlar yok sayılır) / pause / icons (yalnız önizlemede örnek simge) */
  function run(P, build, rows = 350, cols = 480) {
    const cv = document.getElementById('art'), g = cv.getContext('2d', { alpha: !!P.gpu }), QS = new URLSearchParams(location.search), PREVIEW = QS.has('preview');
    let draw, img, out, W, H, t = QS.has('t') ? +QS.get('t') : P.starts && !QS.has('still') ? P.starts[Math.floor(Math.random() * P.starts.length)] : 0, last = 0;
    function resize() {
      const k = devicePixelRatio || 1, w = Math.max(1, Math.round(innerWidth * k)), h = Math.max(1, Math.round(innerHeight * k)), S = Math.max(1, Math.round(Math.min(h / rows, w / cols)));
      W = Math.ceil(w / S); H = Math.ceil(h / S);
      cv.width = W; cv.height = H; cv.style.width = W * S / k + 'px'; cv.style.height = H * S / k + 'px';
      img = g.createImageData(W, H); out = new Uint32Array(img.data.buffer); draw = build(W, H, out, S);
    }
    const frame = (dt, all) => { t += dt; const r = draw(t, dt, out); if (all || r === undefined) g.putImageData(img, 0, 0); else if (r) g.putImageData(img, 0, 0, ...r); };
    const settle = () => { for (let i = 0; i < (P.gpu && !PREVIEW ? 1 : 40); i++) draw(t += .033, .033, out); };   // ateş ve damlalar oturmuş başlasın
    resize(); settle();
    let timer = 0; addEventListener('resize', () => { clearTimeout(timer); timer = setTimeout(() => { resize(); if (PREVIEW) settle(); frame(.033, true); }, 100); });
    const gap = () => FlowersHost.stepLimit(P.fps, P.fps !== 60);
    const loop = FlowersHost.createLoop(now => { if (now - last < gap()) return; const dt = last ? Math.min(.1, (now - last) / 1000) : .033; last = now; frame(dt); }, null, gap);
    const settings = v => {
      if (typeof v.fps === 'number') P.fps = v.fps;
      if (P.lang && typeof v.lang === 'string' && v.lang !== P.lang) { P.lang = v.lang; resize(); if (PREVIEW) settle(); frame(.033, true); }   // yazısı olan sahne yeni dilde kurulur
    };
    FlowersHost.connect({ preview: PREVIEW, onMessage: m => {
      if (m.t === 'pause') { if (loop.setPaused(!PREVIEW && !!m.v)) last = 0; }
      else if (m.t === 'settings' || m.t === 'reset') settings(m.v || {});
      else if (m.t === 'icons' && PREVIEW) { const k = devicePixelRatio || 1; FlowersHost.drawGhosts(m.vis ? m.r.map(([l, t, r, b]) => ({ x: l / k, y: t / k, w: (r - l) / k, h: (b - t) / k })) : []); }
    } });
    flowersDaylight(1);
    if (QS.has('still')) { frame(0, true); window.pixStep = n => { for (let i = 0; i < n; i++) frame(.033); }; return; }   // sınama: ?still, pixStep(n)
    frame(0, true); if (!PREVIEW) loop.start();   // ayar önizlemesi tek karedir: pencere açıkken işlemci ve ekran kartı harcanmaz
  }
  return { clamp, mix, smooth, hash, noise, fbm, BAYER, rgb, pack, ramp, blend, add, inside, Scene, gpu, run };
})();
