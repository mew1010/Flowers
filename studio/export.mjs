// Sprite sayfalarını, pet.json'u, ayar küçük resim şeridini ve tepsi simgelerini üretir:
//   node studio/export.mjs → prototype/alive/pets/cat/{<cins>[-kitten].png,thumbs.png,icons.png,pet.json}, studio/out/icon-*.png
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { availableParallelism } from 'node:os';
import { deflateSync, inflateSync } from 'node:zlib';

const { chromium } = createRequire(import.meta.url)('playwright');   // npm i -g playwright
const here = dirname(fileURLToPath(import.meta.url)), root = join(here, '..');
const catJsPath = join(here, 'cat.js');
const petsRoot = join(root, 'prototype/alive/pets');
const catDir = join(petsRoot, 'cat');
const outDir = join(here, 'out');
mkdirSync(catDir, { recursive: true });
mkdirSync(outDir, { recursive: true });

// IEEE CRC32 (PNG chunk doğrulaması için)
const crcTable = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
  crcTable[n] = c >>> 0;
}
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const t = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([t, data])), 0);
  return Buffer.concat([len, t, data, crc]);
}
function encodeIndexedPng(res) {
  const { w, h, pal, trns, scan } = res;
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8;   // bit depth
  ihdr[9] = 3;   // indexed color
  const raw = inflateSync(Buffer.from(scan, 'base64'));
  const idat = deflateSync(raw, { level: 9 });
  const chunks = [
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk('IHDR', ihdr),
    pngChunk('PLTE', Buffer.from(pal)),
  ];
  if (trns.length) chunks.push(pngChunk('tRNS', Buffer.from(trns)));
  chunks.push(pngChunk('IDAT', idat), pngChunk('IEND', Buffer.alloc(0)));
  return Buffer.concat(chunks);
}
function toPngBuffer(res) {
  if (res.indexed) return encodeIndexedPng(res);
  return Buffer.from(res.url.split(',')[1], 'base64');
}

// Tarayıcı içinde çalışacak: tuval 256 renk içindeyse kayıpsız palet+scanline üretir, değilse 32-bit dataURL
const serializeCanvasFn = async canvas => {
  const w = canvas.width, h = canvas.height;
  const data = canvas.getContext('2d').getImageData(0, 0, w, h).data;
  const map = new Map();
  const colors = [];
  let overflow = false;
  for (let i = 0; i < data.length; i += 4) {
    const a = data[i + 3];
    const key = a === 0 ? 0 : (((data[i] << 24) | (data[i + 1] << 16) | (data[i + 2] << 8) | a) >>> 0);
    if (!map.has(key)) {
      if (colors.length >= 256) { overflow = true; break; }
      map.set(key, colors.length);
      colors.push(key);
    }
  }
  if (overflow) return { indexed: false, url: canvas.toDataURL(), colorCount: 257 };

  // Sıralama: tam saydam (0) -> yarı saydamlar -> opaklar
  const zero = colors.filter(k => (k & 0xff) === 0);
  const semi = colors.filter(k => (k & 0xff) > 0 && (k & 0xff) < 255);
  const opaq = colors.filter(k => (k & 0xff) === 255);
  const ordered = [...zero, ...semi, ...opaq];
  const remap = new Map();
  ordered.forEach((k, idx) => remap.set(k, idx));
  const pal = [], trns = [];
  ordered.forEach((k, idx) => {
    pal.push((k >>> 24) & 0xff, (k >>> 16) & 0xff, (k >>> 8) & 0xff);
    if (idx < zero.length + semi.length) trns.push(k & 0xff);
  });
  const scan = new Uint8Array((w + 1) * h);
  let sp = 0, dp = 0;
  for (let y = 0; y < h; y++) {
    scan[sp++] = 0;   // filter type 0
    for (let x = 0; x < w; x++) {
      const a = data[dp + 3];
      const key = a === 0 ? 0 : (((data[dp] << 24) | (data[dp + 1] << 16) | (data[dp + 2] << 8) | a) >>> 0);
      scan[sp++] = remap.get(key);
      dp += 4;
    }
  }
  const cs = new CompressionStream('deflate');
  const writer = cs.writable.getWriter();
  writer.write(scan);
  writer.close();
  const compressed = new Uint8Array(await new Response(cs.readable).arrayBuffer());
  let bin = '';
  for (let i = 0; i < compressed.length; i += 8192) bin += String.fromCharCode.apply(null, compressed.subarray(i, i + 8192));
  return { indexed: true, w, h, pal, trns, scan: btoa(bin), colorCount: ordered.length };
};

