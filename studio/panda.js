// Panda: dev panda (Siçuan ve Qinling) ile kızıl panda (Himalaya ve Çin). Dev panda iri, yuvarlak ve kuyruksuz; kızıl panda kedi boyunda, halkalı uzun kuyruklu.
// Türe özgü hareketler: oturup bambu yeme (bamboo), takla (tumble), arka ayaklar üstünde dikilme (rearup).

const BONE = { eye: '#120c0a', nose: '#1c1614', white: '#ffffff', heart: '#e8475a', zed: '#cfe0ff', bowl: '#4f86c0', water: '#6fb6e4', mouth: '#7a2a34', tongue: '#e08a8c', cane: '#7fa845', leaf: '#4f8a36', cut: '#d8e0a0' };
const COATS = {
  // Dev panda (Ailuropoda melanoleuca): siyah-beyaz; kahverengi-beyaz yalnız Qinling dağlarında; albino 2019'da Wolong'da görüntülendi
  dev: { kind: 'dev', fur: '#f1ece1', shade: '#cfc6b6', black: '#2b2726', pad: '#4a4240', claw: '#6a605a' },
  dev_fildisi: { kind: 'dev', fur: '#e9dcc0', shade: '#c4b190', black: '#352b28', pad: '#54443e', claw: '#73645a' },
  dev_albino: { kind: 'dev', fur: '#faf6ee', shade: '#dcd3c6', black: '#eee4d8', pad: '#e2b8ac', claw: '#c9b8a8', nose: '#d99a92', eye: '#a03a40', kit: {} },
  qinling: { kind: 'qinling', fur: '#eadfc9', shade: '#c4b295', black: '#6f4a32', pad: '#7a5a48', claw: '#5c4a40', nose: '#3a2620' },
  qinling_koyu: { kind: 'qinling', fur: '#e6dbc8', shade: '#bcab92', black: '#4d3427', pad: '#604838', claw: '#4c3c34', nose: '#2c1c18' },
  qinling_acik: { kind: 'qinling', fur: '#f2e8d4', shade: '#d2c2a4', black: '#9a7048', pad: '#a07c60', claw: '#6c5a4c', nose: '#54382c' },
  // Kızıl panda (Ailurus fulgens): pas rengi sırt, siyah karın ve bacaklar, ak yanaklar, halkalı kuyruk
  kizilpanda: { kind: 'himalaya', fur: '#b5562a', shade: '#8e3f1e', black: '#33211c', face: '#f2e6d4', tear: '#9a4622', ring: '#dca468', pad: '#3a2a26', claw: '#cbb8a4' },
  kizilpanda_acik: { kind: 'himalaya', fur: '#cf7c42', shade: '#a65e2e', black: '#4c3024', face: '#faf1e2', tear: '#b8662e', ring: '#ecc48e', pad: '#4a362e', claw: '#d8c8b4' },
  kizilpanda_altin: { kind: 'himalaya', fur: '#d9a05c', shade: '#b47e42', black: '#6a4830', face: '#fdf6ea', tear: '#c48846', ring: '#f4dcb0', pad: '#6a5040', claw: '#e0d2c0' },
  // Çin kızıl pandası (A. styani): daha koyu yüz, belirgin halkalar
  styani: { kind: 'styani', fur: '#9a3f20', shade: '#742c16', black: '#241816', face: '#dcc4a8', tear: '#742c16', ring: '#c98a56', pad: '#2c201e', claw: '#bcaa98' },
  styani_koyu: { kind: 'styani', fur: '#74321e', shade: '#532214', black: '#1e1514', face: '#c8ac90', tear: '#582414', ring: '#b07850', pad: '#241a18', claw: '#a89888' },
};
for (const k in COATS) { const c = COATS[k]; if (!c.kit) c.kit = { fur: mix(c.fur, '#e8d8c4', .14), black: mix(c.black, c.fur, .06) }; }
const groups = {};
for (const k in COATS) (groups[COATS[k].kind] = groups[COATS[k].kind] || []).push(k);
const isRed = c => c.kind === 'himalaya' || c.kind === 'styani';

