// Kuş: beş tür (muhabbet kuşu, ara papağanı, sultan papağanı, cennet papağanı, kanarya), her biri kendi renkleriyle, yandan görünüş.
// Koordinatlar 96 birimlik hücrede; kuş sağa bakar. Tüneme noktası FEET'tir: kuyruk onun altına sarkar (pencere kenarına konunca öne taşar).

const FEET = [48, 56], MID = [50, 52];                   // ayaklar; uçarken gövdenin ortası
const SHARED = { ink: '#1a1420', white: '#ffffff', heart: '#e8475a', zee: '#cfe0ff', note: '#5a86d8', water: '#7cc4e8', cup: '#e9ecf4', mouth: '#a8505a' };
// Tür ölçüleri: bl/bd gövde boyu ve derinliği, hr baş, tail/tw kuyruk boyu ve eni, stand tünerken gövde açısı, span kanat
const KIND = {
  budgie: { bl: 25, bd: 14.5, hr: 7.6, tail: 25, tw: 5, stand: 60, span: 30, hook: .82, wingLen: 30, k: 1.02 },
  macaw: { bl: 33, bd: 18, hr: 9.4, tail: 34, tw: 6.4, stand: 62, span: 36, hook: 1.5, wingLen: 39, k: .95 },
  cockatiel: { bl: 27, bd: 14, hr: 7.4, tail: 29, tw: 4.6, stand: 58, span: 33, hook: .8, wingLen: 34, crest: 1, k: 1 },
  lovebird: { bl: 22, bd: 16.5, hr: 8.8, tail: 11, tw: 7, stand: 55, span: 26, hook: 1.12, wingLen: 26, k: 1.04 },
  canary: { bl: 24, bd: 14, hr: 6.9, tail: 18, tw: 5.6, stand: 42, span: 27, hook: 0, wingLen: 26, k: 1.02 },
};
// body göğüs-karın, head tepe, face yüz, back kanat örtüsü, mid orta örtü, fly uçuş tüyü, tail/tail2 kuyruk, mark kanat pullarının koyusu
const COATS = {}, groups = {};
function coat(kind, id, c) { COATS[id] = Object.assign({ kind, beak: '#caa25e', cere: '#b98a74', foot: '#a98a8e', eye: '#1a1420', ring: null, cheek: null, mark: null, rump: c.body }, c); (groups[kind] = groups[kind] || []).push(id); }
coat('budgie', 'budgie', { body: '#54bf3c', head: '#f3dc3e', face: '#f7e34a', back: '#dcd24a', mid: '#cfc83e', fly: '#3f5a38', tail: '#2b55a4', tail2: '#3b7a52', mark: '#25261e', cheek: '#6a58c8', spots: '#1c1a22', cere: '#5a78d0' });
coat('budgie', 'budgie_mavi', { body: '#4aa4e0', head: '#f4f6f8', face: '#ffffff', back: '#dde6ee', mid: '#c6d4e2', fly: '#3c4c66', tail: '#23417e', tail2: '#35609e', mark: '#22262e', cheek: '#6a58c8', spots: '#1c1a22', cere: '#4a68c4' });
coat('budgie', 'budgie_sari', { body: '#f4d93a', head: '#f8e452', face: '#fbec70', back: '#f7e45a', mid: '#f0d848', fly: '#f6efc0', tail: '#f2e6a4', tail2: '#ecd44a', mark: '#e0c23a', cheek: '#e6ecf6', cere: '#d99aa6', eye: '#8c1c2c' });
coat('budgie', 'budgie_mor', { body: '#8468cc', head: '#f2f0f8', face: '#ffffff', back: '#dcd6ea', mid: '#c4bada', fly: '#46406a', tail: '#33307c', tail2: '#5a4aa4', mark: '#262230', cheek: '#5a50b8', spots: '#1c1a22', cere: '#4a68c4' });
coat('macaw', 'macaw', { body: '#d3262a', head: '#dc2c2c', face: '#f4ece2', back: '#d3262a', mid: '#f0b92a', fly: '#1f5cb4', tail: '#c42228', tail2: '#2c62b4', beak: '#eadfca', beak2: '#2a2226', foot: '#5a5054', patch: 1 , eye: '#e9d774' });
coat('macaw', 'macaw_mavi', { body: '#f0a81e', head: '#2f8fd0', face: '#f6f2ea', back: '#2580cc', mid: '#2f94d8', fly: '#1c4ca0', tail: '#2264b8', tail2: '#d8961e', beak: '#2c282e', beak2: '#1e1a20', foot: '#4a4448', patch: 1, eye: '#e9d774', crown: '#3aa86a', chin: '#26282c' });
coat('macaw', 'macaw_yesil', { body: '#4f9a34', head: '#5cab3c', face: '#f0e6de', back: '#4a8f34', mid: '#6a9c3a', fly: '#2a68a8', tail: '#a8402c', tail2: '#3a78b0', beak: '#35302f', beak2: '#1e1a20', foot: '#4a4448', patch: 1, eye: '#e9d774', front: '#d0302c' });
coat('macaw', 'macaw_sumbul', { body: '#2c4cc8', head: '#3458d4', face: '#3458d4', back: '#2742b8', mid: '#3050cc', fly: '#1c2f8c', tail: '#2038a0', tail2: '#2a48b8', beak: '#322e36', beak2: '#1e1a20', foot: '#4a4448', ring: '#f2c62c', chin: '#f2c62c' });
coat('cockatiel', 'cockatiel', { body: '#8f929c', head: '#f2df62', face: '#f6e670', back: '#7c808c', mid: '#f4f2ec', fly: '#5e626e', tail: '#6a6e7a', tail2: '#8a8e98', beak: '#8a8288', cere: '#a89aa0', cheek: '#ee7a34', foot: '#8c7c80' });
coat('cockatiel', 'cockatiel_lutino', { body: '#fbf3d0', head: '#f8e25a', face: '#f9e670', back: '#fbf0c0', mid: '#ffffff', fly: '#f6ecb8', tail: '#f5e69c', tail2: '#f9f0c4', beak: '#eec8a8', cere: '#f0b8b0', cheek: '#f07832', eye: '#8c1c2c', foot: '#e0a8a0' });
coat('cockatiel', 'cockatiel_tarcin', { body: '#b4977c', head: '#f0dc78', face: '#f4e48a', back: '#a08268', mid: '#f4ecdc', fly: '#8a6c54', tail: '#987a60', tail2: '#b89a7c', beak: '#b09084', cere: '#c0a094', cheek: '#ec7c3a', foot: '#b08c84' });
coat('cockatiel', 'cockatiel_akyuz', { body: '#7f848f', head: '#f0f2f4', face: '#ffffff', back: '#6c717d', mid: '#fafafa', fly: '#4e525e', tail: '#585c68', tail2: '#7c808a', beak: '#7c767e', cere: '#968c94', foot: '#7c7278' });
coat('lovebird', 'lovebird', { body: '#7cc244', head: '#f0705a', face: '#f48a72', back: '#57a83a', mid: '#66b440', fly: '#2f5a3a', tail: '#4a9c40', tail2: '#3c74c0', beak: '#ead8ae', cere: '#f0a08c', rump: '#3a8ed4', foot: '#a89a98' });
coat('lovebird', 'lovebird_fischer', { body: '#6cbc3c', head: '#e8622c', face: '#ee5628', back: '#3f9a3a', mid: '#4ea83e', fly: '#2a5638', tail: '#3e9440', tail2: '#3a70bc', beak: '#e03a2a', cere: '#ffffff', ring: '#ffffff', collar: '#f2c43a', rump: '#3a70bc', foot: '#a89a98' });
coat('lovebird', 'lovebird_mavi', { body: '#7cc6e2', head: '#eef2f2', face: '#ffffff', back: '#4aa2cc', mid: '#5cb0d6', fly: '#2c4a78', tail: '#4a98c8', tail2: '#33589c', beak: '#e6d2bc', cere: '#d8c4c0', rump: '#5a6ed0', foot: '#a89a98' });
coat('lovebird', 'lovebird_maske', { body: '#6fbe4a', head: '#2e2422', face: '#2a2020', back: '#3f9a42', mid: '#4ea848', fly: '#284e38', tail: '#3e9440', tail2: '#3a70bc', beak: '#e23c30', cere: '#ffffff', ring: '#ffffff', collar: '#f6d83c', rump: '#4a7cc0', foot: '#a89a98' });
coat('canary', 'canary', { body: '#fbd82c', head: '#fcdc3a', face: '#fcdc3a', back: '#f4cc26', mid: '#f8d636', fly: '#f6ecc0', tail: '#f4dc78', tail2: '#fbeeb4', beak: '#eebfa0', foot: '#d89c90' });
coat('canary', 'canary_kirmizi', { body: '#ec5528', head: '#f0602e', face: '#f0602e', back: '#dc4822', mid: '#e85a30', fly: '#f0b49c', tail: '#e88460', tail2: '#f4b8a0', beak: '#ecb8a0', foot: '#c88478' });
coat('canary', 'canary_beyaz', { body: '#f4f4f0', head: '#fbfbf8', face: '#fbfbf8', back: '#e8e9e8', mid: '#f4f4f2', fly: '#ffffff', tail: '#e6e7e8', tail2: '#fafafa', beak: '#ecc4b4', foot: '#dba89c' });
coat('canary', 'canary_yesil', { body: '#c8c83a', head: '#b4b834', face: '#c4c83e', back: '#7c8a34', mid: '#94a03c', fly: '#3c4030', tail: '#4a4e36', tail2: '#7c8440', beak: '#8a7468', mark: '#3c4428', foot: '#7c5c54' });

