// Sincap: 5 tür (kızıl, gri, tilki, Anadolu, çizgili) ve renkleri. Kabarık kuyruk, iri arka but, uzun arka ayak, küçük eller.
// Türe özgü hareketler: meşe palamudu kemirme (nibble), palamut gömme (bury), kuyruk sallayarak alarm (tailflick).

const BONE = { eye: '#17100c', nose: '#3a2a26', pink: '#c98a80', white: '#ffffff', heart: '#e8475a', zed: '#cfe0ff', bowl: '#4f86c0', water: '#6fb6e4', acorn: '#a8713a', cap: '#6b4a2c', meat: '#ecd6a0', soil: '#6a4a30', mouth: '#7a2a30' };
const coat = (kind, fur, back, belly, tail, tip, foot, ring, o = {}) => Object.assign({ kind, fur, back, belly, tail, tip, foot, ring, ear: mix(fur, '#e0a898', .4), claw: '#3a2c26' }, o);
const COATS = {
  // Kızıl sincap (Sciurus vulgaris): Avrupa ve Kuzey Anadolu; uzun kulak püskülleri, beyaz karın
  avrasya: coat('avrasya', '#b4592c', '#8e3f1e', '#f4ecdf', '#a84a22', '#c96e38', '#b8643a', '#f0dcc4'),
  avrasya_kahve: coat('avrasya', '#6a4430', '#4a2d20', '#efe6da', '#523224', '#74503a', '#7a523c', '#dcc8b4'),
  avrasya_siyah: coat('avrasya', '#3c332f', '#272120', '#e9e2d8', '#2c2625', '#4a403c', '#4a3e38', '#8a7a6e'),
  avrasya_kis: coat('avrasya', '#93806f', '#76604f', '#f5f0e8', '#8a5236', '#b0805e', '#a87452', '#ece0d2', { tuft: 1.25 }),
  // Gri sincap (S. carolinensis): kırçıl gri, kuyruğu beyaz saçaklı
  karolina: coat('karolina', '#8f8a82', '#7a6852', '#f3f0ea', '#807a72', '#e6e2da', '#a08a70', '#efe6d8'),
  karolina_siyah: coat('karolina', '#38332f', '#262220', '#4a403a', '#2c2826', '#4c4541', '#3a3430', '#6a5e56'),
  karolina_beyaz: coat('karolina', '#ece8e0', '#d8d2c8', '#fbf9f5', '#e6e1d8', '#ffffff', '#e4d4c8', '#ffffff', { claw: '#8a7468' }),
  karolina_tarcin: coat('karolina', '#b98a5e', '#9a6c42', '#f4eadb', '#b0804f', '#ead2b0', '#b98e66', '#f2e2cc'),
  // Tilki sincabı (S. niger): en iri tür; pas rengi karın ve kuyruk
  tilki: coat('tilki', '#8c775a', '#6c573e', '#cd7a36', '#a5662c', '#dc9148', '#c47a3c', '#d99a5a'),
  tilki_siyah: coat('tilki', '#37302c', '#25201e', '#4a3c34', '#2a2523', '#443a35', '#332c29', '#7a6c62', { mask: '#ece6dc' }),
  tilki_gumus: coat('tilki', '#a9aaa8', '#8c8e8e', '#f2f1ee', '#9a9c9c', '#e4e6e6', '#c4c0ba', '#eeece8'),
  // Anadolu sincabı (S. anomalus): püskülsüz kulak, gri-kahve sırt, kiremit karın ve kızıl kuyruk
  kafkas: coat('kafkas', '#94806a', '#76644f', '#c9763e', '#a3552a', '#c47a44', '#c08048', '#e2b588'),
  kafkas_acik: coat('kafkas', '#b3a189', '#97856c', '#dca06a', '#bd7a48', '#dda678', '#cf9c6c', '#f0d8ba'),
  // Çizgili sincap (Tamias): yanaklarında yiyecek taşır; sırtında beş koyu çizgi
  cizgili: coat('cizgili', '#b57c48', '#9a6438', '#f4e8d2', '#8e6240', '#c89a68', '#b98a5c', '#f6e6c8', { stripe: '#33241a', pale: '#f0dcb4' }),
  cizgili_sibirya: coat('cizgili', '#a08a6a', '#87735a', '#f3ecdd', '#7c6c58', '#bfb096', '#a8927a', '#f0e6d0', { stripe: '#3a3028', pale: '#e8dcc0' }),
  cizgili_beyaz: coat('cizgili', '#ece2d0', '#ddd0ba', '#fbf7ee', '#e0d4be', '#faf4e8', '#e8d2c4', '#ffffff', { stripe: '#c8b294', pale: '#fbf6ea', claw: '#8a7468' }),
};
for (const k in COATS) { const c = COATS[k]; c.kit = { fur: mix(c.fur, '#d8b898', .12), back: mix(c.back, c.fur, .4), tail: mix(c.tail, c.fur, .3) }; }
const groups = {};
for (const k in COATS) (groups[COATS[k].kind] = groups[COATS[k].kind] || []).push(k);