const BIG_K = {
  zoom: .93,
  stand: { hip: [31, 58], sho: [57, 58], arch: 3, head: [72, 50, .04], hn: [38, GY, 0], hf: [45, GY, 0], fn: [62, GY, 0], ff: [69, GY, 0], tail: [0, 0, 0] },
  sit: { hip: [37, 70], sho: [44, 50], arch: 1.6, head: [54, 34, 0], hn: [64, GY - 1.5, -1], hf: [71, GY - 1.5, -1], fn: [63, 66, .5], ff: [67, 64, .5], tail: [0, 0, 0], sit: 1 },
  lie: { hip: [31, 73], sho: [55, 75], arch: 3, head: [71, 73, .1], hn: [40, GY, 0], hf: [45, GY, 0], fn: [70, GY, 0], ff: [77, GY, 0], tail: [0, 0, 0], sit: .5 },
  low: [77, 70, .3], reach: [78, 53, -.02], drink: [73.5, 69, .34], sleepHead: [70, 77, .2], muzzle: [11.5, 5.4], tapAt: [73, 50], scratchAt: [72, 44],
  stride: 15, lift: 4.5, stretch: 8, run: { arch: 4, up: 2.5, out: 2, down: 2, lift: 6, reach: 9 }, runSpeed: 120, tailRun: [0, 0, 0], nape: 10,
  held: { sho: [50, 38], hip: [43, 60], head: [61, 31, .22], fn: [62, 51], ff: [66, 49], hn: [52, 79], hf: [57, 77], tail: [0, 0, 0] },
};
const RED_K = {
  zoom: .93,
  stand: { hip: [40, 62], sho: [60, 63], arch: 3, head: [74, 54, .02], hn: [44, GY, 0], hf: [50, GY, 0], fn: [63, GY, 0], ff: [69, GY, 0], tail: [-.22, -.3, .9] },
  sit: { hip: [43, 74], sho: [52, 55], arch: 2, head: [61, 43, 0], hn: [57, GY, 0], hf: [61, GY, 0], fn: [62, GY, 0], ff: [66, GY, 0], tail: [-.55, .2, .5], sit: 1 },
  lie: { hip: [41, 77], sho: [60, 79], arch: 2.6, head: [74, 74, .06], hn: [49, GY, 0], hf: [52, GY, 0], fn: [73, GY, 0], ff: [77, GY, 0], tail: [-.25, -.2, .4], sit: .6 },
  low: [77, 72, .34], reach: [79, 58, 0], drink: [73.5, 71, .38], sleepHead: [72, 78.5, .22], muzzle: [9.4, 4.4], tapAt: [76, 56], scratchAt: [74, 48],
  stride: 13, lift: 4.5, stretch: 7, run: { arch: 5, up: 3, out: 3, down: 1.5, lift: 6, reach: 9 }, runSpeed: 150, tailRun: [.12, .1, .3], nape: 8,
  held: { sho: [55, 32], hip: [48, 53], head: [65, 26, .22], fn: [64, 45], ff: [67, 43], hn: [55, 69], hf: [59, 67], tail: [-1, -.4, .8] }, heldTail: .62,
};
const ANIMS = Object.assign(MAMMAL_ANIMS(BIG_K), {
  bamboo: { frames: 20, fps: 10, loop: true }, tumble: { frames: 16, fps: 12, loop: true, speed: 82 }, rearup: { frames: 18, fps: 9, loop: false },
});
function special(K) {
  const B = posesOf(K), { si, st, hd, blendPose } = B._, red = K === RED_K;
  return Object.assign(B, {
    // Bambu: sapı eliyle ağzının yanına getirir, başını yana çekerek koparır, yanakları şişerek çiğner
    bamboo: t => { const p = si(), pull = pulse(t, .02, .3, .1), chew = t > .3 ? wob(t, 7) : 0, h = p.head; hd(p, -1.6 * pull, -.6 * pull + chew * .35, -.16 * pull + chew * .02); p.mouth = t < .3 ? .35 : Math.max(0, chew) * .28; p.cheek = t > .3 ? .6 + chew * .4 : 0; p.eye = t > .55 && t < .85 ? 'half' : 'open';
      const down = smooth((t - .3) / .12) * (1 - smooth((t - .88) / .12)), gx = h[0] + K.muzzle[0] + 1.5, gy = h[1] + K.muzzle[1] + 7 + down * 6; p.fn = [gx, gy, -.7]; p.cane = [gx + .5, gy - 1.5, -.42 - .3 * down + .12 * pull]; p.ff = [gx - 1, gy + 5, -.5]; return p; },
    // Takla: başını göğsüne çeker, yuvarlanıp yine öne döner (yuvarlanırken yerde ilerler)
    tumble: t => { const p = si(); p.sho = [K.sit.hip[0] + 13, K.sit.hip[1] - 9]; p.arch = 6; p.head = [K.sit.hip[0] + 25, K.sit.hip[1] + (red ? 0 : 1), 1]; p.hn = [K.sit.hip[0] + 15, GY - 2, .2]; p.hf = [K.sit.hip[0] + 18, GY - 3, .2]; p.fn = [K.sit.hip[0] + 22, GY - 3, .3]; p.ff = [K.sit.hip[0] + 25, GY - 5, .3]; p.eye = 'happy'; p.spin = t; p.tail = red ? [2.7, -1.2, -1.6] : [0, 0, 0]; p.tailK = .7; p.air = true; return p; },
    // Dikilme: arka ayakları üstünde kalkar; dev panda sırtını kaşır gibi salınır, kızıl panda kollarını havaya açar
    rearup: t => { const k = pulse(t, .02, .96, .2), a = wob(t, 3) * k, p = blendPose(st(), Object.assign(si(), { sit: 0 }), Math.min(1, k * 1.2)); const X = red ? 44 : 41, top = red ? 44 : 40;
      p.hip = [lerp(p.hip[0], X, k), lerp(p.hip[1], red ? 66 : 65, k)]; p.sho = [lerp(p.sho[0], X + 5, k) + a * 1.1, lerp(p.sho[1], top, k) + Math.abs(a)]; p.head = [lerp(p.head[0], X + 14, k) + a * 1.4, lerp(p.head[1], top - (red ? 11 : 14), k), a * .08];
      p.hn = [lerp(K.stand.hn[0], X + 3, k), GY, 0]; p.hf = [lerp(K.stand.hf[0], X + 10, k), GY, 0]; const up = red ? -19 : 6;
      p.fn = [lerp(K.stand.fn[0], p.sho[0] + (red ? 1 : 15), k), lerp(GY, p.sho[1] + up - (red ? 2 : 0) + a * 2, k), red ? -1.3 * k : .4 * k]; p.ff = [lerp(K.stand.ff[0], p.sho[0] + (red ? 22 : 20), k), lerp(GY, p.sho[1] + up - 2 - a * 2, k), red ? -1.3 * k : .4 * k]; p.eye = red ? 'wide' : k > .6 ? 'happy' : 'open'; p.mouth = red ? .35 * k : 0; return p; },
  });
}
const SETS = { big: special(BIG_K), red: special(RED_K) };
const poseOf = c => isRed(c) ? SETS.red : SETS.big;

