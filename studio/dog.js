// Köpek maskotu: yandan görünüşlü köpek; 3 klasik cins (Golden Retriever, Sibirya Kurdu, Corgi) ve yavru sürümleri.
// studio/cat.js ile aynı 96×96 mantıksal iskelet, 22 animasyon ve 128 px piksel-sanatı boru hattını kullanır.
// Koordinatlar 96×96 mantıksal hücrededir, köpek sağa bakar, zemin y=88.

const SHARED = { pupil: '#181008', white: '#ffffff', heart: '#e8475a' };
const COOL_HI = [226, 238, 255];
const COATS = {
  // Golden Retriever: sıcak bal-altın kürk, düşük yumuşak kulaklar, tüylü göğüs ve kuyruk, koyu sıcak kahverengi gözler, siyah burun
  golden: Object.assign({ fur: '#d9a452', far: '#b7843a', stripe: '#9e6c28', cream: '#f4ddb0', line: '#523412', ink: '#261708', shadow: '95,58,16',
    eye: '#5b3416', eyeLight: '#a67448', eyeEdge: '#2e1808', nose: '#261c18', ear: '#c98e46' }, SHARED),
  // Sibirya Kurdu (Siberian Husky): koyu kurt grisi sırt, parlak beyaz yüz maskesi-göğüs-bacaklar, dik üçgen kurt kulakları, buz mavisi gözler
  husky: Object.assign({ fur: '#5c6674', far: '#454e5a', stripe: '#252a32', cream: '#f5f7fa', line: '#232830', ink: '#12151a', shadow: '24,30,42',
    eye: '#56b4f2', eyeLight: '#cbeeff', eyeEdge: '#2468a6', nose: '#241e20', ear: '#b89496', hi: COOL_HI }, SHARED),
  // Pembroke Welsh Corgi: tilki turuncusu sırt, beyaz boyun yakası-göğüs-patiler, iri dik yuvarlak kulaklar, kısa bacaklı alçak gövde, kısa pofuduk kuyruk
  corgi: Object.assign({ fur: '#d67e36', far: '#b46224', stripe: '#944a16', cream: '#faf6ef', line: '#52290e', ink: '#261206', shadow: '95,46,12',
    eye: '#593314', eyeLight: '#a8764c', eyeEdge: '#2c1708', nose: '#241a16', ear: '#e2a392' }, SHARED),
};

const BREED_BASE = { body: 1.06, leg: 1.04, belly: 1.0, earStyle: 'floppy', tail: 1.05, tailLen: 1.0, bobTail: false,
  headW: 1.04, headH: 1.0, snout: 4.4, fur: 'short', fluff: 0, pattern: 'golden', shortLeg: false };
const BREED = {
  golden: { body: 1.08, leg: 1.06, earStyle: 'floppy', tail: 1.15, tailLen: 1.05, snout: 4.6, fur: 'long', fluff: .75, pattern: 'golden' },
  husky:  { body: 1.04, leg: 1.02, earStyle: 'wolf',   tail: 1.22, tailLen: 1.06, snout: 4.4, fur: 'long', fluff: .55, pattern: 'husky' },
  corgi:  { body: 1.12, leg: 1.02, earStyle: 'corgi',  tail: 1.0,  tailLen: .32,  bobTail: true, headW: 1.04, snout: 3.8, fluff: .45, pattern: 'corgi', shortLeg: true },
};
let BR = BREED_BASE;

let KITTEN = false;
const KITTEN_SCALE = .7;
const KIT = { head: 1.26, snout: -1.4, tail: .76, tailLen: .66, leg: 1.08, body: 1.06, fluff: .6, sx: .84, sy: .92, lift: 1.8 };
const mixHex = (a, b, k) => '#' + [1, 3, 5].map(i => Math.round(lerp(parseInt(a.slice(i, i + 2), 16), parseInt(b.slice(i, i + 2), 16), k)).toString(16).padStart(2, '0')).join('');
function kitColors(c) { return Object.assign({}, c); }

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
  const up = held ? 0 : KIT.lift;
  for (const k of ['hip', 'sho', 'shoJoint', 'hipJoint']) if (g[k]) g[k].y -= up;
  if (g.tail) g.tail.base.y -= up;
  if (g.head) { g.head.y += held ? 6.5 : -up; if (held) g.head.x += 1.5; }
  if (g.tail) g.tail.seg *= KIT.tailLen;
  if (g.haunch) { g.haunch.rx *= KIT.sx; g.haunch.ry *= KIT.sy; }
  if (g.arch) g.arch *= KIT.sy;
  if (g.flipY) g.flipY.cy = cy + (g.flipY.cy - cy) * KIT.sy;
  if (g.bowl) { g.bowl.x = Math.min(84, f.bowl.x + 1); g.bowl.y = GROUND; }   // su kabı yavrunun iri başının altında kaybolmasın
  if (held && g.paws) { g.paws.fn.x += 2; g.paws.ff.x += 2.5; }
  return g;
}

const DOG_COLORS = COATS.golden;
const LONG = () => BR.fur === 'long';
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

// Bacaklar: Corgi kısa bacaklı olduğu için bacak boyu kısalır ve gövde alçalır
function frontLeg(sh, p) {
  const short = BR.shortLeg ? .72 : 1;
  const wrist = P(p.x - 1.5, p.y - 3.0), l = (KITTEN ? 9.5 : 10.6) * short;
  const el = ik(sh, wrist, l, l, 1);
  return { pts: [sh, el, wrist], r: [5.4, 3.4, 2.3], paw: p, hind: false };
}
function hindLeg(hp, p, full = false) {
  const short = BR.shortLeg && !full ? .74 : 1;
  const a = P(p.x - 1.5, p.y - 2.6), hock = add(a, rot(P(-2.0, -7.8 * short), p.up * .9 - p.f * .6));
  const l = (KITTEN ? 9.8 : 11.2) * short;
  const kn = ik(hp, hock, l, (KITTEN ? 8.2 : 9.4) * short, -1);
  return { pts: [hp, kn, hock, a], r: [8.2, 5.2, 2.6, 2.2], paw: p, hind: true };
}

// Yakın bacak gövdenin önünde çizilir; gövdenin içinde kalan kökü (omuz, uyluk) ayrı katmanda yumuşakça silinir: bacak
// gövdenin altından çıkar, Husky/Corgi'nin beyaz bacak rengi gri/turuncu böğrün üstünde leke bırakmaz.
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
  if (near && except) return rootFaded(ctx, L.pts[0], L.hind ? 8 : 6.5, L.hind ? 15 : 12.5, except, cx => drawLegRaw(cx, L, near, c, except));
  drawLegRaw(ctx, L, near, c, except);
}
function drawLegRaw(ctx, L, near, c, except) {
  const s = .35 + .65 * BR.leg, R = L.r.map(v => v * s), p = L.paw;
  const toe = add(p, rot(P(1.8, -1.7), p.up * .85));
  // boru gibi kapsül zinciri yerine baştan uca incelen tek parça hat: omuz/uyluk kaslı ve geniş, dirsek/diz sonrası
  // önkol ve incik incelir, bilek ve topuk ince ve belirgin, pati yuvarlak
  const at = (a, b, k) => add(a, mul(sub(b, a), k)), Q = L.pts;
  const prof = L.hind
    ? [[Q[0], R[0]], [at(Q[0], Q[1], .55), R[0] * .86], [Q[1], R[1]], [at(Q[1], Q[2], .4), R[1] * .72], [Q[2], R[2]], [Q[3], R[3]], [toe, 2.6 * s]]
    : [[Q[0], R[0] * 1.05], [at(Q[0], Q[1], .5), R[0] * .86], [Q[1], R[1]], [at(Q[1], Q[2], .5), R[1] * .84], [Q[2], R[2]], [toe, 2.6 * s]];
  const build = o => {
    const n = prof.length, left = [], right = [];
    prof.forEach(([q, w], i) => {
      const d = norm(sub(prof[Math.min(n - 1, i + 1)][0], prof[Math.max(0, i - 1)][0])), nn = P(-d.y, d.x);
      left.push(add(q, mul(nn, w + o))); right.push(add(q, mul(nn, -(w + o))));
    });
    let loop = [...left, ...right.reverse()], area = 0;
    loop.forEach((q, i) => { const r = loop[(i + 1) % loop.length]; area += q.x * r.y - r.x * q.y; });
    if (area < 0) loop = loop.reverse();   // pati elipsiyle aynı yön: birleşim delik bırakmasın
    spline(ctx, loop, true);
    ctx.moveTo(toe.x + 3.4 * s + o, toe.y); ctx.ellipse(toe.x, toe.y, 3.4 * s + o, 2.5 * s + o, p.up * .6, 0, 2 * Math.PI);
  };
  const husky = BR.pattern === 'husky', corgi = BR.pattern === 'corgi';
  solid(ctx, build, husky ? (near ? c.cream : mixHex(c.cream, c.far, .22)) : (near ? c.fur : c.far), c, .9, except);
  ctx.save(); ctx.beginPath(); build(0); ctx.clip();
  // Corgi beyaz çoraplar, Golden açık krem patiler
  if (corgi) {
    // ön bacaklar göğüsteki beyaz önlüğün devamı olarak omuzdan beyazlaşır; arkada beyaz çorap
    const top = L.hind ? L.pts[1] : L.pts[0], g = ctx.createLinearGradient(top.x, top.y, toe.x, toe.y);
    g.addColorStop(0, fade(c.cream)); g.addColorStop(L.hind ? .45 : .3, c.cream); g.addColorStop(1, c.cream);
    ctx.fillStyle = g; ctx.fillRect(-50, -50, 200, 200);
  }
  ctx.restore();
}