const targets = process.argv.slice(2).length ? process.argv.slice(2) : ['cat', 'dog', 'blox', 'deer', 'rabbit', 'bird', 'fish', 'squirrel', 'panda', 'hedgehog'];
const browser = await chromium.launch();
const workerCount = Math.min(4, Math.max(1, availableParallelism()));

for (const petId of targets) {
  const scriptPath = join(here, petId + '.js');
  const petDir = join(petsRoot, petId);
  mkdirSync(petDir, { recursive: true });
  async function makePage() {
    const p = await browser.newPage();
    await p.setContent('<!doctype html><meta charset="utf-8">');
    const src = readFileSync(scriptPath, 'utf8');
    if (src.includes('buildPet(')) await p.addScriptTag({ path: join(here, 'pixel.js') });      // ortak piksel araçları
    if (src.includes('mammalFrame(')) await p.addScriptTag({ path: join(here, 'mammal.js') });   // sincap, panda ve kirpinin ortak iskeleti
    await p.addScriptTag({ path: scriptPath });
    return p;
  }
  const mainPage = await makePage();
  const meta = await mainPage.evaluate(() => ({
    coats: Object.keys(COATS),
    pet: petJson(),
  }));

  const jobs = meta.coats.flatMap(coat => (meta.pet.kitten ? [false, true] : [false]).map(kitten => ({ coat, kitten })));
  const workers = [mainPage];
  while (workers.length < workerCount) workers.push(await makePage());
  let nextJob = 0;
  let nonIndexedSheets = [];

  await Promise.all(workers.map(async page => {
    while (true) {
      const idx = nextJob++;
      if (idx >= jobs.length) break;
      const { coat, kitten } = jobs[idx];
      const name = coat + (kitten ? '-kitten' : '');
      const res = await page.evaluate(async ({ coat, kitten, serializeSrc }) => {
        const serialize = eval('(' + serializeSrc + ')');
        return await serialize(buildSheet(coat, kitten));
      }, { coat, kitten, serializeSrc: serializeCanvasFn.toString() });
      if (!res.indexed) nonIndexedSheets.push(name);
      writeFileSync(join(petDir, name + '.png'), toPngBuffer(res));
    }
  }));

  const extras = await mainPage.evaluate(async ({ serializeSrc, withAppIcons }) => {
    const serialize = eval('(' + serializeSrc + ')');
    const thumbs = await serialize(buildThumbs());
    const icons = await serialize(buildIconStrip(32));
    const outIcons = withAppIcons ? Object.fromEntries([16, 20, 24, 32, 40, 48, 64, 256].map(s => [s, drawIcon(s).toDataURL()])) : {};
    return { thumbs, icons, outIcons };
  }, { serializeSrc: serializeCanvasFn.toString(), withAppIcons: petId === 'cat' });

  await Promise.all(workers.map(p => p.close()));
  writeFileSync(join(petDir, 'thumbs.png'), toPngBuffer(extras.thumbs));
  writeFileSync(join(petDir, 'icons.png'), toPngBuffer(extras.icons));
  writeFileSync(join(petDir, 'pet.json'), JSON.stringify(meta.pet, null, 2) + '\n');
  for (const [s, u] of Object.entries(extras.outIcons)) writeFileSync(join(outDir, `icon-${s}.png`), Buffer.from(u.split(',')[1], 'base64'));
  if (nonIndexedSheets.length) console.warn(petId + ' 256 renk üstü sayfalar:', nonIndexedSheets.join(', '));
  console.log('prototype/alive/pets/' + petId + ' yazıldı');
}

await browser.close();
