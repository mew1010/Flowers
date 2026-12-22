// Balık: beş tür (beta, japon balığı, melek balığı, palyaço balığı, diskus), her biri kendi renkleriyle; akvaryumun yan camından görünüş.
// Koordinatlar 96 birimlik hücrede; balık sağa bakar, konumu gövdesinin ortasıdır (MID). Yüzüş dalgası gövdeyi bakana doğru büktüğü için
// yandan kuyruğun kısalıp uzaması olarak görünür (bend); uzun yüzgeçler suyun gerisinde kalarak dalgalanır.

const MID = [50, 48];
const SHARED = { ink: '#12121c', white: '#ffffff', heart: '#e8475a', zee: '#cfe0ff', bubble: '#bfe6fa', mouth: '#8a4a4c' };
// top/bot: burundan kuyruk sapına üst ve alt kenar (birim), len gövde boyu, cx gövde merkezinin kaydırması
const KIND = {
  betta: { len: 40, top: [[0, 0], [.08, -3.2], [.24, -6], [.46, -7], [.72, -5.6], [1, -3.6]], bot: [[0, 1], [.08, 3.4], [.26, 6.6], [.48, 7], [.74, 5.4], [1, 3.6]], eye: [.115, -1.1, 1.75], cx: 9, amp: .5 },
  goldfish: { len: 38, top: [[0, 0], [.07, -4], [.22, -9.4], [.42, -13.4], [.7, -9.6], [.88, -5], [1, -3.8]], bot: [[0, 1.2], [.08, 5], [.24, 10], [.48, 13.4], [.74, 10], [.9, 5], [1, 3.6]], eye: [.17, -2.6, 2.5], cx: 9, amp: .45 },
  angelfish: { len: 36, top: [[0, 0], [.1, -4], [.26, -11], [.48, -15.4], [.72, -13], [.9, -5.6], [1, -4]], bot: [[0, 1], [.1, 4], [.26, 11], [.48, 15.4], [.72, 13], [.9, 5.6], [1, 4]], eye: [.165, -1.8, 2.3], cx: 3, amp: .3 },
  clownfish: { len: 46, top: [[0, 0], [.06, -4.4], [.2, -9], [.42, -11.4], [.68, -9.4], [.88, -5.2], [1, -4.8]], bot: [[0, 1.6], [.07, 5], [.22, 9.4], [.46, 11.4], [.7, 9.4], [.88, 5.4], [1, 4.8]], eye: [.15, -2.2, 2.3], cx: 7, amp: .5 },
  discus: { len: 46, top: [[0, 0], [.05, -5], [.17, -14], [.42, -20], [.7, -17], [.9, -7], [1, -4.6]], bot: [[0, 1], [.06, 5], [.18, 14], [.42, 20], [.7, 17], [.9, 7], [1, 4.6]], eye: [.17, -2.2, 2.5], cx: 5, amp: .3 },
};
const COATS = {}, groups = {};
function coat(kind, id, c) { COATS[id] = Object.assign({ kind, belly: light(c.body, .3), back: dark(c.body, .26), ray: dark(c.fin, .3), edge: c.fin, eye: '#e8c25a' }, c); (groups[kind] = groups[kind] || []).push(id); }
coat('betta', 'betta', { body: '#a8182c', back: '#6e1026', belly: '#cc2c36', fin: '#c8203a', edge: '#ee4a52', sheen: '#e86a6a', eye: '#caa24a' });
coat('betta', 'betta_mavi', { body: '#1c3aa8', back: '#141f64', belly: '#2a5ad0', fin: '#2352cc', edge: '#4ea4f0', sheen: '#58c0f4', eye: '#8ab0d8' });
coat('betta', 'betta_turkuaz', { body: '#148c98', back: '#14505e', belly: '#2cb8b4', fin: '#1fa6a8', edge: '#d8483e', sheen: '#7cecdc', eye: '#d8c46a' });
coat('betta', 'betta_opal', { body: '#eef0f4', back: '#ccd4e0', belly: '#fbfbfd', fin: '#f2f2f8', edge: '#d8c8ea', sheen: '#ffffff', eye: '#7a90b4', ray: '#b8c0d8' });
coat('betta', 'betta_koi', { body: '#f2e2d8', back: '#e8ccbe', belly: '#fbf2ec', fin: '#f0dcd6', edge: '#e2532e', sheen: '#ffffff', eye: '#7a90b4', patch: ['#e2532e', '#22222e'], ray: '#cc9c90' });
coat('goldfish', 'goldfish', { body: '#f2822a', back: '#d8601c', belly: '#fcc05a', fin: '#f89a48', edge: '#fcd49a', sheen: '#ffd678' });
coat('goldfish', 'goldfish_kirmizi', { body: '#f6f2ee', back: '#e6dcd6', belly: '#fdfcfa', fin: '#f8eeea', edge: '#e4402e', sheen: '#ffffff', patch: ['#e4402e'], ray: '#d8b0a4' });
coat('goldfish', 'goldfish_siyah', { body: '#2c2a34', back: '#1c1a24', belly: '#54484a', fin: '#34323e', edge: '#56505c', sheen: '#8a7c74', eye: '#b89a54', ray: '#1e1c26' });
coat('goldfish', 'goldfish_calico', { body: '#a8b8d0', back: '#7c90b4', belly: '#f0ece8', fin: '#dfe2ec', edge: '#b8c4dc', sheen: '#ffffff', patch: ['#ec7a30', '#26262e', '#f0ece8'], ray: '#8c98b4' });
coat('angelfish', 'angelfish', { body: '#ccd2d4', back: '#a39a6e', belly: '#eef2f2', fin: '#b8c2c8', edge: '#e4eaee', sheen: '#ffffff', bars: '#26282e', eye: '#d84a34' });
coat('angelfish', 'angelfish_altin', { body: '#f6dc8c', back: '#eaa83a', belly: '#fcf2cc', fin: '#f6e2a4', edge: '#fdf4d6', sheen: '#ffffff', eye: '#7a5a38' });
coat('angelfish', 'angelfish_siyah', { body: '#2c2e38', back: '#1e2028', belly: '#40434e', fin: '#30323e', edge: '#4c505e', sheen: '#6c7286', eye: '#b8a468', ray: '#1c1e26' });
coat('angelfish', 'angelfish_koi', { body: '#f4f4f2', back: '#ee8a34', belly: '#fcfcfa', fin: '#eceef0', edge: '#fafafa', sheen: '#ffffff', patch: ['#24262c', '#ee8a34'], eye: '#7a5a38', ray: '#b4bcc6' });
coat('clownfish', 'clownfish', { body: '#f0701c', back: '#d45414', belly: '#f8963c', fin: '#f07c22', edge: '#1c1a22', sheen: '#ffb45e', band: '#fbfaf6', eye: '#c06a28' });
coat('clownfish', 'clownfish_siyah', { body: '#26242e', back: '#18161e', belly: '#3a3644', fin: '#2a2834', edge: '#54505e', sheen: '#625c70', band: '#fbfaf6', eye: '#c89a58', snout: '#d88a48', ray: '#18161e' });
coat('clownfish', 'clownfish_bordo', { body: '#8c1c26', back: '#5e121e', belly: '#b02c32', fin: '#9c2630', edge: '#c84c48', sheen: '#d86058', band: '#f4d874', eye: '#d0a050' });
coat('clownfish', 'clownfish_sari', { body: '#f6b62a', back: '#c8841c', belly: '#fcd45c', fin: '#f8c038', edge: '#fbe08c', sheen: '#fff0a4', band: '#f4f8fa', eye: '#c06a28' });
coat('discus', 'discus', { body: '#e2622c', back: '#c4481e', belly: '#ee8a40', fin: '#d85826', edge: '#5cc4e0', sheen: '#6cd0e8', lines: '#58bcdc', eye: '#e03424' });
coat('discus', 'discus_turkuaz', { body: '#2c9cc0', back: '#1c6c98', belly: '#4cc0cc', fin: '#2486b0', edge: '#8ce4e8', sheen: '#9cf0f0', lines: '#a03c30', eye: '#e04c2c' });
coat('discus', 'discus_sari', { body: '#f6cc3c', back: '#e8a626', belly: '#fce684', fin: '#f4bc34', edge: '#fdf2c0', sheen: '#fff8d0', eye: '#d8402c' });
coat('discus', 'discus_kirmizi', { body: '#d42c28', back: '#ac1c20', belly: '#e6503c', fin: '#c42826', edge: '#f6ead8', sheen: '#f48468', face: '#f6dcae', eye: '#e8c25a' });