let Y = false;                                          // yavru: kısa kuyruk, iri baş ve göz, kısa gaga
const P0 = { a: null, x: 0, y: 0, hx: 0, hy: 0, tilt: 0, fluff: 0, tail: 0, spread: 0, crest: .35, eye: 1, beak: 0, wing: 'fold', w1: 0, w2: 0, lift: 0, legs: 'perch', tuck: 0, step: 0, front: 1 };

function drawBird(ctx, c, pose) {
  const p = Object.assign({}, P0, pose), K0 = KIND[c.kind], yk = Y ? { tail: .5, hr: 1.13, bl: .9, bd: 1.04, span: .8 } : { tail: 1, hr: 1, bl: 1, bd: 1, span: 1 };
  const S = K0.k, bl = K0.bl * yk.bl * S, bd = K0.bd * yk.bd * S * (1 + p.fluff * .2), hr = K0.hr * yk.hr * S * (1 + p.fluff * .06), tl = K0.tail * yk.tail * S;
  const A = (p.a == null ? K0.stand : p.a) * PI / 180, u = [cos(A), -sin(A)], v = [sin(A), cos(A)];
  const air = p.legs === 'fly' || p.legs === 'reach';
  let C;
  if (air || p.legs === 'dangle') C = [MID[0] + p.x, MID[1] + p.y];
  else {                                                 // ayaklar yerinde kalır, gövde onların üstünde kurulur
    const lx = -bl * .3, ly = bd * .4 + 1.6 * S;
    C = [FEET[0] + p.x - (u[0] * lx + v[0] * ly), FEET[1] + p.y - (u[1] * lx + v[1] * ly)];
    if (p.legs === 'cling') C = [FEET[0] + p.x - bd * .5 - 3.4, FEET[1] + p.y - 7];
  }
  const L = (x, y) => [C[0] + u[0] * x + v[0] * y, C[1] + u[1] * x + v[1] * y];
  const neck = L(bl * .34, -bd * .06), up = air ? [bl * .3 * cos(A) + hr * .35, -hr * .35 - bl * .2 * sin(A)] : [hr * .16 + bl * .1 * cos(A), -hr * .74];
  const H0 = [neck[0] + up[0], neck[1] + up[1]], back = L(bl * .12, -bd * .62);
  const H = [lerp(H0[0], back[0] - hr * .1, p.tuck) + p.hx, lerp(H0[1], back[1] - hr * .5, p.tuck) + p.hy];
  const far = p.wing === 'open' ? { ...p, w1: p.w1 - .1, w2: p.w2 - .12 } : null;

  if (far) openWing(ctx, c, L, u, v, bl, bd, K0.span * S * yk.span, far, true);
  tail(ctx, c, K0, L, A, bl, bd, tl, p);
  if (!air && p.legs !== 'dangle') legs(ctx, c, L, bl, bd, p, true);

  // gövde: sırt düz, göğüs dolgun; boyun başa doğru yumuşak geçer
  const hdir = Math.atan2(H[1] - neck[1], H[0] - neck[0]), hn = [-sin(hdir), cos(hdir)];
  const body = g => spline(g, [L(-bl * .62, -bd * .06), L(-bl * .42, -bd * .33), L(-bl * .05, -bd * .5), L(bl * .26, -bd * .44),
    [lerp(neck[0], H[0], .65) - hn[0] * hr * .84, lerp(neck[1], H[1], .65) - hn[1] * hr * .84], [H[0] + cos(hdir) * hr * .3, H[1] + sin(hdir) * hr * .3],
    [lerp(neck[0], H[0], .5) + hn[0] * hr * .86, lerp(neck[1], H[1], .5) + hn[1] * hr * .86], L(bl * .3, bd * .47), L(bl * .02, bd * .56), L(-bl * .3, bd * .4), L(-bl * .56, bd * .14)]);
  part(ctx, body, c.body, {
    shade: [C[0] - bd * .5, C[1] - bl * .5, C[0] + bd * .35, C[1] + bl * .55], hi: .2, lo: .34,
    paint: g => {
      g.fillStyle = c.back; g.beginPath(); spline(g, [L(-bl * .7, -bd * .7), L(bl * .5, -bd * .8), L(bl * .42, -bd * .3), L(0, -bd * .1), L(-bl * .5, bd * .06)]); g.fill();
      g.fillStyle = c.rump; g.beginPath(); spline(g, [L(-bl * .75, -bd * .5), L(-bl * .4, -bd * .5), L(-bl * .42, bd * .06), L(-bl * .75, bd * .2)]); g.fill();
      if (c.collar) { g.fillStyle = c.collar; g.beginPath(); circle(g, H[0], H[1] + hr * .55, hr * 1.42, hr * 1.1); g.fill(); }
      // göğüs tüyleri: küçük, sıralı yaylar
      for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) {
        const q = L(-bl * .38 + i * bl * .15 + (j % 2) * bl * .07, bd * (.04 + j * .15));
        g.beginPath(); g.arc(q[0], q[1], 2 * S, -A + .3 + PI * .5, -A + PI * 1.4); g.strokeStyle = dark(c.body, .34) + '66'; g.lineWidth = .7; g.stroke();
      }
    } });
  if (!air && p.legs !== 'dangle') legs(ctx, c, L, bl, bd, p, false);
  if (p.legs === 'reach' || p.legs === 'dangle') hangLegs(ctx, c, L, bl, bd, p);
  if (p.tuck < .5) head(ctx, c, K0, H, hr, p, S);
  if (p.wing === 'open') openWing(ctx, c, L, u, v, bl, bd, K0.span * S * yk.span, p, false);
  else foldWing(ctx, c, L, bl, bd, K0.wingLen * S * (Y ? .84 : 1), p);
  if (p.tuck >= .5) head(ctx, c, K0, H, hr, p, S);
}

