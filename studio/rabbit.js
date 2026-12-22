// Tavşan maskotu: yandan görünüşlü tavşan; 5 cins (Hollanda Lop, Hollanda cücesi, Aslan başlı, Flaman devi, Hollanda (Dutch)) ve yavru sürümleri.
// studio/dog.js ile aynı 96×96 mantıksal hücre, 32 animasyon ve 128 px piksel-sanatı boru hattı. İskelet tavşana göredir:
// arka bacak kalça → diz (önde) → topuk → uzun ayak tabanı (yerde düz yatar, sıçrarken topuk kalkar), ön bacak kısa ve düz.
// Koordinatlar 96×96 mantıksal hücrededir, tavşan sağa bakar, zemin y=88.

const SHARED = { pupil: '#080404', white: '#ffffff', heart: '#e8475a', eye: '#3c2214', eyeLight: '#8a5a3a', eyeEdge: '#120806', nose: '#c97a80', ear: '#e0a2a2' };
const COATS = {
  // Hollanda Lop: tıknaz gövde, kısa geniş baş, iki yana sarkan kulaklar; turuncu (fawn) renk, krem karın
  lop: Object.assign({ fur: '#d49352', far: '#b07338', stripe: '#9a5f28', cream: '#f6e6cc', line: '#4a2a10', ink: '#241306', shadow: '86,48,16' }, SHARED),
  // Hollanda cücesi (Netherland Dwarf): en küçük cins; yuvarlak gövde, iri baş ve göz, kısa dik kulak; mavi-gri
  cuce: Object.assign({ fur: '#828b96', far: '#6c747f', stripe: '#5b636e', cream: '#d6dae0', line: '#2a2e35', ink: '#14161a', shadow: '38,40,48', hi: [212, 216, 222] }, SHARED),
  // Aslan başlı (Lionhead): başın çevresinde yele, kısa kulak; krem-beyaz
  aslan: Object.assign({ fur: '#e8d6b6', far: '#cdb894', stripe: '#b49a72', cream: '#fbf4e6', line: '#5e4a30', ink: '#2c2216', shadow: '96,78,48' }, SHARED),
  // Flaman devi (Flemish Giant): iri uzun gövde, uzun dik kulak; yaban rengi (agouti) kum grisi
  flaman: Object.assign({ fur: '#8e7a62', far: '#72604a', stripe: '#5a4a38', cream: '#e8dccb', line: '#2e241a', ink: '#17120c', shadow: '56,44,30' }, SHARED),
  // Hollanda (Dutch): siyah arka yarı ve yanaklar, beyaz yakalık-ön gövde-burun bandı, beyaz arka ayak uçları
  dutch: Object.assign({ fur: '#2e2a2a', far: '#211e1e', stripe: '#171515', cream: '#f4f2ee', line: '#0e0c0c', ink: '#060505', shadow: '20,20,24', hi: [200, 206, 220] }, SHARED),
};

const BREED_BASE = { body: 1, head: 1, earL: 11, earW: 3.8, lop: false, mane: 0, dutch: false, ticked: false, foot: 1 };
const BREED = {
  lop:    { body: 1.02, head: 1.08, lop: true, earL: 12, earW: 4.6 },
  cuce:   { body: .88, head: 1.12, earL: 7.6, earW: 3.4 },
  aslan:  { body: .94, head: 1.04, earL: 8.6, earW: 3.6, mane: 1 },
  flaman: { body: 1.14, head: 1.04, earL: 15, earW: 4.6, ticked: true, foot: 1.12 },
  dutch:  { body: .98, head: 1.0, earL: 11.5, earW: 3.9, dutch: true },
};
let BR = BREED_BASE;

// Renk varyantları (<cins>_<renk>, ARBA'nın tanıdığı renklerden): ayar sayfasında cinsin kartına basınca baloncukta açılır
const VARIANTS = {};
function addCoat(id, base, colors, over) {
  COATS[id] = Object.assign({}, COATS[base], colors);
  BREED[id] = Object.assign({}, BREED[base], over);
  (VARIANTS[base] = VARIANTS[base] || [base]).push(id);
}
const REW = { fur: '#f4f2ee', far: '#dcd8d2', stripe: '#cac4bc', cream: '#ffffff', line: '#7a726a', ink: '#3e3a34', shadow: '90,86,80', hi: [255, 252, 246],
  eye: '#c43c4c', eyeLight: '#f2909a', eyeEdge: '#6a1420', ear: '#f0b4b4', nose: '#e0909a' };   // kırmızı gözlü beyaz (albino)
const BLACK = { fur: '#2c2828', far: '#1f1c1c', stripe: '#161414', cream: '#4a4444', line: '#0c0a0a', ink: '#050404', shadow: '20,18,18', hi: [196, 200, 212], ear: '#8a6266', nose: '#6a4a4e' };
const BLUE = { fur: '#6c7078', far: '#585c64', stripe: '#4a4e56', cream: '#8c9098', line: '#24262a', ink: '#121315', shadow: '34,36,40', hi: [206, 212, 224], ear: '#c09498', nose: '#9a7a80' };
const CHOC = { fur: '#5e3f2e', far: '#4a3022', stripe: '#3a2418', cream: '#7e5e4a', line: '#221208', ink: '#100804', shadow: '40,24,14', ear: '#b48080', nose: '#946068' };
const TORT = { fur: '#c9864a', far: '#6e5446', stripe: '#5a4234', cream: '#d8b48c', line: '#3a2414', ink: '#1c1008', shadow: '70,40,16' };   // kaplumbağa: turuncu, yanlar ve uçlar is renginde
const CHESTNUT = { fur: '#8a6244', far: '#6e4c34', stripe: '#54382a', cream: '#e8d8c4', line: '#2e1c10', ink: '#160d06', shadow: '56,36,20' };
// Hollanda Lop
addCoat('lop_siyah', 'lop', BLACK); addCoat('lop_cikolata', 'lop', CHOC); addCoat('lop_mavi', 'lop', BLUE); addCoat('lop_kaplumbaga', 'lop', TORT);
// Hollanda cücesi
addCoat('cuce_beyaz', 'cuce', REW); addCoat('cuce_siyah', 'cuce', BLACK); addCoat('cuce_kestane', 'cuce', CHESTNUT);
addCoat('cuce_samur', 'cuce', { fur: '#7a5a48', far: '#4a3428', stripe: '#3a2820', cream: '#b89880', line: '#24160e', ink: '#120b06', shadow: '44,30,22' });
// Aslan başlı
addCoat('aslan_kaplumbaga', 'aslan', TORT); addCoat('aslan_siyah', 'aslan', BLACK); addCoat('aslan_cikolata', 'aslan', CHOC); addCoat('aslan_beyaz', 'aslan', REW);
// Flaman devi: düz renklerde yaban (agouti) uçlanması olmaz
addCoat('flaman_celik', 'flaman', { fur: '#4e4e54', far: '#3c3c42', stripe: '#2c2c32', cream: '#8a8a92', line: '#18181c', ink: '#0a0a0c', shadow: '30,30,36', hi: [214, 218, 228] });
addCoat('flaman_acikgri', 'flaman', { fur: '#a8a49c', far: '#8c887f', stripe: '#6e6a62', cream: '#ece8e2', line: '#3a3833', ink: '#1c1b18', shadow: '66,64,60', hi: [236, 236, 240] });
addCoat('flaman_acikkahve', 'flaman', { fur: '#d2a868', far: '#b48a50', stripe: '#98703c', cream: '#f4e6cc', line: '#4e3618', ink: '#26190a', shadow: '90,62,24' }, { ticked: false });
addCoat('flaman_siyah', 'flaman', BLACK, { ticked: false }); addCoat('flaman_mavi', 'flaman', BLUE, { ticked: false }); addCoat('flaman_beyaz', 'flaman', REW, { ticked: false });
// Hollanda (Dutch): renkli kısım değişir, beyaz desen aynı kalır
addCoat('dutch_mavi', 'dutch', Object.assign({}, BLUE, { cream: '#f4f2ee' }));
addCoat('dutch_cikolata', 'dutch', Object.assign({}, CHOC, { cream: '#f4f2ee' }));
addCoat('dutch_kaplumbaga', 'dutch', Object.assign({}, TORT, { cream: '#f4f2ee' }));
addCoat('dutch_gri', 'dutch', { fur: '#7c6c5a', far: '#625444', stripe: '#4a3e32', cream: '#f4f2ee', line: '#2a2018', ink: '#14100c', shadow: '48,40,30', hi: [236, 228, 214] });
addCoat('dutch_celik', 'dutch', { fur: '#46464c', far: '#36363c', stripe: '#28282e', cream: '#f4f2ee', line: '#141418', ink: '#08080a', shadow: '26,26,30', hi: [210, 214, 226] });

