// Küpük (Blox) maskotu: bloklu turuncu piksel yaratık; paraşütle iner, jet botlarla zıplar.
// Kedi/köpekle aynı 32 animasyon ve 128 px hücre; çizim doğrudan 4 px bloklarla yapılır (yumuşatma yok).
// Hücre pikselinde çalışılır: ayaklar x=64, y=117'de (mantıksal 96'da [48, 88]); yaratık sağa bakar.

const FIX = { eye: '#1c1917', chuteA: '#e04f44', chuteB: '#f7f5f2', rope: '#9aa3ad', boot: '#7d8590', bootDark: '#4e545c',
  flame: '#ff8c32', flameHot: '#ffd166', puff: '#aeb6bf', white: '#ffffff', heart: '#e8475a', water: '#5fb3f0', dirt: '#8a5a32', z: '#dfe8f5' };
const COATS = {
  terra:  Object.assign({ body: '#d97757', light: '#ee9b7d', dark: '#a95136' }, FIX),   // Terrakota (görseldeki)
  moss:   Object.assign({ body: '#5fa87c', light: '#8bd0a5', dark: '#3a7552' }, FIX),   // Yosun
  cobalt: Object.assign({ body: '#5b8bd9', light: '#8bb4f5', dark: '#3960a3' }, FIX),   // Kobalt
  plum:   Object.assign({ body: '#9b6bc9', light: '#c29ae8', dark: '#6e4499' }, FIX),   // Üzüm
};
// Yavru: daha kare gövde, aynı boy göz (birbirine yakın), kısa bacak, minik kol
const ADULT = { bw: 14, bh: 9, leg: 3, armW: 2, armH: 3, eyeH: 2, eyes: [7, 10] };
const BABY = { bw: 11, bh: 8, leg: 2, armW: 1, armH: 2, eyeH: 2, eyes: [5, 8] };
const KITTEN_SCALE = .8;
const CELL = 128, GX = 64, GY = 117, U = 4;
const GROUND = 88;

const mixHex = (a, b, k) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - k) + parseInt(b.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('');
const tri = t => 1 - Math.abs(((t % 1) + 1) % 1 * 2 - 1);            // 0→1→0
const wave = t => Math.sin(t * 2 * Math.PI);
const R = Math.round;

function pose(o) {
  return Object.assign({ dx: 0, dy: 0, sink: 0, sw: 0, sh: 0, lift: [0, 0, 0, 0], legX: [0, 0, 0, 0], arms: [0, 0], ext: [0, 0], noArms: false,
    eyes: 'open', look: 0, lookY: 0, flip: false, rot: 0, props: [] }, o);
}

// ---- Çizim ----
function rect(ctx, x, y, w, h, col) { if (w > 0 && h > 0) { ctx.fillStyle = col; ctx.fillRect(R(x), R(y), R(w), R(h)); } }
function line(ctx, x0, y0, x1, y1, col, s = 2) {
  const n = Math.max(1, R(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) / s));
  for (let i = 0; i <= n; i++) rect(ctx, Math.floor((x0 + (x1 - x0) * i / n) / s) * s, Math.floor((y0 + (y1 - y0) * i / n) / s) * s, s, s, col);
}

// Gövdenin kutusu (çizimden önce, aksesuarların bağlanması için)
function box(p, G) {
  const W = G.bw * U + p.sw, H = G.bh * U + p.sh;
  const bottom = GY + p.dy - G.leg * U + p.sink, x0 = GX + p.dx - W / 2;
  return { x0: R(x0 / 2) * 2, top: bottom - H, bottom, W, H, cx: GX + p.dx };
}

