// Kirpi: Avrupa, Anadolu (ak göğüslü), Afrika cüce, uzun kulaklı ve kolyeli çöl kirpisi. Sırttaki her diken ayrı ayrı, halkalı renkleriyle çizilir.
// Türe özgü hareketler: top olma (curl, ball, uncurl), kendini köpükle yağlama (anoint), yerde solucan arama (forage).

const BONE = { eye: '#0e0a0a', nose: '#17100f', white: '#ffffff', heart: '#e8475a', zed: '#cfe0ff', bowl: '#4f86c0', water: '#6fb6e4', mouth: '#7a2a34', tongue: '#e08a8c', foam: '#f4f8f8', worm: '#c07a6c' };
// quill: dip, açık halka, koyu halka, uç
const COATS = {
  // Avrupa kirpisi (Erinaceus europaeus); sarışın olanı Alderney adasında yaygındır
  avrupa: { kind: 'avrupa', quill: ['#4a3626', '#dcc7a0', '#4a3020', '#cdb68e'], face: '#8a6848', mask: '#5a3e2a', skirt: '#a88a64', belly: '#b79a74', foot: '#5c4638', ear: '#7a5a42' },
  avrupa_koyu: { kind: 'avrupa', quill: ['#33261e', '#b89c78', '#2e201a', '#8f765a'], face: '#66492f', mask: '#3a281c', skirt: '#7c6248', belly: '#8e7356', foot: '#40302a', ear: '#5a4232' },
  avrupa_sarisin: { kind: 'avrupa', quill: ['#c8a878', '#f6ecd4', '#d2ae7a', '#fbf4e2'], face: '#e2c79c', mask: '#c49e6c', skirt: '#efdcb8', belly: '#f2e2c4', foot: '#d29c88', ear: '#dba98c' },
  avrupa_albino: { kind: 'avrupa', quill: ['#e2d6c6', '#fdfaf2', '#eadfce', '#ffffff'], face: '#f8ece0', mask: '#eedccc', skirt: '#fbf4ea', belly: '#fcf6ee', foot: '#eeb8ac', ear: '#f0beb2', eye: '#c23a48', nose: '#e59a94' },
  // Ak göğüslü kirpi (E. concolor): Anadolu'nun bahçe kirpisi
  anadolu: { kind: 'anadolu', quill: ['#3c2c22', '#e8dcc2', '#3a281e', '#bfa888'], face: '#6e5038', mask: '#3e2a1e', skirt: '#8a6c50', belly: '#f4ece0', foot: '#4c3a32', ear: '#5e4636' },
  anadolu_acik: { kind: 'anadolu', quill: ['#6a4e36', '#f0e4cc', '#73543a', '#dcc8a6'], face: '#9a7850', mask: '#664a32', skirt: '#b4966e', belly: '#fbf5ea', foot: '#6e564a', ear: '#86684e' },
  // Afrika cüce kirpisi (Atelerix albiventris): evde bakılan, ak yüzlü tür
  afrika: { kind: 'afrika', quill: ['#e8e0d4', '#f8f4ec', '#3a3434', '#f4eee4'], face: '#f6efe4', mask: '#5c5250', skirt: '#f4ece0', belly: '#fbf6ee', foot: '#8a7a76', ear: '#6e605e' },
  afrika_tarcin: { kind: 'afrika', quill: ['#f0e2d0', '#fbf5ea', '#b9764a', '#f8ecda'], face: '#faf0e2', mask: '#d8a880', skirt: '#f8ecdc', belly: '#fdf7ee', foot: '#e2aca0', ear: '#e4b4a2', nose: '#8a4a3c' },
  afrika_kar: { kind: 'afrika', quill: ['#efe8de', '#ffffff', '#b8b0aa', '#ffffff'], face: '#fcf8f2', mask: '#d6ccc6', skirt: '#faf6f0', belly: '#ffffff', foot: '#e6b6ae', ear: '#d8b0aa' },
  afrika_alaca: { kind: 'afrika', quill: ['#e8e0d4', '#f8f4ec', '#322c2e', '#f0eae0'], face: '#f8f2e8', mask: '#5a5050', skirt: '#f6efe4', belly: '#fcf8f0', foot: '#e2b2a8', ear: '#7a6a68', pinto: true },
  // Uzun kulaklı kirpi (Hemiechinus auritus): İç ve Güneydoğu Anadolu bozkırı
  uzunkulak: { kind: 'uzunkulak', quill: ['#a58a66', '#f2e6cc', '#7a5c3e', '#ece0c4'], face: '#e6d2b0', mask: '#c4a47c', skirt: '#f2e8d6', belly: '#fbf6ec', foot: '#c8a088', ear: '#dcb498' },
  uzunkulak_koyu: { kind: 'uzunkulak', quill: ['#5c4838', '#dac8aa', '#443026', '#c2ac8c'], face: '#c0a27c', mask: '#8a6a4c', skirt: '#dccbb0', belly: '#f0e6d6', foot: '#94745f', ear: '#b88e74' },
  // Kolyeli kirpi (Hemiechinus collaris): çöllerin koyu yüzlü, uzun kulaklı kirpisi
  kolyeli: { kind: 'kolyeli', quill: ['#2c2422', '#cdbfae', '#201a1a', '#4a4040'], face: '#4e403a', mask: '#241c1a', skirt: '#efe6da', belly: '#5a4a42', foot: '#3a2e2c', ear: '#7c6458' },
  kolyeli_boz: { kind: 'kolyeli', quill: ['#5a5048', '#e4dacb', '#4c423c', '#a89a8a'], face: '#7e6c60', mask: '#463a34', skirt: '#f6efe4', belly: '#8a786a', foot: '#5a4a44', ear: '#a08474' },
};
for (const k in COATS) { const c = COATS[k]; c.kit = { quill: c.quill.map(q => mix(q, '#fff4e4', .2)), face: mix(c.face, '#ffe9d8', .2), foot: mix(c.foot, '#eeb8ac', .3) }; }
const groups = {};
for (const k in COATS) (groups[COATS[k].kind] = groups[COATS[k].kind] || []).push(k);
const EARS = { avrupa: [3, 3.3], anadolu: [3, 3.3], afrika: [3.5, 4], uzunkulak: [3.7, 8], kolyeli: [3.6, 7.4] };