function tail(ctx, c, K, L, A, bl, bd, tl, p) {
  const r = L(-bl * .5, -bd * .02), a = A + (p.tail || 0), d = [-cos(a), sin(a)], n = [sin(a), cos(a)], w = K.tw * (Y ? .85 : 1), notch = c.kind === 'canary';
  const count = 5, sp = .035 + p.spread * .16;
  for (let i = 0; i < count; i++) {
    const o = i - (count - 1) / 2, k = Math.abs(o) / 2, ang = o * sp, dd = [d[0] * cos(ang) - d[1] * sin(ang), d[0] * sin(ang) + d[1] * cos(ang)];
    const len = tl * (notch ? .86 + k * .14 : tl > 14 ? 1 - k * .44 : 1 - k * .1), b = [r[0] + n[0] * o * w * .16, r[1] + n[1] * o * w * .16], e = [b[0] + dd[0] * (len + bl * .1), b[1] + dd[1] * (len + bl * .1)];
    const hw = w * .26, nn = [-dd[1], dd[0]];
    part(ctx, g => spline(g, [[b[0] - nn[0] * hw * .7, b[1] - nn[1] * hw * .7], [lerp(b[0], e[0], .55) - nn[0] * hw, lerp(b[1], e[1], .55) - nn[1] * hw], e, [lerp(b[0], e[0], .55) + nn[0] * hw, lerp(b[1], e[1], .55) + nn[1] * hw], [b[0] + nn[0] * hw * .7, b[1] + nn[1] * hw * .7]]),
      Math.abs(o) > 1 ? c.tail2 : c.tail, { edge: .5, edgeA: .4, shade: [r[0] - 6, r[1], r[0] + 6, r[1] + tl], hi: .16, lo: .3 });
  }
}