const KIND = {
  avrasya: { r: 1, tail: 1, tw: 1, ear: 1.1, tuft: 1, head: 1 }, karolina: { r: 1.08, tail: 1.04, tw: 1.02, ear: .92, tuft: 0, head: 1 },
  tilki: { r: 1.14, tail: 1, tw: 1.04, ear: .9, tuft: 0, head: 1.04 }, kafkas: { r: 1.02, tail: .94, tw: .94, ear: .86, tuft: 0, head: 1 }, cizgili: { r: .92, tail: .78, tw: .5, ear: .8, tuft: 0, head: 1.02 },
};
const K = {
  zoom: .92,
  stand: { hip: [37, 69], sho: [57, 71], arch: 3.6, head: [70, 60.5, .02], hn: [43, GY, 0], hf: [48, GY, 0], fn: [61, GY, 0], ff: [65.5, GY, 0], tail: [.3, 2.2, -3.6] },
  sit: { hip: [40, 76], sho: [51, 58], arch: 2.4, head: [60, 45.5, .04], hn: [55, GY, 0], hf: [58.5, GY, 0], fn: [63.5, 63, -.5], ff: [66, 61.5, -.5], tail: [.55, 1.75, -4.2], sit: 1 },
  lie: { hip: [37, 78], sho: [57, 80], arch: 2.4, head: [70, 75, .08], hn: [49, GY, 0], hf: [52, GY, 0], fn: [70, GY, 0], ff: [73, GY, 0], tail: [.95, 3.6, 1.2], sit: .6 },
  low: [73, 74, .42], reach: [75, 63, .02], drink: [68.5, 72.5, .42], sleepHead: [68, 78, .34], muzzle: [9.5, 3.4], tapAt: [75, 58], scratchAt: [73, 48],
  stride: 13, lift: 4.5, stretch: 7, run: { arch: 6, up: 4, out: 3, down: 1.5, lift: 6, reach: 9 }, runSpeed: 185, tailRun: [.5, .8, -2], nape: 7,
  held: { sho: [54, 28], hip: [47, 48], head: [64, 22, .25], fn: [62, 41], ff: [65, 39], hn: [54, 63], hf: [57, 61], tail: [-.95, -.75, 1.6] },
};
const ANIMS = Object.assign(MAMMAL_ANIMS(K), {
  nibble: { frames: 16, fps: 12, loop: true }, bury: { frames: 24, fps: 10, loop: false }, tailflick: { frames: 16, fps: 12, loop: true },
});
const BASE = posesOf(K), { st, si, hd, blendPose } = BASE._;
Object.assign(BASE, {
  // Kemirme: oturur, palamudu iki elinde çevirip hızlı hızlı kemirir; arada durup çevreye bakar
  nibble: t => { const p = si(), on = t < .78, a = on ? wob(t, 8) : 0; hd(p, 0, on ? 1 + a * .45 : -1.2, on ? .16 : -.05); p.eye = 'open'; p.fn = [p.head[0] + 11, p.head[1] + 11 + (on ? 0 : 4), -.9]; p.ff = [p.head[0] + 14, p.head[1] + 10 + (on ? 0 : 4), -.9]; p.acorn = [p.head[0] + 13, p.head[1] + 7 + (on ? 0 : 4), .3 + Math.floor(t * 8) * .8, .35]; p.cheek = on ? .6 + a * .4 : .6; return p; },
  // Gömme: eşer, palamudu bırakır, burnuyla iter, elleriyle toprağı kapatıp pat pat bastırır
  bury: t => { const p = st(), dig = t < .42, drop = t >= .42 && t < .6; p.head = clonePose(K.low); const a = wob(t, dig ? 9 : 6);
    p.sho[1] += 3; p.eye = drop ? 'half' : 'open'; p.mound = dig ? t / .42 : 1; p.moundTop = t > .6 ? smooth((t - .6) / .25) : 0;
    if (dig) { p.fn = [66 + a * 4.5, GY - Math.max(0, wob(t, 9, .25)) * 4, .4 * a]; p.ff = [68 - a * 4.5, GY - Math.max(0, wob(t, 9, .75)) * 4, -.4 * a]; p.dirt = t * 9; p.dirtX = 62; p.acorn = [p.head[0] + 9.5, p.head[1] + 5.2, .5, 0]; }
    else if (drop) { const u = (t - .42) / .18; p.head[1] += sin(u * PI) * 2.6; p.acorn = [82, lerp(81, 87, smooth(u * 1.6)), .5, 0]; }
    else { const b = wob(t, 7); p.head = [70, 66 + b * .5, .3]; p.fn = [79, GY - 3 - Math.max(0, b) * 5, .2]; p.ff = [83, GY - 3 - Math.max(0, -b) * 5, .2]; }
    return p; },
  // Alarm: gövde gergin, kuyruk sırtın üstünde kesik kesik çırpar, ağız açılıp "çık çık" der
  tailflick: t => { const p = st(), q = Math.floor(t * 8) / 8, a = wob(q, 4) >= 0 ? 1 : -1, b = wob(t, 4); p.tail = [K.stand.tail[0] + .3 + .3 * b, K.stand.tail[1] + .5 * a * Math.abs(b), K.stand.tail[2] - 1.8 * b]; hd(p, 1, -2, -.1); p.eye = 'wide'; p.ear = .4; p.mouth = Math.max(0, b) * .5; p.puff = .5; p.fn = [61, GY - Math.max(0, wob(t, 2)) * 3, 0]; return p; },
});
const poseCache = {};
const poseOf = () => BASE;