function bodyShape(f) {
  const d = norm(sub(f.sho, f.hip)), up = P(d.y, -d.x), L = len(sub(f.sho, f.hip)), arch = f.arch || 0;
  const at = (t, extra = 0) => add(add(f.hip, mul(d, L * t)), mul(up, extra + Math.sin(Math.max(0, Math.min(1, (t + .1) / 1.2)) * Math.PI) * arch));
  const upright = Math.max(0, -d.y);
  // Köpek gövdesi: göğüs kafesi biraz daha derin, bel arkada hafifçe toplanır
  const spine = [
    [-.1, 11.4, 9.8],
    [.3, 10.6, 9.8 - upright * 1.4],
    [.72, 11.4, 11.6 - upright * 2.2],
    [1.06, 9.8, 10.2 - upright * 1.8],
    [1.3, 7.6, 6.8 - upright * .8],
  ];
  const k = f.bodyScale ? lerp(1, BR.body, .78) * f.bodyScale : BR.body;
  const fluff = BR.fluff + (BR.kitten ? .25 : 0);
  spine.forEach(r => { r[1] = r[1] * k + fluff * .85; r[2] = r[2] * k * BR.belly + fluff * .65; });
  const floor = p => p.y > GROUND + 1 ? P(p.x, GROUND + 1) : p;
  const top = spine.map(([t, rt]) => at(t, rt)), bot = spine.map(([t, , rb]) => floor(at(t, -rb)));
  const rump = add(at(-.36), mul(d, -2)), front = add(at(1.32), mul(d, 4));
  const belly = t => { for (let i = 1; i < spine.length; i++) if (t <= spine[i][0]) { const [t0, , b0] = spine[i - 1], [t1, , b1] = spine[i]; return lerp(b0, b1, (t - t0) / (t1 - t0)); } return spine[spine.length - 1][2]; };
  return { pts: [rump, ...top, front, ...bot.reverse()], d, up, at, top, belly, back: spine[0][1], upright };
}

// Tüy saçağı (feathering) tutamı: tabanı siluetin içinde, ucu dışarı taşan alev biçimli tutam; siluetle aynı dönüş yönünde
function tuft(ctx, p, dir, w, h, o = 0) {
  const d = norm(dir), n = P(-d.y, d.x), a = add(p, mul(n, w / 2 + o)), b = add(p, mul(n, -w / 2 - o)), tip = add(add(p, mul(d, h + o)), mul(n, -w * .18));
  const ca = add(add(p, mul(d, h * .45)), mul(n, w * .52 + o)), cb = add(add(p, mul(d, h * .35)), mul(n, -w * .5 - o));
  const area = (a.x * tip.y - tip.x * a.y) + (tip.x * b.y - b.x * tip.y) + (b.x * a.y - a.x * b.y);
  if (area > 0) { ctx.moveTo(a.x, a.y); ctx.quadraticCurveTo(ca.x, ca.y, tip.x, tip.y); ctx.quadraticCurveTo(cb.x, cb.y, b.x, b.y); ctx.closePath(); }
  else { ctx.moveTo(b.x, b.y); ctx.quadraticCurveTo(cb.x, cb.y, tip.x, tip.y); ctx.quadraticCurveTo(ca.x, ca.y, a.x, a.y); ctx.closePath(); }
}
const hash = (i, j = 0) => { const v = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return v - Math.floor(v); };

function drawBody(ctx, f, c) {
  const B = bodyShape(f), m = B.at(.5);
  const clumps = [], fl = BR.fluff || 0;
  if (fl > .35) {
    const upScale = 1 - B.upright * .35;
    for (let t = .98; t < 1.28; t += .10) clumps.push([B.at(t, -(B.belly(Math.min(t, 1.28)) - 1.3) + (t - .98) * 6), (1.9 + fl * .45) * upScale]);   // göğüs yelesi
  }
  for (const cl of clumps) cl[0] = P(cl[0].x, Math.min(cl[0].y, GROUND + 1.5 - cl[1]));
  // Golden: karın ve göğüste aşağı sarkan tüy saçağı
  const tufts = [];
  if (fl >= .7) {
    const upScale = 1 - B.upright * .8, down = mul(B.up, -1);   // dik gövdede (tutulurken) saçak göğüste diken gibi durmasın
    for (let i = 0, t = .15; t < 1.3; t += .12, i++) tufts.push([B.at(t, -(B.belly(Math.min(t, 1.28)) - .6) + (t > 1 ? (t - 1) * 5 : 0)), add(down, mul(B.d, t > 1 ? .5 : -.5)), 3.4, (2.2 + fl * 1.6) * upScale * (.7 + .6 * hash(i, 1))]);
    for (const tf of tufts) tf[3] = Math.min(tf[3], (GROUND + 1 - tf[0].y) / Math.max(.2, norm(tf[1]).y));
  }
  const build = o => {
    spline(ctx, o ? B.pts.map(p => add(p, mul(norm(sub(p, m)), o))) : B.pts, true);
    for (const [p, r] of clumps) { ctx.moveTo(p.x + r + o, p.y); ctx.arc(p.x, p.y, r + o, 0, 2 * Math.PI); }
    for (const [p, d, w, h] of tufts) if (h > .6) tuft(ctx, p, d, w, h, o);
  };
  solid(ctx, build, c.fur, c);
  ctx.save(); ctx.beginPath(); build(0); ctx.clip();
  // Karın, göğüs ve boyun yakası (Husky ve Corgi'de belirgin beyaz göğüs/karın, Golden'da sıcak krem göğüs)
  const isMask = BR.pattern === 'husky' || BR.pattern === 'corgi';
  const belly = B.at(.62, -(isMask ? 10.5 : 12.2) * BR.body);
  ctx.save(); ctx.translate(belly.x, belly.y); ctx.rotate(Math.atan2(B.d.y, B.d.x)); ctx.scale(isMask ? 2.3 : 1.9, isMask ? 1.05 : .65);
  const g = ctx.createRadialGradient(0, 0, 2, 0, 0, 15);
  g.addColorStop(0, c.cream); g.addColorStop(isMask ? .62 : .35, c.cream); g.addColorStop(1, fade(c.cream));
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 15, 0, 2 * Math.PI); ctx.fill(); ctx.restore();
  // Corgi ve Husky beyaz boyun yakası / göğüs önlüğü
  if (isMask) {
    const ch = B.at(1.16, -2.8);
    ctx.beginPath(); ctx.ellipse(ch.x, ch.y, 10.5, 9.2, Math.atan2(B.d.y, B.d.x) + .25, 0, 2 * Math.PI);
    ctx.fillStyle = c.cream; ctx.fill();
  }
  ctx.restore();
}

// Köpek başı: belirgin uzun burun çıkıntısı (snout) + büyük koyu burun ucu + cinsine özgü kulak
function headBuild(ctx, o, h) {
  const mo = h.mouth || 0, sn = Math.max(1.8, BR.snout + (KITTEN ? KIT.snout : 0));
  const chinY = 9.0 + mo * 4.0, noseX = 11.4 + sn;
  ctx.beginPath();
  ctx.moveTo(-11.2 - o, 1.5);
  ctx.bezierCurveTo(-11.4 - o, -6.4 - o, -5.8, -10.8 - o, 1.6, -10.4 - o);           // baş üstü
  ctx.bezierCurveTo(6.6 + o, -10.2 - o, 9.2 + o, -6.2, 9.8 + o, -3.2);               // alın inişi (stop)
  ctx.bezierCurveTo(10.8 + sn * .6 + o, -3.2 - o, noseX + o, -2.0 - o, noseX + o, .8); // burun sırtı
  ctx.bezierCurveTo(noseX + o, 3.8 + o, noseX - 1.5 + o, 5.2 + o, 8.6 + sn * .4 + o, 5.6 + mo * 1.4 + o); // üst dudak
  ctx.bezierCurveTo(7.4 + sn * .3, chinY + o, 2.2, chinY + 1.2 + o, -2.8, 9.6 + o);  // çene
  ctx.bezierCurveTo(-8.8 - o, 9.0 + o, -11.4 - o, 5.8 + o, -11.2 - o, 1.5);
  ctx.closePath();
}

function dogEar(ctx, x, y, r, fill, c, inner, style) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(r);
  if (style === 'floppy') {
    // Golden Retriever: kafatasının üst-arkasından yanağın yanına sarkan, çene hizasında biten yumuşak üçgen kulak
    ctx.scale(.86, .9);
    const build = o => {
      ctx.beginPath();
      ctx.moveTo(-3.4 - o, -1.6 - o);
      ctx.bezierCurveTo(1.6 + o, -3.0 - o, 4.8 + o, -.6, 4.4 + o, 4.4);          // üstte kıvrım, ön kenar
      ctx.bezierCurveTo(4.0 + o, 8.4 + o, 2.6 + o, 11.6 + o, .6, 12.4 + o);      // aşağıda daralır
      ctx.bezierCurveTo(-1.6 - o, 13.0 + o, -3.6 - o, 10.6 + o, -4.4 - o, 7.0);  // yuvarlak uç
      ctx.bezierCurveTo(-5.0 - o, 3.6, -4.8 - o, .2, -3.4 - o, -1.6 - o);
      ctx.closePath();
    };
    solid(ctx, build, fill, c, inner ? .45 : .5);
  } else if (style === 'corgi') {
    // Corgi: iri, dik, ucu yuvarlak tilki kulağı
    const build = o => {
      ctx.beginPath();
      ctx.moveTo(-5.2 - o, 2.4 + o);
      ctx.quadraticCurveTo(-5.8 - o, -8.5 - o, -.6, -13.2 - o);
      ctx.quadraticCurveTo(4.8 + o, -8.2 - o, 5.2 + o, 2.4 + o);
      ctx.closePath();
    };
    solid(ctx, build, fill, c, inner ? .7 : .5);
    if (inner) {
      ctx.beginPath(); ctx.moveTo(-3.2, 1.6); ctx.quadraticCurveTo(-3.5, -6.2, -.5, -9.8); ctx.quadraticCurveTo(2.6, -6.0, 3.0, 1.6); ctx.closePath();
      ctx.fillStyle = c.ear; ctx.fill();
    }
  } else {
    // Husky: dik üçgen kurt kulağı
    const build = o => {
      ctx.beginPath();
      ctx.moveTo(-4.8 - o, 2.0 + o);
      ctx.quadraticCurveTo(-4.4 - o, -6.4 - o, -.6, -11.4 - o);
      ctx.quadraticCurveTo(3.6 + o, -6.2 - o, 4.8 + o, 2.0 + o);
      ctx.closePath();
    };
    solid(ctx, build, fill, c, inner ? .7 : .5);
    if (inner) {
      ctx.beginPath(); ctx.moveTo(-2.8, 1.2); ctx.quadraticCurveTo(-2.4, -4.6, -.5, -8.0); ctx.quadraticCurveTo(1.8, -4.4, 2.6, 1.2); ctx.closePath();
      ctx.fillStyle = c.ear; ctx.fill();
    }
  }
  ctx.restore();
}