// Kapalı kanat: omuzdan kuyruk üstüne uzanan üç katlı örtü (küçük örtü, orta bant, uçuş tüyleri)
function foldWing(ctx, c, L, bl, bd, wl, p) {
  const lift = p.lift, W = (x, y) => L(x, y - lift * 3), x0 = bl * .34, x1 = x0 - wl;
  const shape = g => spline(g, [W(x0, -bd * .1), W(x0 - wl * .16, -bd * .42), W(x0 - wl * .5, -bd * .47), W(x0 - wl * .82, -bd * .28), W(x1, -bd * (.1 + lift * .3)), W(x0 - wl * .72, bd * .12), W(x0 - wl * .4, bd * .27), W(x0 - wl * .1, bd * .2)]);
  const a = W(x0, 0), b = W(x0 - wl * .4, bd * .3);
  part(ctx, shape, c.back, { shade: [W(x0 - wl * .3, -bd * .5)[0], W(x0 - wl * .3, -bd * .5)[1], b[0] + 2, b[1] + 4], hi: .3, lo: .3, edge: .8, edgeA: .5,
    paint: g => {
      // uçuş tüyleri: uca doğru uzanan şeritler
      for (let i = 0; i < 7; i++) {
        const y0 = lerp(.3, -.24, i / 6) * bd, s = W(x0 - wl * lerp(.4, .5, i / 6), y0), e = W(x1 + wl * i * .035, -bd * (.12 + i * .012));
        line(g, [s, W(x0 - wl * .72, lerp(y0, -bd * .1, .45) + bd * .02), e], c.fly, bd * .17);
        line(g, [W(x0 - wl * .42, y0 + bd * .05), W(x0 - wl * .72, lerp(y0, -bd * .1, .45) + bd * .07), e], dark(c.fly, .5), .55);
      }
      g.fillStyle = c.mid; g.beginPath(); spline(g, [W(x0 - wl * .1, bd * .34), W(x0 - wl * .32, bd * .36), W(x0 - wl * .56, bd * .16), W(x0 - wl * .56, -bd * .02), W(x0 - wl * .4, bd * .06), W(x0 - wl * .16, bd * .12)]); g.fill();
      scallops(g, W, c, x0, wl, bd);
    } });
}
function scallops(g, W, c, x0, wl, bd) {
  const m = c.mark || dark(c.back, .4), strong = !!c.mark;
  for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) {
    const k = .06 + i * .085 + (j % 2) * .042, q = W(x0 - wl * k, bd * (-.36 + j * .16)), e = W(x0 - wl * (k + .075), bd * (-.36 + j * .16) + .4), s = W(x0 - wl * k, bd * (-.36 + j * .16) + 2);
    line(g, [q, e, s], strong ? m : m + '90', strong ? 1.05 : .7);
  }
}

// Açık kanat: omuz → bilek → uç. w1 ön kol, w2 elin yükseliş açısı (radyan, + yukarı); izdüşüm yandan, hafif alttan bakış
function openWing(ctx, c, L, u, v, bl, bd, span, p, farSide) {
  const sh = L(bl * (farSide ? .3 : .22), -bd * (farSide ? .4 : .3)), f = farSide ? .3 : 0, fold = p.wfold || 0;
  const vis = a => sin(a) + (a < 0 ? -.1 : .1);                                    // tam yatayda bile ince bir şerit görünür
  const wr = [sh[0] + u[0] * span * .16 * (1 - fold), sh[1] - vis(p.w1) * span * .42 + u[1] * span * .1];
  const back = [-u[0], -u[1]], sweep = .3 + fold * .5;
  const hand = [back[0] * sweep, -vis(p.w2)];
  const tint = col => farSide ? dark(col, f) : col, N = 6, M = 7, chord = span * .46;
  const flip = p.w1 + p.w2 < 0;
  const feather = (root, dir, len, w, col) => {
    const l = Math.hypot(dir[0], dir[1]) || 1, d = [dir[0] / l, dir[1] / l], n = [-d[1], d[0]], e = [root[0] + d[0] * len, root[1] + d[1] * len], m = [root[0] + d[0] * len * .6, root[1] + d[1] * len * .6];
    part(ctx, g => spline(g, [[root[0] - n[0] * w * .35, root[1] - n[1] * w * .35], [m[0] - n[0] * w * .5, m[1] - n[1] * w * .5], [e[0] - n[0] * w * .16, e[1] - n[1] * w * .16], [e[0] + n[0] * w * .16, e[1] + n[1] * w * .16], [m[0] + n[0] * w * .5, m[1] + n[1] * w * .5], [root[0] + n[0] * w * .35, root[1] + n[1] * w * .35]]), col, { edge: .5, edgeA: .4 });
  };
  const tip = [wr[0] + hand[0] * span * .3, wr[1] + hand[1] * span * .3];
  // el uçuş tüyleri uçtan bileğe, sonra kol tüyleri bilekten gövdeye: üst üste binme gerçekteki gibi
  for (let i = 0; i < M; i++) {
    const s = 1 - i / M, root = [lerp(wr[0], tip[0], s), lerp(wr[1], tip[1], s)], d = [lerp(back[0], hand[0], s * .95), lerp(back[1] + hand[1] * .35, hand[1], s)];
    const hl = Math.hypot(hand[0], hand[1]);
    feather(root, d, span * lerp(.44, .56 * clamp(hl, .4, 1), s), span * .13, tint(i % 2 ? c.fly : light(c.fly, .08)));
  }
  for (let i = 0; i < N; i++) {
    const s = 1 - i / N, root = [lerp(sh[0], wr[0], s) + back[0] * span * .05, lerp(sh[1], wr[1], s)];
    feather(root, [back[0], back[1] + hand[1] * .3 * s], chord * (1 - .1 * (1 - s)), span * .15, tint(i % 2 ? c.fly : light(c.fly, .08)));
  }
  // örtüler: orta bant ve omuz
  const band = (k0, k1, col, scal) => part(ctx, g => spline(g, [sh, [lerp(sh[0], wr[0], .55) + u[0] * 1.5, lerp(sh[1], wr[1], .55)], [wr[0] + u[0] * 1.6, wr[1]], [lerp(wr[0], tip[0], .7), lerp(wr[1], tip[1], .7)],
    [lerp(wr[0], tip[0], .5) + back[0] * chord * k0, lerp(wr[1], tip[1], .5) + back[1] * chord * k0 + hand[1] * 2], [wr[0] + back[0] * chord * k1, wr[1] + back[1] * chord * k1 + hand[1] * 2], [lerp(sh[0], wr[0], .3) + back[0] * chord * k1 * 1.1, lerp(sh[1], wr[1], .3) + back[1] * chord * k1 * 1.1], [sh[0] + back[0] * chord * k1, sh[1] + back[1] * chord * k1]]),
    tint(col), { edge: .5, edgeA: .34, shade: flip ? null : [wr[0], Math.min(wr[1], sh[1]) - 2, wr[0] - 4, Math.max(wr[1], sh[1]) + 4], hi: .22, lo: .18, paint: scal && (g => {
      const m = c.mark || dark(col, .36);
      for (let i = 0; i < 7; i++) for (let j = 0; j < 3; j++) { const s = (i + (j % 2) * .5) / 7, q = [lerp(sh[0], tip[0], s) + back[0] * (2 + j * chord * .16), lerp(sh[1], tip[1], s) + back[1] * (2 + j * chord * .16)]; line(g, [[q[0], q[1] - 1.2], [q[0] + back[0] * 1.6, q[1] + back[1] * 1.6], [q[0], q[1] + 1.2]], c.mark ? m : m + 'a0', c.mark ? .95 : .7); }
    }) });
  band(.42, .62, c.mid, false);
  band(.2, .38, c.back, true);
}

