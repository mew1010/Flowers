import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const proto = path.join(root, 'prototype');
const errors = [];
const fail = msg => errors.push(msg);
const read = rel => fs.readFileSync(path.join(root, rel), 'utf8');
const readJson = rel => {
  try { return JSON.parse(read(rel)); }
  catch (e) { fail(`${rel}: geçersiz JSON (${e.message})`); return null; }
};

// 1. JSON dosyaları
const themes = readJson('prototype/themes.json');
const en = readJson('prototype/i18n/en.json');
const tr = readJson('prototype/i18n/tr.json');
const whatsnew = readJson('prototype/whatsnew.json');
const version = readJson('tools/version.json');
if (version && !/^\d+\.\d+\.\d+$/.test(version.version || '')) fail('tools/version.json: geçersiz sürüm biçimi');
if (whatsnew && version && !whatsnew[version.version]) fail(`prototype/whatsnew.json: ${version.version} kaydı eksik`);

const settingsHtml = read('prototype/settings.html');
const appHtml = read('prototype/app.html');   // ortak üst çubuk: anahtarlarını Flowers'ın ui bölümünden alır
const hostFiles = fs.readdirSync(path.join(root, 'host')).filter(f => f.endsWith('.cs')).sort();
const hostCode = hostFiles.map(f => ({ name: f, text: read(`host/${f}`) }));
const hostAll = hostCode.map(x => x.text).join('\n');

