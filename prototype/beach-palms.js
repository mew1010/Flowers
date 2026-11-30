// Kumsalın hindistan cevizi palmiyeleri (beş tür), kökleri kumun iç tarafına yakın; görseller ve gölgeler yalnız başlangıçta birleştirilir.
const BEACH_PALM_STYLES = [
  {file: 'beach-coconut-palm-v2.png', foot: [.454, .98], crown: [9, -84], radius: 80},
  {file: 'beach-coconut-palm-curved.png', foot: [.470, .98], crown: [18, -80], radius: 84, faceSea: true},
  {file: 'beach-coconut-palm-airy.png', foot: [.415, .98], crown: [27, -82], radius: 84},
  {file: 'beach-coconut-palm-windswept.png', foot: [.25, .98], crown: [40, -78], radius: 78, width: 148, height: 138},
  {file: 'beach-coconut-palm-arch.png', foot: [.84, .98], crown: [-45, -65], radius: 70, width: 128, height: 119, size: 1.35, faceSea: true}
];
const beachPalmImages = BEACH_PALM_STYLES.map(style => {
  const image = new Image();image.src = 'assets/' + style.file;return image;
});
let beachPalmsScene = null;
const BEACH_PALM_VS = `#version 300 es
precision highp float;
uniform vec2 uRes;
uniform vec4 uPalm;
uniform float uPalmMirror;
uniform float uTime;
out vec2 palmUV;
void main() {
  vec2 corner = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1));
  vec2 local = corner * vec2(224.0, 256.0) - vec2(112.0, 162.0);
  local.x *= uPalmMirror;
  float a = sin(uTime * .65 + uPalm.w * 2.0) * .008;
  local = mat2(cos(a), sin(a), -sin(a), cos(a)) * local;
  vec2 p = uPalm.xy + local * uPalm.z;
  gl_Position = vec4(p.x / uRes.x * 2.0 - 1.0, 1.0 - p.y / uRes.y * 2.0, 0.0, 1.0);
  palmUV = vec2((corner.x + uPalm.w) / ${BEACH_PALM_STYLES.length}.0, corner.y);
}`;
const BEACH_PALM_FS = `
uniform sampler2D uPalmAtlas;
uniform float uPalmOpacity;
in vec2 palmUV;
void main() {
  vec4 tree = texture(uPalmAtlas, palmUV);
  if (tree.a < .002) discard;
  vec2 p = vec2(gl_FragCoord.x, uRes.y * uScale - gl_FragCoord.y) / uScale;
  // Kuşlar her zaman ağaç tepelerinin üstünden geçer.
  for (int i = 0; i < 8; i++) {
    if (float(i) >= uBirdN) break;
    vec4 b = uBird[i];vec2 q = rot(-b.z) * (p - b.xy);
    if (dot(q, q) < 400.0) {vec3 bird = gullSD(q, b.w);if (min(bird.x, bird.y) < .6) discard;}
  }
  float alpha = tree.a * uPalmOpacity;
  o = vec4(tree.rgb * alpha, alpha);
}`;

