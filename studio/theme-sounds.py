# Piksel Şömine, Piksel Yağmur, Piksel Orman Yolu ve Piksel Noel Kavşağı'nın sesleri: python3 studio/theme-sounds.py → prototype/sounds/{fire,crackle,rain,drops,birds,songs,breeze,town,motors}.ogg (numpy, scipy ve ffmpeg ister)
# Zemin (fire, rain) sakin bir döngüdür; çıtırtılar ve damlalar gerçek kayıtlardan tek tek ayıklanır, ambient.js onları düzensiz aralıkla çalar: ses hiç tekrarlamaz.
# crackle ve drops eşit gözlere (SLOT sn) dizilir; kayıtların lisansları THIRD-PARTY.md'de.
import os, subprocess, tempfile, urllib.request
import numpy as np
from scipy.ndimage import median_filter, minimum_filter1d, percentile_filter, uniform_filter1d
from scipy.signal import butter, istft, sosfiltfilt, stft

SR, SLOT = 44100, 0.8
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'prototype', 'sounds')
CACHE = os.path.join(tempfile.gettempdir(), 'theme-sound-src'); os.makedirs(CACHE, exist_ok=True)
BLANKET = 'https://raw.githubusercontent.com/rafaelmardojai/blanket/master/data/resources/sounds/%s.ogg'
ESC = 'https://raw.githubusercontent.com/karolpiczak/ESC-50/master/audio/%s.wav'

def load(name, ch=1):
    url = (ESC if name[0].isdigit() else BLANKET) % name; path = os.path.join(CACHE, os.path.basename(url))
    if not os.path.exists(path): urllib.request.urlretrieve(url, path)
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-f', 'f32le', '-ac', str(ch), '-ar', str(SR), '-'], capture_output=True, check=True).stdout
    x = np.frombuffer(raw, np.float32).reshape(-1, ch).astype(float); live = np.where(np.abs(x).max(1) > 1e-4)[0]
    return x[live[0]:live[-1] + 1]