function drawHead(ctx, h, c, neck = null) {
  ctx.save();
  const seam = neck && (cx => { cx.save(); cx.setTransform(base); neck(cx); cx.restore(); }), base = ctx.getTransform();
  ctx.translate(h.x, h.y); ctx.rotate(h.rot || 0); ctx.scale(1.12 * BR.headW, 1.12 * BR.headH);
  if (h.flip) ctx.scale(-1, 1);
  const sn = Math.max(1.8, BR.snout + (KITTEN ? KIT.snout : 0)), mo = h.mouth || 0, style = BR.earStyle;
  const flat = h.ears === 'flat' ? 1 : 0, heldEar = h.ears === 'held' ? 1 : 0, tw = h.earTwitch || 0;
  // Uzak kulak (dik kulaklarda başın arkasında, sarkık kulakta hafif görünür)
  if (style !== 'floppy') {
    dogEar(ctx, -4.8 + flat, -6.8 - flat, -.35 - flat * .5 - heldEar * .2, c.far, c, false, style);
  } else {
    dogEar(ctx, 4.6, -5.2, -.28 - heldEar * .15, c.far, c, false, style);
  }
  const build = o => headBuild(ctx, o, h);
  solid(ctx, build, c.fur, c, .9, seam);
  // Dik kulak: yakın kulak kafatasından çıkar; tabanı kafanın içinde tüyle örtülür, dikiş çizgisi kalmaz
  const erX = 1.2 - flat * 2.2, erY = -7.2 - flat * .4;
  if (style !== 'floppy') dogEar(ctx, erX, erY, .22 - flat * .9 - tw - heldEar * .35, c.fur, c, true, style);

  ctx.save(); ctx.beginPath(); build(0); ctx.clip();
  const grad = (x, y, r0, r, col, hold = .55) => { const g = ctx.createRadialGradient(x, y, r0, x, y, r); g.addColorStop(0, col); g.addColorStop(hold, col); g.addColorStop(1, fade(col)); ctx.fillStyle = g; ctx.fillRect(x - r, y - r, 2 * r, 2 * r); };
  if (style !== 'floppy') { grad(erX - .4, erY + 2.6, 1, 4.6, c.fur, .5); ctx.fillStyle = c.fur; ctx.fillRect(erX - 4, erY + 2.4, 8, 6); }
  if (BR.pattern === 'husky') {
    // Husky: beyaz yüz maskesi (göz çevresi + tüm ağız/yanak beyaz, baş üstü koyu)
    grad(7 + sn * .5, 2.5, 2, 13.5, c.cream, .62);
    ctx.beginPath(); ctx.ellipse(4.5, -1.5, 4.4, 3.6, -.15, 0, 2 * Math.PI); ctx.fillStyle = c.cream; ctx.fill();
  } else if (BR.pattern === 'corgi') {
    // Corgi: beyaz ağız ve çene + burun sırtında beyaz şerit
    grad(8.5 + sn * .5, 4.2, 1.5, 10.5, c.cream, .58);
    ctx.fillStyle = c.cream; ctx.beginPath(); ctx.ellipse(9.5 + sn * .4, -.8, 2.2, 4.5, .45, 0, 2 * Math.PI); ctx.fill();
  } else {
    // Golden: hafif açık krem ağız ve çene
    grad(9 + sn * .5, 4.5, 1, 7.5, c.cream, .4);
  }
  ctx.restore();

  // Yakın sarkık kulak (Golden): kafatasının üst-arkasından, kıvrımı kafa hattına oturarak yanağın yanına sarkar
  if (style === 'floppy') dogEar(ctx, -5.6, -8.4, .3 + flat * .25 + heldEar * .18 + tw * .5, mixHex(c.fur, c.stripe, .18), c, true, style);

  // Göz
  const ex = 4.6, ey = -2.2;
  if (h.eye === 'closed' || h.eye === 'happy') {
    ctx.strokeStyle = c.ink; ctx.lineWidth = 1.6; ctx.lineCap = 'round';
    ctx.beginPath();
    if (h.eye === 'closed') { ctx.moveTo(ex - 2.8, ey + .2); ctx.quadraticCurveTo(ex, ey + 1.8, ex + 2.8, ey - .4); }
    else { ctx.moveTo(ex - 2.6, ey + .9); ctx.quadraticCurveTo(ex, ey - 2.0, ex + 2.6, ey + .7); }
    ctx.stroke();
  } else {
    const half = h.eye === 'half', r = h.eye === 'wide' ? 3.5 : 3.2;   // half: uykulu, yarı kapalı göz
    if (half) { ctx.save(); ctx.beginPath(); ctx.rect(ex - 5, ey - .3, 10, 8); ctx.clip(); }
    ctx.beginPath(); ctx.ellipse(ex, ey, r * .88, r, 0, 0, 2 * Math.PI); ctx.fillStyle = c.eyeEdge; ctx.fill();
    ctx.beginPath(); ctx.ellipse(ex, ey, r * .8, r * .92, 0, 0, 2 * Math.PI); ctx.fillStyle = c.eye; ctx.fill();
    ctx.beginPath(); ctx.ellipse(ex + .3, ey + .1, r * .52, r * .68, 0, 0, 2 * Math.PI); ctx.fillStyle = c.pupil; ctx.fill();
    if (half) {
      ctx.restore();
      ctx.strokeStyle = c.ink; ctx.lineWidth = 1.3; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(ex - 3, ey - .2); ctx.quadraticCurveTo(ex, ey + .8, ex + 3, ey - .2); ctx.stroke();
    } else { const m = ctx.getTransform(); GLINTS.push([m.a * (ex + .8) + m.c * (ey - 1.1) + m.e, m.b * (ex + .8) + m.d * (ey - 1.1) + m.f]); }
  }

  // Büyük köpek burnu (burun ucunda)
  const nx = 10.6 + sn, ny = -.4;
  ctx.beginPath(); ctx.ellipse(nx, ny, 2.3, 1.8, .12, 0, 2 * Math.PI); ctx.fillStyle = c.nose; ctx.fill();

  // Mutlu dil / nefes nefese gülümseme ya da esneme / havlama ağzı
  if (mo > .05) {
    ctx.beginPath(); ctx.ellipse(8.2 + sn * .45, 4.6 + mo * 1.4, 3.0 * mo + 1.2, 2.6 * mo + .7, .12, 0, 2 * Math.PI);
    ctx.fillStyle = '#5a1e26'; ctx.fill();
    ctx.beginPath(); ctx.ellipse(8.8 + sn * .45, 6.2 + mo * 2.0, 2.2, 1.3 * mo + .5, .1, 0, 2 * Math.PI);
    ctx.fillStyle = '#e07e8a'; ctx.fill();
  } else if (h.tongue) {
    // Mutlu köpek dili!
    ctx.beginPath(); ctx.ellipse(9.6 + sn * .5, 5.8, 2.1, 2.7, .22, 0, 2 * Math.PI);
    ctx.fillStyle = '#e07e8a'; ctx.fill();
  }
  ctx.restore();
}

function drawTail(ctx, t, c, except = null) {
  if (BR.bobTail) {
    // Corgi kısa pofuduk bobtail
    const a = t.angles[0] || -1.2;
    const tip = add(t.base, P(Math.cos(a) * 5.2, Math.sin(a) * 5.2));
    const build = o => capsule(ctx, t.base, 4.6 + o, tip, 4.2 + o);
    solid(ctx, build, c.fur, c, .9, except);
    return;
  }
  const seg = t.seg * BR.tailLen, pts = [t.base];
  for (const a of t.angles) pts.push(add(pts[pts.length - 1], P(Math.cos(a) * seg, Math.sin(a) * seg)));
  const sm = [], n = pts.length;
  for (let i = 0; i < n - 1; i++) for (let k = 0; k < 4; k++) {
    const u = k / 4, p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(n - 1, i + 2)];
    const cr = (a, b, cc, d) => .5 * (2 * b + (-a + cc) * u + (2 * a - 5 * b + 4 * cc - d) * u * u + (-a + 3 * b - 3 * cc + d) * u * u * u);
    sm.push(P(cr(p0.x, p1.x, p2.x, p3.x), cr(p0.y, p1.y, p2.y, p3.y)));
  }
  sm.push(pts[n - 1]);
  const edge = p => Math.max(1.5, Math.min(p.x, p.y, 95.5 - p.x, (t.ground ? GROUND + 1.2 : 95.5) - p.y) - 1.6);
  const fl = BR.fluff || .5, m = sm.length;
  const rad = i => {
    const u = i / (m - 1);
    const r = (lerp(5.0, 2.8, u) + (2.0 + fl * .9) * Math.sin(Math.PI * Math.min(1, u * 1.15))) * BR.tail;
    return Math.min(edge(sm[i]), r);
  };
  // Golden: kuyruğun alt kenarında bayrak gibi tüy saçağı
  const tt = [];
  if (BR.fluff >= .7) for (let i = 4; i < m - 2; i += 3) {
    const d = norm(sub(sm[i + 1], sm[i - 1])), nn = P(-d.y, d.x), sd = nn.x < 0 ? 1 : -1;
    tt.push([add(sm[i], mul(nn, sd * rad(i) * .9)), add(mul(nn, sd), mul(d, 1.3)), 3.2, (1.6 + BR.fluff * 1.4) * (.6 + .7 * hash(i, 7))]);
  }
  const build = o => {
    for (let i = 0; i < m - 1; i++) capsule(ctx, sm[i], rad(i) + o, sm[i + 1], rad(i + 1) + o);
    for (const [p, d, w, h] of tt) tuft(ctx, p, d, w, Math.min(h, Math.max(0, edge(p) - .5)), o);
  };
  solid(ctx, build, c.fur, c, .9, except);
  // Husky kuyruk ucu beyaz/açık krem
  if (BR.pattern === 'husky') {
    ctx.save(); ctx.beginPath(); build(0); ctx.clip();
    const tip = sm[m - 1];
    ctx.beginPath(); ctx.arc(tip.x, tip.y, 6.5, 0, 2 * Math.PI); ctx.fillStyle = c.cream; ctx.fill();
    ctx.restore();
  }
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

