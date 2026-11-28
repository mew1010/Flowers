/* Tema sesleri: ses dosyası ve internet yok, hepsi WebAudio ile üretilir. Yalnız duvar kâğıdı sayfası çalar (önizleme susar).
   Ana programın ayar iletisindeki vol (0-100; ses kapalıyken 0) sesi belirler. Duraklatma ve gizlenme sesi kesmez. */
(() => {
  const PAGE = location.pathname.split('/').pop().replace('.html', '');
  const THEME = { flat: 'sea', maldives: 'lagoon', meadow: 'meadow', forest: 'forest', city: 'town' }[PAGE];
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = list => list[Math.floor(Math.random() * list.length)];

  const BREEZE = { sea: 0.05, lagoon: 0.04, meadow: 0.05, forest: 0.06, town: 0.04 };       // trim ile çarpılır; temalarda aynı duyulsun
  // Verilen ses bağlamında temanın seslerini kurar; tick(until, night) o ana kadarki olayları planlar
  function engine(ac, theme) {
    const master = ac.createGain(), trim = ac.createGain();
    trim.gain.value = { sea: 1, lagoon: 1, meadow: 1, forest: 1, town: 1 }[theme];   // temalar aynı yükseklikte duyulsun (çevrimdışı ölçümle)
    // Alçak uğultu kesilir: boğuk, baş ağrıtan gürültü kalmaz; tüm sesler 180 Hz üstünde, açık ve havadar duyulur
    const hp = ac.createBiquadFilter();
    hp.type = 'highpass'; hp.frequency.value = 180; hp.Q.value = 0.6;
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
    // Sürekli katman: gürültü → süzgeç → ses düzeyi. night: gece düzeyi çarpanı
    function bed(buf, type, freq, q, level, night = 1, pan = 0) {
      const src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), mix = ac.createGain();
      src.buffer = buf; src.loop = true; f.type = type; f.frequency.value = freq; f.Q.value = q; g.gain.value = level;
      const p = panned(master, pan);
      src.connect(f).connect(g).connect(mix).connect(p);
      src.start(0, rand(0, 4));
      const b = { f, g, mix, p, level, night };
      beds.push(b);
      return b;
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
    // Her temada hafif meltem uğultusu: sağda ve solda ayrı ayrı, yavaşça kabarıp diner
    const breeze = level => [-0.6, 0.6].forEach(pan => every(3.5, 8, 'any', gust(bed(white, 'bandpass', 1100, 0.4, level, 0.75, pan), 800, 1600), 1));

    // ---- Sesler ----
    function gull(t) {                                            // martı: burunsu, inip çıkan 2-5 çığlık
      const f = ac.createBiquadFilter();
      f.type = 'bandpass'; f.frequency.value = 1900; f.Q.value = 2.2;
      f.connect(panned(master, rand(-0.8, 0.8)));
      const base = rand(850, 1150), level = rand(0.05, 0.12);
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
    // Rüzgâr esintisi: katmanın düzeyi ve tınısı yavaşça yeni bir değere kayar
    const gust = (b, fmin, fmax) => t => {
      b.g.gain.setTargetAtTime(b.level * rand(0.6, 1.4), t, 2);
      b.f.frequency.setTargetAtTime(rand(fmin, fmax), t, 2.2);
    };

    if (theme === 'sea' || theme === 'lagoon') {
      const lagoon = theme === 'lagoon', K = lagoon ? 0.55 : 1;
      breeze(BREEZE[theme]);
      bed(white, 'bandpass', 1300, 0.3, 0.012 * K, 0.9, 0);       // uzaktan sürekli kıyı uğultusu
      const surge = bed(white, 'bandpass', 500, 0.35, 0.0005, 0.9);   // dalganın yükselip kırılması
      const foam = bed(white, 'highpass', 2600, 0.5, 0.0005, 0.85);   // köpük hışırtısı
      const wash = bed(white, 'bandpass', 1800, 0.45, 0.0005, 0.85);  // dalga çekilirken
      const fizz = panned(master, 0);
      every(lagoon ? 8 : 6.5, lagoon ? 13 : 10.5, 'any', t => {
        const k = rand(0.7, 1.25) * K, side = Math.random() < 0.5 ? -1 : 1, tc = t + rand(2.1, 2.6);
        // yaklaşma ve kırılma: ses yükselirken tonu açılır, kırılınca hızla söner
        surge.g.gain.setTargetAtTime(0.1 * k, t, 0.9);  surge.g.gain.setTargetAtTime(0.0005, tc, 1.3);
        surge.f.frequency.setTargetAtTime(1500, t, 1.2); surge.f.frequency.setTargetAtTime(500, tc + 0.5, 1.6);
        foam.g.gain.setTargetAtTime(0.045 * k, tc - 0.2, 0.3);  foam.g.gain.setTargetAtTime(0.0005, tc + 0.4, 1.1);
        wash.g.gain.setTargetAtTime(0.03 * k, tc + 0.7, 0.9);   wash.g.gain.setTargetAtTime(0.0005, tc + 2.2, 1.5);
        wash.f.frequency.setValueAtTime(2600, tc + 0.7);        wash.f.frequency.setTargetAtTime(1000, tc + 1.2, 1.6);
        for (const x of [surge, foam, wash]) { x.p.pan.setValueAtTime(side * -0.4, t); x.p.pan.linearRampToValueAtTime(side * 0.4, t + 6); }
        for (let i = 0, n = Math.round(14 * k); i < n; i++)      // çekilen köpüğün çıtırtısı
          hit(tc + 0.4 + rand(0, 3.5), rand(0.02, 0.05), rand(4500, 7500), 4, rand(0.005, 0.016), fizz);
      }, 2);
      if (lagoon) every(1.2, 3.5, 'any', t => hit(t, rand(0.08, 0.22), rand(2200, 4200), 3, rand(0.012, 0.03), panned(master, rand(-0.8, 0.8))), 1);   // lagünde su şapırtısı
      every(lagoon ? 25 : 9, lagoon ? 60 : 24, 'day', gull, 7);
    } else if (theme === 'meadow') {
      breeze(BREEZE.meadow);
      every(3, 7, 'any', gust(bed(white, 'bandpass', 4200, 0.7, 0.002, 0.6, 0.2), 3200, 5200), 2);   // otların hışırtısı
      every(1.2, 5, 'day', t => songbird(t, master), 2);
      crickets();
    } else if (theme === 'forest') {
      breeze(BREEZE.forest);
      every(2.5, 6, 'any', gust(bed(white, 'bandpass', 2600, 0.5, 0.0035, 0.6, 0.25), 1900, 3600), 2);   // yaprak hışırtısı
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
    } else {                                                      // kasaba: meltem, kıyıya vuran su, serçe, çan
      breeze(BREEZE.town);
      every(3, 7, 'any', gust(bed(white, 'bandpass', 2000, 0.5, 0.006, 0.8, -0.3), 1500, 2800), 1);   // nehrin akış sesi
      every(0.6, 2.2, 'any', t => hit(t, rand(0.05, 0.14), rand(2200, 4600), 3, rand(0.006, 0.02), panned(master, rand(-0.7, 0.7))), 1);   // su damlacıkları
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
    return { master, tick };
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
