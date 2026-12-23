# Aura'nın ses döngülerini üretir: python3 studio/aura-sounds.py → prototype/aura/sounds/*.wav (numpy, scipy ve ffmpeg ister)
# Hammadde gerçek kayıtlardır (listesi ve lisansları THIRD-PARTY.md'de); burada katmanlanır, dikişsiz döngüye çevrilir ve ses yükseklikleri eşitlenir.
# Çıktı IMA ADPCM stereo wav: host/AuraSound.cs bunu parça parça çözer.
import os, subprocess, sys, tempfile, urllib.request
import numpy as np
from scipy.signal import butter, sosfilt, sosfiltfilt

SR, DUR = 32000, 24
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', 'prototype', 'aura', 'sounds')
CACHE = os.environ.get('AURA_CACHE') or os.path.join(tempfile.gettempdir(), 'aura-sound-src')
BLANKET = 'https://raw.githubusercontent.com/rafaelmardojai/blanket/master/data/resources/sounds/%s.ogg'
ESC = 'https://raw.githubusercontent.com/karolpiczak/ESC-50/master/audio/%s.wav'
os.makedirs(OUT, exist_ok=True); os.makedirs(CACHE, exist_ok=True)
rng = np.random.default_rng(7)

def load(name):
    url = (ESC if name[0].isdigit() else BLANKET) % name
    path = os.path.join(CACHE, os.path.basename(url))
    if not os.path.exists(path): urllib.request.urlretrieve(url, path)
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'], capture_output=True, check=True).stdout
    x = np.frombuffer(raw, np.float32).reshape(-1, 2).astype(float)
    live = np.where(np.abs(x).max(1) > 1e-4)[0]                      # ESC kliplerinin sonundaki dolgu sessizliği
    return x[live[0]:live[-1] + 1]
def band(x, lo=None, hi=None, order=2):
    # döngü bozulmasın diye sinyal iki yanından kendisiyle uzatılıp süzülür
    n = len(x); y = np.concatenate([x, x, x])
    kind, w = ('bandpass', [lo, hi]) if lo and hi else ('highpass', lo) if lo else ('lowpass', hi)
    return sosfiltfilt(butter(order, w, kind, fs=SR, output='sos'), y, axis=0)[n:2 * n]
def rms(x): return np.sqrt(np.mean(x ** 2))
def unit(x): return x / (rms(x) + 1e-9)
def speed(x, k):
    t = np.arange(0, len(x) - 1, k)
    return np.stack([np.interp(t, np.arange(len(x)), x[:, c]) for c in range(2)], 1)
# Uzun kayıttan döngü: son kısım eşit güçle başa karışır
def loop(x, start, fade=3.0, dur=DUR):
    n, f, s = dur * SR, int(fade * SR), int(start * SR)
    y = x[s:s + n + f]; assert len(y) == n + f, 'kayıt kısa'
    u = np.linspace(0, np.pi / 2, f)[:, None]; out = y[:n].copy()
    out[:f] = y[:f] * np.sin(u) + y[n:] * np.cos(u)
    return out
# Kısa kliplerden kesintisiz doku: rastgele parçalar üst üste biner, kulaklar ayrı parçalar duyar; çember üstünde kurulduğu için dikişi yoktur
def texture(clips, piece=3.2, lo=.92, hi=1.08):
    n = DUR * SR; out = np.zeros((n, 2)); hop = piece / 2; count = round(DUR / hop); hop = DUR / count
    for ch in range(2):
        for i in range(count):
            c = unit(clips[rng.integers(len(clips))]); c = speed(c, rng.uniform(lo, hi)); m = min(int(hop * 2 * SR), len(c)); a = rng.integers(0, len(c) - m + 1)
            w = np.sin(np.linspace(0, np.pi, m)); idx = (int((i + ch * .5) * hop * SR) + np.arange(m)) % n
            out[idx, ch] += c[a:a + m, ch] * w
    return out