function drawHaunch(ctx, h, c) {
  const ls = .35 + .65 * BR.leg;
  const build = o => {
    ctx.moveTo(h.x + h.rx * BR.body + o, h.y); ctx.ellipse(h.x, h.y, h.rx * BR.body + o, h.ry * BR.body + o, h.rot || 0, 0, 2 * Math.PI);
    capsule(ctx, P(h.x + 3, h.y + h.ry * BR.body - 4), 3.8 * ls + o, h.foot, 3 * ls + o);
    ctx.moveTo(h.foot.x + 1.6 + 3.9 * ls + o, h.foot.y - 1.6); ctx.ellipse(h.foot.x + 1.6, h.foot.y - 1.6, 3.9 * ls + o, 2.4 * ls + o, 0, 0, 2 * Math.PI);
  };
  solid(ctx, build, c.fur, c, 0);
  if (BR.pattern === 'husky' || BR.pattern === 'corgi') {
    ctx.save(); ctx.beginPath(); build(0); ctx.clip();
    const g = ctx.createLinearGradient(h.x + 3, h.y, h.foot.x, h.foot.y); g.addColorStop(0, fade(c.cream)); g.addColorStop(.55, c.cream); g.addColorStop(1, c.cream);
    ctx.fillStyle = g; ctx.fillRect(-50, -50, 200, 200);
    ctx.restore();
  }
}

function drawCurl(ctx, f, c) {
  const fl = BR.fluff || .5;
  const b = Object.assign({}, f.curl, { ry: f.curl.ry * BR.body + fl * .7 }), m = P(b.x, b.y + 2);
  const bx = lerp(1, BR.body, .42), sx = dx => b.x + dx * bx;
  const pts = [P(sx(-29.5), b.y + 4), P(sx(-27), b.y - b.ry * .45), P(sx(-19), b.y - b.ry + .5), P(sx(-6), b.y - b.ry - 1.5), P(sx(10), b.y - b.ry), P(sx(24), b.y - 4.5), P(sx(26), b.y + 8), P(b.x, b.y + 11.8), P(sx(-21), b.y + 11.5)];
  const build = o => spline(ctx, o ? pts.map(p => add(p, mul(norm(sub(p, m)), o))) : pts, true);
  solid(ctx, build, c.fur, c);
  ctx.save(); ctx.beginPath(); build(0); ctx.clip();
  ctx.beginPath(); ctx.ellipse(b.x + 3, b.y + 11, 22 * bx, 4.5, 0, 0, 2 * Math.PI); ctx.fillStyle = c.cream; ctx.globalAlpha = .8; ctx.fill(); ctx.globalAlpha = 1;
  ctx.restore();
  drawTail(ctx, { base: P(sx(-24), b.y + 5.2), seg: 6.0, angles: [.10, .02, 0, -.03, -.06, -.12], ground: true }, c);
  for (const [dx, col] of [[21, c.far], [15, c.fur]]) solid(ctx, o => { ctx.moveTo(b.x + dx + 5 + o, b.y + 10); ctx.ellipse(b.x + dx, b.y + 10, 5 + o, 3 + o, 0, 0, 2 * Math.PI); }, BR.pattern === 'husky' || BR.pattern === 'corgi' ? c.cream : col, c);
  drawHead(ctx, f.head, c);
}

// Su kabı: krem seramik kase, içinde su ve halka dalgalar; b = {x, y (taban), ripple 0..1}
function bowl(ctx, b) {
  ctx.save(); ctx.translate(b.x, b.y);
  ctx.beginPath(); ctx.moveTo(-9.5, -7.1); ctx.quadraticCurveTo(-8.6, -.4, -5, 0); ctx.lineTo(5, 0); ctx.quadraticCurveTo(8.6, -.4, 9.5, -7.1); ctx.closePath();
  ctx.fillStyle = '#ece4d6'; ctx.fill();
  ctx.beginPath(); ctx.ellipse(0, -7.1, 9.5, 2.4, 0, 0, 2 * Math.PI); ctx.fillStyle = '#d9cfbd'; ctx.fill();
  ctx.beginPath(); ctx.ellipse(0, -6.8, 7.6, 1.7, 0, 0, 2 * Math.PI); ctx.fillStyle = '#8fa3bb'; ctx.fill();
  if (b.ripple) { ctx.beginPath(); ctx.ellipse(b.rx || 0, -6.8, 1.2 + b.ripple * 3.2, .5 + b.ripple * .8, 0, 0, 2 * Math.PI); ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = .7; ctx.stroke(); }
  ctx.restore();
}

// Corgi kısa bacaklı olduğu için gövde ve baş yere daha yakın. Ayakta/yürürken bütün gövde iner; otururken kalça zaten yerde
// olduğundan yalnız göğüs, omuz ve baş iner (yoksa kısa ön bacaklar uzayıp Golden boyuna çıkar). Yerinde duran pozlarda
// (oturma, yatma, tutulma, havada) patiler de kısa bacağa göre omuza/kalçaya yaklaşır; yürüyüş ve koşuda basan pati kaymasın diye dokunulmaz.
function shortLegPose(f) {
  if (!BR.shortLeg || f.curl) return f;
  const dn = (p, k) => p && add(p, P(0, k)), head = k => Object.assign({}, f.head, { y: Math.min(GROUND - 13, f.head.y + k) });
  let g = f;
  if (f.haunch && !f.onGround) {
    const lift = Math.max(0, ...Object.values(f.paws).filter(q => q.reach).map(q => (GROUND - q.y) / 30));   // pati ize uzanırken göğüs de kalkar
    const k = (KITTEN ? SIT_DROP_KIT : SIT_DROP) * (1 - Math.min(1, lift)), paws = {};
    for (const n in f.paws) { const q = f.paws[n]; paws[n] = q.y < GROUND - 1 && !q.reach ? Object.assign({}, q, { y: q.y + k }) : q; }   // yalama, pati kaldırma: göğüsle birlikte iner
    const itch = f.itchLeg ? { root: f.itchLeg.root, paw: Object.assign({}, f.itchLeg.paw, { y: f.itchLeg.paw.y + k * .75 }) } : f.itchLeg;
    g = Object.assign({}, f, { sho: dn(f.sho, k), shoJoint: dn(f.shoJoint, k), head: head(k), paws, itchLeg: itch });
  } else if (!f.shoJoint && !f.onGround) {
    const k = f.bowl ? (KITTEN ? 1.4 : 2.2) : (KITTEN ? 3.5 : 5.2);
    g = Object.assign({}, f, { hip: dn(f.hip, k), sho: dn(f.sho, k), head: head(k), tail: f.tail ? Object.assign({}, f.tail, { base: dn(f.tail.base, k) }) : f.tail });
  }
  if (!g.paws) return g;
  const still = g.haunch || g.shoJoint || g.onGround, flying = Object.values(g.paws).every(q => q.y < GROUND - 1);
  if (!still && !flying) return g;
  const paws = {};
  for (const n in g.paws) {
    const q = g.paws[n], r = n[0] === 'f' ? (g.shoJoint || g.sho) : (g.hipJoint || g.hip), air = q.y < GROUND - 1 && !g.onGround;
    paws[n] = q.reach ? q : Object.assign({}, q, { x: r.x + (q.x - r.x) * SHORT_REACH, y: air ? r.y + (q.y - r.y) * SHORT_REACH : q.y });
  }
  return Object.assign({}, g, { paws });
}
const SHORT_REACH = .78;
const SIT_DROP = 6.5, SIT_DROP_KIT = 6.5;

function drawCat(ctx, f, c = DOG_COLORS) {
  SHADOW = c.shadow;
  BR = Object.assign({}, BREED_BASE, BREED[Object.keys(COATS).find(k => COATS[k] === c)] || {});
  if (f.puff) { BR.tail = Math.min(1.45, BR.tail * 1.18); BR.body *= 1.03; }
  if (KITTEN) {
    BR.headW *= KIT.head; BR.headH *= KIT.head; BR.tail *= KIT.tail;
    BR.leg = Math.min(1.12, BR.leg * KIT.leg); BR.body = Math.min(1.12, BR.body * KIT.body);
    if (BR.fluff) BR.fluff = Math.min(.9, BR.fluff * .8);
    BR.kitten = true;
    c = kitColors(c);
  }
  f = shortLegPose(f);
  ctx.save();
  if (f.bowl) bowl(ctx, f.bowl);
  if (f.flipY) { ctx.translate(0, f.flipY.cy); ctx.scale(1, f.flipY.s); ctx.translate(0, -f.flipY.cy); }   // sırtüstü yuvarlanma: gövde uzunlamasına döner (s: 1 → -1)
  if (f.curl) drawCurl(ctx, f, c);
  else {
    const B = bodyShape(f);
    const sh = f.shoJoint || B.at(1, -1), hp = f.hipJoint || B.at(.04, 1);
    const shF = add(sh, mul(B.d, -1.6)), hpF = add(hp, mul(B.d, -2.4)), legs = f.paws;
    const thigh = (L, near) => {
      const [, kn, hock] = L.pts, sd = norm(sub(hock, kn)), nb = sd.y > 0 ? P(-sd.y, sd.x) : P(sd.y, -sd.x);
      const kB = add(kn, mul(nb, 5.5 * BR.leg + 1.5)), hB = add(hock, mul(nb, 3.1 * BR.leg + 1.5)), m = B.at(.5), inset = p => add(p, mul(norm(sub(m, p)), 2.5)), r = inset(B.pts[0]), tb = inset(B.top[0]);
      ctx.save(); ctx.beginPath(); ctx.rect(-50, -50, 200, 200);
      ctx.moveTo(tb.x, -40); ctx.lineTo(tb.x, tb.y); ctx.lineTo(r.x, r.y); ctx.lineTo(kB.x, kB.y); ctx.lineTo(hB.x, hB.y); ctx.lineTo(-45, hB.y); ctx.lineTo(-45, -40); ctx.closePath();
      ctx.clip('evenodd');
      drawLeg(ctx, L, near, c, near ? inBody : null);
      ctx.restore();
    };
    const m = B.at(.5), neck = B.pts.map(p => add(p, mul(norm(sub(m, p)), 1.6))), inBody = cx => spline(cx, neck, true);
    if (legs.hf) thigh(hindLeg(hpF, legs.hf), false);
    if (legs.ff) drawLeg(ctx, frontLeg(shF, legs.ff), false, c);
    const tail = f.tail && !f.tailFront ? Object.assign({}, f.tail, { base: B.at(-.22, B.back * .66) }) : f.tail;
    drawBody(ctx, f, c);
    if (tail && !f.tailFront) drawTail(ctx, tail, c, inBody);
    if (f.haunch) drawHaunch(ctx, f.haunch, c);
    else if (legs.hn) thigh(hindLeg(hp, legs.hn), true);
    if (legs.fn && !f.frontOverHead) drawLeg(ctx, frontLeg(sh, legs.fn), true, c, inBody);
    drawHead(ctx, f.head, c, inBody);
    if (f.itchLeg) drawLeg(ctx, Object.assign(hindLeg(f.itchLeg.root, f.itchLeg.paw, true), { sitting: true }), true, c);   // kulak arkasını kaşıyan yakın arka bacak (başın önünde)
    if (legs.fn && f.frontOverHead) drawLeg(ctx, frontLeg(sh, legs.fn), true, c);
    if (f.tail && f.tailFront) drawTail(ctx, f.tail, c);
  }
  ctx.restore();
  if (f.dirt) f.dirt.forEach(d => { ctx.globalAlpha = d.a; ctx.beginPath(); ctx.ellipse(d.x, d.y, d.r * 1.2, d.r, 0, 0, 2 * Math.PI); ctx.fillStyle = c.far; ctx.fill(); });
  ctx.globalAlpha = 1;
  if (f.heart) heart(ctx, f.heart.x, f.heart.y, f.heart.s, f.heart.a, c);
  if (f.zees) f.zees.forEach(z => zee(ctx, z.x, z.y, z.s, z.a, c));
}

