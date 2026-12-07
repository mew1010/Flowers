// Video temaları: sayfanın adı themes.json'daki "page" ile eşleşir, adres oradaki "video"dan alınır.
// Ana program videoyu ilk seçimde bir kez indirir (media.local). İnene kadar resim ve "Yükleniyor" görünür: aynı anda buluttan akış
// indirmeyle bağlantıyı paylaşıp takılıyordu. 5 dakikada inmezse (ağ yok, indirme başarısız) buluttan oynar.
(async () => {
  const page = location.pathname.split('/').pop();
  const reg = await (await fetch('themes.json', { cache: 'no-store' })).json();
  const th = reg.themes.find(x => x.page === page);
  const v = document.querySelector('video');
  if (!th || !th.video) return;
  const local = 'https://media.local/' + th.video.split('/').pop();
  const PREVIEW = new URLSearchParams(location.search).has('preview');
  if (PREVIEW) { v.autoplay = false; v.preload = 'auto'; }   // ayar penceresi ikinci bir 1440p videoyu çözmesin: ilk kare yeter
  v.addEventListener('loadstart', () => { v.loop = v.src === local; });   // yerelde kesintisiz döngü
  v.addEventListener('ended', () => { v.src = local; });                   // buluttan oynarken tur sonunda inmiş dosyaya geç (yoksa error yeniden buluta döner)
  v.src = local;
  const start = Date.now();
  let wait = null, pct = null, loading = false;                                             // yükleniyor perdesi, ana programın bildirdiği inen yüzde
  const TR = (navigator.language || '').startsWith('tr');
  const label = () => (TR ? 'Yükleniyor…' : 'Loading…') + (pct == null ? '' : TR ? ' %' + pct : ' ' + pct + '%');
  const waiting = on => {
    if (on && !wait) {
      wait = Object.assign(document.createElement('div'), { textContent: label() });
      wait.style.cssText = 'position:fixed;inset:0;display:grid;place-items:center;font:600 22px system-ui,sans-serif;color:#fff;text-shadow:0 2px 12px #000;background:' + (th.thumb || '#000');
      document.body.append(wait);
    } else if (!on && wait) { wait.remove(); wait = null; }
  };
  v.addEventListener('loadeddata', () => waiting(false));
  // Yerel yoksa bekle ve 3 sn'de bir yeniden dene (önizleme tek kare için hemen buluttan alır); bulut bağlantısı kopar ya da süresi dolarsa (GitHub adresi 30 dk geçerli) önce yerele
  v.addEventListener('error', () => {
    if (loading) return;                                                   // indirme sürerken ana program haber verecek
    const onLocal = v.src === local, next = onLocal && (PREVIEW || Date.now() - start > 300000) ? th.video : local;
    if (onLocal && next === local) waiting(true);
    setTimeout(() => { if (!loading) v.src = next; }, next === local ? 3000 : 0);
  });
  // Ses yalnız duvar kâğıdında: ana program düzeyi gönderir (sessiz ya da başka ses çalıyorsa 0); önizleme sessiz kalır
  const handle = m => {
    if (m.t === 'load' && m.p) {                                           // ana program indiriyor: akış yok, perde ve yüzde; listeden çıkınca indi, yerelden aç
      const p = m.p[local.split('/').pop()];
      if (typeof p === 'number') { pct = p; if (!loading) { loading = true; v.removeAttribute('src'); v.load(); } waiting(true); wait.textContent = label(); }
      else if (loading) { loading = false; v.src = local; }
    }
    if (m.t === 'pause') m.v && !m.cover ? v.pause() : v.play().catch(() => { });   // pencereler örtünce ses sürsün diye video oynamaya devam eder (görüntü görünmez)
    const vol = m.v && m.v.vol;
    if ((m.t === 'settings' || m.t === 'reset') && typeof vol === 'number') { v.volume = Math.pow(Math.max(0, Math.min(100, vol)) / 100, 1.5) * Math.min(1, th.gain || 1); v.muted = !vol; }   // diğer temalardaki gibi üslü; gain: videonun kendi ses düzeyi (themes.json)
  };
  if (PREVIEW) { parent.postMessage(JSON.stringify({ t: 'ready' }), '*'); return; }
  const host = window.chrome && window.chrome.webview;
  if (!host) return;
  host.addEventListener('message', e => handle(JSON.parse(e.data)));
  host.postMessage('ready');
})();
