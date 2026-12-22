// Geyik maskotu: yandan görünüşlü geyik; 5 tür (Kızıl geyik, Ren geyiği, Sığın, Alageyik, Karaca) ve benekli yavru sürümleri.
// studio/dog.js ile aynı 96×96 mantıksal hücre, 32 animasyon ve 128 px piksel-sanatı boru hattı; iskelet toynaklıdır:
// ön bacak omuz-dirsek-bilek (karpus)-incik-bukağı-toynak, arka bacak kalça-diz-topuk (hock)-incik-bukağı-toynak.
// Koordinatlar 96×96 mantıksal hücrededir, geyik sağa bakar, zemin y=88.

const SHARED = { pupil: '#0a0604', white: '#ffffff', heart: '#e8475a', eye: '#3a2416', eyeLight: '#8a5c3a', eyeEdge: '#140c06' };
const COATS = {
  // Kızıl geyik (Cervus elaphus): kızıl-kahve yaz postu, krem sağrı lekesi, dallı (taçlı) boynuz
  kizil: Object.assign({ fur: '#a5633a', far: '#83492a', stripe: '#6a3a1e', cream: '#e8d2a8', line: '#3a2414', ink: '#1c120a', shadow: '70,38,18',
    nose: '#1e1612', ear: '#c99a7a', antler: '#cdb68a', hoof: '#2a1e16' }, SHARED),
  // Ren geyiği (Rangifer tarandus): gri-kahve gövde, açık boyun ve yele, koyu bacak, öne kürek dallı uzun boynuz
  ren: Object.assign({ fur: '#857462', far: '#675a4c', stripe: '#463b31', cream: '#ece5d8', line: '#2c241d', ink: '#15110d', shadow: '40,34,28',
    nose: '#2a2420', ear: '#a8988a', antler: '#d8c9a8', hoof: '#221c18', hi: [236, 238, 244] }, SHARED),
  // Sığın / büyük geyik (Alces alces): koyu kahve-siyah, omuz kamburu, sarkık burun, gerdan sakalı, açık gri bacaklar, kürek boynuz
  sigin: Object.assign({ kit: { fur: '#84583b', far: '#6a4530', stripe: '#4e301e' }, fur: '#4b3426', far: '#3a281c', stripe: '#281a10', cream: '#a8937c', line: '#1c120a', ink: '#0d0805', shadow: '30,20,12',
    nose: '#20160f', ear: '#6e5644', antler: '#c8b28c', hoof: '#1c1612' }, SHARED),
  // Alageyik (Dama dama): pas rengi sırt, beyaz benek sıraları, siyah çerçeveli beyaz sağrı, uzun siyah-beyaz kuyruk, yassı (kürek) boynuz
  alageyik: Object.assign({ fur: '#b06e38', far: '#8c5428', stripe: '#6e3e1a', cream: '#f4e8d0', line: '#3e2410', ink: '#1e1208', shadow: '78,42,14',
    nose: '#221812', ear: '#d6a888', antler: '#d4c09c', hoof: '#2a1e14' }, SHARED),
  // Karaca (Capreolus capreolus): küçük geyik; parlak kızıl yaz postu, kuyruksuz beyaz sağrı, siyah burun-beyaz çene, kısa üç uçlu boynuz
  karaca: Object.assign({ fur: '#a85832', far: '#8a4424', stripe: '#6c3416', cream: '#f4ece0', line: '#40200c', ink: '#200f06', shadow: '84,36,10',
    nose: '#120c0a', ear: '#d89c80', antler: '#c4ae86', hoof: '#261a12' }, SHARED),
};

const BREED_BASE = { body: 1, leg: 1, neck: 1, head: 1, snout: 0, ear: 1, antler: 'red', antlerS: .8, tail: 5, tailFlag: false, rump: .8,
  spots: false, fawnSpots: true, mane: 0, hump: 0, bell: false, legDark: false, legLight: false, muzzle: .5, hoof: 1 };
const BREED = {
  kizil:    { antler: 'red', antlerS: .92, tail: 5, rump: .9 },
  ren:      { antler: 'ren', antlerS: .8, body: 1.04, neck: 1.18, mane: 1, ear: .75, legDark: true, muzzle: .9, hoof: 1.35, tail: 4.5, rump: 1, fawnSpots: false },
  sigin:    { antler: 'moose', antlerS: .95, body: 1.12, neck: 1.2, head: 1.08, snout: 3.2, ear: 1.15, hump: 1, bell: true, legLight: true, muzzle: 0, tail: 2.5, rump: 0, hoof: 1.2, fawnSpots: false },
  alageyik: { antler: 'fallow', antlerS: .9, spots: true, tail: 8, tailFlag: true, rump: 1.2 },
  karaca:   { antler: 'roe', antlerS: .78, body: .9, neck: .92, head: .94, ear: 1.15, tail: 0, rump: 1.4, muzzle: 1 },
};
let BR = BREED_BASE;

// Renk varyantları (<tür>_<renk>): ayar sayfasında türün kartına basınca baloncukta açılır. kit: {} yavru da aynı renkte (beyaz, siyah)
const VARIANTS = {};
function addCoat(id, base, colors, over) {
  COATS[id] = Object.assign({}, COATS[base], colors);
  BREED[id] = Object.assign({}, BREED[base], over);
  (VARIANTS[base] = VARIANTS[base] || [base]).push(id);
}
const WHITE_DEER = { fur: '#ece6dc', far: '#d6cec2', stripe: '#c2b8aa', cream: '#faf7f2', line: '#6e6458', ink: '#3a342c', shadow: '90,84,76', nose: '#7a625a', ear: '#e8c8be', hoof: '#5a4c40', hi: [255, 250, 240], kit: {} };
// Kızıl geyik: gri-kahve kış postu; beyaz (lösistik, nadir)
addCoat('kizil_kis', 'kizil', { fur: '#7d6553', far: '#64503f', stripe: '#4c3b2d', cream: '#d8c8ac', line: '#2c2016', ink: '#16100a', shadow: '50,38,28', ear: '#a68e7a' });
addCoat('kizil_beyaz', 'kizil', WHITE_DEER);
// Ren geyiği: koyu orman ren geyiği; beyaz (evcil sürülerde sık)
addCoat('ren_orman', 'ren', { fur: '#5e4c3c', far: '#48392c', stripe: '#2e241b', cream: '#e2d8c8', line: '#1e1712', ink: '#0e0b08', shadow: '30,24,18', ear: '#7a6a5a' });
addCoat('ren_beyaz', 'ren', Object.assign({}, WHITE_DEER, { fur: '#e6e2da', far: '#cdc8be', stripe: '#a8a296', antler: '#e0d4b8' }), { legDark: false });
// Sığın: kırçıl kış postu; beyaz ("ruh sığını", İsveç ve Kanada'da görülür)
addCoat('sigin_kis', 'sigin', { fur: '#64544a', far: '#4e4139', stripe: '#382e27', cream: '#bcae9c', ear: '#84705e' });
addCoat('sigin_beyaz', 'sigin', Object.assign({}, WHITE_DEER, { fur: '#e2ddd2', far: '#c9c3b6', stripe: '#b0a898' }), { legLight: false });
// Alageyik: dört bilinen renk; menil (açık, belirgin benekli), siyah (benek görünmez), beyaz
addCoat('alageyik_menil', 'alageyik', { fur: '#c8945c', far: '#a8784a', stripe: '#8c6038', cream: '#fbf3e2', line: '#5a3a1e', ink: '#2d1c0d', shadow: '90,56,24' });
addCoat('alageyik_siyah', 'alageyik', { fur: '#3a2c24', far: '#2c211a', stripe: '#1e1612', cream: '#6a5a4c', line: '#140e0a', ink: '#0a0705', shadow: '24,18,14', ear: '#5a4a3e', kit: {} }, { spots: false });
addCoat('alageyik_beyaz', 'alageyik', WHITE_DEER, { spots: false });
// Karaca: gri-kahve kış postu; siyah (Kuzey Almanya'da bilinen melanistik karacalar)
addCoat('karaca_kis', 'karaca', { fur: '#7a6656', far: '#5f4f42', stripe: '#463a30', cream: '#f2ece2', line: '#2c2219', ink: '#150f0b', shadow: '48,38,30', ear: '#a08a78' });
addCoat('karaca_siyah', 'karaca', { fur: '#2e2622', far: '#221c19', stripe: '#171311', cream: '#5c5048', line: '#0e0b09', ink: '#050404', shadow: '22,18,16', ear: '#4e423a', kit: {} });

let KITTEN = false;
const KITTEN_SCALE = .68;
const KIT = { head: 1.22, ear: 1.2, sx: .82, sy: .93, leg: 1.08, lift: 0 };
const mixHex = (a, b, k) => '#' + [1, 3, 5].map(i => Math.round(lerp(parseInt(a.slice(i, i + 2), 16), parseInt(b.slice(i, i + 2), 16), k)).toString(16).padStart(2, '0')).join('');
// Yavru (buzağı) biraz daha açık ve sıcak tonda
function kitColors(c) { if (c.kit) return Object.assign({}, c, c.kit);   // sığın yavrusu gibi yetişkinden farklı renkli yavrular
  return Object.assign({}, c, { fur: mixHex(c.fur, '#d8a070', .14), far: mixHex(c.far, '#c08858', .1) }); }

function kittenPose(f, cx, cy, held) {
  const map = v => {
    if (Array.isArray(v)) return v.map(map);
    if (!v || typeof v !== 'object') return v;
    const o = {};
    for (const k in v) o[k] = map(v[k]);
    if (typeof v.x === 'number' && typeof v.y === 'number') { o.x = cx + (v.x - cx) * KIT.sx; o.y = cy + (v.y - cy) * KIT.sy; }
    return o;
  };
  const g = map(f);
  if (g.flipY) g.flipY.cy = cy + (g.flipY.cy - cy) * KIT.sy;
  if (f.bowl) g.bowl = Object.assign({}, f.bowl, { x: Math.min(84, f.bowl.x - 1), y: GROUND });
  if (held && g.head) g.head.y += 3;
  return g;
}

const DOG_COLORS = COATS.kizil;
const fade = hex => `rgba(${parseInt(hex.slice(1, 3), 16)},${parseInt(hex.slice(3, 5), 16)},${parseInt(hex.slice(5, 7), 16)},0)`;
let SHADOW = DOG_COLORS.shadow;
const GROUND = 88;
const ZOOM = .86;                                       // çizim ayak noktası (48, 88) çevresinde küçültülür
const zp = ([x, y]) => [Math.round((48 + (x - 48) * ZOOM) * 10) / 10, Math.round((GROUND + (y - GROUND) * ZOOM) * 10) / 10];

const lerp = (a, b, t) => a + (b - a) * t;
const P = (x, y) => ({ x, y });
const add = (a, b) => P(a.x + b.x, a.y + b.y), sub = (a, b) => P(a.x - b.x, a.y - b.y), mul = (a, k) => P(a.x * k, a.y * k);
const len = a => Math.hypot(a.x, a.y), norm = a => mul(a, 1 / (len(a) || 1));
const rot = (a, r) => P(a.x * Math.cos(r) - a.y * Math.sin(r), a.x * Math.sin(r) + a.y * Math.cos(r));
const ease = t => t < .5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;

function spline(ctx, pts, closed) {
  const n = pts.length, get = i => closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))];
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const p0 = get(i - 1), p1 = get(i), p2 = get(i + 1), p3 = get(i + 2);
    ctx.bezierCurveTo(p1.x + (p2.x - p0.x) / 6, p1.y + (p2.y - p0.y) / 6, p2.x - (p3.x - p1.x) / 6, p2.y - (p3.y - p1.y) / 6, p2.x, p2.y);
  }
  if (closed) ctx.closePath();
}

function capsule(ctx, a, ra, b, rb) {
  const d = len(sub(b, a)), th = Math.atan2(b.y - a.y, b.x - a.x);
  if (d < Math.abs(ra - rb) + .01) { const c = ra > rb ? a : b, r = Math.max(ra, rb); ctx.moveTo(c.x + r, c.y); ctx.arc(c.x, c.y, r, 0, 2 * Math.PI); return; }
  const al = Math.acos((ra - rb) / d);
  ctx.moveTo(a.x + Math.cos(th + al) * ra, a.y + Math.sin(th + al) * ra);
  ctx.arc(a.x, a.y, ra, th + al, th - al + 2 * Math.PI);
  ctx.arc(b.x, b.y, rb, th - al, th + al);
  ctx.closePath();
}