// ---- 22 Animasyon Pozları (mutlu sallanan kuyruk ve köpek ifadeleriyle) ----
const fp = (x, y, f = 0, up = 0) => ({ x, y, f, up });
const WALK_STRIDE = 14, DUTY = .68, TRAIL_STRIDE = 8;
const mixP = (a, b, k) => fp(lerp(a.x, b.x, k), lerp(a.y, b.y, k), lerp(a.f, b.f, k), lerp(a.up, b.up, k));
function stepPaw(cx, ph, stride = WALK_STRIDE, lift = 5.5) {
  ph = ((ph % 1) + 1) % 1;
  if (ph < DUTY) return fp(cx + stride * (.5 - ph / DUTY), GROUND, 0, 0);
  const u = (ph - DUTY) / (1 - DUTY);
  return fp(cx + stride * (-.5 + ease(u)), GROUND - Math.sin(u * Math.PI) * lift, Math.sin(u * Math.PI), Math.sin(u * Math.PI) * .35);
}
const TAIL = [-2.25, -2.0, -1.7, -1.4, -1.15, -.95];
const tailWave = (t, amp, base = TAIL, mulFreq = 1) => base.map((a, i) => a + Math.sin(t * 2 * Math.PI * mulFreq - i * .45) * amp * (.35 + i * .16));
const standBase = o => Object.assign({
  hip: P(33, 63), sho: P(58, 62),
  head: { x: 67.5, y: 49, rot: 0, eye: 'open' },
  paws: { hn: fp(37, GROUND), hf: fp(31, GROUND), fn: fp(61, GROUND), ff: fp(56, GROUND) },
  tail: { base: P(23, 60), seg: 5.8, angles: TAIL },
}, o);