let KITTEN = false;
const KITTEN_SCALE = .66;
const KIT = { head: 1.25, ear: .8, sx: .84, sy: .9 };
const mixHex = (a, b, k) => '#' + [1, 3, 5].map(i => Math.round(lerp(parseInt(a.slice(i, i + 2), 16), parseInt(b.slice(i, i + 2), 16), k)).toString(16).padStart(2, '0')).join('');
function kitColors(c) { return Object.assign({}, c, { fur: mixHex(c.fur, c.cream, .08) }); }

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
  if (f.bowl) g.bowl = Object.assign({}, f.bowl, { x: Math.min(82, f.bowl.x - 1), y: GROUND });
  if (held && g.head) g.head.y += 3;
  return g;
}

const DOG_COLORS = COATS.lop;
const fade = hex => `rgba(${parseInt(hex.slice(1, 3), 16)},${parseInt(hex.slice(3, 5), 16)},${parseInt(hex.slice(5, 7), 16)},0)`;
let SHADOW = DOG_COLORS.shadow;
const GROUND = 88;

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

// ---- Bacaklar ----
const LEG = { hum: 6.2, fore: 7.2, wrist: 2.4, femur: 9.6, tibia: 11.8, foot: 11.2 };
// Ön: omuz → dirsek (geride) → bilek → pati. f: bükülme, up: pati açısı
function frontLeg(sh, p) {
  const a = (p.f || 0) * 1.3, paw = P(p.x, p.y - 2.1), wrist = add(paw, rot(P(-1.0, -LEG.wrist), (p.up || 0) + a));
  const el = ik(sh, wrist, LEG.hum, LEG.fore, 1);
  return { pts: [sh, el, wrist], paw, up: (p.up || 0) + a, hind: false };
}
// Arka: p ayak parmak ucu; ayak tabanı geriye topuğa uzanır (up: 0 yerde düz, + topuk kalkık, − parmaklar yukarı)
function hindLeg(hp, p) {
  const L = LEG.foot * BR.foot, toe = P(p.x, p.y - 2.3), heel = add(toe, rot(P(-L, -.2), p.up || 0));
  const kn = ik(hp, heel, LEG.femur, LEG.tibia, -1);
  return { pts: [hp, kn, heel, toe], up: p.up || 0, hind: true };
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
  if (near && except) return rootFaded(ctx, L.pts[0], L.hind ? 6 : 4.5, L.hind ? 12 : 9, except, cx => drawLegRaw(cx, L, near, c, except));
  drawLegRaw(ctx, L, near, c, except);
}
function drawLegRaw(ctx, L, near, c, except) {
  const Q = L.pts, at = (a, b, k) => add(a, mul(sub(b, a), k)), k = BR.body;
  // arka bacak: kalın kaslı uyluk (oturuşta "but"), incelen baldır, ince topuk, uzun yassı ayak tabanı; ön bacak ince ve kısa
  const prof = L.hind
    ? [[Q[0], 9.6 * k], [at(Q[0], Q[1], .5), 8.2 * k], [Q[1], 5.2 * k], [at(Q[1], Q[2], .5), 3.3], [Q[2], 2.4], [at(Q[2], Q[3], .45), 2.5], [Q[3], 2.1]]
    : [[Q[0], 4.4 * k], [Q[1], 2.9], [at(Q[1], Q[2], .5), 2.2], [Q[2], 2.0], [L.paw, 2.0]];
  const end = L.hind ? Q[3] : L.paw;
  const build = o => {
    const n = prof.length, left = [], right = [];
    prof.forEach(([q, w], i) => {
      const d = norm(sub(prof[Math.min(n - 1, i + 1)][0], prof[Math.max(0, i - 1)][0])), nn = P(-d.y, d.x);
      left.push(add(q, mul(nn, w + o))); right.push(add(q, mul(nn, -(w + o))));
    });
    let loop = [...left, ...right.reverse()], area = 0;
    loop.forEach((q, i) => { const r = loop[(i + 1) % loop.length]; area += q.x * r.y - r.x * q.y; });
    if (area < 0) loop = loop.reverse();
    spline(ctx, loop, true);
    const dir = norm(sub(end, prof[n - 2][0])), ang = Math.atan2(dir.y, dir.x), rx = (L.hind ? 3.4 : 2.7) + o, ry = (L.hind ? 2.3 : 2.1) + o;
    const tip = add(end, mul(dir, L.hind ? .6 : .9));
    ctx.moveTo(tip.x + rx * Math.cos(ang), tip.y + rx * Math.sin(ang)); ctx.ellipse(tip.x, tip.y, rx, ry, ang, 0, 2 * Math.PI);
  };
  const white = BR.dutch && (!L.hind);
  solid(ctx, build, white ? (near ? c.cream : mixHex(c.cream, c.far, .25)) : (near ? c.fur : c.far), c, .9, except);
  ctx.save(); ctx.beginPath(); build(0); ctx.clip();
  // ayak tabanı/pati açık (Dutch: arka ayak uçları beyaz "stop")
  const from = L.hind ? at(Q[2], Q[3], BR.dutch ? .2 : .55) : Q[2], g = ctx.createLinearGradient(from.x, from.y, end.x, end.y);
  const pc = BR.dutch ? c.cream : mixHex(c.cream, c.fur, .35);
  g.addColorStop(0, fade(pc)); g.addColorStop(.6, pc); g.addColorStop(1, pc); ctx.globalAlpha = near ? 1 : .7; ctx.fillStyle = g; ctx.beginPath(); capsule(ctx, from, 4.5, add(end, mul(norm(sub(end, from)), 2)), 4.5); ctx.fill(); ctx.globalAlpha = 1;   // yalnız ayak bölgesi, uyluğa taşmaz
  ctx.restore();
}