function solid(ctx, build, fill, c, outline = .9, except = null) {
  ctx.save();
  if (except) { ctx.beginPath(); ctx.rect(-200, -200, 500, 500); except(ctx); ctx.clip('evenodd'); }
  if (outline > 0) { ctx.save(); ctx.filter = 'blur(1.2px)'; ctx.beginPath(); build(1.1); ctx.fillStyle = `rgba(${SHADOW},.45)`; ctx.fill(); ctx.restore(); }
  ctx.restore();
  ctx.beginPath(); build(0); ctx.fillStyle = fill; ctx.fill();
}

function ik(a, b, L1, L2, side) {
  const d = sub(b, a), dist = Math.min(Math.max(len(d), Math.abs(L1 - L2) + .2), L1 + L2 - .05);
  const cos = (L1 * L1 + dist * dist - L2 * L2) / (2 * L1 * dist), ang = Math.atan2(d.y, d.x) + side * Math.acos(Math.max(-1, Math.min(1, cos)));
  return P(a.x + Math.cos(ang) * L1, a.y + Math.sin(ang) * L1);
}

// ---- Toynaklı bacaklar ----
// Ön: omuz → dirsek (geride) → karpus (önde "diz") → incik → bukağı → toynak. f: bükülme (0 düz, 1 tam katlı), up: toynağın açısı
const LEG = { hum: 9.6, fore: 12.0, can: 10.6, past: 2.7, thigh: 10.2, gas: 11.4, hcan: 13.4 };
function legScale() { return KITTEN ? KIT.leg : 1; }
function frontLeg(sh, p) {
  const s = legScale(), a = (p.f || 0) * 1.5;
  const hoof = P(p.x, p.y), fet = add(hoof, rot(P(-.9, -LEG.past * s), (p.up || 0) * .8 + a * .55));
  const carp = add(fet, rot(P(0, -LEG.can * s), a));
  const el = ik(sh, carp, LEG.hum * s, LEG.fore * s, 1);
  if (p.y > GROUND - 4) {
    if (el.y > GROUND - 2.8) el.y = GROUND - 2.8;
    if (carp.y > GROUND - 1.8) carp.y = GROUND - 1.8;
    if (fet.y > GROUND - 1.4) fet.y = GROUND - 1.4;
  }
  return { pts: [sh, el, carp, fet], hoof, up: (p.up || 0) + a * .9, hind: false };
}
// Arka: kalça → diz (önde) → topuk (hock, geride ve yüksekte) → incik → bukağı → toynak
function hindLeg(hp, p) {
  const s = legScale(), b = (p.f || 0) * 1.5;
  const hoof = P(p.x, p.y), fet = add(hoof, rot(P(-.7, -LEG.past * s), (p.up || 0) * .8 - b * .3));
  const hock = add(fet, rot(P(-2.2, -LEG.hcan * s), -b));
  const kn = ik(hp, hock, LEG.thigh * s, LEG.gas * s, -1);
  if (p.y > GROUND - 4) {
    if (kn.y > GROUND - 3.8) kn.y = GROUND - 3.8;
    if (hock.y > GROUND - 1.8) hock.y = GROUND - 1.8;
    if (fet.y > GROUND - 1.4) fet.y = GROUND - 1.4;
  }
  return { pts: [hp, kn, hock, fet], hoof, up: (p.up || 0) - b * .5, hind: true };
}

let _layer = null;
function rootFaded(ctx, root, r0, r1, inside, draw) {
  const W = ctx.canvas.width, H = ctx.canvas.height;
  if (!_layer || _layer.canvas.width !== W || _layer.canvas.height !== H) { const cv = document.createElement('canvas'); cv.width = W; cv.height = H; _layer = cv.getContext('2d'); }
  const L = _layer;
  L.setTransform(1, 0, 0, 1, 0, 0); L.clearRect(0, 0, W, H); L.setTransform(ctx.getTransform());
  draw(L);
  L.save(); L.globalCompositeOperation = 'destination-out'; L.beginPath(); inside(L); L.clip();
  const g = L.createRadialGradient(root.x, root.y, r0, root.x, root.y, r1); g.addColorStop(0, '#000'); g.addColorStop(1, 'rgba(0,0,0,0)');
  L.fillStyle = g; L.fillRect(root.x - r1, root.y - r1, 2 * r1, 2 * r1); L.restore();
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(L.canvas, 0, 0); ctx.restore();
}
function drawLeg(ctx, L, near, c, except = null) {
  if (near && except) return rootFaded(ctx, L.pts[0], L.hind ? 7 : 5.5, L.hind ? 13 : 11, except, cx => drawLegRaw(cx, L, near, c, except));
  drawLegRaw(ctx, L, near, c, except);
}
function drawLegRaw(ctx, L, near, c, except) {
  const s = BR.leg * (KITTEN ? .88 : 1), Q = L.pts, at = (a, b, k) => add(a, mul(sub(b, a), k));
  const top = add(L.hoof, rot(P(-.3, -2.1 * BR.hoof), L.up * .8));
  // omuz/uyluk kaslı ve geniş, dirsek/diz sonrası incelir; karpus ve topuk düğüm gibi belirgin, incik ince, bukağı hafif şişkin
  const prof = L.hind
    ? [[Q[0], 8.8], [at(Q[0], Q[1], .5), 6.8], [Q[1], 4.4], [at(Q[1], Q[2], .35), 3.2], [at(Q[1], Q[2], .78), 1.75], [Q[2], 1.85], [at(Q[2], Q[3], .5), 1.3], [Q[3], 1.55], [top, 1.25 * BR.hoof]]
    : [[Q[0], 5.4], [at(Q[0], Q[1], .5), 4.2], [Q[1], 3.1], [at(Q[1], Q[2], .45), 2.25], [Q[2], 1.85], [at(Q[2], Q[3], .5), 1.3], [Q[3], 1.55], [top, 1.25 * BR.hoof]];
  const pr = prof.map(([q, w], i) => [q, i < 2 ? w * lerp(1, s, .6) : w * s]);
  const build = o => {
    const n = pr.length, left = [], right = [];
    pr.forEach(([q, w], i) => {
      const d = norm(sub(pr[Math.min(n - 1, i + 1)][0], pr[Math.max(0, i - 1)][0])), nn = P(-d.y, d.x);
      left.push(add(q, mul(nn, w + o))); right.push(add(q, mul(nn, -(w + o))));
    });
    spline(ctx, [...left, ...right.reverse()], true);
  };
  solid(ctx, build, near ? c.fur : c.far, c, .9, except);
  ctx.save(); ctx.beginPath(); build(0); ctx.clip();
  const knee = L.hind ? Q[1] : Q[1], g = ctx.createLinearGradient(knee.x, knee.y, L.hoof.x, L.hoof.y);
  if (BR.legLight) { g.addColorStop(0, fade(c.cream)); g.addColorStop(.4, near ? c.cream : mixHex(c.cream, c.far, .3)); g.addColorStop(1, near ? c.cream : mixHex(c.cream, c.far, .3)); ctx.fillStyle = g; ctx.fillRect(-60, -60, 220, 220); }
  else if (BR.legDark) { g.addColorStop(0, fade(c.stripe)); g.addColorStop(.45, c.stripe); g.addColorStop(1, c.stripe); ctx.fillStyle = g; ctx.fillRect(-60, -60, 220, 220);
    ctx.beginPath(); ctx.arc(Q[3].x, Q[3].y, 1.9, 0, 2 * Math.PI); ctx.fillStyle = near ? c.cream : mixHex(c.cream, c.far, .35); ctx.fill(); }   // ren: toynak üstü beyaz çorap
  else { const k = L.hind ? Q[2] : Q[2]; ctx.beginPath(); ctx.moveTo(-60, -60); ctx.fillStyle = 'rgba(0,0,0,0)';
    const g2 = ctx.createLinearGradient(k.x, k.y, L.hoof.x, L.hoof.y); g2.addColorStop(0, fade(c.stripe)); g2.addColorStop(1, mixHex(c.stripe, c.far, .3)); ctx.fillStyle = g2; ctx.globalAlpha = .55; ctx.fillRect(-60, -60, 220, 220); ctx.globalAlpha = 1; }
  ctx.restore();
  // toynak: koyu, öne eğik çift tırnak
  ctx.save(); ctx.translate(L.hoof.x, L.hoof.y); ctx.rotate(L.up * .8); const h = BR.hoof * (KITTEN ? .85 : 1);
  ctx.beginPath(); ctx.moveTo(-1.7 * h, -2.3 * h); ctx.lineTo(1.0 * h, -2.5 * h); ctx.lineTo(2.5 * h, 0); ctx.lineTo(-1.7 * h, .1); ctx.closePath();
  ctx.fillStyle = near ? c.hoof : mixHex(c.hoof, '#000000', .2); ctx.fill();
  ctx.restore();
}

// ---- Gövde ----
function bodyShape(f) {
  const d = norm(sub(f.sho, f.hip)), up = P(d.y, -d.x), L = len(sub(f.sho, f.hip)), arch = f.arch || 0;
  const at = (t, extra = 0) => add(add(f.hip, mul(d, L * t)), mul(up, extra + Math.sin(Math.max(0, Math.min(1, (t + .1) / 1.2)) * Math.PI) * arch));
  const upright = Math.max(0, -d.y), hu = BR.hump;
  // Geyik gövdesi: yuvarlak yüksek sağrı, ince bel, derin göğüs; sığında omuz kamburu
  const spine = [
    [-.12, 8.8, 7.6],
    [.3, 8.0, 8.2 - upright * 1.2],
    [.72, 8.6 + hu * 1.2, 9.4 - upright * 2],
    [1.04, 8.8 + hu * 3.4, 9.0 - upright * 1.6],
    [1.28, 6.8 + hu * 2.2, 6.6 - upright * .8],
  ];
  const k = BR.body;
  spine.forEach(r => { r[1] *= k; r[2] *= k; });
  const floor = p => p.y > GROUND - .4 ? P(p.x, GROUND - .4) : p;
  const top = spine.map(([t, rt]) => at(t, rt)), bot = spine.map(([t, , rb]) => floor(at(t, -rb)));
  const rump = add(at(-.34), mul(d, -1.2)), front = add(at(1.3), mul(d, 3.4));
  return { pts: [rump, ...top, front, ...bot.reverse()], d, up, at, top, back: spine[0][1], upright, len: L };
}
function tuft(ctx, p, dir, w, h, o = 0) {
  const d = norm(dir), n = P(-d.y, d.x), a = add(p, mul(n, w / 2 + o)), b = add(p, mul(n, -w / 2 - o)), tip = add(add(p, mul(d, h + o)), mul(n, -w * .18));
  const ca = add(add(p, mul(d, h * .45)), mul(n, w * .52 + o)), cb = add(add(p, mul(d, h * .35)), mul(n, -w * .5 - o));
  const area = (a.x * tip.y - tip.x * a.y) + (tip.x * b.y - b.x * tip.y) + (b.x * a.y - a.x * b.y);
  if (area > 0) { ctx.moveTo(a.x, a.y); ctx.quadraticCurveTo(ca.x, ca.y, tip.x, tip.y); ctx.quadraticCurveTo(cb.x, cb.y, b.x, b.y); ctx.closePath(); }
  else { ctx.moveTo(b.x, b.y); ctx.quadraticCurveTo(cb.x, cb.y, tip.x, tip.y); ctx.quadraticCurveTo(ca.x, ca.y, a.x, a.y); ctx.closePath(); }
}
const hash = (i, j = 0) => { const v = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return v - Math.floor(v); };