function drawBlox(ctx, p, c, G) {
  const b = box(p, G), { x0, top, bottom, W, H } = b;
  // bacaklar: 1 blok genişlik; uzak çift (1, 3) koyu
  const cols = [1, 3, G.bw - 4, G.bw - 2];
  for (let i = 0; i < 4; i++) {
    const lx = x0 + cols[i] * U * W / (G.bw * U) + p.legX[i], h = Math.max(0, G.leg * U - p.sink - p.lift[i]);
    rect(ctx, lx, bottom, U, h, i % 2 ? c.dark : c.body);
    if (p.props.includes('jets') && h > 0) {
      rect(ctx, lx - 1, bottom + h - 2, U + 2, 4, c.boot); rect(ctx, lx - 1, bottom + h + 2, U + 2, 2, c.bootDark);
    }
  }
  // kollar (geri/ön)
  if (!p.noArms) for (let s = 0; s < 2; s++) {
    const aw = G.armW * U + p.ext[s], ay = top + (G.armH > 2 ? 3 : 2) * U + p.arms[s];
    rect(ctx, s ? x0 + W : x0 - aw, ay, aw, G.armH * U, s ? c.body : c.dark);
  }
  // gövde: üstte açık şerit, altta koyu şerit
  rect(ctx, x0, top, W, H, c.body);
  rect(ctx, x0, top, W, 2, c.light);
  rect(ctx, x0, bottom - 2, W, 2, c.dark);
  // gözler
  const eyeCols = p.flip ? G.eyes.map(e => G.bw - 1 - e) : G.eyes;
  for (const ec of eyeCols) {
    const ex = x0 + ec * U * W / (G.bw * U) + p.look, ey = top + 2 * U + p.lookY, eh = G.eyeH * U;
    switch (p.eyes) {
      case 'closed': rect(ctx, ex - 2, ey + eh - U, U + 4, 2, c.eye); break;
      case 'half': rect(ctx, ex, ey + eh / 2, U, eh / 2, c.eye); break;
      case 'happy': rect(ctx, ex - 2, ey + 2, U + 4, 2, c.eye); rect(ctx, ex - 2, ey + 4, 2, 4, c.eye); rect(ctx, ex + U, ey + 4, 2, 4, c.eye); break;
      case 'squint': rect(ctx, ex - 2, ey + U, U + 4, U, c.eye); break;
      case 'angry': { const inner = ec === eyeCols[0] ? 2 : -2; rect(ctx, ex, ey, U, eh, c.eye); rect(ctx, ex - 2, ey - 6 + (inner > 0 ? 0 : 2), U + 4, 2, c.eye); rect(ctx, ex + inner, ey - 4 + (inner > 0 ? 0 : -2), U, 2, c.eye); break; }
      default: rect(ctx, ex, ey, U, eh, c.eye);
    }
  }
  return b;
}

function drawProps(ctx, p, c, b, G, t) {
  const has = k => p.props.includes(k);
  if (has('chute') || has('chuteDown')) {
    const down = has('chuteDown') ? p.chute : 0;                       // 0..1 kapanma
    const cw = R((G.bw + 6) * U * (1 - down * .5) / 4) * 4, ch = R(7 * U * (1 - down)), cx = b.cx + (p.chuteX || 0);
    const cb = b.top - 6 * U + down * 6 * U, x0 = cx - cw / 2;
    if (ch > 0) {
      for (let y = 0; y < ch; y += 2) {
        const k = 1 - (y / ch), half = cw / 2 * Math.sqrt(1 - k * k * .9);
        for (let x = -half; x < half; x += 4) rect(ctx, cx + x, cb - ch + y, 4, 2, Math.floor((x + half) / (cw / 5)) % 2 ? c.chuteB : c.chuteA);
      }
      rect(ctx, x0 + 4, cb - 2, cw - 8, 2, mixHex(c.chuteA, '#000000', .25));
    } else rect(ctx, cx - 6, b.top - 6, 12, 6, c.chuteA);
    const ay = b.top + (G.armH > 2 ? 3 : 2) * U + p.arms[0], aw = G.armW * U;    // ipler kol uçlarına
    line(ctx, x0 + 4, cb, b.x0 - aw, ay, c.rope); line(ctx, x0 + cw - 6, cb, b.x0 + b.W + aw - 2, ay, c.rope);
  }
  if (has('jets') || has('flame')) {
    const cols = [1, 3, G.bw - 4, G.bw - 2], big = p.flameBig || 1;
    for (let i = 0; i < 4; i++) {
      const lx = b.x0 + cols[i] * U * b.W / (G.bw * U) + p.legX[i], fy = b.bottom + Math.max(0, G.leg * U - p.sink - p.lift[i]) + 4;
      const fl = R((3 + 3 * ((t * 7 + i * .37) % 1)) * big) * 2;
      const fm = Math.min(fl, CELL - fy);
      rect(ctx, lx, fy, U, fm, c.flame); rect(ctx, lx + 1, fy, 2, fm * .6, c.flameHot);
    }
  }
  for (let k = 0; k < (p.scratches || 0); k++) line(ctx, 104 + k * 5, 74, 110 + k * 5, 92, c.white);
  for (const pt of p.dots || []) rect(ctx, pt[0], pt[1], pt[2] || 4, pt[2] || 4, c[pt[3] || 'puff']);
  if (has('heart')) { const y = b.top - 10 - R(t * 12); heart(ctx, b.cx + 18, y, c.heart); }
  if (has('zzz')) for (let k = 0; k < 2; k++) { const s = (t + k * .5) % 1; zed(ctx, b.cx + 20 + R(s * 10), b.top - 6 - R(s * 22), c.z, k ? 2 : 1); }
}
function heart(ctx, x, y, col) { for (const [dx, dy] of [[0, 0], [4, 0], [12, 0], [16, 0], [-2, 2], [18, 2]]) rect(ctx, x + dx - 2, y + dy, 4, 2, col);
  rect(ctx, x - 4, y + 2, 24, 4, col); rect(ctx, x - 2, y + 6, 20, 2, col); rect(ctx, x + 2, y + 8, 12, 2, col); rect(ctx, x + 6, y + 10, 4, 2, col); }