# Tek seferlik sesi döngünün içine koyar (sonu başa sarar)
def put(out, x, at, gain=1, pan=0.0):
    idx = (int(at * SR) + np.arange(len(x))) % len(out); out[idx, 0] += x[:, 0] * gain * min(1, 1 - pan); out[idx, 1] += x[:, 1] * gain * min(1, 1 + pan)
def shaped(x, a, r):
    e = np.minimum(1, np.arange(len(x)) / (a * SR)) * np.minimum(1, np.arange(len(x))[::-1] / (r * SR)); return x * e[:, None]

# Esinti: tek ve temiz rüzgâr kaydından 9 sn'lik parçalar. Yerleri, hızları ve güçleri değişir ki aynı kabarma tekrarlamasın;
# yalnız uçları karışır (çok katman üst üste binince trafik gibi duyuluyor), basları kesilir (motor gibi uğulduyor).
gust = load('wind')
def wind(lo, seed, hi=None):
    r = np.random.default_rng(seed); out = np.zeros((DUR * SR, 2)); m = 9 * SR; f = 3 * SR; u = np.sin(np.linspace(0, np.pi / 2, f))[:, None]
    for k, a in enumerate(r.permutation(4)):
        x = speed(gust, r.uniform(.86, 1.14)); one = x[int(a / 3 * (len(x) - m)):][:m].copy(); one[:f] *= u; one[-f:] *= u[::-1]
        put(out, one[:, ::-1] if k % 2 else one, k * 6, r.uniform(.6, 1.1))
    return unit(band(out, lo, hi))

def snow(): return wind(300, 21, 5000)        # karda dünya boğuk: yumuşak, alçak rüzgâr
def rain(): return loop(load('rain'), 20)
def leaves():      # ağaçlarda esinti, yerde sürüklenen kuru yaprakların ince çıtırtısı
    air, hiss = wind(320, 3), wind(1500, 11, 9000); t = np.arange(len(air)) / SR; flutter = np.abs(band(rng.normal(size=air.shape), 3, 14)); flutter /= flutter.mean()
    puff = sum(np.exp(-((t - c) / w) ** 2) for c, w in [(3, 1.1), (6.2, .8), (9.6, 1.4), (14.4, 1.2), (17.6, .7), (21.2, 1.1)])[:, None]     # yapraklar esinti geldikçe titreşir, arada susar
    out = .5 * air + unit(hiss * (.1 + puff) * (.45 + .55 * flutter)); dry = unit(band(np.concatenate([load('4-218304-A-25'), load('4-218304-B-25')]), 900, 4200)); g = np.zeros_like(out)
    for at in (2.2, 5.6, 8.8, 13.6, 17, 20.4):                     # esinti yaprakları öbek öbek kımıldatır
        long, side = rng.uniform(1.2, 2.4), rng.uniform(-.7, .7)
        for _ in range(int(long * 45)):
            m = int(rng.uniform(.03, .11) * SR); a = rng.integers(0, len(dry) - m); t = rng.beta(2, 2.6)
            put(g, shaped(dry[a:a + m], .015, .03), at + t * long, rng.uniform(.04, .3), np.clip(side + (t - .5) * .5, -.8, .8))
    return out + .4 * g