function drawBody(ctx, f, c, B) {
  const m = B.at(.5);
  const build = o => spline(ctx, o ? B.pts.map(p => add(p, mul(norm(sub(p, m)), o))) : B.pts, true);
  solid(ctx, build, c.fur, c);
  ctx.save(); ctx.beginPath(); build(0); ctx.clip();
  const ang = Math.atan2(B.d.y, B.d.x);
  // açık karın, koyu sırt çizgisi
  const belly = B.at(.55, -9.5 * BR.body);
  ctx.save(); ctx.translate(belly.x, belly.y); ctx.rotate(ang); ctx.scale(2.2, .55);
  let g = ctx.createRadialGradient(0, 0, 1, 0, 0, 12); g.addColorStop(0, c.cream); g.addColorStop(.35, c.cream); g.addColorStop(1, fade(c.cream));
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 12, 0, 2 * Math.PI); ctx.fill(); ctx.restore();
  const back = B.at(.55, 8 * BR.body);
  ctx.save(); ctx.translate(back.x, back.y); ctx.rotate(ang); ctx.scale(2.4, .5);
  g = ctx.createRadialGradient(0, 0, 1, 0, 0, 12); g.addColorStop(0, c.stripe); g.addColorStop(1, fade(c.stripe));
  ctx.globalAlpha = .55; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 12, 0, 2 * Math.PI); ctx.fill(); ctx.globalAlpha = 1; ctx.restore();
  // ren: boyuna doğru açılan gövde önü
  if (BR.mane) { const ch = B.at(1.2, 1); g = ctx.createRadialGradient(ch.x, ch.y, 1, ch.x, ch.y, 11); g.addColorStop(0, c.cream); g.addColorStop(.4, mixHex(c.cream, c.fur, .3)); g.addColorStop(1, fade(c.fur)); ctx.fillStyle = g; ctx.fillRect(ch.x - 12, ch.y - 12, 24, 24); }
  // sağrı lekesi (alageyikte siyah çerçeveli)
  if (BR.rump > 0) {
    const r = B.at(-.4, B.back * .1), rs = BR.rump;
    ctx.save(); ctx.translate(r.x, r.y); ctx.rotate(ang);
    if (BR.tailFlag) { ctx.beginPath(); ctx.ellipse(.6, 0, 3.6 * rs, 6.4 * rs, 0, 0, 2 * Math.PI); ctx.fillStyle = c.ink; ctx.fill(); }
    const gr = ctx.createRadialGradient(-1, 0, 1, -1, 0, 4.6 * rs); gr.addColorStop(0, c.cream); gr.addColorStop(.7, c.cream); gr.addColorStop(1, fade(c.cream));
    ctx.scale(1, 1.45); ctx.beginPath(); ctx.arc(-1, 0, 4.6 * rs, 0, 2 * Math.PI); ctx.fillStyle = gr; ctx.fill();
    ctx.restore();
  }
  // benekler: alageyik ve benekli yavrular; omurganın iki yanında sıra sıra, böğürde seyrek
  if (BR.spots) {
    ctx.fillStyle = c.cream;
    const rows = [[B.back * .62, .085, 1.0], [B.back * .2, .1, .95], [-B.back * .25, .13, .8]];
    rows.forEach(([ex, step, r], j) => { for (let i = 0, t = .02 + j * .03; t < 1.02 - j * .05; t += step, i++) {
      const p = B.at(t, ex + (hash(i, j) - .5) * 1.2); ctx.beginPath(); ctx.ellipse(p.x, p.y, r * (KITTEN ? .9 : .85), r * .7, ang, 0, 2 * Math.PI); ctx.fill(); } });
  }
  ctx.restore();
}

// ---- Boyun ve baş ----
const headScale = () => BR.head * 1.0;
function headPt(h, x, y) {
  const s = headScale(), v = rot(P((h.flip ? -x : x) * s, y * s), h.rot || 0);
  return add(P(h.x, h.y), v);
}
function drawNeck(ctx, f, B, c, except) {
  const h = f.head, nk = BR.neck * (KITTEN ? .85 : 1);
  const root = B.at(1.06, 2.2 + BR.hump), end = headPt(h, -4.2, 2.4), mid = add(mul(add(root, end), .5), mul(norm(P(B.d.x, B.d.y)), 1.2));
  const r0 = 6.8 * nk, r1 = 4.2 * nk, rm = lerp(r0, r1, .55);
  const build = o => { capsule(ctx, root, r0 + o, mid, rm + o); capsule(ctx, mid, rm + o, end, r1 + o); };
  solid(ctx, build, c.fur, c, .9, except);
  ctx.save(); ctx.beginPath(); build(0); ctx.clip();
  // boğaz altı açık
  const thr = add(mid, mul(norm(sub(end, root)), 0)), nn = norm(P(-(end.y - root.y), end.x - root.x));
  const low = add(thr, mul(nn, nn.y > 0 ? rm * .7 : -rm * .7));
  const g = ctx.createRadialGradient(low.x, low.y, .5, low.x, low.y, rm * 1.6); g.addColorStop(0, BR.mane ? c.cream : mixHex(c.cream, c.fur, .45)); g.addColorStop(1, fade(c.fur));
  ctx.fillStyle = g; ctx.fillRect(low.x - 12, low.y - 12, 24, 24);
  if (BR.mane) { const g2 = ctx.createLinearGradient(end.x, end.y, root.x, root.y); g2.addColorStop(0, mixHex(c.cream, c.fur, .15)); g2.addColorStop(1, fade(c.cream)); ctx.fillStyle = g2; ctx.globalAlpha = .8; ctx.fillRect(-60, -60, 220, 220); ctx.globalAlpha = 1; }
  ctx.restore();
  // ren: boyun altında sarkan beyaz yele
  if (BR.mane > .2) {
    const dn = nn.y > 0 ? nn : mul(nn, -1), n = 5, tf = [];
    for (let i = 0; i < n; i++) { const k = .2 + i / n * .75, p = add(lerp2(end, root, k), mul(dn, lerp(r1, r0, k) * .78)); tf.push([p, add(dn, mul(norm(sub(root, end)), .4)), 3, (2.4 + 1.6 * hash(i, 3)) * BR.mane]); }
    solid(ctx, o => { for (const [p, d, w, hh] of tf) tuft(ctx, p, d, w, Math.min(hh, GROUND - p.y), o); }, c.cream, c, .6);
  }
}
const lerp2 = (a, b, k) => P(lerp(a.x, b.x, k), lerp(a.y, b.y, k));

function headBuild(ctx, o, h) {
  const sn = BR.snout, mo = h.mouth || 0, dr = BR.bell ? 1.6 : 0;
  ctx.beginPath();
  ctx.moveTo(-6.2 - o, .5);
  ctx.bezierCurveTo(-6.6 - o, -4.2 - o, -3.6, -6.4 - o, .2, -6.0 - o);                     // tepe
  ctx.bezierCurveTo(3.6, -5.6 - o, 7.2 + o, -4.4 - o, 10.4 + sn * .6 + o, -2.8 - o + dr * .3);  // alın ve uzun burun sırtı
  ctx.bezierCurveTo(12.4 + sn + o, -2.1 - o + dr, 13.6 + sn + o, -1.0 + dr, 13.6 + sn + o, .5 + dr);   // burun ucu (sığında sarkık)
  ctx.bezierCurveTo(13.6 + sn + o, 2.0 + dr + o, 12.6 + sn + o, 2.8 + mo + dr + o, 11.2 + sn, 2.9 + mo + dr + o);  // üst dudak
  ctx.bezierCurveTo(9.8 + sn, 3.7 + mo * 2.2 + o, 7.6, 4.5 + mo * 2.6 + o, 5.2, 4.6 + mo * 1.2 + o);  // çene
  ctx.bezierCurveTo(2.4, 5.8 + o, -2.6, 6.2 + o, -5.0 - o, 4.2 + o);                       // yanak ve çene açısı
  ctx.bezierCurveTo(-6.0 - o, 3.2 + o, -6.4 - o, 2.0, -6.2 - o, .5);
  ctx.closePath();
}

function deerEar(ctx, x, y, r, fill, c, inner) {
  const e = BR.ear * (KITTEN ? KIT.ear : 1);
  ctx.save(); ctx.translate(x, y); ctx.rotate(r); ctx.scale(e, e);
  const round = BR.antler === 'ren';
  const build = o => {
    ctx.beginPath(); ctx.moveTo(-2.0 - o, .8 + o);
    ctx.bezierCurveTo(-3.2 - o, -3.0, -2.4 - o, -6.8 - o, -.2, -(round ? 7.0 : 8.6) - o);
    ctx.bezierCurveTo(1.8 + o, -6.6 - o, 2.8 + o, -3.0, 2.0 + o, .8 + o); ctx.closePath();
  };
  solid(ctx, build, fill, c, inner ? .6 : .4);
  if (inner) { ctx.beginPath(); ctx.moveTo(-1.0, .2); ctx.bezierCurveTo(-1.8, -2.8, -1.2, -5.6, -.2, -(round ? 5.6 : 7.0)); ctx.bezierCurveTo(1.0, -5.4, 1.5, -2.6, 1.0, .2); ctx.closePath(); ctx.fillStyle = c.ear; ctx.fill(); }
  ctx.restore();
}

// Boynuz biçimleri (baş çerçevesinde, kaide (0,0)'da; y yukarı eksi). Her dal: [x, y, yarıçap] noktaları; kürekler çokgen
const ANTLERS = {
  red: { b: [[[0, 0, 1.7], [-2.6, -5, 1.55], [-5.4, -10, 1.4], [-7.4, -15.5, 1.2], [-7.6, -20.5, 1.0], [-6.2, -24.5, .75]],
    [[-.6, -1.8, 1.25], [3.2, -3.4, .95], [6.8, -4.6, .55]], [[-1.8, -4.2, 1.05], [1.6, -6.8, .8], [4.2, -8.4, .5]],
    [[-5.2, -10.6, 1.0], [-2.6, -13.6, .75], [-1.2, -16.2, .5]], [[-7.6, -19, .9], [-10.6, -22, .6], [-12.2, -24.4, .4]], [[-7.2, -21, .8], [-4.4, -23.6, .55], [-3.0, -26, .4]]] },
  ren: { b: [[[0, 0, 1.6], [-3.6, -4.2, 1.5], [-8.4, -8.6, 1.4], [-12.4, -14, 1.25], [-14.2, -20, 1.1], [-13, -25.4, .95], [-9.6, -29, .75], [-6, -30.6, .6]],
    [[-7.6, -8, 1.1], [-4.4, -12.6, .9], [-.8, -15.8, .6]], [[-.8, -15.8, .55], [1.2, -18.6, .4]], [[-2.6, -14.6, .5], [-1.6, -18.4, .35]],
    [[-13.6, -18, .85], [-17.4, -20.2, .5]], [[-9.6, -29, .7], [-11.8, -32.4, .45]], [[-6, -30.6, .55], [-3.4, -32.4, .4]], [[-12.4, -26.6, .6], [-16, -28.4, .4]], [[0, 0, 1.2], [1.2, -2.4, 1.1]]],
    palm: [[-.6, -1.4], [2.4, -3.6], [6.2, -4.2], [8.6, -2.6], [7.4, -1.8], [7.6, -.2], [5.8, -1.2], [4.8, .8], [3.6, -1.0], [2.2, .2], [1.4, -1.4]], palmNear: true },
  moose: { b: [[[0, 0, 1.9], [-2.2, -2.4, 1.8]]],
    palm: [[-2.2, -2.0], [1.4, -3.6], [3.8, -6.0], [2.2, -6.4], [2.6, -8.4], [.6, -7.6], [-.4, -9.6], [-2.0, -8.4], [-3.4, -11.2], [-4.6, -9.2], [-6.6, -11.8], [-7.4, -9.4], [-9.6, -11.6],
      [-10.4, -9.0], [-12.8, -10.6], [-13.2, -8.0], [-15.8, -8.8], [-15.2, -6.2], [-17.6, -6.0], [-15.6, -3.8], [-12, -2.8], [-7.6, -2.0], [-4.4, -1.2]] },
  fallow: { b: [[[0, 0, 1.5], [-1.6, -5, 1.3], [-3.0, -10, 1.15], [-3.6, -14, 1.0]], [[-.3, -1.8, 1.0], [2.6, -4.0, .7], [4.4, -5.4, .45]], [[-2.4, -8.6, .9], [.8, -11, .6], [2.4, -12.4, .4]]],
    palm: [[-2.6, -13.2], [-.6, -15.6], [.4, -19.8], [-1.4, -18.4], [-2.0, -22.4], [-3.4, -19.8], [-5.4, -23.4], [-6.0, -20.2], [-8.6, -22.2], [-8.6, -18.6], [-11.4, -19.4], [-10.0, -16.2], [-7.0, -13.8], [-4.4, -12.8]] },
  roe: { b: [[[0, 0, 1.6], [-.4, -4, 1.2], [-.6, -8.5, 1.0], [-.2, -12.5, .6]], [[-.5, -6.2, .85], [1.8, -8.6, .5]], [[-.5, -10, .8], [-2.6, -12, .45]]] },
};
function drawAntler(ctx, x, y, col, c, near) {
  const A = ANTLERS[BR.antler]; if (!A) return;
  ctx.save(); ctx.translate(x, y); ctx.scale(BR.antlerS, BR.antlerS);
  const build = o => {
    for (const br of A.b) for (let i = 0; i < br.length - 1; i++) capsule(ctx, P(br[i][0], br[i][1]), br[i][2] + o, P(br[i + 1][0], br[i + 1][1]), br[i + 1][2] + o);
    if (A.palm && (near || !A.palmNear)) { const pts = A.palm.map(([px, py]) => P(px, py)), m = pts.reduce((s, p) => add(s, mul(p, 1 / pts.length)), P(0, 0)); spline(ctx, pts.map(p => add(p, mul(norm(sub(p, m)), o))), true); }
  };
  solid(ctx, build, col, c, .7);
  // kaide halkası (burr) ve dipten uca açılan renk
  ctx.save(); ctx.beginPath(); build(0); ctx.clip();
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 9); g.addColorStop(0, mixHex(col, c.line, .45)); g.addColorStop(1, fade(col)); ctx.fillStyle = g; ctx.fillRect(-10, -10, 20, 20);
  ctx.restore();
  ctx.beginPath(); ctx.ellipse(0, -.4, 2.2, 1.1, -.3, 0, 2 * Math.PI); ctx.fillStyle = mixHex(col, c.line, .35); ctx.fill();
  ctx.restore();
}