function zed(ctx, x, y, col, s) { rect(ctx, x, y, 4 * s, s, col); rect(ctx, x + 2 * s, y + s, s, s, col); rect(ctx, x + s, y + 2 * s, s, s, col); rect(ctx, x, y + 3 * s, 4 * s, s, col); }

// ---- Pozlar: t = kare / kare sayısı ----
const PAIR = (a, b) => [a, b, a, b];
const POSES = {
  stand: t => pose({ sh: t > .5 ? 2 : 0, dy: 0, eyes: t >= 10 / 12 && t < 11 / 12 ? 'closed' : 'open' }),
  walk: t => { const s = wave(t); return pose({ lift: PAIR(s > 0 ? R(s * 6) : 0, s < 0 ? R(-s * 6) : 0), legX: PAIR(R(s * 2), R(-s * 2)), dy: -R(Math.abs(s) * 2) }); },
  run: t => { const s = wave(t * 2);
    return pose({ dy: -10 + R(s * 2), sw: 4, sh: -2, legX: [-4, -4, -4, -4], lift: [2, 2, 2, 2], props: ['jets'], flameBig: 1.2,
      dots: [[24 - R(t * 16) % 16, 104, 4], [16 - (R(t * 16) + 8) % 16, 108, 2]] }); },
  sit: t => pose({ sink: 8, arms: [2, 2], eyes: t >= 9 / 12 && t < 10 / 12 ? 'closed' : 'open' }),
  groom: t => { const s = tri(t * 2); return pose({ sink: 6, arms: [2, -R(s * 12)], ext: [0, -2], eyes: 'squint', dots: s > .7 ? [[GX + 30, GY - 52, 2, 'white']] : [] }); },
  stretch: t => { const k = Math.sin(Math.min(1, t * 1.2) * Math.PI); return pose({ sw: R(k * 12 / 2) * 2, sh: -R(k * 6 / 2) * 2, ext: [R(k * 6), R(k * 6)], legX: [-R(k * 4), -R(k * 2), R(k * 2), R(k * 4)], eyes: k > .5 ? 'squint' : 'open' }); },
  sleep: t => pose({ sink: 12, sh: t > .5 ? -4 : -2, noArms: false, arms: [4, 4], eyes: 'closed', props: ['zzz'] }),
  purr: t => { const s = (t * 10) % 2 < 1; return pose({ sw: s ? 4 : 0, sh: s ? -2 : 0, eyes: 'happy', props: ['heart'] }); },
  held: t => { const s = wave(t); return pose({ dy: -8, lift: [-4 - R(s * 2), -2, -4 + R(s * 2), -2], legX: [R(s * 2), R(s * 2), -R(s * 2), -R(s * 2)], arms: [-6, -6], ext: [2, 2], eyes: 'open', lookY: 2, held: true }); },
  fall: t => { const s = wave(t); return pose({ dx: R(s * 2), dy: -6, legX: [-1, 1, -1, 1], arms: [-12, -12], eyes: 'happy', props: ['chute'], chuteX: -R(s * 2) }); },
  land: t => { const k = [1, .6, .2, 0][R(t * 4)]; return pose({ sw: R(k * 8), sh: -R(k * 4), sink: R(k * 4), props: t < .7 ? ['chuteDown'] : [], chute: .35 + t }); },
  jump: t => pose({ dy: -10, lift: [4, 4, 4, 4], sh: 2, arms: [-4, -4], props: ['jets'], flameBig: 1.6,
    dots: [[GX - 14, GY - 2 + R(t * 8), 4], [GX + 10, GY + 2 - R(t * 6), 2]] }),
  watch: t => { const i = R(t * 8) % 8; return pose({ look: [0, 2, 4, 4, 0, -2, -2, 0][i], lookY: [0, 0, -2, -2, -2, 0, 0, 0][i] }); },
  peek: t => pose({ sink: 16 - R(tri(t) * 3) * 4, look: 2, lookY: -2 }),
  pounce: t => { const i = R(t * 18);
    if (i < 6) return pose({ sink: 6, dx: (i % 2) * 2 - 1, sw: 4, sh: -4, eyes: 'squint' });
    if (i < 12) return pose({ dy: -16 + Math.abs(i - 9) * 2, sw: 10, sh: -4, lift: [4, 4, 4, 4], legX: [-4, -4, -4, -4], ext: [0, 6], props: ['jets'], flameBig: 1.3 });
    return pose({ sw: i < 14 ? 8 : 2, sh: i < 14 ? -4 : 0, sink: i < 14 ? 4 : 0 }); },
  knead: t => { const s = t < .5; return pose({ sink: 4, lift: s ? [0, 0, 4, 0] : [0, 0, 0, 4], dy: s ? 0 : 1, eyes: 'half' }); },
  yawn: t => { const k = Math.sin(Math.min(1, t * 1.15) * Math.PI); return pose({ sh: R(k * 8 / 2) * 2, sw: -R(k * 4 / 2) * 2, arms: [-R(k * 8), -R(k * 8)], eyes: k > .3 ? 'squint' : 'open' }); },
  tailchase: t => { const i = R(t * 8) % 8, flip = i >= 4, hop = [0, 4, 6, 4, 0, 4, 6, 4][i];
    const sx = GX + (flip ? 38 : -38), sy = GY - 30 + (i % 2) * 4;
    return pose({ flip, dy: -hop, look: flip ? -2 : 2, dots: [[sx, sy, 4, 'white'], [sx - 4, sy + 4, 2, 'flameHot'], [sx + 4, sy - 4, 2, 'flameHot']] }); },
  scratch: t => { const i = R(t * 12), up = i % 2; return pose({ sh: 4, arms: [0, up ? -14 : -6], ext: [0, 6], eyes: 'squint', scratches: i >= 3 ? Math.min(3, i - 2) : 0 }); },
  tap: t => { const i = R(t * 18), hit = (i >= 4 && i <= 7) || (i >= 11 && i <= 14); return pose({ arms: [0, hit ? -4 : 2], ext: [0, hit ? 8 : 0], look: 2,
    dots: hit && (i === 6 || i === 13) ? [[112, 80, 2, 'white'], [112, 90, 2, 'white'], [118, 85, 2, 'white']] : [] }); },
  sniff: t => { const i = R(t * 20), k = Math.min(1, i / 4, (20 - i) / 4); return pose({ dx: R(k * 4), sink: R(k * 2) * 2, look: 2, lookY: 2,
    dots: k === 1 ? [[100 - (i * 3) % 12, 90, 2, 'white']] : [] }); },
  hiss: t => { const i = R(t * 14), k = Math.min(1, i / 3, (14 - i) / 3);
    return pose({ dx: -R(k * 4), sw: R(k * 2) * 2, sh: R(k * 2) * 2, arms: [-R(k * 6), -R(k * 6)], ext: [R(k * 2), R(k * 2)], eyes: k > .3 ? 'angry' : 'open',
      dots: k === 1 ? (i % 2 ? [[98, 58, 4, 'chuteA'], [106, 66, 2, 'flame'], [24, 62, 2, 'flame']] : [[102, 62, 2, 'flame'], [100, 70, 4, 'chuteA'], [28, 56, 2, 'flame']]) : [] }); },
  loaf: t => pose({ sink: 12, noArms: true, sh: t > .5 ? -2 : 0, eyes: 'half' }),
  itch: t => { const i = R(t * 16), on = i >= 2 && i <= 13; return pose({ sink: 4, lift: [on ? 6 + (i % 2) * 4 : 0, 0, 0, 0], legX: [on ? 4 : 0, 0, 0, 0], eyes: on ? 'squint' : 'open' }); },
  shake: t => { const i = R(t * 12), k = i < 10; return pose({ dx: k ? (i % 2 ? 4 : -4) : 0, eyes: k ? 'squint' : 'open',
    dots: k ? [[GX + (i % 2 ? -40 : 40), GY - 30 - (i % 3) * 6, 2, 'puff'], [GX + (i % 2 ? 42 : -42), GY - 44 + (i % 4) * 4, 2, 'white']] : [] }); },
  roll: t => { const i = R(t * 24);
    if (i < 4) return pose({ sink: 4, sw: 4, sh: -4, eyes: 'squint' });
    if (i < 20) return pose({ rot: Math.floor((i - 4) / 4) + 1, eyes: 'squint' });
    return pose({ sw: i < 22 ? 4 : 0, sh: i < 22 ? -2 : 0, eyes: 'happy' }); },
  sleepside: t => pose({ rot: 2, eyes: 'closed', sh: t > .5 ? -2 : 0, props: ['zzz'] }),
  slowblink: t => pose({ eyes: ['open', 'open', 'half', 'half', 'closed', 'closed', 'closed', 'half', 'half', 'open', 'open', 'open'][R(t * 12) % 12] }),
  welcome: t => { const i = R(t * 16), hop = [0, 4, 8, 4, 0, 0, 4, 8, 4, 0, 0, 0, 0, 0, 0, 0][i];
    return pose({ dy: -hop, arms: i % 4 < 2 ? [-10, -10] : [-2, -2], ext: [2, 2], eyes: 'happy',
      dots: i % 2 ? [[GX - 40, GY - 60, 2, 'white'], [GX + 42, GY - 56, 2, 'white']] : [[GX - 36, GY - 52, 4, 'flameHot']] }); },
  drink: t => { const i = R(t * 12), dip = i % 4 < 2; return pose({ dx: 4, sink: dip ? 6 : 4, look: 2, lookY: 2,
    dots: [[100, GY - 2, 4, 'water'], [104, GY - 2, 4, 'water'], [108, GY - 2, 4, 'water'], ...(dip ? [[104, GY - 8, 2, 'water']] : [])] }); },
  trail: t => { const s = wave(t); return pose({ sink: 4, lift: PAIR(s > 0 ? R(s * 4) : 0, s < 0 ? R(-s * 4) : 0), legX: PAIR(R(s * 2), R(-s * 2)), look: 2, lookY: 4,
    dots: [[40 - (R(t * 12) * 2) % 24, GY - 2, 2, 'puff'], [20 - (R(t * 12) * 2) % 24, GY - 2, 2, 'puff']] }); },
  dig: t => { const i = R(t * 16), on = i >= 2 && i <= 13; return pose({ dx: 2, sink: 2, lift: on ? [0, 0, i % 2 ? 6 : 0, i % 2 ? 0 : 6] : [0, 0, 0, 0], legX: on ? [0, 0, i % 2 ? -4 : 2, i % 2 ? 2 : -4] : [0, 0, 0, 0], eyes: on ? 'squint' : 'open',
    dots: on ? [[30 - (i % 3) * 4, GY - 12 - (i % 4) * 4, 4, 'dirt'], [22 - (i % 2) * 6, GY - 6 - (i % 3) * 6, 2, 'dirt'], [84, GY - 2, 4, 'dirt'], [88, GY - 2, 4, 'dirt'], [86, GY - 6, 4, 'dirt']] : [] }); },
};