const POSES = {
  stand(t) {
    const b = Math.sin(t * 2 * Math.PI), blink = t > .72 && t < .8;
    return standBase({
      hip: P(33, 63 - b * .35), sho: P(58, 62 - b * .5),
      head: { x: 67.5, y: 49 - b * .5, rot: b * .03, eye: blink ? 'closed' : 'open', tongue: t > .15 && t < .65 },
      tail: { base: P(23, 60), seg: 5.8, angles: tailWave(t, .32, TAIL, 2) },   // neşeli kuyruk sallama
    });
  },
  walk(t) {
    const bob = Math.sin(t * 4 * Math.PI) * 1.0, hip = P(33, 63 + bob * .55), sho = P(58, 62 - bob * .45);
    return {
      hip, sho, head: { x: 67.5, y: 49 - bob * .3, rot: Math.sin(t * 2 * Math.PI) * .03, eye: 'open', tongue: true },
      paws: { hn: stepPaw(36, t), hf: stepPaw(34, t + .5), fn: stepPaw(60, t + .75), ff: stepPaw(58, t + .25) },
      tail: { base: P(23, 60 + bob * .4), seg: 5.8, angles: tailWave(t, .28, TAIL, 2) },
    };
  },
  run(t) {
    const K = [
      [P(30, 59), P(61, 58), -2.0, [14, 80, .2, .9], [18, 82, .3, .8], [80, 78, .2, -.9], [76.5, 80, .3, -.8]],
      [P(31, 61), P(63, 63), -1, [19, 81, .5, .5], [23, 83, .6, .4], [75, 88, 0, 0], [72, 84, .4, -.4]],
      [P(33, 62), P(61, 63), 1.0, [29, 78, 1, 0], [33, 80, 1, 0], [65.6, 88, 0, 0], [69.5, 88, 0, 0]],
      [P(36, 61), P(58, 62), 2.5, [44, 82, .5, -.3], [40, 80, .6, -.2], [57, 86, .4, .4], [60.1, 88, 0, 0]],
      [P(37, 59), P(58, 60), 2.5, [46, 88, 0, 0], [42, 85, .4, 0], [55, 80, .75, .5], [59, 82, .75, .4]],
      [P(35, 61), P(59, 59), 1.0, [36.6, 88, 0, 0], [46, 88, 0, 0], [67, 79, .7, -.4], [63, 81, .8, -.3]],
      [P(32, 62), P(60, 58), -1.0, [27.2, 88, 0, 0], [36.6, 88, 0, 0], [76, 78, .4, -.8], [72.5, 80, .5, -.7]],
      [P(30, 60), P(61, 57), -2.0, [19, 84, .3, .7], [23, 86, .3, .6], [80, 77, .2, -.9], [76.5, 79, .3, -.8]],
    ];
    const k = K[Math.round(t * 8) % 8], hip = add(k[0], P(1, 0)), sho = add(k[1], P(1, 0)), arch = k[2];
    const q = a => fp(a[0] + 1, a[1], a[2], a[3]), [hn, hf, fn, ff] = k.slice(3);
    const w = Math.sin(t * 2 * Math.PI) * .15;
    return {
      hip, sho, arch,
      head: { x: sho.x + 10.5, y: sho.y - 9.5, rot: .12, eye: 'open', tongue: true },
      paws: { hn: q(hn), hf: q(hf), fn: q(fn), ff: q(ff) },
      tail: { base: add(hip, P(-6, -3)), seg: 4.0, angles: [3.3 + w, 3.5 + w, 3.7, 3.95 - w, 4.15 - w] },
    };
  },
  sit(t) {
    const blink = t > .7 && t < .78, wag = Math.sin(t * 4 * Math.PI) * .45, br = Math.sin(t * 2 * Math.PI);
    return {
      hip: P(39, 75), sho: P(53, 56 - br * .45),
      shoJoint: P(54, 62 - br * .2), hipJoint: P(40, 79),
      head: { x: 58, y: 41 - br * .3, rot: Math.sin(t * 2 * Math.PI) * .03, eye: blink ? 'closed' : 'open', tongue: t < .5 },
      paws: { ff: fp(61, GROUND), fn: fp(57.5, GROUND) },
      haunch: { x: 40, y: 76.5, rx: 14, ry: 11.6, rot: -.35, foot: P(51, 86.5) },
      tail: { base: P(28, 79), seg: 5.5, angles: [-2.4 + wag * .3, -2.1 + wag * .5, -1.8 + wag * .7, -1.5 + wag, -1.2 + wag] },
    };
  },
  groom(t) {
    const k = Math.sin(t * 4 * Math.PI), f = POSES.sit(0);
    f.head = { x: 58.5, y: 44 + k * 1.0, rot: .30 + k * .08, eye: 'closed', tongue: k > 0 };
    f.paws = { ff: fp(61, GROUND), fn: fp(68.5, 55.5 + k * 1.2, .6, -.95) };
    f.frontOverHead = true;
    return f;
  },
  stretch(t) {
    const k = t < .3 ? ease(t / .3) : t < .75 ? 1 : 1 - ease((t - .75) / .25);
    return standBase({
      // oyun daveti eğilmesi (play bow): ön kollar yerde ileri uzanır, göğüs alçalır, kalça yukarıda; baş kalkık, ileri bakar
      hip: P(34, lerp(63, 58, k)), sho: P(lerp(58, 62, k), lerp(62, 76, k)), arch: lerp(0, -4, k),
      head: { x: lerp(67.5, 74.5, k), y: lerp(49, 62, k), rot: lerp(0, -.08, k), eye: k > .5 ? 'happy' : 'open', tongue: k > .5 },
      paws: { hn: fp(37, GROUND), hf: fp(31, GROUND), fn: fp(lerp(61, 80, k), GROUND), ff: fp(lerp(56, 76.5, k), GROUND) },
      tail: { base: P(23, lerp(60, 55, k)), seg: 5.8, angles: TAIL.map(a => a + k * .45) },
    });
  },
  sleep(t) {
    const br = Math.sin(t * 2 * Math.PI);
    const zees = [0, 1, 2].map(i => { const u = (t + i / 3) % 1; return { x: 74 + u * 10, y: 58 - u * 30, s: .55 + u * .6, a: Math.min(1, (1 - u) * 2.2) }; });
    return { curl: { x: 43, y: 74.2 + br * .2, ry: 13.0 + br * .5 }, head: { x: 62, y: 72.5 - br * .3, rot: .28, eye: 'closed' }, zees };
  },
  purr(t) {
    const f = POSES.sit(t);
    f.head.eye = 'happy';
    f.head.tongue = true;
    f.head.rot = Math.sin(t * 4 * Math.PI) * .06 - .06;
    const hs = t < .72 ? 1 + t * .28 : Math.max(0, 1.2 * (1 - (t - .72) / .28));
    if (hs > .22) f.heart = { x: 72 + Math.sin(t * 6) * 2, y: 26 - t * 14, s: hs, a: 1 };
    return f;
  },
  held(t) {
    const d = (Math.round(t * 9) - 4) / 4, a = d * (d > 0 ? .22 : .34),
      sho = P(45, 45.5), hip = P(45.5 - d * 1.1, 62.5);
    const sw = (p, j, ang, f, up) => { const q = add(j, rot(sub(p, j), ang)); return fp(q.x, q.y, f, up); };
    const af = Math.min(.14, a * .55);
    return {
      hip: P(43 - d * 1.1, 62), sho: P(46, 38), arch: 3.4, bodyScale: .94,
      shoJoint: sho, hipJoint: hip,
      head: { x: 52.5, y: 25.5, rot: .2 - a * .06, eye: 'wide', ears: 'held', tongue: true },
      paws: { ff: sw(P(55.5, 67), sho, af, .3, .1), fn: sw(P(52, 69), sho, af * 1.1, .3, .15), hf: sw(P(49, 81.5), hip, a * .85, .4, -.3), hn: sw(P(54, 83.5), hip, a * 1.05, .28, -.18) },
      tail: { base: P(35 - d * 1.1, 67), seg: 4.1, angles: [2.15, 2.0, 1.85, 1.65, 1.45, 1.25].map((v, i) => v + a * [.3, .55, .85, 1.15, 1.45, 1.75][i]) },
    };
  },
  fall(t) {
    const k = Math.sin(t * 2 * Math.PI);
    return {
      // inişe hazırlık: ön bacaklar öne-aşağı, arka bacaklar geriye-aşağı uzanıp açılır, patiler yere dönük; baş inilecek yere bakar
      hip: P(34, 55), sho: P(59, 54), arch: 2.5,
      head: { x: 67.5, y: 43.5, rot: .2, eye: 'wide' },
      paws: { hn: fp(29 + k * .4, 81, .05, .3), hf: fp(23.5 + k * .4, 79, .1, .4), fn: fp(66 - k * .4, 78.5, .05, -.3), ff: fp(70 - k * .4, 76.5, .1, -.4) },
      tail: { base: P(23, 49), seg: 5.8, angles: [-2.7, -2.4, -2.1, -1.8, -1.5, -1.2].map(a => a + k * .1) },
    };
  },
  land(t) {
    const k = 1 - ease(t);
    return standBase({
      hip: P(33, 63 + 8 * k), sho: P(58, 62 + 10 * k), arch: -1.5 * k,   // darbeyi önce ön bacaklar emer: göğüs daha derin çöker
      head: { x: 67.5, y: 49 + 9.5 * k, rot: .12 * k, eye: k > .6 ? 'closed' : 'open' },
      paws: { hn: fp(39, GROUND), hf: fp(33, GROUND), fn: fp(62, GROUND), ff: fp(57, GROUND) },
    });
  },
  watch(t) {
    const f = POSES.sit(t), k = Math.sin(t * 2 * Math.PI);
    f.head = { x: 58.5, y: 40, rot: -.28 + k * .05, eye: 'wide', tongue: true };
    return f;
  },
  peek(t) {
    const k = Math.sin(t * 2 * Math.PI);
    return {
      hip: P(24, 62), sho: P(47, 68), arch: .5,
      head: { x: 58 + k, y: 71, rot: .7 + k * .06, eye: 'open' },
      paws: { hn: fp(28, GROUND), hf: fp(22, GROUND), fn: fp(50, GROUND), ff: fp(46, GROUND) },
      tail: { base: P(18, 58), seg: 5.5, angles: tailWave(t, .25, [-2.2, -1.9, -1.65, -1.45, -1.25, -.9]) },
    };
  },
  pounce(t) {
    const down = ease(Math.min(1, t / .22)), wig = t > .25 && t < .85 ? Math.sin((t - .25) * 2 * Math.PI * 5) : 0, coil = t > .85 ? ease((t - .85) / .15) : 0;
    const hy = lerp(63, 70, down) - coil * 2.5, sy = lerp(62, 74, down) - coil, X = lerp(0, 1.4, down);
    return {
      hip: P(33 + X + wig * .9, hy - Math.abs(wig) * 1.2), sho: P(lerp(58, 59, down) + X, sy), arch: lerp(0, -1.2, down),
      head: { x: lerp(67.5, 70, down) + X, y: lerp(49, 63, down) - coil, rot: lerp(0, -.08, down), eye: 'wide', tongue: true },
      paws: { hn: fp(37 + X, GROUND - Math.max(0, wig) * 2.5, Math.max(0, wig) * .5), hf: fp(31 + X, GROUND - Math.max(0, -wig) * 2.5, Math.max(0, -wig) * .5), fn: fp(lerp(61, 66, down) + X, GROUND), ff: fp(lerp(56, 62, down) + X, GROUND) },
      tail: { base: P(23 + X + wig * .9, lerp(60, 67, down)), seg: 5.2, angles: tailWave(t, .45, TAIL, 4) },
    };
  },
  knead(t) {
    const f = POSES.sit(t), k = Math.sin(t * 2 * Math.PI);
    f.head = { x: 58, y: 41.5 + Math.abs(k) * .6, rot: .05, eye: 'happy', tongue: true };
    f.paws = { ff: fp(61 + Math.max(0, -k) * 2, GROUND - Math.max(0, -k) * 6, Math.max(0, -k) * .7, -Math.max(0, -k) * .3), fn: fp(57.5 + Math.max(0, k) * 2, GROUND - Math.max(0, k) * 6, Math.max(0, k) * .7, -Math.max(0, k) * .3) };
    return f;
  },
  yawn(t) {
    const f = POSES.sit(.3), up = t < .2 ? ease(t / .2) : t < .62 ? 1 : t < .76 ? 1 - ease((t - .62) / .14) : 0, lick = t > .78 && t < .95;
    f.head = { x: 58, y: 41 - up * 1.5, rot: -up * .26, eye: up > .3 ? 'closed' : lick ? 'happy' : 'open', mouth: up, tongue: lick };
    return f;
  },
  tailchase(t) {
    const k = Math.sin(t * 2 * Math.PI), hop = Math.abs(k) * 3;
    return {
      hip: P(37, 64 - hop), sho: P(53, 62 - hop * .6), arch: 1.5, bodyScale: .9,
      head: { x: 55, y: 47 - hop * .7, rot: .12, eye: 'wide', flip: true, tongue: true },
      paws: { hn: fp(40, GROUND - hop * .5), hf: fp(34, GROUND - hop * .3), fn: fp(48 - k * 3.5, 70 - hop, .65, .55), ff: fp(59, GROUND - hop * .4) },
      tail: { base: P(25, 61 - hop), seg: 4.8, angles: [-2.35, -1.95, -1.5, -1.05, -.55 + k * .35, -.05 + k * .5] },
    };
  },
  scratch(t) {
    const f = POSES.sit(0), hi = fp(71, 51, .6, -1.15), lo = fp(73, 75, .3, -.35), g = fp(57.5, GROUND);
    const mixP = (a, b, k) => fp(lerp(a.x, b.x, k), lerp(a.y, b.y, k), lerp(a.f, b.f, k), lerp(a.up, b.up, k));
    const paw = t < .42 ? mixP(g, hi, ease(t / .42)) : t < .55 ? mixP(hi, lo, (t - .42) / .13) : mixP(lo, g, ease((t - .55) / .45));
    f.head = { x: 58.5, y: 40.5, rot: t > .3 && t < .6 ? -.12 : -.05, eye: t > .4 && t < .58 ? 'happy' : 'wide' };
    f.paws = { ff: fp(61, GROUND), fn: Object.assign(paw, { reach: true }) };   // reach: ekrandaki iz (hit) noktasına değer, Corgi'de de kısalmaz
    return f;
  },
  tap(t) {
    const f = POSES.sit(0), g = fp(57.5, GROUND), rest = fp(67, 67, .55, -.65), hit = fp(74, 59, .3, -.95);
    const mixP = (a, b, k) => fp(lerp(a.x, b.x, k), lerp(a.y, b.y, k), lerp(a.f, b.f, k), lerp(a.up, b.up, k));
    const paw = t < .18 ? mixP(g, rest, ease(t / .18)) : t < .78 ? mixP(rest, hit, Math.sin(((t - .18) / .2 % 1) * Math.PI) ** 1.5) : mixP(rest, g, ease((t - .78) / .22));
    f.head = { x: 58.5, y: 40.5, rot: -.14, eye: 'wide', tongue: true };
    f.paws = { ff: fp(61, GROUND), fn: Object.assign(paw, { reach: true }) };   // reach: ekrandaki iz (hit) noktasına değer, Corgi'de de kısalmaz
    return f;
  },
  sniff(t) {
    const f = POSES.sit(0), k = t < .2 ? ease(t / .2) : t < .8 ? 1 : 1 - ease((t - .8) / .2), br = Math.max(0, Math.sin((t - .2) / .6 * 2 * Math.PI * 2)) * (t > .2 && t < .8 ? 1 : 0);
    f.sho = P(53 + k * 2, 56 + k * .5);
    f.head = { x: 58 + k * 5.5, y: 41 + k * 1.5, rot: k * .1, eye: k > .5 ? 'happy' : 'open', mouth: br * .12 };
    return f;
  },
  hiss(t) {
    // Havlama!
    const k = ease(Math.min(1, t / .2)), sh = Math.sin(t * 50) * .35 * k, bk = t > .2 ? Math.abs(Math.sin((t - .2) * Math.PI * 4)) : 0;
    return {
      hip: P(lerp(33, 35, k) + sh, lerp(63, 60, k)), sho: P(lerp(58, 56, k) + sh, lerp(62, 61, k)), arch: lerp(0, 3.5, k), puff: k > .3,
      head: { x: lerp(67.5, 66, k) + sh, y: lerp(49, 51, k) - bk * 1.5, rot: lerp(0, -.12, k) - bk * .08, eye: 'wide', ears: k > .3 ? 'flat' : undefined, mouth: bk * .85 },
      paws: { hn: fp(lerp(37, 40, k), GROUND), hf: fp(lerp(31, 35, k), GROUND), fn: fp(lerp(61, 57, k), GROUND), ff: fp(lerp(56, 53.5, k), GROUND) },
      tail: { base: P(lerp(23, 25, k), lerp(60, 57, k)), seg: 5.4, angles: [-1.9, -1.75, -1.62, -1.55, -1.5, -1.45].map((a, i) => lerp(TAIL[i], a, k) + sh * .05) },
    };
  },
  jump(t) {
    const k = Math.sin(t * 2 * Math.PI) * 1.5;
    return {
      hip: P(32, 62), sho: P(58, 54), arch: 1,
      head: { x: 67.5, y: 44, rot: -.12, eye: 'wide', tongue: true },
      paws: { hn: fp(21 + k, 81, .25, .55), hf: fp(25 + k, 83, .25, .5), fn: fp(74 - k, 64, .3, -.55), ff: fp(78 - k, 60, .3, -.6) },
      tail: { base: P(25, 59), seg: 4.6, angles: [2.9, 3.3, 3.7, 4.0, 4.3] },
    };
  },

  // ---- Yeni davranışlar ----
  // Sfenks yatışı: karın yerde, arka bacaklar yana katlı, ön patiler öne uzanmış, çene patilerin üstünde; gözler yarı kapalı
  loaf(t) {
    const br = Math.sin(t * 2 * Math.PI), tw = t > .5 && t < .62 ? Math.sin((t - .5) / .12 * Math.PI) * .22 : 0, blink = t > .78 && t < .86;
    return {
      hip: P(35, 74.5 - br * .15), sho: P(55, 72 - br * .3), shoJoint: P(56, 76 - br * .2), hipJoint: P(38, 78.5), onGround: true,
      head: { x: 68, y: 69 + br * .2, rot: .08, eye: blink ? 'closed' : 'half', earTwitch: tw },
      paws: { ff: fp(76, GROUND), fn: fp(71, GROUND) },
      haunch: { x: 39, y: 76.5, rx: 14, ry: 9.2, rot: -.1, foot: P(52, 86.2) },
      tail: { base: P(27, 77.5), seg: 5.5, angles: [-2.9, -2.8, -2.7, -2.6, -2.5].map((a, i) => a + Math.sin(t * 2 * Math.PI - i * .5) * .04) },
    };
  },
  // Kulak arkası kaşıma: otururken arka bacak kalkıp boynu hızlı hızlı kaşır, baş yana yatar, gözler kapanır
  itch(t) {
    const a = t < .14 ? ease(t / .14) : t > .86 ? 1 - ease((t - .86) / .14) : 1, sc = a > .95 ? Math.sin(t * 2 * Math.PI * 6) : 0, f = POSES.sit(0);
    f.haunch.foot = P(42, 84);
    const rest = fp(53, 85, 0, 0), up = fp(56 + sc * 1.6 * a, 50 + sc * 1.4 * a, 0, -2.3);
    f.itchLeg = { root: P(47, 72), paw: mixP(rest, up, a) };
    f.head = { x: 58.5, y: 41 + a * 2, rot: a * .2, eye: a > .3 ? 'happy' : 'open', earTwitch: a * (.15 + sc * .18) };
    f.tail.angles = tailWave(t, .15, f.tail.angles);
    return f;
  },
  // Silkinme: baştan kuyruğa dalga gibi ilerleyen sallanma; kulaklar çırpınır, kuyruk savrulur; sonunda yatışır
  shake(t) {
    const e = t < .08 ? ease(t / .08) : t > .8 ? 1 - ease((t - .8) / .2) : 1, ph = t * 2 * Math.PI * 4, w = Math.sin(ph + .6) * e, wb = Math.sin(ph) * e, wt = Math.sin(ph - .7) * e, v = Math.abs(w);
    return standBase({
      hip: P(33 - wt * 2.6, 63), sho: P(58 + wb * 1.8, 62 + v * .5), arch: v * 1.2,
      head: { x: 69 + w * 3.4, y: 49.5 + v * .8, rot: w * .16, eye: e > .3 ? 'closed' : 'open', earTwitch: w * .45 },
      tail: { base: P(23 - wt * 1.2, 60), seg: 6.2, angles: tailWave(t * 3, .5 * e) },
    });
  },
  // Sırtüstü yuvarlanma: çömelir, gövde uzunlamasına dönerek sırtına yatar, patiler havada sallanır, geri döner
  roll(t) {
    const over = t < .1 ? 0 : t < .28 ? ease((t - .1) / .18) : t < .72 ? 1 : t < .9 ? 1 - ease((t - .72) / .18) : 0, down = t < .1 ? ease(t / .1) : t > .9 ? 1 - ease((t - .9) / .1) : 1;
    const s = Math.cos(over * Math.PI), sg = s < 0 ? -1 : 1, mid = Math.sin(over * Math.PI), dx = 8 * over, wig = over > .98 ? Math.sin(t * 2 * Math.PI * 4.5) : 0, wg2 = over > .98 ? Math.sin(t * 2 * Math.PI * 4.5 + 1.6) : 0;
    const paw = (x, y, b, up) => fp(lerp(x, x + dx, over), lerp(GROUND, y, over), over * b, over * up);
    return standBase({
      flipY: { cy: 69, s: sg * Math.max(.34, Math.abs(s)) }, onGround: over > .45,
      hip: P(33 + dx, 63 + down * 1.5 - mid * 2), sho: P(58 + dx, 62 + down * 2 - mid * 2), arch: over * 1.5,
      head: { x: lerp(67.5, 71, over), y: lerp(49 + down * 4, 75, over), rot: lerp(0, -.1, over), eye: over > .5 ? 'happy' : 'open', ears: over > .5 ? 'flat' : undefined },
      paws: { hn: paw(37 + wig * 2.5, 83 + wig * 2.5, .5, .15), hf: paw(31 + wg2 * 2.5, 82 + wg2 * 2.5, .5, .15), fn: paw(61 + wg2 * 2.5, 83 + wig * 2.4, .6, .3), ff: paw(56 + wig * 2.6, 82 + wg2 * 2.4, .6, .3) },
      tail: { base: P(23 + dx, 60), seg: lerp(5.8, 4.6, over), angles: TAIL.map((a, i) => lerp(a, -3.05 - i * .14, over)) },
    });
  },
  // Yan yatarak uyuma: gövde yerde uzanmış, bacaklar yana uzamış, baş yerde; nefes alır, ara sıra bir pati seğirir (rüya)
  sleepside(t) {
    const br = Math.sin(t * 2 * Math.PI), tw = t > .55 && t < .72 ? Math.sin((t - .55) / .17 * Math.PI * 3) : 0;
    const zees = [0, 1, 2].map(i => { const u = (t + i / 3) % 1; return { x: 76 + u * 10, y: 63 - u * 28, s: .55 + u * .6, a: Math.min(1, (1 - u) * 2.2) }; });
    return {
      hip: P(30, 75.5 - br * .15), sho: P(57, 75 - br * .2), arch: 1.2 + br * .5,
      head: { x: 71, y: 76, rot: .08, eye: 'closed' },
      paws: { hn: fp(19.5, 80.5, 0, -1.3), hf: fp(23, 83.5, 0, -1.4), fn: fp(77 + tw * 1.5, 80.5 + tw * 1.2, 0, -1.4), ff: fp(74, 83.5, 0, -1.3) },
      tail: { base: P(24, 79), seg: 5, angles: [.2, .1, .05, 0, -.05, -.1].map((a, i) => a + Math.sin(t * 2 * Math.PI - i * .5) * .04), ground: true }, tailFront: true, onGround: true,   // yerde yatıyor: Corgi için ek alçalma yok
      zees,
    };
  },
  // Yavaş göz kırpma / sevgi: otururken bakar, gözler yarı kapanır, baş yana yatar, kuyruk yavaşça sallanır
  slowblink(t) {
    const f = POSES.sit(t * .5), tilt = Math.sin(t * Math.PI);
    f.head = { x: 58, y: 41, rot: -.04 - tilt * .12, eye: t < .12 ? 'open' : t < .3 ? 'half' : t < .62 ? 'closed' : t < .78 ? 'half' : 'open', tongue: t > .3 && t < .75, earTwitch: tilt * .12 };
    return f;
  },
  // Karşılama: bütün gövdeyle sallanır; kalça ve kuyruk karşı yönde, ayaklar yerinde sekerek ritim tutar, baş yukarıda, dil dışarıda; sonunda kalp
  welcome(t) {
    const hop = Math.abs(Math.sin(t * 2 * Math.PI * 3)), sw = Math.sin(t * 2 * Math.PI * 6), e = t < .15 ? ease(t / .15) : t > .85 ? 1 - ease((t - .85) / .15) : 1;
    const f = standBase({
      hip: P(33 - sw * 1.6 * e, 63 - hop * 1.6 * e), sho: P(58 + sw * .8 * e, 62 - hop * 1.3 * e),
      head: { x: 69 + sw * 1.4 * e, y: 48.5 - hop * 1.2 * e, rot: -.1 * e, eye: e > .3 ? 'happy' : 'open', tongue: true },
      paws: { hn: stepPaw(37, t * 3 + 0, 0, 3), fn: stepPaw(61, t * 3 + .75, 0, 3), hf: stepPaw(31, t * 3 + .5, 0, 3), ff: stepPaw(56, t * 3 + .25, 0, 3) },
      tail: { base: P(23, 60 - hop * 1.4 * e), seg: 6, angles: tailWave(t * 3, .6 * e, TAIL.map(a => lerp(a, -1.9, e)), 1.5) },
    });
    const hs = t < .4 ? 0 : t < .75 ? (t - .4) / .35 * 1.2 : Math.max(0, 1.2 * (1 - (t - .75) / .25));
    if (hs > .22) f.heart = { x: 72 + Math.sin(t * 6) * 2, y: 26 - t * 10, s: hs, a: 1 };
    return f;
  },
  // Su içme: ön gövde alçalır, baş kaseye iner, dil suyu yalar (kase dalgalanır); kalça yukarıda, kuyruk rahat
  drink(t) {
    const w = t * 2 * Math.PI * 2, lap = Math.sin(w) > .1, k = Math.abs(Math.sin(w));
    return standBase({
      hip: P(29, 62), sho: P(52, 68), arch: -1.5,
      head: { x: 65, y: 71 + k * .7, rot: .56, eye: 'happy', tongue: lap },
      paws: { hn: fp(33, GROUND), hf: fp(27, GROUND), fn: fp(55, GROUND), ff: fp(50, GROUND) },
      tail: { base: P(19, 59), seg: 5.8, angles: tailWave(t, .2) },
      bowl: { x: 82, y: GROUND, ripple: lap ? k : 0, rx: -4 },
    });
  },
  // Koku takibi: baş yere inik, burun yerde zikzak çizer, yavaş ve dikkatli adımlar, kuyruk dik
  trail(t) {
    const w = t * 2 * Math.PI, bob = Math.sin(w * 2) * .5;
    return standBase({
      hip: P(33, 63 + bob * .3), sho: P(58, 65 + bob * .3), arch: -.5,
      head: { x: 69 + Math.sin(w) * 2.6, y: 72 + Math.sin(w * 2) * 1.1, rot: .7 + Math.sin(w) * .07, eye: 'open' },
      paws: { hn: stepPaw(37, t, TRAIL_STRIDE, 3), fn: stepPaw(61, t + .75, TRAIL_STRIDE, 3), hf: stepPaw(31, t + .5, TRAIL_STRIDE, 3), ff: stepPaw(56, t + .25, TRAIL_STRIDE, 3) },
      tail: { base: P(23, 60), seg: 5.8, angles: tailWave(t, .2, TAIL.map(a => a + .3)) },
    });
  },
  // Kazma: baş yere inik, ön patiler sırayla yeri geriye kazır, toprak geriye savrulur; kalça yukarıda, kuyruk sallanır
  dig(t) {
    const w = t * 2 * Math.PI * 3.5, a = Math.sin(w), b = Math.sin(w + Math.PI), e = t < .1 ? ease(t / .1) : t > .88 ? 1 - ease((t - .88) / .12) : 1;
    const pull = (v, x0) => { const k = (v + 1) / 2; return fp(x0 + 6 - k * 14, GROUND - Math.sin(k * Math.PI) * 8 * e, .5, -.4); };
    const dirt = [0, 1, 2, 3, 4].map(i => { const u = (t * 3.5 + i / 5) % 1; return { x: 53 - u * 24, y: 86 - Math.sin(u * Math.PI) * 11, r: .9 + (i % 2) * .5, a: e * Math.min(1, (1 - u) * 2) }; });
    return standBase({
      hip: P(33, 61 - Math.abs(a) * .3), sho: P(58, 66 + Math.abs(a) * .5), arch: -1.2,
      head: { x: 70, y: 73 + a * .8, rot: .6, eye: 'closed' },
      paws: { hn: fp(37, GROUND), hf: fp(31, GROUND), fn: pull(a, 56), ff: pull(b, 52) },
      tail: { base: P(23, 58), seg: 5.8, angles: tailWave(t * 2, .3, TAIL.map(a => a + .2)) },
      dirt,
    });
  },
};

