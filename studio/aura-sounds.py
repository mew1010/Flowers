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
def loop(x, start, fade=3.0):
    n, f, s = DUR * SR, int(fade * SR), int(start * SR)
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
# Ağır dalgalanma (esintinin gücü): çember üstünde, 0..1
def swell(parts, lo=0.0, seed=1):
    r = np.random.default_rng(seed); t = np.arange(DUR * SR) / (DUR * SR); y = sum(np.sin(2 * np.pi * (k * t + r.random())) / k ** .5 for k in parts)
    y = (y - y.min()) / (y.max() - y.min()); return (lo + (1 - lo) * y)[:, None]
# Tek seferlik sesi döngünün içine koyar (sonu başa sarar)
def put(out, x, at, gain=1, pan=0.0):
    idx = (int(at * SR) + np.arange(len(x))) % len(out); out[idx, 0] += x[:, 0] * gain * min(1, 1 - pan); out[idx, 1] += x[:, 1] * gain * min(1, 1 + pan)
def shaped(x, a, r):
    e = np.minimum(1, np.arange(len(x)) / (a * SR)) * np.minimum(1, np.arange(len(x))[::-1] / (r * SR)); return x * e[:, None]

winter = [load('3-117504-A-16'), load('3-117504-B-16')]
breezeSrc = [load('wind'), load('5-117773-A-16'), load('1-29532-A-16')]
def wind(lo, hi, seed, depth=.35): return unit(band(texture(breezeSrc), lo, hi) * swell([1, 2, 3, 5], depth, seed))

def snow():        # karda dünya boğuk: yumuşak, alçak rüzgâr
    return wind(60, 900, 3, .45) + .28 * unit(band(texture(winter), 250, 1600) * swell([1, 3, 4], .1, 5))
def rain(): return loop(load('rain'), 20)
def leaves():      # ağaçlarda esinti, yerde sürüklenen kuru yaprak hışırtısı
    out = wind(120, 3800, 11, .3); crunch = band(np.concatenate([load('4-117630-A-25'), load('3-94342-A-25')]), 1400, None); g = np.zeros_like(out); gust = swell([1, 2, 3, 5], 0, 11)[:, 0]
    crunch = unit(crunch)
    for _ in range(900):
        at = rng.uniform(0, DUR); 
        if rng.random() > gust[int(at * SR) % len(gust)] ** 1.5: continue
        m = int(rng.uniform(.05, .22) * SR); a = rng.integers(0, len(crunch) - m); put(g, shaped(speed(crunch[a:a + m], rng.uniform(.85, 1.3)), .02, .03), at, rng.uniform(.05, .3), rng.uniform(-.8, .8))
    return out + 1.1 * g
birds = load('birds')
def blossom(): return unit(band(loop(birds, 12), 300, None)) + .45 * wind(150, 2200, 21)
def butterflies(): return unit(band(loop(birds, 66), 300, None)) + .3 * wind(200, 2600, 22)
def dandelion(): return wind(140, 3000, 23, .25) + .32 * unit(band(loop(birds, 96), 500, 7000))
def far_birds():   # yüksekte açık gök: esinti, uzakta kuşlar
    return wind(90, 1500, 24, .3) + .22 * unit(band(loop(birds, 40), 700, 3800))
def aurora():      # kutup gecesi: ince, soğuk rüzgâr
    return wind(50, 420, 31, .5) + .5 * unit(band(texture(winter, lo=.8, hi=.95), 350, 2600) * swell([1, 2, 5], .05, 33))
def night(): return band(loop(load('summer-night'), 6), 160, None)      # kayıttaki uğultu süzülür
def meteors(): return .75 * unit(band(loop(load('summer-night'), 20), 160, 6500)) + .5 * wind(80, 700, 41)
def bubbles(): return wind(200, 3200, 51, .4) + .2 * unit(band(loop(birds, 5), 900, 6000))
def jellyfish():   # su altı: tizi suyun yuttuğu akıntı ve arada yükselen kabarcıklar
    out = unit(band(loop(load('waves'), 30), 40, 300)) + .55 * unit(band(loop(load('stream'), 40), 90, 520, 3)); drops = [load('4-212604-A-15'), load('2-139748-A-15')]
    for _ in range(9):
        c = drops[rng.integers(2)]; peak = np.argmax(np.abs(c[:, 0])); a = max(0, peak - 200); one = speed(shaped(c[a:a + int(.16 * SR)], .004, .1), .55)
        at, pan = rng.uniform(0, DUR), rng.uniform(-.7, .7)
        for k in range(rng.integers(2, 6)): put(out, band(speed(one, 1 + k * .09), 120, 1100), at + k * rng.uniform(.07, .13), .35 / (np.abs(one).max() + 1e-6), pan)
    return out
def raindrops():   # içeriden cama vuran yağmur, uzakta gök gürültüsü
    out = .9 * unit(band(texture([load('2-73027-A-10'), load('2-72970-A-10')]), 80, 5200)) + .55 * unit(band(loop(load('rain'), 70), 60, 1300)); th = load('4-161519-A-19')
    put(out, shaped(band(th, 30, 380), .25, 2.2), 9.5, 1.5 / (rms(th) * 3 + 1e-6) * .9, -.35); return out
def balloons():    # yüksekte hafif rüzgâr, uzaktaki balonun brülörü ara ara kükrer
    out = wind(70, 1000, 61, .4); roar = np.concatenate([load('5-117773-A-16')] * 2)
    for at, d, g, pan in [(4, 2.6, 1.0, -.45), (15.5, 1.7, .6, .5)]: put(out, shaped(band(unit(roar[:int(d * SR)]), 160, 1500), .12, .5), at, g * 1.1, pan)
    return out

def loud(x):       # K ağırlıklı ortalama düzey (LUFS)
    y = sosfilt(butter(2, 60, 'highpass', fs=SR, output='sos'), x, axis=0); hi = sosfilt(butter(1, 1700, 'highpass', fs=SR, output='sos'), x, axis=0); y = y + .58 * hi
    return -.691 + 10 * np.log10(np.sum(np.mean(y ** 2, 0)))
def pop():         # sabun köpüğü: zarın yırtılışı (çok kısa tıslama) ve içindeki havanın minik "pıt"ı
    n = int(.09 * SR); t = np.arange(n) / SR; tear = band(rng.normal(size=(n, 2)), 3000, 12000) * np.exp(-t / .0035)[:, None]; body = (np.sin(2 * np.pi * (620 * t + 2200 * t ** 2)) * np.exp(-t / .011))[:, None]
    return shaped(tear * .5 + body * .5, .0004, .02)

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