function tailNodes(p, k, young) {
  const [lift, curl, tip] = p.tail, d = vnorm(vsub(p.sho, p.hip)), L = 6.9 * k.tail * (young ? .82 : 1) * (p.tailK || 1), W = k.tw * (young ? .74 : 1) * (1 + (p.puff || 0) * .16);
  let q = vadd(p.hip, vadd(vmul(d, -7.5 * k.r), [0, p.air && p.arch === 2 ? 3 : -1])), a = PI + lift * .9; const out = [], w = [2.8, 5.2, 7.4, 8.4, 8.6, 8, 6.4, 3.6];
  for (let i = 0; i < 8; i++) { const u = i / 7; out.push([...q, w[i] * W * (i ? 1 : 1)]); a += (curl * (1 - smooth((u - .45) / .4)) + tip * smooth((u - .42) / .4)) / 7 * 1.25; q = vadd(q, [cos(a) * L, sin(a) * L]); }
  return out;
}
function drawTail(ctx, c, p, k, young) {
  const nodes = tailNodes(p, k, young), at = along(nodes), W = k.tw, bushy = W > .6;
  fringe(ctx, at, 46, 5 * W, c.tip, { side: -1, w: 1.1, seed: 3, back: -.5, t0: .12 }); fringe(ctx, at, 46, 5 * W, c.tip, { side: 1, w: 1.1, seed: 9, back: -.5, t0: .12 });
  fringe(ctx, at, 40, 3 * W, mix(c.tail, c.tip, .35), { side: -1, w: 1.3, seed: 13, back: -.6, t0: .1 }); fringe(ctx, at, 40, 3 * W, mix(c.tail, c.tip, .35), { side: 1, w: 1.3, seed: 19, back: -.6, t0: .1 });
  part(ctx, g => tube(g, nodes), c.tail, { edge: .5, edgeA: .2, paint: g => {
    ctx.save(); g.lineCap = 'round';
    for (let i = 0; i < (bushy ? 330 : 170); i++) {      // kıllar eksenden dışa ve uca doğru yelpazelenir: kuyruk tüylü durur
      const s = hash(i, 21) * 1.9 - .95, q = at(hash(i, 20), s), l = (3 + hash(i, 22) * 4) * Math.max(.6, W), e = vadd(q.p, vadd(vmul(q.d, l * .8), vmul(q.up, -s * l * .75)));
      g.strokeStyle = [dark(c.tail, .34), dark(c.tail, .16), c.tail, light(c.tail, .2), c.tip][Math.floor(clamp(hash(i, 23) * .7 + Math.abs(s) * .34) * 4.99)]; g.lineWidth = .75; g.globalAlpha = .75;
      g.beginPath(); g.moveTo(q.p[0], q.p[1]); g.lineTo(e[0], e[1]); g.stroke();
    }
    g.globalAlpha = .4; line(g, [0, .2, .4, .6, .8, .95].map(u => at(u, 0).p), dark(c.tail, .5), 1.6 * W); g.restore();
    if (c.stripe) for (const s of [-.55, .55]) line(g, [.1, .4, .7, .95].map(u => at(u, s).p), c.stripe, .9);
  } });
}
function drawHead(ctx, c, p, k, young) {
  const [hx, hy, hr] = p.head, s = k.head * (young ? 1.1 : 1), m = p.mouth || 0, ear = p.ear || 0, sn = (p.sniff || 0) * .35;
  ctx.save(); ctx.translate(hx, hy); ctx.rotate(hr); ctx.scale(s, s);
  const earAt = (x, y, far) => {
    ctx.save(); ctx.translate(x, y); ctx.rotate(-.24 + ear * (ear < 0 ? .7 : .32) + (far ? .22 : 0)); const e = k.ear * (young ? .8 : 1), col = far ? dark(c.fur, .25) : c.fur;
    if (k.tuft && !young) for (let i = 0; i < 7; i++) line(ctx, [[(i - 3) * .55, -5 * e], [(i - 3) * .62 - .4, -8.5 * e], [(i - 3) * .9 - 1.4, -(11.5 + (i % 3)) * e * (c.tuft || 1)]], far ? dark(c.back, .3) : i % 2 ? c.back : dark(c.back, .2), .75);
    part(ctx, g => { g.moveTo(-2.9 * e, 1.6); g.quadraticCurveTo(-3.7 * e, -4 * e, -.3 * e, -7.2 * e); g.quadraticCurveTo(3.1 * e, -4.4 * e, 2.9 * e, 1.6); g.closePath(); }, col, { edge: .7, paint: far ? null : g => { g.fillStyle = c.ear; g.beginPath(); circle(g, .4, -1.8 * e, 1.6 * e, 3.4 * e); g.fill(); line(g, [[-1, 0], [-.5, -3 * e]], light(c.fur, .3), .6); } });
    ctx.restore();
  };
  earAt(1.4, -6.4, true);
  if (m > .05) part(ctx, g => { g.moveTo(3, 4); g.quadraticCurveTo(6, 6 + m * 8, 9.4, 5 + m * 5.6); g.lineTo(9.5, 3.6); g.closePath(); }, BONE.mouth, { edge: .6, paint: g => { g.fillStyle = '#e8a090'; g.beginPath(); circle(g, 6.4, 5 + m * 4.6, 2.2, 1.2); g.fill(); } });
  const skull = [[-3.6, -.2, 7], [1, -.2, 7.1, 6.8], [5, 1.6, 5, 4.9], [8.4 + sn, 3.2, 2.9, 2.6], [9.9 + sn, 3.5, 1.7, 1.6]], at = along(skull);
  part(ctx, g => tube(g, skull), c.fur, { edge: .8, shade: [-2, -8, 2, 9], hi: .2, lo: .2, paint: g => {
    g.fillStyle = c.back; g.globalAlpha = .55; g.beginPath(); circle(g, -1, -6.4, 8.4, 3.2, .1); g.fill(); g.globalAlpha = 1;
    g.fillStyle = c.belly; g.beginPath(); spline(g, [[-9, 6.6], [-2, 4.4], [3, 4], [7, 4.6], [10.5, 4.4], [10, 9], [-4, 11]]); g.fill();
    fuzz(g, at, 90, [dark(c.fur, .2), light(c.fur, .22), c.back], { l: 2.4, s1: .5, a: .55, seed: 60, w: .55 });
    if (c.mask) { g.fillStyle = c.mask; g.beginPath(); spline(g, [[5.4, .4], [8, 1], [13, 2], [12, 8], [6, 6.4]]); g.fill(); }
    if (c.stripe) { for (const [y0, y1, w, col] of [[-2.6, 1.2, 1.5, c.pale], [-.4, 1.6, .9, c.stripe], [2.4, 3.1, 1.4, c.pale], [4, 4, .8, c.stripe]]) line(g, [[-9, y0 + 1], [0, y0 + .4], [8, y1]], col, w); }
    if (p.cheek) { const q = g.createRadialGradient(2.6, 4, .5, 2.6, 4, 4.6); q.addColorStop(0, 'rgba(255,248,226,.45)'); q.addColorStop(1, 'rgba(255,248,226,0)'); g.fillStyle = q; g.fillRect(-6, -4, 16, 16); }
  } });
  eyeAt(ctx, 2.5, -.9, young ? 2.25 : 2.05, p.eye, { iris: BONE.eye, lid: BONE.eye, ring: c.ring });
  ctx.fillStyle = BONE.nose; ctx.beginPath(); circle(ctx, 10.7 + sn, 2.7, 1.15, .95); ctx.fill();
  if (m <= .05) line(ctx, [[10.4 + sn, 4], [9, 5.1], [6.8, 5.2]], rgba(BONE.nose, .75), .5);
  whisk(ctx, 8.2 + sn, 4, 'rgba(40,28,24,.6)', 3, -7);
  earAt(-3.4, -5.4, false);
  ctx.restore();
}
function drawAcorn(ctx, [x, y, r, bite], s = 1) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(r); ctx.scale(s, s);
  part(ctx, g => { g.moveTo(-2.7, -1); g.quadraticCurveTo(-2.7, 3.2, 0, 4.6); g.quadraticCurveTo(2.7, 3.2, 2.7, -1); g.closePath(); }, BONE.acorn, { edge: .6, shade: [-3, -2, 3, 4], paint: bite ? g => { g.fillStyle = BONE.meat; g.beginPath(); circle(g, 1.6, 3.4, 2.4); g.fill(); } : null });
  part(ctx, g => { g.moveTo(-3.3, -.6); g.quadraticCurveTo(-3, -3.6, 0, -3.7); g.quadraticCurveTo(3, -3.6, 3.3, -.6); g.closePath(); }, BONE.cap, { edge: .6 }); line(ctx, [[0, -3.6], [.5, -5]], BONE.cap, .9);
  ctx.restore();
}
function drawSquirrel(ctx, c, p, young) {
  const k = KIND[c.kind], R = k.r * (young ? .92 : 1), d = vnorm(vsub(p.sho, p.hip)), up = [d[1], -d[0]], L = vlen(vsub(p.sho, p.hip)), br = p.breath || 0, sit = p.sit || 0;
  const flip = p.flip || 0;
  if (flip) flipBody(ctx, flip, 62);
  if (p.mound) { const m = p.mound; part(ctx, g => { g.moveTo(74, GY); g.quadraticCurveTo(77, GY - 1.5 - m * 1.5 - (p.moundTop || 0) * 3, 82, GY - 1.2 - (p.moundTop || 0) * 4); g.quadraticCurveTo(88, GY - 1.5 - m * 1.5 - (p.moundTop || 0) * 2, 91, GY); g.closePath(); }, BONE.soil, { edge: .5, shade: [78, 82, 86, 89] }); }
  if (p.bowl != null) bowlAt(ctx, 82, p.bowl);
  drawTail(ctx, c, p, k, young);
  const hipAt = vadd(p.hip, vadd(vmul(d, 1 + sit * 2), vmul(up, -2.6))), shoAt = vadd(p.sho, vadd(vmul(d, 0), vmul(up, -3.4)));
  const HL = { l1: 11 * R, l2: 12 * R, bend: 1, w: [7.2 * R, 4 * R, 2.05], foot: young ? 7 : 8.6 }, FL = { l1: 8.4, l2: 8.6, bend: -1, w: [4.4 * R, 2.7, 1.75], foot: 3 };
  const footPaint = (g, at, far, n) => { const q = g.createLinearGradient(...n[1].slice(0, 2), ...n[2].slice(0, 2)); q.addColorStop(0, rgba(c.foot, 0)); q.addColorStop(1, far ? dark(c.foot, .3) : c.foot); g.fillStyle = q; g.fillRect(-20, -20, 140, 140); };
  drawLimb(ctx, vadd(hipAt, [3, 0]), p.hf, HL, c.fur, { far: true, claw: c.claw, paint: footPaint });
  if (!p.acorn || p.mound) drawLimb(ctx, vadd(shoAt, [2, 0]), p.ff, FL, c.fur, { far: true, claw: c.claw, paint: footPaint });
  // gövde: iri sağrı, kavisli sırt, boyun başa akar
  const steep = clamp(-d[1]), spine = [[lerp(-.34, -.2, steep), 6.6, 6], [-.1, 10.4, 9.4], [.28, 10.6, 10], [.68, 9, 9.2], [1, 7.6, 8]].map(([t, a, b]) => { const q = vadd(vadd(p.hip, vmul(d, L * t)), vmul(up, (p.arch || 0) * sin(clamp((t + .3) / 1.3) * PI))); return [...q, (a + br * .5) * R, (b + br * .5) * R]; });
  const h = p.head, neck = vmix(p.sho, [h[0] - 2, h[1] + 1], .55); spine.push([...vadd(neck, vmul(up, (p.arch || 0) * .15)), 6.7, 7], [h[0] - 3, h[1] + .5, 6, 5.6]);
  for (const q of spine) if (!p.air && !flip && q[1] + q[3] > GY - 1) q[3] = Math.max(2, GY - 1 - q[1]);
  const at = along(spine);
  fringe(ctx, at, 26, 1.7, c.back, { t1: .8, seed: 4 }); fringe(ctx, at, 22, 1.7, c.belly, { side: 1, t0: .2, t1: .85, seed: 6 });
  const m = at(.45, -1).p, mb = at(.45, 1).p;
  part(ctx, g => tube(g, spine), c.fur, { edge: .8, shade: [...m, ...mb], hi: .2, lo: .22, paint: g => {
    const band = (t0, t1, s0, s1, col, a = 1) => { const pts = []; for (let i = 0; i <= 8; i++) pts.push(at(lerp(t0, t1, i / 8), s0).p); for (let i = 8; i >= 0; i--) pts.push(at(lerp(t0, t1, i / 8), s1).p); g.globalAlpha = a; g.fillStyle = col; g.beginPath(); spline(g, pts); g.fill(); g.globalAlpha = 1; };
    band(0, .95, -1.3, -.42, c.back, .5); band(.12, 1.05, c.kind === 'tilki' || c.kind === 'kafkas' ? .34 : .44, 1.4, c.belly);
    if (c.stripe) for (const [s, col] of [[-.86, c.stripe], [-.6, c.pale], [-.42, c.stripe], [-.18, c.pale], [.02, c.stripe]]) line(g, [.06, .2, .36, .52, .66, .78].map(t => at(t, s).p), col, 1.5);
    fuzz(g, at, 330, [dark(c.fur, .22), light(c.fur, .24), c.back, mix(c.fur, c.back, .5)], { s1: .4, l: 3.4, a: c.stripe ? .35 : .6, seed: 80, w: .6 });
    fuzz(g, at, 90, [dark(c.belly, .14), light(c.belly, .4), mix(c.belly, c.fur, .4)], { s0: .36, s1: .95, l: 3, a: .55, seed: 90, t0: .1, w: .6 });
  } });
  // but: oturunca gövdenin önüne taşan yuvarlak kas
  const thigh = vadd(hipAt, sit ? [3 * sit, 1 * sit] : [0, 0]);
  const nearHind = () => {
  if ((p.itch || !(p.hn[1] < GY - 9)) && !p.air) onLayer(ctx, g => part(g, q => circle(q, thigh[0] + 1.5, Math.min(thigh[1], 78.5), lerp(8.6, 10.2, sit) * R, lerp(8.4, 9.2, sit) * R, -.25), c.fur, { edge: .8, shade: [thigh[0] - 2, 68, thigh[0] + 6, 88], hi: .2, lo: .26, paint: q => fuzz(q, along([[thigh[0] - 9, 78, 8], [thigh[0] + 11, 80, 8]]), 90, [dark(c.fur, .22), light(c.fur, .22), c.back], { l: 3, a: .55, seed: 100, w: .6 }) }), vadd(thigh, [-7, -5]), 3, 9);
  drawLimb(ctx, thigh, p.hn, HL, c.fur, { claw: c.claw, paint: footPaint, fade: [1.5, 1.55] });
  };
  if (!p.itch) nearHind();
  const front = () => drawLimb(ctx, shoAt, p.fn, FL, c.fur, { claw: c.claw, paint: footPaint });
  if (p.acorn && !p.mound) { drawHead(ctx, c, p, k, young); drawLimb(ctx, vadd(shoAt, [5, -1]), p.ff, FL, c.fur, { far: true, claw: c.claw, paint: footPaint, fade: [1, 1.6] }); drawAcorn(ctx, p.acorn, 1.2); front(); }
  else { front(); drawHead(ctx, c, p, k, young); if (p.acorn) drawAcorn(ctx, p.acorn, .95); }
  if (p.itch) nearHind();
}
buildPet({ id: 'squirrel', name: { tr: 'Sincap', en: 'Squirrel' }, feet: [48, GY], move: undefined, scale: .94, kitten: .7, COATS, ANIMS, groups, frame: mammalFrame(ANIMS, poseOf, COATS, Object.values(BONE), drawSquirrel, K.zoom) });