const ANIMS = {
  stand: { frames: 12, fps: 8, loop: true },
  walk: { frames: 12, fps: 14, loop: true, speed: Math.round(WALK_STRIDE / (DUTY * 12 / 14)) },
  run: { frames: 8, fps: 16, loop: true, speed: 150 },
  sit: { frames: 12, fps: 6, loop: true },
  groom: { frames: 8, fps: 8, loop: true },
  stretch: { frames: 12, fps: 8, loop: false },
  sleep: { frames: 12, fps: 4, loop: true },
  purr: { frames: 10, fps: 8, loop: false },
  held: { frames: 9, fps: 8, loop: true, anchor: [41, 29] },
  fall: { frames: 4, fps: 10, loop: true },
  land: { frames: 4, fps: 14, loop: false },
  jump: { frames: 4, fps: 10, loop: true },
  watch: { frames: 8, fps: 6, loop: true },
  peek: { frames: 8, fps: 6, loop: true },
  pounce: { frames: 18, fps: 12, loop: false },
  knead: { frames: 8, fps: 6, loop: true },
  yawn: { frames: 14, fps: 8, loop: false },
  tailchase: { frames: 8, fps: 12, loop: true },
  scratch: { frames: 12, fps: 12, loop: false, hit: [74, 62] },
  tap: { frames: 18, fps: 12, loop: false, hit: [78, 56] },
  sniff: { frames: 20, fps: 10, loop: false, hit: [81, 45] },
  hiss: { frames: 14, fps: 10, loop: false },
  loaf: { frames: 12, fps: 4, loop: true },
  itch: { frames: 16, fps: 12, loop: false },
  shake: { frames: 12, fps: 16, loop: false },
  roll: { frames: 24, fps: 12, loop: false },
  sleepside: { frames: 12, fps: 4, loop: true },
  slowblink: { frames: 12, fps: 6, loop: false },
  welcome: { frames: 16, fps: 12, loop: false },
  drink: { frames: 12, fps: 8, loop: true },
  trail: { frames: 12, fps: 12, loop: true, speed: Math.round(TRAIL_STRIDE / (DUTY * 12 / 12)) },
  dig: { frames: 16, fps: 12, loop: false },
};