// ---- Gövde ----
function bodyShape(f) {
  const d = norm(sub(f.sho, f.hip)), up = P(d.y, -d.x), L = len(sub(f.sho, f.hip)), arch = f.arch || 0;
  const at = (t, extra = 0) => add(add(f.hip, mul(d, L * t)), mul(up, extra + Math.sin(Math.max(0, Math.min(1, (t + .1) / 1.2)) * Math.PI) * arch));
  const upright = Math.max(0, -d.y);
  // tavşan gövdesi: arkada iri yuvarlak sağrı, öne doğru incelen sırt, kısa boyun
  const spine = [
    [-.36, 10.8, 9.0],   // sağrıdan kuyruğa yuvarlak geçiş (köşe olmasın)
    [-.2, 13.6, 11.6],
    [.25, 13.2, 12.2 - upright * 1.5],
    [.65, 11.9, 11.2 - upright * 2.2],
    [1.0, 9.5, 9.8 - upright * 1.6],
    [1.24, 6.6, 7.0 - upright * .8],
  ];
  const k = BR.body * (f.stretch || 1);
  spine.forEach(r => { r[1] *= BR.body; r[2] *= BR.body; });
  const floor = p => p.y > GROUND - .5 ? P(p.x, GROUND - .5) : p;
  const top = spine.map(([t, rt]) => at(t, rt)), bot = spine.map(([t, , rb]) => floor(at(t, -rb)));
  // öne eğik gövdede (koşu) sağrı dik duvar gibi kesilmesin: top[0] ile bot[0] arasından yumuşak yuvarlanır
  const backMid = mul(add(top[0], bot[0]), .5);
  const rump = floor(add(backMid, add(mul(d, -(4.6 - upright * 2.2) * BR.body), mul(up, 1.4 * BR.body)))), front = add(at(1.32), mul(d, 2.6));
  return { pts: [rump, ...top, front, ...bot.reverse()], d, up, at, top, back: spine[1][1], upright, len: L };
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
  // açık karın ve göğüs, koyu sırt (yaban renginde belirgin)
  const belly = B.at(.6, -11 * BR.body);
  ctx.save(); ctx.translate(belly.x, belly.y); ctx.rotate(ang); ctx.scale(2.0, .7);
  let g = ctx.createRadialGradient(0, 0, 1, 0, 0, 12); g.addColorStop(0, c.cream); g.addColorStop(.4, c.cream); g.addColorStop(1, fade(c.cream));
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 12, 0, 2 * Math.PI); ctx.fill(); ctx.restore();
  const back = B.at(.4, 11 * BR.body);
  ctx.save(); ctx.translate(back.x, back.y); ctx.rotate(ang); ctx.scale(2.0, .6);
  g = ctx.createRadialGradient(0, 0, 1, 0, 0, 12); g.addColorStop(0, c.stripe); g.addColorStop(1, fade(c.stripe));
  ctx.globalAlpha = BR.ticked ? .7 : .4; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 12, 0, 2 * Math.PI); ctx.fill(); ctx.globalAlpha = 1; ctx.restore();
  // yaban rengi (agouti) kıl dokusu: yumuşak ince tüy çizgileri (sert kare noktalar yerine)
  if (BR.ticked) {
    ctx.save(); ctx.globalAlpha = .28;
    for (let i = 0; i < 28; i++) {
      const p = B.at(-.12 + hash(i, 1) * 1.22, (hash(i, 2) - .12) * 11 * BR.body);
      ctx.fillStyle = i % 3 ? c.stripe : mixHex(c.fur, c.cream, .4);
      ctx.beginPath(); ctx.ellipse(p.x, p.y, 1.7, .65, ang + (hash(i, 3) - .5) * .25, 0, 2 * Math.PI); ctx.fill();
    }
    ctx.restore();
  }
  // Dutch: ön gövde (yakalık) beyaz, sınır gövdeye dik düz bir çizgi
  if (BR.dutch) {
    const o = B.at(.78), n = B.d; ctx.save(); ctx.translate(o.x, o.y); ctx.rotate(Math.atan2(n.y, n.x) + .15);
    ctx.fillStyle = c.cream; ctx.fillRect(0, -40, 40, 80); ctx.restore();
  }
  ctx.restore();
}

// ---- Baş ----
const headScale = () => BR.head * (KITTEN ? KIT.head : 1);
function headPt(h, x, y) { const s = headScale(); return add(P(h.x, h.y), rot(P((h.flip ? -x : x) * s, y * s), h.rot || 0)); }
function drawNeck(ctx, f, B, c, except) {
  const h = f.head, root = B.at(1.02, 1.5), end = headPt(h, -4.6, 2.2), r0 = 7.6 * BR.body, r1 = 5.6 * BR.head;
  const build = o => capsule(ctx, root, r0 + o, end, r1 + o);
  solid(ctx, build, BR.dutch ? c.cream : c.fur, c, .9, except);
  if (!BR.dutch) { ctx.save(); ctx.beginPath(); build(0); ctx.clip(); const lo = add(lerp2(root, end, .5), P(1, 4)), g = ctx.createRadialGradient(lo.x, lo.y, .5, lo.x, lo.y, 7); g.addColorStop(0, mixHex(c.cream, c.fur, .3)); g.addColorStop(1, fade(c.fur)); ctx.fillStyle = g; ctx.fillRect(lo.x - 8, lo.y - 8, 16, 16); ctx.restore(); }
}
const lerp2 = (a, b, k) => P(lerp(a.x, b.x, k), lerp(a.y, b.y, k));

function headBuild(ctx, o, h) {
  const mo = h.mouth || 0;
  ctx.beginPath();
  ctx.moveTo(-7.0 - o, .6);
  ctx.bezierCurveTo(-7.2 - o, -4.6 - o, -3.4, -7.4 - o, 1.2, -7.0 - o);                 // tepe (yuvarlak kafatası)
  ctx.bezierCurveTo(5.0 + o, -6.6 - o, 7.6 + o, -3.6, 9.0 + o, -.8);                    // alın ve burun sırtı (kısa, kemerli)
  ctx.bezierCurveTo(10.0 + o, .6, 9.8 + o, 2.4 + o, 8.6 + o, 3.0 + o);                  // burun ucu ve üst dudak
  ctx.bezierCurveTo(8.0 + o, 4.2 + mo * 2 + o, 6.4, 5.0 + mo * 2.4 + o, 4.4, 5.2 + mo * 1.6 + o);  // çene
  ctx.bezierCurveTo(1.4, 7.6 + o, -3.6, 7.6 + o, -6.0 - o, 4.6 + o);                    // dolgun yanak
  ctx.bezierCurveTo(-6.8 - o, 3.6, -7.0 - o, 2.2, -7.0 - o, .6);
  ctx.closePath();
}
// Dik kulak: uzun, ucu yuvarlak, içi pembe; lop kulak başın yanından sarkar
function bunnyEar(ctx, x, y, r, fill, c, inner, lop) {
  const L = BR.earL * (KITTEN ? KIT.ear : 1), W = BR.earW;
  ctx.save(); ctx.translate(x, y); ctx.rotate(r);
  const build = o => {
    ctx.beginPath(); ctx.moveTo(-W * .45 - o, .6 + o);
    ctx.bezierCurveTo(-W * .75 - o, -L * .35, -W * .7 - o, -L * .85 - o, -.2, -L - o);
    ctx.bezierCurveTo(W * .65 + o, -L * .85 - o, W * .7 + o, -L * .35, W * .45 + o, .6 + o); ctx.closePath();
  };
  solid(ctx, build, fill, c, inner ? .6 : .4);
  if (inner && !lop) { ctx.beginPath(); ctx.moveTo(-W * .18, -L * .12); ctx.bezierCurveTo(-W * .38, -L * .4, -W * .3, -L * .78, -.1, -L * .86); ctx.bezierCurveTo(W * .3, -L * .76, W * .35, -L * .4, W * .2, -L * .12); ctx.closePath();
    ctx.fillStyle = BR.dutch ? mixHex(c.ear, c.fur, .55) : c.ear; ctx.fill(); }
  if (inner && lop) { ctx.save(); ctx.beginPath(); build(0); ctx.clip(); const g = ctx.createLinearGradient(0, 0, 0, -L); g.addColorStop(0, fade(c.stripe)); g.addColorStop(1, c.stripe); ctx.globalAlpha = .5; ctx.fillStyle = g; ctx.fillRect(-10, -L - 2, 20, L + 4); ctx.restore(); }
  ctx.restore();
}

