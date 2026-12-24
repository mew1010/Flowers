// Piksel Noel Kavşağı'nın trafiği: node tests/roundabout-test.mjs. Bir saatlik trafikte (dört ayrı başlangıç, yan yana koşar) araçlar birbirine değmemeli, yoldan çıkmamalı, takılmamalı; her tür geçmeli.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
if (!isMainThread) {
  const read = f => readFileSync(new URL('../prototype/' + f, import.meta.url), 'utf8'), ctx = vm.createContext({ location: { search: '?still' }, console, Math });
  for (const [f, n] of [['pixel.js', 'PIX'], ['pixelroad-cars.js', 'ROAD'], ['pixelroundabout-traffic.js', 'KAVSAK']]) vm.runInContext(read(f).replace(`const ${n} =`, `globalThis.${n} =`), ctx);
  const { KAVSAK } = ctx, W = 960, H = 540, step = KAVSAK.traffic({ W, H, p: 7.5, sP: .5, OX: 480, OY: 319, seed: workerData }), stuck = new Map(), seen = new Set(), exits = new Set(); let hits = 0, off = 0, worst = 0, n = 0, sum = 0, ms = 0, T = 0;
  const box = b => { const c = Math.cos(b.a), s = Math.sin(b.a), l = (b.f + b.b) / 2, m = (b.f - b.b) / 2; return { x: b.x + c * m, y: b.y + s * m, c, s, l: l - .05, w: .95 }; };
  const apart = (A, B) => { const dx = B.x - A.x, dy = B.y - A.y; if (dx * dx + dy * dy > 400) return true; for (const [c, s] of [[A.c, A.s], [-A.s, A.c], [B.c, B.s], [-B.s, B.c]]) { const r = q => q.l * Math.abs(q.c * c + q.s * s) + q.w * Math.abs(q.c * s - q.s * c); if (Math.abs(dx * c + dy * s) > r(A) + r(B)) return true; } return false; };
  for (let i = 0; i < 13500; i++) {
    const a = performance.now(), { cars } = step(T += 1 / 15, 1 / 15); ms += performance.now() - a; n++; sum += cars.length;
    for (const v of cars) { seen.add(v.name); exits.add(v.path.j + '>' + v.path.k); const k = v.v < .2 ? (stuck.get(v.id) || 0) + 1 / 15 : 0; stuck.set(v.id, k); worst = Math.max(worst, k); assert(Number.isFinite(v.s + v.bodies[0].a), 'sayı bozuldu'); }
    if (i % 3) continue; const B = cars.map(v => v.bodies.map(box));
    for (let u = 0; u < B.length; u++) for (let w = u + 1; w < B.length; w++) if (B[u].some(p => B[w].some(q => !apart(p, q)))) { if (!hits++) console.log('değdi', cars[u].name, cars[u].path.j, cars[u].path.k, cars[w].name, cars[w].path.j, cars[w].path.k, B[u][0], B[w][0]); }
    for (const v of cars) { const q = B[cars.indexOf(v)][0]; for (const [l, r] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) off = Math.max(off, KAVSAK.road(q.x + q.c * q.l * l - q.s * q.w * r, q.y + q.s * q.l * l + q.c * q.w * r)); }
  }
  parentPort.postMessage({ hits, off, worst, mean: sum / n, ms: ms / n, seen: [...seen], exits: [...exits], all: Object.keys(KAVSAK.MIX) });
} else {
  const R = await Promise.all([11, 5000, 90000, 700000].map(seed => new Promise((ok, no) => { const w = new Worker(new URL(import.meta.url), { workerData: seed }); w.on('message', ok); w.on('error', no); })));
  const top = k => Math.max(...R.map(r => r[k])), all = k => new Set(R.flatMap(r => r[k])), hits = R.reduce((a, r) => a + r.hits, 0), seen = all('seen'), exits = all('exits'), missing = R[0].all.filter(k => !seen.has(k));
  console.log(`değme ${hits}, yoldan en çok taşma ${top('off').toFixed(2)} m, en uzun duruş ${top('worst').toFixed(0)} sn, ortalama ${(R.reduce((a, r) => a + r.mean, 0) / 4).toFixed(1)} araç, ${exits.size} güzergâh, hesap ${top('ms').toFixed(2)} ms`);
  assert(!hits, 'araçlar birbirine değdi'); assert(top('off') < .5, 'araç yoldan çıktı'); assert(top('worst') < 60, 'trafik takıldı'); assert(!missing.length, `hiç geçmeyen tür: ${missing}`); assert(exits.size === 12, 'kullanılmayan güzergâh var');
}