let Y = false;                                          // yavru: kısa yüzgeç, iri göz, ince gövde
const P0 = { ph: 0, beat: .6, flow: 0, flare: 0, open: 0, eye: 1, gill: 0, pec: 0, y: 0, pitch: 0, squash: null };

function drawFish(ctx, c, pose) {
  const p = Object.assign({}, P0, pose), K = KIND[c.kind], yb = Y ? .9 : 1, fl = Y ? .58 : 1, ph = p.ph * TAU;
  const len = K.len * (Y ? .94 : 1), x0 = MID[0] + K.cx * (Y ? .7 : 1) + len * .5, tw = 1 + .05 * sin(p.gill * TAU);
  // s: burundan geriye uzaklık (gövde boyu 1). Bükülme burunda az, kuyrukta çok; faz geriye doğru gecikir
  const ang = s => p.beat * K.amp * 1.7 * sin(ph - s * 3.1) * (.12 + .88 * clamp(s, 0, 1.7) ** 1.6 / 1.2);
  const xs = [0]; for (let i = 1; i <= 90; i++) xs[i] = xs[i - 1] + cos(ang(i / 30)) / 30;
  const X = s => { const k = clamp(s, 0, 2.99) * 30, i = Math.floor(k); return x0 - len * lerp(xs[i], xs[Math.min(90, i + 1)], k - i) - (s < 0 ? s * len : 0); };
  const W = (s, y) => [X(s), MID[1] + p.y + y + p.beat * .5 * sin(ph + 1) * (s - .4)];
  const edgeAt = (arr, s) => { for (let i = 1; i < arr.length; i++) if (s <= arr[i][0]) { const k = (s - arr[i - 1][0]) / (arr[i][0] - arr[i - 1][0]); return lerp(arr[i - 1][1], arr[i][1], i === 1 ? k ** .55 : k) * yb; } return arr[arr.length - 1][1] * yb; };
  const top = s => edgeAt(K.top, s), bot = s => edgeAt(K.bot, s);
  // dalga: yüzgeç ucuna doğru büyüyen gecikmeli salınım
  const wave = (s, k) => (sin(ph - s * 4.2) * (.8 + p.beat) + sin(ph * 2 - s * 6 + 1) * .4) * k;

  // yüzgeç: gövdedeki kök çizgisi ile dış kenar arasında ışınlı zar. at(k) 0..1 boyunca [kök, uç]
  const fin = (n, at, o = {}) => {
    const R = [], E = []; for (let i = 0; i <= n; i++) { const [r, e] = at(i / n); R.push(r); E.push(e); }
    const out = E.map((e, i) => [e, i]), path = g => {
      g.moveTo(R[0][0], R[0][1]);
      out.forEach(([e, i]) => { if (!i) g.lineTo(e[0], e[1]); else { const q = E[i - 1], m = [(q[0] + e[0]) / 2, (q[1] + e[1]) / 2], r = [(R[i - 1][0] + R[i][0]) / 2, (R[i - 1][1] + R[i][1]) / 2], k = o.comb || 0; g.quadraticCurveTo(lerp(m[0], r[0], k), lerp(m[1], r[1], k), e[0], e[1]); } });
      for (let i = n; i >= 0; i--) g.lineTo(R[i][0], R[i][1]); g.closePath();
    };
    ctx.save(); ctx.globalAlpha = o.a ?? .84;
    part(ctx, path, o.col || c.fin, { edge: .45, edgeA: .3, paint: g => {
      // dipte gövde rengi, uçta kenar rengi; ışınlar ve aralarında ışık alan zar
      for (let i = 0; i <= n; i++) {
        const r = R[i], e = E[i], q = k => [lerp(r[0], e[0], k), lerp(r[1], e[1], k)];
        line(g, [r, q(.34)], c.body + '99', 2.6, false);
        line(g, [q(o.band ?? .8), q(1.04)], c.edge, o.bandW ?? 2.9, false);
        line(g, [r, q(.97)], c.ray, .62, false);
        if (i < n && i % 2 === 0) { const r2 = R[i + 1], e2 = E[i + 1], h = k => [lerp((r[0] + r2[0]) / 2, (e[0] + e2[0]) / 2, k), lerp((r[1] + r2[1]) / 2, (e[1] + e2[1]) / 2, k)]; line(g, [h(.25), h(.72)], (c.sheen || light(c.fin, .3)) + '88', .8, false); }
      }
      if (c.patch && !o.plain) blotches(g, c, (R[0][0] + E[n][0]) / 2, (R[0][1] + E[n][1]) / 2, 22, 7, .55);
      if (c.bars && o.bar) { for (const i of o.bar) if (E[i]) line(g, [R[i], E[i]], c.bars, 2.2, false); }
    } });
    ctx.restore();
  };
  FINS[c.kind](fin, { W, X, top, bot, wave, len, fl, p, c, ph, ctx, farSide: true });

  const outline = g => { const N = 34, a = [], b = []; for (let i = 0; i <= N; i++) { const s = i / N; a.push(W(s, top(s) * (s < .3 ? tw : 1))); b.push(W(s, bot(s) * (s < .3 ? tw : 1))); } g.moveTo(a[0][0] + .6, a[0][1] + .5); a.forEach(q => g.lineTo(q[0], q[1])); const e = W(1.05, 0); g.quadraticCurveTo(e[0], e[1], b[N][0], b[N][1]); b.reverse().forEach(q => g.lineTo(q[0], q[1])); g.closePath(); };
  const H = Math.max(...K.bot.map(q => q[1])) * yb, mid = W(.45, 0);
  part(ctx, outline, c.body, { shade: [mid[0] + 2, mid[1] - H, mid[0] - 2, mid[1] + H * 1.08], hi: .24, lo: .4, edge: .8, edgeA: .4,
    paint: g => {
      const grad = g.createLinearGradient(0, mid[1] - H, 0, mid[1] + H); grad.addColorStop(0, c.back); grad.addColorStop(.38, c.body); grad.addColorStop(.62, c.body); grad.addColorStop(1, c.belly);
      g.fillStyle = grad; g.fillRect(0, 0, 96, 96);
      if (c.face) { const f = g.createLinearGradient(X(.12), 0, X(.4), 0); f.addColorStop(0, c.face); f.addColorStop(1, c.face + '00'); g.fillStyle = f; g.fillRect(0, 0, 96, 96); }
      if (c.snout) { const f = g.createLinearGradient(X(0), 0, X(.16), 0); f.addColorStop(0, c.snout); f.addColorStop(1, c.snout + '00'); g.fillStyle = f; g.fillRect(0, 0, 96, 96); }
      if (c.patch) blotches(g, c, mid[0], mid[1], len * .5, H, 1);
      if (c.lines) for (let i = 0; i < 9; i++) { const y = -H + (i + .5) * H * 2 / 9; line(g, Array.from({ length: 9 }, (_, k) => { const s = .14 + k * .11; return W(s, y * (1 - .25 * (s - .4) ** 2) + sin(s * 21 + i * 1.7) * 1.1); }), c.lines, 1.25); }
      if (c.kind === 'discus' && !c.lines) for (let i = 1; i < 8; i++) line(g, [W(.16 + i * .11, -H), W(.18 + i * .11, 0), W(.16 + i * .11, H)], dark(c.body, .3) + '55', 1.6);
      if (c.bars) for (const [s, w] of [[.165, 1.9], [.46, 3.2], [.8, 3], [1.02, 2]]) line(g, [W(s + .03, -H - 2), W(s, 0), W(s + .03, H + 2)], c.bars, w);
      if (c.band) for (const [s, w, b] of c.kind === 'clownfish' && Y ? [[.3, 4.6, .03]] : [[.3, 5.2, .03], [.62, 5.6, -.07], [.95, 2.6, 0]]) {
        const pts = [W(s + .02, -H - 1), W(s + b, 0), W(s + .02, H + 1)]; line(g, pts, SHARED.ink, w + 2); line(g, pts, c.band, w);
      }
      // pullar: sıra sıra yaylar, ışık alan kenarı parlak
      const st = c.kind === 'goldfish' ? 3.5 : 2.9;
      for (let y = -H; y < H; y += st * .72) { const odd = Math.round((y + H) / (st * .72)) % 2; for (let s = .3; s < 1.02; s += st / len) { const q = W(s + (odd ? st / len / 2 : 0), y); g.beginPath(); g.arc(q[0], q[1], st * .56, PI * .62, PI * 1.38); g.strokeStyle = 'rgba(16,10,30,.2)'; g.lineWidth = .55; g.stroke(); if (y < H * .1) { g.fillStyle = c.sheen + '5a'; g.fillRect(q[0] - .3, q[1] - .6, .9, .9); } } }
      line(g, [W(.3, -H * .1), W(.6, -H * .02), W(1, 0)], 'rgba(16,10,30,.22)', .6);
      // solungaç kapağı
      const gx = X(.27), gy = MID[1] + p.y, gr = H * (.5 + p.flare * .16);
      g.beginPath(); g.ellipse(gx + gr * .75, gy + .8, gr * .8, gr * 1.02, 0, PI * .66, PI * 1.34); g.strokeStyle = 'rgba(20,8,26,.5)'; g.lineWidth = 1 + p.flare * 1.6; g.stroke();
      const sp = g.createRadialGradient(X(.42), mid[1] - H * .52, 0, X(.42), mid[1] - H * .52, H * .8); sp.addColorStop(0, 'rgba(255,255,255,.3)'); sp.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = sp; g.fillRect(0, 0, 96, 96);
    } });
  if (p.flare > .3 && c.kind === 'betta') part(ctx, g => spline(g, [W(.16, 3), W(.3, 5), W(.28, 10 + p.flare * 2), W(.16, 8)]), dark(c.body, .4), { edge: .5 });
  // ağız: solurken az açılır, esnerken öne uzar
  const m = W(0, .8), o = p.open;
  if (o > .08) { part(ctx, g => { circle(g, m[0] + .2 + o, m[1], 1 + o * 1.2, .7 + o * 2.1); }, c.snout || light(c.body, .1), { edge: .3 }); ctx.fillStyle = SHARED.mouth; ctx.beginPath(); circle(ctx, m[0] + .6 + o * 1.2, m[1], .5 + o * .7, .4 + o * 1.5); ctx.fill(); }
  else line(ctx, [[m[0] + .3, m[1] - .2], [m[0] - 1.6, m[1] + .9]], 'rgba(20,8,26,.65)', .8);
  // göz: camsı halka, iri bebek, parıltı
  const [es, ey, er0] = K.eye, er = er0 * (Y ? 1.18 : 1), e = W(es, ey);
  if (c.kind === 'goldfish') { ctx.fillStyle = dark(c.body, .2); ctx.beginPath(); circle(ctx, e[0], e[1], er + .8); ctx.fill(); }
  ctx.fillStyle = SHARED.ink; ctx.beginPath(); circle(ctx, e[0], e[1], er + .35); ctx.fill();
  ctx.fillStyle = c.eye; ctx.beginPath(); circle(ctx, e[0], e[1], er); ctx.fill();
  ctx.fillStyle = SHARED.ink; ctx.beginPath(); circle(ctx, e[0] + .15, e[1], er * .64); ctx.fill();
  ctx.fillStyle = SHARED.white; ctx.fillRect(e[0] - er * .45, e[1] - er * .7, .95, .95);
  FINS[c.kind](fin, { W, X, top, bot, wave, len, fl, p, c, ph, ctx, farSide: false });
}
// Gövde lekeleri (koi, calico): sabit yerde, kenarı pütürlü; balık hareket ettikçe kaymaz
function blotches(g, c, cx, cy, rx, ry, k) {
  c.patch.forEach((col, j) => { for (let i = 0; i < 4; i++) { const a = hash(i, j + 3) * TAU, r = .25 + hash(j, i) * .6, x = cx + cos(a) * rx * r, y = cy + sin(a) * ry * r - (j === 0 ? ry * .28 : 0), s = (2.4 + hash(i + 7, j) * (j ? 3 : 5.4)) * k; g.fillStyle = col; for (let n = 0; n < 5; n++) { g.beginPath(); circle(g, x + (hash(n, i) - .5) * s * 1.6, y + (hash(i, n + 5) - .5) * s * 1.4, s * (.5 + hash(n, j) * .5)); g.fill(); } } });
}