function drawHead(ctx, h, c) {
  ctx.save();
  ctx.translate(h.x, h.y); ctx.rotate(h.rot || 0); ctx.scale(headScale(), headScale());
  if (h.flip) ctx.scale(-1, 1);
  const mo = h.mouth || 0, flat = h.ears === 'flat' ? 1 : 0, held = h.ears === 'held' ? 1 : 0, fwd = h.ears === 'fwd' ? 1 : 0, tw = h.earTwitch || 0;
  const lop = BR.lop;
  const earR = lop ? 3.02 - flat * .12 + tw * .1 : -.32 - flat * 1.05 - held * .55 + fwd * .22;
  // uzak kulak (başın arkasında)
  if (lop) bunnyEar(ctx, -4.6, -4.6, earR + .12, c.far, c, false, true);
  else bunnyEar(ctx, -1.6, -6.0, earR + .2 + tw * .4, BR.dutch ? c.far : c.far, c, false, false);
  // aslan başlı: başın arkasında ve çenede yumuşak kabarık yele
  if (BR.mane) {
    const puffs = [];
    for (let i = 0; i < 12; i++) {
      const a = -2.2 + i * .34, rad = 6.0 + (i % 2) * .7;
      puffs.push([P(-1.5 + Math.cos(a + Math.PI) * rad, 1.2 + Math.sin(a + Math.PI) * (rad + .4)), (2.45 + hash(i, 5) * 1.05) * BR.mane]);
    }
    solid(ctx, o => { for (const [p, r] of puffs) { ctx.moveTo(p.x + r + o, p.y); ctx.arc(p.x, p.y, r + o, 0, 2 * Math.PI); } }, mixHex(c.fur, c.cream, .32), c, .55);
  }
  const build = o => headBuild(ctx, o, h);
  solid(ctx, build, c.fur, c, .9);
  ctx.save(); ctx.beginPath(); build(0); ctx.clip();
  const grad = (x, y, r0, r, col, hold = .55, a = 1) => { const g = ctx.createRadialGradient(x, y, r0, x, y, r); g.addColorStop(0, col); g.addColorStop(hold, col); g.addColorStop(1, fade(col)); ctx.globalAlpha = a; ctx.fillStyle = g; ctx.fillRect(x - r, y - r, 2 * r, 2 * r); ctx.globalAlpha = 1; };
  grad(6.4, 3.6, 1, 4.6, c.cream, .35, .9);           // ağız ve çene açık
  grad(1.2, -1.8, 1.6, 4.2, c.cream, .25, .5);        // göz çevresi
  if (BR.dutch) {                                     // beyaz burun bandı (blaze): burundan alına uzanan kama
    ctx.beginPath(); ctx.moveTo(10.5, 3); ctx.lineTo(10.5, -1.4); ctx.quadraticCurveTo(6.0, -4.2, 3.6, -7.6); ctx.lineTo(5.6, -7.6); ctx.quadraticCurveTo(7.6, -3.6, 10.5, -1.4);
    ctx.lineTo(10.5, 8); ctx.lineTo(1, 8); ctx.quadraticCurveTo(4.6, 4.2, 4.6, 1.4); ctx.quadraticCurveTo(4.8, -2, 3.6, -7.6); ctx.closePath(); ctx.fillStyle = c.cream; ctx.fill();
  }
  ctx.restore();
  // göz: iri, yuvarlak, koyu; üstte parlak nokta
  const ex = 1.4, ey = -1.6;
  if (h.eye === 'closed' || h.eye === 'happy') {
    ctx.strokeStyle = c.ink; ctx.lineWidth = 1.2; ctx.lineCap = 'round'; ctx.beginPath();
    if (h.eye === 'closed') { ctx.moveTo(ex - 2.4, ey); ctx.quadraticCurveTo(ex, ey + 1.4, ex + 2.4, ey - .2); }
    else { ctx.moveTo(ex - 2.2, ey + .8); ctx.quadraticCurveTo(ex, ey - 1.7, ex + 2.2, ey + .6); }
    ctx.stroke();
  } else {
    const half = h.eye === 'half', r = (h.eye === 'wide' ? 2.6 : 2.35) * (KITTEN ? 1.08 : 1);
    if (half) { ctx.save(); ctx.beginPath(); ctx.rect(ex - 4, ey - .1, 8, 6); ctx.clip(); }
    ctx.beginPath(); ctx.ellipse(ex, ey, r * 1.0, r * .95, 0, 0, 2 * Math.PI); ctx.fillStyle = c.eyeEdge; ctx.fill();
    ctx.beginPath(); ctx.ellipse(ex, ey, r * .88, r * .84, 0, 0, 2 * Math.PI); ctx.fillStyle = c.eye; ctx.fill();
    ctx.beginPath(); ctx.ellipse(ex + .25, ey + .1, r * .56, r * .54, 0, 0, 2 * Math.PI); ctx.fillStyle = c.pupil; ctx.fill();
    if (half) { ctx.restore(); ctx.strokeStyle = c.ink; ctx.lineWidth = 1.1; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(ex - 2.6, ey - .1); ctx.quadraticCurveTo(ex, ey + .7, ex + 2.6, ey - .2); ctx.stroke(); }
    else { const m = ctx.getTransform(); GLINTS.push([m.a * (ex + .8) + m.c * (ey - .9) + m.e, m.b * (ex + .8) + m.d * (ey - .9) + m.f]); }
  }
  // pembe burun (seğirir) ve Y ağız çizgisi
  const tw2 = h.twitch || 0;
  ctx.beginPath(); ctx.ellipse(9.0, -.2 + tw2 * .35, 1.15, .95 - tw2 * .15, .5, 0, 2 * Math.PI); ctx.fillStyle = c.nose; ctx.fill();
  ctx.strokeStyle = mixHex(c.line, c.cream, .3); ctx.lineWidth = .55; ctx.beginPath(); ctx.moveTo(8.9, .7); ctx.lineTo(8.6, 2.2); ctx.quadraticCurveTo(7.9, 3.0, 7.2, 2.6); ctx.stroke();
  if (mo > .05) { ctx.beginPath(); ctx.ellipse(7.4, 3.8 + mo, 1.2 * mo + .5, 1.2 * mo + .4, 0, 0, 2 * Math.PI); ctx.fillStyle = '#5a1e26'; ctx.fill();
    ctx.fillStyle = '#f6f2ea'; ctx.fillRect(7.9, 2.9, .9, 1.1 + mo * .4); }   // ön dişler
  if (h.tongue) { ctx.beginPath(); ctx.ellipse(8.0, 4.2, 1.1, .8, .2, 0, 2 * Math.PI); ctx.fillStyle = '#e07e8a'; ctx.fill(); }
  // yakın kulak
  if (lop) bunnyEar(ctx, -3.1, -5.6, earR + tw * .15, mixHex(c.fur, c.stripe, .15), c, true, true);
  else bunnyEar(ctx, -3.4, -5.4, earR + tw, c.fur, c, true, false);
  ctx.restore();
}

function drawTail(ctx, B, t, c) {
  const up = (t && t.up) || 0, p = B.at(-.36 - up * .05, B.back * (.35 + up * .3)), r = 3.6 * BR.body * (KITTEN ? .9 : 1);
  solid(ctx, o => { ctx.moveTo(p.x + r + o, p.y); ctx.arc(p.x, p.y, r + o, 0, 2 * Math.PI); }, up > .3 ? c.cream : (BR.dutch ? c.fur : mixHex(c.fur, c.cream, .35)), c, .6);
  if (up <= .3) { ctx.save(); ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 2 * Math.PI); ctx.clip(); ctx.beginPath(); ctx.arc(p.x - 1, p.y + 1.6, r * .8, 0, 2 * Math.PI); ctx.fillStyle = c.cream; ctx.fill(); ctx.restore(); }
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
  if (KITTEN) { BR.body *= .96; BR.mane *= .6; c = kitColors(c); }
  ctx.save();
  if (f.bowl) bowl(ctx, f.bowl);
  if (f.flipY) { ctx.translate(0, f.flipY.cy); ctx.scale(1, f.flipY.s); ctx.translate(0, -f.flipY.cy); }
  const B = bodyShape(f), legs = f.paws || {};
  const sh = f.shoJoint || B.at(1, -2), hp = f.hipJoint || B.at(.12, -1);
  const shF = add(sh, mul(B.d, -1.6)), hpF = add(hp, mul(B.d, -2.4));
  const m = B.at(.5), inner = B.pts.map(p => add(p, mul(norm(sub(m, p)), 1.6))), inBody = cx => spline(cx, inner, true);
  if (legs.hf) drawLeg(ctx, hindLeg(hpF, legs.hf), false, c);
  if (legs.ff) drawLeg(ctx, frontLeg(shF, legs.ff), false, c);
  drawBody(ctx, f, c, B);
  drawTail(ctx, B, f.tail, c);
  if (legs.hn) drawLeg(ctx, hindLeg(hp, legs.hn), true, c, inBody);
  drawNeck(ctx, f, B, c, inBody);
  if (legs.fn && !f.frontOverHead) drawLeg(ctx, frontLeg(sh, legs.fn), true, c, inBody);
  drawHead(ctx, f.head, c);
  if (legs.fn && f.frontOverHead) drawLeg(ctx, frontLeg(sh, legs.fn), true, c);
  if (f.itchLeg) drawLeg(ctx, hindLeg(f.itchLeg.root, f.itchLeg.paw), true, c);
  ctx.restore();
  if (f.dirt) f.dirt.forEach(d => { ctx.globalAlpha = d.a; ctx.beginPath(); ctx.ellipse(d.x, d.y, d.r * 1.2, d.r, 0, 0, 2 * Math.PI); ctx.fillStyle = '#7a5a3a'; ctx.fill(); });
  ctx.globalAlpha = 1;
  if (f.heart) heart(ctx, f.heart.x, f.heart.y, f.heart.s, f.heart.a, c);
  if (f.zees) f.zees.forEach(z => zee(ctx, z.x, z.y, z.s, z.a, c));
}

