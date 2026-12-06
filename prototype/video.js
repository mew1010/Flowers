// Video temaları: sayfanın adı themes.json'daki "page" ile eşleşir, adres oradaki "video"dan alınır.
// Ana program videoyu ilk seçimde bir kez indirir (media.local); inene kadar ya da bulunamazsa buluttan oynar.
(async () => {
  const page = location.pathname.split('/').pop();
  const reg = await (await fetch('themes.json', { cache: 'no-store' })).json();
  const th = reg.themes.find(x => x.page === page);
  const v = document.querySelector('video');
  if (!th || !th.video) return;
  const local = 'https://media.local/' + th.video.split('/').pop();
  v.src = local;
  // Yerel yoksa buluttan; bulut bağlantısı kopar ya da süresi dolarsa (GitHub adresi 30 dk geçerli) önce yerele, olmazsa yeniden buluta
  v.addEventListener('error', () => { const next = v.src === local ? th.video : local; setTimeout(() => { v.src = next; }, next === local ? 3000 : 0); });
  const PREVIEW = new URLSearchParams(location.search).has('preview');
  const handle = m => { if (m.t === 'pause' && !PREVIEW) m.v ? v.pause() : v.play().catch(() => { }); };
  if (PREVIEW) { parent.postMessage(JSON.stringify({ t: 'ready' }), '*'); return; }
  const host = window.chrome && window.chrome.webview;
  if (!host) return;
  host.addEventListener('message', e => handle(JSON.parse(e.data)));
  host.postMessage('ready');
})();