const K = {
  zoom: 1,
  stand: { hip: [35, 69], sho: [55, 71], arch: 3, head: [69, 74, .1], hn: [35, GY, 0], hf: [41, GY, 0], fn: [58, GY, 0], ff: [64, GY, 0], tail: [0, 0, 0] },
  sit: { hip: [37, 71], sho: [54, 68], arch: 3.5, head: [67, 67, -.06], hn: [40, GY, 0], hf: [45, GY, 0], fn: [58, GY, 0], ff: [63, GY, 0], tail: [0, 0, 0], sit: .4 },
  lie: { hip: [36, 74], sho: [54, 75.5], arch: 4, head: [67, 79, .08], hn: [40, GY, 0], hf: [44, GY, 0], fn: [61, GY, 0], ff: [66, GY, 0], tail: [0, 0, 0], sit: .5 },
  low: [70, 79.5, .2], reach: [71, 70, -.14], drink: [68, 76, .3], sleepHead: [66, 80, .14], muzzle: [13, 3.6], tapAt: [73, 68], scratchAt: [72, 60],
  stride: 10, lift: 3, stretch: 5, run: { arch: 2, up: 1.4, out: 1.5, down: 1, lift: 4, reach: 6 }, runSpeed: 95, tailRun: [0, 0, 0], nape: 12,
  held: { sho: [53, 46], hip: [44, 62], head: [62, 45, .5], fn: [63, 57], ff: [66, 55], hn: [54, 74], hf: [58, 72], tail: [0, 0, 0] },
};
const ANIMS = Object.assign(MAMMAL_ANIMS(K), {
  curl: { frames: 12, fps: 14, loop: false }, ball: { frames: 16, fps: 6, loop: true }, uncurl: { frames: 18, fps: 9, loop: false },
  anoint: { frames: 20, fps: 10, loop: true }, forage: { frames: 24, fps: 10, loop: false },
});
const BASE = posesOf(K), { st: hStand, si: hSit, li: hLie, hd: hHead, breathe: hBreathe } = BASE._;
const curled = (p, k) => { p.ball = k; p.raise = Math.max(p.raise || 0, k * .6); const c = [48, 72.5]; p.hip = vmix(p.hip, [c[0] - 7, c[1]], k); p.sho = vmix(p.sho, [c[0] + 6, c[1] + .5], k); p.head = [lerp(p.head[0], c[0] + 4, k), lerp(p.head[1], c[1] - 1, k), lerp(p.head[2], 1.2, k)]; for (const f of ['hn', 'hf', 'fn', 'ff']) p[f] = [lerp(p[f][0], c[0] + 3, k), GY - 2 * k, 0]; return p; };
Object.assign(BASE, {
  // Top: önce dikenler kabarır, baş göğse çekilir, sırt kası keseyi büzer gibi bedeni kapatır
  curl: t => { const p = hStand(), r = smooth(t / .25); p.raise = r; p.puff = r; hHead(p, -3 * r, 2 * r, .2 * r); p.eye = 'closed'; return curled(p, smooth((t - .2) / .75)); },
  ball: t => { const p = curled(hStand(), 1); p.breath = wob(t) * .8; p.eye = 'closed'; return p; },
  // Açılma: burnunu çıkarıp koklar, tehlike yoksa gevşer
  uncurl: t => { const peep = smooth(t / .25) * .42, p = hStand(); p.sniff = wob(t, 6); p.eye = t < .3 ? 'half' : 'open'; p.raise = 1 - smooth(t); return curled(p, 1 - peep - smooth((t - .55) / .4) * .58); },
  // Yağlanma: ağzında köpürttüğü salyayı boynunu geriye atıp dikenlerine sürer
  anoint: t => { const p = hSit(), a = wob(t, 4), k = smooth(t / .16) * (1 - smooth((t - .84) / .16)); p.sho[1] -= 2 * k; p.turn = k; p.head = vmix(p.head, [54 + a * 1.2, 57 + a * .8, .42 + a * .06], k); p.eye = 'half'; p.tongue = Math.max(0, a) * 1.4 * k; p.mouth = .3 * k; p.foam = k; p.fn = [59, GY, 0]; return p; },
  // Yem arama: burnu yerde koklar, solucanı bulup çekerek yer
  forage: t => { const p = hStand(), k = pulse(t, 0, .96, .1), find = t > .45, a = wob(t, 6); p.head = vmix(p.head, [...K.low], k); p.head[0] += (find ? a * .5 : wob(t, 3) * 2.4) * k; p.head[1] -= find ? smooth((t - .5) / .3) * 3.4 * k : 0; p.sniff = wob(t, 9); p.mouth = find ? .16 + Math.max(0, a) * .2 : 0; p.worm = find ? clamp(1 - (t - .5) / .4) : null; p.eye = t > .9 ? 'happy' : 'open'; p.fn = [58 + wob(t, 2) * 1.5, GY - Math.max(0, wob(t, 2)) * 1.5, 0]; return p; },
  sleep: t => { const p = curled(hLie(), .62); p.head = [65, 79.6, .16]; p.raise = 0; p.eye = 'closed'; p.breath = wob(t) * .9; p.z = t; return p; },
  groom: t => { const p = hSit(), a = wob(t, 2); p.eye = 'closed'; hHead(p, -2, 2, .22 + a * .05); p.fn = [p.head[0] + 6 + a * 1.4, p.head[1] + 9 + a * 1.6, -.9]; return p; },
  hiss: t => { const k = pulse(t, .06, .92, .1), p = hStand(), a = wob(t, 7) * k; p.arch += 4 * k; p.raise = k; hHead(p, -5 * k, 3 * k + a * .5, .25 * k); p.sho[1] -= Math.max(0, a) * 1.4; p.hip[1] -= Math.max(0, a) * .8; p.eye = 'half'; p.ear = -k; return p; },
  roll: t => { const k = smooth(t / .3) * (1 - smooth((t - .72) / .26)), p = curled(hStand(), k); p.eye = 'happy'; p.spin = k ? wob(t, 2) * .07 * k : 0; return p; },
});
const poseOf = () => BASE;