// ---- 32 animasyon pozu ----
const fp = (x, y, f = 0, up = 0) => ({ x, y, f, up });
const HOP = 13, DUTY = .55, TRAIL_HOP = 7;
const mixP = (a, b, k) => fp(lerp(a.x, b.x, k), lerp(a.y, b.y, k), lerp(a.f, b.f, k), lerp(a.up, b.up, k));
function stepPaw(cx, ph, stride = HOP, lift = 4, heel = 0) {
  ph = ((ph % 1) + 1) % 1;
  if (ph < DUTY) { const u = ph / DUTY; return fp(cx + stride * (.5 - u), GROUND, 0, heel * Math.max(0, u - .6) * 2.5); }
  const u = (ph - DUTY) / (1 - DUTY);
  return fp(cx + stride * (-.5 + ease(u)), GROUND - Math.sin(u * Math.PI) * lift, Math.sin(u * Math.PI) * .6, heel ? -Math.sin(u * Math.PI) * .25 : Math.sin(u * Math.PI) * .3);
}
const HEAD = { x: 69, y: 62 };
// Çömelme: arka ayak tabanları yerde, ön patiler dik, sağrı yüksek
const crouch = o => Object.assign({
  hip: P(38, 71), sho: P(58, 74),
  head: { x: HEAD.x, y: HEAD.y, rot: 0, eye: 'open' },
  paws: { hn: fp(51, GROUND), hf: fp(48, GROUND), fn: fp(62, GROUND), ff: fp(59, GROUND) },
  tail: { up: 0 },
}, o);
// Somun (loaf): patiler altta, gövde yere yakın, yumuşak top
const loafBase = o => Object.assign({
  hip: P(39, 75), sho: P(58, 78), hipJoint: P(43, 79), shoJoint: P(58, 82),
  head: { x: 68, y: 68, rot: .08, eye: 'half' },
  paws: { hn: fp(52, GROUND), hf: fp(49, GROUND), fn: fp(63, GROUND, .6, .3), ff: fp(60, GROUND, .6, .3) },
  tail: { up: 0 },
}, o);
// Dik oturuş (periskop): arka bacaklar üstünde dik gövde, ön patiler göğüste
const upright = o => Object.assign({
  hip: P(42, 76), sho: P(50, 52), hipJoint: P(43, 76), shoJoint: P(52, 56),
  head: { x: 58, y: 42, rot: -.05, eye: 'open', ears: 'fwd' },
  paws: { hn: fp(56, GROUND), hf: fp(53, GROUND), fn: fp(58, 64, .7, -1.2), ff: fp(56, 65, .7, -1.2) },
  tail: { up: 0 },
}, o);
const zeesAt = (t, x, y) => [0, 1, 2].map(i => { const u = (t + i / 3) % 1; return { x: x + u * 10, y: y - u * 26, s: .55 + u * .6, a: Math.min(1, (1 - u) * 2.2) }; });
const twitch = t => Math.max(0, Math.sin(t * 2 * Math.PI * 4)) > .7 ? 1 : 0;

