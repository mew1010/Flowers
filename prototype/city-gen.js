// İtalyan kasabası: planlama (nehir, sokaklar, adalar, simge yapılar) ve durağan görüntü.
// Ev yalnız simge olan yere kurulur (komşu simgeler tek uzun bina olur); boşluklar park, meydan, çayır, bostan, pazar ve katedraldir.
// Plan yalnız tohuma, ekran boyutuna ve ilk gelen simgelere bağlıdır; sonra simge taşımak yalnız binaları değiştirir, şehir baştan karılmaz.
const cityGen = (() => {
  const TAU = Math.PI * 2;
  const rng = a => () => {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
  const hash = (...v) => v.reduce((h, n) => Math.imul(h ^ Math.round(n), 1274126177) ^ (h >>> 13), 2166136261) >>> 0;
  const pick = (rnd, list) => list[Math.floor(rnd() * list.length)];
  const segDist = (px, py, a, b) => {
    const dx = b.x - a.x, dy = b.y - a.y;
    const t = Math.max(0, Math.min(1, ((px - a.x) * dx + (py - a.y) * dy) / (dx * dx + dy * dy || 1)));
    return Math.hypot(px - a.x - dx * t, py - a.y - dy * t);
  };
  const lineDist = (x, y, pts) => { let d = 1e9; for (let i = 1; i < pts.length; i++) d = Math.min(d, segDist(x, y, pts[i - 1], pts[i])); return d; };
  const overlaps = (a, b, m = 0) => a.x < b.x + b.w + m && a.x + a.w + m > b.x && a.y < b.y + b.h + m && a.y + a.h + m > b.y;
  const inside = (r, x, y, m = 0) => x > r.x - m && x < r.x + r.w + m && y > r.y - m && y < r.y + r.h + m;

  // Çatı renkleri: hepsi orta koyulukta, üstündeki beyaz simge adı rahat okunur
  const ROOFS = ['#a9563b', '#a97c34', '#52697e', '#617a56', '#9c5d66', '#84423a', '#80654d', '#46777a'];
  const WALLS = ['#d9b183', '#cf9478', '#dcc79c', '#b9a58f', '#c7a58a', '#d4bd8f'];

  /* ======================================================================
     Planlama
     ====================================================================== */
  function plan(seed, W, H, icons) {
    const rnd = rng((seed | 0) ^ 0x1b873593);
    const unit = Math.max(0.7, Math.min(1.25, Math.min(W / 1920, H / 1080)));
    const iconsIn = (r, m = 0) => icons.reduce((n, ic) => n + (overlaps(r, ic, m) ? 1 : 0), 0);

    // Nehir: çok sayıda aday eğriden simgelerin en az üstünden geçen seçilir
    const riverW = 112 * unit;
    let river = null, best = Infinity;
    for (let i = 0; i < 90; i++) {
      const across = i < 62;
      const y0 = H * (0.12 + rnd() * 0.76), y1 = H * (0.12 + rnd() * 0.76), x0 = W * (0.15 + rnd() * 0.75), x1 = W * (0.15 + rnd() * 0.75);
      const a = across ? { x: -140, y: y0 } : { x: x0, y: -140 }, d = across ? { x: W + 140, y: y1 } : { x: x1, y: H + 140 };
      const b = across ? { x: W * (0.2 + rnd() * 0.2), y: y0 + (rnd() - 0.5) * H * 0.5 } : { x: x0 + (rnd() - 0.5) * W * 0.3, y: H * 0.3 };
      const c = across ? { x: W * (0.6 + rnd() * 0.2), y: y1 + (rnd() - 0.5) * H * 0.5 } : { x: x1 + (rnd() - 0.5) * W * 0.3, y: H * 0.7 };
      const pts = [], bends = 2 + rnd() * 2, amp = (22 + rnd() * 34) * unit, phase = rnd() * TAU;
      for (let k = 0; k <= 70; k++) {
        const t = k / 70, u = 1 - t, wiggle = Math.sin(t * Math.PI * bends + phase) * amp;
        pts.push({ x: u * u * u * a.x + 3 * u * u * t * b.x + 3 * u * t * t * c.x + t * t * t * d.x + (across ? 0 : wiggle),
          y: u * u * u * a.y + 3 * u * u * t * b.y + 3 * u * t * t * c.y + t * t * t * d.y + (across ? wiggle : 0) });
      }
      let score = rnd() * 30 + (across ? 0 : 25);
      for (const ic of icons) {
        const dist = lineDist(ic.x + ic.w / 2, ic.y + ic.h / 2, pts);
        score += Math.max(0, riverW / 2 + 70 - dist);
      }
      for (const p of pts) if (p.x > 0 && p.x < W && (p.y < riverW * 0.5 || p.y > H - riverW * 0.7)) score += 14;
      if (score < best) { best = score; river = { pts, w: riverW, across }; }
    }

    // Sokaklar: az ve seyrek; her biri yakınında en az simgeye basan konuma kaydırılır
    const streets = (length, vertical) => {
      const out = [];
      let at = 90 + rnd() * 190 * unit;
      while (at < length - 60) {
        let pos = at, cost = Infinity;
        for (let off = -80; off <= 80; off += 8) {
          const x = at + off, band = vertical ? { x: x - 15, y: 0, w: 30, h: H } : { x: 0, y: x - 15, w: W, h: 30 };
          const c = iconsIn(band) * 100 + Math.abs(off) * 0.4;
          if (c < cost) { cost = c; pos = x; }
        }
        if (!out.length || pos - out[out.length - 1].at > 190 * unit) out.push({ at: pos });
        at = pos + (vertical ? 320 + rnd() * 140 : 260 + rnd() * 100) * unit;
      }
      const main = Math.floor(out.length * (0.3 + rnd() * 0.4));
      out.forEach((s, i) => {
        s.w = (i === main ? 34 : 24) * unit;
        s.vertical = vertical;
        s.pts = [];
        const phase = rnd() * TAU, amp = rnd() * 6;
        for (let t = -80; t <= (vertical ? H : W) + 80; t += 40) {
          const bend = s.at + Math.sin(t * 0.007 + phase) * amp;
          s.pts.push(vertical ? { x: bend, y: t } : { x: t, y: bend });
        }
      });
      return out;
    };
    const vs = streets(W, true), hs = streets(H, false);

    // Adalar
    const xs = [{ at: -150, w: 0 }, ...vs, { at: W + 150, w: 0 }], ys = [{ at: -150, w: 0 }, ...hs, { at: H + 150, w: 0 }];
    const blocks = [];
    for (let i = 0; i + 1 < xs.length; i++) for (let j = 0; j + 1 < ys.length; j++) {
      const x = xs[i].at + xs[i].w / 2 + 3, y = ys[j].at + ys[j].w / 2 + 3;
      const w = xs[i + 1].at - xs[i + 1].w / 2 - 3 - x, h = ys[j + 1].at - ys[j + 1].w / 2 - 3 - y;
      if (w < 20 || h < 20) continue;
      const r = { x, y, w, h, type: '', id: blocks.length };
      const visible = Math.max(0, Math.min(x + w, W) - Math.max(x, 0)) * Math.max(0, Math.min(y + h, H - 48) - Math.max(y, 0));
      r.visible = visible / (w * h);
      let wet = 0;
      for (let a = 0.08; a < 1; a += 0.21) for (let b = 0.08; b < 1; b += 0.21) if (lineDist(x + w * a, y + h * b, river.pts) < riverW / 2 + 14) wet++;
      r.wet = wet / 25;
      r.icons = iconsIn(r, 8);
      r.far = icons.reduce((d, ic) => Math.min(d, Math.hypot(ic.x + ic.w / 2 - x - w / 2, ic.y + ic.h / 2 - y - h / 2)), 900);
      blocks.push(r);
    }
    // Simge yapılar: yalnız simgesiz, görünür ve suya neredeyse değmeyen adalara
    const free = blocks.filter(b => !b.icons && b.visible > 0.75 && b.wet < 0.13 && b.w > 130 * unit && b.h > 110 * unit);
    const take = (type, score) => {
      let chosen = null, top = -Infinity;
      for (const b of free) { if (b.type) continue; const s = score(b) + rnd() * 20000; if (s > top) { top = s; chosen = b; } }
      if (chosen) chosen.type = type;
      return chosen;
    };
    const duomo = take('duomo', b => Math.min(b.w, b.h * 1.3) * 900 + b.far * 40);
    const near = (a, b) => a ? -Math.hypot(a.x + a.w / 2 - b.x - b.w / 2, a.y + a.h / 2 - b.y - b.h / 2) * 100 : 0;
    take('piazza', b => b.w * b.h + near(duomo, b));
    take('park', b => b.w * b.h);
    take('market', b => b.w * b.h * 0.5);
    // Kalan yerler sakin yeşil alan: park, çayır, bostan, arada küçük bir meydan
    for (const b of blocks) {
      if (b.type) continue;
      const r = rnd();
      b.type = b.icons ? 'lawn' : r < 0.34 ? 'park' : r < 0.68 ? 'lawn' : r < 0.9 ? 'garden' : 'piazza';
    }

    // Köprüler: nehri kesen her sokağa bir tane
    const bridges = [];
    for (const s of river.across ? vs : hs) {
      let hit = null, bd = 1e9;
      const alongStreet = t => s.pts.reduce((p, q) => Math.abs((s.vertical ? q.y : q.x) - t) < Math.abs((s.vertical ? p.y : p.x) - t) ? q : p);
      for (let t = -60; t <= (s.vertical ? H : W) + 60; t += 6) {
        const x = s.vertical ? alongStreet(t).x : t, y = s.vertical ? t : alongStreet(t).y;
        const d = lineDist(x, y, river.pts);
        if (d < bd) { bd = d; hit = { x, y }; }
      }
      if (!hit || bd > 10 || hit.x < -20 || hit.x > W + 20 || hit.y < -20 || hit.y > H + 20) continue;
      // Köprü boyu: nehir eğik geçiyorsa daha uzun
      let k = 1;
      while (k + 1 < river.pts.length && lineDist(hit.x, hit.y, [river.pts[k - 1], river.pts[k]]) > bd + 0.5) k++;
      const a = river.pts[k - 1], b = river.pts[k], len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      const across = Math.max(0.5, Math.abs(s.vertical ? (b.x - a.x) / len : (b.y - a.y) / len));
      bridges.push({ x: hit.x, y: hit.y, w: s.w + 12 * unit, len: Math.min(riverW * 1.9, (riverW + 40 * unit) / across), vertical: s.vertical });
    }
    return { seed, W, H, unit, river, vs, hs, blocks, bridges };
  }

  /* ======================================================================
     Binalar: komşu simgeler farklı boyda birkaç binaya bölünür (her simge değişiminde yeniden dizilir)
     ====================================================================== */
  function buildings(p, icons) {
    const list = icons.map(ic => ({ x: ic.x, y: ic.y, w: ic.w, h: ic.h, used: false })).sort((a, b) => a.y - b.y || a.x - b.x);
    // Sağda / altta hemen bitişik, henüz paylaştırılmamış simge
    const rightOf = a => list.find(b => !b.used && Math.abs(b.y - a.y) < a.h * 0.35 && b.x - a.x > a.w * 0.5 && b.x - a.x < a.w * 1.7);
    const below = a => list.find(b => !b.used && Math.abs(b.x - a.x) < a.w * 0.4 && b.y - a.y > a.h * 0.5 && b.y - a.y < a.h * 1.5);
    const out = [];
    for (const first of list) {
      if (first.used) continue;
      // Bölme yalnız bu simgenin konumuna bakar: uzaktaki bir simgeyi taşımak bu binayı etkilemez
      const rnd = rng(hash(p.seed, first.x / 12, first.y / 12));
      first.used = true;
      const row = [first], want = 2 + Math.floor(rnd() * 4);      // yatayda 2-5 simge tek bina
      while (row.length < want) { const n = rightOf(row[row.length - 1]); if (!n) break; n.used = true; row.push(n); }
      const members = row.slice();
      if (row.length === 1) {                                     // tek sütun: dikeyde 2-3 simge
        const tall = 2 + Math.floor(rnd() * 2);
        let last = first;
        while (members.length < tall) { const n = below(last); if (!n) break; n.used = true; members.push(n); last = n; }
      } else if (row.length <= 3 && rnd() < 0.4) {                // kısa olanlar bazen iki kat derin avlulu bina olur
        const under = row.map(below);
        if (under.every(Boolean) && new Set(under).size === under.length) for (const n of under) { n.used = true; members.push(n); }
      }
      const x0 = Math.min(...members.map(m => m.x)), y0 = Math.min(...members.map(m => m.y));
      const x1 = Math.max(...members.map(m => m.x + m.w)), y1 = Math.max(...members.map(m => m.y + m.h));
      const b = { x: x0 + 2, y: y0, w: x1 - x0 - 4, h: y1 - y0 - 9, members, seed: hash(p.seed, x0 / 12, y0 / 12, members.length) };
      // komşu binadan farklı renk seç
      const taken = out.filter(o => overlaps(o, b, 24)).map(o => o.color);
      const choices = ROOFS.filter(c => !taken.includes(c));
      b.color = pick(rnd, choices.length ? choices : ROOFS);
      out.push(b);
    }
    return out.sort((a, b) => a.y + a.h - b.y - b.h);
  }

  /* ======================================================================
     Fırçalar
     ====================================================================== */
  const fillRect = (c, x, y, w, h, color) => { c.fillStyle = color; c.fillRect(x, y, w, h); };
  const disc = (c, x, y, r, color, ry = r, rot = 0) => { c.fillStyle = color; c.beginPath(); c.ellipse(x, y, r, ry, rot, 0, TAU); c.fill(); };
  const poly = (c, pts, color) => { c.fillStyle = color; c.beginPath(); pts.forEach((q, i) => c[i ? 'lineTo' : 'moveTo'](q[0], q[1])); c.closePath(); c.fill(); };
  const path = (c, pts, width, color, dash) => {
    c.strokeStyle = color; c.lineWidth = width; c.lineJoin = 'round'; c.lineCap = 'butt'; c.setLineDash(dash || []);
    c.beginPath(); pts.forEach((q, i) => c[i ? 'lineTo' : 'moveTo'](q.x, q.y)); c.stroke(); c.setLineDash([]);
  };
  const shade = (hex, k) => {
    const n = parseInt(hex.slice(1), 16), f = v => Math.max(0, Math.min(255, Math.round(k > 0 ? v + (255 - v) * k : v * (1 + k))));
    return `rgb(${f(n >> 16)},${f(n >> 8 & 255)},${f(n & 255)})`;
  };

  // Çatı: kind = 'gable' beşik, 'hip' kırma, 'terrace' parapetli düz çatı
  function roof(c, r, color, rnd, kind) {
    const { x, y, w, h } = r;
    if (kind === 'terrace') {
      fillRect(c, x, y, w, h, shade(color, 0.12));
      c.strokeStyle = shade(color, -0.22); c.lineWidth = 5; c.strokeRect(x + 2.5, y + 2.5, w - 5, h - 5);
      c.strokeStyle = shade(color, 0.34); c.lineWidth = 1.2; c.strokeRect(x + 5.5, y + 5.5, w - 11, h - 11);
    } else {
      const wide = w >= h * 0.95, hip = kind === 'hip';
      const inset = hip ? Math.min(w, h) * 0.4 : 0;
      const a = wide ? [x + inset, y + h / 2] : [x + w / 2, y + inset], b = wide ? [x + w - inset, y + h / 2] : [x + w / 2, y + h - inset];
      const tl = [x, y], tr = [x + w, y], br = [x + w, y + h], bl = [x, y + h];
      if (wide) {
        poly(c, [tl, tr, b, a], shade(color, 0.14)); poly(c, [bl, br, b, a], shade(color, -0.1));
        poly(c, [tl, a, bl], shade(color, 0.05)); poly(c, [tr, b, br], shade(color, -0.2));
      } else {
        poly(c, [tl, a, b, bl], shade(color, 0.1)); poly(c, [tr, a, b, br], shade(color, -0.14));
        poly(c, [tl, tr, a], shade(color, 0.18)); poly(c, [bl, br, b], shade(color, -0.08));
      }
      // belli belirsiz kiremit sıraları
      c.strokeStyle = 'rgba(40,16,10,0.10)'; c.lineWidth = 1; c.beginPath();
      for (let t = 7; t < (wide ? w : h) - 2; t += 7) {
        if (wide) { c.moveTo(x + t, y); c.lineTo(x + t, y + h); } else { c.moveTo(x, y + t); c.lineTo(x + w, y + t); }
      }
      c.stroke();
      c.strokeStyle = 'rgba(255,236,214,0.50)'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]);
      if (hip) for (const [end, corners] of [[a, wide ? [tl, bl] : [tl, tr]], [b, wide ? [tr, br] : [bl, br]]]) for (const q of corners) { c.moveTo(end[0], end[1]); c.lineTo(q[0], q[1]); }
      c.stroke();
    }
    c.strokeStyle = 'rgba(46,22,16,0.55)'; c.lineWidth = 1.1; c.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  }

  // Bir bina: güney duvarı (pencere sırası) + çatı + bir iki baca; her simge adının olduğu yer biraz koyulaştırılır
  function building(c, b, windows, chimneys) {
    const rnd = rng(b.seed), wall = pick(rnd, WALLS), wallH = 8;
    fillRect(c, b.x + 1, b.y + b.h - 1, b.w - 2, wallH, wall);
    fillRect(c, b.x + 1, b.y + b.h - 1, b.w - 2, 2.5, 'rgba(60,30,22,0.35)');
    for (let x = b.x + 7; x < b.x + b.w - 8; x += 15) {
      fillRect(c, x, b.y + b.h + 2, 4.5, wallH - 3.5, '#4a3b36');
      if (rnd() < 0.45) windows.push([x, b.y + b.h + 2, 4.5, wallH - 3.5, rnd()]);
    }
    const roll = rnd(), kind = b.members.length > 3 ? (roll < 0.45 ? 'gable' : roll < 0.7 ? 'hip' : 'terrace') : roll < 0.5 ? 'hip' : roll < 0.82 ? 'gable' : 'terrace';
    roof(c, b, b.color, rnd, kind);
    // uzun bina iki üç bölüme ayrılır, aralarında yangın duvarı
    if (b.w > 250 && kind !== 'hip') for (let k = 1; k < Math.round(b.w / 150); k++) {
      const x = b.x + b.w * k / Math.round(b.w / 150);
      fillRect(c, x - 2, b.y + 1, 4, b.h - 2, shade(b.color, 0.3)); fillRect(c, x + 2, b.y + 1, 2, b.h - 2, 'rgba(40,14,10,0.25)');
    }
    for (const m of b.members) {
      const cx = m.x + m.w / 2, cy = m.y + m.h * 0.75;
      c.save(); c.translate(cx, cy); c.scale(m.w * 0.55, m.h * 0.3);
      const g = c.createRadialGradient(0, 0, 0.15, 0, 0, 1);
      g.addColorStop(0, 'rgba(30,12,10,0.34)'); g.addColorStop(1, 'rgba(30,12,10,0)');
      fillRect(c, -1, -1, 2, 2, g); c.restore();
    }
    for (let i = 0, n = 1 + (b.members.length > 2 ? 1 : 0); i < n; i++) {
      const x = i ? b.x + b.w - 13 : b.x + 6, y = b.y + 5;
      fillRect(c, x + 3, y + 4, 7, 8, 'rgba(30,12,10,0.32)');
      fillRect(c, x, y, 7, 8, shade(wall, -0.1)); fillRect(c, x - 1, y - 1.5, 9, 3.5, '#6f4436');
      chimneys.push([x + 3.5, y]);
    }
  }

  /* ---------- Ağaçlar ve ufak şeyler ---------- */
  function roundTree(c, x, y, r, rnd, colors = ['#4d7536', '#66924a', '#8cb35c']) {
    disc(c, x + r * 0.45, y + r * 0.6, r, 'rgba(40,50,25,0.26)', r * 0.82);
    colors.forEach((color, layer) => {
      const n = 6 - layer * 2;
      for (let i = 0; i < n; i++) {
        const a = i / n * TAU + rnd(), d = r * (0.44 - layer * 0.12);
        disc(c, x - layer * r * 0.13 + Math.cos(a) * d, y - layer * r * 0.16 + Math.sin(a) * d, r * (0.58 - layer * 0.1), color);
      }
    });
  }
  function cypress(c, x, y, r) {
    c.fillStyle = 'rgba(35,38,22,0.26)'; c.beginPath(); c.ellipse(x + r * 1.7, y + r * 2.1, r * 0.75, r * 2.6, -0.68, 0, TAU); c.fill();
    disc(c, x, y, r, '#2c5034'); disc(c, x - r * 0.18, y - r * 0.2, r * 0.7, '#3d6a42'); disc(c, x - r * 0.32, y - r * 0.38, r * 0.34, '#5c8a4c');
  }
  // tint: hava kararınca tekne rengini koyulaştırır
  function boat(c, x, y, angle, color, length, tint = v => v) {
    c.save(); c.translate(x, y); c.rotate(angle);
    const L = length, B = length * 0.2;
    const hull = (ox, oy, k, fill) => { c.fillStyle = fill; c.beginPath(); c.moveTo(ox - L * k, oy); c.quadraticCurveTo(ox - L * 0.3, oy - B * 1.7 * k, ox + L * k, oy); c.quadraticCurveTo(ox - L * 0.3, oy + B * 1.7 * k, ox - L * k, oy); c.fill(); };
    hull(3, 4, 0.5, 'rgba(10,35,40,0.35)'); hull(0, 0, 0.5, tint(color)); hull(0, 0, 0.36, tint('#c99a6a'));
    fillRect(c, -L * 0.12, -B * 0.5, 3, B, tint('#7b5436')); fillRect(c, L * 0.1, -B * 0.42, 3, B * 0.84, tint('#7b5436'));
    c.restore();
  }

  /* ---------- Zemin, sokaklar, nehir ---------- */
  function drawGround(c, p) {
    fillRect(c, 0, 0, p.W, p.H, '#cdbb97');
  }
  function drawStreets(c, p) {
    const all = p.hs.concat(p.vs);
    for (const s of all) path(c, s.pts, s.w + 4, '#bba785');
    for (const s of all) path(c, s.pts, s.w, '#ddd0b2');
  }
  function drawRiver(c, p) {
    const { pts, w } = p.river, u = p.unit, rnd = rng(p.seed ^ 23);
    path(c, pts, w + 46 * u, '#ddd0b2');                           // nehir kıyısı yürüyüş yolu
    path(c, pts, w + 16, '#a8926f');                                // taş rıhtım
    path(c, pts, w + 10, '#c9b896');
    path(c, pts, w, '#4a7d72');
    path(c, pts, w * 0.8, '#558c7e'); path(c, pts, w * 0.45, '#609889');
    for (let i = 0; i < 50; i++) {                                  // suda açıklı koyulu fırça izleri
      const k = 1 + Math.floor(rnd() * (pts.length - 1)), a = pts[k - 1], b = pts[k], t = rnd();
      const len = Math.hypot(b.x - a.x, b.y - a.y) || 1, off = (rnd() - 0.5) * w * 0.75;
      const x = a.x + (b.x - a.x) * t - (b.y - a.y) / len * off, y = a.y + (b.y - a.y) * t + (b.x - a.x) / len * off;
      disc(c, x, y, 10 + rnd() * 24, rnd() < 0.5 ? 'rgba(160,210,192,0.14)' : 'rgba(25,62,60,0.12)', 2 + rnd() * 2.5, Math.atan2(b.y - a.y, b.x - a.x));
    }
    for (let k = 5; k < pts.length - 5; k += 6) {                   // kıyıya bağlı kayıklar
      if (rnd() > 0.2) continue;
      const a = pts[k - 1], b = pts[k + 1], angle = Math.atan2(b.y - a.y, b.x - a.x), side = rnd() < 0.5 ? -1 : 1;
      boat(c, pts[k].x - Math.sin(angle) * side * (w / 2 - 9), pts[k].y + Math.cos(angle) * side * (w / 2 - 9), angle, pick(rnd, ['#8c4a33', '#2f5f6e', '#d9d0bb', '#426b45']), 28 * u);
    }
  }
  function drawBridge(c, b) {
    c.save(); c.translate(b.x, b.y); if (!b.vertical) c.rotate(Math.PI / 2);
    const w = b.w, L = b.len;
    fillRect(c, -w / 2 + 9, -L / 2 + 10, w, L - 8, 'rgba(14,40,40,0.32)');
    fillRect(c, -w / 2, -L / 2, w, L, '#d3c2a0');
    for (const side of [-1, 1]) fillRect(c, side < 0 ? -w / 2 - 1 : w / 2 - 5, -L / 2, 6, L, side < 0 ? '#e8dbbd' : '#a8916f');
    c.restore();
  }

  /* ---------- Adaların içindeki çeşitli yerler ---------- */
  function grass(c, b, rnd, color = '#9ab26a') {
    c.save(); c.beginPath(); c.roundRect(b.x, b.y, b.w, b.h, 14); c.clip();
    fillRect(c, b.x, b.y, b.w, b.h, color);
    for (let i = 0; i < b.w * b.h / 2600; i++) disc(c, b.x + rnd() * b.w, b.y + rnd() * b.h, 14 + rnd() * 30, rnd() < 0.5 ? 'rgba(190,212,122,0.18)' : 'rgba(86,120,56,0.12)', 9 + rnd() * 16);
    c.restore();
  }
  function drawLawn(c, b, rnd) {                                // çayır: birkaç ağaç, birkaç çiçek öbeği
    grass(c, b, rnd);
    for (let i = 0; i < b.w * b.h / 9000; i++) {
      const x = b.x + 18 + rnd() * Math.max(1, b.w - 36), y = b.y + 18 + rnd() * Math.max(1, b.h - 36), k = rnd();
      if (k < 0.62) roundTree(c, x, y, 10 + rnd() * 9, rnd);
      else if (k < 0.8) cypress(c, x, y, 6);
      else { const color = pick(rnd, ['#e8705c', '#f2cd5c', '#f4eede']); for (let j = 0; j < 9; j++) disc(c, x + (rnd() - 0.5) * 24, y + (rnd() - 0.5) * 16, 1.9, color); }
    }
  }
  function drawPiazza(c, b, rnd, life) {
    fillRect(c, b.x, b.y, b.w, b.h, '#e0d1ae');
    const cx = b.x + b.w / 2, cy = b.y + b.h / 2, R = Math.min(b.w, b.h) / 2;
    c.save(); c.beginPath(); c.rect(b.x, b.y, b.w, b.h); c.clip();
    c.strokeStyle = 'rgba(150,118,84,0.28)'; c.lineWidth = 2;
    for (let r = 46; r < R * 2; r += 34) { c.beginPath(); c.arc(cx, cy, r, 0, TAU); c.stroke(); }
    c.restore();
    c.strokeStyle = '#b59a72'; c.lineWidth = 3; c.strokeRect(b.x + 1.5, b.y + 1.5, b.w - 3, b.h - 3);
    const f = Math.min(32, R * 0.36);
    disc(c, cx + 6, cy + 8, f + 5, 'rgba(70,45,25,0.22)');
    disc(c, cx, cy, f + 5, '#bfae8e'); disc(c, cx, cy, f + 2, '#ece1c8'); disc(c, cx, cy, f - 3, '#549c9e'); disc(c, cx - 3, cy - 3, f - 9, '#70b4b2');
    disc(c, cx, cy, f * 0.28, '#d9ccae'); disc(c, cx, cy, f * 0.12, '#f1e8d2');
    life.fountains.push({ x: cx, y: cy, r: f - 4 });
    life.piazzas.push({ x: b.x + 10, y: b.y + 10, w: b.w - 20, h: b.h - 20, cx, cy, clear: f + 14 });
    const umbrella = pick(rnd, [['#bd4f3e', '#f1e7d2'], ['#45765e', '#f1e7d2'], ['#c98a3a', '#f6ecd6']]);
    for (let x = b.x + 24, n = 0; x < b.x + b.w - 18 && n < 3; x += 40, n++) {
      const y = b.y + 24;
      disc(c, x + 5, y + 7, 12, 'rgba(60,40,20,0.22)');
      for (let i = 0; i < 8; i++) { c.fillStyle = umbrella[i % 2]; c.beginPath(); c.moveTo(x, y); c.arc(x, y, 12, i / 8 * TAU, (i + 1) / 8 * TAU); c.fill(); }
      disc(c, x, y, 1.8, '#5a3524');
    }
    life.lamps.push([b.x + b.w * 0.2, cy], [b.x + b.w * 0.8, cy]);
  }
  function drawPark(c, b, rnd, life) {
    grass(c, b, rnd, '#93ae63');
    const cx = b.x + b.w * (0.42 + rnd() * 0.16), cy = b.y + b.h * (0.42 + rnd() * 0.16);
    c.save(); c.beginPath(); c.roundRect(b.x, b.y, b.w, b.h, 14); c.clip();
    c.strokeStyle = '#ddcc9e'; c.lineWidth = 12; c.lineCap = 'round';
    for (const [x, y] of [[b.x, b.y], [b.x + b.w, b.y], [b.x, b.y + b.h], [b.x + b.w, b.y + b.h]]) { c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo((x + cx) / 2 + (rnd() - 0.5) * 40, (y + cy) / 2, cx, cy); c.stroke(); }
    disc(c, cx, cy, 22, '#ddcc9e'); disc(c, cx, cy, 12, '#e8dcc0'); disc(c, cx, cy, 9, '#5fa6a6'); life.fountains.push({ x: cx, y: cy, r: 9 });
    c.restore();
    for (let x = b.x + 18; x < b.x + b.w - 10; x += 38) cypress(c, x, b.y + 14, 7.5);
    for (let i = 0; i < b.w * b.h / 7000; i++) {
      const x = b.x + 22 + rnd() * Math.max(1, b.w - 44), y = b.y + 38 + rnd() * Math.max(1, b.h - 60);
      if (Math.hypot(x - cx, y - cy) < 44) continue;
      roundTree(c, x, y, 13 + rnd() * 11, rnd, ['#3d6633', '#56843f', '#7aa04e']);
    }
    life.piazzas.push({ x: b.x + 8, y: b.y + 8, w: b.w - 16, h: b.h - 16, cx, cy, clear: 24 });
    life.lamps.push([cx - 28, cy]);
  }
  function drawGarden(c, b, rnd) {                              // bostan / bağ
    fillRect(c, b.x, b.y, b.w, b.h, '#b49c70');
    for (let y = b.y + 16; y < b.y + b.h - 8; y += 24) {
      c.strokeStyle = '#759448'; c.lineWidth = 8; c.lineCap = 'round'; c.setLineDash([1, 12]);
      c.beginPath(); c.moveTo(b.x + 12, y); c.lineTo(b.x + b.w - 10, y); c.stroke(); c.setLineDash([]);
    }
    for (let i = 0; i < 3; i++) roundTree(c, b.x + 20 + rnd() * Math.max(1, b.w - 40), b.y + 20 + rnd() * Math.max(1, b.h - 40), 11, rnd, ['#5d7a56', '#829c72', '#a9bd93']);
    c.strokeStyle = '#a48a66'; c.lineWidth = 4; c.strokeRect(b.x + 2, b.y + 2, b.w - 4, b.h - 4);
  }
  function drawMarket(c, b, rnd, life) {
    fillRect(c, b.x, b.y, b.w, b.h, '#dbc9a4');
    for (let y = b.y + 24; y + 40 < b.y + b.h; y += 70) for (let x = b.x + 22; x + 44 < b.x + b.w; x += 70) {
      fillRect(c, x + 6, y + 8, 38, 24, 'rgba(60,40,20,0.22)');
      for (let i = 0; i < 6; i++) disc(c, x + 4 + i * 6, y + 28, 2.8, pick(rnd, ['#d96a45', '#e5a842', '#86a54a', '#e6cc58']));
      const color = pick(rnd, ['#bd4f3e', '#45765e', '#48739a', '#c98a3a']);
      for (let i = 0; i < 5; i++) fillRect(c, x + i * 7.6, y, 7.6, 22, i % 2 ? '#f1e7d2' : color);
    }
    life.piazzas.push({ x: b.x + 6, y: b.y + 6, w: b.w - 12, h: b.h - 12, cx: -1e4, cy: -1e4, clear: 0 });
    life.lamps.push([b.x + 10, b.y + 10]);
  }
  function drawDuomo(c, b, rnd, life) {
    fillRect(c, b.x, b.y, b.w, b.h, '#e3d7ba');
    c.strokeStyle = '#b59a72'; c.lineWidth = 3; c.strokeRect(b.x + 1.5, b.y + 1.5, b.w - 3, b.h - 3);
    // Katedral 230×160 olarak tasarlandı, adaya sığacak kadar ölçeklenir
    const k = Math.min(1.6, (b.w - 16) / 230, (b.h - 16) / 160);
    c.save(); c.translate(b.x + b.w / 2, b.y + b.h / 2); c.scale(k, k);
    const shadow = 'rgba(55,32,24,0.26)';
    fillRect(c, -88, -14, 168, 70, shadow); fillRect(c, 4, -52, 62, 134, shadow);
    poly(c, [[96, -34], [150, 30], [150, 66], [96, 14]], shadow);                       // çan kulesinin uzun gölgesi
    const body = (x, y, w, h, seed) => {
      fillRect(c, x, y + h - 2, w, 12, '#eee3cb');
      for (let i = x + 7; i < x + w - 6; i += 14) { c.fillStyle = '#55485e'; c.beginPath(); c.roundRect(i, y + h + 1, 5, 8, [3, 3, 0, 0]); c.fill(); life.windows.push([b.x + b.w / 2 + i * k, b.y + b.h / 2 + (y + h + 1) * k, 5 * k, 8 * k, 0.2]); }
      roof(c, { x, y, w, h }, '#a9563b', rng(seed), 'gable');
    };
    body(-96, -28, 150, 56, 5);                                  // orta nef
    body(-20, -62, 54, 124, 9);                                  // transept
    fillRect(c, -108, -30, 13, 70, '#f1e7d0'); for (let y = -24; y < 36; y += 10) fillRect(c, -108, y, 13, 3.5, '#8fae9a');
    disc(c, -101.5, 5, 5, '#6e5870'); disc(c, -101.5, 5, 2.4, '#e9c46a');
    disc(c, 54, 0, 32, '#8f4a37');                               // apsis
    const oct = (x, y, r, color) => poly(c, [...Array(8)].map((_, i) => [x + Math.cos(i * TAU / 8 + TAU / 16) * r, y + Math.sin(i * TAU / 8 + TAU / 16) * r]), color);
    disc(c, 17, 12, 44, 'rgba(55,32,24,0.30)');
    oct(8, 0, 45, '#efe4cc'); oct(8, 0, 39, '#a64f34');
    for (let i = 0; i < 8; i++) {                                // kubbe: sekiz dilim, ışık alan taraf aydınlık
      const a = i * TAU / 8 + TAU / 16, a2 = a + TAU / 8, light = Math.cos(a + TAU / 16 + 2.2);
      poly(c, [[8, 0], [8 + Math.cos(a) * 39, Math.sin(a) * 39], [8 + Math.cos(a2) * 39, Math.sin(a2) * 39]], light > 0 ? `rgba(255,190,140,${light * 0.34})` : `rgba(45,12,10,${-light * 0.34})`);
      c.strokeStyle = '#f3ead6'; c.lineWidth = 2.4; c.beginPath(); c.moveTo(8, 0); c.lineTo(8 + Math.cos(a) * 39, Math.sin(a) * 39); c.stroke();
    }
    oct(8, 0, 11, '#f3ead6'); oct(8, 0, 6, '#c9b89a'); disc(c, 8, 0, 2.6, '#e9c46a');
    fillRect(c, 74, -58, 34, 34, '#f0e2cc');                     // çan kulesi
    c.strokeStyle = '#8fae9a'; c.lineWidth = 3; c.strokeRect(77, -55, 28, 28);
    poly(c, [[81, -51], [101, -51], [91, -41]], '#c2694a'); poly(c, [[101, -51], [101, -31], [91, -41]], '#8c4332'); poly(c, [[101, -31], [81, -31], [91, -41]], '#9d4c37'); poly(c, [[81, -31], [81, -51], [91, -41]], '#b35c41'); disc(c, 91, -41, 2.2, '#e9c46a');
    c.restore();
    for (const [dx, dy] of [[0.05, 0.08], [0.95, 0.08], [0.05, 0.9], [0.95, 0.9]]) cypress(c, b.x + b.w * dx, b.y + b.h * dy, 6.5);
    life.lamps.push([b.x + b.w * 0.16, b.y + b.h * 0.88], [b.x + b.w * 0.84, b.y + b.h * 0.88]);
    life.piazzas.push({ x: b.x + 6, y: b.y + b.h - 26, w: b.w - 12, h: 20, cx: -1e4, cy: -1e4, clear: 0 });
    life.dome = [b.x + b.w / 2 + 8 * k, b.y + b.h / 2, 46 * k];
  }

  /* ======================================================================
     Tüm durağan görüntü
     ====================================================================== */
  // Simgelerden bağımsız zemin (arazi, sokaklar, adalar, nehir, köprüler): görüntü başına bir kez çizilir
  function base(p, width, height, k) {
    const canvas = document.createElement('canvas');
    canvas.width = width; canvas.height = height;
    const c = canvas.getContext('2d'); c.setTransform(k, 0, 0, k, 0, 0);
    const life = { fountains: [], piazzas: [], lamps: [], windows: [] };
    drawGround(c, p);
    drawStreets(c, p);
    const draw = { piazza: drawPiazza, park: drawPark, lawn: drawLawn, garden: drawGarden, market: drawMarket, duomo: drawDuomo };
    for (const b of p.blocks) draw[b.type](c, b, rng(hash(p.seed, b.id, 5)), life);
    drawRiver(c, p);
    for (const b of p.bridges) drawBridge(c, b);
    return { canvas, life };
  }
  function render(c, p, icons, ground, k) {
    const houses = buildings(p, icons);
    // Sonradan meydan, park ya da katedralin üstüne taşınan bina: altında kalan çeşme, lamba ve ışıklı pencereler artık çizilmez
    const clear = (x, y, m = 4) => !houses.some(h => inside(h, x, y, m));
    const dome = ground.life.dome;
    const life = {
      fountains: ground.life.fountains.filter(f => clear(f.x, f.y, f.r)), piazzas: ground.life.piazzas,
      dome: dome && clear(dome[0], dome[1]) ? dome : null,
      lamps: ground.life.lamps.filter(([x, y]) => clear(x, y)), windows: ground.life.windows.filter(([x, y, w, h]) => clear(x + w / 2, y + h / 2)),
      chimneys: [], houses,
    };
    const { river, unit } = p;
    c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(ground.canvas, 0, 0); c.setTransform(k, 0, 0, k, 0, 0);
    // Nehir kıyısındaki ağaçlar ve lambalar
    const treeRnd = rng(p.seed ^ 41);
    for (let i = 2; i < river.pts.length - 1; i += 3) {
      const a = river.pts[i - 1], b = river.pts[i + 1], q = river.pts[i], len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      for (const side of [-1, 1]) {
        const off = river.w / 2 + 17 * unit, x = q.x - (b.y - a.y) / len * side * off, y = q.y + (b.x - a.x) / len * side * off;
        if (p.bridges.some(g => Math.hypot(g.x - x, g.y - y) < g.len * 0.62) || houses.some(h => inside(h, x, y, 12))) continue;
        if ((i + (side > 0 ? 3 : 0)) % 12 === 2) life.lamps.push([x, y]);
        else if (treeRnd() < 0.5) roundTree(c, x, y, (8 + treeRnd() * 4) * unit, treeRnd);
      }
    }
    // Binalar: önce tüm gölgeler, sonra yukarıdan aşağı çizim
    c.fillStyle = 'rgba(52,32,28,0.26)';
    for (const b of houses) c.fillRect(b.x + 8, b.y + 10, b.w, b.h + 2);
    for (const b of houses) building(c, b, life.windows, life.chimneys);
    // Sokak lambaları
    for (const s of p.hs.concat(p.vs)) for (let i = 3; i < s.pts.length - 1; i += 8) {
      const q = s.pts[i], x = q.x + (s.vertical ? s.w / 2 : 0), y = q.y + (s.vertical ? 0 : s.w / 2);
      if (!houses.some(h => inside(h, x, y, 4)) && lineDist(x, y, river.pts) > river.w / 2 + 10) life.lamps.push([x, y]);
    }
    for (const [x, y] of life.lamps) { disc(c, x + 3, y + 5, 3, 'rgba(40,25,15,0.26)'); disc(c, x, y, 3, '#4a483f'); disc(c, x - 0.6, y - 0.7, 1.5, '#d9cfa8'); }
    return life;
  }

  return { plan, base, render, rng, hash, lineDist, inside, boat };
})();