function drawRedTail(ctx, c, p, young) {
  const [lift, curl, tip] = p.tail, d = vnorm(vsub(p.sho, p.hip)), L = 6.4 * (young ? .84 : 1) * (p.tailK || 1), W = young ? .84 : 1;
  let q = vadd(p.hip, vadd(vmul(d, -7), [0, 1])), a = PI + lift; const nodes = [], w = [3.4, 5, 5.8, 6, 5.9, 5.4, 4.2];
  for (let i = 0; i < 7; i++) { const u = i / 6; nodes.push([Math.max(q[0], 5), Math.min(q[1], p.air ? 200 : GY - w[i] * W - 2.4), w[i] * W]); a += (curl * (1 - u) + tip * u) / 6 * 1.6; q = vadd(q, [cos(a) * L, sin(a) * L]); }
  const at = along(nodes);
  for (const side of [-1, 1]) fringe(ctx, at, 40, 2.4, c.shade, { side, w: 1.2, seed: 5 + side, back: -.9, t0: .08 });
  part(ctx, g => tube(g, nodes), c.fur, { edge: .7, edgeA: .4, shade: [...at(.5, -1).p, ...at(.5, 1).p], hi: .24, lo: .3, paint: g => {
    const e = at(.985, 0).p; g.fillStyle = c.black; g.globalAlpha = .8; g.beginPath(); circle(g, e[0], e[1], 4); g.fill(); g.globalAlpha = 1;
    fuzz(g, at, 200, [dark(c.fur, .24), light(c.fur, .2), c.shade], { l: -4, a: .5, seed: 140, w: .65, lift: 0 });
    for (let i = 0; i < 6; i++) { const u = .16 + i * .145, a1 = at(u, -1.2), b1 = at(u, 1.2); line(g, [a1.p, vadd(at(u, 0).p, vmul(at(u, 0).d, 1.6)), b1.p], c.ring, 3.1); }
    fuzz(g, at, 70, [c.shade, light(c.ring, .3)], { l: -3, a: .5, seed: 150, w: .55, lift: 0 });
  } });
}
function bigHead(ctx, c, p, young) {
  const [hx, hy, hr] = p.head, m = p.mouth || 0, ear = p.ear || 0, s = 1.06 * (young ? 1.1 : 1), sn = (p.sniff || 0) * .3, nose = c.nose || BONE.nose;
  ctx.save(); ctx.translate(hx, hy); ctx.rotate(hr); ctx.scale(s, s);
  const earAt = (x, y, far) => { ctx.save(); ctx.translate(x, y - ear * .5); ctx.rotate(ear * .2); part(ctx, g => circle(g, 0, 0, 4.6, 4.7), far ? dark(c.black, .2) : c.black, { edge: .7, shade: [-3, -4, 3, 4], paint: g => { for (let i = 0; i < 26; i++) { const a = hash(i, 5) * TAU, r = hash(i, 6) * 4; line(g, [[cos(a) * r, sin(a) * r], [cos(a) * (r + 1.6), sin(a) * (r + 1.6)]], light(c.black, .14), .5); } } }); ctx.restore(); };
  earAt(4.4, -11.4, true);
  const skull = [[-4.6, .2, 11.8, 11.4], [1.2, .4, 12.6, 12], [6.2, 3, 9.6, 9], [9.8, 5, 6.2, 5.8], [11.4 + sn, 5.6, 4.6, 4.2]], at = along(skull);
  part(ctx, g => tube(g, skull), c.fur, { edge: .8, shade: [-3, -13, 4, 14], hi: .22, lo: .24, paint: g => {
    fuzz(g, at, 190, [c.shade, light(c.fur, .5), dark(c.fur, .1)], { l: 3, a: .5, seed: 60, w: .55 });
    const q = g.createRadialGradient(-1, 8, 1, -1, 8, 10); q.addColorStop(0, rgba(c.shade, .5)); q.addColorStop(1, rgba(c.shade, 0)); g.fillStyle = q; g.fillRect(-14, -4, 30, 20);   // yanak gölgesi
    if (p.cheek) { g.fillStyle = 'rgba(255,252,240,.5)'; g.beginPath(); circle(g, 6, 7, 4 * p.cheek, 3.2 * p.cheek); g.fill(); }
    g.fillStyle = c.black; g.beginPath(); circle(g, 11.6, -1.8, 1.9, 3, -.5); g.fill();
  } });
  part(ctx, g => { g.moveTo(1.8, 4.6); g.bezierCurveTo(-.6, 2.4, 1.4, -4.8, 5.2, -5); g.bezierCurveTo(8.6, -4.8, 8.6, 0, 6.6, 1.6); g.bezierCurveTo(5, 3.2, 3.6, 5.4, 1.8, 4.6); }, c.black, { edge: .3 });
  eyeAt(ctx, 5.6, -1.4, young ? 1.75 : 1.5, p.eye, { iris: c.eye || BONE.eye, lid: c.kind === 'dev' && c.eye ? '#8a5a54' : light(c.black, .42), ring: c.eye ? '#f6d8d4' : light(c.black, .22) });
  if (m > .05) part(ctx, g => { g.moveTo(6.4, 8.8); g.quadraticCurveTo(7.4, 9.6 + m * 8, 11, 8.8 + m * 6.4); g.quadraticCurveTo(14, 9 + m * 2, 13.8, 8); g.closePath(); }, BONE.mouth, { edge: .7, paint: g => { g.fillStyle = BONE.tongue; g.beginPath(); circle(g, 9.8, 9.6 + m * 5.4, 2.8, 1.7); g.fill(); } });
  else line(ctx, [[13.8 + sn, 6.8], [12.6, 8.6], [8.8, 8.8]], rgba(dark(c.shade, .6), .8), .65);
  if (p.tongue) { ctx.fillStyle = BONE.tongue; ctx.beginPath(); circle(ctx, 13.2, 10 + p.tongue, 1.2, 1.9); ctx.fill(); }
  part(ctx, g => circle(g, 13.8 + sn, 3.7, 2.5, 1.8, .1), nose, { edge: 0 }); ctx.fillStyle = 'rgba(255,255,255,.4)'; ctx.beginPath(); circle(ctx, 13.6 + sn, 2.9, .9, .4); ctx.fill();
  earAt(-7.4, -9.4, false);
  ctx.restore();
}
function redHead(ctx, c, p, young) {
  const [hx, hy, hr] = p.head, m = p.mouth || 0, ear = p.ear || 0, s = 1.06 * (young ? 1.12 : 1), sn = (p.sniff || 0) * .3;
  ctx.save(); ctx.translate(hx, hy); ctx.rotate(hr); ctx.scale(s, s);
  const earAt = (x, y, far) => { ctx.save(); ctx.translate(x, y); ctx.rotate(-.3 + (far ? .5 : 0) + ear * (ear < 0 ? .6 : .25));
    part(ctx, g => { g.moveTo(-4, 2.6); g.quadraticCurveTo(-4.4, -4.6, -.6, -7.4); g.quadraticCurveTo(3.6, -5, 4, 2); g.closePath(); }, c.face, { edge: .8, paint: g => { g.fillStyle = far ? dark(c.fur, .3) : c.fur; g.beginPath(); circle(g, -.2, 1.4, 2.6, 5.2, -.06); g.fill(); for (let i = 0; i < 6; i++) line(g, [[-2 + i * .8, 2.6], [-1.6 + i * .6, -2.6 - (i % 3)]], i % 2 ? c.face : c.black, .5); } }); ctx.restore(); };
  earAt(4.4, -7, true);
  const skull = [[-4, .2, 9, 8.6], [.8, .2, 9.6, 9.2], [5, 2.2, 7, 6.8], [7.6, 3.9, 4.6, 4.2], [8.8 + sn, 4.2, 3.2, 3]], at = along(skull);
  part(ctx, g => tube(g, skull), c.fur, { edge: .8, shade: [-2, -9, 3, 11], hi: .2, lo: .2, paint: g => {
    g.fillStyle = c.face; g.beginPath(); spline(g, [[-6.4, 1.4], [-3, .2], [-.4, 2.2], [.6, 6], [-1.6, 9.6], [-7, 8]]); g.fill();       // ak yanak
    g.beginPath(); circle(g, 4.6, -4.2, 2.5, 1.35, .5); g.fill(); g.beginPath(); circle(g, 9.6, 5, 4.4, 3.6); g.fill();                 // kaş ve ağız çevresi
    g.fillStyle = c.tear; g.beginPath(); spline(g, [[2.4, .6], [5, .8], [5.4, 4], [4.4, 9.4], [.6, 9.6], [2, 5]]); g.fill();             // gözden çeneye inen koyu iz
    fuzz(g, at, 150, [dark(c.fur, .2), light(c.fur, .2), c.shade], { l: 2.6, s1: -.05, a: .5, seed: 61, w: .55 });
    fuzz(g, at, 50, [light(c.face, .5), dark(c.face, .14)], { l: 2.6, s0: .1, t1: .5, a: .55, seed: 71, w: .55 });
    if (p.cheek) { g.fillStyle = 'rgba(255,250,236,.45)'; g.beginPath(); circle(g, 5, 6, 3.4 * p.cheek, 2.6 * p.cheek); g.fill(); }
  } });
  fringe(ctx, at, 0, 0, c.face);
  for (let i = 0; i < 7; i++) line(ctx, [[-5 + i * .8, 7 + i * .1], [-7.2 + i * .7, 9.6 + (i % 2)]], c.face, .8);
  eyeAt(ctx, 4.1, -.8, young ? 1.75 : 1.5, p.eye, { iris: BONE.eye, lid: '#1a0f0c' });
  if (m > .05) part(ctx, g => { g.moveTo(4.6, 6.6); g.quadraticCurveTo(5.6, 7.6 + m * 7, 8.6, 7 + m * 5); g.quadraticCurveTo(10.8, 7.2 + m * 2, 10.6, 6); g.closePath(); }, BONE.mouth, { edge: .6, paint: g => { g.fillStyle = BONE.tongue; g.beginPath(); circle(g, 7.6, 7.4 + m * 4.4, 2.3, 1.4); g.fill(); } });
  else line(ctx, [[10.8 + sn, 5.4], [9.8, 6.8], [6.8, 6.8]], 'rgba(50,28,20,.75)', .55);
  if (p.tongue) { ctx.fillStyle = BONE.tongue; ctx.beginPath(); circle(ctx, 10, 8 + p.tongue, 1, 1.6); ctx.fill(); }
  part(ctx, g => circle(g, 10.9 + sn, 3, 1.8, 1.4, .1), BONE.nose, { edge: 0 }); ctx.fillStyle = 'rgba(255,255,255,.4)'; ctx.beginPath(); circle(ctx, 10.8 + sn, 2.4, .6, .3); ctx.fill();
  earAt(-5, -5.6, false);
  ctx.restore();
}
function drawCane(ctx, [x, y, r]) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(r);
  part(ctx, g => g.rect(-1.5, -9.5, 3, 21), BONE.cane, { edge: .5, shade: [-1.5, 0, 1.8, 0], paint: g => { for (const k of [-4, 2.4, 8]) { line(g, [[-2, k], [2, k]], dark(BONE.cane, .45), .7); line(g, [[-2, k + .8], [2, k + .8]], light(BONE.cane, .4), .5); } } });
  ctx.fillStyle = BONE.cut; ctx.beginPath(); circle(ctx, 0, -9.5, 1.5, .7); ctx.fill();
  for (const [bx, by, a, l] of [[1, 8, .5, 9], [-1, 10, 2.3, 9], [.6, 11, 1.3, 9.5], [1, 3, .1, 7]]) { const q = vadd([bx, by], [cos(a) * l, sin(a) * l]), n = [-sin(a) * 1.5, cos(a) * 1.5], mid = vmix([bx, by], q, .45); part(ctx, g => { g.moveTo(bx, by); g.quadraticCurveTo(mid[0] + n[0] * 1.3, mid[1] + n[1] * 1.3, ...q); g.quadraticCurveTo(mid[0] - n[0] * 1.3, mid[1] - n[1] * 1.3, bx, by); }, BONE.leaf, { edge: .4, shade: [bx, by - 2, bx + 1, by + 3] }); }
  ctx.restore();
}
function drawPanda(ctx, c, p, young) {
  const red = isRed(c), d = vnorm(vsub(p.sho, p.hip)), up = [d[1], -d[0]], L = vlen(vsub(p.sho, p.hip)), br = p.breath || 0, sit = p.sit || 0, R = (young ? .92 : 1) * (c.kind === 'styani' ? 1.05 : 1), steep = clamp(-d[1]);
  if (p.flip) flipBody(ctx, p.flip, red ? 59 : 54);
  if (p.spin != null) { const cx = p.hip[0] + 11, cy = p.hip[1] - 1, r = red ? 19 : 24; ctx.translate(48, GY - r - 6); ctx.rotate(p.spin * TAU); ctx.translate(-cx, -cy); }
  if (p.bowl != null) bowlAt(ctx, red ? 83 : 88, p.bowl);
  if (red) drawRedTail(ctx, c, p, young);
  else { const q = vadd(p.hip, vadd(vmul(d, lerp(-12.4, -11, steep)), vmul(up, lerp(2, 8, steep)))); part(ctx, g => circle(g, q[0], q[1], 3.6, 4.6, .5), c.fur, { edge: .7, shade: [q[0] - 2, q[1] - 4, q[0] + 2, q[1] + 5] }); }
  const HL = red ? { l1: 11 * R, l2: 11 * R, bend: 1, w: [7, 4.3, 2.8], foot: 5.4 } : { l1: 11 * R, l2: 11.5 * R, bend: 1, w: [10 * R, 7.2 * R, 4.6], foot: 6 };
  const FL = red ? { l1: 10.5, l2: 11, bend: -1, w: [5.4, 3.7, 2.7], foot: 3.6 } : { l1: 12.5 * R, l2: 12 * R, bend: -1, w: [8.4 * R, 6.6 * R, 4.6], foot: 4 };
  const hipAt = vadd(p.hip, vadd(vmul(d, 2 + sit * 2), vmul(up, -3))), shoAt = vadd(p.sho, vmul(up, -3)), dx = red ? 3 : 5;
  const limb = (root, foot, o, far) => drawLimb(ctx, root, foot, o, c.black, { far, claw: far ? null : c.claw, fade: [.9, 1.35] });
  limb(vadd(hipAt, [dx, 0]), p.hf, HL, true); limb(vadd(shoAt, [dx, 0]), p.ff, FL, true);
  const prof = red ? [[-.36, 6.6, 6.4], [-.12, 10.4, 9.8], [.3, 10.6, 10.4], [.72, 10, 10.2], [1.02, 8.8, 8.8]] : [[-.3, lerp(11, 15, steep), lerp(10, 15, steep)], [-.08, 15.4, lerp(14, 16.4, steep)], [.34, 16.4, lerp(16.4, 18.6, steep)], [.74, 15.2, 16], [1.04, 13, 12.6]];
  const spine = prof.map(([t, a, b]) => [...vadd(vadd(p.hip, vmul(d, L * (t < 0 ? t * (1 - steep * .85) : t))), vmul(up, (p.arch || 0) * sin(clamp((t + .3) / 1.3) * PI))), (a + br * .5) * R, (b + br * .6 + (red ? 0 : steep * sit * 1.4)) * R]);
  const h = p.head, neck = vmix(p.sho, [h[0] - 3, h[1] + 1], .56); spine.push([...neck, red ? 7.6 : 10.6, red ? 7.8 : 10.6], [h[0] - 4, h[1] + .5, red ? 7 : 9.4, red ? 6.8 : 9.2]);
  if (!p.air && !p.flip) for (const q of spine) if (q[1] + q[3] > GY - .8) q[3] = Math.max(2, GY - .8 - q[1]);
  const at = along(spine), low = red ? c.black : c.shade;
  fringe(ctx, at, 34, red ? 2 : 1.7, red ? c.shade : c.fur, { t0: .14, t1: .85, seed: 4 }); fringe(ctx, at, 26, 1.8, low, { side: 1, t0: .1, t1: .85, seed: 6 });
  part(ctx, g => tube(g, spine), c.fur, { edge: .9, shade: [...at(.45, -1).p, ...at(.45, 1).p], hi: .2, lo: .26, paint: g => {
    const band = (pts, col, a = 1) => { g.globalAlpha = a; g.fillStyle = col; g.beginPath(); spline(g, pts.map(([t, s]) => at(t, s).p)); g.fill(); g.globalAlpha = 1; };
    fuzz(g, at, red ? 340 : 420, red ? [dark(c.fur, .22), light(c.fur, .2), c.shade, mix(c.fur, c.shade, .5)] : [c.shade, light(c.fur, .5), dark(c.fur, .1), mix(c.fur, c.shade, .4)], { l: 4, a: .55, seed: 80, w: .65 });
    if (red) band([[0, .5], [.3, .42], [.6, .42], [.86, .5], [1, 1.3], [.5, 1.6], [0, 1.4]], c.black);
    else band([[.56, -1.2], [.7, -1.25], [.76, -.4], [.8, .4], [.84, 1.3], [.5, 1.35], [.5, .4], [.53, -.4]], c.black);       // omuzları saran siyah kuşak
    fuzz(g, at, 70, [light(c.black, .16), dark(c.black, .2)], red ? { s0: .5, l: 3.6, a: .6, seed: 90, w: .65 } : { t0: .54, t1: .76, l: 3.6, a: .6, seed: 90, w: .65 });
  } });
  const nearHind = () => {
    if ((p.itch || p.hn[1] > GY - 8) && !p.air) onLayer(ctx, g => part(g, q => circle(q, hipAt[0] + sit * 2, Math.min(hipAt[1] + 1, GY - (red ? 9.4 : 12.4)), (red ? 8.8 : 13) * R, (red ? 8.8 : 12) * R, -.2), red ? c.fur : sit > .7 ? c.black : c.fur, { edge: .6, edgeA: red ? .3 : .12, shade: [hipAt[0] - 2, hipAt[1] - 11, hipAt[0] + 5, GY], hi: red ? .18 : .06, lo: red ? .3 : .1, paint: q => { const z = along([[hipAt[0] - 12, hipAt[1] + 1, 10], [hipAt[0] + 13, hipAt[1] + 3, 10]]);
      fuzz(q, z, 110, red ? [dark(c.fur, .22), light(c.fur, .2), c.shade] : sit > .7 ? [light(c.black, .16), dark(c.black, .2)] : [c.shade, light(c.fur, .5), dark(c.fur, .1)], { l: 4, a: .5, seed: 100, w: .65 }); const w = q.createLinearGradient(0, GY - (red ? 13 : 19), 0, GY - (red ? 8 : 13)); w.addColorStop(0, rgba(c.black, 0)); w.addColorStop(1, c.black); q.fillStyle = w; q.fillRect(-20, -20, 140, 140); } }), vadd(hipAt, [-5, -9]), 3, red ? 9 : 15);
    limb(vadd(hipAt, [sit * 2, red ? 1 : 2]), p.hn, HL, false);
  };
  if (!p.itch) nearHind();
  const head = red ? redHead : bigHead;
  if (p.cane) { head(ctx, c, p, young); drawCane(ctx, p.cane); limb(shoAt, p.fn, FL, false); }
  else if (p.fn[1] < p.head[1] + 14 && !p.air && p.fn[0] > p.head[0]) { head(ctx, c, p, young); limb(shoAt, p.fn, FL, false); }
  else { limb(shoAt, p.fn, FL, false); head(ctx, c, p, young); }
  if (p.itch) nearHind();
}
buildPet({ id: 'panda', name: { tr: 'Panda', en: 'Panda' }, feet: [48, GY], move: undefined, scale: 1.16, kitten: .62, COATS, ANIMS, groups, frame: mammalFrame(ANIMS, poseOf, COATS, Object.values(BONE), drawPanda, BIG_K.zoom) });
