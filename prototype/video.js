// Video temaları: sayfanın adı themes.json'daki "page" ile eşleşir; "video" çözünürlük sırasıyla adreslerdir (quality ayarı sırayı seçer).
// Ana program seçilen videoyu bir kez indirir (media.local); inene kadar ya da bulunamazsa buluttan oynar.
(async () => {
  const page = location.pathname.split('/').pop();
  const reg = await (await fetch('themes.json', { cache: 'no-store' })).json();
  const th = reg.themes.find(x => x.page === page);
  const v = document.querySelector('video');
  if (!th || !th.video) return;
  const urls = [].concat(th.video);
  const DEF = ((th.groups || []).flatMap(g => g.params).find(p => p.key === 'quality') || {}).default || 0;
  let url = '', local = '';
  const load = q => {
    const next = urls[q] || urls[0];
    if (next === url) return;
    url = next; local = 'https://media.local/' + url.split('/').pop();
    v.src = local;
  };
  load(DEF);
  // Yerel yoksa buluttan; bulut bağlantısı kopar ya da süresi dolarsa (GitHub adresi 30 dk geçerli) önce yerele, olmazsa yeniden buluta
  v.addEventListener('error', () => { const next = v.src === local ? url : local; setTimeout(() => { if (url && v.src !== next) v.src = next; }, next === local ? 3000 : 0); });
  const PREVIEW = new URLSearchParams(location.search).has('preview');
  // Ses yalnız duvar kâğıdında: ana program düzeyi gönderir (sessiz ya da başka ses çalıyorsa 0); önizleme sessiz kalır
  const handle = m => {
    if (m.t === 'reset') load(DEF);
    if ((m.t === 'settings' || m.t === 'reset') && m.v && typeof m.v.quality === 'number') load(m.v.quality);
    if (PREVIEW) return;
    if (m.t === 'pause') m.v ? v.pause() : v.play().catch(() => { });
    const vol = m.v && m.v.vol;
    if ((m.t === 'settings' || m.t === 'reset') && typeof vol === 'number') { v.volume = Math.pow(Math.max(0, Math.min(100, vol)) / 100, 1.5); v.muted = !vol; }   // diğer temalardaki gibi üslü
  };
  if (PREVIEW) {
    addEventListener('message', e => { if (e.source === parent) handle(typeof e.data === 'string' ? JSON.parse(e.data) : e.data); });
    parent.postMessage(JSON.stringify({ t: 'ready' }), '*');
    return;
  }
  const host = window.chrome && window.chrome.webview;
  if (!host) return;
  host.addEventListener('message', e => handle(JSON.parse(e.data)));
  host.postMessage('ready');
})();
