/* Tema sesleri: internet yok; sahil, Maldivler ve İzlanda kıyısının dalgası sounds/sea.mp3, akvaryum fokurtusu sounds/aquarium.mp3, piksel temaların ateşi, yağmuru, treni ve fırtınası sounds/*.ogg kaydıdır, diğer sesler WebAudio ile üretilir. Yalnız duvar kâğıdı sayfası çalar (önizleme susar).
   Ana programın ayar iletisindeki vol (0-100; ses kapalıyken ya da başka ses çalarken 0) sesi belirler. Duraklatma ve gizlenme sesi kesmez. */
(() => {
  const PAGE = location.pathname.split('/').pop().replace('.html', '');
  const THEME = { flat: 'sea', maldives: 'sea', meadow: 'meadow', forest: 'forest', city: 'town', space: 'space', koi: 'aquarium', iceland: 'polar', volcano: 'volcano', ants: 'ants', liquidglass: 'glass', pixelfire: 'fire', pixelrain: 'rain', pixeltrain: 'train', pixellight: 'storm', pixelrace: 'race' }[PAGE];
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = list => list[Math.floor(Math.random() * list.length)];

  // Verilen ses bağlamında temanın seslerini kurar; tick(until, night) o ana kadarki olayları planlar
  function engine(ac, theme) {
    const master = ac.createGain(), trim = ac.createGain();
    trim.gain.value = { sea: 1, meadow: 1.8, forest: 1.8, town: 1, space: 1, aquarium: 1, polar: 1, volcano: 1.5, ants: 0.8, glass: 1, fire: 1, rain: 1, train: 1, storm: 1, race: 1.8 }[theme];   // temalar aynı yükseklikte duyulsun (çevrimdışı ölçümle)
    // Alçak uğultu kesilir: boğuk, baş ağrıtan gürültü kalmaz; tüm sesler 180 Hz üstünde, açık ve havadar duyulur
    const hp = ac.createBiquadFilter();
    hp.type = 'highpass'; hp.frequency.value = ['volcano', 'train', 'rain', 'storm', 'race'].includes(theme) ? 45 : 180; hp.Q.value = 0.6;   // volkanın, trenin ve gök gürültüsünün gümbürtüsü alçak kalır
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
    async function recording(url, level, night, seamless) {
      const g = ac.createGain(), mix = ac.createGain();
      g.gain.value = 0; g.connect(mix).connect(master);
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
      R.mix = (list, mood) => {
        if (!live()) return; const t = ac.currentTime; for (const c of crowd) c.g.gain.setTargetAtTime(c.level * (1 + 2.2 * mood), t, 0.5);
        motors.forEach((m, i) => { const o = list[i]; if (!o) { m.g.gain.setTargetAtTime(0, t, 0.3); return; } const [x, d, v, dop, rev] = o, n = (44 + v * 4.1) * dop * rev, near = Math.min(1, 60 / d); m.a.frequency.setTargetAtTime(n * 2, t, 0.08); m.b.frequency.setTargetAtTime(n, t, 0.08); m.f.frequency.setTargetAtTime(260 + 1500 * near * near, t, 0.1); m.p.pan.setTargetAtTime(Math.max(-0.8, Math.min(0.8, x)), t, 0.1); m.g.gain.setTargetAtTime((0.0024 + v * 0.00022) * near * near, t, 0.15); });
      };
      window.flowersRace = R;
    }

    let ready;                                                    // kayıt yüklenince çözülür (çevrimdışı ölçüm bekler)
    if (theme === 'sea') {                                        // sahil ve Maldivler
      ready = recording('sounds/sea.mp3', 0.15, 0.87).catch(err => console.warn('Dalga kaydı yüklenemedi', err));
      every(6, 16, 'any', t => gull(t, 2), 4);                    // martılar gece de öter; dalganın üstünde duyulsun
    } else if (theme === 'aquarium') {                            // akvaryum: hava taşının fokurtusu (motor uğultusu ve vınlama kayıttan ayıklandı)
      ready = recording('sounds/aquarium.mp3', 0.22, 1).catch(err => console.warn('Akvaryum kaydı yüklenemedi', err));
    } else if (theme === 'fire') {                                // Piksel Şömine: çıtırdayan odun
      ready = recording('sounds/fire.ogg', 0.5, 1).catch(err => console.warn('Ateş kaydı yüklenemedi', err));
    } else if (theme === 'rain') {                                // Piksel Yağmurlu Pencere
      ready = recording('sounds/rain.ogg', 0.45, 1).catch(err => console.warn('Yağmur kaydı yüklenemedi', err));
      thunder(0.3);
    } else if (theme === 'train') {                               // Piksel Tren Yolculuğu: rayların ritmi; tünelde yükselir
      ready = recording('sounds/train.ogg', 1, 1, true).then(g => { window.flowersTunnel = on => g.gain.setTargetAtTime(on ? 1.8 : 1, ac.currentTime, 0.25); }).catch(err => console.warn('Tren kaydı yüklenemedi', err));
      thunder(0.2);                                                // fırtınalı bölgelerdeki şimşek
    } else if (theme === 'storm') {                               // Piksel Deniz Feneri: dalga, fırtına, gök gürültüsü
      ready = Promise.all([recording('sounds/sea.mp3', 0.11, 1), recording('sounds/storm.ogg', 0.22, 1)]).catch(err => console.warn('Fırtına kaydı yüklenemedi', err));
      thunder(0.4);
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
      window.flowersCall = () => magpieSong(ac.currentTime + 0.05);      // sayfa: saksağan inince ve kalkınca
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
    } else if (theme === 'race') {                                // Piksel Yarış Stadyumu
      race();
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