function legs(ctx, c, L, bl, bd, p, farSide) {
  if (p.legs === 'cling') {
    const x = FEET[0] + p.x, y = FEET[1] + p.y + (farSide ? -7 : 2), b = L(-bl * (farSide ? -.06 : .16), bd * .42);
    line(ctx, [b, [x - 2, y]], farSide ? dark(c.foot, .35) : c.foot, 2.2);
    for (const o of [-2.4, 0, 2.4]) line(ctx, [[x - 2, y], [x, y + o]], farSide ? dark(c.foot, .35) : c.foot, 1.5);
    return;
  }
  const s = farSide ? 1 : -1, st = p.step * s, up = p.one && farSide ? 4.5 : Math.max(0, st) * 3, x = FEET[0] + p.x + (farSide ? 3 : -1.6) + (p.step ? sin(p.stepT * TAU + (farSide ? PI : 0)) * 3.4 : 0), y = FEET[1] - up, col = farSide ? dark(c.foot, .35) : c.foot;
  const b = L(-bl * .2 + (farSide ? 1.5 : -1), bd * .3);
  line(ctx, [b, [x - .4, y - 1.4]], col, c.kind === 'canary' ? 1.7 : 2.5);
  for (const o of [-3, 2.6, 4.4]) line(ctx, [[x - .4, y - 1.4], [x + o, y - .3]], col, 1.6);
}
function hangLegs(ctx, c, L, bl, bd, p) {
  for (const [o, col] of [[2.4, dark(c.foot, .35)], [-1, c.foot]]) {
    const b = L(-bl * .14 + o, bd * .44), e = p.legs === 'reach' ? [b[0] + 4, b[1] + 6.5] : [b[0] + sin((p.kick || 0) + o) * 2.6 - 1, b[1] + 7];
    line(ctx, [b, e], col, 2.2);
    for (const t of [-1.8, .4, 2.4]) line(ctx, [e, [e[0] + t, e[1] + 2.2]], col, 1.3);
  }
}