// tutulma: bütün pozu tutuş noktası çevresinde sarkaç gibi döndürür (ağırlık hissi)
function swingPose(f, pv, ang) {
  const r = p => add(pv, rot(sub(p, pv), ang));
  ['hip', 'sho', 'shoJoint', 'hipJoint'].forEach(k => { if (f[k]) f[k] = r(f[k]); });
  const h = r(P(f.head.x, f.head.y)); f.head.x = h.x; f.head.y = h.y; f.head.rot = (f.head.rot || 0) + ang;
  Object.keys(f.paws).forEach(k => { const p = f.paws[k], q = r(p); f.paws[k] = fp(q.x, q.y, p.f, (p.up || 0) + ang); });
  return f;
}
const POSES = {
  stand(t) {
    const b = Math.sin(t * 2 * Math.PI), blink = t > .72 && t < .8, tw = t > .3 && t < .42 ? Math.sin((t - .3) / .12 * Math.PI) * .3 : 0;
    return crouch({ hip: P(38, 71 - b * .3), sho: P(58, 74 - b * .3), head: { x: HEAD.x, y: HEAD.y - b * .3, rot: b * .02, eye: blink ? 'closed' : 'open', earTwitch: tw, twitch: twitch(t) } });
  },
  walk(t) {
    // yavaş sekme: arka ayaklar iter, gövde öne uzanıp havalanır, ön patiler önde yere iner;
    // kısa bir an dört ayak da havadadır; sonra arka ayaklar ön patilerin arkasına toplanır, sırt belirgin kamburlaşır
    const ph = ((t % 1) + 1) % 1, rise = ph > .5 && ph < .95 ? Math.sin((ph - .5) / .45 * Math.PI) : 0, gat = ph < .4 ? Math.sin(ph / .4 * Math.PI) : 0;
    return { hip: P(38 + gat * 2 - rise * 1.5, 71 - rise * 5.5 + gat * .6), sho: P(58 - gat * 1 + rise * 2.5, 74 - rise * 4.5 + gat * .8), arch: gat * 2.4 - rise * .9,
      head: { x: HEAD.x - gat * .8 + rise * 2.6, y: HEAD.y - rise * 4.5 + gat * 1.2, rot: -rise * .08 + gat * .06, eye: 'open', ears: rise > .5 ? 'fwd' : undefined, earTwitch: rise * .2, twitch: twitch(t) },
      paws: { hn: stepPaw(46, t + .65, HOP, 5, 1), hf: stepPaw(43, t + .68, HOP, 5, 1), fn: stepPaw(63, t, HOP, 5), ff: stepPaw(60, t + .04, HOP, 5) }, tail: { up: rise * .5 } };
  },
  run(t) {
    // dörtnal sıçrayış: arka ayaklar ön patilerin önüne geçerek yere vurur, sonra gövde uzanıp havada süzülür
    const K = [
      [P(36, 64), P(62, 66), [30, 80, 0, 1.3], [33, 82, 0, 1.2], [74, 80, .3, -.5], [71, 82, .3, -.4], -1],
      [P(38, 66), P(62, 70), [38, 78, 0, .6], [41, 80, 0, .6], [68, 88, 0, 0], [65, 86, .3, 0], 1],
      [P(42, 67), P(60, 73), [52, 82, 0, -.2], [55, 84, 0, -.2], [62, 88, 0, .2], [60, 88, 0, .3], 3],
      [P(44, 68), P(60, 72), [62, 88, 0, 0], [66, 88, 0, 0], [56, 84, .5, .5], [59, 86, .4, .5], 4],
      [P(41, 67), P(61, 68), [56, 88, 0, .4], [60, 88, 0, .5], [64, 80, .6, .2], [66, 82, .5, .1], 2],
      [P(38, 65), P(62, 65), [44, 86, 0, 1.0], [48, 88, 0, 1.0], [72, 78, .3, -.4], [70, 80, .3, -.3], 0],
      [P(36, 64), P(62, 64), [34, 82, 0, 1.3], [37, 84, 0, 1.25], [76, 78, .2, -.6], [73, 80, .2, -.5], -1],
      [P(35, 63), P(62, 64), [28, 80, 0, 1.4], [31, 82, 0, 1.35], [77, 79, .25, -.6], [74, 81, .25, -.5], -1.5],
    ];
    const k = K[Math.round(t * 8) % 8], q = a => fp(a[0], a[1], a[2], a[3]);
    return { hip: k[0], sho: k[1], arch: k[6], head: { x: k[1].x + 9.5, y: k[1].y - 9, rot: .12, eye: 'open', ears: 'flat' },
      paws: { hn: q(k[2]), hf: q(k[3]), fn: q(k[4]), ff: q(k[5]) }, tail: { up: .8 } };
  },
  sit(t) {
    // oturma: ön patiler göğsün altına toplanır (somun duruşu) ama baş dik, gözler açık, kulaklar uyanık
    const br = Math.sin(t * 2 * Math.PI), blink = t > .7 && t < .78;
    return loafBase({ hip: P(39, 74.5 - br * .2), sho: P(58, 77 - br * .2),
      head: { x: 69, y: 64 - br * .25, rot: 0, eye: blink ? 'closed' : 'open', twitch: twitch(t * .5) } });
  },
  groom(t) {
    // dik oturup ön patilerle yüzünü yıkar
    const k = Math.sin(t * 4 * Math.PI), f = upright({});
    f.head = { x: 57, y: 44 + k * .8, rot: .25 + k * .06, eye: 'closed', ears: 'held', twitch: 1 };
    f.paws.fn = fp(64 + k * 1.2, 52 + k * 2.2, .9, -1.5); f.paws.ff = fp(62 - k * 1.2, 53 - k * 2.2, .9, -1.5); f.frontOverHead = true;
    return f;
  },
  stretch(t) {
    const k = t < .3 ? ease(t / .3) : t < .75 ? 1 : 1 - ease((t - .75) / .25);
    return crouch({ hip: P(lerp(38, 33, k), lerp(71, 70, k)), sho: P(lerp(58, 64, k), lerp(74, 79, k)), arch: lerp(0, -2.5, k),
      head: { x: lerp(HEAD.x, 77, k), y: lerp(HEAD.y, 72, k), rot: lerp(0, .1, k), eye: k > .5 ? 'closed' : 'open', ears: k > .5 ? 'flat' : undefined, mouth: k > .6 ? .6 : 0 },
      paws: { hn: fp(lerp(51, 44, k), GROUND, 0, -k * .1), hf: fp(lerp(48, 41, k), GROUND), fn: fp(lerp(62, 78, k), GROUND), ff: fp(lerp(59, 75, k), GROUND) } });
  },
  sleep(t) {
    const br = Math.sin(t * 2 * Math.PI);
    return loafBase({ hip: P(39, 75.5 - br * .2), sho: P(58, 78.5 - br * .2), head: { x: 68, y: 70 - br * .2, rot: .12, eye: 'closed', ears: 'flat' }, zees: zeesAt(t, 74, 54) });
  },
  purr(t) {
    // sevilince "diş mırlaması": gözler kısık, baş hafif eğik, kalp
    const f = loafBase({ head: { x: 68, y: 68, rot: .1 + Math.sin(t * 4 * Math.PI) * .04, eye: 'happy', ears: 'flat' } });
    const hs = t < .72 ? 1 + t * .28 : Math.max(0, 1.2 * (1 - (t - .72) / .28));
    if (hs > .22) f.heart = { x: 76 + Math.sin(t * 6) * 2, y: 44 - t * 14, s: hs, a: 1 };
    return f;
  },
  held(t) {
    // enseden/omuzdan tutulmuş: Brain.cs'in sarkaç açısına göre çerçeve seçimiyle uyumlu (orta kare d=0)
    const d = (Math.round(t * 9) - 4) / 4, a = d * .24;
    const f = { hip: P(46 - d * 1.1, 60), sho: P(51, 38), arch: 2.0, shoJoint: P(51, 42), hipJoint: P(47 - d * 1.1, 60),
      head: { x: 57, y: 27, rot: .08 - a * .08, eye: 'wide', ears: 'held', earTwitch: -d * .5 },
      paws: { ff: fp(59 - d * 1.5, 54, .3, -.5), fn: fp(57 - d * 1.8, 56, .3, -.5),
        hf: fp(50 - d * 3.0, 79, 0, 1.05 - d * .15), hn: fp(54 - d * 3.5, 81, 0, 1.0 - d * .15) },
      tail: { up: Math.abs(d) * .35 } };
    return swingPose(f, P(50, 38), a);
  },
  fall(t) {
    const k = Math.sin(t * 2 * Math.PI);
    return { hip: P(38, 62), sho: P(60, 63), arch: 1, head: { x: 70, y: 52, rot: .1, eye: 'wide', ears: 'flat' },
      paws: { hn: fp(40 + k * .4, 84, 0, .9), hf: fp(36 + k * .4, 82, 0, 1.0), fn: fp(68 - k * .4, 80, .2, -.3), ff: fp(71 - k * .4, 78, .2, -.4) }, tail: { up: .5 } };
  },
  land(t) {
    const k = 1 - ease(t);
    return crouch({ hip: P(38, 71 + 3 * k), sho: P(58, 74 + 5 * k), arch: -1 * k, head: { x: HEAD.x, y: HEAD.y + 5 * k, rot: .08 * k, eye: k > .6 ? 'closed' : 'open', ears: k > .3 ? 'flat' : undefined } });
  },
  watch(t) {
    const k = Math.sin(t * 2 * Math.PI);
    return upright({ head: { x: 58, y: 42, rot: -.08 + k * .06, eye: 'wide', ears: 'fwd', earTwitch: k * .15, twitch: twitch(t) } });
  },
  peek(t) {
    const k = Math.sin(t * 2 * Math.PI);
    return crouch({ hip: P(36, 73), sho: P(60, 78), arch: -1, head: { x: 74 + k * .8, y: 72, rot: .08, eye: 'wide', ears: 'flat', twitch: twitch(t) },
      paws: { hn: fp(49, GROUND), hf: fp(46, GROUND), fn: fp(68, GROUND, .3), ff: fp(65, GROUND, .3) } });
  },
  pounce(t) {
    // "binky": sevinçle havaya sıçrayıp arka ayaklarını yana savurur, yaylanarak iner
    const c0 = t < .2 ? ease(t / .2) : t > .82 ? 1 - ease((t - .82) / .18) : 0, air = t >= .2 && t <= .82 ? Math.sin((t - .2) / .62 * Math.PI) : 0;
    const kick = t > .38 && t < .66 ? Math.sin((t - .38) / .28 * Math.PI) : 0, dy = c0 * 3 - air * 22;
    return crouch({ hip: P(38, 71 + dy - kick * 3), sho: P(58, 74 + dy + kick * 2), arch: kick * 3 - c0,
      head: { x: HEAD.x, y: HEAD.y + dy + kick * 2, rot: kick * .3, eye: air > .3 ? 'happy' : 'open', ears: air > .3 ? 'flat' : undefined },
      paws: { hn: fp(51 - kick * 12, GROUND + dy - kick * 6, 0, .5 + kick * 1.2), hf: fp(48 - kick * 11, GROUND + dy - kick * 4, 0, .5 + kick * 1.1), fn: fp(62, GROUND + dy, air * .7, air * .3), ff: fp(59, GROUND + dy, air * .7, air * .3) },
      tail: { up: air } });
  },
  knead(t) {
    // ön patilerle yeri hafifçe eşeleme
    const k = Math.sin(t * 2 * Math.PI);
    return crouch({ head: { x: 70, y: 66, rot: .2, eye: 'half', twitch: 1 },
      paws: { hn: fp(51, GROUND), hf: fp(48, GROUND), fn: fp(63 + Math.max(0, k) * 2, GROUND - Math.max(0, k) * 4, Math.max(0, k) * .8), ff: fp(60 + Math.max(0, -k) * 2, GROUND - Math.max(0, -k) * 4, Math.max(0, -k) * .8) } });
  },
  yawn(t) {
    const up = t < .2 ? ease(t / .2) : t < .62 ? 1 : t < .76 ? 1 - ease((t - .62) / .14) : 0;
    return loafBase({ head: { x: 68, y: 68 - up * 2, rot: .08 - up * .35, eye: up > .3 ? 'closed' : 'half', mouth: up, ears: up > .5 ? 'flat' : undefined } });
  },
  tailchase(t) {
    // kuyruğuna bakıp kendi etrafında döner gibi seker
    const k = Math.sin(t * 2 * Math.PI), hop = Math.abs(k) * 3, lunge = Math.max(0, Math.sin(t * 4 * Math.PI));
    return crouch({ hip: P(36 + lunge, 71 - hop), sho: P(59, 74 - hop * .6), arch: 1.5 + lunge * .8,
      head: { x: 59 - lunge * 2, y: 53 - hop * .5 + lunge * 1.2, rot: -.25 - lunge * .18, eye: 'wide', flip: true, mouth: lunge > .6 ? .3 : 0 },
      paws: { hn: fp(51, GROUND - hop * .5, 0, .3), hf: fp(48, GROUND), fn: fp(61, GROUND - hop * .6, .3), ff: fp(58, GROUND) }, tail: { up: .6 - lunge * .5 } });
  },
  scratch(t) {
    // dik oturup ön patilerle ekranı kazır
    const k = t < .15 ? ease(t / .15) : t > .85 ? 1 - ease((t - .85) / .15) : 1, s = Math.sin(t * 2 * Math.PI * 4);
    const f = upright({ head: { x: 58, y: 42, rot: -.15, eye: k > .5 ? 'happy' : 'wide', ears: 'fwd' } });
    f.paws.fn = Object.assign(mixP(fp(58, 64, .7, -1.2), fp(70, 52 + s * 5, .4, -1.6), k), { reach: true });
    f.paws.ff = mixP(fp(56, 65, .7, -1.2), fp(68, 56 - s * 5, .4, -1.6), k);
    return f;
  },
  tap(t) {
    // ön patiyle ekrana dokunma
    const rest = fp(62, 72, .6, -.8), hit = fp(70, 64, .3, -1.4), g = fp(62, GROUND);
    const paw = t < .18 ? mixP(g, rest, ease(t / .18)) : t < .78 ? mixP(rest, hit, Math.sin(((t - .18) / .2 % 1) * Math.PI) ** 1.5) : mixP(rest, g, ease((t - .78) / .22));
    return crouch({ hip: P(38, 70), sho: P(57, 70), head: { x: 67, y: 57, rot: -.1, eye: 'wide', ears: 'fwd', twitch: 1 }, paws: { hn: fp(51, GROUND), hf: fp(48, GROUND), fn: paw, ff: fp(59, GROUND) } });
  },
  sniff(t) {
    const k = t < .2 ? ease(t / .2) : t < .8 ? 1 : 1 - ease((t - .8) / .2);
    return crouch({ hip: P(37, 71), sho: P(59 + k * 3, 74 - k), head: { x: HEAD.x + k * 6, y: HEAD.y - k * 2, rot: -.05, eye: 'open', ears: 'fwd', twitch: twitch(t * 2) },
      paws: { hn: fp(50, GROUND), hf: fp(47, GROUND), fn: fp(62 + k * 3, GROUND), ff: fp(59 + k * 3, GROUND) } });
  },
  hiss(t) {
    // homurdanıp atılma: kulaklar sırtta, kuyruk kalkık, ön patiler havada (boks), ileri hamle
    const k = ease(Math.min(1, t / .2)), lunge = t > .35 && t < .65 ? Math.sin((t - .35) / .3 * Math.PI) : 0;
    return crouch({ hip: P(38 + lunge * 2, 71 - k * 2), sho: P(58 + lunge * 4, 70 - k * 4), arch: k * 2,
      head: { x: HEAD.x + lunge * 4, y: HEAD.y - k * 5, rot: -.1, eye: 'wide', ears: 'flat', mouth: lunge * .6 },
      paws: { hn: fp(51, GROUND), hf: fp(48, GROUND), fn: fp(67 + lunge * 5, 76 - k * 4, .8, -.9), ff: fp(64 + lunge * 4, 78 - k * 3, .8, -.8) }, tail: { up: k } });
  },
  loaf(t) {
    const br = Math.sin(t * 2 * Math.PI), tw = t > .5 && t < .62 ? Math.sin((t - .5) / .12 * Math.PI) * .25 : 0, blink = t > .78 && t < .86;
    return loafBase({ hip: P(39, 75 - br * .2), sho: P(58, 78 - br * .2), head: { x: 68, y: 68 + br * .15, rot: .08, eye: blink ? 'closed' : 'half', earTwitch: tw, twitch: twitch(t * .5) } });
  },
  itch(t) {
    // arka ayakla kulak arkasını kaşıma: baş yana eğilir, ayak hızlı hızlı kaşır
    const a = t < .25 ? ease(t / .25) : t > .78 ? 1 - ease((t - .78) / .22) : 1, sc = a > .95 ? Math.sin(t * 2 * Math.PI * 6) : 0;
    const f = crouch({ hip: P(39, 73), sho: P(57, 73), head: { x: 66, y: 62 + a * 4, rot: a * .5, eye: a > .3 ? 'closed' : 'open', ears: a > .5 ? 'held' : undefined, earTwitch: sc * .25 },
      paws: { hf: fp(48, GROUND), fn: fp(62, GROUND), ff: fp(59, GROUND) } });
    f.itchLeg = { root: P(41, 77), paw: mixP(fp(51, GROUND), fp(58 + sc * 1.0, 65 + sc * 1.4, 0, -.85), a) };
    return f;
  },
  shake(t) {
    // kulak silkeleme: baş hızlı sağa sola, kulaklar savrulur
    const e = t < .08 ? ease(t / .08) : t > .8 ? 1 - ease((t - .8) / .2) : 1, w = Math.sin(t * 2 * Math.PI * 4) * e;
    return crouch({ hip: P(38 - w, 71), sho: P(58 + w, 73), head: { x: HEAD.x + w * 2, y: HEAD.y - 2, rot: w * .22, eye: e > .3 ? 'closed' : 'open', earTwitch: w * .6 } });
  },
  roll(t) {
    // "flop": mutlu tavşan kendini yana atar, yatarken arka ayaklarını tekmeler, sonra kalkar
    const over = t < .1 ? 0 : t < .3 ? ease((t - .1) / .2) : t < .72 ? 1 : t < .92 ? 1 - ease((t - .72) / .2) : 0;
    const wig = over > .98 ? Math.sin(t * 2 * Math.PI * 5) : 0, wig2 = over > .98 ? Math.sin(t * 2 * Math.PI * 5 + 2.2) : 0, L = (x, y) => lerp(x, y, over);
    return { hip: P(L(38, 36), L(71, 77.5)), sho: P(L(58, 58), L(74, 78.5)), arch: over * (1 + wig * .15),
      head: { x: L(HEAD.x, 70), y: L(HEAD.y, 76.5), rot: L(0, .2) + wig * .03, eye: over > .5 ? 'happy' : 'open', ears: over > .5 ? 'flat' : undefined },
      paws: { hn: fp(L(51, 25) + wig * 5, L(GROUND, 83) - Math.max(0, wig) * 5, Math.max(0, wig) * .3, L(0, -.2) - wig * .3), hf: fp(L(48, 28) + wig2 * 4, L(GROUND, 86) - Math.max(0, wig2) * 3, 0, L(0, -.1) - wig2 * .25),
        fn: fp(L(62, 74), L(GROUND, 86), over * .2, L(0, -1.2)), ff: fp(L(59, 71), L(GROUND, 87), over * .2, L(0, -1.2)) }, tail: { up: 0 } };
  },
  sleepside(t) {
    // yana yığılıp uyuma (flop): bacaklar uzanmış, baş yerde
    const br = Math.sin(t * 2 * Math.PI), tw = t > .55 && t < .72 ? Math.sin((t - .55) / .17 * Math.PI * 3) : 0;
    return { hip: P(36, 78 - br * .15), sho: P(58, 79 - br * .2), arch: 1 + br * .3,
      head: { x: 70, y: 77, rot: .18, eye: 'closed', ears: 'flat' },
      paws: { hn: fp(24, 85, 0, -.2), hf: fp(27, 87, 0, -.1), fn: fp(74 + tw, 86, .2, -1.2), ff: fp(71, 87, .2, -1.2) }, tail: { up: 0 }, zees: zeesAt(t, 76, 60) };
  },
  slowblink(t) {
    const f = POSES.loaf(t * .5), tilt = Math.sin(t * Math.PI);
    f.head.eye = t < .12 ? 'open' : t < .3 ? 'half' : t < .62 ? 'closed' : t < .78 ? 'half' : 'open'; f.head.rot = .08 + tilt * .1;
    return f;
  },
  welcome(t) {
    // sevinç sekmeleri
    const hop = Math.max(0, Math.sin(t * 2 * Math.PI * 3)), e = t < .1 ? ease(t / .1) : t > .85 ? 1 - ease((t - .85) / .15) : 1, h = hop * 9 * e;
    const f = crouch({ hip: P(38, 71 - h), sho: P(58, 74 - h * .9), arch: hop * e, head: { x: HEAD.x, y: HEAD.y - h, rot: -.1 * e, eye: e > .3 ? 'happy' : 'open', ears: hop > .5 ? 'fwd' : undefined },
      paws: { hn: fp(51, GROUND - h * .8, 0, hop * .8 * e), hf: fp(48, GROUND - h * .8, 0, hop * .8 * e), fn: fp(62, GROUND - h, hop * .6), ff: fp(59, GROUND - h, hop * .6) }, tail: { up: hop * e } });
    const hs = t < .4 ? 0 : t < .75 ? (t - .4) / .35 * 1.2 : Math.max(0, 1.2 * (1 - (t - .75) / .25));
    if (hs > .22) f.heart = { x: 78 + Math.sin(t * 6) * 2, y: 40 - t * 10, s: hs, a: 1 };
    return f;
  },
  drink(t) {
    const w = t * 2 * Math.PI * 2, lap = Math.sin(w) > .1, k = Math.abs(Math.sin(w));
    return crouch({ hip: P(37, 71), sho: P(59, 77), arch: -1, head: { x: 72, y: 74.5 + k * .5, rot: .5, eye: 'half', tongue: lap },
      paws: { hn: fp(50, GROUND), hf: fp(47, GROUND), fn: fp(64, GROUND), ff: fp(61, GROUND) }, bowl: { x: 82, y: GROUND, ripple: lap ? k : 0, rx: -3 } });
  },
  trail(t) {
    const hp = ((t + .5) % 1), rise = hp > DUTY ? Math.sin((hp - DUTY) / (1 - DUTY) * Math.PI) : 0, w = t * 2 * Math.PI;
    return { hip: P(37, 71 - rise * 2), sho: P(58, 77 - rise * .6), arch: -.6,
      head: { x: 72 + Math.sin(w) * 1.5, y: 75 + Math.sin(w * 2) * .8, rot: .35, eye: 'open', ears: 'fwd', twitch: twitch(t * 2) },
      paws: { hn: stepPaw(49, t + .5, TRAIL_HOP, 4, 1), hf: stepPaw(46, t + .55, TRAIL_HOP, 4, 1), fn: stepPaw(62, t, TRAIL_HOP, 3), ff: stepPaw(59, t + .1, TRAIL_HOP, 3) }, tail: { up: rise * .3 } };
  },
  dig(t) {
    // ön patilerle hızlı hızlı kazma, toprak arkaya savrulur
    const w = t * 2 * Math.PI * 4, a = Math.sin(w), b = Math.sin(w + Math.PI), e = t < .1 ? ease(t / .1) : t > .88 ? 1 - ease((t - .88) / .12) : 1;
    const pull = (v, x0) => { const k = (v + 1) / 2; return fp(x0 + 4 - k * 9, GROUND - Math.sin(k * Math.PI) * 5 * e, .6 * e, -.3); };
    const dirt = [0, 1, 2, 3, 4].map(i => { const u = (t * 4 + i / 5) % 1; return { x: 50 - u * 26, y: 86 - Math.sin(u * Math.PI) * 12, r: .9 + (i % 2) * .5, a: e * Math.min(1, (1 - u) * 2) }; });
    return crouch({ hip: P(37, 69), sho: P(58, 76), arch: -1, head: { x: 70, y: 72, rot: .35, eye: 'half', ears: 'held' },
      paws: { hn: fp(50, GROUND), hf: fp(47, GROUND), fn: pull(a, 63), ff: pull(b, 60) }, dirt });
  },
};
POSES.jump = t => {
  const k = Math.sin(t * 2 * Math.PI) * 1.2;
  return { hip: P(36, 66), sho: P(60, 58), arch: 1, head: { x: 70, y: 48, rot: -.15, eye: 'wide', ears: 'flat' },
    paws: { hn: fp(22 + k, 82, 0, 1.25), hf: fp(25 + k, 84, 0, 1.2), fn: fp(70 - k, 64, .6, -.6), ff: fp(72 - k, 62, .6, -.6) }, tail: { up: .7 } };
};