def filt(x, kind, hz, order=2): return sosfiltfilt(butter(order, hz, kind, fs=SR, output='sos'), x, axis=0)
def envelope(x, ms=4): return np.sqrt(np.maximum(uniform_filter1d((x ** 2).mean(1), int(SR * ms / 1000)), 0)) + 1e-9
def save(name, x, q):
    p = subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ac', str(x.shape[1]), '-ar', str(SR), '-i', '-', '-c:a', 'libvorbis', '-q:a', str(q), os.path.join(OUT, name + '.ogg')], input=x.astype(np.float32).tobytes()); assert p.returncode == 0
    print(name, round(len(x) / SR, 1), 'sn', os.path.getsize(os.path.join(OUT, name + '.ogg')) // 1024, 'KB')

# Kayıttaki tek tek duyulan vuruşlar: öncesi sessiz, tepesi zeminin çok üstünde; sesin kendi sönüşü bitene kadar alınır
def grains(name, lo, over, most):
    x = filt(load(name), 'highpass', lo); e = envelope(x)[::44]; floor = np.percentile(e, 25); out = []; i = 60
    while i < len(e) - 120:
        if e[i] < over * floor or e[i - 45:i - 4].max() > .25 * e[i:i + 25].max(): i += 1; continue
        quiet = 3 * floor; j = i + 40
        while j < min(len(e), i + 640) and e[j:j + 50].max() > quiet: j += 1
        a, b = max(0, (i - 4) * 44), min(len(x), (j + 60) * 44); g = x[a:b].copy()
        m, r = int(.002 * SR), min(len(g) // 2, int(.09 * SR)); g[:m] *= np.linspace(0, 1, m)[:, None]; g[-r:] *= (np.linspace(1, 0, r) ** 2)[:, None]
        out.append((e[i:j].max() / floor, g)); i = j + 30
    out.sort(key=lambda s: -s[0]); return [g for _, g in out[:most]]
def sheet(name, names, lo, over, most):
    n = int(SLOT * SR); all_ = []
    for s in names:
        got = grains(s, lo, over, most); print(' ', s, len(got)); all_ += got
    y = np.zeros((n * len(all_), 1))
    for i, g in enumerate(all_): g = g[:n - 400]; y[i * n:i * n + len(g)] = g / np.abs(g).max() * .8
    save(name, y, 5)

# Ani tepeleri zemine bastırır: geriye yalnız sürekli ses kalır
def smooth(x, k):
    e = envelope(filt(x, 'highpass', 500), 8)[::441]; base = percentile_filter(e, 35, 61)
    g = minimum_filter1d(np.minimum(1, k * base / e), 5); return x * np.interp(np.arange(len(x)), np.arange(len(g)) * 441, g)[:, None]

# Yavaş kabarmalar (rüzgâr vurması, uzaktan geçen araç) düzleştirilir; k: 0 dokunmaz, 1 tam düz
def level(x, k):
    e = envelope(x, 700)[::441]; e = np.convolve(np.pad(e, 100, 'edge'), np.ones(201) / 201, 'valid')
    return x * np.interp(np.arange(len(x)), np.arange(len(e)) * 441, (np.median(e) / e) ** k)[:, None]
# Kısa kayıtlardan uzun zemin: rastgele kayıttan rastgele parçalar karışarak dizilir, iki kulak ayrı parçalar duyar; döngü sezilmez
def stretch(clips, secs, piece=3.6, fade=1.2):
    rng = np.random.default_rng(5); n, f = int(piece * SR), int(fade * SR); w = np.ones(n); w[:f] = np.sin(np.linspace(0, np.pi / 2, f)); w[-f:] = w[:f][::-1]
    out = np.zeros((secs * SR + n, 2))
    for ch in range(2):
        for k, at in enumerate(range(0, secs * SR, n - f)): x = clips[(k * 3 + ch * 2) % len(clips)]; i = rng.integers(0, len(x) - n); out[at:at + n, ch] += x[i:i + n, 0] * w
    out = out[f:secs * SR]; m = out.mean(1, keepdims=True); return m + .6 * (out - m)

# Ateşin zemini: sakin yanan gerçek ateşlerin kısık sesi; gür çıtırtılar bastırılır (onları ambient.js çalar), incecik tıkırtılar kalır; rüzgâr gibi duran alçak uğultu kısılır
beds = [filt(load(n), 'highpass', 130, 3) for n in ('1-17808-A-12', '1-17808-B-12', '3-158476-A-12', '4-182368-A-12', '4-182369-A-12', '3-145774-A-12', '5-189212-A-12')]
beds = [x / np.percentile(envelope(x, 20), 40) * .01 for x in (level(smooth(x, 2.2), .85) for x in beds)]
f = stretch(beds, 63); f = .45 * f + .55 * filt(f, 'highpass', 450, 1); save('fire', np.clip(f * 2, -.9, .9), 4)
sheet('crackle', ['1-17808-A-12', '1-17808-B-12', '3-145774-A-12', '3-158476-A-12', '4-164661-A-12', '4-164661-B-12', '4-181563-A-12', '4-182368-A-12', '4-182369-A-12', '5-189212-A-12'], 150, 9, 5)
# Yağmurun zemini: gerçek kayıt ağırlaştırılır (0,72 hız: damlalar daha iri ve seyrek), tizi cam arkasındaki gibi biraz kısılır, uğultulu kabarmaları yumuşar
r = load('rain', 2)[:60 * SR]; n = int(len(r) / .72); r = np.stack([np.interp(np.arange(n) * .72, np.arange(len(r)), c) for c in r.T], 1)
r = level(filt(r, 'highpass', 110), .6); r = .7 * r + .3 * filt(r, 'lowpass', 5000, 1)
save('rain', r / np.sqrt((r ** 2).mean()) * .05, 4)
sheet('drops', ['2-73260-A-10', '2-81731-A-10', '2-87781-A-10', '2-101676-A-10', '2-72970-A-10', '2-82367-A-10'], 350, 3.2, 8)

# Orman Yolu'nun kuşları: gerçek kayıtlardan zemin hışırtısı frekans frekans ayıklanır, geriye yalnız ötüş kalır. birds uzun bir döngüdür; songs 5 sn'lik gözlerde tek tek ötüşler, arada çalınır
def birds_only(x, lo=700, k=2.6):
    f, t, S = stft(filt(x, 'highpass', lo, 3), SR, nperseg=2048, noverlap=1536, axis=0); M = np.abs(S).max(1, keepdims=True); floor = np.percentile(M, 25, axis=2, keepdims=True)
    g = np.clip((M / (floor * k + 1e-12) - 1) / 2, 0, 1); g = uniform_filter1d(uniform_filter1d(g, 5, axis=0), 7, axis=2)
    return istft(S * (.008 + .992 * g), SR, nperseg=2048, noverlap=1536, time_axis=2, freq_axis=0)[1].T
b = level(birds_only(load('birds', 2)[:105 * SR]), .45); save('birds', np.clip(b / np.sqrt((b ** 2).mean()) * .05, -.9, .9), 3)
calls = [birds_only(load(c))[:5 * SR] for c in ('2-122616-A-14', '3-181132-A-14', '4-182795-A-14', '4-223127-A-14')]; s = np.zeros((5 * SR * len(calls), 1))
for i, c in enumerate(calls): n = len(c); c = c / np.abs(c).max() * .6; c[-SR // 3:] *= np.linspace(1, 0, SR // 3)[:, None]; s[i * 5 * SR:i * 5 * SR + n] = c
save('songs', s, 4)
# Ağaçların arasındaki esinti: gerçek rüzgâr kaydı; gümbürtüsü ve tiz hışırtısı alınır, kısa kayıt döngüsü sezilmesin diye bir dakikaya yayılır, geriye yaprakların derinden gelen soluğu kalır
w = level(filt(filt(load('wind'), 'highpass', 320), 'lowpass', 1500, 1), .5); w = stretch([w], 60, 5, 2); save('breeze', np.clip(w / np.sqrt((w ** 2).mean()) * .05, -.9, .9), 3)

# Komşularının k katını aşan ince frekansları kısar: siren gibi öten tek ton gider, sesin gövdesi kalır
def calm(x, k, lo=140, hi=4500):
    f, t, S = stft(x, SR, nperseg=8192, noverlap=6144, axis=0); M = uniform_filter1d(np.abs(S), 9, axis=2); g = np.minimum(1, k * median_filter(M, (61, 1, 1)) / (M + 1e-12)); g[(f < lo) | (f > hi)] = 1
    return istft(S * g, SR, nperseg=8192, noverlap=6144, time_axis=2, freq_axis=0)[1].T[:len(x)]
# Noel Kavşağı'nın zemini: uzaktan akşam şehri. Kaydın konuşmasız, kornasız, yakın araçsız iki aralığı üç dakikaya yayılır; altında kapalı kapı ardından gelir gibi kısık bir kalabalık mırıltısı. Parçalar değişik hızlarda çalınır, yoksa aynı motorun sesi birkaç saniyede bir yinelenir
c = load('city'); c = [level(filt(c[int(a * SR):int(b * SR)], 'highpass', 70), .35) for a, b in ((9, 14.8), (18.4, 23.6))]; c = stretch([np.interp(np.arange(0, len(c[i]) - 1, v), np.arange(len(c[i])), calm(c[i], 2.2)[:, 0])[:, None] for i, v in ((0, 1), (1, .84), (0, .9), (1, 1), (0, 1.1))], 180, 4.4, 1.5)
m = stretch([level(filt(filt(load('coffee-shop'), 'highpass', 250), 'lowpass', 1100), .4)], 180, 5, 2); n = min(len(c), len(m)); rms = lambda x: np.sqrt((x ** 2).mean())
c = c[:n] / rms(c) + m[:n] / rms(m) * .35; c = level(filt(c, 'highpass', 80), .3); save('town', np.clip(c / rms(c) * .06, -.9, .9), 3)
# Motorlar: 5 sn'lik gözler; ilk dördü (iki otomobil, dizel taksi, kamyon) 3 sn'de bir kendini yineleyen dikişsiz döngüdür (ambient.js gözün 0,5-3,5 sn'sini döndürür), sonra kısa korna ve uzak çan
def cycle(name, at):
    n, k = 3 * SR, int(.8 * SR); x = calm(level(filt(load(name)[:, :1], 'highpass', 55), .8), 2.5, 300)[int(at * SR):][:n + k, 0]; w = np.linspace(0, np.pi / 2, k); y = x[:n].copy(); y[:k] = y[:k] * np.sin(w) + x[n:n + k] * np.cos(w)
    return np.tile(y / rms(y) * .12, 2)[:5 * SR - 2000]
def once(name, secs, peak):
    x = load(name)[:int(secs * SR), 0].copy(); r = int(.25 * SR); x[-r:] *= np.linspace(1, 0, r); return x / np.abs(x).max() * peak
slots = [cycle('3-154758-A-44', .3), cycle('5-243773-A-44', .3), cycle('3-119455-A-44', .3), cycle('3-128160-A-44', .3), once('5-179860-A-43', 1.2, .5), once('4-125825-B-46', 4.8, .5)]
y = np.zeros((5 * SR * len(slots), 1))
for i, x in enumerate(slots): y[i * 5 * SR:i * 5 * SR + len(x), 0] = x
save('motors', y, 5)
