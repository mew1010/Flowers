// Video temaları: sayfanın adı themes.json'daki "page" ile eşleşir, adres oradaki "video"dan alınır.
// Ana program videoyu ilk seçimde bir kez indirir (media.local). İnene kadar resim ve "Yükleniyor" görünür: aynı anda buluttan akış
// indirmeyle bağlantıyı paylaşıp takılıyordu. 5 dakikada inmezse (ağ yok, indirme başarısız) buluttan oynar.
(async () => {
  const page = location.pathname.split('/').pop();
  const reg = await (await fetch('themes.json', { cache: 'no-store' })).json();
  const th = reg.themes.find(x => x.page === page);
  const v = document.querySelector('video');
  if (!th || !th.video) return;
  const local = 'https://media.local/' + th.video.split('/').pop(), fileName = th.video.split('/').pop();
  const PREVIEW = new URLSearchParams(location.search).has('preview');
  if (PREVIEW) { v.autoplay = false; v.preload = 'metadata'; document.body.style.background = th.thumb || '#000'; }   // önizleme buluttan video çekmez; yalnızca inmiş yerelden ilk kareyi alır
  v.addEventListener('loadstart', () => { v.loop = v.src === local; });   // yerelde kesintisiz döngü
  v.addEventListener('ended', () => { v.src = local; });                   // buluttan oynarken tur sonunda inmiş dosyaya geç (yoksa error yeniden buluta döner)
  v.src = local;
  const start = Date.now();
  let wait = null, pct = null, loading = false, appLang = (navigator.language || '').slice(0, 2);   // yükleniyor perdesi, ana programın bildirdiği inen yüzde
  const isTr = () => appLang === 'tr';
  const label = () => (isTr() ? 'Yükleniyor…' : 'Loading…') + (pct == null ? '' : isTr() ? ' %' + pct : ' ' + pct + '%');
  const waiting = on => {
    if (PREVIEW) return;
    if (on && !wait) {
      wait = Object.assign(document.createElement('div'), { textContent: label() });
      wait.style.cssText = 'position:fixed;inset:0;display:grid;place-items:center;font:600 22px system-ui,sans-serif;color:#fff;text-shadow:0 2px 12px #000;background:' + (th.thumb || '#000');
      document.body.append(wait);
    } else if (!on && wait) { wait.remove(); wait = null; }
  };
  v.addEventListener('loadeddata', () => { v.style.opacity = '1'; waiting(false); });
  // Yerel yoksa bekle ve 3 sn'de bir yeniden dene (önizleme yerel inene dek arka plandaki küçük resmi gösterir); bulut bağlantısı kopar ya da süresi dolarsa önce yerele
  v.addEventListener('error', () => {
    if (PREVIEW) { v.style.opacity = '0'; return; }
    if (loading) return;                                                   // indirme sürerken ana program haber verecek
    const onLocal = v.src === local, next = onLocal && Date.now() - start > 300000 ? th.video : local;
    if (onLocal && next === local) waiting(true);
    setTimeout(() => { if (!loading) v.src = next; }, next === local ? 3000 : 0);
  });
  // Ses yalnız duvar kâğıdında: ana program düzeyi gönderir (sessiz ya da başka ses çalıyorsa 0); önizleme sessiz kalır
  const handle = m => {
    if (m.v && typeof m.v.lang === 'string') { appLang = m.v.lang; if (wait) wait.textContent = label(); }
    if (m.t === 'load' && m.p) {                                           // ana program indiriyor: akış yok, perde ve yüzde; listeden çıkınca indi, yerelden aç
      const p = m.p[fileName];
      if (typeof p === 'number') { pct = p; if (!loading) { loading = true; v.removeAttribute('src'); v.load(); } waiting(true); if (wait) wait.textContent = label(); }
      else if (loading || (PREVIEW && v.style.opacity === '0')) { loading = false; v.src = local; }
    }
    if (PREVIEW) return;
    // shortcut: ses videonun içinde olduğundan örtülüyken video çözümleme sürer, ayrı ses dosyası eklenirse video duraklatılabilir
    if (m.t === 'pause') { v.autoplay = !m.v || !!m.cover; v.autoplay ? v.play().catch(() => { }) : v.pause(); }   // autoplay açık kalırsa duraklamışken inen video kendiliğinden başlar
    const vol = m.v && m.v.vol;
    if ((m.t === 'settings' || m.t === 'reset') && typeof vol === 'number') { v.volume = Math.pow(Math.max(0, Math.min(100, vol)) / 100, 1.5) * Math.min(1, th.gain || 1); v.muted = !vol; }   // diğer temalardaki gibi üslü; gain: videonun kendi ses düzeyi (themes.json)
  };
  if (PREVIEW) {
    addEventListener('message', ev => { if (ev.source === parent) handle(typeof ev.data === 'string' ? JSON.parse(ev.data) : ev.data); });
    parent.postMessage(JSON.stringify({ t: 'ready' }), '*');
    return;
  }
  const host = window.chrome && window.chrome.webview;
  if (!host) return;
  host.addEventListener('message', ev => handle(JSON.parse(ev.data)));
  host.postMessage('ready');
})();