// 2. i18n tutarlılığı
if (en && tr) {
  for (const sec of ['ui', 'host']) {
    const ek = new Set(Object.keys(en[sec] || {}));
    const tk = new Set(Object.keys(tr[sec] || {}));
    for (const k of ek) if (!tk.has(k)) fail(`i18n/tr.json: ${sec}.${k} eksik`);
    for (const k of tk) if (!ek.has(k)) fail(`i18n/tr.json: ${sec}.${k} fazlalık`);
  }
  const uiKeys = new Set(Object.keys(en.ui || {}));
  for (const m of settingsHtml.matchAll(/data-i18n(?:-title)?="([^"]+)"/g))
    if (!uiKeys.has(m[1])) fail(`settings.html: bilinmeyen UI anahtarı ${m[1]}`);
  for (const [name, text] of [['settings.html', settingsHtml], ['app.html', appHtml]])
    for (const m of text.matchAll(/\bt\(\s*['"]([^'"]+)['"]/g))
      if (!uiKeys.has(m[1])) fail(`${name}: t('${m[1]}') en.json'da yok`);
  for (const k of uiKeys)
    if (![settingsHtml, appHtml].some(x => x.includes(`"${k}"`) || x.includes(`'${k}'`)))
      fail(`i18n/en.json: ui.${k} settings.html ya da app.html içinde kullanılmıyor`);

  const hostKeys = new Set(Object.keys(en.host || {}));
  for (const m of hostAll.matchAll(/I18n\.T\(\s*"([^"]+)"/g))
    if (!hostKeys.has(m[1])) fail(`host: I18n.T("${m[1]}") en.json'da yok`);
  for (const k of hostKeys)
    if (!hostAll.includes(`"${k}"`)) fail(`i18n/en.json: host.${k} host/*.cs içinde kullanılmıyor`);
}

// 2b. Alive ayar sayfası (prototype/alive): dil dosyaları aynı anahtarları taşır, sayfadaki data-t anahtarları tanımlı
const aliveHtml = read('prototype/alive/settings.html');
const aliveEn = readJson('prototype/alive/i18n/en.json');
const aliveTr = readJson('prototype/alive/i18n/tr.json');
if (aliveEn && aliveTr) {
  for (const k of Object.keys(aliveEn.ui || {})) if (!(k in (aliveTr.ui || {}))) fail(`alive/i18n/tr.json: ui.${k} eksik`);
  for (const k of Object.keys(aliveTr.ui || {})) if (!(k in (aliveEn.ui || {}))) fail(`alive/i18n/tr.json: ui.${k} fazlalık`);
  for (const m of aliveHtml.matchAll(/data-t="([^"]+)"/g))
    if (!(m[1] in (aliveEn.ui || {}))) fail(`alive/settings.html: bilinmeyen UI anahtarı ${m[1]}`);
}

// 2c. Aura ayar sayfası (prototype/aura): dil dosyaları aynı anahtarları taşır, data-t anahtarları tanımlı, her efektin adı, açıklaması ve küçük resmi var
const auraHtml = read('prototype/aura/settings.html');
const auraEn = readJson('prototype/aura/i18n/en.json');
const auraTr = readJson('prototype/aura/i18n/tr.json');
if (auraEn && auraTr) {
  for (const k of Object.keys(auraEn.ui || {})) if (!(k in (auraTr.ui || {}))) fail(`aura/i18n/tr.json: ui.${k} eksik`);
  for (const k of Object.keys(auraTr.ui || {})) if (!(k in (auraEn.ui || {}))) fail(`aura/i18n/tr.json: ui.${k} fazlalık`);
  for (const m of auraHtml.matchAll(/data-t="([^"]+)"/g))
    if (!(m[1] in (auraEn.ui || {}))) fail(`aura/settings.html: bilinmeyen UI anahtarı ${m[1]}`);
  const ids = (/Ids = \{([^}]*)\}/.exec(read('host/AuraFx.cs')) || [, ''])[1].match(/"([a-z]+)"/g) || [];
  if (!ids.length) fail('host/AuraFx.cs: AuraEffect.Ids okunamadı');
  for (const q of ids) {
    const id = q.slice(1, -1);
    for (const k of [`effect_${id}`, `effect_${id}_d`]) if (!(k in (auraEn.ui || {}))) fail(`aura/i18n/en.json: ui.${k} eksik`);
    if (!fs.existsSync(path.join(proto, 'aura', 'thumbs', `${id}.png`))) fail(`prototype/aura/thumbs/${id}.png eksik`);
  }
}

// 3. Tema doğrulamaları + themes.json <-> i18n/tr.json + tema sayfaları
const usedParamKeys = new Set();
const discreteParamKeys = new Set();
const nonVideoPages = new Set();

if (themes && Array.isArray(themes.themes) && tr && tr.themes) {
  const ready = themes.themes.filter(t => t.status === 'ready');
  const allIds = new Set(themes.themes.map(t => t.id));
  for (const k of Object.keys(tr.themes))
    if (!allIds.has(k)) fail(`i18n/tr.json: themes.${k} themes.json içinde yok`);

  for (const th of ready) {
    if (!/^#[0-9a-f]{6}$/i.test(th.bg || '')) fail(`themes.json (${th.id}): geçersiz bg rengi`);
    if (!/^#[0-9a-f]{6}$/i.test(th.accent || '')) fail(`themes.json (${th.id}): geçersiz accent rengi`);

    const tm = String(th.thumb || '').match(/^url\(([^)]+)\)/);
    const thumbFile = tm ? tm[1].split('?')[0] : '';
    if (!thumbFile || !fs.existsSync(path.join(proto, thumbFile)))
      fail(`themes.json (${th.id}): thumb dosyası bulunamadı (${th.thumb})`);

    const pagePath = path.join(proto, th.page || '');
    if (!th.page || !fs.existsSync(pagePath)) {
      fail(`themes.json (${th.id}): sayfa bulunamadı (${th.page})`);
      continue;
    }

    const trTh = tr.themes[th.id];
    if (!trTh || !trTh.name || !trTh.desc) fail(`i18n/tr.json: themes.${th.id} name/desc eksik`);

    const html = fs.readFileSync(pagePath, 'utf8');
    const scripts = [...html.matchAll(/<script\s+src="([^"]+)"/g)].map(m => m[1]);
    const uniqScripts = new Set(scripts);
    if (uniqScripts.size !== scripts.length) fail(`${th.page}: yinelenen <script src>`);
    if (!uniqScripts.has('icon-shade.js')) fail(`${th.page}: icon-shade.js eksik`);

    const params = (th.groups || []).flatMap(g => g.params || []);
    if (th.video) {
      if (!uniqScripts.has('video.js')) fail(`${th.page}: video.js eksik`);
      if (!/^https:\/\/.+\.mp4$/.test(th.video) || !(th.mb > 0)) fail(`themes.json (${th.id}): geçersiz video/mb`);
      if (params.length) fail(`themes.json (${th.id}): video temasında parametre beklenmiyor`);
    } else {
      nonVideoPages.add(path.basename(th.page, '.html'));
      for (const req of ['daylight.js', 'ambient.js', 'theme-host.js'])
        if (!uniqScripts.has(req)) fail(`${th.page}: ${req} eksik`);

      const pMatch = html.match(/const (?:P|FL)\s*=\s*(\{[\s\S]*?\});/);
      if (!pMatch) {
        fail(`${th.page}: const P/FL nesnesi bulunamadı`);
      } else {
        for (const p of params) {
          const kv = pMatch[1].match(new RegExp(`\\b${p.key}\\s*:\\s*([^,\\s}]+)`));
          if (!kv) fail(`${th.page}: varsayılan P içinde ${p.key} eksik`);
          else if (Number(kv[1]) !== p.default)
            fail(`${th.page}: ${p.key} varsayılanı (${kv[1]}) themes.json (${p.default}) ile uyuşmuyor`);
        }
      }
    }

    if (trTh) {
      const trGroups = trTh.groups || [];
      const tgGroups = th.groups || [];
      if (trGroups.length !== tgGroups.length)
        fail(`i18n/tr.json (${th.id}): groups sayısı (${trGroups.length}) != (${tgGroups.length})`);
      const trParams = trTh.params || {};
      const paramKeys = new Set(params.map(p => p.key));
      for (const k of Object.keys(trParams))
        if (!paramKeys.has(k)) fail(`i18n/tr.json (${th.id}): fazlalık parametre ${k}`);
      for (const p of params) {
        usedParamKeys.add(p.key);
        if (p.options && p.options.length > 2) discreteParamKeys.add(p.key);
        const tp = trParams[p.key];
        if (!tp || !tp.label) fail(`i18n/tr.json (${th.id}): params.${p.key} eksik`);
        else if (p.options && (!Array.isArray(tp.options) || tp.options.length !== p.options.length))
          fail(`i18n/tr.json (${th.id}): params.${p.key}.options uzunluğu uyuşmuyor`);
      }
    }
  }
}

// 4. settings.html KEY_CHIP / OPT_CHIPS kapsamı
const keyChipMatch = settingsHtml.match(/const KEY_CHIP\s*=\s*\{([\s\S]*?)\};/);
const optChipMatch = settingsHtml.match(/const OPT_CHIPS\s*=\s*\{([\s\S]*?)\};/);
if (!keyChipMatch || !optChipMatch) {
  fail('settings.html: KEY_CHIP veya OPT_CHIPS bulunamadı');
} else {
  const keyChips = new Set([...keyChipMatch[1].matchAll(/(\w+)\s*:/g)].map(m => m[1]));
  const optChips = new Set([...optChipMatch[1].matchAll(/(\w+)\s*:/g)].map(m => m[1]));
  for (const k of usedParamKeys) if (!keyChips.has(k)) fail(`settings.html: KEY_CHIP.${k} eksik`);
  for (const k of keyChips) if (!usedParamKeys.has(k)) fail(`settings.html: KEY_CHIP.${k} hiçbir temada kullanılmıyor`);
  for (const k of discreteParamKeys) if (!optChips.has(k)) fail(`settings.html: OPT_CHIPS.${k} eksik`);
}

// 5. ambient.js THEME eşlemesi
const ambientJs = read('prototype/ambient.js');
const ambMatch = ambientJs.match(/const THEME\s*=\s*\{([\s\S]*?)\}/);
if (!ambMatch) fail('ambient.js: THEME eşlemesi bulunamadı');
else {
  const mapped = new Set([...ambMatch[1].matchAll(/(\w+)\s*:/g)].map(m => m[1]));
  for (const p of nonVideoPages) if (!mapped.has(p)) fail(`ambient.js: ${p} sayfası THEME eşlemesinde yok`);
}

// 6. JS & HTML sözdizimi
for (const file of fs.readdirSync(proto).sort()) {
  const full = path.join(proto, file);
  if (file.endsWith('.js')) {
    try { new Function(fs.readFileSync(full, 'utf8')); }
    catch (e) { fail(`prototype/${file}: JS sözdizimi hatası (${e.message})`); }
  } else if (file.endsWith('.html')) {
    const html = fs.readFileSync(full, 'utf8');
    let i = 0;
    for (const m of html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)) {
      if (!m[1].trim()) continue;
      try { new Function(m[1]); }
      catch (e) { fail(`prototype/${file} <script>#${i}: JS sözdizimi hatası (${e.message})`); }
      i++;
    }
  }
}

// 7. host/*.cs build.ps1 kapsama ve C# 5 uyumluluk denetimi
const buildPs1 = read('host/build.ps1');
for (const f of hostFiles)
  if (!buildPs1.includes(f)) fail(`host/build.ps1: ${f} derleme listesinde yok`);

function stripCsCommentsAndStrings(src) {
  let out = '', i = 0, n = src.length;
  while (i < n) {
    const c = src[i], nx = src[i + 1];
    if (c === '/' && nx === '/') { while (i < n && src[i] !== '\n') i++; continue; }
    if (c === '/' && nx === '*') { i += 2; while (i < n && !(src[i] === '*' && src[i + 1] === '/')) i++; i += 2; out += ' '; continue; }
    if (c === '@' && nx === '"') {
      i += 2; out += '""';
      while (i < n) { if (src[i] === '"' && src[i + 1] === '"') i += 2; else if (src[i] === '"') { i++; break; } else i++; }
      continue;
    }
    if (c === '$' && (nx === '"' || (nx === '@' && src[i + 2] === '"'))) {
      out += '$"'; i += 2; continue;
    }
    if (c === '"') {
      i++; out += '""';
      while (i < n) { if (src[i] === '\\') i += 2; else if (src[i] === '"') { i++; break; } else i++; }
      continue;
    }
    if (c === '\'') {
      i++; out += "''";
      while (i < n) { if (src[i] === '\\') i += 2; else if (src[i] === '\'') { i++; break; } else i++; }
      continue;
    }
    out += c; i++;
  }
  return out;
}

for (const { name, text } of hostCode) {
  const clean = stripCsCommentsAndStrings(text);
  const rules = [
    [/\$"/, 'enterpolasyonlu dize ($"...")'],
    [/\?\./, 'null koşullu operatör (?.)'],
    [/\?\[/, 'null koşullu dizin (?[])'],
    [/\bnameof\s*\(/, 'nameof(...)'],
    [/\busing\s+var\b/, 'using var'],
    [/\bvar\s*\(/, 'deconstruct tuple var (...)'],
    [/\bout\s+var\b/, 'out var'],
    [/^\s*(?:public|private|internal|protected|static|override|virtual)\b[^;{}()\n]*=>/m, 'ifade gövdeli üye (=>)']
  ];
  for (const [re, desc] of rules)
    if (re.test(clean)) fail(`host/${name}: C# 6+ yasak sözdizimi bulundu (${desc})`);
}

if (errors.length) {
  console.error(`DENETİM HATALARI (${errors.length}):`);
  for (const e of errors) console.error(' - ' + e);
  process.exit(1);
}
console.log(`check.mjs OK: ${hostFiles.length} C# dosyası, ${nonVideoPages.size} etkileşimli tema, tüm i18n ve ayar doğrulamaları geçti.`);