function drawCoconut(ctx, x, y, r) {
  const g = ctx.createRadialGradient(x - r * .35, y - r * .4, r * .1, x, y, r);
  g.addColorStop(0, '#d9a35c');g.addColorStop(.55, '#9a5f2a');g.addColorStop(1, '#4a2a10');
  ctx.fillStyle = g;ctx.beginPath();ctx.ellipse(x, y, r, r * .92, 0, 0, Math.PI * 2);ctx.fill();
}
function makeMaldivesPalmAtlas() {
  const atlas = document.createElement('canvas');atlas.width = 224 * BEACH_PALM_STYLES.length * 2;atlas.height = 256 * 2;
  const ctx = atlas.getContext('2d');ctx.scale(2, 2);
  for (let variant = 0; variant < BEACH_PALM_STYLES.length; variant++) {
    const image = beachPalmImages[variant], style = BEACH_PALM_STYLES[variant];
    const width = style.width || 168, height = style.height || 156;
    const footX = style.foot[0] * width, footY = style.foot[1] * height;
    // Her siluetin gölgesi ayrı çizilir; kök konumu görseldeki saydam boşluğa göre kaymaz.
    const shadow = document.createElement('canvas');shadow.width = 448;shadow.height = 512;
    const shadowCtx = shadow.getContext('2d');shadowCtx.scale(2, 2);
    shadowCtx.translate(112, 162);shadowCtx.transform(.85, .08, 0, -.50, 0, 0);
    shadowCtx.drawImage(image, -footX, -footY, width, height);
    shadowCtx.setTransform(1, 0, 0, 1, 0, 0);shadowCtx.globalCompositeOperation = 'source-in';
    shadowCtx.fillStyle = '#3c6257';shadowCtx.fillRect(0, 0, shadow.width, shadow.height);
    ctx.save();ctx.translate(variant * 224, 0);
    ctx.save();ctx.globalAlpha = .20;ctx.filter = 'blur(1.2px)';ctx.drawImage(shadow, 0, 0, 224, 256);ctx.restore();
    ctx.save();ctx.globalAlpha = .17;ctx.fillStyle = '#516051';
    ctx.beginPath();ctx.ellipse(112, 162, 4.4, 1.6, 0, 0, Math.PI * 2);ctx.fill();ctx.restore();
    ctx.save();ctx.translate(112, 162);ctx.filter = 'saturate(.94) brightness(.98)';
    ctx.drawImage(image, -footX, -footY, width, height);
    ctx.restore();ctx.restore();
  }
  // Sarı ve doygunluk bir kez kısılır, griye çalan koyu yeşil kalır; kare başına renk ayarı maliyeti olmaz.
  const pixels = ctx.getImageData(0, 0, atlas.width, atlas.height), rgba = pixels.data;
  for (let i = 0; i < rgba.length; i += 4) {
    if (!rgba[i + 3]) continue;
    let r = rgba[i], g = rgba[i + 1], b = rgba[i + 2];
    const yellow = Math.max(0, Math.min(1, (r / Math.max(g, 1) - .60) / .35)) * Math.max(0, Math.min(1, (g - b) / 50));
    r *= 1 - yellow * .22;g *= 1 - yellow * .06;b += yellow * 10;
    const gray = r * .2126 + g * .7152 + b * .0722;
    rgba[i] = (gray + (r - gray) * .70) * .97;
    rgba[i + 1] = (gray + (g - gray) * .70) * .97;
    rgba[i + 2] = (gray + (b - gray) * .70) * .97;
  }
  ctx.putImageData(pixels, 0, 0);
  // Hindistan cevizleri renk kısmadan sonra çizilir (yoksa grileşip kaybolur): tepede salkım, bazı türlerde dibine düşmüş birkaç tane
  BEACH_PALM_STYLES.forEach((style, variant) => {
    ctx.save();ctx.translate(variant * 224 + 112, 162);
    for (const [dx, dy, r] of [[-8, 5, 7.4], [7, 6, 7.8], [-.5, 13, 7.2]]) drawCoconut(ctx, style.crown[0] + dx, style.crown[1] + dy, r);
    if (variant % 2 === 0) for (const [dx, dy, r] of variant === 2 ? [[18, 1, 6.2]] : [[-17, 3, 6.4], [-29, -2, 5.6]]) {
      ctx.fillStyle = 'rgba(60,45,25,.3)';ctx.beginPath();ctx.ellipse(dx + 2.5, dy + r * .8, r * 1.15, r * .5, 0, 0, Math.PI * 2);ctx.fill();
      drawCoconut(ctx, dx, dy, r);
    }
    ctx.restore();
  });
  const texture = gl.createTexture();gl.activeTexture(gl.TEXTURE6);gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, atlas);gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return texture;
}