const ANIMS = {
  stand: { frames: 12, fps: 8, loop: true },
  walk: { frames: 12, fps: 14, loop: true, speed: 30 },
  run: { frames: 8, fps: 16, loop: true, speed: 150 },
  sit: { frames: 12, fps: 6, loop: true },
  groom: { frames: 8, fps: 8, loop: true },
  stretch: { frames: 12, fps: 8, loop: false },
  sleep: { frames: 12, fps: 4, loop: true },
  purr: { frames: 10, fps: 8, loop: false },
  held: { frames: 9, fps: 8, loop: true, anchor: [48, 46] },
  fall: { frames: 4, fps: 10, loop: true },
  land: { frames: 4, fps: 14, loop: false },
  jump: { frames: 4, fps: 10, loop: true },
  watch: { frames: 8, fps: 6, loop: true },
  peek: { frames: 8, fps: 6, loop: true },
  pounce: { frames: 18, fps: 12, loop: false },
  knead: { frames: 8, fps: 6, loop: true },
  yawn: { frames: 14, fps: 8, loop: false },
  tailchase: { frames: 8, fps: 12, loop: true },
  scratch: { frames: 12, fps: 12, loop: false, hit: [81, 62] },
  tap: { frames: 18, fps: 12, loop: false, hit: [85, 64] },
  sniff: { frames: 20, fps: 10, loop: false, hit: [75, 64] },
  hiss: { frames: 14, fps: 10, loop: false },
  loaf: { frames: 12, fps: 4, loop: true },
  itch: { frames: 16, fps: 12, loop: false },
  shake: { frames: 12, fps: 16, loop: false },
  roll: { frames: 24, fps: 12, loop: false },
  sleepside: { frames: 12, fps: 4, loop: true },
  slowblink: { frames: 12, fps: 6, loop: false },
  welcome: { frames: 16, fps: 12, loop: false },
  drink: { frames: 12, fps: 8, loop: true },
  trail: { frames: 12, fps: 12, loop: true, speed: 30 },
  dig: { frames: 16, fps: 12, loop: false },
};
const AIR = new Set(['held', 'fall', 'jump']);