function drawHead(ctx, h, c) {
  ctx.save();
  ctx.translate(h.x, h.y); ctx.rotate(h.rot || 0); ctx.scale(headScale(), headScale());
  if (h.flip) ctx.scale(-1, 1);
  const sn = BR.snout, mo = h.mouth || 0, flat = h.ears === 'flat' ? 1 : 0, heldEar = h.ears === 'held' ? 1 : 0, fwd = h.ears === 'fwd' ? 1 : 0, tw = h.earTwitch || 0;
  const earR = -1.0 - flat * .75 - heldEar * .4 + fwd * .45;
  const antlerCol = c.antler, horns = !KITTEN && BR.antler;
  if (horns) drawAntler(ctx, .4, -5.6, mixHex(antlerCol, c.far, .35), c, false);
  deerEar(ctx, -2.6, -4.6, earR + .3 + tw * .3, c.far, c, false);
  const build = o => headBuild(ctx, o, h);
  solid(ctx, build, c.fur, c, .9);
  ctx.save(); ctx.beginPath(); build(0); ctx.clip();
  const grad = (x, y, r0, r, col, hold = .55, a = 1) => { const g = ctx.createRadialGradient(x, y, r0, x, y, r); g.addColorStop(0, col); g.addColorStop(hold, col); g.addColorStop(1, fade(col)); ctx.globalAlpha = a; ctx.fillStyle = g; ctx.fillRect(x - r, y - r, 2 * r, 2 * r); ctx.globalAlpha = 1; };
  // alın koyu, göz çevresi açık halka, ağız çevresi açık
  grad(4, -5.2, 1, 6, c.stripe, .2, .5);
  grad(2.8, -1.6, 1.5, 3.8, c.cream, .3, .55);
  if (BR.muzzle > 0) grad(11 + sn, 3.4, 1, 3.8 + BR.muzzle * 1.6, c.cream, .45, BR.muzzle);
  if (BR.antler === 'roe') { ctx.beginPath(); ctx.ellipse(11.8 + sn, .6, 2.4, 1.6, .2, 0, 2 * Math.PI); ctx.fillStyle = c.ink; ctx.fill(); }   // karaca: siyah burun bandı
  if (BR.legLight) grad(4, 3, 1, 6, c.far, .3, .6);   // sığın: koyu yüz
  ctx.restore();
  // göz: büyük, koyu, badem; önünde gözyaşı bezi çizgisi
  const ex = 2.6, ey = -1.5;
  if (h.eye === 'closed' || h.eye === 'happy') {
    ctx.strokeStyle = c.ink; ctx.lineWidth = 1.2; ctx.lineCap = 'round'; ctx.beginPath();
    if (h.eye === 'closed') { ctx.moveTo(ex - 2.2, ey); ctx.quadraticCurveTo(ex, ey + 1.3, ex + 2.2, ey - .2); }
    else { ctx.moveTo(ex - 2.1, ey + .7); ctx.quadraticCurveTo(ex, ey - 1.6, ex + 2.1, ey + .5); }
    ctx.stroke();
  } else {
    const half = h.eye === 'half', r = (h.eye === 'wide' ? 2.2 : 1.95) * (KITTEN ? 1.12 : 1);
    if (half) { ctx.save(); ctx.beginPath(); ctx.rect(ex - 4, ey - .2, 8, 6); ctx.clip(); }
    ctx.beginPath(); ctx.ellipse(ex, ey, r * 1.1, r * .86, -.18, 0, 2 * Math.PI); ctx.fillStyle = c.eyeEdge; ctx.fill();
    ctx.beginPath(); ctx.ellipse(ex, ey, r * .98, r * .74, -.18, 0, 2 * Math.PI); ctx.fillStyle = c.eye; ctx.fill();
    ctx.beginPath(); ctx.ellipse(ex + .2, ey + .1, r * .62, r * .5, -.18, 0, 2 * Math.PI); ctx.fillStyle = c.pupil; ctx.fill();
    if (half) { ctx.restore(); ctx.strokeStyle = c.ink; ctx.lineWidth = 1.1; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(ex - 2.3, ey - .2); ctx.quadraticCurveTo(ex, ey + .6, ex + 2.3, ey - .3); ctx.stroke(); }
    else { const m = ctx.getTransform(); GLINTS.push([m.a * (ex + .7) + m.c * (ey - .7) + m.e, m.b * (ex + .7) + m.d * (ey - .7) + m.f]); }
  }
  if (!KITTEN && BR.antler !== 'moose') { ctx.strokeStyle = mixHex(c.stripe, c.ink, .4); ctx.lineWidth = .8; ctx.beginPath(); ctx.moveTo(ex + 2.2, ey + .8); ctx.lineTo(ex + 3.6, ey + 2.0); ctx.stroke(); }
  // burun ucu (rhinarium) ve burun deliği
  const dr = BR.bell ? 1.6 : 0;
  ctx.beginPath(); ctx.ellipse(12.6 + sn, -.2 + dr, BR.bell ? 2.2 : 1.6, BR.bell ? 2.0 : 1.5, .2, 0, 2 * Math.PI); ctx.fillStyle = c.nose; ctx.fill();
  if (mo > .05) { ctx.beginPath(); ctx.ellipse(10.4 + sn, 3.4 + mo * 1.2, 1.8 * mo + .6, 1.4 * mo + .4, .1, 0, 2 * Math.PI); ctx.fillStyle = '#4a1a20'; ctx.fill(); }
  if (h.tongue) { ctx.beginPath(); ctx.ellipse(11.4 + sn, 4.0 + mo, 1.4, 1.0, .2, 0, 2 * Math.PI); ctx.fillStyle = '#d87884'; ctx.fill(); }
  // sığın: gerdan sakalı (bell)
  if (BR.bell && !KITTEN) solid(ctx, o => capsule(ctx, P(2.8, 4.4), 1.65 + o, P(1.6, 7.6), .85 + o), c.far, c, .6);
  deerEar(ctx, -3.6, -4.0, earR + tw, c.fur, c, true);
  if (horns) drawAntler(ctx, -1.2, -5.2, antlerCol, c, true);
  ctx.restore();
}

function drawTail(ctx, B, t, c) {
  const L = BR.tail * (KITTEN ? .8 : 1); if (L <= 0) return;
  const up = (t && t.up) || 0, w = (t && t.wag) || 0, base = B.at(-.3, B.back * .62), a = lerp(1.95, -2.25, up) + w;
  const tip = add(base, P(Math.cos(a) * L, Math.sin(a) * L)), r0 = BR.tailFlag ? 1.9 : 2.3, r1 = BR.tailFlag ? 1.5 : 1.5;
  const build = o => capsule(ctx, base, r0 + o, tip, r1 + o);
  solid(ctx, build, BR.tailFlag || (up > .35 && !BR.hump) ? c.cream : c.fur, c, .7);   // sığının kuyruk altı beyaz değil
  if (BR.tailFlag) { ctx.save(); ctx.beginPath(); build(0); ctx.clip(); const n = P(-Math.sin(a), Math.cos(a)), side = n.x < 0 ? n : mul(n, -1);
    ctx.lineWidth = 1.6; ctx.strokeStyle = c.ink; ctx.beginPath(); ctx.moveTo(base.x + side.x * 1.2, base.y + side.y * 1.2); ctx.lineTo(tip.x + side.x * 1.0, tip.y + side.y * 1.0); ctx.stroke(); ctx.restore(); }
}

function heart(ctx, x, y, s, a, c) {
  ctx.save(); ctx.globalAlpha = a; ctx.translate(x, y); ctx.scale(s, s);
  ctx.beginPath(); ctx.moveTo(0, 3); ctx.bezierCurveTo(-7, -2, -3, -7, 0, -3); ctx.bezierCurveTo(3, -7, 7, -2, 0, 3); ctx.closePath();
  const g = ctx.createLinearGradient(0, -6, 0, 3); g.addColorStop(0, '#ff7d8c'); g.addColorStop(1, c.heart);
  ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = '#8d1f2c'; ctx.lineWidth = .8; ctx.stroke();
  ctx.restore();
}
function zee(ctx, x, y, s, a, c) {
  ctx.save(); ctx.globalAlpha = a; ctx.translate(x, y); ctx.scale(s, s);
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const z = () => { ctx.beginPath(); ctx.moveTo(-3, -3); ctx.lineTo(3, -3); ctx.lineTo(-3, 3); ctx.lineTo(3, 3); };
  z(); ctx.strokeStyle = 'rgba(40,60,90,.7)'; ctx.lineWidth = 3.6; ctx.stroke();
  z(); ctx.strokeStyle = c.white; ctx.lineWidth = 2; ctx.stroke();
  ctx.restore();
}
function bowl(ctx, b) {
  ctx.save(); ctx.translate(b.x, b.y);
  ctx.beginPath(); ctx.moveTo(-9.5, -7.1); ctx.quadraticCurveTo(-8.6, -.4, -5, 0); ctx.lineTo(5, 0); ctx.quadraticCurveTo(8.6, -.4, 9.5, -7.1); ctx.closePath();
  ctx.fillStyle = '#ece4d6'; ctx.fill();
  ctx.beginPath(); ctx.ellipse(0, -7.1, 9.5, 2.4, 0, 0, 2 * Math.PI); ctx.fillStyle = '#d9cfbd'; ctx.fill();
  ctx.beginPath(); ctx.ellipse(0, -6.8, 7.6, 1.7, 0, 0, 2 * Math.PI); ctx.fillStyle = '#8fa3bb'; ctx.fill();
  if (b.ripple) { ctx.beginPath(); ctx.ellipse(b.rx || 0, -6.8, 1.2 + b.ripple * 3.2, .5 + b.ripple * .8, 0, 0, 2 * Math.PI); ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = .7; ctx.stroke(); }
  ctx.restore();
}