// Göğüs yüzgeci: küçük, saydam yelpaze; balık dururken kürek çeker
function pectoral(fin, o, s, y, len, wid = .8) {
  const { W, fl, p } = o, a0 = 2.45 + p.pec * .75, r = W(s, y);
  fin(6, k => { const a = a0 + (k - .5) * wid * 1.5; return [[r[0], r[1] + (k - .5) * 2.4], [r[0] + cos(a) * len * fl * (1 - .25 * Math.abs(p.pec)), r[1] + sin(a) * len * fl * (.9 + .1 * sin(k * PI))]]; }, { a: .8, plain: true, bandW: o.c.kind === 'clownfish' ? 2.4 : 1.4, band: .88 });
}
const FINS = {
  // Yarım ay kuyruklu beta: gövdeden büyük, tül gibi yüzgeçler
  betta(fin, o) {
    const { W, top, bot, wave, fl, p } = o, L = 1 + p.flare * .16;
    if (o.farSide) {
      fin(18, k => { const a = lerp(-1.12, 1.12, k) * (.92 + p.flare * .36), l = 26 * fl * L * (.95 + .05 * cos(a * 4)), s = 1 + cos(a) * l / 40, r = W(.98, lerp(-3.2, 3.2, k)); const e = W(s, sin(a) * l + 1.5 * k + wave(s, 1.6)); return [r, e]; }, { comb: .1, band: .82 });
      fin(12, k => { const s = lerp(.44, .8, k), l = 19 * fl * L * (.72 + .28 * sin(k * PI * .75)) * (1 - .34 * k * k); return [W(s, top(s) + 1), W(s + (.12 + k * .42) * fl, top(s) - l + wave(s + .3, 1.3))]; }, { comb: .12 });
      fin(16, k => { const s = lerp(.34, .9, k), l = 25 * fl * L * sin(.32 + k * 1.5) * (1 - .12 * k); return [W(s, bot(s) - 1), W(s + (.1 + k * .3) * fl, bot(s) + l + wave(s + .3, 1.5))]; }, { comb: .12 });
    } else {
      fin(3, k => { const s = .3 + k * .05; return [W(s, bot(s) - 1.4), W(s + .2 + k * .06, bot(s) + (17 - k * 4) * fl + wave(s, 1.4))]; }, { a: .95, plain: true });
      pectoral(fin, o, .3, 1.6, 9.5);
    }
  },
  // Yelpaze kuyruklu japon balığı: çift, sarkık kuyruk
  goldfish(fin, o) {
    const { W, top, bot, wave, fl } = o;
    if (o.farSide) {
      for (const [d, a] of [[-2.4, .7], [1.6, .86]]) fin(14, k => { const g = lerp(-.86, 1.02, k), fork = 1 - .26 * Math.exp(-(((k - .46) / .15) ** 2)), l = 27 * fl * fork, s = .97 + cos(g) * l / 38; return [W(.97, lerp(-3, 3, k)), W(s, sin(g) * l + d + k * 2.5 + wave(s, 1.5))]; }, { comb: .05, a });
      fin(9, k => { const s = lerp(.36, .78, k), l = lerp(15, 5.5, k) * fl; return [W(s, top(s) + 1.2), W(s + .19 + k * .1, top(s) - l + wave(s, .7))]; }, { comb: .1 });
      fin(5, k => { const s = lerp(.76, .9, k); return [W(s, bot(s) - 1), W(s + .24, bot(s) + lerp(10, 5, k) * fl + wave(s + .2, .9))]; });
    } else {
      fin(5, k => { const s = .42 + k * .07; return [W(s, bot(s) - 1.6), W(s + .2 + k * .05, bot(s) + lerp(9, 4.5, k) * fl + wave(s, .7))]; });
      pectoral(fin, o, .33, 5, 9.5);
    }
  },
  // Melek balığı: yelken gibi dik sırt ve anüs yüzgeci, ip gibi karın yüzgeçleri
  angelfish(fin, o) {
    const { W, top, bot, wave, fl, ctx, c } = o;
    if (o.farSide) {
      fin(10, k => { const g = lerp(-.62, .62, k), l = (17 + 6 * Math.abs(k - .5) * 2) * fl, s = 1 + cos(g) * l / 36; return [W(.98, lerp(-3.4, 3.4, k)), W(s, sin(g) * l * 1.05 + wave(s, .7))]; }, { bar: [4, 5] });
      for (const d of [-1, 1]) fin(12, k => { const s = lerp(.36, .92, k), h = d < 0 ? top(s) : bot(s), l = (k < .3 ? lerp(9, 25, k / .3) : lerp(25, 4, ((k - .3) / .7) ** .55)) * fl; return [W(s, h - d * 1.2), W(s + .1 + .62 * fl * Math.exp(-(((k - .3) / .22) ** 2)) + k * .12, h + d * l + wave(s + .5, .8))]; }, { bar: [3, 4, 5], comb: .04 });
    } else {
      for (const q of [.05, 0]) { const s = .3 + q, y = bot(s) - 1.4, l = 24 * fl; line(ctx, [W(s, y), W(s + .06, y + l * .4), W(s + .17, y + l * .75 + wave(s, .4)), W(s + .32, y + l + wave(s + 1, 1.5))], q ? dark(c.fin, .3) : light(c.fin, .2), 1.5); }
      pectoral(fin, o, .32, 3, 8.5);
    }
  },
  // Palyaço balığı: yuvarlak, kenarı siyah şeritli kısa yüzgeçler
  clownfish(fin, o) {
    const { W, top, bot, wave, fl } = o, B = { band: .87, bandW: 3.2 };
    if (o.farSide) {
      fin(9, k => { const g = lerp(-.8, .8, k), l = (13.5 + 1.6 * cos(g * 2)) * fl, s = .99 + cos(g) * l / 46; return [W(.985, lerp(-4, 4, k)), W(s, sin(g) * l * .96 + wave(s, .5))]; }, B);
      fin(12, k => { const s = lerp(.27, .9, k), l = (6.4 + 3.4 * sin(clamp((k - .5) * 2) * PI) - 1.8 * Math.exp(-(((k - .5) / .08) ** 2))) * fl; return [W(s, top(s) + 1.2), W(s + .07, top(s) - l + wave(s, .35))]; }, B);
      fin(6, k => { const s = lerp(.62, .9, k); return [W(s, bot(s) - 1.2), W(s + .09, bot(s) + (6 + 2.6 * sin(k * PI)) * fl + wave(s, .4))]; }, B);
    } else {
      fin(4, k => { const s = lerp(.36, .44, k); return [W(s, bot(s) - 1.4), W(s + .13, bot(s) + (9.5 - k * 2.6) * fl + wave(s, .4))]; }, B);
      pectoral(fin, o, .37, 3.4, 11.5, .95);
    }
  },
  // Diskus: tabak gibi yuvarlak gövdeyi çepeçevre saran alçak yüzgeç
  discus(fin, o) {
    const { W, top, bot, wave, fl } = o;
    if (o.farSide) {
      fin(9, k => { const g = lerp(-.6, .6, k), l = 15 * fl, s = 1 + cos(g) * l / 46; return [W(.98, lerp(-4, 4, k)), W(s, sin(g) * l * 1.25 + wave(s, .6))]; });
      for (const d of [-1, 1]) fin(15, k => { const s = lerp(.24, .93, k), h = d < 0 ? top(s) : bot(s), l = (2.5 + 8.5 * sin(clamp(k * 1.05) * PI * .8) ** .8) * fl; return [W(s, h - d * 1.4), W(s + .05 + k * .16 * fl, h + d * l + wave(s + .3, .5))]; }, { bandW: 2.2, band: .84 });
    } else {
      fin(3, k => { const s = .3 + k * .05; return [W(s, bot(s) - 1.8), W(s + .2, bot(s) + (15 - k * 5) * fl + wave(s, .9))]; }, { plain: true, bandW: 1, band: .9 });
      pectoral(fin, o, .33, 4, 10.5);
    }
  },
};
function bubble(ctx, x, y, r) {
  ctx.save(); ctx.globalAlpha = .75; ctx.beginPath(); circle(ctx, x, y, r); ctx.strokeStyle = SHARED.bubble; ctx.lineWidth = 1; ctx.stroke(); ctx.globalAlpha = 1;
  ctx.fillStyle = SHARED.white; ctx.fillRect(x - r * .5, y - r * .6, .9, .9); ctx.restore();
}