function kitColors(c) { return Object.assign({}, c, { body: mixHex(c.body, '#ffffff', .1), light: mixHex(c.light, '#ffffff', .1), dark: mixHex(c.dark, '#ffffff', .06) }); }

function renderFrame(anim, frame, coat = 'terra', kitten = false) {
  const G = kitten ? BABY : ADULT, c = kitten ? kitColors(COATS[coat] || COATS.terra) : (COATS[coat] || COATS.terra);
  const t = frame / ANIMS[anim].frames, p = POSES[anim](t);
  if (kitten && p.dots) p.dots = p.dots.map(d => [GX + R((d[0] - GX) * .8), d[1]].concat(d.slice(2)));
  const out = document.createElement('canvas'); out.width = out.height = CELL;
  const ctx = out.getContext('2d');
  if (!AIR.has(anim)) {
    ctx.fillStyle = 'rgba(0,0,0,.22)';
    for (const [w, y] of [[44, GY], [36, GY + 2]]) ctx.fillRect(GX - w / 2 - (kitten ? -6 : 0), y, w - (kitten ? 12 : 0), 2);
  }
  if (p.held) p.dy += 62 - box(p, G).top;                       // tutma noktası (anchor) her boyda gövde üstünde kalsın
  if (p.rot) {
    // 90° adımlarla devril: ayrı tuvalde çiz, gövde merkezinde döndür, en alt satırı zemine oturt
    const tmp = document.createElement('canvas'); tmp.width = tmp.height = CELL;
    const tc = tmp.getContext('2d'), b = drawBlox(tc, p, c, G);
    const cy = R((b.top + GY) / 2), hw = (G.bw + 2 * G.armW) * U / 2, hh = (GY - b.top) / 2, odd = p.rot % 2;
    ctx.save(); ctx.translate(GX, GY - (odd ? hw : hh)); ctx.rotate(p.rot * Math.PI / 2); ctx.drawImage(tmp, -GX, -cy); ctx.restore();
    drawProps(ctx, p, c, Object.assign({}, b, { top: GY - 2 * (odd ? hw : hh), cx: GX }), G, t);
    return out;
  }
  const b = drawBlox(ctx, p, c, G);
  drawProps(ctx, p, c, b, G, t);
  return out;
}