function head(ctx, c, K, H, r, p, S) {
  ctx.save(); ctx.translate(H[0], H[1]); ctx.rotate(p.tilt); if (p.look < 0) ctx.scale(-1, 1);
  const parrot = K.hook > 0;
  if (K.crest) {                                        // ibik: heyecanda dikilir, dinlenirken geriye yatar
    for (let i = 0; i < 4; i++) { const a = -PI * (.62 + (1 - p.crest) * .26) - i * .13, l = r * (1.75 - i * .18) * (Y ? .6 : 1), b = [r * (.12 - i * .2), -r * .72], e = [b[0] + cos(a) * l, b[1] + sin(a) * l]; line(ctx, [b, [lerp(b[0], e[0], .5) + .6, lerp(b[1], e[1], .5) - 1], [e[0] - 1.2, e[1]]], i % 2 ? c.head : dark(c.head, .16), 1.7); }
  }
  const bk = parrot ? K.hook * S * (Y ? .86 : 1) : 1, bx = r * .72, by = r * .1, open = p.beak;
  if (parrot) {
    if (open > .05) { ctx.fillStyle = SHARED.mouth; ctx.beginPath(); circle(ctx, bx + 1.2 * bk, by + 2.6 * bk, 1.7 * bk, 1.8 * bk); ctx.fill(); }
    part(ctx, g => spline(g, [[bx - 1, by + 2 * bk + open], [bx + 1.8 * bk, by + 2.4 * bk + open * 2.4], [bx + 2.4 * bk, by + 3.6 * bk + open * 2.8], [bx + .6 * bk, by + 4.8 * bk + open * 2], [bx - 1.6, by + 4 * bk]]), c.beak2 || dark(c.beak, .2), { edge: .5 });
  } else {
    if (open > .05) part(ctx, g => poly(g, [[bx - .4, by + .4], [bx + 4, by + 1.2 + open * 2.6], [bx - .6, by + 2.4 + open]]), dark(c.beak, .12), { edge: .4 });
  }
  part(ctx, g => { circle(g, 0, 0, r * 1.02, r * .98); }, c.head, { edge: 0, shade: [-r * .6, -r, r * .5, r * 1.1], hi: .3, lo: .26,
    paint: g => {
      if (c.crown) { g.fillStyle = c.crown; g.beginPath(); circle(g, r * .5, -r * .74, r * .5, r * .4); g.fill(); }
      if (c.front) { g.fillStyle = c.front; g.beginPath(); circle(g, r * .74, -r * .48, r * .4, r * .36); g.fill(); }
      if (c.kind !== 'canary' && !c.patch) { g.fillStyle = c.face; g.beginPath(); circle(g, r * .62, r * .26, r * .82, r * .78); g.fill(); }
      if (c.patch) {                                    // ara papağanının tüysüz yanağı ve ince tüy çizgileri
        g.fillStyle = c.face; g.beginPath(); spline(g, [[r * .9, -r * .5], [r * .22, -r * .52], [-r * .06, r * .06], [r * .16, r * .62], [r * .7, r * .74], [r * 1.1, r * .3]]); g.fill();
        for (let i = 0; i < 3; i++) line(g, [[r * .02 + i * .7, r * (.14 + i * .2)], [r * .5, r * (.2 + i * .19)], [r * .8, r * (.24 + i * .16)]], dark(c.body, .2), .5);
      }
      if (c.chin) { g.fillStyle = c.chin; g.beginPath(); circle(g, r * .62, r * .92, r * .36, r * .24); g.fill(); }
      if (c.kind === 'budgie') {                        // ense ve alın çizgileri (yavruda alna kadar), boğaz benekleri, menekşe yanak
        for (let i = 0; i < (Y ? 6 : 5); i++) { g.beginPath(); g.arc(r * .75, r * .1, r * (1.02 + i * .19) * (Y ? .8 : 1), PI * .94, PI * 1.62); g.strokeStyle = c.mark; g.lineWidth = .85; g.stroke(); }
        g.fillStyle = c.cheek; g.beginPath(); circle(g, r * .22, r * .66, r * .3, r * .2, .5); g.fill();
        if (c.spots) { g.fillStyle = c.spots; for (const [x, y] of [[.62, .86], [.02, .9]]) { g.beginPath(); circle(g, r * x, r * y, .95); g.fill(); } }
      } else if (c.cheek) { g.fillStyle = c.cheek; g.beginPath(); circle(g, -r * .06, r * .3, r * .32); g.fill(); g.fillStyle = light(c.cheek, .25); g.beginPath(); circle(g, -r * .12, r * .2, r * .13); g.fill(); }
    } });
  if (parrot) {
    part(ctx, g => spline(g, [[bx - 1.2, by - 2.6 * bk], [bx + 1.4 * bk, by - 2.6 * bk], [bx + 3.7 * bk, by - .4 * bk], [bx + 3.9 * bk, by + 2.4 * bk], [bx + 3 * bk, by + 4.6 * bk], [bx + 2.4 * bk, by + 2.6 * bk], [bx + .8 * bk, by + 2 * bk], [bx - 1.4, by + 2.2 * bk]]), c.beak, { edge: .55, shade: [bx, by - 3 * bk, bx + 3 * bk, by + 5 * bk], hi: .45, lo: .34 });
    if (!c.patch && !c.beak2) { ctx.fillStyle = c.cere; ctx.beginPath(); circle(ctx, bx + .5 * bk, by - 2.1 * bk, 1.5 * bk, 1.15 * bk, .4); ctx.fill(); ctx.fillStyle = dark(c.cere, .5); ctx.beginPath(); circle(ctx, bx + .7 * bk, by - 2 * bk, .45); ctx.fill(); }
  } else part(ctx, g => poly(g, [[bx - .5, by - 1.9], [bx + 2.4, by - 1.2 - open * .6], [bx + 4.6, by + .4 - open * 1.2], [bx - .6, by + 1.2]]), c.beak, { edge: .35, shade: [bx, by - 2, bx + 2, by + 2], hi: .3, lo: .3 });
  // göz: halkası, iris, göz bebeği, parıltı; kırparken alttan kapanan göz kapağı
  const ex = r * .34, ey = -r * .16, er = (c.patch ? 1.55 : 1.62) * S * (Y ? 1.2 : 1);
  if (c.ring) { ctx.fillStyle = c.ring; ctx.beginPath(); circle(ctx, ex, ey, er + 1.15); ctx.fill(); }
  else if (!c.patch) { ctx.fillStyle = dark(c.kind === 'canary' ? c.head : c.face, .22); ctx.beginPath(); circle(ctx, ex, ey, er + .55); ctx.fill(); }
  if (p.eye > .35) {
    ctx.fillStyle = c.patch && !Y ? c.eye : c.eye === '#8c1c2c' ? c.eye : SHARED.ink; ctx.beginPath(); circle(ctx, ex, ey, er, er * clamp(p.eye + .1)); ctx.fill();
    ctx.fillStyle = SHARED.ink; ctx.beginPath(); circle(ctx, ex + .1, ey, er * (c.patch ? .62 : .66), er * .68 * p.eye); ctx.fill();
    ctx.fillStyle = SHARED.white; ctx.fillRect(ex - .95, ey - 1.25, .85, .85);
  } else line(ctx, [[ex - er, ey + .1], [ex, ey + .7], [ex + er, ey + .1]], dark(c.kind === 'canary' ? c.head : c.face, .72), 1);
  ctx.restore();
}