const ANIMS = {
  stand: { frames: 16, fps: 9, loop: true }, walk: { frames: 12, fps: 14, loop: true, speed: 34 }, run: { frames: 8, fps: 20, loop: true, speed: 130 },
  turn: { frames: 10, fps: 18, loop: false }, sleep: { frames: 16, fps: 5, loop: true }, purr: { frames: 14, fps: 14, loop: false },
  held: { frames: 8, fps: 16, loop: true, anchor: [50, 40] }, watch: { frames: 12, fps: 9, loop: true }, yawn: { frames: 16, fps: 11, loop: false },
  stretch: { frames: 20, fps: 11, loop: false }, shake: { frames: 12, fps: 18, loop: false }, dig: { frames: 16, fps: 11, loop: true },
  welcome: { frames: 16, fps: 14, loop: false }, drink: { frames: 16, fps: 9, loop: true },
};
const POSE = {
  stand: t => ({ ph: t, beat: .34, pec: sin(t * TAU * 2), gill: t * 2, open: .1 * Math.max(0, sin(t * TAU * 2)), y: .7 * sin(t * TAU) }),
  walk: t => ({ ph: t, beat: .85, pec: -.4 + .3 * sin(t * TAU), gill: t }),
  run: t => ({ ph: t, beat: 1.25, pec: -1.1, gill: t }),
  turn: t => ({ ph: t * 1.4, beat: .9 * (1 - Math.abs(t - .5)), pec: .8 * sin(t * PI), squash: cos(t * PI) }),
  sleep: t => ({ ph: t, beat: .16, pec: .3 * sin(t * TAU), gill: t, y: 1.4 * sin(t * TAU), pitch: .1, z: t }),
  purr: t => ({ ph: t * 3, beat: .8, pec: sin(t * TAU * 3), y: 2 * sin(t * TAU * 1.5), flare: .3 * sin(t * PI), hearts: t }),
  held: t => ({ ph: t, beat: 1.35, pec: sin(t * TAU), open: .35 + .3 * sin(t * TAU), gill: t * 2 }),
  watch: t => ({ ph: t, beat: .3, pec: sin(t * TAU * 2), gill: t * 2, open: .3 * Math.max(0, sin(t * TAU * 2)), pitch: -.1 }),
  yawn: t => { const k = pulse(t, .02, .6, .14); return { ph: t, beat: .3, pec: sin(t * TAU), open: k, flare: k * .4, bub: t }; },
  stretch: t => { const k = pulse(t, .04, .96, .18); return { ph: t * 2, beat: .34 + .2 * k, flare: k, pec: k * .8 * sin(t * TAU * 3), y: -1.4 * k }; },
  shake: t => { const k = pulse(t, 0, 1, .2); return { ph: t * 4, beat: 1.2 * k + .3 * (1 - k), pec: sin(t * TAU * 4), y: .8 * k * sin(t * TAU * 5) }; },
  dig: t => { const s = Math.max(0, sin(t * TAU * 2)); return { ph: t, beat: .45, pitch: .62 + .12 * s, open: s * .8, pec: sin(t * TAU * 2), y: s * 2.4 - 3 }; },
  welcome: t => { const k = pulse(t, 0, 1, .16); return { ph: t * 3, beat: .4 + .7 * k, pec: sin(t * TAU * 3), y: -3 * k * Math.abs(sin(t * TAU)), open: .4 * k * Math.max(0, sin(t * TAU * 4)), bub: t }; },
  drink: t => ({ ph: t, beat: .34, pec: sin(t * TAU * 2), open: Math.max(0, sin(t * TAU * 2)) * .7, bub: t, bubN: 3 }),
};
function frame(anim, i, coatId, young) {
  Y = young;
  const c = COATS[coatId], A = ANIMS[anim], t = A.loop ? i / A.frames : i / Math.max(1, A.frames - 1), p = POSE[anim](t), K = KIND[c.kind], nose = MID[0] + K.cx + K.len * .5;
  return pixelate(ctx => {
    ctx.save();
    if (p.squash != null) { ctx.translate(MID[0], 0); ctx.scale((p.squash < 0 ? -1 : 1) * Math.max(.3, Math.abs(p.squash)), 1); ctx.translate(-MID[0], 0); }
    if (p.pitch) { ctx.translate(...MID); ctx.rotate(p.pitch); ctx.translate(-MID[0], -MID[1]); }
    drawFish(ctx, c, p); ctx.restore();
    if (p.bub != null) rising(p.bub, p.bubN || 2, Math.min(86, nose + 5), 44, 3, 36, (x, y, u) => { if (u < .94) bubble(ctx, x, y, 1.5 + u * 1.5); });
    if (p.hearts != null) rising(p.hearts, 2, 72, 28, 8, 18, (x, y, u) => heart(ctx, x, y, .6 + .3 * u, 1 - u * .6));
    if (p.z != null) rising(p.z, 2, 76, 28, 8, 16, (x, y, u) => zee(ctx, x, y, .6 + u * .4, 1 - u * .7));
  }, palette(coatId, Object.values(c).flat().filter(x => typeof x === 'string' && x[0] === '#').concat(Object.values(SHARED))));
}
buildPet({ id: 'fish', name: { tr: 'Balık', en: 'Fish' }, feet: MID, move: 'swim', scale: .8, kitten: .66, COATS, ANIMS, groups, frame });