function buildSheet(coat = 'terra', kitten = false) {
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
// Simge: önden, 16 birimlik ızgarada
function drawIcon(size = 32, coatName = 'terra') {
  const cv = document.createElement('canvas'); cv.width = cv.height = size;
  const ctx = cv.getContext('2d'), c = COATS[coatName] || COATS.terra, u = size / 16;
  const r = (x, y, w, h, col) => { ctx.fillStyle = col; ctx.fillRect(R(x * u), R(y * u), Math.max(1, R(w * u)), Math.max(1, R(h * u))); };
  r(0, 6, 2, 3, c.dark); r(14, 6, 2, 3, c.dark);
  r(2, 3, 12, 8, c.body); r(2, 3, 12, 1, c.light);
  for (const x of [3, 5, 10, 12]) r(x, 11, 1, 3, c.body);
  r(5, 5, 1, 3, c.eye); r(10, 5, 1, 3, c.eye);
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
  return { id: 'blox', name: { tr: 'Küpük', en: 'Blox' }, logical: 96, feet: [48, GROUND], cell: CELL, kitten: KITTEN_SCALE, coats: Object.keys(COATS), anims };
}

if (typeof window !== 'undefined') Object.assign(window, { COATS, ANIMS, POSES, renderFrame, buildSheet, buildThumbs, buildIconStrip, petJson, drawIcon });