function beachPalmClear(x, y, radius) {
  return icons.every(icon => {
    const dx = Math.max(icon.x - 7 - x, 0, x - icon.x - icon.w - 7);
    const dy = Math.max(icon.y - 7 - y, 0, y - icon.y - icon.h - 7);
    return Math.hypot(dx, dy) > radius;
  });
}
function chooseMaldivesPalms() {
  const random = mulberry32((seed ^ 0x41fc72) >>> 0), chosen = [], order = BEACH_PALM_STYLES.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i--) {const j = Math.floor(random() * (i + 1));[order[i], order[j]] = [order[j], order[i]];}
  const styleRandom = mulberry32((seed ^ 0x6ac309) >>> 0);
  while (order.length < 24) order.push(Math.floor(styleRandom() * BEACH_PALM_STYLES.length));
  // Uygun kum alanının tamamından eşit olasılıkla seçilir, hep aynı kıyı uzaklığına yığılmaz; sabit tohum kareden kareye sıçramayı önler.
  // Aday seçimi konuma bağlı sabit bir puanla yapılır (eskiden aday sayısına bağlı rastgele dizi kayıyor, bir simge oynayınca palmiyelerin çoğu yer değiştiriyordu)
  const scoreAt = (x, y, k) => { let h = Math.imul(Math.round(x * 4) | 0, 374761393) ^ Math.imul(Math.round(y * 4) | 0, 668265263) ^ Math.imul((k + seed) | 0, 2246822519); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  for (let pk = 0; pk < order.length; pk++) {
    const variant = order[pk];
    const style = BEACH_PALM_STYLES[variant], spacing = 48 + random() * 48;let selected = null;
    // Yalnız normal boy denenir; kum ya da simge aralığı yetmezse ağaç atlanır, küçültülmez.
    for (const baseScale of [.62]) {
      const scale = baseScale * .80 * (style.size || 1);
      const radius = style.radius * scale, offsetX = random() * 13, offsetY = random() * 13;let best = null;
      for (let y = 100 * scale + offsetY; y < H - TASKBAR - 55 * scale; y += 13) for (let x = radius + 5 + offsetX; x < W - radius - 5; x += 13) {
        const shore = sampleArr(FB.s, x, y);
        const band = typeof PALM_SHORE !== 'undefined' ? PALM_SHORE : [-130, -24];   // tema kendi aralığını verebilir (Miami: kuru kum)
        if (shore > band[1] || shore < band[0]) continue;
        if (chosen.some(q => Math.hypot(q.x - x, q.y - y) < spacing)) continue;
        // Eğik gövdeli tür kökünden aynalanır, eğim kıyı çizgisine uyup suya bakar; ağacın dikey bakışı döndürülmez.
        const seaX = style.faceSea ? sampleArr(FB.s, x + 8, y) - sampleArr(FB.s, x - 8, y) : 0;
        const mirror = style.faceSea && seaX * style.crown[0] < 0 ? -1 : 1;
        const crown = {x: x + style.crown[0] * scale * mirror, y: y + style.crown[1] * scale};
        if (crown.x < radius + 3 || crown.x > W - radius - 3) continue;
        if (crown.y < radius + 3 || !beachPalmClear(x, y - 16 * scale, 10 * scale) || !beachPalmClear(crown.x, crown.y, radius)) continue;
        const sc = scoreAt(x, y, pk);
        if (!best || sc > best.sc) best = {x, y, scale, variant, mirror, opacity: 0, retiring: false, sc};
      }
      if (best) {selected = best;break;}
    }
    if (selected) chosen.push(selected);
  }
  return chosen;
}

function drawMaldivesPalms(now, pass, configurePass, context) {
  if (!FB || !beachPalmImages.every(image => image.complete && image.naturalWidth)) return;
  if (!beachPalmsScene) beachPalmsScene = {atlas: makeMaldivesPalmAtlas(), palms: [], previous: now};
  const scene = beachPalmsScene, dt = Math.max(0, Math.min(.1, (now - scene.previous) / 1000));scene.previous = now;
  const count = Math.max(0, Math.min(24, Math.round(P.palms)));
  const layoutChanged = scene.field !== FB || scene.seed !== seed || scene.width !== W || scene.height !== H;
  if (layoutChanged || scene.count !== count) {
    if (layoutChanged || !scene.placements) scene.placements = count ? chooseMaldivesPalms() : null;
    if (count && !scene.placements) scene.placements = chooseMaldivesPalms();
    const next = (scene.placements || []).slice(0, count);
    for (const old of scene.palms) old.retiring = true;
    for (const p of next) {
      const old = scene.palms.find(q => Math.hypot(q.x - p.x, q.y - p.y) < 26 && Math.abs(q.scale - p.scale) < .02);
      if (old && old.mirror === p.mirror) {old.retiring = false;old.variant = p.variant;} else scene.palms.push({...p, opacity: 0, retiring: false});
    }
    scene.field = FB;scene.seed = seed;scene.width = W;scene.height = H;
    scene.count = count;
  }
  configurePass(now, pass, context);
  gl.activeTexture(gl.TEXTURE6);gl.bindTexture(gl.TEXTURE_2D, scene.atlas);gl.uniform1i(pass.U.uPalmAtlas, 6);
  gl.enable(gl.BLEND);gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  for (const palm of scene.palms) {
    const onSand = Math.max(0, Math.min(1, -curS(palm.x, palm.y) / 4));
    const target = palm.retiring ? 0 : onSand;
    palm.opacity += (target - palm.opacity) * (1 - Math.exp(-dt * 4));
    if (palm.opacity < .003) continue;
    gl.uniform4f(pass.U.uPalm, palm.x, palm.y, palm.scale, palm.variant);gl.uniform1f(pass.U.uPalmOpacity, palm.opacity);
    gl.uniform1f(pass.U.uPalmMirror, palm.mirror);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  scene.palms = scene.palms.filter(p => !p.retiring || p.opacity > .003);
  gl.disable(gl.BLEND);
}