birds = load('birds')
def blossom(): return unit(band(loop(birds, 12, dur=48), 200, None))      # ötüşlerin tekrarı sezilmesin diye 48 sn
def butterflies(): return unit(band(loop(birds, 72, dur=48), 200, None))
def dandelion(): return wind(250, 6) + .6 * unit(band(loop(birds, 66), 400, None))
def far_birds(): return unit(band(loop(birds, 2, dur=48), 450, 6000))      # yüksekte açık gök, uzakta kuşlar
def aurora(): return wind(160, 4)       # kutup gecesi: açıkta esen rüzgâr
def night(): return band(loop(load('summer-night'), 6), 160, None)      # kayıttaki uğultu süzülür
def meteors(): return .5 * unit(band(loop(load('summer-night'), 20), 160, 6500)) + .5 * wind(250, 7)
def bubbles(): return unit(band(loop(birds, 98), 250, None))
def jellyfish():   # su altı: tizi suyun yuttuğu akıntı ve arada yükselen kabarcıklar
    out = .6 * unit(band(loop(load('waves'), 30), 70, 500)) + unit(band(loop(load('stream'), 40), 120, 1100)); drops = [load('4-212604-A-15'), load('2-139748-A-15')]
    for _ in range(9):
        c = drops[rng.integers(2)]; peak = np.argmax(np.abs(c[:, 0])); a = max(0, peak - 200); one = speed(shaped(c[a:a + int(.16 * SR)], .004, .1), .55)
        at, pan = rng.uniform(0, DUR), rng.uniform(-.7, .7)
        for k in range(rng.integers(2, 6)): put(out, band(speed(one, 1 + k * .09), 120, 1100), at + k * rng.uniform(.07, .13), .35 / (np.abs(one).max() + 1e-6), pan)
    return out
def raindrops(): return .9 * unit(band(texture([load('2-73027-A-10'), load('2-72970-A-10')]), 150, 5200)) + .55 * unit(band(loop(load('rain'), 70), 150, 1300))      # içeriden cama vuran yağmur
def balloons(): return unit(band(loop(birds, 18), 350, 3800))      # yüksekten duyulan kırlar: kuşlar uzak, tizleri havada yitmiş

def loud(x):       # K ağırlıklı ortalama düzey (LUFS)
    y = sosfilt(butter(2, 60, 'highpass', fs=SR, output='sos'), x, axis=0); hi = sosfilt(butter(1, 1700, 'highpass', fs=SR, output='sos'), x, axis=0); y = y + .58 * hi
    return -.691 + 10 * np.log10(np.sum(np.mean(y ** 2, 0)))
def pop():         # sabun köpüğü: zarın yırtılışı (çok kısa tıslama) ve içindeki havanın minik "pıt"ı
    n = int(.09 * SR); t = np.arange(n) / SR; tear = band(rng.normal(size=(n, 2)), 3000, 12000) * np.exp(-t / .005)[:, None]; body = (np.sin(2 * np.pi * (620 * t + 2200 * t ** 2)) * np.exp(-t / .008))[:, None]
    return shaped(tear * .5 + body * .45, .0004, .02)

TARGET = -27
def save(name, x):
    raw = np.clip(x, -1, 1).astype(np.float32).tobytes()
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-map_metadata', '-1', '-fflags', '+bitexact', '-c:a', 'adpcm_ima_wav', os.path.join(OUT, name + '.wav')], input=raw, check=True)
if __name__ == '__main__':
    todo = dict(snow=snow, rain=rain, leaves=leaves, blossom=blossom, aurora=aurora, fireflies=night, dandelion=dandelion, meteors=meteors, birds=far_birds, butterflies=butterflies, bubbles=bubbles, jellyfish=jellyfish, raindrops=raindrops, balloons=balloons)
    for name, fn in todo.items():
        if len(sys.argv) > 1 and name not in sys.argv[1:]: continue
        x = fn(); x = band(x, 35, None); x *= 10 ** ((TARGET - loud(x)) / 20); peak = np.abs(x).max()
        top = 9 * rms(x); x = np.where(np.abs(x) > top * .6, np.sign(x) * top * (.6 + .4 * np.tanh((np.abs(x) / top - .6) / .4)), x)     # mikrofona çarpan tek tük damla tıklaması yumuşar
        save(name, x); print('%-12s düzey %.1f  tepe %.2f  dikiş %.4f / olağan %.4f' % (name, loud(x), peak, np.abs(x[0] - x[-1]).max(), np.abs(np.diff(x, axis=0)).max()))
    p = pop(); save('pop', p / np.abs(p).max() * .3)
