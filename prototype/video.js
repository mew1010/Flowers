// Video temaları: sayfanın adı themes.json'daki "page" ile eşleşir, adres oradaki "video"dan alınır.
// Ana program videoyu ilk seçimde bir kez indirir (media.local); inene kadar ya da bulunamazsa buluttan oynar.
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
  // Yerel yoksa buluttan; bulut bağlantısı kopar ya da süresi dolarsa (GitHub adresi 30 dk geçerli) önce yerele, olmazsa yeniden buluta
  v.addEventListener('error', () => { const next = v.src === local ? th.video : local; setTimeout(() => { v.src = next; }, next === local ? 3000 : 0); });
  // Ses yalnız duvar kâğıdında: ana program düzeyi gönderir (sessiz ya da başka ses çalıyorsa 0); önizleme sessiz kalır
  const handle = m => {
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