function drawCat(ctx, f, c = DOG_COLORS) {
  SHADOW = c.shadow;
  BR = Object.assign({}, BREED_BASE, BREED[Object.keys(COATS).find(k => COATS[k] === c)] || {});
  if (KITTEN) {
    BR.head *= KIT.head; BR.spots = BR.spots || BR.fawnSpots; BR.neck *= .92; BR.hump = 0; BR.bell = false; BR.mane *= .3; BR.snout *= .4; BR.body *= .96; BR.muzzle *= .6;
    c = kitColors(c);
  }
  ctx.save();
  ctx.translate(48, GROUND); ctx.scale(ZOOM, ZOOM); ctx.translate(-48, -GROUND);   // boynuzlar ve uzun boyun hücreye sığsın
  if (f.bowl) bowl(ctx, f.bowl);
  if (f.flipY) { ctx.translate(0, f.flipY.cy); ctx.scale(1, f.flipY.s); ctx.translate(0, -f.flipY.cy); }
  const B = bodyShape(f), legs = f.paws || {};
  const sh = f.shoJoint || B.at(1, -1), hp = f.hipJoint || B.at(.04, 1);
  const shF = add(sh, mul(B.d, -1.4)), hpF = add(hp, mul(B.d, -2.2));
  const m = B.at(.5), inner = B.pts.map(p => add(p, mul(norm(sub(m, p)), 1.6))), inBody = cx => spline(cx, inner, true);
  if (legs.hf) drawLeg(ctx, hindLeg(hpF, legs.hf), false, c);
  if (legs.ff) drawLeg(ctx, frontLeg(shF, legs.ff), false, c);
  if (f.headBehind) { drawNeck(ctx, f, B, c, null); drawHead(ctx, f.head, c); }
  drawBody(ctx, f, c, B);
  drawTail(ctx, B, f.tail, c);
  if (legs.hn) drawLeg(ctx, hindLeg(hp, legs.hn), true, c, inBody);
  if (!f.headBehind) drawNeck(ctx, f, B, c, inBody);
  if (legs.fn) drawLeg(ctx, frontLeg(sh, legs.fn), true, c, inBody);
  if (!f.headBehind) drawHead(ctx, f.head, c);
  if (f.itchLeg) drawLeg(ctx, hindLeg(f.itchLeg.root, f.itchLeg.paw), true, c);
  if (f.dirt) f.dirt.forEach(d => { ctx.globalAlpha = d.a; ctx.beginPath(); ctx.ellipse(d.x, d.y, d.r * 1.3, d.r * 1.1, 0, 0, 2 * Math.PI); ctx.fillStyle = mixHex(c.line, c.cream, .35); ctx.fill(); });
  ctx.globalAlpha = 1;
  if (f.heart) heart(ctx, f.heart.x, f.heart.y, f.heart.s, f.heart.a, c);
  if (f.zees) f.zees.forEach(z => zee(ctx, z.x, z.y, z.s, z.a, c));
  ctx.restore();
}

// ---- 32 animasyon pozu ----
// tutulma: bütün pozu tutuş noktası çevresinde sarkaç gibi döndürür (ağırlık hissi)
function swingPose(f, pv, ang) {
  const r = p => add(pv, rot(sub(p, pv), ang));
  ['hip', 'sho', 'shoJoint', 'hipJoint'].forEach(k => { if (f[k]) f[k] = r(f[k]); });
  const h = r(P(f.head.x, f.head.y)); f.head.x = h.x; f.head.y = h.y; f.head.rot = (f.head.rot || 0) + ang;
  Object.keys(f.paws).forEach(k => { const p = f.paws[k], q = r(p); f.paws[k] = fp(q.x, q.y, p.f, (p.up || 0) + ang); });
  return f;
}

const fp = (x, y, f = 0, up = 0) => ({ x, y, f, up });
const WALK_STRIDE = 15, DUTY = .66, TRAIL_STRIDE = 9;
const soft = p => fp(p.x, p.y, p.f * .5, p.up);   // arka bacak salınımda hock daha az katlanır
const mixP = (a, b, k) => fp(lerp(a.x, b.x, k), lerp(a.y, b.y, k), lerp(a.f, b.f, k), lerp(a.up, b.up, k));
function stepPaw(cx, ph, stride = WALK_STRIDE, lift = 6) {
  ph = ((ph % 1) + 1) % 1;
  if (ph < DUTY) return fp(cx + stride * (.5 - ph / DUTY), GROUND, 0, 0);
  const u = (ph - DUTY) / (1 - DUTY);
  return fp(cx + stride * (-.5 + ease(u)), GROUND - Math.sin(u * Math.PI) * lift, Math.sin(u * Math.PI) * .9, Math.sin(u * Math.PI) * .2);
}
const HEAD = { x: 73, y: 33 };
const standBase = o => Object.assign({
  hip: P(34, 54), sho: P(60, 53),
  head: { x: HEAD.x, y: HEAD.y, rot: -.05, eye: 'open' },
  paws: { hn: fp(38, GROUND), hf: fp(32.5, GROUND), fn: fp(62, GROUND), ff: fp(57, GROUND) },
  tail: { up: 0 },
}, o);
// Yatış (göğüs üstü): bacaklar gövdenin altına katlı, baş dik
const bedBase = o => Object.assign({
  hip: P(36, 77.5), sho: P(60, 76.5), hipJoint: P(38, 80), shoJoint: P(59, 79),
  head: { x: 71, y: 50, rot: -.08, eye: 'open' },
  paws: { hf: fp(46, 86.2, .98, 0), hn: fp(50, 86.2, .98, 0), ff: fp(53, 86.0, 1.0, 0), fn: fp(57, 86.0, 1.0, 0) },
  tail: { up: 0 },
}, o);
const zeesAt = (t, x, y) => [0, 1, 2].map(i => { const u = (t + i / 3) % 1; return { x: x + u * 10, y: y - u * 28, s: .55 + u * .6, a: Math.min(1, (1 - u) * 2.2) }; });