const ANIMS = {
  stand: { frames: 12, fps: 8, loop: true },
  walk: { frames: 12, fps: 12, loop: true, speed: Math.round(HOP / (DUTY * 12 / 12)) },
  run: { frames: 8, fps: 14, loop: true, speed: 160 },
  sit: { frames: 12, fps: 6, loop: true },
  groom: { frames: 8, fps: 8, loop: true },
  stretch: { frames: 12, fps: 8, loop: false },
  sleep: { frames: 12, fps: 4, loop: true },
  purr: { frames: 10, fps: 8, loop: false },
  held: { frames: 9, fps: 8, loop: true, anchor: [50, 38] },
  fall: { frames: 4, fps: 10, loop: true },
  land: { frames: 4, fps: 14, loop: false },
  jump: { frames: 4, fps: 10, loop: true },
  watch: { frames: 8, fps: 6, loop: true },
  peek: { frames: 8, fps: 6, loop: true },
  pounce: { frames: 18, fps: 12, loop: false },
  knead: { frames: 8, fps: 6, loop: true },
  yawn: { frames: 14, fps: 8, loop: false },
  tailchase: { frames: 8, fps: 12, loop: true },
  scratch: { frames: 12, fps: 12, loop: false, hit: [72, 54] },
  tap: { frames: 18, fps: 12, loop: false, hit: [72, 62] },
  sniff: { frames: 20, fps: 10, loop: false, hit: [86, 60] },
  hiss: { frames: 14, fps: 10, loop: false },
  loaf: { frames: 12, fps: 4, loop: true },
  itch: { frames: 16, fps: 12, loop: false },
  shake: { frames: 12, fps: 16, loop: false },
  roll: { frames: 24, fps: 12, loop: false },
  sleepside: { frames: 12, fps: 4, loop: true },
  slowblink: { frames: 12, fps: 6, loop: false },
  welcome: { frames: 16, fps: 12, loop: false },
  drink: { frames: 12, fps: 8, loop: true },
  trail: { frames: 12, fps: 12, loop: true, speed: Math.round(TRAIL_HOP / (DUTY * 12 / 12)) },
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
    ...[.93, .86, .8].flatMap(k => [fur.map(v => Math.round(v * k)), mix(cr, fur, .2).map(v => Math.round(v * k))])];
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
  return kitten ? kittenPose(f, 50, anim === 'held' ? 38 : 88, anim === 'held') : f;
}
function renderFrame(anim, frame, coat = 'lop', kitten = false) {
  const prev = KITTEN; KITTEN = kitten;
  try { return pixelate(poseFor(anim, frame / ANIMS[anim].frames, kitten), COATS[coat] || DOG_COLORS, !AIR.has(anim)); }
  finally { KITTEN = prev; }
}
function buildSheet(coat = 'lop', kitten = false) {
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
// Simge: başın yandan görünüşü (kulaklarıyla), simge kutusuna sığacak ölçekte
function drawIcon(size = 32, coatName = 'lop') {
  const cv = document.createElement('canvas'); cv.width = cv.height = size;
  const ctx = cv.getContext('2d'), c = COATS[coatName] || DOG_COLORS;
  BR = Object.assign({}, BREED_BASE, BREED[coatName] || {});
  const spanH = (13 + BR.earL * .95) * BR.head;
  const k = size / 32 * (BR.lop ? 1.24 : Math.min(1.24, 28 / spanH));
  const ty = BR.lop ? .45 : .60 + Math.min(.13, (BR.earL - 7) * .016);
  ctx.save();
  ctx.translate(size * .48, size * ty); ctx.scale(k, k);
  GLINTS = []; drawHead(ctx, { x: 0, y: 0, rot: 0, eye: 'open' }, c);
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
  return { id: 'rabbit', name: { tr: 'Tavşan', en: 'Rabbit' }, logical: 96, feet: [48, GROUND], cell: CELL, kitten: KITTEN_SCALE, coats: Object.keys(COATS), groups: VARIANTS, anims };
}

if (typeof window !== 'undefined') Object.assign(window, { DOG_COLORS, COATS, ANIMS, POSES, drawCat, renderFrame, buildSheet, buildThumbs, buildIconStrip, petJson, drawIcon });