// ---- 128 px Piksel Sanatı Boru Hattı (cat.js ile birebir uyumlu) ----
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
      idx[y * W + x] = raw; continue;   // göz, ağız içi, dil ve efektler gölgelenmeden saf renginde kalır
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
  // dış çizgi: içerideki komşu rengin koyusu (koyu tüylerde görev çubuğunda erimesin diye hafif soğuk kenar)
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
  // zemin temas gölgesi: yalnızca yerdeyken ve ayak bandında canlı varsa (ayakların gerçek genişliğine oturur)
  if (shadow) {
    let minX = W, maxX = -1;
    for (let y = 114; y <= 120; y++) for (let x = 0; x < W; x++) if (cl[y * W + x] >= 0) {
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
    }
    if (maxX >= minX) {
      const cx = (minX + maxX) / 2, cy = 117.8, rx = Math.max(8, (maxX - minX) / 2 + 2), ry = 2.1;
      const x0 = Math.max(0, Math.floor(cx - rx)), x1 = Math.min(W - 1, Math.ceil(cx + rx));
      for (let y = 115; y <= 121; y++) for (let x = x0; x <= x1; x++) {
        const p4 = (y * W + x) * 4; if (d[p4 + 3] !== 0) continue;
        const dist = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2;
        if (dist <= 0.52) { d[p4] = 12; d[p4 + 1] = 16; d[p4 + 2] = 24; d[p4 + 3] = 58; }
        else if (dist <= 1.0) { d[p4] = 12; d[p4 + 1] = 16; d[p4 + 2] = 24; d[p4 + 3] = 28; }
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
  return kitten ? kittenPose(f, 50, anim === 'held' ? 34 : 88, anim === 'held') : f;
}
function renderFrame(anim, frame, coat = 'golden', kitten = false) {
  const prev = KITTEN; KITTEN = kitten;
  try { return pixelate(poseFor(anim, frame / ANIMS[anim].frames, kitten), COATS[coat] || DOG_COLORS, !AIR.has(anim)); }
  finally { KITTEN = prev; }
}
function buildSheet(coat = 'golden', kitten = false) {
  const names = Object.keys(ANIMS), maxF = Math.max(...names.map(k => ANIMS[k].frames));
  const cv = document.createElement('canvas'); cv.width = maxF * CELL; cv.height = names.length * CELL;
  const ctx = cv.getContext('2d');
  names.forEach((an, row) => {
    for (let i = 0; i < ANIMS[an].frames; i++) ctx.drawImage(renderFrame(an, i, coat, kitten), i * CELL, row * CELL);
  });
  return cv;
}
function buildThumbs() {
  const coats = Object.keys(COATS);
  const cv = document.createElement('canvas'); cv.width = coats.length * CELL; cv.height = 2 * CELL;
  const ctx = cv.getContext('2d');
  coats.forEach((c, i) => {
    ctx.drawImage(renderFrame('walk', 0, c, false), i * CELL, 0);
    ctx.drawImage(renderFrame('walk', 0, c, true), i * CELL, CELL);
  });
  return cv;
}
function drawIcon(size = 32, coatName = 'golden') {
  const cv = document.createElement('canvas'); cv.width = cv.height = size;
  const ctx = cv.getContext('2d');
  const c = COATS[coatName] || DOG_COLORS, br = Object.assign({}, BREED_BASE, BREED[coatName] || {});
  ctx.scale(size / 32, size / 32);
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  const head = () => {
    ctx.beginPath(); ctx.ellipse(16, 17.5, 11.5, 10.2, 0, 0, 2 * Math.PI);
  };
  // Kulaklar
  if (br.earStyle === 'floppy') {
    for (const dir of [-1, 1]) {
      ctx.beginPath(); ctx.ellipse(16 + dir * 11, 18.5, 4.2, 7.6, dir * .15, 0, 2 * Math.PI);
      ctx.fillStyle = mixHex(c.fur, c.stripe, .22); ctx.fill(); ctx.strokeStyle = c.ink; ctx.lineWidth = 1.4; ctx.stroke();
    }
  } else {
    const h = br.earStyle === 'corgi' ? 11 : 9.5;
    for (const dir of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(16 + dir * 4.5, 10); ctx.quadraticCurveTo(16 + dir * 10.5, 10 - h, 16 + dir * 11.5, 13.5); ctx.closePath();
      ctx.fillStyle = c.fur; ctx.fill(); ctx.strokeStyle = c.ink; ctx.lineWidth = 1.4; ctx.stroke();
    }
  }
  head(); ctx.fillStyle = c.fur; ctx.fill();
  ctx.save(); head(); ctx.clip();
  ctx.beginPath(); ctx.ellipse(16, 22.8, 7.8, 5.4, 0, 0, 2 * Math.PI); ctx.fillStyle = c.cream; ctx.fill();
  ctx.restore();
  head(); ctx.strokeStyle = c.ink; ctx.lineWidth = 1.5; ctx.stroke();
  for (const x of [11.2, 20.8]) {
    ctx.beginPath(); ctx.arc(x, 16.4, 2.7, 0, 2 * Math.PI); ctx.fillStyle = c.eye; ctx.fill();
    ctx.beginPath(); ctx.arc(x + .2, 16.6, 1.5, 0, 2 * Math.PI); ctx.fillStyle = c.pupil; ctx.fill();
    ctx.beginPath(); ctx.arc(x + .9, 15.5, .8, 0, 2 * Math.PI); ctx.fillStyle = '#fff'; ctx.fill();
  }
  ctx.beginPath(); ctx.ellipse(16, 21.4, 2.8, 2.0, 0, 0, 2 * Math.PI); ctx.fillStyle = c.nose; ctx.fill();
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
  return { id: 'dog', name: { tr: 'Köpek', en: 'Dog' }, logical: 96, feet: [50, GROUND], cell: CELL, kitten: KITTEN_SCALE, coats: Object.keys(COATS), anims };
}

if (typeof window !== 'undefined') Object.assign(window, { DOG_COLORS, COATS, ANIMS, POSES, drawCat, renderFrame, buildSheet, buildThumbs, buildIconStrip, petJson, drawIcon });
