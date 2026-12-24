// Piksel Orman Yolu'nun trafiği: node tests/road-test.mjs. Bir saatlik trafikte araçlar iç içe girmemeli, takılıp kalmamalı, geyiğe çarpmamalı; bütün türler geçmeli.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert';
const dir = new URL('../prototype/', import.meta.url), read = f => readFileSync(new URL(f, dir), 'utf8');
const html = read('pixelroad.html'), W = 960, H = 540, stats = { gap: 99, hit: 0, seen: new Set(), stuck: 0, deer: 0, cars: 0, brake: 0, ms: 0, worst: 0 };
// Çizim atlanır; sürüş ve geyik gerçek kodla, yolun gerçek eğrisiyle koşar
const cars = read('pixelroad-cars.js').replace('const sprite = (mesh, ang, line = true) => {', 'const sprite = (mesh, ang, line = true) => { if (!globalThis.DRAW) return { x0: 0, y0: 0, w: 0, h: 0, d: [], nr: [], u0: 0, v0: 0, sw: 0, sh: 0, sd: [] };')
  .replace('let k = 0; tail.fill(0);', 'globalThis.PROBE(lanes, DEER); let k = 0; tail.fill(0);').replace('const ROAD =', 'globalThis.ROAD =');
const curve = html.match(/const CP_ = [\s\S]*?RA = RX\.map\([^\n]*\n/)[0];
const ctx = vm.createContext({ location: { search: '?still' }, console, Math });
vm.runInContext(read('pixel.js').replace('const PIX =', 'globalThis.PIX ='), ctx); vm.runInContext(cars, ctx);
const last = new Map(); let T = 0;
ctx.PROBE = (lanes, deer) => {
  for (const ln of lanes) for (let i = 0; i < ln.cars.length; i++) {
    const v = ln.cars[i], a = ln.cars[i - 1]; stats.seen.add(v.name); stats.cars++; if (v.br) stats.brake++; assert(Number.isFinite(v.s + v.bodies[0].a), 'sayı bozuldu'); if (a) stats.gap = Math.min(stats.gap, a.s - a.len - v.s);
    const still = v.v < .3 ? (last.get(v) || 0) + 1 : 0; last.set(v, still); stats.stuck = Math.max(stats.stuck, still / 30);
    if (deer.on) for (const d of deer.herd) { stats.deer++; for (const b of v.bodies) { const dx = d.x - b.x, dy = d.y - b.y, l = dx * Math.cos(b.a) + dy * Math.sin(b.a), r = dx * Math.sin(b.a) - dy * Math.cos(b.a); if (l < b.f && l > -b.b && Math.abs(r) < .9) stats.hit++; } }
  }
};
vm.runInContext(`{ const { clamp, mix } = PIX, W = ${W}, H = ${H}, VH = 54, p = H / VH, PIT = 52 * Math.PI / 180, sP = Math.sin(PIT), cP = Math.cos(PIT), off = (W / H - 1) * .54, gx = f => (f + off) * VH - W / 2 / p, gy = f => (.5 - f) * VH / sP; ${curve}
  globalThis.step = ROAD.traffic({ RX, RY, RA, W, H, p, OX: W / 2, OY: H / 2, sP, cP, L: [-.57, .29, .77], LX: -.75, LY: .375, LANE: 1.68, DHZ: 8, NL: 12, TD: new Uint8Array(W * H * 4), TE: new Uint8Array(W * H * 4), TZ: new Float32Array(W * H), hgt: () => 0 }); }`, ctx);
const env = { wet: 0, rain: 0, dim: 0 };
for (let i = 0; i < 108000; i++) ctx.step(T += 1 / 30, 1 / 30, env);
ctx.DRAW = 1; for (let i = 0; i < 900; i++) { const a = performance.now(); ctx.step(T += 1 / 30, 1 / 30, env); const d = performance.now() - a; stats.ms += d / 900; if (i > 60) stats.worst = Math.max(stats.worst, d); }
const all = vm.runInContext('ROAD.NAMES', ctx), missing = all.filter(n => !stats.seen.has(n));
console.log(`en dar ara ${stats.gap.toFixed(2)} m, en uzun duruş ${stats.stuck.toFixed(0)} sn, fren payı ${(100 * stats.brake / stats.cars).toFixed(0)}%, yolda ortalama ${(stats.cars / 108900).toFixed(1)} araç, ${all.length} tür, çizim ${stats.ms.toFixed(2)} ms (en çok ${stats.worst.toFixed(1)})`);
assert(stats.gap > .4, 'araçlar iç içe girdi'); assert(stats.hit === 0, `geyiğe çarpıldı (${stats.hit} kare)`); assert(stats.deer > 0, 'geyik hiç gelmedi'); assert(stats.stuck < 60, 'trafik takıldı'); assert(!missing.length, `hiç geçmeyen tür: ${missing}`);