function note(ctx, x, y, s, a) {
  if (a < .3) return;
  ctx.fillStyle = SHARED.note; ctx.beginPath(); circle(ctx, x, y, 1.9 * s, 1.5 * s, -.3); ctx.fill();
  line(ctx, [[x + 1.6 * s, y], [x + 1.6 * s, y - 6 * s]], SHARED.note, 1.1, false); line(ctx, [[x + 1.6 * s, y - 6 * s], [x + 4 * s, y - 4.4 * s]], SHARED.note, 1.3, false);
}
const blink = (t, ...at) => at.some(a => t >= a && t < a + .07) ? 0 : 1;
const looks = (t, seq) => { const i = Math.floor(t * seq.length) % seq.length, k = smooth((t * seq.length % 1) * 4), a = seq[(i + seq.length - 1) % seq.length], b = seq[i]; return lerp(a, b, k); };   // kuş başı kısa, keskin hareketlerle döner
// Kanat çırpma: iniş vuruşu uzun ve kanat açık, çıkışta bilek kırılıp el geriye katlanır
const beat = t => { const d = t < .56 ? t / .56 : (t - .56) / .44, down = t < .56, e = .5 - .5 * cos(d * PI); return down ? { w1: lerp(1, -.62, e), w2: lerp(1.15, -.72, clamp(e * 1.15 - .12)), wfold: 0, y: -sin(d * PI) * 1.6 } : { w1: lerp(-.62, 1, e), w2: lerp(-.95, 1.05, clamp(e * 1.5 - .5)), wfold: sin(d * PI) * .9, y: sin(d * PI) * 1.4 }; };