function hedgeHead(ctx, c, p, young) {
  const [hx, hy, hr] = p.head, m = p.mouth || 0, ear = p.ear || 0, s = (c.kind === 'afrika' ? 1.04 : 1) * (young ? 1.12 : 1), sn = (p.sniff || 0) * .45, [ew, eh] = EARS[c.kind], long = eh > 5, nose = c.nose || BONE.nose;
  ctx.save(); ctx.translate(hx, hy); if ((p.turn || 0) > .5) ctx.scale(-1, 1); ctx.rotate(hr); ctx.scale(s, s);
  const earAt = (x, y, far) => { ctx.save(); ctx.translate(x, y); ctx.rotate((long ? -.12 : -.2) + (far ? .34 : 0) + ear * (ear < 0 ? .6 : .2));
    part(ctx, g => { g.moveTo(-ew * .7, 1.4); g.bezierCurveTo(-ew * 1.2, -eh * .7, -ew * .5, -eh, 0, -eh); g.bezierCurveTo(ew * .7, -eh, ew * 1.2, -eh * .5, ew * .7, 1.4); g.closePath(); }, far ? dark(c.ear, .24) : c.ear, { edge: .7, paint: g => { if (!far) { g.fillStyle = mix(c.ear, '#f0a898', .4); g.beginPath(); circle(g, .5, -eh * .42, ew * .5, eh * .42); g.fill(); } } }); ctx.restore(); };
  earAt(3.4, -4.6, true);
  const skull = [[-5, .6, 7.8, 7.6], [0, .4, 7.4, 7.2], [4.6, 1.7, 5.3, 5], [8.6, 3, 3.4, 3.2], [11.6, 3.5 - sn * .3, 2.2, 2.1], [13.2, 3.3 - sn * .5, 1.6, 1.6]], at = along(skull), dm = c.kind === 'kolyeli', af = c.kind === 'afrika';
  part(ctx, g => tube(g, skull), c.face, { edge: .7, shade: [0, -7, 2, 9], hi: .22, lo: .24, paint: g => {
    const q = g.createRadialGradient(6, 1.4, .5, 6, 1.4, 7.5); q.addColorStop(0, rgba(c.mask, .95)); q.addColorStop(.55, rgba(c.mask, .6)); q.addColorStop(1, rgba(c.mask, 0)); g.fillStyle = q; g.fillRect(-10, -10, 30, 24);     // göz ve burun boyunca koyu maske
    if (af || dm) { g.fillStyle = af ? c.face : c.skirt; g.globalAlpha = .9; g.beginPath(); circle(g, 1.4, -4.8, 4.4, 2.1, .3); g.fill(); g.globalAlpha = 1; }
    fuzz(g, at, 120, [dark(c.face, .2), light(c.face, .3), c.mask, c.skirt], { l: 2.8, a: .55, seed: 62, w: .5, t1: .8 });
  } });
  for (let i = 0; i < 9; i++) line(ctx, [[-4 + i * .9, 6.4 - i * .1], [-6.6 + i * .9, 8.4 + (i % 2) * .8]], i % 3 ? c.skirt : dark(c.skirt, .16), .8);
  eyeAt(ctx, 4.7, -.5, young ? 1.75 : 1.55, p.eye, { iris: c.eye || BONE.eye, lid: dark(c.mask, .45), ring: c.eye ? null : dark(c.mask, .3) });
  if (m > .05) part(ctx, g => { g.moveTo(7.2, 5.8); g.quadraticCurveTo(8.2, 6.4 + m * 6, 10.8, 5.6 + m * 4); g.quadraticCurveTo(12.4, 5.8 + m, 12.4, 5); g.closePath(); }, BONE.mouth, { edge: .5, paint: g => { g.fillStyle = BONE.tongue; g.beginPath(); circle(g, 9.8, 5.8 + m * 3.6, 1.9, 1.1); g.fill(); } });
  else line(ctx, [[12.4, 5], [10.6, 5.6], [8.2, 5.4]], rgba(dark(c.mask, .5), .8), .5);
  if (p.tongue) { ctx.fillStyle = BONE.tongue; ctx.beginPath(); circle(ctx, 12.2, 5.8 + p.tongue, .9, 1.5); ctx.fill(); }
  part(ctx, g => circle(g, 14.2, 2.6 - sn * .6, 1.75, 1.55), nose, { edge: 0 }); ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.beginPath(); circle(ctx, 14.1, 2 - sn * .6, .55, .35); ctx.fill();
  whisk(ctx, 11, 4, rgba(c.eye ? '#d8c8bc' : light(c.mask, .5), .7), 3, 5);
  if (p.foam) for (let i = 0; i < 7; i++) { ctx.fillStyle = BONE.foam; ctx.beginPath(); circle(ctx, 11.6 + hash(i, 3) * 3.4, 4.4 + hash(i, 4) * 3, .8 + hash(i, 5) * .5); ctx.fill(); }
  earAt(-1.8, -4.4, false);
  ctx.restore();
}
// Dikenler: gövde adresinde (açıkken) ya da küre üstünde (topken) duran 330 sivri çubuk; arkadan öne dizilir, öndeki arkadakinin dibini örter
function drawQuills(ctx, c, p, at, R, young) {
  const N = 370, ball = p.ball || 0, raise = p.raise || 0, bx = 48, by = GY - 17.4 * R - 1, br = (16.6 + (p.breath || 0) * .5) * R, len = (young ? 6.6 : 8.4) * (1 + raise * .1), list = [];
  for (let i = 0; i < N; i++) {
    const rim = i % 4 === 0, t = clamp((i + hash(i, 11)) / N), s = rim ? -1 : lerp(-.96, .42 - 1.02 * smooth((t - .66) / .34) - .25 * smooth((.12 - t) / .12), Math.pow(hash(i, 12), .85)), q = at(.02 + t * .91, s);
    const jit = (hash(i, 13) - .5) * .5, dir = vrot(vnorm(vadd(vmul(q.d, -lerp(.95, .35, raise)), vadd(vmul(q.up, Math.max(0, -s) * lerp(.62, 1.15, raise)), [0, .16]))), jit), fore = lerp(.72, 1, Math.abs(s));
    let a = q.p, d = dir, l = len * fore * (.82 + hash(i, 14) * .36);
    if (ball) {      // küre: Fibonacci yayılımı, dikenler merkezden dışa ve birbirine çapraz
      const z = (i + .5) / N, rr = Math.sqrt(z), an = i * 2.39996, u = [cos(an) * rr, sin(an) * rr], b = [bx + u[0] * br, by + u[1] * br], o = vrot(vsub(u, [.42, .6]), (hash(i, 15) - .5) * 1.1);
      const k = smooth(ball * 1.8); a = vmix(a, b, k); d = vnorm(vmix(d, vnorm(o), k)); l = lerp(l, len * lerp(.55, .9, rr), k); list.push({ a, d, l, i, z: ball > .3 ? rr : t }); continue;
    }
    list.push({ a, d, l, i, z: rim ? -1 + t : t });
  }
  if (ball > .3) list.sort((x, y) => y.z - x.z); else list.sort((x, y) => x.z - y.z);      // topta kenar önce, orta üstte
  for (const { a, d, l, i } of list) {
    const pale = c.pinto && (Math.hypot(a[0] - 34, a[1] - 62) < 9 || Math.hypot(a[0] - 58, a[1] - 60) < 6), lum = clamp((a[1] - 58) / 26), col = c.quill.map(q => dark(pale ? '#f8f4ec' : q, .05 + lum * .26 + hash(i, 16) * .1)), n = [-d[1], d[0]], e = vadd(a, vmul(d, l)), w = .78;
    const stop = [0, .3, .62, .86, 1];
    ctx.lineCap = 'butt';
    line(ctx, [vadd(vadd(a, vmul(n, .55)), vmul(d, l * .1)), vadd(e, vmul(n, .45))], rgba(dark(c.quill[2], .5), .42), .8);      // alttaki dikene düşen gölge
    for (let k = 0; k < 4; k++) line(ctx, [vadd(a, vmul(d, l * stop[k])), vadd(a, vmul(d, l * stop[k + 1]))], col[k], (1.5 - k * .27) * w * 1.1);
  }
}
function drawHedgehog(ctx, c, p, young) {
  const d = vnorm(vsub(p.sho, p.hip)), up = [d[1], -d[0]], L = vlen(vsub(p.sho, p.hip)), br = p.breath || 0, ball = p.ball || 0, R = young ? .9 : 1, tight = smooth(ball * 1.8), tuck = smooth(ball / .16);      // kapanırken sağrı dikenlerin altına çekilir
  if (p.spin) { ctx.translate(48, GY - 17); ctx.rotate(p.spin * TAU); ctx.translate(-48, -(GY - 17)); }
  if (p.bowl != null) bowlAt(ctx, 85, p.bowl);
  if (p.worm != null) { const m = vadd(p.head, vrot([12, 6], p.head[2])), g = lerp(1, .2, 1 - p.worm), y = Math.min(GY - .6, m[1] + 9 * g); if (p.worm > .02) { line(ctx, [m, [m[0] + 1.6, lerp(m[1], y, .5)], [m[0] - .4 + wob(p.worm, 5), y], [m[0] + 5 * p.worm, y]], dark(BONE.worm, .2), 1.7); line(ctx, [m, [m[0] + 1.6, lerp(m[1], y, .5)], [m[0] - .4 + wob(p.worm, 5), y], [m[0] + 5 * p.worm, y]], BONE.worm, 1); } }
  const hipAt = vadd(p.hip, vadd(vmul(d, 2 + 5 * tuck), vmul(up, -5))), shoAt = vadd(p.sho, vmul(up, -4.5)), HL = { l1: 7.4, l2: 7.6, bend: 1, w: [5.6 * R, 3.2, 1.8], foot: 5 }, FL = { l1: 6.8, l2: 6.8, bend: -1, w: [4.4 * R, 2.7, 1.8], foot: 3.2 };
  const paint = g => { const q = g.createLinearGradient(0, GY - 10, 0, GY - 5); q.addColorStop(0, rgba(c.foot, 0)); q.addColorStop(1, c.foot); if (!p.air) { g.fillStyle = q; g.fillRect(-20, -20, 140, 140); } };
  const limb = (r, f, o, far) => drawLimb(ctx, r, f, o, c.kind === 'afrika' || c.kind === 'uzunkulak' ? c.skirt : c.belly, { far, claw: dark(c.foot, .3), paint, fade: [.9, 1.5] }), legs = ball < .4;
  if (legs) { limb(vadd(hipAt, [4, 0]), p.hf, HL, true); limb(vadd(shoAt, [4, 0]), p.ff, FL, true); }
  const spine = [[-.3, 7.6, 7], [-.06, 13.4, 11.6], [.36, 14.6, 13], [.8, 13, 12], [1.02, 11.4, 10.6]].map(([t, a, b]) => [t + tuck * .4 * (1.02 - t) / 1.32, a - 1.5 * tuck, b - tuck]).map(([t, a, b]) => [...vadd(vadd(p.hip, vmul(d, L * t)), vmul(up, (p.arch || 0) * sin(clamp((t + .3) / 1.4) * PI) * (1 - tight))), (a + br * .5) * R, (b + br * .5) * R]);
  { const hu = vrot([-2.2, .4], p.head[2]); spine.push([...vadd(vmix(p.sho, p.head, .5), [0, -.6]), 9.6, 8], [p.head[0] + hu[0], p.head[1] + hu[1], 7.9, 6.6]); }
  if (!p.air) for (const q of spine) if (q[1] + q[3] > GY - 2) q[3] = Math.max(2, GY - 2 - q[1]);
  const at = along(spine);
  if (ball < .3) {
    fringe(ctx, at, 30, 2.2, c.skirt, { side: 1, t0: .05, t1: .9, seed: 6, w: 1.2 });
    part(ctx, g => tube(g, spine), c.belly, { edge: .8, shade: [...at(.45, -1).p, ...at(.45, 1).p], hi: .1, lo: .24, paint: g => fuzz(g, at, 240, [c.skirt, dark(c.skirt, .16), light(c.belly, .3), dark(c.belly, .16)], { s0: .05, l: 4, a: .75, seed: 90, w: .65 }) });
  }
  if (legs && !p.itch) limb(hipAt, p.hn, HL, false);
  const front = () => { if (legs) limb(shoAt, p.fn, FL, false); }, raised = p.fn[1] < GY - 6 && !p.air;
  if (!raised) front();
  // dikenlerin altındaki koyu deri: aralardan görünür
  const skin = mix(c.quill[0], c.quill[2], .7), bx = 48, by = GY - 17.4 * R - 1;
  if (ball < .97 && !p.turn) hedgeHead(ctx, c, p, young);
  if (ball >= .3) part(ctx, g => circle(g, lerp(p.hip[0] + 7, bx, tight), lerp(p.hip[1], by, tight), 16.6 * R * lerp(.82, 1, tight), 16.4 * R * lerp(.8, 1, tight)), skin, { edge: 1.2, edgeA: .5, shade: [40, 56, 56, GY], hi: .1, lo: .4 });
  else ctx.save(), part(ctx, g => { const top = [], low = []; for (let i = 0; i <= 10; i++) { const t = .02 + i * .091; top.push(at(t, -1).p); low.unshift(at(t, .36 - 1 * smooth((t - .66) / .33) - .25 * smooth((.12 - t) / .12)).p); } spline(g, top.concat(low)); g.closePath(); }, skin, { edge: 1, edgeA: .4, shade: [...at(.4, -1).p, ...at(.4, .4).p], hi: .1, lo: .3 }), ctx.restore();
  drawQuills(ctx, c, p, at, R, young);
  if (p.turn) { if (p.foam) for (let i = 0; i < 9; i++) { ctx.fillStyle = BONE.foam; ctx.globalAlpha = .9; ctx.beginPath(); circle(ctx, 34 + hash(i, 8) * 8, 57 + hash(i, 9) * 7, .7 + hash(i, 7) * .7); ctx.fill(); ctx.globalAlpha = 1; } hedgeHead(ctx, c, p, young); }
  if (raised) front();
  if (p.itch) limb(hipAt, p.hn, HL, false);
}
buildPet({ id: 'hedgehog', name: { tr: 'Kirpi', en: 'Hedgehog' }, feet: [48, GY], move: undefined, scale: .8, kitten: .62, COATS, ANIMS, groups, frame: mammalFrame(ANIMS, poseOf, COATS, Object.values(BONE), drawHedgehog, K.zoom) });
