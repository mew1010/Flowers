/* Tema sesleri: internet yok; sahil, Maldivler ve İzlanda kıyısının dalgası sounds/sea.mp3, akvaryum fokurtusu sounds/aquarium.mp3, piksel temaların ateşi, yağmuru, ray sesi ve fırtınası sounds/*.ogg kaydıdır, diğer sesler (viyadükteki egzoz ve düdük de) WebAudio ile üretilir. Yalnız duvar kâğıdı sayfası çalar (önizleme susar).
   Ana programın ayar iletisindeki vol (0-100; ses kapalıyken ya da başka ses çalarken 0) sesi belirler. Duraklatma ve gizlenme sesi kesmez. */
(() => {
  const PAGE = location.pathname.split('/').pop().replace('.html', '');
  const THEME = { flat: 'sea', maldives: 'sea', meadow: 'meadow', forest: 'forest', city: 'town', space: 'space', koi: 'aquarium', iceland: 'polar', volcano: 'volcano', ants: 'ants', liquidglass: 'glass', pixelfire: 'fire', pixelrain: 'rain', pixeltrain: 'train', pixellight: 'storm', pixelbridge: 'bridge', pixelviaduct: 'steam', pixelgate: 'castle', pixelrace: 'race', pixelroad: 'road', pixelramen: 'ramen', pixelcove: 'cove', pixelmine: 'mine', pixelgreenhouse: 'greenhouse', pixelroundabout: 'roundabout' }[PAGE];
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = list => list[Math.floor(Math.random() * list.length)];

  // Verilen ses bağlamında temanın seslerini kurar; tick(until, night) o ana kadarki olayları planlar
  function engine(ac, theme) {
    const master = ac.createGain(), trim = ac.createGain();
    trim.gain.value = { sea: 1, meadow: 1.8, forest: 1.8, town: 1, space: 1, aquarium: 1, polar: 1, volcano: 1.5, ants: 0.8, glass: 1, fire: 1.7, rain: 0.8, train: 1, storm: 1, bridge: 1.7, steam: 1, castle: 1, race: 1.8, road: 1.3, ramen: 1, cove: 1, mine: 1, greenhouse: 1.8, roundabout: 0.8 }[theme];   // temalar aynı yükseklikte duyulsun (çevrimdışı ölçümle)
    // Alçak uğultu kesilir: boğuk, baş ağrıtan gürültü kalmaz; tüm sesler 180 Hz üstünde, açık ve havadar duyulur
    const hp = ac.createBiquadFilter();
    hp.type = 'highpass'; hp.frequency.value = ['volcano', 'fire', 'train', 'rain', 'storm', 'bridge', 'steam', 'race', 'road', 'cove', 'mine'].includes(theme) ? 45 : theme === 'roundabout' ? 78 : 180; hp.Q.value = 0.6;   // volkanın, trenin ve gök gürültüsünün gümbürtüsü alçak kalır
    master.connect(hp).connect(trim).connect(ac.destination);

    // 5 sn'lik döngülü gürültü; sonu başına karıştırılır, döngü yerinde tık duyulmaz
    function noiseBuffer() {
      const n = ac.sampleRate * 5, fade = ac.sampleRate >> 2, raw = new Float32Array(n + fade);
      for (let i = 0; i < raw.length; i++) raw[i] = Math.random() * 2 - 1;
      const b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0);
      d.set(raw.subarray(0, n));
      for (let i = 0; i < fade; i++) d[i] = raw[i] * (i / fade) + raw[n + i] * (1 - i / fade);
      return b;
    }
    const white = noiseBuffer();

    function panned(dest, pan) {
      const p = ac.createStereoPanner();
      p.pan.value = pan; p.connect(dest);
      return p;
    }
    // Tek ses: frekans noktaları süreye eşit yayılır
    function tone(t, dur, freqs, level, dest, type = 'sine', attack = 0.015) {
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = type;
      o.frequency.setValueAtTime(freqs[0], t);
      for (let i = 1; i < freqs.length; i++) o.frequency.linearRampToValueAtTime(freqs[i], t + dur * i / (freqs.length - 1));
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(level, t + Math.min(attack, dur / 2));
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(dest);
      o.start(t); o.stop(t + dur + 0.05);
    }
    // Kısa gürültü vuruşu (su şıpırtısı, ağaçkakan)
    function hit(t, dur, freq, q, level, dest) {
      const src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
      src.buffer = white; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(level, t + dur * 0.15);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      src.connect(f).connect(g).connect(dest);
      src.start(t, rand(0, 4)); src.stop(t + dur + 0.05);
    }

    const beds = [], events = [];
    // when: 'day' / 'night' / 'any'; ilk olay [0, first] sn sonra, sonrakiler every aralığıyla
    const every = (min, max, when, play, first = max) => events.push({ min, max, when, play, next: ac.currentTime + rand(0.2, first) });

    // Gerçek kayıt döngüsü: son 3 sn başa eşit güçte karıştırılır, döngü yeri duyulmaz. seamless: kayıt zaten dikişsiz döngü (rayların ritmi bozulmasın)
    async function recording(url, level, night, seamless, dest = master) {
      const g = ac.createGain(), mix = ac.createGain();
      g.gain.value = 0; g.connect(mix).connect(dest);
      beds.push({ mix, night });
      const buf = await ac.decodeAudioData(await (await fetch(url)).arrayBuffer());
      const sr = buf.sampleRate, s = seamless ? 0 : Math.round(sr * 0.2), e = buf.length - s, F = seamless ? 0 : sr * 3;   // 0,2 sn: MP3 kenar boşluğu atlanır
      for (let c = 0; c < buf.numberOfChannels; c++) {
        const d = buf.getChannelData(c);
        for (let i = 0; i < F; i++) { const a = i / F * Math.PI / 2; d[s + i] = d[s + i] * Math.sin(a) + d[e - F + i] * Math.cos(a); }
      }
      const src = ac.createBufferSource();
      src.buffer = buf; src.loop = true; src.loopStart = s / sr; src.loopEnd = (e - F) / sr;
      src.connect(g);
      src.start(0, rand(src.loopStart, src.loopEnd));
      g.gain.setTargetAtTime(level, ac.currentTime, 0.5);
      return g;
    }
    // Gerçek kayıtlardan ayıklanmış tek vuruşlar (çıtırtı, damla): kayıtta 0,8 sn'lik gözlerde durur, son çalınanlar yinelenmez
    function grains(url) {
      let clip; const recent = [], loaded = fetch(url).then(r => r.arrayBuffer()).then(b => ac.decodeAudioData(b)).then(b => { clip = b; });
      function play(t, level, bright, pan) {
        if (!clip) return;
        const n = Math.floor(clip.duration / 0.8 + 0.01); let i; do i = Math.floor(Math.random() * n); while (recent.includes(i));
        recent.push(i); if (recent.length > n / 3) recent.shift();
        const src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
        src.buffer = clip; src.playbackRate.value = rand(0.8, 1.08); f.type = 'lowpass'; f.frequency.value = bright; g.gain.value = level;
        src.connect(f).connect(g).connect(panned(master, pan)); src.start(t, i * 0.8, 0.79);
      }
      return { play, loaded };
    }
    // Sayfa şimşek çakınca çağırır: ses ışıktan 1-4 sn sonra gelir; uzaktaysa daha kısık ve boğuk
    function thunder(level) {
      let clip;
      fetch('sounds/thunder.ogg').then(r => r.arrayBuffer()).then(b => ac.decodeAudioData(b)).then(b => { clip = b; }).catch(err => console.warn('Gök gürültüsü kaydı yüklenemedi', err));
      window.flowersThunder = k => {
        if (!clip || ac.state !== 'running') return;              // ses kapalıyken birikip sonra çalmasın
        const far = rand(1, 4), t = ac.currentTime + far, src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
        src.buffer = clip; src.playbackRate.value = rand(0.7, 1); f.type = 'lowpass'; f.frequency.value = 4200 / far; g.gain.value = level * k / Math.sqrt(far);
        src.connect(f).connect(g).connect(panned(master, rand(-0.6, 0.6))); src.start(t);
      };
    }

    /* Müzik kutusu: telifi dolmuş üç Noel ezgisi, kısık ve arada uzun sessizliklerle. Çelik dişin tek vuruşu bir kez hesaplanır, her nota onun hızlandırılmışıdır.
       Ezgi: nota ve vuruş sayısı ("G" sol, "C'" bir oktav ince do); bas: her ölçünün akoru (A la minör) */
    const CAROLS = [
      { beat: 0.62, bar: 3, tune: 'G1.5 A.5 G1 E3 G1.5 A.5 G1 E3 D\'2 D\'1 B3 C\'2 C\'1 G3 A2 A1 C\'1.5 B.5 A1 G1.5 A.5 G1 E3 A2 A1 C\'1.5 B.5 A1 G1.5 A.5 G1 E3 D\'2 D\'1 F\'1.5 D\'.5 B1 C\'3 E\'3 C\'1.5 G.5 E1 G1.5 F.5 D1 C3',   // Silent Night, F. X. Gruber, 1818
        bass: 'C C C C G G C C F F C C F F C C G G C C C G C' },
      { beat: 0.36, bar: 4, tune: 'E1 E1 E2 E1 E1 E2 E1 G1 C1.5 D.5 E4 F1 F1 F1.5 F.5 F1 E1 E1 E.5 E.5 E1 D1 D1 E1 D2 G2 E1 E1 E2 E1 E1 E2 E1 G1 C1.5 D.5 E4 F1 F1 F1.5 F.5 F1 E1 E1 E.5 E.5 G1 G1 F1 D1 C4',   // Jingle Bells, J. Pierpont, 1857
        bass: 'C C C C F C G G C C C C F C G C' },
      { beat: 0.42, bar: 3, pickup: 1, tune: 'G1 C\'1 C\'.5 D\'.5 C\'.5 B.5 A1 A1 A1 D\'1 D\'.5 E\'.5 D\'.5 C\'.5 B1 G1 G1 E\'1 E\'.5 F\'.5 E\'.5 D\'.5 C\'1 A1 G.5 G.5 A1 D\'1 B1 C\'2 G1 C\'1 C\'1 C\'1 B2 B1 C\'1 B1 A1 G2 D\'1 E\'1 D\'1 C\'1 G\'1 G1 G.5 G.5 A1 D\'1 B1 C\'3',   // We Wish You a Merry Christmas, geleneksel
        bass: 'C F D G A F G C C G D G C G G C' }
    ];
    function musicBox(level) {
      const sr = ac.sampleRate, pin = ac.createBuffer(1, sr * 3, sr), d = pin.getChannelData(0), base = 1046.5;   // C6
      for (let i = 0; i < d.length; i++) { const t = i / sr, w = 2 * Math.PI * base * t; d[i] = Math.min(1, t * 700) * (Math.sin(w) * Math.exp(-t * 2.6) + 0.22 * Math.sin(2.003 * w) * Math.exp(-t * 5) + 0.1 * Math.sin(6.27 * w) * Math.exp(-t * 22)) * Math.min(1, (3 - t) * 8); }
      const out = ac.createGain(), echo = ac.createDelay(1), back = ac.createGain(), dull = ac.createBiquadFilter(), wet = ac.createGain();   // odanın hafif yankısı
      out.gain.value = level; echo.delayTime.value = 0.083; back.gain.value = 0.45; dull.type = 'lowpass'; dull.frequency.value = 2600; wet.gain.value = 0.3;
      out.connect(master); out.connect(echo).connect(dull).connect(back).connect(echo); dull.connect(wet).connect(master);
      const STEP = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }, CHORD = { C: [0, 7, 12], D: [2, 9, 14], A: [-3, 4, 9], F: [-7, 0, 5], G: [-5, 2, 7] };
      const pluck = (t, semi, k) => { const src = ac.createBufferSource(), g = ac.createGain(); src.buffer = pin; src.playbackRate.value = 2 ** (semi / 12); g.gain.value = k * rand(0.85, 1); src.connect(g).connect(out); src.start(t + rand(0, 0.012)); };
      let last = -1;
      return t => {
        let n; do n = Math.floor(Math.random() * CAROLS.length); while (n === last); last = n;
        const c = CAROLS[n], notes = c.tune.split(' ').map(x => /^([A-G])('?)(.+)$/.exec(x)), total = notes.reduce((s, m) => s + +m[3], 0);
        const at = b => t + c.beat * (b + 0.9 * Math.max(0, b - total + 6) ** 2 / 36);   // zembereği boşalır gibi sonda ağırlaşır
        let b = 0; for (const m of notes) { pluck(at(b), STEP[m[1]] + (m[2] ? 12 : 0) - 5, 1); b += +m[3]; }
        c.bass.split(' ').forEach((k, i) => CHORD[k].forEach((s, j) => pluck(at((c.pickup || 0) + i * c.bar + j * (c.bar === 3 ? 1 : j < 2 ? j + 1 : 1.5)), s - 17, j ? 0.3 : 0.45)));
      };
    }

    // ---- Sesler ----
    function gull(t, k = 1) {                                     // martı: burunsu, inip çıkan 2-5 çığlık
      const f = ac.createBiquadFilter();
      f.type = 'bandpass'; f.frequency.value = 1900; f.Q.value = 2.2;
      f.connect(panned(master, rand(-0.8, 0.8)));
      const base = rand(850, 1150), level = rand(0.05, 0.12) * k;
      for (let i = 0, n = 2 + Math.floor(Math.random() * 4); i < n; i++) {
        const d = i ? rand(0.18, 0.28) : rand(0.4, 0.55);
        tone(t, d, [base, base * 1.55, base * 1.45, base * 1.05], level * (1 - i * 0.13), f, 'sawtooth', 0.05);
        t += d + rand(0.05, 0.12);
      }
    }
    function songbird(t, dest) {                                  // ötücü kuş: cıvıltı, tril ya da iki notalı çağrı
      const out = panned(dest, rand(-0.9, 0.9)), base = rand(2400, 4200), level = rand(0.02, 0.055), kind = pick([0, 0, 1, 2]);
      if (kind === 0) for (let i = 0, n = 2 + Math.floor(Math.random() * 5); i < n; i++) {
        const d = rand(0.05, 0.14);
        tone(t, d, [base * rand(0.85, 1.1), base * rand(1.1, 1.5), base * rand(0.9, 1.2)], level, out);
        t += d + rand(0.03, 0.1);
      }
      else if (kind === 1) for (let i = 0, n = 8 + Math.floor(Math.random() * 10); i < n; i++, t += 0.055) tone(t, 0.045, [base * 1.15, base * 0.9], level * 0.8, out);
      else { tone(t, 0.22, [base * 0.9, base * 0.92], level, out); tone(t + 0.3, 0.3, [base * 0.72, base * 0.7], level, out); }
    }
    function cricket(freq, pan) {                                 // cırcır böceği: art arda 3 kısa darbe
      const out = panned(master, pan);
      return t => { for (let i = 0; i < 3; i++) tone(t + i * 0.045, 0.032, [freq, freq], 0.018, out, 'sine', 0.006); };
    }
    function crickets() { every(0.65, 0.8, 'night', cricket(4300, -0.5), 1); every(0.9, 1.2, 'night', cricket(4850, 0.6), 2); }
    // Piksel Lanetli Köprü: vadinin rüzgârı ve ateş hep duyulur; adım, kılıç, uluma, fısıltı ve çığlık sayfadaki olaylarla (window.flowersBridge) çalar
    function bridge() {
      const live = () => ac.state === 'running' || ac.state === undefined || ac instanceof OfflineAudioContext, now = () => ac.currentTime + 0.02;
      const echo = ac.createDelay(1), back = ac.createGain(), dull = ac.createBiquadFilter(), wet = ac.createGain();   // karşı yamaçtan dönen yankı
      echo.delayTime.value = 0.41; back.gain.value = 0.42; dull.type = 'lowpass'; dull.frequency.value = 1500; wet.gain.value = 0.5; echo.connect(dull).connect(back).connect(echo); dull.connect(wet).connect(master);
      const out = (x, send = 0) => { const p = panned(master, clamp1(x)); if (send) { const g = ac.createGain(); g.gain.value = send; p.connect(g).connect(echo); } return p; }, clamp1 = v => Math.max(-0.8, Math.min(0.8, v));
      const wind = (freq, q, level, wave, pan) => {               // esen rüzgâr: süzgeç ve ses yavaşça dalgalanır
        const src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
        src.buffer = white; src.loop = true; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q; g.gain.value = level;
        for (const [par, amt, hz] of [[f.frequency, freq * 0.3, wave], [g.gain, level * 0.6, wave * 1.7]]) { const o = ac.createOscillator(), a = ac.createGain(); o.frequency.value = hz; a.gain.value = amt; o.connect(a).connect(par); o.start(); }
        src.connect(f).connect(g).connect(panned(master, pan)); src.start(0, rand(0, 4));
      };
      wind(260, 0.7, 0.05, 0.05, 0); wind(620, 7, 0.035, 0.083, -0.5); wind(910, 11, 0.016, 0.061, 0.5);
      for (const p of [-0.6, 0.6]) every(0.12, 0.7, 'any', t => hit(t, rand(0.015, 0.05), rand(900, 3200), 1.5, rand(0.004, 0.018), panned(master, p)), 1);   // ateşin çıtırtısı
      every(9, 26, 'any', t => { const f = rand(190, 260); tone(t, rand(2, 3.4), [f, f * 1.06, f * 0.9], 0.006, out(rand(-0.7, 0.7), 1), 'triangle', 0.9); }, 8);   // boşluğun inlemesi
      // Gırtlaktan gelen ses: testere dalgası iki ağız boşluğundan geçer
      const voice = (t, dur, f, mouth, level, to, attack = 0.05) => { for (const [i, m] of mouth.entries()) { const b = ac.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = m; b.Q.value = 4; b.connect(to); tone(t, dur, f, level / (i + 1), b, 'sawtooth', attack); } };
      const caw = (t, to, k = 1) => { const f = rand(420, 520); for (let i = 0, n = 2 + Math.floor(rand(0, 2)); i < n; i++) voice(t + i * 0.34, 0.24, [f, f * 1.08, f * 0.8], [1250, 2300], 0.1 * k, to, 0.02); };
      every(14, 40, 'any', t => caw(t, out(rand(-0.8, 0.8), 0.7), 0.5), 12);
      const metal = (t, x, k) => { const to = out(x, 0.5); for (const f of [1870, 2790, 4130, 5480]) tone(t, rand(0.25, 0.7), [f * rand(0.97, 1.03), f * 0.995], 0.03 * k, to, 'triangle', 0.002); hit(t, 0.05, 3600, 1, 0.1 * k, to); };
      const H = {
        step(t, x, k) { hit(t, 0.07, rand(300, 460), 1, 0.032, out(x)); if (k > 0.8) for (let i = 0; i < 2; i++) hit(t + rand(0, 0.05), 0.04, rand(3800, 6200), 6, 0.012, out(x)); },   // zırhlıysa şıngırdar
        stomp(t, x) { tone(t, 0.45, [72, 40], 0.1, out(x, 0.3), 'sine', 0.01); hit(t, 0.2, 180, 0.8, 0.1, out(x)); },
        swing(t, x, k) { hit(t, 0.16, 900 / k, 1.6, 0.09, out(x)); }, clang(t, x, k) { metal(t, x, k); },
        hit(t, x) { hit(t, 0.12, 240, 0.9, 0.14, out(x)); hit(t, 0.05, 2300, 2, 0.03, out(x)); }, thud(t, x, k) { tone(t, 0.25, [95, 50], 0.08 * k, out(x)); hit(t, 0.18, 260, 0.8, 0.08, out(x)); },
        scream(t, x, k) { const f = rand(330, 460); voice(t, 1.5, [f * 1.1, f * 1.25, f, f * 0.72, f * 0.55], [900, 1500], 0.14 * k, out(x, 1), 0.06); },   // düşerken uzaklaşan çığlık
        splash(t, x) { hit(t + 0.7, 0.6, 420, 0.7, 0.03, out(x, 0.8)); }, gasp(t, x, k) { hit(t, 0.3, 1500, 2, 0.03 * k, out(x)); voice(t + 0.05, 0.3, [230, 290, 210], [700, 1300], 0.07 * k, out(x)); },
        growl(t, x, k) { voice(t, 0.7 * k, [95 / k, 78 / k, 110 / k, 66 / k], [330, 760], 0.2, out(x, 0.6), 0.08); hit(t, 0.6 * k, 420, 1.4, 0.05, out(x)); },
        cheer(t, x, k) { for (let i = 0; i < 2; i++) voice(t + i * 0.09, 0.8, [170 + i * 45, 215 + i * 50, 180 + i * 40], [620, 1050], 0.08 * k, out(x + i * 0.1, 0.8), 0.08); },
        horn(t, x) { for (const [d, f] of [[0, 196], [0.55, 294]]) { tone(t + d, d ? 1.7 : 0.6, [f, f, f * 0.99], 0.05, out(x, 1), 'sawtooth', 0.09); tone(t + d, d ? 1.7 : 0.6, [f * 2, f * 2], 0.02, out(x, 1), 'triangle', 0.12); } },
        howl(t, x, k) { for (let i = 0; i < 3; i++) { const f = rand(330, 420), s = t + i * rand(0.7, 1.1), to = out(x + rand(-0.3, 0.3), 1); tone(s, 2.3, [f * 0.7, f, f * 1.04, f, f * 0.72], 0.045 * k / (1 + i * 0.4), to, 'triangle', 0.35); tone(s, 2.3, [f * 1.4, f * 2, f * 2.08, f * 2, f * 1.44], 0.012 * k, to, 'sine', 0.4); } },
        pack(t, x, n) { for (let i = 0; i < n * 16; i++) { const d = rand(0.6, 5.6), p = x * (1 - (d - 0.6) / 2.5); hit(t + d, 0.05, rand(260, 520), 1, 0.09 * (1 - Math.abs(p) * 0.4), out(p)); if (i % 9 === 0) voice(t + d, 0.3, [120, 90], [420, 900], 0.05, out(p)); } },
        gallop(t, x) { for (let i = 0; i < 22; i++) for (const o of [0, 0.09, 0.19]) { const d = 1.8 + i * 0.36 + o, p = x * (1 - i / 11); hit(t + d, 0.06, rand(420, 640), 1.2, 0.13 * (1 - Math.abs(p) * 0.5), out(p, 0.3)); } },
        whisper(t, x, k) { for (let i = 0; i < 9; i++) hit(t + i * 0.24 + rand(0, 0.1), rand(0.14, 0.3), rand(1700, 3900), 7, 0.09 * k, out(x + rand(-0.4, 0.4), 1)); tone(t, 3, [233, 247, 220], 0.012 * k, out(x, 1), 'sine', 1); },
        shriek(t, x) { for (const f of [780, 1175]) tone(t, 1.7, [f, f * 1.5, f * 1.3, f * 0.6], 0.02, out(x, 1), 'triangle', 0.1); hit(t, 1.2, 2600, 5, 0.04, out(x, 1)); }, wisp(t, x) { for (let i = 0; i < 7; i++) tone(t + 2 + i * 0.28, 0.9, [rand(880, 1900), rand(900, 2100)], 0.007, out(x + rand(-0.2, 0.2), 1), 'sine', 0.2); },
        chant(t, x, k) { for (let i = 0; i < 6; i++) { const f = [98, 98, 110, 98, 87, 98][i]; for (const h of [1, 1.5]) voice(t + i * 1.5, 1.6, [f * h, f * h * 1.01], [390, 720], 0.055 * k, out(x * 0.4, 0.9), 0.35); } },
        drums(t, x) { for (let i = 0; i < 12; i++) { tone(t + i * 0.55 + (i % 3 === 2 ? -0.18 : 0), 0.4, [105, 58], 0.065, out(x * 0.7, 0.7), 'sine', 0.006); } },
        bones(t, x) { for (let i = 0; i < 11; i++) hit(t + rand(0, 0.7), 0.04, rand(1300, 2900), 9, 0.09, out(x + rand(-0.1, 0.1), 0.3)); }, stones(t, x) { for (let i = 0; i < 9; i++) hit(t + rand(0, 0.9), 0.07, rand(380, 1100), 2, 0.07, out(x, 0.6)); },
        grab(t, x) { hit(t, 0.25, 700, 1, 0.05, out(x)); }, bow(t, x) { tone(t, 0.16, [210, 120], 0.05, out(x), 'triangle', 0.003); hit(t + 0.02, 0.3, 2600, 2, 0.02, out(x)); },
        charge(t, x) { for (const f of [294, 440, 587]) tone(t, 1.15, [f, f * 1.5], 0.016, out(x, 0.8), 'sine', 0.8); }, blast(t, x) { hit(t, 0.7, 600, 0.6, 0.09, out(x, 1)); tone(t, 0.8, [880, 220], 0.05, out(x, 1), 'triangle', 0.005); }, holy(t, x) { for (const f of [392, 494, 587, 784]) tone(t, 2.4, [f, f], 0.018, out(x, 1), 'sine', 0.3); },
        caw(t, x) { caw(t, out(x, 0.6)); }, roar(t, x) { for (const d of [0.6, 3.4]) { voice(t + d, 2, [88, 120, 96, 58], [300, 640], 0.09, out(x * 0.5, 1), 0.3); hit(t + d, 2, 340, 0.8, 0.06, out(x * 0.5, 1)); } },
        thunder(t, x, k) { for (let i = 0; i < 6; i++) hit(t + i * rand(0.15, 0.5), rand(0.8, 2), rand(75, 170), 0.6, 0.26 * k / (1 + i * 0.4), out(x + rand(-0.3, 0.3))); }
      };
      window.flowersBridge = Object.fromEntries(Object.entries(H).map(([n, f]) => [n, (x = 0, k = 1) => { if (live()) f(now(), x, k); }]));   // ses kapalıyken birikip sonra çalmasın
    }
    // Piksel Kale Kapısı: sayfa her nal, teker ve boru için çağırır; meydanın uğultusu ve gıcırtı hep üretilir, kayıt gerekmez
    function castle() {
      const loop = (freq, q, type) => {
        const src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
        src.buffer = white; src.loop = true; f.type = type; f.frequency.value = freq; f.Q.value = q; g.gain.value = 0;
        src.connect(f).connect(g).connect(master); src.start(0, rand(0, 4));
        return g.gain;
      };
      const crowd = [[420, 1.1], [900, 1.4], [1700, 1.6]].map(([f, q]) => loop(f, q, 'bandpass')), wheels = loop(330, 0.8, 'bandpass'), stones = loop(1300, 1.2, 'bandpass');
      let people = 0.6, creakT = 0;
      const murmur = t => {                                       // uzaktan seçilmeyen konuşma: ünlü biçimli kısa heceler
        const out = ac.createBiquadFilter(), base = pick([rand(105, 150), rand(180, 250)]), level = rand(0.012, 0.03) * people;
        out.type = 'bandpass'; out.frequency.value = rand(450, 1000); out.Q.value = 1.6; out.connect(panned(master, rand(-0.7, 0.7)));
        for (let i = 0, n = 2 + Math.floor(rand(0, 5)); i < n; i++) { const d = rand(0.09, 0.2), f = base * rand(0.9, 1.2); tone(t, d, [f, f * rand(0.9, 1.12), f * 0.94], level, out, 'sawtooth', 0.03); t += d + rand(0.02, 0.07); }
      };
      every(0.35, 1.3, 'day', murmur, 1); every(3, 9, 'night', murmur, 3);
      every(5, 16, 'day', t => songbird(t, master), 4); every(25, 60, 'day', t => { for (let i = 0, p = panned(master, 0.75); i < 7; i++) tone(t + i * 0.42 + rand(0, 0.03), 0.5, [1180, 1175], 0.02, p, 'triangle', 0.003); }, 20);   // demirci örsü
      crickets();
      const live = () => ac.state === 'running' || ac.state === undefined || ac instanceof OfflineAudioContext;
      window.flowersGate = {
        crowd: k => { people = k; crowd.forEach((g, i) => g.setTargetAtTime([0.03, 0.02, 0.008][i] * k * rand(0.7, 1.3), ac.currentTime, 0.6)); },
        // Sayfa saniyede dört kez çağırır; duvar kâğıdı duraklatılıp çağrı kesilince teker sesi kendiliğinden söner
        wheels: k => { const t = ac.currentTime; for (const [g, v, s] of [[wheels, 0.05 * k * rand(0.7, 1.2), 0.15], [stones, 0.016 * k * rand(0.4, 1.4), 0.1]]) { g.cancelScheduledValues(t); g.setTargetAtTime(v, t, s); g.setTargetAtTime(0, t + 1.5, 0.8); } },
        hoof(k, pan, speed) {                                     // çeyrek saniyede bir çağrılır: taşta nal
          if (!live()) return;
          const out = panned(master, pan), t = ac.currentTime + rand(0, 0.06);
          for (let i = 0; i < (speed > 2 ? 2 : 1); i++) { const s = t + i * 0.12; hit(s, 0.05, rand(1100, 1500), 5, 0.22 * k, out); tone(s, 0.045, [rand(620, 760), 420], 0.035 * k, out, 'triangle', 0.002); }
        },
        creak(k, pan) {                                           // kağnının tahta dingili
          if (!live() || ac.currentTime < creakT) return;
          creakT = ac.currentTime + rand(1.1, 2.4);
          const f = ac.createBiquadFilter(), b = rand(330, 460), d = rand(0.5, 0.9); f.type = 'bandpass'; f.frequency.value = 1200; f.Q.value = 2.5; f.connect(panned(master, pan));
          tone(ac.currentTime + 0.02, d, [b, b * 1.25, b * 1.1, b * 1.35], 0.03 * k, f, 'sawtooth', 0.12);
        },
        wings(k, pan) { if (live()) for (let i = 0, out = panned(master, pan); i < 14; i++) hit(ac.currentTime + i * 0.07 + rand(0, 0.03), 0.05, rand(700, 1300), 1.5, 0.12 * k * (1 - i / 16), out); },
        horn(k, pan) {                                            // kralın geldiğini duyuran iki boru
          if (!live()) return;
          const f = ac.createBiquadFilter(), out = panned(master, pan); f.type = 'lowpass'; f.frequency.value = 700 + 1500 * k; f.connect(out);
          [[0, 0.28, 262], [0.32, 0.28, 262], [0.64, 0.7, 392], [1.42, 0.28, 330], [1.74, 1.5, 392]].forEach(([s, d, n]) => { for (const [m, l] of [[1, 0.075], [1.003, 0.05], [0.75, 0.03]]) tone(ac.currentTime + 0.03 + s, d, [n * m * 0.985, n * m, n * m, n * m * 0.995], l * k, f, 'sawtooth', 0.05); });
        }
      };
    }
    // Piksel Orman Yolu: araçların yeri ve hızı ile yağmur sayfadan gelir (window.flowersRoad); kuşlar ve damlalar gerçek kayıttır
    function road() {                                           // ağaçlarda esinti, uzakta seyrek kuşlar, arkada yumuşak bir uğultuyla geçen arabalar.
      const loop = (f, to) => { const src = ac.createBufferSource(), b = ac.createBiquadFilter(), c = ac.createBiquadFilter(), g = ac.createGain(); src.buffer = white; src.loop = true; b.type = c.type = 'lowpass'; b.frequency.value = c.frequency.value = f; b.Q.value = c.Q.value = 0.5; g.gain.value = 0; src.connect(b).connect(c).connect(g).connect(to); src.start(0, rand(0, 4)); return { f: b.frequency, f2: c.frequency, g: g.gain }; };
      // En yakın altı araç duyulur: gövdenin tok uğultusu ve kısık motor
      const voices = Array.from({ length: 6 }, () => {
        const p = panned(master, 0), low = loop(170, p), o = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain();
        o.type = 'triangle'; o.frequency.value = 60; f.type = 'lowpass'; f.frequency.value = 220; g.gain.value = 0; o.connect(f).connect(g).connect(p); o.start(); return { id: 0, p: p.pan, low, o: o.frequency, g: g.gain };
      });
      const TYPE = { car: [0.14, 0.004, 34, 4], truck: [0.19, 0.01, 24, 2.5], tractor: [0.12, 0.016, 21, 2.5], moto: [0.08, 0.011, 55, 8] };   // uğultu, motor, boştaki devir, hızla artışı
      let wash = null, choir = null, leaves = null, calm = 0.6, gust = 0.5;   // calm: kuşların o anki canlılığı, gust: esintinin kabarması; ikisi de ara ara neredeyse susar
      every(8, 18, 'any', () => { gust = rand(0.1, 1); }, 6);
      every(9, 24, 'any', () => { calm = Math.max(0.05, rand(-0.6, 1)); }, 9);
      recording('sounds/breeze.ogg', 0.045, 1).then(g => { leaves = g.gain; }).catch(err => console.warn('Esinti kaydı yüklenemedi', err));
      { const mild = ac.createBiquadFilter(); mild.type = 'lowpass'; mild.frequency.value = 2300; mild.Q.value = 0.4; mild.connect(master); recording('sounds/birds.ogg', 0.05, 1, false, mild).then(g => { choir = g.gain; }).catch(err => console.warn('Kuş kaydı yüklenemedi', err)); }
      { const soft = ac.createBiquadFilter(); soft.type = 'lowpass'; soft.frequency.value = 1800; soft.connect(master); recording('sounds/rain.ogg', 0, 1, false, soft).then(g => { wash = g.gain; }).catch(err => console.warn('Yağmur kaydı yüklenemedi', err));   // yağmurun zemini yumuşaktır (tizi yol hışırtısı gibi duyulur), üstüne yaprağa düşen seyrek damlalar gelir
        const drop = grains('sounds/drops.ogg'); drop.loaded.catch(err => console.warn('Damla kaydı yüklenemedi', err));
        every(0.012, 0.055, 'any', t => { if (Math.random() < shower) { const k = Math.random() ** 2; drop.play(t, 0.004 + 0.012 * k, 900 + 1800 * k, rand(-0.85, 0.85)); } }, 0.2);
      }
      const to = (a, v, tc = 0.35) => { const t = ac.currentTime; a.cancelScheduledValues(t); a.setTargetAtTime(v, t, tc); }, fade = (a, v) => { to(a, v); a.setTargetAtTime(0, ac.currentTime + 1.5, 0.8); };   // duvar kâğıdı durunca araç sesi kendiliğinden söner
      let shower = 0;
      window.flowersRoad = (cars, rain) => {                      // sayfa saniyede sekiz kez çağırır: x ekrandaki yer (-1..1), d göze uzaklık, v hız, kind tür
        if (ac.state !== 'running' && !(ac instanceof OfflineAudioContext)) return;
        shower = rain; const near = cars.slice().sort((a, b) => a.d - b.d).slice(0, voices.length);
        for (const c of near) if (!voices.some(v => v.id === c.id)) { const v = voices.find(v => !near.some(q => q.id === v.id)); v.id = c.id; v.p.setValueAtTime(clampPan(c.x), ac.currentTime); }
        for (const v of voices) {
          const c = near.find(q => q.id === v.id); if (!c) { v.id = 0; for (const a of [v.low.g, v.g]) to(a, 0); continue; }
          const T = TYPE[c.kind], own = (c.id * 0.618) % 1, k = 1 / (1 + (c.d / 13) ** 2), s = Math.min(1, c.v / 10), f = (150 + 170 * k) * (0.85 + 0.3 * own); to(v.p, clampPan(c.x));
          fade(v.low.g, T[0] * k * (0.3 + 0.7 * s) * (0.75 + 0.5 * own) * (1 - 0.88 * rain)); to(v.low.f, f); to(v.low.f2, f); fade(v.g, T[1] * k * (1 - 0.7 * rain)); to(v.o, (T[2] + T[3] * c.v) * (0.8 + 0.4 * own));
        }
        if (wash) to(wash, 0.06 * rain, 1.5); if (leaves) to(leaves, 0.09 * gust * (1 - 0.5 * rain), 3); if (choir) to(choir, 0.05 * calm * (1 - 0.55 * rain), 3);
      };
      // Arada öten tek kuş: gözlerdeki kayıtlardan biri, her seferinde başka uzaklık, yön ve hızda; yağmurda seyrekleşir
      let songs, last = -1; fetch('sounds/songs.ogg').then(r => r.arrayBuffer()).then(b => ac.decodeAudioData(b)).then(b => { songs = b; }).catch(err => console.warn('Kuş kaydı yüklenemedi', err));
      every(16, 45, 'any', t => {
        if (!songs || shower > 0.3 && Math.random() < 0.7) return; const n = Math.round(songs.duration / 5); let i; do i = Math.floor(Math.random() * n); while (n > 1 && i === last); last = i;
        const src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), k = rand(0.25, 0.8); src.buffer = songs; src.playbackRate.value = rand(0.88, 1.04); f.type = 'lowpass'; f.frequency.value = 1600 + 2000 * k; g.gain.value = 0.022 * k; src.connect(f).connect(g).connect(panned(master, rand(-0.8, 0.8))); src.start(t, i * 5, 4.9);
      }, 6);
    }
    // Piksel Noel Kavşağı: uzaktan akşam şehri; üstünde ekrandaki araçların kendi motoru (gerçek kayıt), ıslak yolda lastik sesi, büyüklerin hava freni. Yeri ve hızı sayfa verir, kalkışta devir yükselir
    function roundabout() {
      const out = ac.createBiquadFilter(), snow = ac.createBiquadFilter(), calm = ac.createDynamicsCompressor();   // kar tizi yumuşatır; öne fırlayan motor nazikçe bastırılır
      out.type = 'peaking'; out.frequency.value = 200; out.Q.value = 0.8; out.gain.value = -5; snow.type = 'highshelf'; snow.frequency.value = 3500; snow.gain.value = -3;
      calm.threshold.value = -20; calm.ratio.value = 2; calm.attack.value = 0.03; calm.release.value = 0.25; out.connect(snow).connect(calm).connect(master);
      const far = ac.createBiquadFilter(); far.type = 'lowpass'; far.frequency.value = 5000; far.Q.value = 0.4; far.connect(out);
      recording('sounds/town.ogg', 0.3, 1, false, far).catch(err => console.warn('Şehir kaydı yüklenemedi', err));
      let clip; fetch('sounds/motors.ogg').then(r => r.arrayBuffer()).then(b => ac.decodeAudioData(b)).then(b => { clip = b; }).catch(err => console.warn('Motor kaydı yüklenemedi', err));
      const n = ac.sampleRate, room = ac.createBuffer(2, n * 1.2, n), echo = ac.createConvolver(), wet = ac.createGain();   // karşılıklı taş evlerin kısa, boğuk yankısı
      for (let c = 0; c < 2; c++) { const d = room.getChannelData(c); let y = 0; for (let i = 0; i < d.length; i++) { y += ((Math.random() * 2 - 1) - y) * 0.2; d[i] = y * Math.exp(-i / n * 6.9); } }
      echo.buffer = room; wet.gain.value = 0.3; echo.connect(wet).connect(out);
      const filter = (type, f, q) => { const b = ac.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; };
      // kayıttaki göz, devir, motor düzeyi, en açık tizi, devrin kalkışta artışı, lastik düzeyi
      const TYPE = { car: [0, 0.9, 0.34, 1400, 0.16, 0.05], taxi: [2, 0.92, 0.3, 1250, 0.14, 0.05], truck: [3, 0.94, 0.44, 1000, 0.12, 0.065], bus: [3, 0.88, 0.42, 950, 0.12, 0.065], moto: [1, 1.35, 0.2, 1500, 0.25, 0.03] };
      const voices = Array.from({ length: 3 }, () => {
        const p = panned(out, 0), lp = filter('lowpass', 900, 0.5), g = ac.createGain(), hiss = ac.createBufferSource(), a = filter('highpass', 500, 0.5), b = filter('lowpass', 2800, 0.4), t = ac.createGain();
        p.connect(echo); g.gain.value = t.gain.value = 0; lp.connect(g).connect(p); hiss.buffer = white; hiss.loop = true; hiss.connect(a).connect(b).connect(t).connect(p); hiss.start(0, rand(0, 4));
        return { id: 0, p, lp, g: g.gain, tyre: t.gain, bright: b.frequency, src: null, v: 0, gas: 0 };
      });
      const once = (t, slot, dur, level, pan, lo, hi) => { if (!clip) return; const s = ac.createBufferSource(), g = ac.createGain(), p = panned(out, pan); s.buffer = clip; g.gain.value = level; const h = filter('highpass', lo, 0.5), l = filter('lowpass', hi, 0.5); s.connect(h).connect(l).connect(g).connect(p); g.connect(echo); s.start(t, slot * 5, dur); };
      let honk = false; every(180, 480, 'any', () => { honk = true; }, 240);                       // korna, bir sonraki yol veren araçtan gelir
      every(900, 1800, 'any', t => once(t, 5, 4.8, 0.06, 0.45, 180, 1600), 1200);                // kadrajın dışındaki kasaba saati
      const to = (a, v, tc = 0.3) => { const t = ac.currentTime; a.cancelScheduledValues(t); a.setTargetAtTime(v, t, tc); }, fade = (a, v, tc) => { to(a, v, tc); a.setTargetAtTime(0, ac.currentTime + 1.5, 0.8); };   // duvar kâğıdı durunca araçlar kendiliğinden susar
      window.flowersRoad = cars => {                              // sayfa saniyede sekiz kez çağırır: x ekrandaki yer (-1..1), d kavşağın önüne uzaklık (m), v hız, kind tür
        if (!clip || ac.state !== 'running' && !(ac instanceof OfflineAudioContext)) return;
        const near = cars.slice().sort((a, b) => a.d - b.d).slice(0, voices.length), now = ac.currentTime;
        for (const v of voices) if (v.id && !near.some(c => c.id === v.id)) { v.id = 0; to(v.g, 0, 0.25); to(v.tyre, 0, 0.25); v.src.stop(now + 0.9); v.free = now + 0.9; }
        for (const c of near) if (!voices.some(v => v.id === c.id)) {
          const v = voices.find(v => !v.id && !(v.free > now)); if (!v) continue;                   // eski araç sönmeden yenisi başlamaz
          const T = TYPE[c.kind], at = T[0] * 5 + 0.5; v.id = c.id; v.T = T; v.own = 0.86 + 0.28 * ((c.id * 0.618) % 1); v.v = c.v; v.gas = 0; v.stopped = c.v < 0.4;
          v.src = ac.createBufferSource(); v.src.buffer = clip; v.src.loop = true; v.src.loopStart = at; v.src.loopEnd = at + 3; v.src.playbackRate.value = T[1] * v.own; v.src.connect(v.lp); v.src.start(now, at + rand(0, 3)); v.p.pan.setValueAtTime(clampPan(c.x), now);
        }
        for (const v of voices) {
          const c = near.find(q => q.id === v.id); if (!c) continue;
          const T = v.T, push = Math.max(0, Math.min(1, (c.v - v.v) / 0.12 / 1.6)), s = Math.min(1, c.v / 10), k = 1 / (1 + (c.d / 11) ** 2); v.gas += (push - v.gas) * (push > v.gas ? 0.25 : 0.12); v.v = c.v;
          to(v.p.pan, clampPan(c.x)); to(v.src.playbackRate, T[1] * v.own * (0.94 + T[4] * v.gas + 0.1 * s) * rand(0.97, 1.03), 0.8); to(v.lp.frequency, T[3] * (0.5 + 0.1 * k + 0.4 * v.gas));
          fade(v.g, T[2] * k * (0.25 + 0.2 * s + 0.75 * v.gas), 0.6); fade(v.tyre, T[5] * k * s * rand(0.75, 1.25), 0.6); to(v.bright, 1000 + 1200 * k);
          const stopped = c.v < 0.4, big = c.kind === 'bus' || c.kind === 'truck';
          if (stopped && !v.stopped) { if (big && Math.random() < 0.35) hit(now + 0.3, rand(0.45, 0.8), 2600, 0.7, 0.03 * k, v.p); else if (honk && !big) { honk = false; once(now + 0.8, 4, 1.2, 0.09 * k, clampPan(c.x), 450, 2200); } }
          v.stopped = stopped;
        }
      };
    }
    const clampPan = x => Math.max(-0.8, Math.min(0.8, x));
    // Piksel Yarış Stadyumu: her arabanın motoru ve tribün uğultusu sayfadan gelen konumla sürer; havalı anahtar, korna, savrulma, anons ve havai fişek olaylarla (window.flowersRace) çalar
    function race() {
      const live = () => ac.state === 'running' || ac instanceof OfflineAudioContext, now = () => ac.currentTime + 0.02;
      const echo = ac.createDelay(1), back = ac.createGain(), dull = ac.createBiquadFilter(), wet = ac.createGain();   // karşı tribünden dönen yankı
      echo.delayTime.value = 0.36; back.gain.value = 0.34; dull.type = 'lowpass'; dull.frequency.value = 1700; wet.gain.value = 0.5; echo.connect(dull).connect(back).connect(echo); dull.connect(wet).connect(master);
      const out = (x, send = 0) => { const p = panned(master, Math.max(-0.8, Math.min(0.8, x))); if (send) { const g = ac.createGain(); g.gain.value = send; p.connect(g).connect(echo); } return p; };
      const band = (type, f, q, to) => { const b = ac.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.connect(to); return b; };
      const voice = (t, dur, f, mouth, level, to, attack = 0.05) => { for (const [i, m] of mouth.entries()) tone(t, dur, f, level / (i + 1), band('bandpass', m, 4, to), 'sawtooth', attack); };
      // Motorlar: ateşleme sesi, yarı devirdeki hırıltısıyla; uzaktakiler kısık ve boğuk
      const motors = Array.from({ length: 10 }, (_, i) => {
        const g = ac.createGain(), p = panned(master, 0), f = band('lowpass', 500, 0.8, g), a = ac.createOscillator(), b = ac.createOscillator(), h = ac.createGain();
        g.gain.value = 0; g.connect(p); a.type = 'sawtooth'; b.type = 'square'; a.detune.value = i * 7 - 30; h.gain.value = 0.35; a.connect(f); b.connect(h).connect(f); a.start(); b.start();
        return { g, p, f, a, b };
      });
      // Tribün uğultusu: iki ses bandı, coşkuyla kabarır
      const crowd = [[430, 0.8, 0.02, -0.4], [900, 1.1, 0.012, 0.4], [1900, 1.4, 0.0035, 0]].map(([f, q, level, pan]) => {
        const src = ac.createBufferSource(), g = ac.createGain(); src.buffer = white; src.loop = true; g.gain.value = level; src.connect(band('bandpass', f, q, g)); g.connect(panned(master, pan)); src.start(0, rand(0, 4));
        const o = ac.createOscillator(), d = ac.createGain(); o.frequency.value = rand(0.07, 0.19); d.gain.value = level * 0.35; o.connect(d).connect(g.gain); o.start(); return { g, level };
      });
      every(0.5, 2.6, 'any', t => { const f = rand(170, 330); voice(t, rand(0.2, 0.5), [f, f * rand(1.05, 1.4), f * 0.85], [rand(560, 800), rand(1100, 1600)], rand(0.006, 0.018), out(rand(-0.8, 0.8), 0.3)); }, 1);   // tek tük seslenenler
      every(16, 44, 'any', t => { for (let i = 0; i < 3; i++) hit(t + i * 0.36, 0.09, 1500, 0.9, 0.02, out(rand(-0.6, 0.6), 0.4)); }, 20);   // tempo alkışı
      const talk = (t, k = 1) => { const to = band('bandpass', 1150, 0.7, out(0.1, 0.9)); for (let i = 0, n = 9 + Math.floor(rand(0, 9)); i < n; i++) { const f = rand(105, 150); voice(t, rand(0.1, 0.22), [f, f * rand(0.95, 1.25), f * 0.92], pick([[640, 1150], [420, 2000], [500, 950], [720, 1450]]), 0.1 * k, to, 0.02); t += rand(0.13, 0.24) + (Math.random() < 0.16 ? 0.3 : 0); } };   // hoparlörden boğuk, anlaşılmayan anons
      every(38, 90, 'any', t => talk(t, 0.7), 30);
      const roar = (t, k) => { for (const [f, p] of [[620, -0.5], [1050, 0.5], [2100, 0]]) hit(t + rand(0, 0.2), 3.6, f, 0.9, 0.055 * k, out(p, 0.4)); for (let i = 0; i < 9; i++) { const f = rand(210, 420); voice(t + rand(0, 1.2), rand(0.7, 1.5), [f * 0.8, f * 1.2, f], [rand(650, 900), 1300], 0.016 * k, out(rand(-0.8, 0.8), 0.4), 0.15); } };
      const H = {
        cheer: (t, x, k) => roar(t, k), green(t) { roar(t + 0.3, 0.8); }, talk: (t, x, k) => talk(t, k),
        gasp(t, x, k) { for (const p of [-0.5, 0.4]) { hit(t, 0.8, 780, 1.2, 0.04 * k, out(p, 0.3)); voice(t + 0.1, 0.8, [280, 330, 230], [600, 1000], 0.03 * k, out(p, 0.5), 0.12); } },
        horn(t, x, k) { for (const [d, n] of [[0, 0.35], [0.5, 1.2]]) for (const f of [370, 466]) tone(t + d, n, [f, f * 1.01, f * 0.98], 0.026 * k, out(-0.4, 0.8), 'sawtooth', 0.02); },
        start(t) { for (let i = 0; i < 6; i++) { const d = t + i * 0.22; for (let j = 0; j < 4; j++) tone(d + j * 0.09, 0.08, [55, 70], 0.05, out(rand(-0.6, 0.6)), 'sawtooth', 0.005); tone(d + 0.4, 1.1, [70, 210, 95], 0.04, band('lowpass', 900, 0.8, out(rand(-0.6, 0.6), 0.3)), 'sawtooth', 0.05); } },
        gun(t, x, k) { for (let j = 0; j < 2; j++) { hit(t + j * 0.12, 0.09, 3300, 3, 0.03 * k, out(x, 0.2)); tone(t + j * 0.12, 0.1, [190, 340, 300], 0.018 * k, out(x), 'square', 0.004); } },
        peel(t, x, k) { hit(t, 0.7, 1500, 5, 0.035 * k, out(x)); tone(t, 0.6, [690, 830, 610], 0.007 * k, out(x), 'sawtooth', 0.04); },
        skid(t, x, k) { hit(t, 1.7, 1300, 6, 0.075 * k, out(x, 0.4)); for (const f of [840, 1130]) tone(t, 1.5, [f, f * 1.08, f * 0.72], 0.011 * k, out(x, 0.4), 'sawtooth', 0.05); },
        donut(t, x) { for (let i = 0; i < 9; i++) { hit(t + 0.5 + i, 1.05, rand(1000, 1500), 4, 0.03, out(x, 0.3)); tone(t + 0.4 + i, 1.1, [150, 230, 170], 0.03, band('lowpass', 1100, 0.8, out(x, 0.3)), 'sawtooth', 0.1); } },
        bang(t, x) { tone(t, 0.25, [170, 60], 0.12, out(x, 0.7), 'triangle', 0.002); hit(t, 0.16, 900, 0.6, 0.16, out(x, 0.7)); }, blow(t, x) { hit(t, 0.35, 420, 0.6, 0.14, out(x, 0.7)); hit(t + 0.2, 2.4, 3000, 1, 0.022, out(x)); },
        flag(t) { for (let i = 0; i < 8; i++) hit(t + i * 0.19, 0.1, rand(420, 760), 1, 0.014, out(0.1)); }, chain(t, x) { for (let i = 0; i < 9; i++) hit(t + i * 0.07 + rand(0, 0.03), 0.05, rand(2400, 4300), 9, 0.03, out(x)); },
        fanfare(t, x) { for (const [d, n, f] of [[0, 0.16, 392], [0.18, 0.16, 392], [0.36, 0.16, 392], [0.54, 0.6, 523], [1.18, 0.3, 466], [1.5, 1.5, 587]]) for (const h of [1, 1.26, 1.5]) tone(t + d, n, [f * h, f * h], 0.014, band('lowpass', 2400, 0.7, out(x, 0.8)), 'sawtooth', 0.02); },
        whistle(t, x, k) { tone(t, 1.2, [900, 1900, 2300], 0.007 * k, out(x, 0.4), 'sine', 0.2); }, boom(t, x, k) { t += 0.75; tone(t, 0.7, [110, 45], 0.11 * k, out(x, 0.8), 'sine', 0.004); hit(t, 0.5, 240, 0.6, 0.13 * k, out(x, 0.8)); for (let i = 0; i < 14; i++) hit(t + 0.5 + rand(0, 1.1), 0.04, rand(2600, 5200), 3, 0.012 * k, out(x)); },   // ses ışıktan sonra gelir
        wave(t) { for (let i = 0; i < 3; i++) hit(t + i * 7, 6, 760, 0.9, 0.035, out(0.7 - i * 0.7, 0.4)); }
      };
      const R = Object.fromEntries(Object.entries(H).map(([n, f]) => [n, (x = 0, k = 1) => { if (live()) f(now(), x, k); }]));   // ses kapalıyken birikip sonra çalmasın
      // list: [taraf, uzaklık (m), hız (m/sn), doppler, devir katsayısı]; mood: tribünün coşkusu 0-1
      // Sayfa saniyede on kez çağırır; duvar kâğıdı duraklatılıp çağrı kesilince motorlar kendiliğinden susar, tribün sakinleşir
      R.mix = (list, mood) => {
        if (!live()) return; const t = ac.currentTime, hold = (g, v, s, rest) => { g.cancelScheduledValues(t); g.setTargetAtTime(v, t, s); g.setTargetAtTime(rest, t + 1.5, 0.8); }; for (const c of crowd) hold(c.g.gain, c.level * (1 + 2.2 * mood), 0.5, c.level);
        motors.forEach((m, i) => { const o = list[i]; if (!o) { hold(m.g.gain, 0, 0.3, 0); return; } const [x, d, v, dop, rev] = o, n = (44 + v * 4.1) * dop * rev, near = Math.min(1, 60 / d); m.a.frequency.setTargetAtTime(n * 2, t, 0.08); m.b.frequency.setTargetAtTime(n, t, 0.08); m.f.frequency.setTargetAtTime(260 + 1500 * near * near, t, 0.1); m.p.pan.setTargetAtTime(Math.max(-0.8, Math.min(0.8, x)), t, 0.1); hold(m.g.gain, (0.0024 + v * 0.00022) * near * near, 0.15, 0); });
      };
      window.flowersRace = R;
    }
    // Piksel Ramen Dükkânı: yağmur görüntüdeki şiddetiyle sürer; mutfağın, saçağın ve sokağın sesleri olayla aynı karede sayfadan (window.flowersRamen) gelir
    function ramen() {
      const live = () => ac.state === 'running' || ac instanceof OfflineAudioContext, out = x => panned(master, Math.max(-0.8, Math.min(0.8, x)));   // ses kapalıyken birikip sonra çalmasın
      const drop = grains('sounds/drops.ogg'); let bed = null, lastDrip = 0;
      const tap = (t, ...a) => hit((Math.floor(t * ac.sampleRate) + 0.5) / ac.sampleRate, ...a);   // iki örneğin ortasında başlar: kazanç sıfırlanmadan sızan tık olmaz
      const ring = (t, x, level, parts) => { const to = out(x); for (const [f, l, d] of parts) tone(t, d, [f, f], level * l, to, 'sine', 0.002); };   // çınlayan cisim: [frekans, pay, sönüm]
      const clay = (t, x, k) => { const f = rand(0.94, 1.07); tap(t, 0.03, 1900 * f, 1.2, 0.05 * k, out(x)); ring(t, x, 0.022 * k, [[540 * f, 1, 0.09], [1330 * f, 0.7, 0.13], [2480 * f, 0.3, 0.08]]); };   // kâsenin tahtaya konması
      const blub = (t, x, k) => { const f = rand(260, 520); tone(t, rand(0.05, 0.09), [f, f * 1.7], 0.012 * k, out(x), 'sine', 0.008); };
      const H = {
        bowl: clay, drop: (t, x, k) => tap(t, 0.06, 420, 1.5, 0.05 * k, out(x)),
        chop: (t, x, k) => { tap(t, 0.035, 1100, 1.6, 0.05 * k, out(x)); tone(t, 0.06, [330, 210], 0.028 * k, out(x), 'triangle', 0.002); },
        plop: (t, x) => { tap(t, 0.22, 620, 1, 0.07, out(x)); for (let i = 0; i < 7; i++) blub(t + 0.05 + rand(0, 0.7), x, 1.1); }, bubble: (t, x) => blub(t, x, 0.5),
        shake: (t, x, k) => { tap(t, 0.1, 2600, 1.1, 0.045 * k, out(x)); ring(t, x, 0.006 * k, [[1720, 1, 0.12], [2950, 0.6, 0.09]]); for (let i = 0; i < 4; i++) tap(t + rand(0.05, 0.26), 0.025, rand(1800, 3600), 5, 0.02 * k, out(x)); },
        slop: (t, x) => { tap(t, 0.2, 760, 1.2, 0.075, out(x)); tap(t + 0.13, 0.16, 520, 1.5, 0.05, out(x)); },
        ladle: (t, x, k) => { tap(t, 0.02, 3000, 2, 0.02 * k, out(x)); ring(t, x, 0.013 * k, [[1180, 1, 0.5], [2710, 0.6, 0.35], [4350, 0.25, 0.2]]); },
        pour: (t, x) => { for (let i = 0; i < 6; i++) tap(t + i * 0.14, 0.24, 600 + i * 90, 1.4, 0.034, out(x)); for (let i = 0; i < 8; i++) blub(t + rand(0, 0.9), x, 0.8); },
        wipe: (t, x, k) => tap(t, 0.34, 1500, 0.8, 0.02 * k, out(x)), flick: (t, x, k) => { tap(t, 0.12, 850, 0.8, 0.045 * k, out(x)); tap(t + 0.07, 0.1, 1700, 0.8, 0.02 * k, out(x)); },
        sink: (t, x, n) => { for (let s = 0; s < n; s += 0.4) tap(t + s, 0.75, rand(1700, 2200), 0.8, 0.012, out(x)); for (let s = 0.6; s < n; s += rand(0.5, 1.6)) blub(t + s, x, 0.5); },   // evyede kâse yıkanır
        stand: (t, x, k) => { tap(t, 0.03, 1500, 2, 0.03 * k, out(x)); ring(t, x, 0.012 * k, [[760, 1, 0.22], [1890, 0.5, 0.16]]); },
        chime: (t, x, k) => ring(t, x, 0.016 * k, [[2350, 1, 1.9], [2368, 0.5, 1.6], [5480, 0.22, 0.6]]), bell: (t, x) => { for (const d of [0, 0.17, 0.62, 0.79]) ring(t + d, x, 0.006, [[2150, 1, 0.55], [3420, 0.5, 0.35]]); },
        drip(t, x, k, run) { if (t - lastDrip < 0.16) return; lastDrip = t; drop.play(t, (0.05 + 0.06 * k) * (1 - 0.55 * run), rand(1700, 3400), x); },   // sağanakta yağmurun içinde erir
        train(t, x, n) { const to = ac.createBiquadFilter(); to.type = 'lowpass'; to.frequency.value = 480; to.connect(out(x)); for (let s = 0.2; s < n; s += 0.92) { const k = Math.sin(Math.PI * s / n); for (const [d, l] of [[0, 1], [0.13, 0.75]]) { tap(t + s + d, 0.13, 300, 1.3, 0.13 * k * l, to); tone(t + s + d, 0.12, [230, 185], 0.028 * k * l, to, 'triangle', 0.006); } } }   // köprüden geçen uzak tren: çift vuruşlu tekerler
      };
      window.flowersRamen = Object.fromEntries(Object.entries(H).map(([n, f]) => [n, (x = 0, k = 1, m = 0) => { if (live()) f(ac.currentTime + 0.02, x, k, m); }]));
      // Sayfa saniyede bir çağırır; duvar kâğıdı duraklatılıp çağrı kesilince yağmur kendiliğinden diner
      window.flowersRamen.rain = v => { if (!bed || !live()) return; const t = ac.currentTime; bed.cancelScheduledValues(t); bed.setTargetAtTime(0.075 * v ** 0.8, t, 1.2); bed.setTargetAtTime(0, t + 3, 1.5); };
      return Promise.all([recording('sounds/rain.ogg', 0, 1).then(g => { const soft = ac.createBiquadFilter(); soft.type = 'lowpass'; soft.frequency.value = 3000; soft.Q.value = 0.3; g.disconnect(); g.connect(soft).connect(master); bed = g.gain; }), drop.loaded]).catch(err => console.warn('Yağmur kaydı yüklenemedi', err));
    }
    // Piksel Korsan Koyu: sürekli bir yatak yoktur, aralar sessizdir; kumsala vuran dalga, kürek, vinç, gıcırtı, kazma, çan ve top sayfadaki olaylarla (window.flowersCove) çalar
    function cove() {
      let rain = null;
      ready = recording('sounds/rain.ogg', 0, 1).then(g => { rain = g.gain; }).catch(err => console.warn('Yağmur kaydı yüklenemedi', err));
      every(9, 26, 'day', t => songbird(t, soft), 6);
      every(50, 130, 'night', t => { const o = panned(soft, rand(-0.7, 0.7)), f = rand(4200, 4700); for (let i = 0, n = 2 + Math.floor(Math.random() * 3); i < n; i++, t += rand(0.7, 0.95)) for (let j = 0; j < 3; j++) tone(t + j * 0.045, 0.032, [f, f], 0.012, o, 'sine', 0.006); }, 25);   // tek bir cırcır böceği, bir iki dakikada bir
      const soft = ac.createGain(); soft.gain.value = 0.35; soft.connect(master);
      const live = () => ac.state === 'running' || ac instanceof OfflineAudioContext, now = () => ac.currentTime + 0.02, out = x => panned(master, x);
      const ring = (t, f, parts, level, to) => { for (const [m, l, d] of parts) tone(t, d, [f * m, f * m * 0.985], level * l, to, 'sine', 0.004); };   // vurulan cisim: uyumsuz üst sesler, her biri kendi süresinde söner
      const WOOD = [[1, 1, 0.13], [2.42, 0.45, 0.07], [4.6, 0.16, 0.035]], IRON = [[1, 1, 0.09], [2.76, 0.6, 0.06], [5.4, 0.3, 0.04]], BELL = [[0.5, 0.35, 2.4], [1, 1, 1.7], [1.19, 0.4, 1.3], [2, 0.5, 0.9], [2.74, 0.25, 0.5], [4.1, 0.12, 0.25]];
      const splat = (t, ...a) => hit((Math.floor(t * ac.sampleRate) + 0.5) / ac.sampleRate, ...a);   // başlangıç iki örneğin ortasına düşer: kazanç sıfırlanmadan tık sızmaz
      const drops = (t, n, span, level, to) => { for (let i = 0; i < n; i++) { const f = rand(500, 1500); tone(t + rand(0, span), rand(0.03, 0.08), [f, f * rand(1.3, 1.9)], level * rand(0.3, 1), to, 'sine', 0.004); } };   // su damlası: hızla incelen kısa çınlama
      const squeak = (t, f, d, level, to) => { const b = ac.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = f * 2.6; b.Q.value = 1.8; b.connect(to); tone(t, d, [f, f * 1.18, f * 1.06, f * 1.24], level, b, 'triangle', d * 0.35); };
      const H = {
        wave(t, x, k) {                                           // kumsala vuran dalga: kabarır, 1,6. saniyede kırılır, köpüğü kumdan çekilirken söner
          const src = ac.createBufferSource(), low = ac.createBiquadFilter(), high = ac.createBiquadFilter(), g = ac.createGain(), end = t + rand(3.4, 4);
          src.buffer = white; src.loop = true; low.type = 'lowpass'; low.Q.value = 0.3; high.type = 'highpass'; high.frequency.value = 240; high.Q.value = 0.3;
          low.frequency.setValueAtTime(420, t); low.frequency.exponentialRampToValueAtTime(rand(1300, 1800), t + 1.7); low.frequency.exponentialRampToValueAtTime(700, end);
          g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.008 * k, t + 0.8); g.gain.linearRampToValueAtTime(0.03 * k, t + 1.7); g.gain.setTargetAtTime(0, t + 1.8, 0.55); g.gain.linearRampToValueAtTime(0, end + 0.6);
          src.connect(low).connect(high).connect(g).connect(out(x)); src.start(t, rand(0, 4)); src.stop(end + 0.7);
          drops(t + 1.8, 5, 1.2, 0.0025 * k, out(x));
        },
        step(t, x, k) { ring(t, rand(170, 230), WOOD, 0.012 * k, out(x)); },
        peg(t, x, k) { ring(t, rand(420, 480), WOOD, 0.016 * k, out(x)); },
        thud(t, x, k) { ring(t, rand(105, 135), WOOD, 0.05 * k, out(x)); ring(t + 0.03, rand(250, 300), WOOD, 0.014 * k, out(x)); },
        ratchet(t, x, k) { ring(t, rand(700, 760), IRON, 0.007 * k, out(x)); ring(t, rand(300, 330), WOOD, 0.006 * k, out(x)); },
        creak(t, x, k) { squeak(t, rand(150, 210), rand(0.7, 1.2), 0.022 * k, out(x)); },                                       // geminin gövdesi
        creakRope(t, x, k) { squeak(t, rand(300, 380), rand(0.35, 0.6), 0.012 * k, out(x)); },
        oar(t, x, k) { const o = out(x); splat(t, 0.34, 620, 0.8, 0.03 * k, o); drops(t + 0.05, 6, 0.4, 0.007 * k, o); ring(t + 0.02, 260, WOOD, 0.008 * k, o); },   // kürek suya girer, ıskarmoz tıklar
        plunge(t, x, k) { const o = out(x); splat(t, 0.4, 700, 0.7, 0.045 * k, o); drops(t + 0.04, 8, 0.5, 0.01 * k, o); },
        splash(t, x, k) { const o = out(x); splat(t, 0.9, 420, 0.6, 0.09 * k, o); drops(t + 0.1, 14, 0.9, 0.012 * k, o); for (let i = 0; i < 9; i++) ring(t + 0.25 + i * 0.085, rand(560, 640), IRON, 0.007 * k, o); },   // demir atılır, zincir boşalır
        column(t, x, k) { const o = out(x); splat(t, 1.5, 330, 0.6, 0.085 * k, o); splat(t + 0.5, 1.6, 900, 0.6, 0.03 * k, o); drops(t + 0.7, 22, 1.3, 0.009 * k, o); },
        dig(t, x, k) { const o = out(x); splat(t, 0.22, 1500, 0.9, 0.024 * k, o); splat(t + 0.62, 0.3, 900, 0.8, 0.013 * k, o); },   // kürek kuma girer, kum dökülür
        sand(t, x, k) { splat(t, 0.8, 800, 0.7, 0.03 * k, out(x)); ring(t + 0.1, 140, WOOD, 0.02 * k, out(x)); },
        chest(t, x, k) { ring(t, 190, WOOD, 0.05 * k, out(x)); ring(t + 0.16, 175, WOOD, 0.035 * k, out(x)); },
        coins(t, x, k) { for (let i = 0; i < 11; i++) ring(t + 0.3 + i * rand(0.05, 0.09), rand(1900, 3100), IRON, 0.008 * k, out(x)); },
        bell(t, x, k) { ring(t, 740, BELL, 0.026 * k, out(x)); },
        cannon(t, x, k) {                                         // kıyı topu: ışıktan sonra gelen boğuk, yumuşak patlama ve kayalıktan dönen yankısı
          t += 0.35; const b = ac.createBiquadFilter(); b.type = 'lowpass'; b.frequency.value = 420; b.Q.value = 0.5; b.connect(out(x * 0.7));
          for (const [s, l] of [[0, 1], [0.55, 0.3], [1.15, 0.14]]) { tone(t + s, 0.9, [92, 58, 46], 0.08 * k * l, b, 'sine', 0.012); splat(t + s, 1.1 + s, 170, 0.5, 0.13 * k * l, b); }
        },
        ember(t, x, k) { const o = out(x); for (let i = 0, n = 1 + Math.floor(rand(0, 3)); i < n; i++, t += rand(0.06, 0.3)) ring(t, rand(900, 1900), WOOD, 0.013 * k * rand(0.4, 1), o); },
        gull(t, x, k) { gull(t, 0.3 * k); },
        blow(t, x, k) { const o = out(x); splat(t, 1.3, 760, 0.6, 0.05 * k, o); splat(t + 0.2, 1.5, 1900, 0.6, 0.012 * k, o); }          // balinanın soluğu
      };
      const C = Object.fromEntries(Object.entries(H).map(([n, f]) => [n, (x = 0, k = 1) => { if (live()) f(now(), x, k); }]));   // ses kapalıyken birikip sonra çalmasın
      // Sayfa saniyede iki kez çağırır; duvar kâğıdı duraklatılıp çağrı kesilince yağmur kendiliğinden diner
      C.bed = wet => { if (!rain || !live()) return; const t = ac.currentTime; rain.cancelScheduledValues(t); rain.setTargetAtTime(0.03 * wet, t, 0.8); rain.setTargetAtTime(0, t + 2, 0.8); };
      window.flowersCove = C;
    }
    // Piksel Cüce Madeni: sürekli çalan hiçbir yatak yok. Her ses sayfadaki olayla aynı karede (window.flowersMine) çalar: taşta, demirde ve ahşapta çınlayan kısa vuruşlar
    function mine() {
      const live = () => ac.state === 'running' || ac.state === undefined || ac instanceof OfflineAudioContext;
      const echo = ac.createDelay(1), back = ac.createGain(), dull = ac.createBiquadFilter(), wet = ac.createGain();   // galeriden dönen boğuk yankı
      echo.delayTime.value = 0.23; back.gain.value = 0.3; dull.type = 'lowpass'; dull.frequency.value = 1500; wet.gain.value = 0.4; echo.connect(dull).connect(back).connect(echo); dull.connect(wet).connect(master);
      const out = (x, send = 0.3) => { const p = panned(master, Math.max(-0.8, Math.min(0.8, x))), g = ac.createGain(); g.gain.value = send; p.connect(g).connect(echo); return p; };
      const ring = (t, list, level, to, type = 'sine') => { for (const [f, d, l] of list) tone(t, d, [f, f * 0.995], level * l, to, type, 0.002); };   // çınlama: her kısmî ses kendi hızında söner
      const puff = (t, ...a) => hit((Math.floor(t * ac.sampleRate) + 0.5) / ac.sampleRate, ...a);   // iki örneğin ortasında başlar: kazanç sıfırlanmadan tık sızmaz
      let breaths = 0;
      const H = {
        pick(t, k, x) { const to = out(x, 0.5), f = rand(560, 690); ring(t, [[f, 0.13, 1], [f * 1.72, 0.08, 0.5], [f * 2.9, 0.05, 0.22], [f * 5.1, 0.16, 0.07]], 0.042 * k * rand(0.7, 1.1), to); },   // taşta çınlayan "tok"
        chink(t, k, x) { const f = rand(2100, 2700); ring(t, [[f, 0.3, 1], [f * 1.5, 0.22, 0.5], [f * 2.02, 0.14, 0.25]], 0.009 * k, out(x, 0.8)); },
        anvil(t, k, x) { const f = rand(1150, 1190); ring(t, [[f, 0.75, 1], [f * 1.83, 0.5, 0.55], [f * 2.76, 0.3, 0.32], [f * 0.5, 0.09, 0.8]], 0.02 * k * rand(0.75, 1.05), out(x, 0.35)); },
        knock(t, k, x) { const f = rand(300, 350); ring(t, [[f, 0.11, 1], [f * 2.3, 0.06, 0.5]], 0.05 * k, out(x, 0.5), 'triangle'); },
        drip(t, k, x) { const f = rand(900, 1250), to = out(x, 1); tone(t, 0.1, [f, f * 1.75], 0.03 * k, to, 'sine', 0.004); tone(t + 0.07, 0.07, [f * 1.3, f * 2], 0.01 * k, to, 'sine', 0.004); },
        rail(t, k, x) { const f = rand(330, 390), to = out(x, 0.35); for (const d of [0, 0.13]) ring(t + d, [[f, 0.07, 1], [f * 2.6, 0.05, 0.4], [f * 5.7, 0.11, 0.12]], 0.024 * k * (d ? 0.7 : 1), to, 'triangle'); },   // ek yerinden geçen iki dingil
        winch(t, k, x) { const f = rand(250, 290); ring(t, [[f, 0.05, 1], [f * 2.4, 0.035, 0.5]], 0.018 * k, out(x, 0.2), 'triangle'); },
        clank(t, k, x) { const f = rand(500, 580); ring(t, [[f, 0.16, 1], [f * 2.41, 0.12, 0.5], [f * 4.2, 0.08, 0.2]], 0.026 * k, out(x)); },
        bellows(t, k, x) { puff(t, 0.75, 360, 0.7, 0.02 * k, out(x, 0.1)); tone(t, 0.5, [150, 120], 0.008 * k, out(x, 0.1), 'triangle', 0.15); },
        quench(t, k, x) { puff(t, 1.1, 3100, 0.8, 0.011 * k, out(x, 0.3)); for (let i = 0; i < 6; i++) tone(t + rand(0.05, 0.8), 0.06, [rand(380, 620), rand(700, 980)], 0.008 * k, out(x), 'sine', 0.006); },
        shovel(t, k, x) { puff(t, 0.16, 1500, 1.8, 0.018 * k, out(x)); ring(t + 0.05, [[rand(1500, 1700), 0.12, 1]], 0.005 * k, out(x)); },
        drop(t, k, x) { const f = rand(190, 300); ring(t + rand(0, 0.05), [[f, 0.08, 1], [f * 2.7, 0.04, 0.4]], 0.028 * k, out(x), 'triangle'); },
        rubble(t, k, x) { for (let i = 0; i < 16; i++) { const s = t + 0.25 + rand(0, 1.3) * rand(0.3, 1), f = rand(95, 260); ring(s, [[f, 0.16, 1], [f * 2.3, 0.08, 0.4]], 0.04 * k * (1 - i / 22), out(x + rand(-0.12, 0.12), 0.7), 'triangle'); } puff(t + 0.2, 1.6, 240, 0.7, 0.03 * k, out(x, 0.6)); },
        coin(t, k, x) { for (let i = 0; i < 4; i++) ring(t + i * rand(0.04, 0.09), [[rand(3300, 4700), 0.16, 1]], 0.005 * k, out(x, 0.5)); },
        bell(t, k, x) { for (let i = 0; i < 3; i++) ring(t + i * 0.16 + rand(0, 0.03), [[rand(2250, 2350), 0.35, 1], [rand(3480, 3560), 0.2, 0.4]], 0.006 * k, out(x, 0.1)); },
        gem(t, k, x) { [523, 659, 784, 1047, 1319].forEach((f, i) => tone(t + i * 0.12, 1.6, [f, f], 0.012 * k, out(x, 0.9), 'sine', 0.05)); },
        breath(t, k, x) { if (breaths++ % 5) return; puff(t, 2.2, 190, 0.8, 0.045 * k, out(x, 0.5)); tone(t, 1.8, [74, 62, 56], 0.02 * k, out(x, 0.3), 'triangle', 0.5); },   // beş solukta bir duyulur
        dragon(t, k, x) { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 330; f.connect(out(x, 0.7)); tone(t + 0.3, 2.6, [78, 92, 70, 58], 0.05 * k, f, 'sawtooth', 0.6); puff(t + 0.4, 2.2, 210, 0.8, 0.035 * k, out(x, 0.6)); },
        deep(t, k, x) { tone(t + 1, 3.4, [98, 82, 90, 74], 0.026 * k, out(x, 0.9), 'sine', 1); },
        canary(t, k, x) { const to = out(x, 0.4), b = rand(3000, 3500); for (let i = 0, n = 4 + Math.floor(rand(0, 6)); i < n; i++, t += rand(0.075, 0.12)) tone(t, 0.06, [b * rand(0.95, 1.1), b * rand(1.15, 1.35), b], 0.009 * k, to, 'sine', 0.01); },
        bat(t, k, x) { for (let i = 0; i < 3; i++) tone(t + i * 0.09, 0.03, [6100, 5200], 0.004 * k, out(x), 'sine', 0.004); }, rat(t, k, x) { for (let i = 0; i < 2; i++) tone(t + i * 0.13, 0.06, [2700, 3300, 2900], 0.005 * k, out(x), 'sine', 0.01); }
      };
      // Çakışan vuruşlardan yalnız ilk üçü çalar; aynı işin sesi üst üste binmez, art arda gelince kısılır. Ses kapalıyken birikip sonra çalmasın
      const recent = [], last = {}; window.flowersMine = Object.fromEntries(Object.entries(H).map(([n, f]) => [n, (k = 1, x = 0) => {
        const t = ac.currentTime; if (!live() || t - (last[n] ?? -9) < 0.07) return; while (recent.length && t - recent[0] > 0.22) recent.shift(); if (recent.length > 2) return;
        const tired = t - (last[n] ?? -9) < 3 ? 0.75 : 1; last[n] = t; recent.push(t); f(t + 0.01, k * tired * (1 - 0.4 * Math.abs(x)), x);
      }]));
    }
    // Piksel Sera: sürekli ses yok; her tıkırtı sayfada görünen bir olaydan gelir (window.flowersGreenhouse). Yalnız dışarıda yağmur varken camda çok kısık bir tıpırtı duyulur
    function greenhouse() {
      const live = () => ac.state === 'running' || ac instanceof OfflineAudioContext, now = () => ac.currentTime + 0.02;
      const echo = ac.createDelay(1), back = ac.createGain(), dull = ac.createBiquadFilter(), wet = ac.createGain();   // camlı odanın kısa yankısı
      echo.delayTime.value = 0.057; back.gain.value = 0.32; dull.type = 'lowpass'; dull.frequency.value = 2400; wet.gain.value = 0.28; echo.connect(dull).connect(back).connect(echo); dull.connect(wet).connect(master);
      const out = x => { const p = panned(master, Math.max(-0.8, Math.min(0.8, x))); p.connect(echo); return p; };
      const low = (f, to) => { const b = ac.createBiquadFilter(); b.type = 'lowpass'; b.frequency.value = f; b.connect(to); return b; };
      const brush = (t, ...rest) => hit((Math.floor(t * ac.sampleRate) + 0.5) / ac.sampleRate, ...rest);              // iki örneğin ortasında başlar: kazanç sıfırlanmadan tık sızmaz
      const tok = (t, f, level, to, d = 0.09) => { tone(t, d, [f, f * 0.86], level, to, 'sine', 0.002); tone(t, d * 0.5, [f * 2.4, f * 2.1], level * 0.3, to, 'sine', 0.001); };   // tahta, toprak ve taş: tınlayan kısa vuruş
      const ring = (t, f, level, d, to) => { for (const [m, l, q] of [[1, 1, 1], [2.76, 0.45, 0.6], [5.4, 0.18, 0.3]]) tone(t, d * q, [f * m, f * m], level * l, to, 'sine', 0.002); };   // metal ve porselen
      const blip = (t, f, level, to) => { tone(t, 0.07, [f, f * 1.9], level, to, 'sine', 0.004); };                      // su kabarcığı
      const drop = grains('sounds/drops.ogg'), wood = grains('sounds/crackle.ogg'); let bed = null, wetT = 0;
      const H = {
        door(t, x, k) { const f = low(1500, out(x)), b = rand(300, 360); tok(t, 420, 0.03 * k, f, 0.06); tone(t + 0.08, 0.7, [b, b * 1.18, b * 1.06, b * 1.3], 0.006 * k, f, 'sawtooth', 0.15); },
        close(t, x, k) { const f = low(1400, out(x)); tok(t, 210, 0.05 * k, f, 0.14); tok(t + 0.05, 520, 0.016 * k, f, 0.06); },
        bell(t, x, k) { for (const [d, f, l] of [[0.05, 2093, 1], [0.24, 2349, 0.8], [0.47, 2093, 0.6], [0.78, 2349, 0.35], [1.15, 2093, 0.2]]) ring(t + d, f, 0.011 * k * l, 0.9, out(x)); },
        step(t, x, k) { tok(t, rand(230, 290), 0.013 * k, low(900, out(x)), 0.07); },
        can(t, x, k) { ring(t, rand(560, 620), 0.013 * k, 0.35, out(x)); },
        fill(t, x, k) { const to = out(x); drop.play(t, 0.1 * k, 2600, x); for (let i = 0; i < 9; i++) blip(t + 0.1 + i * 0.13 + rand(0, 0.05), 300 + i * 42 + rand(0, 60), 0.011 * k, to); },   // kap doldukça tizleşir
        pour(t, x, k) { const to = out(x); for (let i = 0; i < 4; i++) { const s = t + i * 0.06 + rand(0, 0.04); brush(s, 0.035, rand(2300, 4200), 3, 0.012 * k, to); if (i % 2) blip(s, rand(700, 1300), 0.0022 * k, to); } },
        snip(t, x, k) { const to = out(x); brush(t, 0.03, 3400, 5, 0.03 * k, to); ring(t + 0.045, 2900, 0.0045 * k, 0.09, to); brush(t + 0.05, 0.02, 4600, 6, 0.028 * k, to); },
        clack(t, x, k) { const to = out(x); tok(t, 480, 0.024 * k, to, 0.06); tok(t + 0.05, 610, 0.011 * k, to, 0.05); },
        pot(t, x, k) { const to = out(x), f = rand(620, 760); ring(t, f, 0.011 * k, 0.16, to); tok(t, f * 0.42, 0.024 * k, to, 0.08); },
        soil(t, x, k) { const to = low(1700, out(x)); for (let i = 0; i < 6; i++) brush(t + i * 0.045 + rand(0, 0.03), 0.05, rand(500, 1200), 1.6, 0.028 * k, to); },
        seed(t, x, k) { const to = out(x); for (let i = 0; i < 3; i++) tok(t + rand(0, 0.28), rand(1500, 2300), 0.0045 * k, to, 0.03); },
        wicker(t, x, k) { const to = out(x); for (let i = 0; i < 7; i++) tok(t + i * 0.08 + rand(0, 0.05), rand(420, 980), 0.009 * k * (1 - i / 9), to, 0.035); },
        cup(t, x, k) { ring(t, 1850, 0.0075 * k, 0.28, out(x)); }, page(t, x, k) { brush(t, 0.28, 2500, 0.9, 0.013 * k, out(x)); brush(t + 0.22, 0.12, 3600, 1.2, 0.009 * k, out(x)); },
        purr(t, x, k) { const to = low(620, out(x)); for (let i = 0; i < 34; i++) { const b = i < 17 ? 1 : 0.65; tone(t + i * 0.041, 0.036, [215 * b + 40, 190 * b + 40], 0.0055 * k * Math.sin((i % 17 + 1) / 18 * Math.PI), to, 'triangle', 0.008); } },   // soluk alıp verirken iki ayrı perde
        lap(t, x, k) { const to = out(x); blip(t, rand(520, 680), 0.008 * k, to); brush(t, 0.03, 1900, 2, 0.012 * k, to); }, paw(t, x, k) { tok(t, 240, 0.016 * k, low(700, out(x)), 0.06); },
        mew(t, x, k) { const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1300; f.Q.value = 1.4; f.connect(out(x)); tone(t, 0.55, [520, 700, 660, 470], 0.011 * k, f, 'triangle', 0.12); },
        drip(t, x, k) { const to = out(x), f = rand(620, 900); drop.play(t, 0.055 * k, 3200, x); blip(t + 0.02, f, 0.014 * k, to); blip(t + 0.1, f * 1.35, 0.004 * k, to); },
        plip(t, x, k) { blip(t, rand(420, 620), 0.012 * k, out(x)); }, plop(t, x, k) { const to = out(x); tone(t, 0.12, [300, 720], 0.024 * k, to, 'sine', 0.004); brush(t, 0.09, 1200, 1.4, 0.022 * k, to); blip(t + 0.12, 820, 0.008 * k, to); },
        frog(t, x, k) { const to = low(1700, out(x)); for (let j = 0; j < 2; j++) for (let i = 0; i < 6; i++) tone(t + j * 0.34 + i * 0.026, 0.024, [520 + i * 26, 560 + i * 26], 0.008 * k, to, 'triangle', 0.004); },
        crackle(t, x, k) { for (let i = 0, n = 1 + Math.floor(rand(0, 3)); i < n; i++) wood.play(t + i * rand(0.06, 0.2), rand(0.03, 0.07) * k, 6500, Math.max(-0.8, Math.min(0.8, x))); },
        peck(t, x, k) { const to = low(2200, out(x)); for (let i = 0; i < 3; i++) tok(t + i * 0.12, 1250, 0.008 * k, to, 0.025); }, chirp(t, x, k) { const g = ac.createGain(); g.gain.value = 0.5 * k; g.connect(low(4200, out(x))); songbird(t, g); }   // camın ardındaki kuş
      };
      const R = Object.fromEntries(Object.entries(H).map(([n, f]) => [n, (x = 0, k = 1) => { if (live()) f(now(), x, k); }]));   // ses kapalıyken birikip sonra çalmasın
      // Sayfa saniyede birkaç kez çağırır; duvar kâğıdı duraklatılıp çağrı kesilince yağmur kendiliğinden söner
      R.rain = (x, k) => { if (!live()) return; const t = ac.currentTime; if (bed) { bed.cancelScheduledValues(t); bed.setTargetAtTime(0.024 * k, t, 0.8); bed.setTargetAtTime(0, t + 1.5, 0.8); } if (t > wetT) { wetT = t + rand(0.25, 1.6); drop.play(t + 0.02, rand(0.012, 0.035) * k, rand(1800, 3600), rand(-0.8, 0.8)); } };
      window.flowersGreenhouse = R;
      return Promise.all([recording('sounds/rain.ogg', 0, 1).then(g => { bed = g.gain; }), drop.loaded, wood.loaded]).catch(err => console.warn('Sera kayıtları yüklenemedi', err));
    }
    let ready;                                                    // kayıt yüklenince çözülür (çevrimdışı ölçüm bekler)
    if (theme === 'sea') {                                        // sahil ve Maldivler
      ready = recording('sounds/sea.mp3', 0.15, 0.87).catch(err => console.warn('Dalga kaydı yüklenemedi', err));
      every(6, 16, 'any', t => gull(t, 2), 4);                    // martılar gece de öter; dalganın üstünde duyulsun
    } else if (theme === 'aquarium') {                            // akvaryum: hava taşının fokurtusu (motor uğultusu ve vınlama kayıttan ayıklandı)
      ready = recording('sounds/aquarium.mp3', 0.22, 1).catch(err => console.warn('Akvaryum kaydı yüklenemedi', err));
    } else if (theme === 'fire') {                                // Piksel Şömine: çıtırdayan odun, arada müzik kutusundan Noel ezgisi
      every(75, 120, 'any', musicBox(0.022), 5);                    // en uzun ezgi 45 sn: üst üste binmez
      const wood = grains('sounds/crackle.ogg');
      ready = Promise.all([recording('sounds/fire.ogg', 0.5, 1), wood.loaded]).catch(err => console.warn('Ateş kaydı yüklenemedi', err));
      every(1.2, 4.8, 'any', t => {                               // ağır yanan odun: çoğu kısık tek çıtırtı, arada küçük bir küme, seyrek gür bir patlama
        if (Math.random() < 0.3 + 0.3 * Math.sin(t * 0.13)) return;   // ateş bazen durulur
        const pan = rand(-0.35, 0.35), r = Math.random(), big = r < 0.07, n = big ? 3 : r < 0.3 ? 2 + Math.floor(Math.random() * 2) : 1;
        for (let i = 0; i < n; i++) { wood.play(t, big && !i ? rand(0.24, 0.34) : 0.05 + 0.33 * Math.random() ** 2, big && !i ? 14000 : rand(5000, 13000), pan + rand(-0.1, 0.1)); t += rand(0.09, 0.5); }
      }, 1);
    } else if (theme === 'rain') {                                // Piksel Yağmurlu Pencere
      const drop = grains('sounds/drops.ogg');
      ready = Promise.all([recording('sounds/rain.ogg', 0.3, 1), drop.loaded]).catch(err => console.warn('Yağmur kaydı yüklenemedi', err));
      every(1.5, 6, 'any', t => drop.play(t, 0.03 + 0.05 * Math.random(), rand(1400, 3200), rand(-0.8, 0.8)), 1);   // cama ve pervaza düşen damlalar
      every(9, 24, 'any', t => { const pan = rand(-0.5, 0.5); for (let i = Math.random() < 0.35 ? 2 : 1; i--; t += rand(0.18, 0.5)) drop.play(t, rand(0.07, 0.11), rand(2000, 3800), pan); }, 4);   // saçaktan düşen iri damla
      thunder(0.3);
    } else if (theme === 'greenhouse') {                          // Piksel Sera
      ready = greenhouse();
    } else if (theme === 'train') {                               // Piksel Tren Yolculuğu: rayların ritmi; tünelde yükselir
      ready = recording('sounds/train.ogg', 1, 1, true).then(g => { window.flowersTunnel = on => g.gain.setTargetAtTime(on ? 1.8 : 1, ac.currentTime, 0.25); }).catch(err => console.warn('Tren kaydı yüklenemedi', err));
      thunder(0.2);                                                // fırtınalı bölgelerdeki şimşek
    } else if (theme === 'storm') {                               // Piksel Deniz Feneri: dalga, fırtına, gök gürültüsü
      ready = Promise.all([recording('sounds/sea.mp3', 0.11, 1), recording('sounds/storm.ogg', 0.22, 1)]).catch(err => console.warn('Fırtına kaydı yüklenemedi', err));
      thunder(0.4);
    } else if (theme === 'bridge') {                              // Piksel Lanetli Köprü
      bridge();
    } else if (theme === 'steam') {                               // Piksel Viyadük: vadide kuşlar, gece cırcır böcekleri; buharlı trenler yaklaştıkça duyulur
      let bed = null;
      ready = recording('sounds/train.ogg', 0, 1, true).then(g => { bed = g.gain; }).catch(err => console.warn('Tren kaydı yüklenemedi', err));
      const live = () => ac.state === 'running';                  // ses kapalıyken birikip sonra çalmasın
      window.flowersSteam = {                                     // k: trenin yakınlığı, pan: ekrandaki yeri
        // Sayfa saniyede dört kez çağırır; duvar kâğıdı duraklatılıp çağrı kesilince ray sesi kendiliğinden söner
        rails: k => { if (!bed) return; const t = ac.currentTime; bed.cancelScheduledValues(t); bed.setTargetAtTime(0.5 * k, t, 0.4); bed.setTargetAtTime(0, t + 1.5, 0.8); },
        chuff: (k, pan) => {                                      // egzoz vuruşu; tiz kısmı uzakta duyulmaz
          if (!live() || k < 0.02) return;
          const t = ac.currentTime + 0.02, out = panned(master, pan);
          hit(t, 0.17, rand(260, 340), 0.7, 0.34 * k, out); hit(t, 0.1, rand(1300, 1800), 0.6, 0.07 * k * k, out);
        },
        whistle: (k, pan) => {                                    // üç sesli düdük: bir kısa, bir uzun
          if (!live()) return;
          const t = ac.currentTime + 0.05, out = panned(master, pan), v = 0.012 + 0.03 * k;
          for (const [at, d] of [[0, 0.45], [0.65, 1.3]]) {
            for (const [f, a] of [[622, 1], [784, 0.8], [932, 0.55]]) tone(t + at, d, [f * 0.96, f, f, f * 0.97], v * a, out, 'triangle', 0.07);
            hit(t + at, d, 2400, 0.8, v * 0.5, out);
          }
        }
      };
      every(1.6, 7, 'day', t => songbird(t, master), 3);
      crickets();
    } else if (theme === 'road') {                                // Piksel Orman Yolu
      road();
    } else if (theme === 'roundabout') {                          // Piksel Noel Kavşağı
      roundabout();
    } else if (theme === 'mine') {                                // Piksel Cüce Madeni: kazma, örs, ray, çıkrık, damla; yalnız olay sesleri
      mine();
    } else if (theme === 'castle') {                              // Piksel Kale Kapısı: pazar uğultusu, nal, teker, kağnı gıcırtısı ve kralın borusu
      castle();
    } else if (theme === 'race') {                                // Piksel Yarış Stadyumu
      race();
    } else if (theme === 'ramen') {                               // Piksel Ramen Dükkânı
      ready = ramen();
    } else if (theme === 'cove') {                                // Piksel Korsan Koyu
      cove();
    } else if (theme === 'meadow') {
      every(1.2, 5, 'day', t => songbird(t, master), 2);
      crickets();
    } else if (theme === 'forest') {
      // Orman yankısı: kuş sesleri sönerek tekrarlar
      const send = ac.createGain(), delay = ac.createDelay(1), fb = ac.createGain();
      delay.delayTime.value = 0.23; fb.gain.value = 0.3;
      send.connect(master); send.connect(delay); delay.connect(fb).connect(delay); fb.connect(master);
      every(0.9, 4, 'day', t => songbird(t, send), 2);
      every(18, 40, 'day', t => {                                 // ağaçkakan
        const out = panned(send, rand(-0.8, 0.8));
        for (let i = 0; i < 12; i++) hit(t + i * 0.055, 0.03, 1100, 5, 0.22 * (1 - i / 20), out);
      }, 15);
      crickets();
      every(11, 24, 'night', t => {                               // baykuş
        const out = panned(send, rand(-0.7, 0.7));
        tone(t, 0.35, [390, 370], 0.07, out, 'sine', 0.08);
        tone(t + 0.55, 0.7, [380, 400, 345], 0.08, out, 'sine', 0.12);
      }, 8);
    } else if (theme === 'volcano') {                             // Hawai volkanı: derin gümbürtü, çıtırdayan lav, uzak rüzgâr, patlamada gürleme
      const lfo = (freq, depth, param) => { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = freq; g.gain.value = depth; o.connect(g).connect(param); o.start(); };
      const rumble = ac.createBufferSource(); rumble.buffer = white; rumble.loop = true;
      const rf = ac.createBiquadFilter(), rg = ac.createGain();
      rf.type = 'lowpass'; rf.frequency.value = 95; rg.gain.value = 0.2;
      rumble.connect(rf).connect(rg).connect(master); rumble.start(0, rand(0, 4));
      const sub = ac.createOscillator(), sg = ac.createGain();
      sub.frequency.value = 36; sg.gain.value = 0.06; lfo(0.07, 0.03, sg.gain);
      sub.connect(sg).connect(master); sub.start();
      const wind = ac.createBufferSource(); wind.buffer = white; wind.loop = true;
      const wf = ac.createBiquadFilter(), wg = ac.createGain();
      wf.type = 'bandpass'; wf.frequency.value = 600; wf.Q.value = 0.7; wg.gain.value = 0.03;
      lfo(0.06, 0.018, wg.gain); lfo(0.05, 220, wf.frequency);
      wind.connect(wf).connect(wg).connect(master); wind.start(0, rand(0, 4));
      every(0.12, 0.8, 'any', t => hit(t, rand(0.006, 0.022), rand(2000, 6500), rand(3, 8), rand(0.012, 0.045), panned(master, rand(-0.9, 0.9))), 0.5);   // lavın çıtırtısı
      every(8, 22, 'any', t => {                                  // uzaktan küçük gürleme
        const out = panned(master, rand(-0.5, 0.5));
        hit(t, rand(0.8, 1.6), rand(110, 190), 0.8, 0.07, out); tone(t, 0.5, [52, 34], 0.05, out, 'sine', 0.05);
      }, 6);
      window.flowersBoom = k => {                                 // sayfa fıskiyeyi başlatınca: gürültü süpürmesi + alçak vuruş
        if (ac.state !== 'running') return;                       // askıdayken saat durur: sesler birikip açılınca hep birden çalardı
        const t = ac.currentTime + 0.02, src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
        src.buffer = white; f.type = 'lowpass'; f.frequency.setValueAtTime(1400, t); f.frequency.exponentialRampToValueAtTime(70, t + 2.6);
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.5 * k, t + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t + 2.8);
        src.connect(f).connect(g).connect(master); src.start(t, rand(0, 4)); src.stop(t + 3);
        tone(t, 0.7, [46, 26], 0.32 * k, master, 'sine', 0.01);
        for (let i = 0; i < 14; i++) hit(t + 0.3 + i * rand(0.04, 0.2), rand(0.01, 0.03), rand(1800, 5500), 5, rand(0.02, 0.06), panned(master, rand(-0.9, 0.9)));
      };
      window.flowersRumble = (drive, lake) => rg.gain.setTargetAtTime(0.16 + 0.34 * drive + 0.08 * lake, ac.currentTime, 0.5);
    } else if (theme === 'polar') {                               // buzul lagünü: rüzgâr, uzak kıyı dalgası, buz çatırtısı, kuş, fok ve penguen sesleri
      ready = recording('sounds/sea.mp3', 0.07, 0.8).catch(err => console.warn('Dalga kaydı yüklenemedi', err));
      // Rüzgâr: süzgeçten geçen gürültü yavaş salınımlarla kabarıp söner; üstünde ince bir ıslık
      const wind = ac.createBufferSource(); wind.buffer = white; wind.loop = true;
      const lfo = (freq, depth, param) => { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = freq; g.gain.value = depth; o.connect(g).connect(param); o.start(); };
      const wf = ac.createBiquadFilter(), wg = ac.createGain();
      wf.type = 'bandpass'; wf.frequency.value = 520; wf.Q.value = 0.8; wg.gain.value = 0.05;
      lfo(0.07, 0.03, wg.gain); lfo(0.045, 180, wf.frequency);
      wind.connect(wf).connect(wg).connect(master);
      const wh = ac.createBiquadFilter(), whg = ac.createGain();
      wh.type = 'bandpass'; wh.frequency.value = 1500; wh.Q.value = 9; whg.gain.value = 0.012;
      lfo(0.11, 400, wh.frequency); lfo(0.05, 0.008, whg.gain);
      wind.connect(wh).connect(whg).connect(master);
      wind.start(0, rand(0, 4));
      every(14, 40, 'any', t => {                                 // buz çatırtısı ve iniltisi
        const out = panned(master, rand(-0.8, 0.8));
        for (let i = 0, n = 2 + Math.floor(Math.random() * 4); i < n; i++) hit(t + i * rand(0.03, 0.09), rand(0.03, 0.08), rand(1800, 3800), 1.5, rand(0.03, 0.07), out);
        tone(t + 0.1, rand(0.8, 1.6), [rand(260, 320), rand(200, 230)], 0.012, out, 'sawtooth', 0.2);
      }, 10);
      every(60, 120, 'any', t => {                                // uzaktan buzul kopması: gümbürtü ve su sıçraması
        const out = panned(master, rand(-0.6, 0.6));
        hit(t, 2.5, 320, 0.7, 0.08, out); hit(t + 0.15, 1.6, 900, 0.8, 0.05, out);
      }, 40);
      every(5, 14, 'day', t => {                                  // kutup sumrusu: tiz, cırtlak "kii-ar"
        const f = ac.createBiquadFilter();
        f.type = 'bandpass'; f.frequency.value = 3000; f.Q.value = 3; f.connect(panned(master, rand(-0.9, 0.9)));
        for (let i = 0, n = 1 + Math.floor(Math.random() * 3); i < n; i++) { tone(t, 0.22, [2500, 3300, 2300], rand(0.03, 0.06), f, 'sawtooth', 0.02); t += rand(0.3, 0.5); }
      }, 3);
      every(10, 24, 'any', t => gull(t, 1.4), 6);
      every(12, 30, 'any', t => {                                 // fok: hırıltılı havlama ve inilti
        const f = ac.createBiquadFilter();
        f.type = 'bandpass'; f.frequency.value = 650; f.Q.value = 2.5; f.connect(panned(master, rand(-0.8, 0.8)));
        const base = rand(300, 420);
        for (let i = 0, n = 1 + Math.floor(Math.random() * 3); i < n; i++) { tone(t, rand(0.25, 0.5), [base, base * 1.25, base * 0.85], rand(0.05, 0.09), f, 'sawtooth', 0.04); t += rand(0.45, 0.8); }
      }, 8);
      every(20, 45, 'day', t => {                                 // penguen sürüsü: anıran kısa çağrılar, sonda uzun bir ses
        const f = ac.createBiquadFilter();
        f.type = 'bandpass'; f.frequency.value = 1100; f.Q.value = 2; f.connect(panned(master, rand(-0.7, 0.7)));
        for (let i = 0, n = 4 + Math.floor(Math.random() * 4); i < n; i++, t += 0.16) tone(t, 0.12, [700, 900], 0.03, f, 'sawtooth', 0.01);
        tone(t + 0.05, 0.55, [750, 950, 800], 0.035, f, 'sawtooth', 0.03);
      }, 15);
    } else if (theme === 'ants') {                                // Avustralya bahçesi: okaliptüs hışırtısı, saksağan, uzak kookaburra, gece cırcır, yağmurda tıpırtı
      const wind = ac.createBufferSource(); wind.buffer = white; wind.loop = true;
      const lfo = (freq, depth, param) => { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = freq; g.gain.value = depth; o.connect(g).connect(param); o.start(); };
      const wf = ac.createBiquadFilter(), wg = ac.createGain();
      wf.type = 'bandpass'; wf.frequency.value = 2200; wf.Q.value = 0.7; wg.gain.value = 0.018;
      lfo(0.09, 0.012, wg.gain); lfo(0.05, 600, wf.frequency);
      wind.connect(wf).connect(wg).connect(master);
      // Yağmur: kısık, yumuşak hışırtı yatağı + yapraklara sık ve kısık tıpırtı + arada yapraktan düşen iri damla ("plip")
      const rl = ac.createBiquadFilter(), rh = ac.createBiquadFilter(), rg = ac.createGain();
      rl.type = 'lowpass'; rl.frequency.value = 3800; rl.Q.value = 0.5; rh.type = 'highpass'; rh.frequency.value = 450; rg.gain.value = 0;
      wind.connect(rl).connect(rh).connect(rg).connect(master);
      wind.start(0, rand(0, 4));
      let rain = 0;
      window.flowersRain = k => { rain = k; rg.gain.setTargetAtTime(0.05 * k, ac.currentTime, 1.5); };
      const tap = (t, out) => {                                   // tek damla: çok kısa, yumuşak süzgeçli tık
        const src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), d = rand(0.008, 0.02);
        src.buffer = white; f.type = 'bandpass'; f.frequency.value = rand(1800, 4200); f.Q.value = 1.2;
        g.gain.setValueAtTime(rand(0.004, 0.012) * (0.4 + rain), t); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
        src.connect(f).connect(g).connect(out); src.start(t, rand(0, 4)); src.stop(t + d + 0.01);
      };
      every(0.25, 0.25, 'any', t => {
        if (rain < 0.03) return;
        for (let i = 0, n = Math.round(rain * 14 * rand(0.6, 1.4)); i < n; i++) tap(t + rand(0, 0.25), panned(master, rand(-0.9, 0.9)));
        if (Math.random() < rain * 0.5) {                         // iri damla
          const tt = t + rand(0, 0.25), out = panned(master, rand(-0.8, 0.8));
          tone(tt, rand(0.05, 0.08), [rand(1500, 2300), rand(650, 950)], rand(0.008, 0.016), out, 'sine', 0.003);
        }
      }, 0.3);
      const magpieSong = t => {                                   // saksağan: flüt gibi, arada iki sesli, inip çıkan ötüş
        const out = panned(master, rand(-0.8, 0.8)), level = rand(0.02, 0.04);
        for (let i = 0, n = 4 + Math.floor(Math.random() * 6); i < n; i++) {
          const f = pick([523, 587, 659, 784, 880, 988, 1175, 1319]) * rand(0.98, 1.02), d = rand(0.08, 0.28);
          tone(t, d, [f, f * rand(0.9, 1.15)], level, out, 'triangle', 0.02);
          if (Math.random() < 0.35) tone(t, d, [f * 1.5, f * 1.4], level * 0.5, out, 'sine', 0.02);
          t += d + rand(0.02, 0.12);
        }
      };
      every(6, 18, 'day', magpieSong, 4);
      window.flowersCall = () => { if (ac.state === 'running') magpieSong(ac.currentTime + 0.05); };      // sayfa: saksağan inince ve kalkınca
      window.flowersGust = () => {                                // sayfa: esinti geçerken hışırtı kabarır
        const now = ac.currentTime;
        wg.gain.cancelScheduledValues(now); wg.gain.setTargetAtTime(0.055, now, 0.5); wg.gain.setTargetAtTime(0.018, now + 2.5, 1.2);
      };
      every(4, 12, 'day', t => songbird(t, master), 3);
      every(60, 150, 'day', t => {                                // uzak kookaburra kahkahası: alçak kıkırtı, sonra yükselip alçalan "ha"lar
        const f = ac.createBiquadFilter(), lp = ac.createBiquadFilter();
        f.type = 'bandpass'; f.frequency.value = 1300; f.Q.value = 1.4; lp.type = 'lowpass'; lp.frequency.value = 2500;
        f.connect(lp).connect(panned(master, rand(-0.9, 0.9)));
        const level = 0.035;
        for (let i = 0; i < 6; i++, t += 0.11) tone(t, 0.07, [520, 600], level * 0.6, f, 'sawtooth', 0.01);
        for (let i = 0, n = 18; i < n; i++) { const k = Math.sin(i / n * Math.PI), fr = 700 + 700 * k; tone(t, 0.09, [fr * 0.9, fr * 1.15, fr], level * (0.6 + 0.4 * k), f, 'sawtooth', 0.01); t += 0.12 - 0.03 * k; }
      }, 25);
      crickets();
    } else if (theme === 'space') {
      // Uğultu: kabarıp sönen yumuşak akor, arada sessizlik (sürekli ve boğuk katman yok)
      every(15, 24, 'any', t => {
        const dur = rand(11, 14), root = pick([196, 220, 247]), out = panned(master, rand(-0.4, 0.4));
        for (const [ratio, level] of [[1, 0.012], [1.006, 0.008], [1.5, 0.006], [2, 0.003]]) tone(t, dur, [root * ratio, root * ratio], level, out, 'sine', dur * 0.45);
      }, 1);
      every(25, 55, 'any', t => {                                 // uzaktan gelen yumuşak sinyal: iki-üç nota, her biri sönük yankısıyla
        const out = panned(master, rand(-0.8, 0.8)), base = pick([880, 988, 1175]);
        for (let i = 0, n = pick([2, 3]); i < n; i++) for (const [late, level] of [[0, 0.014], [0.42, 0.005]])
          tone(t + i * 0.28 + late, 0.5, [base * [1, 1.5, 1.25][i], base * [1, 1.5, 1.25][i]], level, out, 'sine', 0.04);
      }, 12);
    } else if (theme === 'glass') {                               // Sıvı Cam: çok sakin yüksek dağ esintisi
      const wind = ac.createBufferSource(); wind.buffer = white; wind.loop = true;
      const wf = ac.createBiquadFilter(), wg = ac.createGain(), lfo = ac.createOscillator(), lg = ac.createGain();
      wf.type = 'bandpass'; wf.frequency.value = 460; wf.Q.value = 0.7; wg.gain.value = 0.016;
      lfo.frequency.value = 0.06; lg.gain.value = 0.008; lfo.connect(lg).connect(wg.gain); lfo.start();
      wind.connect(wf).connect(wg).connect(master); wind.start(0, rand(0, 4));
    } else {                                                      // kasaba: su damlacıkları, serçe, martı, çan
      every(0.6, 2.2, 'any', t => hit(t, rand(0.05, 0.14), rand(1500, 2800), 3, rand(0.004, 0.012), panned(master, rand(-0.7, 0.7))), 1);   // su damlacıkları
      every(3, 11, 'day', t => songbird(t, master), 4);
      every(8, 22, 'day', gull, 12);
      every(60, 120, 'day', t => {                                // kilise çanı: uyumsuz üst sesler, uzun sönüş
        const out = panned(master, -0.3), n = pick([2, 3, 4]);
        for (let i = 0; i < n; i++) for (const [ratio, level, dur] of [[0.5, 0.03, 4], [1, 0.05, 3], [1.19, 0.025, 2.2], [2, 0.018, 1.6], [2.74, 0.012, 1], [4.07, 0.006, 0.6]])
          tone(t + i * 1.6, dur, [523 * ratio, 523 * ratio], level, out, 'sine', 0.005);
      }, 18);
      crickets();
    }

    let wasNight = null;
    function tick(until, night) {
      if (night !== wasNight) {
        for (const b of beds) b.mix.gain.setTargetAtTime(night ? b.night : 1, ac.currentTime, wasNight === null ? 0.01 : 1.5);
        wasNight = night;
      }
      for (const e of events) {
        if (e.next < ac.currentTime) e.next = ac.currentTime + 0.05;   // uzun aradan sonra birikmiş olaylar üst üste çalmasın
        while (e.next < until) {
          if (e.when === 'any' || (e.when === 'night') === night) e.play(e.next);
          e.next += rand(e.min, e.max);
        }
      }
    }
    return { master, tick, ready };
  }
  window.flowersAmbient = engine;                                 // tarayıcıda çevrimdışı ses ölçümü için

  let ac = null, eng = null, timer = 0, sleepT = 0;
  const tick = () => eng.tick(ac.currentTime + 2.5, window.flowersPhase === 3);   // zamanlayıcı saniyede bire kısılsa da boşluk olmaz
  function setVolume(v) {
    v = Math.max(0, Math.min(100, +v || 0));
    clearTimeout(sleepT);
    if (!v) {
      if (!ac) return;
      eng.master.gain.setTargetAtTime(0, ac.currentTime, 0.08);
      clearInterval(timer); timer = 0;
      sleepT = setTimeout(() => ac.suspend(), 500);               // ses kapalıyken işlemci harcanmaz
      return;
    }
    if (!ac) { ac = new AudioContext(); eng = engine(ac, THEME); eng.master.gain.value = 0; }
    ac.resume();
    eng.master.gain.setTargetAtTime(Math.pow(v / 100, 1.5), ac.currentTime, 0.15);   // kulağa doğrusal gelsin diye üslü
    if (!timer) { timer = setInterval(tick, 800); tick(); }
  }

  const host = window.chrome && window.chrome.webview;
  if (!new URLSearchParams(location.search).has('wallpaper')) return;
  window.flowersSound = setVolume;
  if (host) host.addEventListener('message', e => {
    const m = JSON.parse(e.data), v = m.v && m.v.vol;
    if ((m.t === 'settings' || m.t === 'reset') && typeof v === 'number') setVolume(v);
  });
})();