const ANIMS = {
  stand: { frames: 16, fps: 7, loop: true }, walk: { frames: 8, fps: 12, loop: true, speed: 24 }, sit: { frames: 12, fps: 4, loop: true },
  groom: { frames: 16, fps: 10, loop: true }, stretch: { frames: 16, fps: 9, loop: false }, sleep: { frames: 12, fps: 4, loop: true },
  purr: { frames: 14, fps: 10, loop: false }, held: { frames: 8, fps: 14, loop: true, anchor: [46, 44] }, land: { frames: 6, fps: 14, loop: false },
  jump: { frames: 6, fps: 16, loop: false }, fly: { frames: 8, fps: 17, loop: true, anchor: MID }, glide: { frames: 6, fps: 8, loop: true, anchor: MID },
  turn: { frames: 6, fps: 15, loop: false, anchor: MID }, cling: { frames: 12, fps: 6, loop: true }, watch: { frames: 12, fps: 8, loop: true },
  peek: { frames: 10, fps: 6, loop: true }, sing: { frames: 20, fps: 12, loop: false }, shake: { frames: 12, fps: 18, loop: false },
  welcome: { frames: 16, fps: 14, loop: false }, drink: { frames: 16, fps: 8, loop: true },
};
const POSE = {
  stand: t => ({ hx: looks(t, [0, 0, 1.2, 1.2, -.6, 0]), tilt: looks(t, [0, .22, .22, -.12, -.12, 0]), y: 0, fluff: .04 + .04 * sin(t * TAU), tail: .05 * sin(t * TAU * 2), eye: blink(t, .3, .8) }),
  sit: t => ({ a: -9, rel: 1, fluff: .55 + .05 * sin(t * TAU), hy: 1.6, hx: -.6, tilt: .06 * sin(t * TAU), one: true, eye: t > .5 && t < .85 ? 0 : 1, crest: .15 }),
  walk: t => ({ step: sin(t * TAU) || .01, stepT: t, a: -14, rel: 1, y: -Math.abs(sin(t * TAU)) * 1.1, hx: 1.6 * sin(t * TAU * 2), tail: .06 * sin(t * TAU), tilt: .05 * sin(t * TAU) }),
  groom: t => { const k = pulse(t, .04, .96, .16), w = sin(t * TAU * 4) * k; return { tuck: k * .62, look: k > .5 ? -1 : 1, tilt: k * (.55 + w * .12), hy: k * (4 + w * 1.4), hx: k * (3.4 + w * .5), lift: k * .35, fluff: .3 * k, eye: k > .6 ? 0 : 1, beak: k * .3 }; },
  stretch: t => { const k = pulse(t, .06, .92, .24); return k > .15 ? { a: -14 * k, rel: 1, wing: 'open', w1: -.45 * k, w2: -.95 * k, wfold: .5, oneWing: 1, spread: k * .9, tail: -.12 * k, hy: 1 * k, eye: 1 } : { tail: 0 }; },
  sleep: t => ({ tuck: 1, look: -1, fluff: .75 + .07 * sin(t * TAU), eye: 0, crest: 0, tilt: .35, one: true, a: -6, rel: 1, hy: 1.2, z: t }),
  purr: t => { const k = pulse(t, 0, 1, .15); return { fluff: .45 * k, hy: k * 2.4 * sin(t * TAU * 3), tilt: .12 * sin(t * TAU * 3) * k, eye: k > .6 ? 0 : 1, crest: .8, tail: .1 * sin(t * TAU * 5), hearts: t }; },
  held: t => { const b = beat(t); return { legs: 'dangle', a: 34, wing: 'open', w1: b.w1 * .55 - .1, w2: b.w2 * .55 - .2, wfold: .55, beak: .5 * (sin(t * TAU) > 0 ? 1 : .3), crest: 1, kick: t * TAU, tail: .12 * sin(t * TAU), spread: .5, y: 2 }; },
  fly: t => { const b = beat(t); return Object.assign(b, { legs: 'fly', a: 10, wing: 'open', crest: 0, tail: .04, spread: .12 }); },
  glide: t => ({ legs: 'fly', a: 6, wing: 'open', w1: .42 + .05 * sin(t * TAU), w2: .3 + .09 * sin(t * TAU + .8), crest: 0, spread: .55, tail: .02, y: .3 * sin(t * TAU) }),
  turn: t => ({ legs: 'fly', a: 16, wing: 'open', w1: .8 - t * 1.2, w2: .7 - t * 1.2, spread: .8, squash: cos(t * PI), crest: 0 }),
  jump: t => t < .3 ? { a: -24, rel: 1, y: 1.6, wing: 'open', w1: .7, w2: .7, wfold: .3 } : { a: 40, x: t * 3, y: -t * 7, wing: 'open', w1: lerp(.8, -.6, (t - .3) / .6), w2: lerp(.8, -.7, (t - .3) / .6), spread: .6 },
  land: t => t < .72 ? { rel: 1, a: lerp(12, 0, t), y: lerp(-5, 0, smooth(t / .4)), wing: 'open', w1: lerp(.6, .45, t), w2: lerp(.35, .05, t), wfold: lerp(.45, 1, t), spread: 1 - t, tail: .15 } : { a: -10, rel: 1, y: .6, hy: 1, fluff: .1, lift: .4 },
  cling: t => ({ legs: 'cling', a: 82, hx: looks(t, [0, -.8, -.8, .4, 0]), tilt: looks(t, [0, -.3, -.3, .2, 0]), look: t > .35 && t < .75 ? -1 : 1, tail: -.1 + .04 * sin(t * TAU * 2), eye: blink(t, .3, .84) }),
  watch: t => ({ hx: 1.4, hy: -.6, tilt: looks(t, [.1, .42, .42, -.26, -.26, .1]), crest: 1, eye: blink(t, .62) }),
  peek: t => ({ a: -52, rel: 1, hx: 2.5, hy: 5 + sin(t * TAU), tilt: .55 + .12 * sin(t * TAU), tail: .1, crest: .7, eye: blink(t, .5) }),
  sing: t => { const k = pulse(t, .04, .96, .1), s = Math.max(0, sin(t * TAU * 5)) * k; return { a: 6 * k, rel: 1, hy: -1.4 * k - s * .6, tilt: -.26 * k, beak: s, crest: .6 + .4 * k, fluff: .18 * k + .1 * s, tail: .05 * s, notes: k > .5 ? t : null }; },
  shake: t => { const k = pulse(t, 0, 1, .2), s = sin(t * TAU * 5) * k; return { fluff: .85 * k, x: s * 1.1, tilt: s * .28, lift: .6 * k, tail: s * .16, spread: k * .6, eye: k > .4 ? 0 : 1 }; },
  welcome: t => { const k = pulse(t, .04, .9, .14), b = beat(t * 3 % 1); return k > .3 ? { a: 6, rel: 1, wing: 'open', w1: .35 + b.w1 * .5, w2: .4 + b.w2 * .5, wfold: b.wfold * .5, spread: .5, crest: 1, beak: sin(t * TAU * 3) > 0 ? .8 : 0, notes: t } : { crest: 1 }; },
  drink: t => { const d = pulse(t, .02, .5, .17), h = pulse(t, .5, .98, .16); return { a: -52 * d + 4 * h, rel: 1, hx: 4 * d, hy: 9 * d - 2 * h, tilt: .5 * d - .6 * h, beak: d * .4 + (h > .5 ? .3 * Math.max(0, sin(t * 60)) : 0), cup: 1, dip: d, eye: h > .7 ? 0 : 1 }; },
};
function frame(anim, i, coatId, young) {
  Y = young;
  const c = COATS[coatId], A = ANIMS[anim], t = A.loop ? i / A.frames : i / Math.max(1, A.frames - 1), p = POSE[anim](t);
  if (p.rel) p.a = KIND[c.kind].stand + p.a;
  const cv = pixelate(ctx => {
    if (p.squash != null) { ctx.translate(48, 0); const s = p.squash; ctx.scale(Math.sign(s || 1) * Math.max(.3, Math.abs(s)), 1); ctx.translate(-48, 0); }
    drawBird(ctx, c, p);
    if (p.cup) { part(ctx, g => { g.moveTo(63, 49); g.lineTo(80, 49); g.lineTo(77, 56); g.lineTo(66, 56); g.closePath(); }, SHARED.cup, { edge: .6, shade: [63, 48, 80, 57], hi: .2, lo: .3 }); ctx.fillStyle = SHARED.water; ctx.beginPath(); circle(ctx, 71.5, 49.6, 7.2, 1.3); ctx.fill(); }
    if (p.hearts != null) rising(p.hearts, 2, 62, 20, 8, 14, (x, y, u) => heart(ctx, x, y, .6 + .3 * u, 1 - u * .6));
    if (p.notes != null) rising(p.notes * 2, 2, 68, 24, 14, 18, (x, y, u) => note(ctx, x, y, .7 + u * .35, 1 - u * .8));
    if (p.z != null) rising(p.z, 2, 56, 20, 10, 14, (x, y, u) => zee(ctx, x, y, .6 + u * .4, 1 - u * .7));
  }, palette(coatId, Object.values(c).filter(x => typeof x === 'string' && x[0] === '#').concat(Object.values(SHARED))));
  return cv;
}
buildPet({ id: 'bird', name: { tr: 'Kuş', en: 'Bird' }, feet: FEET, move: 'fly', scale: .86, kitten: .74, COATS, ANIMS, groups, frame });