const POSES = {
  stand(t) {
    const b = Math.sin(t * 2 * Math.PI), blink = t > .72 && t < .8, tw = t > .3 && t < .42 ? Math.sin((t - .3) / .12 * Math.PI) * .35 : 0;
    return standBase({ hip: P(34, 54 - b * .3), sho: P(60, 53 - b * .4), head: { x: HEAD.x, y: HEAD.y - b * .4, rot: -.05 + b * .02, eye: blink ? 'closed' : 'open', earTwitch: tw },
      tail: { up: 0, wag: t > .5 && t < .62 ? Math.sin((t - .5) / .12 * Math.PI * 2) * .25 : 0 } });
  },
  walk(t) {
    const bob = Math.sin(t * 4 * Math.PI), nod = Math.sin(t * 4 * Math.PI + .8);
    return { hip: P(34, 54 + bob * .5), sho: P(60, 53 - bob * .4),
      head: { x: HEAD.x + nod * .9, y: HEAD.y + 1 + nod * .7, rot: -.02 + nod * .03, eye: 'open' },
      paws: { hn: soft(stepPaw(37, t)), hf: soft(stepPaw(34, t + .5)), fn: stepPaw(61, t + .75), ff: stepPaw(58, t + .25) }, tail: { up: 0 } };
  },
  run(t) {
    // dörtnal: iki öne uzanma, toplanma, arka itiş; havada kısa süzülme
    const K = [
      [P(32, 50), P(61, 48), 1.5, [22, 80, .25, .9], [26, 82, .2, .8], [80, 74, .35, -.9], [76, 77, .3, -.8]],
      [P(33, 52), P(62, 54), .5, [31, 78, .55, .1], [35, 80, .5, .1], [74, 88, 0, 0], [71, 84, .4, -.3]],
      [P(35, 53), P(61, 56), -.5, [44, 80, .5, -.2], [47, 83, .45, -.2], [66, 88, 0, 0], [69, 88, 0, 0]],
      [P(37, 51), P(60, 54), .5, [50, 88, 0, 0], [46, 85, .4, 0], [60, 80, .9, .6], [64, 86, .4, .3]],
      [P(37, 50), P(60, 50), 2.5, [46, 88, .22, 0], [50, 88, .18, 0], [62, 72, 1.1, .7], [66, 74, 1.0, .6]],
      [P(35, 51), P(60, 48), 2.0, [38, 88, .15, 0], [43, 88, .2, 0], [72, 74, .6, -.4], [70, 77, .7, -.3]],
      [P(33, 50), P(61, 48), 1.5, [28, 86, .1, .6], [33, 88, 0, 0], [78, 73, .35, -.8], [75, 76, .45, -.7]],
      [P(32, 49), P(61, 47), 1.5, [23, 82, .2, .8], [27, 84, .2, .7], [81, 74, .3, -.9], [77, 76, .3, -.8]],
    ];
    const k = K[Math.round(t * 8) % 8], q = a => fp(a[0], a[1], a[2], a[3]);
    return { hip: k[0], sho: k[1], arch: k[2], head: { x: k[1].x + 14, y: k[1].y - 18, rot: .1, eye: 'open', ears: 'flat' },
      paws: { hn: q(k[3]), hf: q(k[4]), fn: q(k[5]), ff: q(k[6]) }, tail: { up: .9 } };
  },
  sit(t) {
    const br = Math.sin(t * 2 * Math.PI), blink = t > .7 && t < .78, tw = t > .2 && t < .3 ? Math.sin((t - .2) / .1 * Math.PI) * .4 : 0;
    return bedBase({ hip: P(36, 77.5 - br * .2), sho: P(60, 76.5 - br * .3), head: { x: 71, y: 50 - br * .3, rot: -.08 + br * .02, eye: blink ? 'closed' : 'open', earTwitch: tw } });
  },
  groom(t) {
    // yatarken başı böğrüne çevirip yalar
    const k = Math.sin(t * 4 * Math.PI);
    return bedBase({ head: { x: 41 + k * .8, y: 70 + k * .6, rot: -.95 - k * .08, eye: 'closed', flip: true, tongue: k > 0, ears: 'held' } });
  },
  stretch(t) {
    const k = t < .3 ? ease(t / .3) : t < .75 ? 1 : 1 - ease((t - .75) / .25);
    return standBase({ hip: P(lerp(34, 32, k), lerp(54, 51, k)), sho: P(lerp(60, 63, k), lerp(53, 60, k)), arch: lerp(0, -2.5, k),
      head: { x: lerp(HEAD.x, 82, k), y: lerp(HEAD.y, 46, k), rot: lerp(-.05, .25, k), eye: k > .5 ? 'closed' : 'open', mouth: k > .6 ? .4 : 0 },
      paws: { hn: fp(lerp(38, 33, k), GROUND), hf: fp(lerp(32.5, 27, k), GROUND), fn: fp(lerp(62, 74, k), GROUND), ff: fp(lerp(57, 70, k), GROUND) } });
  },
  sleep(t) {
    const br = Math.sin(t * 2 * Math.PI);
    return bedBase({ hip: P(36, 78 - br * .2), sho: P(60, 77.5 - br * .3), head: { x: 75, y: 78.5 - br * .2, rot: .22, eye: 'closed', ears: 'held' }, zees: zeesAt(t, 84, 58) });
  },
  purr(t) {
    const f = POSES.sit(t);
    f.head = { x: 72, y: 49, rot: -.18 + Math.sin(t * 4 * Math.PI) * .05, eye: 'happy', earTwitch: .2 };
    const hs = t < .72 ? 1 + t * .28 : Math.max(0, 1.2 * (1 - (t - .72) / .28));
    if (hs > .22) f.heart = { x: 80 + Math.sin(t * 6) * 2, y: 26 - t * 14, s: hs, a: 1 };
    return f;
  },
  held(t) {
    // omuz/sırt üstünden tutulmuş: Brain.cs'in sarkaç açısına göre çerçeve seçimiyle uyumlu (orta kare d=0)
    const d = (Math.round(t * 9) - 4) / 4, a = d * .24;
    const f = { hip: P(36 - d * .8, 56), sho: P(54, 42), arch: 1.4, shoJoint: P(53, 46), hipJoint: P(38 - d * .8, 59),
      head: { x: 64, y: 31, rot: -.14 - a * .12, eye: 'wide', ears: 'held', earTwitch: -d * .45 },
      paws: { ff: fp(57 - d * 2.5, 79, .32, .12), fn: fp(53 - d * 2.8, 81, .28, .08),
        hf: fp(35 - d * 3.0, 87, .28, -.1), hn: fp(40 - d * 3.5, 88, .24, -.06) },
      tail: { up: .2, wag: -d * .25 } };
    return swingPose(f, P(50, 39), a);
  },
  fall(t) {
    const k = Math.sin(t * 2 * Math.PI);
    return { hip: P(34, 52), sho: P(60, 51), arch: 1.5, head: { x: 72, y: 32, rot: .15, eye: 'wide', ears: 'flat' },
      paws: { hn: fp(29 + k * .4, 82, .1, .3), hf: fp(24 + k * .4, 80, .15, .4), fn: fp(67 - k * .4, 80, .1, -.3), ff: fp(71 - k * .4, 78, .15, -.4) }, tail: { up: .6 } };
  },
  land(t) {
    const k = 1 - ease(t);
    return standBase({ hip: P(34, 54 + 7 * k), sho: P(60, 53 + 9 * k), arch: -1.2 * k, head: { x: HEAD.x, y: HEAD.y + 8 * k, rot: .1 * k, eye: k > .6 ? 'closed' : 'open' },
      paws: { hn: fp(39, GROUND, .35 * k), hf: fp(33, GROUND, .35 * k), fn: fp(63, GROUND, .3 * k), ff: fp(58, GROUND, .3 * k) } });
  },
  watch(t) {
    const k = Math.sin(t * 2 * Math.PI);
    return standBase({ head: { x: 74, y: 30, rot: -.12 + k * .04, eye: 'wide', ears: 'fwd', earTwitch: k * .15 }, tail: { up: .25 } });
  },
  peek(t) {
    const k = Math.sin(t * 2 * Math.PI);
    return standBase({ hip: P(33, 55), sho: P(59, 57), arch: -.6, head: { x: 81 + k * .8, y: 52, rot: .28 + k * .04, eye: 'wide', ears: 'fwd' },
      paws: { hn: fp(37, GROUND), hf: fp(31.5, GROUND), fn: fp(63, GROUND), ff: fp(58, GROUND) } });
  },
  pounce(t) {
    // sekme (stotting): çömelir, dört bacak dimdik havaya fırlar, yaylanarak iner
    const crouch = t < .25 ? ease(t / .25) : t > .8 ? 1 - ease((t - .8) / .2) : 0, air = t >= .25 && t <= .8 ? Math.sin((t - .25) / .55 * Math.PI) : 0;
    const dy = crouch * 5 - air * 9;
    const leg = (x) => fp(x, GROUND - air * 9, crouch * .35, 0);
    return standBase({ hip: P(34, 54 + dy), sho: P(60, 53 + dy), arch: air * .8, head: { x: HEAD.x, y: HEAD.y + dy - air * 1.0, rot: -.08, eye: 'wide', ears: air > .2 ? 'flat' : 'fwd' },
      paws: { hn: leg(37), hf: leg(33), fn: leg(61), ff: leg(57.5) }, tail: { up: .9 } });
  },
  knead(t) {
    // ön toynakla yeri eşeleme
    const k = Math.sin(t * 2 * Math.PI), u = Math.max(0, k);
    return standBase({ head: { x: 75, y: 40, rot: .3, eye: 'open' }, sho: P(60, 54),
      paws: { hn: fp(38, GROUND), hf: fp(32.5, GROUND), fn: fp(64 + u * 4 - Math.max(0, -k) * 3, GROUND - u * 7, u * 1.0, u * .3), ff: fp(57, GROUND) } });
  },
  yawn(t) {
    const up = t < .2 ? ease(t / .2) : t < .62 ? 1 : t < .76 ? 1 - ease((t - .62) / .14) : 0;
    return bedBase({ head: { x: 72, y: 49 - up * 2, rot: -.08 - up * .28, eye: up > .3 ? 'closed' : 'open', mouth: up, tongue: up > .5, ears: up > .5 ? 'held' : undefined } });
  },
  tailchase(t) {
    // başını kuyruğuna çevirip yokluyor; kuyruk seğirir, yerinde döner gibi seker
    const k = Math.sin(t * 2 * Math.PI), hop = Math.abs(k) * 2.5;
    return standBase({ hip: P(36, 54 - hop), sho: P(58, 54 - hop * .6), arch: 1.2,
      head: { x: 55 + k * 1.4, y: 32 - hop * .6, rot: -.28 - k * .05, eye: 'wide', flip: true },
      paws: { hn: fp(39, GROUND - hop * .4, hop * .1), hf: fp(34, GROUND), fn: fp(60, GROUND - hop * .6, hop * .15), ff: fp(56, GROUND) },
      tail: { up: .5 + k * .45, wag: k * .3 } });
  },
  scratch(t) {
    // boynuzunu (yavru: alnını) ekrana sürter
    const k = t < .15 ? ease(t / .15) : t > .85 ? 1 - ease((t - .85) / .15) : 1, rub = Math.sin(t * 2 * Math.PI * 3) * k;
    return standBase({ hip: P(34, 55), sho: P(61, 55 + k * 2), arch: -.5 * k,
      head: { x: lerp(HEAD.x, 79, k), y: lerp(HEAD.y, 44, k) + rub * 2.2, rot: lerp(-.05, .7, k) + rub * .08, eye: k > .5 ? 'closed' : 'open', ears: k > .5 ? 'flat' : undefined } });
  },
  tap(t) {
    // ön toynakla ekrana vurma
    const g = fp(62, GROUND), rest = fp(68, 74, .7, -.4), hit = fp(74, 66, .35, -.9);
    const paw = t < .18 ? mixP(g, rest, ease(t / .18)) : t < .78 ? mixP(rest, hit, Math.sin(((t - .18) / .2 % 1) * Math.PI) ** 1.5) : mixP(rest, g, ease((t - .78) / .22));
    return standBase({ hip: P(33, 55), sho: P(59, 51), head: { x: 72, y: 32, rot: -.1, eye: 'wide', ears: 'fwd' },
      paws: { hn: fp(37, GROUND), hf: fp(31.5, GROUND), fn: paw, ff: fp(57, GROUND) } });
  },
  sniff(t) {
    const k = t < .2 ? ease(t / .2) : t < .8 ? 1 : 1 - ease((t - .8) / .2), br = Math.max(0, Math.sin((t - .2) / .6 * 2 * Math.PI * 3)) * (t > .2 && t < .8 ? 1 : 0);
    return standBase({ sho: P(61, 53 + k), head: { x: HEAD.x + k * 5, y: HEAD.y + k * 6, rot: -.05 + k * .12 + br * .02, eye: 'open', ears: 'fwd', mouth: br * .1 } });
  },
  hiss(t) {
    // tehdit: baş eğik, boynuzlar öne, kulaklar geride, ön toynakla sert vuruş; kuyruk bayrak gibi kalkık
    const k = ease(Math.min(1, t / .2)), st = t > .3 && t < .7 ? Math.max(0, Math.sin((t - .3) / .4 * Math.PI * 2)) : 0;
    return standBase({ hip: P(lerp(34, 32, k), lerp(54, 52, k)), sho: P(lerp(60, 59, k), lerp(53, 56, k)), arch: lerp(0, 1.5, k),
      head: { x: lerp(HEAD.x, 76, k), y: lerp(HEAD.y, 44, k), rot: lerp(-.05, .55, k), eye: 'wide', ears: k > .3 ? 'flat' : undefined },
      paws: { hn: fp(38, GROUND), hf: fp(32.5, GROUND), fn: fp(63 + st * 2, GROUND - st * 8, st * .9, st * .2), ff: fp(57, GROUND) }, tail: { up: k } });
  },
  loaf(t) {
    const br = Math.sin(t * 2 * Math.PI), tw = t > .5 && t < .62 ? Math.sin((t - .5) / .12 * Math.PI) * .3 : 0, blink = t > .78 && t < .86;
    return bedBase({ hip: P(36, 78 - br * .15), sho: P(60, 77.5 - br * .2), head: { x: 72, y: 60 + br * .2, rot: .15, eye: blink ? 'closed' : 'half', earTwitch: tw, ears: 'held' } });
  },
  itch(t) {
    // arka toynakla başını kaşıma: baş yana-aşağı eğilir, yakın arka bacak öne kalkıp kulak arkasını kaşır
    const a = t < .25 ? ease(t / .25) : t > .78 ? 1 - ease((t - .78) / .22) : 1, sc = a > .95 ? Math.sin(t * 2 * Math.PI * 6) : 0;
    const f = standBase({ hip: P(34, 55 + a * 1.5), sho: P(59, 56 + a * 2), arch: 1.6 * a,
      head: { x: lerp(HEAD.x, 66, a), y: lerp(HEAD.y, 55, a), rot: lerp(-.05, .78, a), eye: a > .3 ? 'closed' : 'open', ears: a > .5 ? 'held' : undefined, earTwitch: sc * .25 },
      paws: { hf: fp(32.5, GROUND), fn: fp(lerp(62, 67, a), GROUND), ff: fp(lerp(57, 62, a), GROUND) } });
    f.itchLeg = { root: P(35.5, 57 + a * 1.5), paw: mixP(fp(38, GROUND), fp(58 + sc * 1.2, 59 + sc * 1.4, 1.45, .3), a) };
    return f;
  },
  shake(t) {
    const e = t < .08 ? ease(t / .08) : t > .8 ? 1 - ease((t - .8) / .2) : 1, ph = t * 2 * Math.PI * 4, w = Math.sin(ph + .6) * e, wb = Math.sin(ph) * e, wt = Math.sin(ph - .7) * e, v = Math.abs(w);
    return standBase({ hip: P(34 - wt * 1.8, 54), sho: P(60 + wb * 1.4, 53 + v * .5), arch: v,
      head: { x: HEAD.x + w * 2.6, y: HEAD.y + v * .8, rot: w * .14, eye: e > .3 ? 'closed' : 'open', earTwitch: w * .5 }, tail: { up: .3, wag: wt * .5 } });
  },
  roll(t) {
    // oyun sıçrayışı: öne sekip arka bacaklarla havaya çifte atar, sonra toparlanır
    const up = t < .12 ? 0 : t < .35 ? Math.sin((t - .12) / .23 * Math.PI) : 0, buck = t >= .35 && t < .7 ? Math.sin((t - .35) / .35 * Math.PI) : 0, e = t > .7 ? 1 - ease((t - .7) / .3) : 0;
    const f = standBase({ hip: P(34, 54 - buck * 8 - up * 1), sho: P(60, 53 - up * 7 + buck * 4), arch: buck * 2,
      head: { x: HEAD.x + buck * 3, y: HEAD.y - up * 5 + buck * 10, rot: -.05 - up * .2 + buck * .5, eye: buck > .3 ? 'closed' : 'happy', ears: buck > .3 ? 'flat' : undefined },
      paws: { hn: fp(38 - buck * 14, GROUND - buck * 18, buck * .3, buck * 1.1), hf: fp(32.5 - buck * 13, GROUND - buck * 15, buck * .35, buck * 1.0),
        fn: fp(62, GROUND - up * 10, up * 1.0, up * .3), ff: fp(57, GROUND - up * 8, up * .9, up * .2) }, tail: { up: Math.max(up, buck) } });
    if (e) { f.hip = P(34, 54 + e * 1.5); }
    return f;
  },
  sleepside(t) {
    // yan yatmış, bacaklar yere paralel uzanmış, baş yerde; ara sıra bir toynak seğirir
    const br = Math.sin(t * 2 * Math.PI), tw = t > .55 && t < .72 ? Math.sin((t - .55) / .17 * Math.PI * 3) : 0;
    return { hip: P(33, 76.5 - br * .15), sho: P(57, 76.5 - br * .2), arch: .8 + br * .35,
      head: { x: 78, y: 78.5, rot: .18, eye: 'closed', ears: 'held' },
      paws: { hn: fp(17, 87, -.82, -.3), hf: fp(21, 87.5, -.82, -.2), fn: fp(72 + tw * 1.2, 87 - tw * .8, -.75, .2), ff: fp(68, 87.5, -.75, .2) },
      tail: { up: 0 }, zees: zeesAt(t, 84, 58) };
  },
  slowblink(t) {
    const f = POSES.sit(t * .5), tilt = Math.sin(t * Math.PI);
    f.head = { x: 71, y: 50, rot: -.08 - tilt * .12, eye: t < .12 ? 'open' : t < .3 ? 'half' : t < .62 ? 'closed' : t < .78 ? 'half' : 'open', earTwitch: tilt * .15 };
    return f;
  },
  welcome(t) {
    // sevinçle seken küçük sıçrayışlar
    const hop = Math.max(0, Math.sin(t * 2 * Math.PI * 3)), e = t < .1 ? ease(t / .1) : t > .85 ? 1 - ease((t - .85) / .15) : 1, h = hop * 6 * e;
    const leg = x => fp(x, GROUND - h, (1 - hop) * .1 * e, 0);
    const f = standBase({ hip: P(34, 54 - h), sho: P(60, 53 - h * 1.1), head: { x: HEAD.x, y: HEAD.y - h - 1 * e, rot: -.12 * e, eye: e > .3 ? 'happy' : 'open', earTwitch: hop * .2 },
      paws: { hn: leg(37.5), hf: leg(33), fn: leg(61.5), ff: leg(57.5) }, tail: { up: .8 * e, wag: Math.sin(t * 40) * .3 * e } });
    const hs = t < .4 ? 0 : t < .75 ? (t - .4) / .35 * 1.2 : Math.max(0, 1.2 * (1 - (t - .75) / .25));
    if (hs > .22) f.heart = { x: 82 + Math.sin(t * 6) * 2, y: 24 - t * 10, s: hs, a: 1 };
    return f;
  },
  drink(t) {
    const w = t * 2 * Math.PI * 2, lap = Math.sin(w) > .1, k = Math.abs(Math.sin(w));
    return standBase({ hip: P(32, 55), sho: P(57, 57), arch: -.8, head: { x: 75, y: 71.5 + k * .6, rot: .82, eye: 'happy', tongue: lap },
      paws: { hn: fp(36, GROUND), hf: fp(30.5, GROUND), fn: fp(63, GROUND), ff: fp(56, GROUND) }, bowl: { x: 85, y: GROUND, ripple: lap ? k : 0, rx: -3 } });
  },
  trail(t) {
    const w = t * 2 * Math.PI, bob = Math.sin(w * 2) * .5;
    return { hip: P(34, 54 + bob * .3), sho: P(60, 55 + bob * .3), arch: -.4,
      head: { x: 75 + Math.sin(w) * 1.6, y: 70 + Math.sin(w * 2) * 1.1, rot: .95 + Math.sin(w) * .06, eye: 'open', ears: 'fwd' },
      paws: { hn: soft(stepPaw(37, t, TRAIL_STRIDE, 4)), hf: soft(stepPaw(34, t + .5, TRAIL_STRIDE, 4)), fn: stepPaw(61, t + .75, TRAIL_STRIDE, 4), ff: stepPaw(58, t + .25, TRAIL_STRIDE, 4) }, tail: { up: .1 } };
  },
  dig(t) {
    // ön toynakla eşeleme: toynak kalkıp öne uzanır, yere vurup geriye sürtülür (ren geyiğinin karı eşelemesi gibi);
    // uzak ön bacak dik ve yere basılı kalır, toprak sürtülen toynağın arkasından savrulur
    const e = t < .1 ? ease(t / .1) : t > .88 ? 1 - ease((t - .88) / .12) : 1, u = (t * 3) % 1;
    let paw;
    if (u < .4) { const v = u / .4, s2 = Math.sin(v * Math.PI); paw = fp(lerp(61, 69, ease(v)), GROUND - s2 * 6 * e, s2 * .85 * e, s2 * .15); }
    else { const v = (u - .4) / .6; paw = fp(lerp(69, 61, v), GROUND, 0, -.08 * e); }
    paw.x = lerp(62, paw.x, e);
    const dirt = u < .4 ? [] : [0, 1, 2, 3, 4].map(i => { const q = ((u - .4) / .6 + i / 5) % 1; return { x: paw.x - 4 - q * (12 + i * 1.5), y: 86 - Math.sin(q * Math.PI) * (7 + (i % 3) * 2), r: .55 + (i % 2) * .3, a: e * Math.min(1, (1 - q) * 2) }; });
    return standBase({ hip: P(34, 54), sho: P(60, 56), arch: -.6, head: { x: 76, y: 60, rot: .75, eye: 'open', ears: 'fwd' },
      paws: { hn: fp(38, GROUND), hf: fp(32.5, GROUND), fn: paw, ff: fp(57, GROUND) }, dirt });
  },
};
// jump (yukarı sıçrayış): ön bacaklar göğse katlı, arka bacaklar geriye gergin
POSES.jump = t => {
  const k = Math.sin(t * 2 * Math.PI) * 1.2;
  return { hip: P(33, 55), sho: P(59, 46), arch: 1.5, head: { x: 71, y: 27, rot: -.15, eye: 'wide', ears: 'flat' },
    paws: { hn: fp(17 + k, 76, .15, 1.15), hf: fp(21 + k, 79, .15, 1.05), fn: fp(66 - k, 62, 1.15, .6), ff: fp(69 - k, 60, 1.1, .5) }, tail: { up: .9 } };
};

const ANIMS = {
  stand: { frames: 12, fps: 8, loop: true },
  walk: { frames: 12, fps: 12, loop: true, speed: Math.round(WALK_STRIDE * ZOOM / (DUTY * 12 / 12)) },
  run: { frames: 8, fps: 14, loop: true, speed: 170 },
  sit: { frames: 12, fps: 6, loop: true },
  groom: { frames: 8, fps: 8, loop: true },
  stretch: { frames: 12, fps: 8, loop: false },
  sleep: { frames: 12, fps: 4, loop: true },
  purr: { frames: 10, fps: 8, loop: false },
  held: { frames: 9, fps: 8, loop: true, anchor: zp([50, 39]) },
  fall: { frames: 4, fps: 10, loop: true },
  land: { frames: 4, fps: 14, loop: false },
  jump: { frames: 4, fps: 10, loop: true },
  watch: { frames: 8, fps: 6, loop: true },
  peek: { frames: 8, fps: 6, loop: true },
  pounce: { frames: 18, fps: 12, loop: false },
  knead: { frames: 8, fps: 6, loop: true },
  yawn: { frames: 14, fps: 8, loop: false },
  tailchase: { frames: 8, fps: 12, loop: true },
  scratch: { frames: 12, fps: 12, loop: false, hit: zp([84, 30]) },
  tap: { frames: 18, fps: 12, loop: false, hit: zp([77, 64]) },
  sniff: { frames: 20, fps: 10, loop: false, hit: zp([92, 40]) },
  hiss: { frames: 14, fps: 10, loop: false },
  loaf: { frames: 12, fps: 4, loop: true },
  itch: { frames: 16, fps: 12, loop: false },
  shake: { frames: 12, fps: 16, loop: false },
  roll: { frames: 24, fps: 12, loop: false },
  sleepside: { frames: 12, fps: 4, loop: true },
  slowblink: { frames: 12, fps: 6, loop: false },
  welcome: { frames: 16, fps: 12, loop: false },
  drink: { frames: 12, fps: 8, loop: true },
  trail: { frames: 12, fps: 12, loop: true, speed: Math.round(TRAIL_STRIDE * ZOOM / (DUTY * 12 / 12)) },
  dig: { frames: 16, fps: 12, loop: false },
};

// ---- 128 px Piksel Sanatı Boru Hattı (cat.js ve dog.js ile aynı) ----
const CELL = 128;
const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
let KEEP = 0, UNLIT = [], PINK = [], GLINTS = [];
function pixelPalette(c) {
  if (KITTEN) c = kitColors(c);
  const fur = hex(c.fur), st = hex(c.stripe), ln = hex(c.line), cr = hex(c.cream), far = hex(c.far), warm = c.hi || [255, 238, 196];
  const base = [mix(fur, warm, .55), mix(fur, warm, .42), mix(fur, warm, .3), mix(fur, warm, .19), mix(fur, warm, .09), fur, mix(fur, st, .15), mix(fur, st, .3), mix(fur, st, .45), mix(fur, st, .62), st, mix(st, ln, .5), ln, hex(c.ink),
    far, mix(far, st, .5), cr, mix(cr, fur, .22), mix(cr, fur, .45), mix(cr, st, .45), [90, 30, 38], [224, 126, 138],
    // ışığın ürettiği gölge tonları: açık tüyde gölge çizgi rengine sıçramaz, lekeli bant oluşmaz
    ...[.93, .86, .8].flatMap(k => [fur.map(v => Math.round(v * k)), mix(cr, fur, .2).map(v => Math.round(v * k))]),
    // boynuz ve toynak tonları
    hex(c.antler), mix(hex(c.antler), ln, .3), mix(hex(c.antler), warm, .35), mix(hex(c.antler), ln, .55), hex(c.hoof)];
  KEEP = base.length; UNLIT = [KEEP, KEEP + 1, KEEP + 2, KEEP + 6, KEEP + 7, KEEP + 8]; PINK = [KEEP + 3, KEEP + 4];
  return [...base, hex(c.eye), hex(c.eyeEdge), hex(c.pupil), hex(c.nose), hex(c.ear), [255, 255, 255], hex(c.heart), [143, 163, 187], hex(c.eyeLight)];
}
let DITHER = 0;
let _pix = null;
function pixBuffers(W) {
  const B = W * 4;
  if (_pix && _pix.W === W) return _pix;
  const big = document.createElement('canvas'); big.width = big.height = B;
  const bc = big.getContext('2d', { willReadFrequently: true });
  _pix = { W, B, big, bc, D: new Float32Array(B * B), Hm: new Float32Array(B * B), tmp: new Float32Array(B * B), lit: new Float32Array(B * B * 3), idx: new Int16Array(W * W), cl: new Int16Array(W * W) };
  return _pix;
}

function pixelate(f, c, shadow = false) {
  const W = CELL, B = W * 4, { bc, D, Hm, tmp, lit, idx, cl } = pixBuffers(W);
  bc.clearRect(0, 0, B, B);
  bc.save(); bc.scale(B / 96, B / 96); GLINTS = []; drawCat(bc, f, c); bc.restore();
  const src = bc.getImageData(0, 0, B, B).data;
  for (let i = 0; i < B * B; i++) D[i] = src[i * 4 + 3] > 128 ? 1e6 : 0;
  for (let y = 0; y < B; y++) for (let x = 0; x < B; x++) {
    const i = y * B + x; if (!D[i]) continue;
    let v = D[i];
    if (x > 0) v = Math.min(v, D[i - 1] + 1); if (y > 0) v = Math.min(v, D[i - B] + 1);
    if (x > 0 && y > 0) v = Math.min(v, D[i - B - 1] + 1.41); if (x < B - 1 && y > 0) v = Math.min(v, D[i - B + 1] + 1.41);
    D[i] = x === 0 || y === 0 ? 1 : v;
  }
  for (let y = B - 1; y >= 0; y--) for (let x = B - 1; x >= 0; x--) {
    const i = y * B + x; if (!D[i]) continue;
    let v = D[i];
    if (x < B - 1) v = Math.min(v, D[i + 1] + 1); if (y < B - 1) v = Math.min(v, D[i + B] + 1);
    if (x < B - 1 && y < B - 1) v = Math.min(v, D[i + B + 1] + 1.41); if (x > 0 && y < B - 1) v = Math.min(v, D[i + B - 1] + 1.41);
    D[i] = v;
  }
  const u = B / 256, st = Math.round(2 * u);
  for (let i = 0; i < B * B; i++) Hm[i] = D[i] ? Math.sqrt(Math.min(D[i] / u, 36)) : 0;
  const R = Math.round(3 * u);
  for (let pass = 0; pass < 3; pass++) {
    for (let y = 0; y < B; y++) { let acc = 0; for (let x = -R; x < B; x++) { if (x + R < B) acc += Hm[y * B + x + R]; if (x - R - 1 >= 0) acc -= Hm[y * B + x - R - 1]; if (x >= 0) tmp[y * B + x] = acc / (2 * R + 1); } }
    for (let x = 0; x < B; x++) { let acc = 0; for (let y = -R; y < B; y++) { if (y + R < B) acc += tmp[(y + R) * B + x]; if (y - R - 1 >= 0) acc -= tmp[(y - R - 1) * B + x]; if (y >= 0) Hm[y * B + x] = acc / (2 * R + 1); } }
  }
  const L = [-.45, -.8, .55], warm = c.hi || [255, 238, 196];
  lit.fill(0);
  for (let y = 0; y < B; y++) {
    const ym = Math.max(0, y - st) * B, yp = Math.min(B - 1, y + st) * B, yB = y * B;
    for (let x = 0; x < B; x++) {
      const i = yB + x; if (!D[i]) continue;
      const xm = Math.max(0, x - st), xp = Math.min(B - 1, x + st);
      const gx = (Hm[yB + xp] - Hm[yB + xm]) * 2.8 / st, gy = (Hm[yp + x] - Hm[ym + x]) * 2.8 / st, n = 1 / Math.hypot(gx, gy, 1);
      const lam = Math.max(0, (-gx * L[0] - gy * L[1] + L[2]) * n);
      const k = .78 + .42 * lam;
      for (let ch = 0; ch < 3; ch++) {
        const v = src[i * 4 + ch];
        lit[i * 3 + ch] = k <= 1 ? v * k : v + (warm[ch] - v) * (k - 1) * .9;
      }
    }
  }
  const PAL = pixelPalette(c), plen = PAL.length, bayer = [0, 2, 3, 1];
  const palR = new Uint8Array(plen), palG = new Uint8Array(plen), palB = new Uint8Array(plen);
  for (let k = 0; k < plen; k++) { palR[k] = PAL[k][0]; palG[k] = PAL[k][1]; palB[k] = PAL[k][2]; }
  const pink0 = PINK[0], pink1 = PINK[1];
  idx.fill(-1);
  let nearD = 0;
  const near = (r, g, b, skipPink, furOnly) => {
    let best = 0, bd = 1e9;
    for (let k = 0; k < plen; k++) {
      if (skipPink && (k === pink0 || k === pink1 || k === 20 || k === 21)) continue;
      if (furOnly && (k >= KEEP || k === 20 || k === 21)) continue;
      const dr = r - palR[k], dg = g - palG[k], db = b - palB[k];
      const dd = dr * dr * 2 + dg * dg * 4 + db * db * 3;
      if (dd < bd) { bd = dd; best = k; }
    }
    nearD = bd;
    return best;
  };
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    let r = 0, g = 0, b = 0, n = 0, r0 = 0, g0 = 0, b0 = 0;
    for (let yy = 0; yy < 4; yy++) for (let xx = 0; xx < 4; xx++) {
      const i = (y * 4 + yy) * B + x * 4 + xx; if (src[i * 4 + 3] < 128) continue;
      r += lit[i * 3]; g += lit[i * 3 + 1]; b += lit[i * 3 + 2]; n++;
      r0 += src[i * 4]; g0 += src[i * 4 + 1]; b0 += src[i * 4 + 2];
    }
    if (n < 8) continue;
    const raw = near(r0 / n, g0 / n, b0 / n, false);
    if ((raw === KEEP || raw === KEEP + 1 || raw === KEEP + 2 || raw === KEEP + 6 || raw === KEEP + 7 || raw === KEEP + 8 || raw === 20 || raw === 21) && nearD < 2500) {
      idx[y * W + x] = raw; continue;
    }
    const dz = (bayer[(y & 1) * 2 + (x & 1)] - 1.5) * DITHER;
    idx[y * W + x] = near(r / n + dz, g / n + dz, b / n + dz, !(raw === pink0 || raw === pink1 || raw === 20 || raw === 21));
  }
  cl.set(idx);
  for (let y = 1; y < W - 1; y++) for (let x = 1; x < W - 1; x++) {
    const p = y * W + x, v = idx[p]; if (v < 0 || v >= KEEP || v === 20 || v === 21) continue;
    const a = idx[p - 1], b = idx[p + 1], c0 = idx[p - W], d0 = idx[p + W];
    if (a === v || b === v || c0 === v || d0 === v) continue;
    let cand = -1;
    if (a >= 0 && ((a === b && a === c0) || (a === b && a === d0) || (a === c0 && a === d0))) cand = a;
    else if (b >= 0 && b === c0 && b === d0) cand = b;
    if (cand >= 0) cl[p] = cand;
  }
  for (const [gx, gy] of GLINTS) { const x = Math.floor(gx / 4), y = Math.floor(gy / 4); for (const [dx, dy] of KITTEN ? [[0, 0], [0, 1]] : [[0, 0]]) { const p = (y + dy) * W + x + dx; if (cl[p] >= 0) cl[p] = KEEP + 5; } }
  const img = new ImageData(W, W), d = img.data;
  for (let p = 0; p < W * W; p++) if (cl[p] >= 0) { const q = cl[p], p4 = p * 4; d[p4] = palR[q]; d[p4 + 1] = palG[q]; d[p4 + 2] = palB[q]; d[p4 + 3] = 255; }
  // dış çizgi: komşu rengin koyusu (koyu tüylerde görev çubuğunda erimesin diye hafif soğuk kenar)
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    const p = y * W + x; if (cl[p] >= 0) continue;
    const nb = x > 0 && cl[p - 1] >= 0 && cl[p - 1] !== KEEP + 6 && cl[p - 1] !== KEEP + 7 ? cl[p - 1]
      : x < W - 1 && cl[p + 1] >= 0 && cl[p + 1] !== KEEP + 6 && cl[p + 1] !== KEEP + 7 ? cl[p + 1]
      : y > 0 && cl[p - W] >= 0 && cl[p - W] !== KEEP + 6 && cl[p - W] !== KEEP + 7 ? cl[p - W]
      : y < W - 1 && cl[p + W] >= 0 && cl[p + W] !== KEEP + 6 && cl[p + W] !== KEEP + 7 ? cl[p + W] : -1;
    if (nb < 0) continue;
    const p4 = p * 4, r = palR[nb], g = palG[nb], b = palB[nb];
    if (r * 0.299 + g * 0.587 + b * 0.114 < 58) {
      d[p4] = 68; d[p4 + 1] = 74; d[p4 + 2] = 84; d[p4 + 3] = 255;
    } else {
      const k = near(r * .42, g * .42, b * .42, false, true);
      d[p4] = palR[k]; d[p4 + 1] = palG[k]; d[p4 + 2] = palB[k]; d[p4 + 3] = 255;
    }
  }
  // zemin temas gölgesi: ayaklar yerdeyken tam genişlik, sıçrayışta yüksekliğe göre küçülüp hafifler
  if (shadow) {
    let minX = W, maxX = -1;
    for (let y = 114; y <= 120; y++) for (let x = 0; x < W; x++) if (cl[y * W + x] >= 0) {
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
    }
    let aCore = 58, aEdge = 28, pad = 2;
    if (maxX < minX) {
      let maxY = 0;
      for (let y = 0; y < 114; y++) for (let x = 0; x < W; x++) if (cl[y * W + x] >= 0) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
      }
      if (maxX >= minX) {
        const h = Math.max(0, 117 - maxY), fadeH = Math.max(.28, 1 - h / 36);
        const cx0 = (minX + maxX) / 2, hw = ((maxX - minX) / 2) * Math.max(.42, 1 - h / 48);
        minX = cx0 - hw; maxX = cx0 + hw; pad = 0;
        aCore = Math.round(46 * fadeH); aEdge = Math.round(22 * fadeH);
      }
    }
    if (maxX >= minX) {
      const cx = (minX + maxX) / 2, cy = 117.8, rx = Math.max(8, (maxX - minX) / 2 + pad), ry = 2.1;
      const x0 = Math.max(0, Math.floor(cx - rx)), x1 = Math.min(W - 1, Math.ceil(cx + rx));
      for (let y = 115; y <= 121; y++) for (let x = x0; x <= x1; x++) {
        const p4 = (y * W + x) * 4; if (d[p4 + 3] !== 0) continue;
        const dist = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2;
        if (dist <= 0.52) { d[p4] = 12; d[p4 + 1] = 16; d[p4 + 2] = 24; d[p4 + 3] = aCore; }
        else if (dist <= 1.0) { d[p4] = 12; d[p4 + 1] = 16; d[p4 + 2] = 24; d[p4 + 3] = aEdge; }
      }
    }
  }
  const out = document.createElement('canvas'); out.width = out.height = W;
  out.getContext('2d').putImageData(img, 0, 0);
  return out;
}


const AIR = new Set(['held', 'fall', 'jump']);
function poseFor(anim, t, kitten) {
  const f = POSES[anim](t);
  return kitten ? kittenPose(f, 50, anim === 'held' ? 39 : 88, anim === 'held') : f;
}
function renderFrame(anim, frame, coat = 'kizil', kitten = false) {
  const prev = KITTEN; KITTEN = kitten;
  try { return pixelate(poseFor(anim, frame / ANIMS[anim].frames, kitten), COATS[coat] || DOG_COLORS, !AIR.has(anim)); }
  finally { KITTEN = prev; }
}
function buildSheet(coat = 'kizil', kitten = false) {
  const names = Object.keys(ANIMS), maxF = Math.max(...names.map(k => ANIMS[k].frames));
  const cv = document.createElement('canvas'); cv.width = maxF * CELL; cv.height = names.length * CELL;
  const ctx = cv.getContext('2d');
  names.forEach((an, row) => { for (let i = 0; i < ANIMS[an].frames; i++) ctx.drawImage(renderFrame(an, i, coat, kitten), i * CELL, row * CELL); });
  return cv;
}
function buildThumbs() {
  const coats = Object.keys(COATS);
  const cv = document.createElement('canvas'); cv.width = coats.length * CELL; cv.height = 2 * CELL;
  const ctx = cv.getContext('2d');
  coats.forEach((c, i) => { ctx.drawImage(renderFrame('walk', 0, c, false), i * CELL, 0); ctx.drawImage(renderFrame('walk', 0, c, true), i * CELL, CELL); });
  return cv;
}
// Simge: başın yandan görünüşü (boynuzlarıyla), simge kutusuna sığacak ölçekte
function drawIcon(size = 32, coatName = 'kizil') {
  const cv = document.createElement('canvas'); cv.width = cv.height = size;
  const ctx = cv.getContext('2d'), c = COATS[coatName] || DOG_COLORS;
  BR = Object.assign({}, BREED_BASE, BREED[coatName] || {});
  const fit = { ren: [.69, .48, .80], red: [.73, .46, .78], fallow: [.76, .46, .76], moose: [.74, .50, .64], roe: [.92, .44, .65] }[BR.antler] || [.74, .46, .76];
  const k = size / 32 * fit[0];
  ctx.save();
  ctx.translate(size * fit[1], size * fit[2]); ctx.scale(k, k);
  GLINTS = []; drawHead(ctx, { x: 0, y: 0, rot: .05, eye: 'open' }, c);
  ctx.restore();
  const fur = hex(c.fur);
  if (fur[0] * .299 + fur[1] * .587 + fur[2] * .114 < 68) {
    const id = ctx.getImageData(0, 0, size, size), d = id.data, a = new Uint8Array(size * size);
    for (let i = 0; i < size * size; i++) a[i] = d[i * 4 + 3];
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const i = y * size + x; if (a[i] > 48) continue;
      if ((x > 0 && a[i - 1] > 96) || (x < size - 1 && a[i + 1] > 96) || (y > 0 && a[i - size] > 96) || (y < size - 1 && a[i + size] > 96)) {
        const p = i * 4; d[p] = 76; d[p + 1] = 84; d[p + 2] = 96; d[p + 3] = 225;
      }
    }
    ctx.putImageData(id, 0, 0);
  }
  return cv;
}
function buildIconStrip(size = 32) {
  const coats = Object.keys(COATS);
  const cv = document.createElement('canvas'); cv.width = coats.length * size; cv.height = size;
  const ctx = cv.getContext('2d');
  coats.forEach((c, i) => ctx.drawImage(drawIcon(size, c), i * size, 0));
  return cv;
}
function petJson() {
  const anims = {};
  Object.keys(ANIMS).forEach((k, row) => { anims[k] = Object.assign({ row }, ANIMS[k]); });
  return { id: 'deer', name: { tr: 'Geyik', en: 'Deer' }, logical: 96, feet: [48, GROUND], cell: CELL, kitten: KITTEN_SCALE, coats: Object.keys(COATS), groups: VARIANTS,
    scale: 1.15, anims };   // kedi ve köpekten iri gösterilir (çizim hücreye sığsın diye ölçek ana programda)
}

if (typeof window !== 'undefined') Object.assign(window, { DOG_COLORS, COATS, ANIMS, POSES, drawCat, renderFrame, buildSheet, buildThumbs, buildIconStrip, petJson, drawIcon });
