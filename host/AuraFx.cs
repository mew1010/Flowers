// Aura'nın çizimleri: kar, yağmur, sonbahar yaprakları, kiraz çiçekleri, kuzey ışıkları, ateş böcekleri.
// Hareket ve çizim yöntemi pixelfx kitaplığından uyarlanmıştır (MIT; Copyright (c) 2026 Patch, Hugo Duprez / Sprite Fusion); bkz. THIRD-PARTY.md.
// Windows'a bağlı değildir: yalnızca int[] tuvale çizer. Her çizim zamanın işlevidir; tek durum, kedinin dağıttığı yatan parçacıkların kısa kaydıdır (Kick); denemesi tests/AuraTest.cs'te.
// Tuval düşük çözünürlüklüdür (yaklaşık 640x360; ekrana tam sayı katıyla büyütülür). Parçacık sayıları pixelfx'in 320x180'lik sahnesine göre alanla orantılı çoğalır, boyları ve hızları piksel olarak aynen kalır.

using System;
using System.Collections.Generic;

static class AuraMath
{
    public const double Tau = Math.PI * 2;
    const uint Seed0 = 0x9e3779b9u;

    static uint Step(uint h, int n)
    {
        unchecked { h = (h ^ (uint)n) * 0x85ebca6bu; h ^= h >> 13; h *= 0xc2b2ae35u; return h ^ (h >> 16); }
    }
    // pixelfx'in rand(...) işlevi: tamsayılardan [0,1) arası deterministik sayı
    public static double Rand(int a, int b, int c) { return Step(Step(Step(Seed0, a), b), c) / 4294967296.0; }
    public static double Rand(int a, int b, int c, int d) { return Step(Step(Step(Step(Seed0, a), b), c), d) / 4294967296.0; }

    public static double Wrap(double x, double m) { return ((x % m) + m) % m; }
    public static int Wrap(int x, int m) { return ((x % m) + m) % m; }
    public static double Clamp(double x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
    public static double Smooth(double e0, double e1, double x) { double t = Clamp((x - e0) / (e1 - e0)); return t * t * (3 - 2 * t); }
    public static int Round(double x) { return (int)Math.Floor(x + 0.5); }   // JS Math.round

    public static int Hex(string s) { return Convert.ToInt32(s.Substring(1), 16); }
    public static int[] Pal(params string[] list) { var r = new int[list.Length]; for (int i = 0; i < r.Length; i++) r[i] = Hex(list[i]); return r; }
    public static int Mix(int a, int b, double t)
    {
        t = Clamp(t);
        int ar = (a >> 16) & 255, ag = (a >> 8) & 255, ab = a & 255, br = (b >> 16) & 255, bg = (b >> 8) & 255, bb = b & 255;
        return ((int)(ar + (br - ar) * t) << 16) | ((int)(ag + (bg - ag) * t) << 8) | (int)(ab + (bb - ab) * t);
    }

    // Kıvrık tek boyutlu / iki boyutlu değer gürültüsü [-1, 1]; ateş böceklerinin yolu için
    static double Noise2(double x, double y, int seed)
    {
        int ix = (int)Math.Floor(x), iy = (int)Math.Floor(y);
        double fx = x - ix, fy = y - iy, ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
        double a = Rand(ix, iy, seed), b = Rand(ix + 1, iy, seed), c = Rand(ix, iy + 1, seed), d = Rand(ix + 1, iy + 1, seed);
        double top = a + (b - a) * ux, bot = c + (d - c) * ux;
        return (top + (bot - top) * uy) * 2 - 1;
    }
    // Döngüde başa dönen gürültü: faz 0 ve 1'de aynı değer
    public static double LoopNoise(double phase, double radius, int seed)
    {
        double a = phase * Tau;
        return Noise2(Math.Cos(a) * radius + 50, Math.Sin(a) * radius + 50, seed);
    }

    // Döşenen sabit gürültü alanı (kuzey ışıkları ve yağmur yelleri); bir kez üretilir
    public sealed class Field { public int W, H; public float[] D; }
    static readonly Dictionary<string, Field> fields = new Dictionary<string, Field>();
    public static Field MakeField(int seed, int w, int h, int[] cells)
    {
        string key = seed + "|" + w + "|" + h + "|" + string.Join(",", Array.ConvertAll(cells, delegate(int c) { return c.ToString(); }));
        Field f;
        if (fields.TryGetValue(key, out f)) return f;
        var d = new float[w * h];
        double amp = 0.5, total = 0;
        foreach (int n in cells)
        {
            double cs = (double)w / n;
            int rows = Math.Max(1, Round(h / cs));
            for (int y = 0; y < h; y++)
                for (int x = 0; x < w; x++)
                {
                    double gx = x / cs, gy = ((double)y / h) * rows;
                    int ix = (int)Math.Floor(gx), iy = (int)Math.Floor(gy);
                    double u = gx - ix, v = gy - iy, su = u * u * (3 - 2 * u), sv = v * v * (3 - 2 * v);
                    double a = Rand(Wrap(ix, n), Wrap(iy, rows), seed, n), b = Rand(Wrap(ix + 1, n), Wrap(iy, rows), seed, n);
                    double c = Rand(Wrap(ix, n), Wrap(iy + 1, rows), seed, n), e = Rand(Wrap(ix + 1, n), Wrap(iy + 1, rows), seed, n);
                    double top = a + (b - a) * su, bot = c + (e - c) * su;
                    d[y * w + x] += (float)((top + (bot - top) * sv) * amp);
                }
            total += amp;
            amp *= 0.5;
        }
        for (int i = 0; i < d.Length; i++) d[i] = (float)(d[i] / total);
        f = new Field { W = w, H = h, D = d };
        fields[key] = f;
        return f;
    }
    public static double Sample(Field f, double u, double v)
    {
        int x = (int)Math.Floor(u), y = (int)Math.Floor(v), m = f.W - 1, n = f.H - 1;
        double fx = u - x, fy = v - y;
        int x0 = x & m, x1 = (x + 1) & m, y0 = (y & n) * f.W, y1 = ((y + 1) & n) * f.W;
        double a = f.D[y0 + x0], b = f.D[y0 + x1], c = f.D[y1 + x0], e = f.D[y1 + x1];
        return a + (b - a) * fx + (c - a + (a - b - c + e) * fx) * fy;
    }
}

// Düşük çözünürlüklü tuval: önceden çarpılmış ARGB (0xAARRGGBB). Işık (Light) alfayı değiştirmeden renk ekler; UpdateLayeredWindow bunu toplamalı ışık olarak gösterir
sealed class AuraCanvas
{
    public readonly int W, H;
    public readonly int[] Buf;
    // Zemin: görev çubuğunun üst kenarı (tuval satırı). Kedi: zemindeyken ayaklarının x'i, yarıçapı ve yürüyüp yürümediği (parçacıkları dağıtır)
    public double Floor, CatX, CatR;
    public bool CatMoving;
    static readonly double[] Bayer = { 0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5 };
    static AuraCanvas() { for (int i = 0; i < 16; i++) Bayer[i] = (Bayer[i] + 0.5) / 16; }

    public AuraCanvas(int w, int h) { W = w; H = h; Buf = new int[w * h]; Floor = h - 1; }
    public void Clear() { Array.Clear(Buf, 0, Buf.Length); }

    // Dağınık (dither) piksel: a < 1 iken Bayer eşiğinin altındakiler atlanır
    public void Put(int x, int y, int c, double a)
    {
        if ((uint)x >= (uint)W || (uint)y >= (uint)H) return;
        if (a < 1 && a <= Bayer[((y & 3) << 2) | (x & 3)]) return;
        Buf[y * W + x] = unchecked((int)0xFF000000) | c;
    }
    public void Px(double x, double y, int c) { Put((int)Math.Floor(x), (int)Math.Floor(y), c, 1); }
    // Piksel altı konumlu yumuşak nokta: dört komşuya dağılır (hareket basamaklı değil akıcı görünür); (x, y) pikselin köşesine göre sürekli konum
    public void Soft(double x, double y, int c, double a)
    {
        double fx = x - 0.5, fy = y - 0.5;
        int ix = (int)Math.Floor(fx), iy = (int)Math.Floor(fy);
        double dx = fx - ix, dy = fy - iy;
        BlendPx(ix, iy, c, a * Math.Min(1, (1 - dx) * (1 - dy) * 1.5));
        BlendPx(ix + 1, iy, c, a * Math.Min(1, dx * (1 - dy) * 1.5));
        BlendPx(ix, iy + 1, c, a * Math.Min(1, (1 - dx) * dy * 1.5));
        BlendPx(ix + 1, iy + 1, c, a * Math.Min(1, dx * dy * 1.5));
    }
    public void Dot(double x, double y, int c, double a) { if (a > 0) Put((int)Math.Floor(x), (int)Math.Floor(y), c, a); }

    public void BlendPx(int x, int y, int c, double a)
    {
        if (a <= 0.004 || (uint)x >= (uint)W || (uint)y >= (uint)H) return;
        if (a > 1) a = 1;
        int i = y * W + x, d = Buf[i];
        double ia = 1 - a, da = ((d >> 24) & 255) / 255.0;
        int r = (int)(((c >> 16) & 255) * a + ((d >> 16) & 255) * ia), g = (int)(((c >> 8) & 255) * a + ((d >> 8) & 255) * ia), b = (int)((c & 255) * a + (d & 255) * ia);
        int oa = (int)((a + da * ia) * 255);
        Buf[i] = (oa << 24) | (r << 16) | (g << 8) | b;
    }
    public void Blend(double x, double y, int c, double a) { BlendPx((int)Math.Floor(x), (int)Math.Floor(y), c, a); }

    public void AddPx(int x, int y, int c, double k)
    {
        if (k <= 0.004 || (uint)x >= (uint)W || (uint)y >= (uint)H) return;
        int i = y * W + x, d = Buf[i];
        int r = Math.Min(255, (int)(((d >> 16) & 255) + ((c >> 16) & 255) * k)), g = Math.Min(255, (int)(((d >> 8) & 255) + ((c >> 8) & 255) * k)), b = Math.Min(255, (int)((d & 255) + (c & 255) * k));
        Buf[i] = (d & unchecked((int)0xFF000000)) | (r << 16) | (g << 8) | b;
    }
    public void Light(double x, double y, int c, double k) { AddPx((int)Math.Floor(x), (int)Math.Floor(y), c, k); }

    // Yumuşak ışık hâlesi
    public void Glow(double x, double y, double r, int c, double k)
    {
        if (r < 1 || k <= 0.004) return;
        int x0 = Math.Max(0, (int)Math.Floor(x - r)), x1 = Math.Min(W - 1, (int)Math.Ceiling(x + r));
        int y0 = Math.Max(0, (int)Math.Floor(y - r)), y1 = Math.Min(H - 1, (int)Math.Ceiling(y + r));
        for (int py = y0; py <= y1; py++)
        {
            double dy = (py + 0.5 - y) / r;
            for (int px = x0; px <= x1; px++)
            {
                double dx = (px + 0.5 - x) / r, d = dx * dx + dy * dy;
                if (d >= 1) continue;
                double f = 1 - Math.Sqrt(d);
                AddPx(px, py, c, f * f * k);
            }
        }
    }

    // Yumuşak (piksel altı) çizgi; alfa başta a0, sonda a1
    public void Line(double x0, double y0, double x1, double y1, int c, double a0, double a1)
    {
        double dx = x1 - x0, dy = y1 - y0;
        int n = (int)Math.Ceiling(Math.Max(Math.Abs(dx), Math.Abs(dy)) * 1.5) + 1;
        for (int i = 0; i <= n; i++)
        {
            double u = (double)i / n;
            Soft(x0 + dx * u, y0 + dy * u, c, (a0 + (a1 - a0) * u) * 0.6);
        }
    }

    // Katı piksellerin sağ-alt kenarına koyu, yarı saydam gölge: açık renkli pencerelerin üstünde de seçilsin (beyaz kar beyaz sayfada kaybolmasın).
    // Komşu katı değilse (boş ya da yalnız ışık hâlesi) gölge üstüne bindirilir
    public void Edge(int c, double a)
    {
        for (int y = H - 2; y >= 0; y--)
            for (int x = W - 2; x >= 0; x--)
            {
                uint al = (uint)Buf[y * W + x] >> 24;
                if (al >= 64 && ((uint)Buf[(y + 1) * W + x + 1] >> 24) < al) BlendPx(x + 1, y + 1, c, a * al / 255.0);
            }
    }
}

// Tuvali ekrana "s" kat büyütür: yumuşak (çift doğrusal, önceden çarpılmış ARGB) ya da en yakın komşu. Boş yerler hızlı geçilir: tuval çoğunlukla boştur
sealed class AuraUpscaler
{
    int[] hrows, wt;
    bool[] isPrev;
    static int Lerp(int a, int b, int w)   // w: b'nin ağırlığı, 0..256
    {
        uint ua = (uint)a, ub = (uint)b, iw = (uint)(256 - w), uw = (uint)w;
        uint rb = (((ua & 0x00FF00FFu) * iw + (ub & 0x00FF00FFu) * uw) >> 8) & 0x00FF00FFu;
        uint ag = (((ua >> 8) & 0x00FF00FFu) * iw + ((ub >> 8) & 0x00FF00FFu) * uw) & 0xFF00FF00u;
        return (int)(rb | ag);
    }

    // dst: (W*s) x (H*s) piksel
    public void Run(AuraCanvas q, int s, int[] dst, bool smooth)
    {
        int w = q.W, h = q.H, bw = w * s;
        int[] src = q.Buf;
        if (!smooth)
        {
            for (int y = 0; y < h; y++)
            {
                int o = y * bw * s;
                for (int x = 0, d = o; x < w; x++)
                {
                    int p = src[y * w + x];
                    for (int k = 0; k < s; k++) dst[d++] = p;
                }
                for (int k = 1; k < s; k++) Array.Copy(dst, o, dst, o + k * bw, bw);
            }
            return;
        }
        if (hrows == null || hrows.Length != h * bw) hrows = new int[h * bw];
        if (wt == null || wt.Length != s) { wt = new int[s]; isPrev = new bool[s]; for (int j = 0; j < s; j++) { double pos = (j + 0.5) / s - 0.5; isPrev[j] = pos < 0; wt[j] = (int)Math.Round((pos < 0 ? pos + 1 : pos) * 256); } }
        // yatay: her tuval satırı s kat genişler
        for (int y = 0; y < h; y++)
        {
            int o = y * w, ho = y * bw;
            for (int x = 0, d = ho; x < w; x++, d += s)
            {
                int p = src[o + x], pv = x > 0 ? src[o + x - 1] : p, nx = x < w - 1 ? src[o + x + 1] : p;
                if (p == pv && p == nx) { for (int j = 0; j < s; j++) hrows[d + j] = p; continue; }
                for (int j = 0; j < s; j++) hrows[d + j] = isPrev[j] ? Lerp(pv, p, wt[j]) : Lerp(p, nx, wt[j]);
            }
        }
        // dikey: her çıkış satırı iki komşu satırın karışımı
        for (int y = 0; y < h; y++)
            for (int k = 0; k < s; k++)
            {
                int cur = y * bw, od = (y * s + k) * bw, nb, wn;   // nb: karıştırılan komşu satır, wn: ağırlığı (0..256)
                if (isPrev[k]) { nb = y > 0 ? cur - bw : cur; wn = 256 - wt[k]; }
                else { nb = y < h - 1 ? cur + bw : cur; wn = wt[k]; }
                if (nb == cur || wn == 0) { Array.Copy(hrows, cur, dst, od, bw); continue; }
                for (int x = 0; x < bw; x++)
                {
                    int pa = hrows[cur + x], pb = hrows[nb + x];
                    dst[od + x] = pa == pb ? pa : Lerp(pa, pb, wn);
                }
            }
    }
}

abstract class AuraEffect
{
    // Hafif, orta, yoğun: parçacık sayısının pixelfx'in özgün sahnesine oranı (özgün sayı "orta ile yoğun" arasındadır)
    public static readonly double[] Levels = { 0.14, 0.42, 0.9 };
    protected virtual double[] Table { get { return Levels; } }
    public static readonly string[] Ids = { "snow", "rain", "leaves", "blossom", "aurora", "fireflies" };

    public static AuraEffect Create(string id)
    {
        switch (id)
        {
            case "snow": return new SnowFx();
            case "rain": return new RainFx();
            case "leaves": return new LeavesFx();
            case "blossom": return new BlossomFx();
            case "aurora": return new AuroraFx();
            case "fireflies": return new FirefliesFx();
        }
        return null;
    }

    // t: saniye (sınırsız büyüyebilir; çizimler kendi döngüsüne göre mod alır), level 1..3, frame: kare sayacı
    public abstract void Draw(AuraCanvas q, double t, int level, int frame);
    public virtual bool Outlined { get { return false; } }
    public virtual bool Smooth { get { return true; } }   // ekrana büyütürken çift doğrusal (yumuşak); kuzey ışıkları zaten yumuşak ve yoğun: en yakın komşu

    // Tuval alanının pixelfx'in 320x180'ine oranı ve seviyeye göre parçacık sayısı
    protected int Count(AuraCanvas q, double n, int level)
    {
        double lf = Table[Math.Max(0, Math.Min(2, level - 1))];
        return Math.Max(1, AuraMath.Round(n * q.W * q.H / 57600.0 * lf));
    }
    // Kedi zeminde yürürken değdiği yatan parçacıklar bir kez "tekmelenir" ve uçup gider (kayıt: parçacık anahtarı -> an). Başında Begin(t) çağrılır
    double now;
    readonly Dictionary<long, double> kicked = new Dictionary<long, double>();
    protected const double Slow = 0.63;                 // yağışlar yavaş akar: çizim zamanı bu çarpanla ilerler
    // Seviye değişince parçacıklar bir anda belirip kaybolmasın: yeni açılan yuva bir sonraki düşüşünde tepeden başlar, kapanan yuva geçerli düşüşünü bitirip çekilir
    const int Cap = 4096, Layers = 4;
    readonly long[] from = new long[Layers * Cap], to = new long[Layers * Cap];
    readonly bool[] seen = new bool[Layers * Cap];
    readonly int[] hi = new int[Layers], hiNow = new int[Layers];
    bool started, booting;
    // Döngünün her turundaki yuva sayısı yerine kullanılacak üst sınır: kapanan ama düşüşünü bitiren yuvalar da dolaşılır
    protected int Bound(int layer, int n) { return Math.Max(n, hi[layer]); }
    protected long Fall(double D, int m, int k) { return (long)Math.Floor(now / D) * m + k; }
    protected bool Alive(int layer, int i, int n, long fall)
    {
        if (i >= Cap) return i < n;
        int id = layer * Cap + i;
        if (!seen[id]) { seen[id] = true; from[id] = booting ? long.MinValue : fall + 1; to[id] = long.MaxValue; }
        if (i < n) { if (to[id] != long.MaxValue) { if (fall > to[id]) from[id] = fall + 1; to[id] = long.MaxValue; } }
        else if (to[id] == long.MaxValue) to[id] = fall;
        bool on = fall >= from[id] && fall <= to[id];
        if (on && i >= hiNow[layer]) hiNow[layer] = i + 1;
        return on;
    }
    // Yuva o düşüşte görünür mü (durumu değiştirmez): sıçrama gibi geçmiş düşüşlere bakanlar için
    protected bool On(int layer, int i, long fall) { return i >= Cap || (fall >= from[layer * Cap + i] && fall <= to[layer * Cap + i]); }
    protected double Begin(double t)
    {
        booting = !started; started = true;
        Array.Copy(hiNow, hi, Layers); Array.Clear(hiNow, 0, Layers);
        now = t *= Slow;
        if (kicked.Count > 300)
        {
            var old = new List<long>();
            foreach (KeyValuePair<long, double> kv in kicked) if (now - kv.Value > 12 || kv.Value > now) old.Add(kv.Key);
            foreach (long k in old) kicked.Remove(k);
        }
        return t;
    }
    // Anahtar: katman, sıra, mutlak düşüş numarası (döngü sayısı x düşüş/döngü + k)
    protected long Key(int layer, int i, double D, int m, int k) { return ((long)layer << 52) ^ ((long)i << 36) ^ ((long)Math.Floor(now / D) * m + k); }
    // Yatan parçacık: kedi değdiyse (x,y) savrulur, a azalır; uçup bittiyse false
    protected bool Kick(AuraCanvas q, long key, ref double x, ref double y, ref double a)
    {
        if (q.CatMoving && Math.Abs(x - q.CatX) < q.CatR && !kicked.ContainsKey(key)) kicked[key] = now;
        double t0;
        if (!kicked.TryGetValue(key, out t0)) return true;
        double age = (now - t0) / Slow;   // uçuş gerçek zamanda 0.8 sn
        if (age > 0.8) return false;
        double h = (key * 2654435761L & 255) / 255.0, dir = x >= q.CatX ? 1 : -1;
        x += dir * age * (30 + 40 * h);
        y -= Math.Sin(age / 0.8 * Math.PI) * (4 + 7 * h);
        a *= 1 - age / 0.8;
        return true;
    }
    // Yağan parçacık: m kez düşer, her düşüş başka yerde (pixelfx trips)
    protected static void Trip(double t, double D, int i, int seed, int m0, int m1, out int m, out int k, out double u)
    {
        m = m0 + (int)Math.Floor(AuraMath.Rand(seed, i, 72) * (m1 - m0 + 1));
        double s = (t / D) * m + AuraMath.Rand(seed, i, 71), kf = Math.Floor(s);
        k = (int)kf;
        u = s - kf;
    }
}

// ---------- Kar ----------
sealed class SnowFx : AuraEffect
{
    const double D = 18;
    static readonly int[] C = AuraMath.Pal("#0c1020", "#161d36", "#24304f", "#3a4a72", "#5f74a3", "#93abd6", "#cfe0fa", "#ffffff");
    const int White = 0xffffff;
    // uzaktan yakına: sayı, düşüş/döngü (en az, en çok), salınım (en az, en çok), rüzgâr, esinti
    static readonly double[][] Ly = {
        new double[] { 230, 1, 2, 1, 3, 3, 0.4 },
        new double[] { 140, 2, 3, 3, 7, 6, 0.7 },
        new double[] { 24, 2, 3, 8, 15, 9, 1 } };
    static double Gust(double t) { return 10 * Math.Sin(AuraMath.Tau * t / D + 0.6) + 4 * Math.Sin(AuraMath.Tau * 2 * t / D + 2.1); }
    public override bool Outlined { get { return true; } }

    public override void Draw(AuraCanvas q, double t, int level, int frame)
    {
        t = Begin(t) % D;
        for (int L = 0; L < 3; L++) Layer(q, t, L, level);
    }

    void Layer(AuraCanvas q, double t, int L, int level)
    {
        double[] ly = Ly[L];
        int sd = 6 * 13 + L, n = Count(q, ly[0], level), nl = Bound(L, n);
        for (int i = 0; i < nl; i++)
        {
            int m, k; double u;
            Trip(t, D, i, sd, (int)ly[1], (int)ly[2], out m, out k, out u);
            if (!Alive(L, i, n, Fall(D, m, k))) continue;
            int j = AuraMath.Wrap(k, m);
            double air = L == 0 ? 1 : L == 1 ? 0.72 : 0.66;   // sürenin bu kadarı havada, kalanı zeminde yatar (sonra söner)
            bool rest = u >= air;
            double dur = D / m, age = Math.Min(u, air) * dur;
            double sw = ly[3] + AuraMath.Rand(sd, i, j, 3) * (ly[4] - ly[3]), f = 0.25 + AuraMath.Rand(sd, i, j, 4) * 0.35, ph = AuraMath.Rand(sd, i, j, 5) * AuraMath.Tau;
            double x0 = -15 + AuraMath.Rand(sd, i, j, 2) * (q.W + 30), born = t - u * dur;
            double x = x0 + ly[5] * age + (Gust(born + age) - Gust(born)) * ly[6] + sw * Math.Sin(AuraMath.Tau * f * age + ph);
            double y1 = L == 0 ? q.H * (0.33 + AuraMath.Rand(sd, i, j, 1) * 0.59) : q.Floor - AuraMath.Rand(sd, i, j, 9) * 1.6, y0 = -6, y = y0 + (y1 - y0) * Math.Min(1, u / air);
            double r6 = AuraMath.Rand(sd, i, j, 6), fa = 1;
            if (rest)
            {
                double rf = (u - air) / (1 - air);
                fa = rf < 0.6 ? 1 : 1 - (rf - 0.6) / 0.4;
                if (!Kick(q, Key(L, i, D, m, k), ref x, ref y, ref fa)) continue;
            }
            if (L == 0)
            {
                q.Soft(x, y, r6 < 0.5 ? C[4] : C[5], Math.Min(1, (1 - u) * 6));   // uzak: bir benek, bitmeden önce silinir
                continue;
            }
            if (L == 1)
            {
                bool big = r6 < 0.3;
                if (rest) { q.Dot(x, y, White, fa); q.Dot(x + 1, y, C[6], fa); continue; }   // zeminde küçük bir yığın
                q.Soft(x + 0.5, y + 0.5, big ? White : C[7], 1);
                if (big) { q.Soft(x + 1.5, y + 0.5, C[5], 0.7); q.Soft(x - 0.5, y + 0.5, C[5], 0.7); q.Soft(x + 0.5, y + 1.5, C[5], 0.7); q.Soft(x + 0.5, y - 0.5, C[5], 0.7); }
                else { q.Soft(x + 1.5, y + 0.5, C[6], 0.3); q.Soft(x - 0.5, y + 0.5, C[6], 0.3); q.Soft(x + 0.5, y + 1.5, C[6], 0.3); q.Soft(x + 0.5, y - 0.5, C[6], 0.3); }
                continue;
            }
            if (rest) { q.Dot(x, y, White, fa); q.Dot(x - 1, y, C[6], fa); q.Dot(x + 1, y, C[6], fa); q.Dot(x, y - 1, C[5], fa); continue; }
            int r = r6 < 0.4 ? 2 : r6 < 0.8 ? 3 : 4;
            double spin = 1.5 + AuraMath.Rand(sd, i, j, 7) * 2.5;
            Crystal(q, x, y, r, (int)Math.Floor(age * spin + AuraMath.Rand(sd, i, j, 8) * 2) % 2);
        }
    }

    static readonly int[][] Axis = { new[] { 1, 0 }, new[] { -1, 0 }, new[] { 0, 1 }, new[] { 0, -1 } };
    static readonly int[][] Diag = { new[] { 1, 1 }, new[] { -1, -1 }, new[] { 1, -1 }, new[] { -1, 1 } };
    // Yakın kristal: bir yönde uzun, diğerinde kısa kollar, uçlarda çıkıntılar; dönmek uzun ve kısa kolların yer değiştirmesi
    static void Crystal(AuraCanvas q, double x, double y, int r, int turn)
    {
        double X = x + 0.5, Y = y + 0.5;   // Soft: piksel merkezleri +0.5; kristal piksel altı konumda çizilir
        int R = turn != 0 ? r - 1 : r;
        int[][] lng = turn != 0 ? Diag : Axis, sht = turn != 0 ? Axis : Diag;
        foreach (int[] a in lng)
        {
            int dx = a[0], dy = a[1];
            for (int d = 1; d <= R; d++) q.Soft(X + dx * d, Y + dy * d, d == R ? White : C[6], d == R ? 0.9 : 0.8);
            int[] nubs = turn != 0 ? (R >= 3 ? new[] { R - 1 } : new int[0]) : R >= 5 ? new[] { R - 1, R - 2 } : R >= 4 ? new[] { R - 1 } : new int[0];
            foreach (int n in nubs)
            {
                int ox = turn != 0 ? dx : dy, oy = turn != 0 ? -dy : -dx;
                q.Soft(X + dx * n + (turn != 0 ? 0 : ox), Y + dy * n + oy, C[4], 0.7);
                q.Soft(X + dx * n + (turn != 0 ? -dx : -ox) + (turn != 0 ? dx : 0), Y + dy * n + (turn != 0 ? 0 : -oy), C[4], 0.7);
            }
        }
        foreach (int[] a in sht)
            for (int d = 1; d <= (turn != 0 ? 1 : Math.Max(1, R / 2)); d++) q.Soft(X + a[0] * d, Y + a[1] * d, d == 1 ? C[6] : C[5], 0.7);
        q.Soft(X, Y, White, 1);
        q.Glow(X, Y, r * 2 + 3, C[5], 0.13);
        q.Light(X - 0.5, Y - 0.5, C[6], 0.4);
    }
}

// ---------- Yağmur ----------
sealed class RainFx : AuraEffect
{
    static readonly double[] Lv = { 0.06, 0.25, 0.65 };   // yağmur kar kadar seyrek görünmüyor: hafif seviye özellikle ince
    protected override double[] Table { get { return Lv; } }
    const double D = 8, Slant = -0.2;
    static readonly double Ux = Slant / Math.Sqrt(Slant * Slant + 1), Uy = 1 / Math.Sqrt(Slant * Slant + 1);
    static readonly int[] C = AuraMath.Pal("#0e1322", "#1a2440", "#283a5e", "#3a5482", "#5674a8", "#84a6d6", "#c0dcf8", "#f2f8ff");
    const int White = 0xffffff;
    // uzaktan yakına: sayı, düşüş/döngü (en az, en çok), çizgi uzunluğu, renkler (kuyruk, gövde, baş), bitiş: havada (en az, en çok) ya da zeminde (z en az, en çok), sıçrama boyu (en az, en çok)
    sealed class Layer { public int N, M0, M1, Len; public int[] Col; public double A, B; public bool Floor, Near; public double S0, S1; }
    static readonly Layer[] Ly = {
        new Layer { N = 200, M0 = 10, M1 = 13, Len = 2, Col = new[] { 2, 2, 3 }, A = -80, B = -6 },
        new Layer { N = 150, M0 = 14, M1 = 17, Len = 4, Col = new[] { 2, 3, 4 }, A = -45, B = -2 },
        new Layer { N = 96, M0 = 19, M1 = 23, Len = 7, Col = new[] { 3, 4, 5 }, A = 0, B = 1.4, Floor = true, S0 = 0.15, S1 = 0.4 },
        new Layer { N = 42, M0 = 25, M1 = 29, Len = 13, Col = new[] { 3, 5, 7 }, A = 2, B = 6.5, Floor = true, Near = true, S0 = 0.6, S1 = 1 } };
    public override bool Outlined { get { return true; } }

    public override void Draw(AuraCanvas q, double t, int level, int frame)
    {
        t = Begin(t) % D;
        for (int L = 0; L < 4; L++) DrawLayer(q, t, L, level);
    }

    void DrawLayer(AuraCanvas q, double t, int L, int level)
    {
        Layer ly = Ly[L];
        int sd = 4 * 11 + L, n = Count(q, ly.N, level), nl = Bound(L, n), c0 = C[ly.Col[0]], c1 = C[ly.Col[1]], c2 = C[ly.Col[2]], len = ly.Len;
        AuraMath.Field G = AuraMath.MakeField(4 + 21, 256, 128, new[] { 4, 8, 16 });
        double sweep = 256 * t / D, ground = q.Floor - 7;   // "zemin": görev çubuğunun üstü; en yakın damlalar (+6.5) tam kenara düşer
        for (int i = 0; i < nl; i++)
        {
            int m, k; double u;
            Trip(t, D, i, sd, ly.M0, ly.M1, out m, out k, out u);
            if (!Alive(L, i, n, Fall(D, m, k))) continue;
            int j = AuraMath.Wrap(k, m);
            double xb = AuraMath.Rand(sd, i, j, 2);
            // yellerde sağanak daha yoğun, arada seyrek
            if (L < 2 && AuraMath.Rand(sd, i, j, 7) > 0.35 + 1.3 * (AuraMath.Sample(G, (-166 + xb * 332) * 0.8 + sweep, 9 + L * 40) - 0.32)) continue;
            double end = ground + ly.A + AuraMath.Rand(sd, i, j, 1) * (ly.B - ly.A);
            double y0 = -2 - len, y = y0 + (end - y0) * u, xe = -6 + xb * (q.W + 12), x = xe - (end - y) * Slant;
            double a = ly.Floor ? 1 : Math.Min(1, (1 - u) * 5);
            if (len <= 2) { q.Soft(x, y, c2, a); q.Soft(x - Ux, y - Uy, c1, a * 0.8); }
            else
            {
                q.Line(x - Ux * len, y - Uy * len, x - Ux * len * 0.45, y - Uy * len * 0.45, c0, a * 0.35, a);
                q.Line(x - Ux * len * 0.45, y - Uy * len * 0.45, x - Ux, y - Uy, c1, a, a);
                q.Soft(x, y, c2, a);
            }
            if (ly.Near) q.Glow(x, y - 2, 4, C[5], 0.12);
            if (!ly.Floor) continue;
            // önceki damlaların alt kenardaki sıçraması
            double dur = D / m;
            for (int back = 1; back < 4; back++)
            {
                double age = u * dur + (back - 1) * dur;
                if (age > 0.7) break;
                int jp = AuraMath.Wrap(k - back, m);
                if (!On(L, i, Fall(D, m, k - back))) continue;
                if (AuraMath.Rand(sd, i, jp, 5) > (ly.Near ? 1 : 0.7)) continue;
                double zf = AuraMath.Rand(sd, i, jp, 1), z = ground + ly.A + zf * (ly.B - ly.A);
                double xp = -6 + AuraMath.Rand(sd, i, jp, 2) * (q.W + 12), size = ly.S0 + zf * (ly.S1 - ly.S0);
                if (Crown(q, xp, z, age, size, AuraMath.Rand(sd, i, jp, 4)) && ly.Near && age < 0.1) q.Glow(xp, z - 1, 5, C[5], 0.3 * (1 - age / 0.1));
            }
        }
    }

    // Sıçrama: birkaç kare beyaz bir nokta ve iki kol, sonra yayılan çizgi, havaya fırlayan damlalar. Bittiğinde false
    static bool Crown(AuraCanvas q, double x, double z, double age, double size, double h)
    {
        int hot = C[6], cool = C[4];
        double L = 0.22 + 0.14 * size, u = age / L;
        int X = AuraMath.Round(x), Z = AuraMath.Round(z);
        if (u >= 1) return false;
        if (age < 0.1)
        {
            int up = age < 0.033 ? 1 : age < 0.067 ? 2 : 2 + (size > 0.5 ? 1 : 0);
            q.Px(X, Z - 1, age < 0.05 ? White : hot);
            for (int d = 1; d <= Math.Min(up, size > 0.5 ? 3 : 1); d++)
            {
                int cc = d == 1 ? hot : cool, yy = Z - 1 - (d > 1 ? d - 1 : 0);
                q.Px(X - d, yy, cc);
                q.Px(X + d, yy, cc);
            }
        }
        if (u > 0.15)
        {
            int w = AuraMath.Round(1 + (1.5 + 3.5 * size) * Math.Sqrt(u)), gap = u > 0.55 ? Math.Max(0, w - 2) : -1;
            for (int d = -w; d <= w; d++) if (Math.Abs(d) > gap) q.Px(X + d, Z, Math.Abs(d) >= w - 1 && u < 0.6 ? hot : cool);
        }
        int nd = size > 0.5 ? 2 : 1, H = (int)Math.Floor(h * 1e6);
        for (int d = 0; d < nd; d++)
        {
            double vx = (AuraMath.Rand(H, d, 1) - 0.5) * 2 * (20 + 30 * size), vy = -(50 + AuraMath.Rand(H, d, 2) * 60 * (0.4 + size));
            double y = Z - 1 + vy * age + 475 * age * age;
            if (y < Z - 0.5 && age < 0.3) q.Px(x + vx * age, y, age < 0.1 ? White : hot);
        }
        return true;
    }
}

// ---------- Sonbahar yaprakları ----------
sealed class LeavesFx : AuraEffect
{
    const double D = 22;
    static readonly int[][] Col = {
        AuraMath.Pal("#4a1d0c", "#8a3a14", "#c8621e", "#f0982e", "#ffcf72", "#fff0c4"),
        AuraMath.Pal("#40101a", "#7c1c22", "#b8302a", "#e85a3c", "#ff9a72", "#ffd8c4"),
        AuraMath.Pal("#3e300c", "#7a5c14", "#b8901e", "#e8c23a", "#fff09a", "#fffbe0") };
    static double Gust(double t) { return 16 * Math.Sin(AuraMath.Tau * t / D - 1.2) + 5 * Math.Sin(AuraMath.Tau * 3 * t / D); }
    // sinüs ve kosinüs arasında hızlanan sarkaç: salınımın dibinde daha hızlı düşer
    static double Hc(double th)
    {
        double k = Math.Floor((th + Math.PI / 2) / Math.PI);
        return 2 * k + 1 + Math.Sin(th - k * Math.PI);
    }

    public override void Draw(AuraCanvas q, double t, int level, int frame)
    {
        t = Begin(t) % D;
        Pass(q, t, level, false);
        Pass(q, t, level, true);
    }

    void Pass(AuraCanvas q, double t, int level, bool front)
    {
        int S = 8, sd = S * 19, n = Count(q, 62, level), nl = Bound(0, n);
        for (int i = 0; i < nl; i++)
        {
            int m, k; double u;
            Trip(t, D, i, sd, 2, 3, out m, out k, out u);
            int j = AuraMath.Wrap(k, m);
            bool near = AuraMath.Rand(sd, i, j, 1) < 0.35;
            if (near != front || !Alive(0, i, n, Fall(D, m, k))) continue;
            const double air = 0.62;                            // havada kalan pay; kalanında yaprak zeminde yatar, sonra söner
            bool rest = u >= air;
            double dur = D / m * air, a = Math.Min(u, air) / air * dur;
            double w = 1.7 + AuraMath.Rand(sd, i, j, 2) * 1.2, ph0 = AuraMath.Rand(sd, i, j, 3) * AuraMath.Tau;
            double amp = (near ? 14 : 8) + AuraMath.Rand(sd, i, j, 4) * 10, x0 = -20 + AuraMath.Rand(sd, i, j, 5) * (q.W + 40), y0 = -16;
            // gövdenin ekranın altına tam düşeceği hız
            double bottom = q.Floor - 1, p1 = 0.45 * dur + 0.9 * (Hc(w * dur + ph0) - Hc(ph0)) / w;
            double vy = (bottom - y0) / p1, pa = 0.45 * a + 0.9 * (Hc(w * a + ph0) - Hc(ph0)) / w;
            double born = t - u * D / m, x = x0 + 7 * a + Math.Sin(w * a + ph0) * amp + (Gust(born + a) - Gust(born)) * (near ? 1 : 0.7);
            double y = y0 + vy * pa, size = (near ? 4.2 : 3.1) + AuraMath.Rand(sd, i, j, 6) * 1.2;
            int shape = (int)Math.Floor(AuraMath.Rand(sd, i, j, 7) * 3);
            int[] col = Col[(int)Math.Floor(AuraMath.Rand(sd, i, j, 8) * 3)];
            double tilt = Math.Cos(w * a + ph0) * 0.75 + (near ? 0 : 0.3);
            double flip = Math.Cos(AuraMath.Rand(sd, i, j, 10) * AuraMath.Tau + a * (AuraMath.Rand(sd, i, j, 11) < 0.3 ? 5 : 1.2));
            double fa = 1;
            if (rest)
            {
                double rf = (u - air) / (1 - air);
                fa = rf < 0.65 ? 1 : 1 - (rf - 0.65) / 0.35;
                tilt = (AuraMath.Rand(sd, i, j, 12) - 0.5) * 0.7; flip = 0.42;   // düz yatar
                if (!Kick(q, Key(near ? 1 : 0, i, D, m, k), ref x, ref y, ref fa)) continue;
            }
            Leaf(q, x, y, size, tilt, flip, shape, col, fa);
            // yüzü ışığa dönen yaprak bir an parlar
            if (!rest && flip > 0.86)
            {
                double kk = (flip - 0.86) / 0.14, hx = x - Math.Cos(tilt) * size * 0.3, hy = y - Math.Sin(tilt) * size * 0.3 - 1;
                q.Px(hx, hy, col[5]);
                q.Glow(hx, hy, 5 + size * 0.5, col[4], 0.22 * kk);
            }
        }
    }

    static double Shape(int s, double u, double v)
    {
        if (s == 0) return Math.Abs(u) >= 1 ? 9 : (v * v) / (0.36 * (1 - u * u) * (1.15 - 0.3 * u));
        if (s == 1) { double r = Math.Sqrt(u * u + v * 1.1 * v * 1.1), a = Math.Atan2(v, u); return r / (0.62 + 0.38 * Math.Pow(Math.Abs(Math.Cos(2.5 * a)), 1.5)); }
        return Math.Abs(u) >= 1 ? 9 : (v * v) / (0.16 * (1 - u * u));
    }

    // Yaprak: dönerken enine ezilir (işaret hangi yüzü gösterdiğini söyler), eğilir, kenarı ve damarı çizilir; arka yüz daha soluk
    static void Leaf(AuraCanvas q, double x, double y, double size, double ang, double flip, int shape, int[] col, double al)
    {
        bool back = flip < -0.25;
        double fs = 0.35 + 0.65 * Math.Abs(flip), c = Math.Cos(ang), s = Math.Sin(ang), L = size, Wd = size * 0.9, ext = L + 1.5;
        int f0, f1, f2;
        if (back) { f0 = AuraMath.Mix(col[1], 0x9c8a78, 0.2); f1 = AuraMath.Mix(col[2], 0xc8b49c, 0.22); f2 = AuraMath.Mix(col[3], 0xe0d0b8, 0.22); }
        else { f0 = col[2]; f1 = col[3]; f2 = col[4]; }
        int rim = col[0], vein = back ? AuraMath.Mix(col[2], 0xe8dcc8, 0.5) : col[1];
        int xa = (int)Math.Floor(x - ext), xb = (int)Math.Ceiling(x + ext), ya = (int)Math.Floor(y - ext), yb = (int)Math.Ceiling(y + ext);
        for (int py = ya; py <= yb; py++)
            for (int px = xa; px <= xb; px++)
            {
                // 2x2 alt örnek: kenarlar kısmi saydamlıkla yumuşar, dönen yaprak titremez. Önce ucuz eleme: merkez yaprağın dışındaysa atla
                double ex = px + 0.5 - x, ey = py + 0.5 - y, cu = (ex * c + ey * s) / L, ca = Math.Abs(-ex * s + ey * c);
                if (cu < -1.45 || cu > 1.3 || ca > Wd * fs * 1.25 + 0.8) continue;
                int cov = 0, sr = 0, sg = 0, sb = 0;
                for (int sy = 0; sy < 2; sy++)
                    for (int sx = 0; sx < 2; sx++)
                    {
                        double dx = px + 0.25 + 0.5 * sx - x, dy = py + 0.25 + 0.5 * sy - y, lu = (dx * c + dy * s) / L, lv = (-dx * s + dy * c) / (Wd * fs);
                        if (lu < -1.25 || lu > 1.1) continue;
                        double across = Math.Abs(lv * Wd * fs);
                        int cc;
                        if (lu < -0.92 && across < 0.5) cc = rim;   // sap
                        else
                        {
                            double d = Shape(shape, lu, lv);
                            if (d > 1.32) continue;
                            cc = d > 1 ? rim : (across < 0.45 && lu > -0.9 && lu < 0.75) ? vein : lv < -0.15 ? f2 : lv < 0.35 ? f1 : f0;
                        }
                        cov++; sr += (cc >> 16) & 255; sg += (cc >> 8) & 255; sb += cc & 255;
                    }
                if (cov > 0) q.BlendPx(px, py, ((sr / cov) << 16) | ((sg / cov) << 8) | (sb / cov), cov / 4.0 * al);
            }
    }
}

// ---------- Kiraz çiçekleri ----------
sealed class BlossomFx : AuraEffect
{
    const double D = 10;
    static readonly int[] C = AuraMath.Pal("#4a1832", "#8e3460", "#d26a94", "#f2a2c0", "#ffd2e2", "#fff4f8");
    static double Gust(double t) { return 22 * Math.Sin(AuraMath.Tau * t / D + 0.4) + 7 * Math.Sin(AuraMath.Tau * 2 * t / D - 1); }
    public override bool Outlined { get { return true; } }

    public override void Draw(AuraCanvas q, double t, int level, int frame)
    {
        t = Begin(t) % D;
        Petals(q, t, level, 0);
        Petals(q, t, level, 1);
        Blossoms(q, t, level);
    }

    // Taç yaprağı: küçük spirallerle döner, rüzgârla savrulur, hızla çevrilir; yüzü ışığa dönünce parlar
    void Petals(AuraCanvas q, double t, int level, int near)
    {
        int S = 12, sd = S * 7 + near, n = Count(q, near != 0 ? 54 : 90, level), nl = Bound(near, n);
        for (int i = 0; i < nl; i++)
        {
            int m, k; double u;
            Trip(t, D, i, sd, 1, 2, out m, out k, out u);
            if (!Alive(near, i, n, Fall(D, m, k))) continue;
            int j = AuraMath.Wrap(k, m);
            const double air = 0.78;                           // zemine inince yatar, sonra söner
            bool rest = u >= air;
            double dur = D / m * air, a = Math.Min(u, air) / air * dur, born = t - u * D / m;
            double x0 = -30 + AuraMath.Rand(sd, i, j, 1) * (q.W + 40), y0 = -14, vy = (q.Floor - 2.5 - y0) / dur, vx = 9 + AuraMath.Rand(sd, i, j, 2) * 10;
            double rho = (near != 0 ? 3 : 2) + AuraMath.Rand(sd, i, j, 3) * 3, w = 2.2 + AuraMath.Rand(sd, i, j, 4) * 2.8, ph = AuraMath.Rand(sd, i, j, 5) * AuraMath.Tau, gk = near != 0 ? 1 : 0.6;
            double len = (near != 0 ? 3.6 : 2.6) + AuraMath.Rand(sd, i, j, 6) * 1.1;
            double x = x0 + vx * a + (Gust(born + a) - Gust(born)) * gk + rho * Math.Cos(w * a + ph), y = y0 + vy * a + rho * 0.6 * Math.Sin(w * a + ph);
            double flip = Math.Cos(AuraMath.Rand(sd, i, j, 8) * AuraMath.Tau + a * (3 + AuraMath.Rand(sd, i, j, 9) * 5));
            double ang = AuraMath.Rand(sd, i, j, 10) * AuraMath.Tau + a * (AuraMath.Rand(sd, i, j, 11) - 0.5) * 3, fa = 1;
            if (rest)
            {
                double rf = (u - air) / (1 - air);
                fa = rf < 0.6 ? 1 : 1 - (rf - 0.6) / 0.4;
                y = q.Floor - 1.5; flip = 0.4; ang = (AuraMath.Rand(sd, i, j, 12) - 0.5) * 0.7;   // düz yatar
                if (!Kick(q, Key(near, i, D, m, k), ref x, ref y, ref fa)) continue;
            }
            Petal(q, x, y, len, ang, flip, fa);
            if (!rest && flip > 0.9)
            {
                double g = (flip - 0.9) / 0.1;
                q.Px(x, y - 1, 0xffffff);
                q.Glow(x, y, near != 0 ? 7 : 5, C[4], (near != 0 ? 0.32 : 0.22) * g);
            }
        }
    }

    // Yaprak: tabanda koyu, uçta açık, bir yanı ışıklı; arka yüzü bir ton koyu
    static void Petal(AuraCanvas q, double x, double y, double len, double ang, double flip, double al)
    {
        double fs = 0.3 + 0.7 * Math.Abs(flip), c = Math.Cos(ang), s = Math.Sin(ang), e = len + 1;
        bool back = flip < -0.2;
        int f0 = back ? C[1] : C[2], f1 = back ? C[2] : C[3], f2 = back ? C[3] : C[4], tip = back ? C[3] : C[5];
        int xa = (int)Math.Floor(x - e), xb = (int)Math.Ceiling(x + e), ya = (int)Math.Floor(y - e), yb = (int)Math.Ceiling(y + e);
        for (int py = ya; py <= yb; py++)
            for (int px = xa; px <= xb; px++)
            {
                double ex = px + 0.5 - x, ey = py + 0.5 - y, cu = (ex * c + ey * s) / len;
                if (cu < -1.3 || cu > 1.3 || Math.Abs(-ex * s + ey * c) > 0.8 * len * fs + 0.8) continue;
                int cov = 0, sr = 0, sg = 0, sb = 0;
                for (int sy = 0; sy < 2; sy++)
                    for (int sx = 0; sx < 2; sx++)
                    {
                        double dx = px + 0.25 + 0.5 * sx - x, dy = py + 0.25 + 0.5 * sy - y, u = (dx * c + dy * s) / len, v = (-dx * s + dy * c) / (len * fs);
                        if (u < -1 || u > 1) continue;
                        double hw = 0.55 * Math.Sqrt(1 - u * u) * (1 + 0.35 * u);
                        if (Math.Abs(v) > hw || (u > 0.7 && Math.Abs(v) < 0.12)) continue;
                        int cc = u > 0.45 && v < 0.1 ? tip : u < -0.45 ? f0 : v < 0 ? f2 : f1;
                        cov++; sr += (cc >> 16) & 255; sg += (cc >> 8) & 255; sb += cc & 255;
                    }
                if (cov > 0) q.BlendPx(px, py, ((sr / cov) << 16) | ((sg / cov) << 8) | (sb / cov), cov / 4.0 * al);
            }
    }

    // Bütün çiçek: altın bir göbek çevresinde beş taç yaprağı, yavaşça dönerek iner
    void Blossoms(AuraCanvas q, double t, int level)
    {
        int S = 12, sd = S * 31, n = Count(q, 7, level), nl = Bound(2, n);
        for (int i = 0; i < nl; i++)
        {
            if (!Alive(2, i, n, Fall(D, 1, (int)Math.Floor(t / D + AuraMath.Rand(sd, i, 71))))) continue;
            double u0 = AuraMath.Wrap(t / D + AuraMath.Rand(sd, i, 71), 1), u = Math.Min(u0, 0.85), born = t - u0 * D;   // 0.85'ten sonra zeminde durur
            double fa = u0 < 0.93 ? 1 : 1 - (u0 - 0.93) / 0.07;
            double r = 3.6 + AuraMath.Rand(sd, i, 5) * 1.2;
            double y = -20 + (q.Floor - r * 1.15 + 20) * (u / 0.85);
            double x = -20 + AuraMath.Rand(sd, i, 1) * (q.W + 30) + 14 * u * D * 0.1 + (Gust(born + u * D) - Gust(born)) + 6 * Math.Sin(u * AuraMath.Tau * 2 + AuraMath.Rand(sd, i, 2) * 6);
            double rot = AuraMath.Rand(sd, i, 3) * AuraMath.Tau + u * D * (AuraMath.Rand(sd, i, 4) - 0.5) * 2;
            for (int p = 0; p < 5; p++)
            {
                double an = rot + p * AuraMath.Tau / 5;
                Petal(q, x + Math.Cos(an) * r * 0.75, y + Math.Sin(an) * r * 0.75, r * 0.7, an, 1, fa);
            }
            q.Dot(x, y, 0xffe08a, fa);
            q.Glow(x, y, 8, C[4], 0.2 * fa);
        }
    }
}

// ---------- Kuzey ışıkları ----------
sealed class AuroraFx : AuraEffect
{
    public override bool Smooth { get { return false; } }
    const double D = 12;
    const int GW = 320, GH = 180;
    static readonly int[] G = AuraMath.Pal("#081a1e", "#0d3a36", "#13664e", "#1fa06a", "#3fd88e", "#9af7bf", "#e6fff0");
    static readonly int[] U = AuraMath.Pal("#120b2a", "#26164f", "#41208a", "#6a34c0", "#9c62e8", "#d2b4ff", "#f6eeff");
    static readonly int[] GM = MakeGM();
    static int[] MakeGM() { var r = new int[7]; for (int i = 0; i < 7; i++) r[i] = AuraMath.Mix(G[i], U[i], 0.5); return r; }
    static readonly float[] I = new float[GW * GH], HV = new float[GW * GH], BL = new float[GW * GH], Tmp = new float[GW * GH];
    static readonly double[] Prof = MakeProf();
    static int[] MakeLut(int[] pal) { var r = new int[121]; for (int i = 0; i <= 120; i++) { double p = 1 + i / 24.0; int lo = Math.Min(5, (int)p); r[i] = AuraMath.Mix(pal[lo], pal[lo + 1], p - lo); } return r; }
    static readonly int[] LutG = MakeLut(G), LutU = MakeLut(U);
    static int[] gx0 = new int[0]; static float[] gfx = new float[0];
    static double Bil(float[] a, int p0, int p1, float fx, float fy)
    {
        float top = a[p0] + (a[p0 + 1] - a[p0]) * fx, bot = a[p1] + (a[p1 + 1] - a[p1]) * fx;   // x0 <= GW-2 ve y0 <= GH-2 (örnekleme sınırlıyor)
        return top + (bot - top) * fy;
    }
    static double[] MakeProf()
    {
        var p = new double[201];
        for (int i = 0; i < 201; i++) { double v = i / 200.0; p[i] = v < 0.035 ? 2.6 : v < 0.22 ? 1.15 - v : Math.Pow(1 - v, 1.5) * 0.9; }
        return p;
    }
    // perde: hizası, eğimi, dalga, kıvrım, ışın yüksekliği, parlaklık, aralık, dalgacık, döngü sayıları, ton
    sealed class Curtain { public double Y, Slope, Amp, Lam, Fold, Flam, Height, K, S0, S1, Rip, Hue; public int[] Cy; }
    static readonly Curtain[] Curtains = {
        new Curtain { Y = -132, Slope = -0.08, Amp = 8, Lam = 210, Fold = 14, Flam = 150, Height = 40, K = 0.6, S0 = -210, S1 = 210, Rip = 1.6, Cy = new[] { 1, 1, 2 }, Hue = 0.35 },
        new Curtain { Y = -88, Slope = 0.22, Amp = 13, Lam = 250, Fold = 19, Flam = 165, Height = 82, K = 1.5, S0 = -195, S1 = 180, Rip = 2.4, Cy = new[] { 1, 2, 3 }, Hue = 0 },
        new Curtain { Y = -38, Slope = -0.05, Amp = 5, Lam = 150, Fold = 10, Flam = 110, Height = 20, K = 0.45, S0 = -210, S1 = 210, Rip = 1.4, Cy = new[] { 2, 1, 3 }, Hue = 0 } };
    // Seviye: 1 perde (ana), 2 perde, 3 perde
    static readonly int[][] Use = { new[] { 1 }, new[] { 1, 0 }, new[] { 0, 1, 2 } };
    static readonly double[] Opacity = { 0.6, 0.8, 1 };   // hafif seviyede daha saydam: üstündeki pencereleri örtmesin
    sealed class Ray { public double X, Hem, H, K; }

    int[] cache;
    int cacheLevel;
    double cacheFloor;
    static double Cyc(double t, double c, double ph) { return AuraMath.Tau * c * t / D + ph; }

    // Işık yavaş değişir: 15 karede bir hesaplanır, aradaki kare önbellekten gelir (işlemciyi yarıya indirir)
    public override void Draw(AuraCanvas q, double t, int level, int frame)
    {
        if (cache == null || cache.Length != q.Buf.Length || cacheLevel != level || cacheFloor != q.Floor || (frame & 1) == 0)
        {
            Render(q, t % D, level);
            if (cache == null || cache.Length != q.Buf.Length) cache = new int[q.Buf.Length];
            Array.Copy(q.Buf, cache, cache.Length);
            cacheLevel = level; cacheFloor = q.Floor;
        }
        else Array.Copy(cache, q.Buf, cache.Length);
    }

    void Render(AuraCanvas q, double t, int level)
    {
        Array.Clear(I, 0, I.Length);
        Array.Clear(HV, 0, HV.Length);
        AuraMath.Field F = AuraMath.MakeField(3 * 5 + 1, 256, 128, new[] { 8, 16, 32 });
        double breath = 0.75 + 0.25 * Math.Sin(Cyc(t, 1, -1.2));
        var rays = new List<Ray>();
        foreach (int n in Use[Math.Max(0, Math.Min(2, level - 1))]) DoCurtain(Curtains[n], n, t, F, breath, rays);
        Blur(I, BL, 5);
        double op = Opacity[Math.Max(0, Math.Min(2, level - 1))];
        // gölge: 320x180'lik ışık ızgarası tuvale iki doğrusal örneklenir (blok görünmesin); renk, parlaklık basamaksız tablodan gelir, yükseğe göre ton (kıyıda yeşil, ışınlarda mor)
        double sy = q.Floor / 168.0, gsx = GW / (double)q.W;   // sy: ızgara satırı başına tuval satırı (ızgaranın 168 satırı zeminin üstüne sığar)
        int rowsMax = Math.Min(q.H, (int)q.Floor);
        if (gx0.Length != q.W) { gx0 = new int[q.W]; gfx = new float[q.W]; }
        for (int cx = 0; cx < q.W; cx++)
        {
            double g = Math.Max(0, Math.Min(GW - 1.001, (cx + 0.5) * gsx - 0.5));
            gx0[cx] = (int)g; gfx[cx] = (float)(g - (int)g);
        }
        for (int cy = 0; cy < rowsMax; cy++)
        {
            double gy = Math.Max(0, Math.Min(GH - 1.001, (cy + 0.5) / sy - 0.5));
            int y0 = (int)gy, o0 = y0 * GW, o1 = o0 + GW;
            float fy = (float)(gy - y0);
            for (int cx = 0; cx < q.W; cx++)
            {
                int x0 = gx0[cx]; float fx = gfx[cx];
                double raw = Bil(I, o0 + x0, o1 + x0, fx, fy), bl = Bil(BL, o0 + x0, o1 + x0, fx, fy), k = bl > 0.015 ? Math.Min(0.4, bl * 0.6) : 0;
                int lightCol = G[4];
                if (raw >= 0.03)
                {
                    double e = (raw * 1.5) / (1 + raw * 1.5), v = Bil(HV, o0 + x0, o1 + x0, fx, fy) / raw, tv = AuraMath.Clamp((v - 0.15) / 0.45);
                    double lf = AuraMath.Clamp((e - 0.24) / 0.62);
                    if (v > 0.35) lf = Math.Min(lf, 0.8);
                    int li = (int)(lf * 120);
                    q.BlendPx(cx, cy, AuraMath.Mix(LutG[li], LutU[li], tv), AuraMath.Clamp((e - 0.18) * 2) * op);
                    lightCol = AuraMath.Mix(G[4], U[4], tv);
                    k += e * (0.72 - 0.44 * AuraMath.Smooth(0.3, 0.5, e));
                }
                if (k > 0) q.AddPx(cx, cy, lightCol, k * op);
            }
        }
        // en parlak ışınlar ince ışık telleri olarak, yukarı doğru mora solar
        double sx = q.W / (double)GW; sy = q.Floor / 168.0;
        foreach (Ray r in rays)
        {
            int n = AuraMath.Round(r.H);
            for (int j = 1; j < n; j++)
            {
                double u = (double)j / n;
                q.Blend((r.X + 160) * sx, (r.Hem - j + 180) * sy, u < 0.35 ? G[5] : u < 0.6 ? AuraMath.Mix(G[5], U[5], 0.5) : U[5], r.K * op * Math.Pow(1 - u, 1.3));
            }
            q.Px((r.X + 160) * sx, (r.Hem + 180) * sy, G[6]);
        }
    }

    // Kutu bulanıklığı: yatay sonra dikey, kayan toplamla
    static void Blur(float[] src, float[] dst, int r)
    {
        int n = 2 * r + 1;
        for (int y = 0; y < GH; y++)
        {
            double acc = 0; int o = y * GW;
            for (int x = -r; x < GW + r; x++)
            {
                if (x + r < GW) acc += src[o + Math.Min(GW - 1, x + r)];
                if (x - r - 1 >= 0) acc -= src[o + x - r - 1];
                if (x >= 0 && x < GW) Tmp[o + x] = (float)(acc / n);
            }
        }
        for (int x = 0; x < GW; x++)
        {
            double acc = 0;
            for (int y = -r; y < GH + r; y++)
            {
                if (y + r < GH) acc += Tmp[Math.Min(GH - 1, y + r) * GW + x];
                if (y - r - 1 >= 0) acc -= Tmp[(y - r - 1) * GW + x];
                if (y >= 0 && y < GH) dst[y * GW + x] = (float)(acc / n);
            }
        }
    }

    // Bir perde: boyunca yürür, her ışığın düştüğü sütunlara ekler; kendi üstüne kıvrılan yerde ışık birikir
    static void DoCurtain(Curtain c, int n, double t, AuraMath.Field F, double breath, List<Ray> rays)
    {
        const double X0 = -160, Y0 = -180;
        double fast = 256 * 2 * t / D, slow = 256 * t / D, p1 = 0, p2 = 0, lastX = -999;
        for (double s = c.S0; s < c.S1; s += 0.5)
        {
            double x = s + c.Fold * Math.Sin(AuraMath.Tau * s / c.Flam + Cyc(t, c.Cy[0], n * 2)) + 5 * Math.Sin(AuraMath.Tau * s / 64 + Cyc(t, c.Cy[2], n));
            if (x < X0 - 2 || x >= X0 + GW + 1) continue;
            double hem = c.Y + c.Slope * s + c.Amp * Math.Sin(AuraMath.Tau * s / c.Lam + Cyc(t, c.Cy[1], n * 1.7)) + c.Rip * Math.Sin(AuraMath.Tau * s / 23 - Cyc(t, 7, n));
            double env = AuraMath.Smooth(c.S0, c.S0 + 60, s) * (1 - AuraMath.Smooth(c.S1 - 70, c.S1, s));
            double r1 = AuraMath.Clamp((AuraMath.Sample(F, s * 5 - fast + n * 40, 10 + n * 30) - 0.38) * 3.2), r2 = AuraMath.Clamp((AuraMath.Sample(F, s * 4.3 + fast * 0.7 + n * 90, 50 + n * 13) - 0.35) * 3);
            double patch = AuraMath.Sample(F, s * 0.7 + slow + n * 17, 80 + n * 9);
            double k = c.K * env * breath * (0.2 + 0.8 * r1) * (0.3 + 1.4 * Math.Max(0, patch - 0.3));
            if (k < 0.01) continue;
            double h = c.Height * (0.45 + 0.75 * r2) * (0.75 + 0.5 * patch);
            int xi = (int)Math.Floor(x - X0);
            double fr = x - X0 - xi;
            if (p1 > 0.75 && p1 >= p2 && p1 >= r1 && Math.Abs(x - lastX) > 2 && k > 0.25) { rays.Add(new Ray { X = x, Hem = hem - 1, H = h * 0.9, K = Math.Min(0.85, k * 0.9) }); lastX = x; }
            p2 = p1;
            p1 = r1;
            if (xi < -1 || xi >= GW) continue;
            int top = Math.Max(0, (int)Math.Floor(hem - h - Y0)), bot = Math.Min(GH - 1, (int)Math.Floor(hem - Y0) + 3);
            double inv = 1 / h, k0 = k * 0.5 * (1 - fr), k1 = k * 0.5 * fr, v = (hem - Y0 - 0.5 - top) * inv;
            for (int yi = top; yi <= bot; yi++, v -= inv)
            {
                // kıyının üstü ışın; altı üç pikselde sönen bir ışıltı
                double pr = v >= 0 ? Prof[Math.Min(200, (int)(v * 200))] : Math.Max(0, 0.45 + v * h * 0.16);
                double hv = v + c.Hue < 0 ? 0 : v + c.Hue > 1 ? 1 : v + c.Hue;
                if (pr <= 0) continue;
                int o = yi * GW + xi;
                if (xi >= 0) { I[o] += (float)(k0 * pr); HV[o] += (float)(k0 * pr * hv); }
                if (xi + 1 < GW) { I[o + 1] += (float)(k1 * pr); HV[o + 1] += (float)(k1 * pr * hv); }
            }
        }
    }
}

// ---------- Ateş böcekleri ----------
sealed class FirefliesFx : AuraEffect
{
    const double D = 12;
    const int S = 2;
    static readonly int[] C = AuraMath.Pal("#2a3a10", "#5a7a1a", "#9ad02a", "#d6ff5a", "#f4ffb8", "#ffffff");
    static double Cyc(double t, double n, double ph) { return AuraMath.Tau * n * t / D + ph; }
    static double Pulse(double v) { return v < 0.06 ? v / 0.06 : v < 0.14 ? 1 : v < 0.4 ? 1 - (v - 0.14) / 0.26 : 0; }

    // Yolu ve parıltısı döngüde tam sayı kez tekrarlanır; derinlik 0 uzak .. 2 yakın
    static void Pos(AuraCanvas q, int i, double tt, out double x, out double y)
    {
        int depth = (i % 32) < 14 ? 0 : (i % 32) < 26 ? 1 : 2;
        double k = depth == 0 ? 0.5 : depth == 1 ? 0.8 : 1;
        double cx = AuraMath.Rand(S, i, 1) * q.W, cy = q.Floor * (0.08 + AuraMath.Rand(S, i, 2) * 0.84);
        double ax = (14 + AuraMath.Rand(S, i, 3) * 26) * k, ay = (8 + AuraMath.Rand(S, i, 4) * 14) * k;
        int n1 = 1 + (int)Math.Floor(AuraMath.Rand(S, i, 5) * 2), n2 = 1 + (int)Math.Floor(AuraMath.Rand(S, i, 6) * 3);
        x = cx + ax * Math.Sin(Cyc(tt, n1, AuraMath.Rand(S, i, 7) * AuraMath.Tau)) + 10 * k * AuraMath.LoopNoise(tt / D, 1.5, i * 3);
        y = cy + ay * Math.Sin(Cyc(tt, n2, AuraMath.Rand(S, i, 8) * AuraMath.Tau)) + 6 * k * AuraMath.LoopNoise(tt / D, 1.5, i * 3 + 1);
    }

    public override void Draw(AuraCanvas q, double t, int level, int frame)
    {
        double tm = t % D;
        int n = Count(q, 32, level);
        for (int j = 0; j < n; j++)
        {
            int i = n <= 32 ? j * 32 / n : j;
            int depth = (i % 32) < 14 ? 0 : (i % 32) < 26 ? 1 : 2;
            double per = D / (3 + (int)Math.Floor(AuraMath.Rand(S, i, 9) * 4)), u = ((tm / per + AuraMath.Rand(S, i, 10)) % 1 + 1) % 1;
            bool two = AuraMath.Rand(S, i, 11) < 0.35;
            double g = Math.Max(Pulse(u), two ? Pulse(u - 0.22) * 0.8 : 0);
            double x, y;
            Pos(q, i, tm, out x, out y);
            Fly(q, tm, i, depth, g, x, y);
        }
    }

    static void Fly(AuraCanvas q, double t, int i, int depth, double g, double x, double y)
    {
        int X = AuraMath.Round(x), Y = AuraMath.Round(y);
        if (depth == 0)
        {
            if (g < 0.08) return;
            q.Dot(X, Y, g > 0.6 ? C[4] : C[3], Math.Min(1, g * 1.6));
            q.Glow(x, y, 6, C[2], 0.45 * g);
            return;
        }
        // ışıdığı sürece az önce bulunduğu yerde kısa bir ışık izi
        if (g > 0.3)
            for (int j = 1; j <= 4; j++)
            {
                double tx, ty;
                Pos(q, i, t - j * 0.05, out tx, out ty);
                q.Dot(tx, ty, C[2], (g - 0.3) * (1 - j / 5.0) * 1.3);
            }
        if (depth == 1)
        {
            q.Px(X, Y, g > 0.5 ? C[5] : g > 0.15 ? C[3] : C[1]);
            if (g > 0.4) q.Px(X, Y + 1, C[2]);
            q.Glow(x, y, 9, C[2], 0.5 * g);
            q.Glow(x, y, 3, C[4], 0.5 * g);
            return;
        }
        // yakın olan: koyu gövde, üstünde bulanık kanatlar, kuyruğunda fener; en parlak anında ışıltı
        double nx, ny;
        Pos(q, i, t + 0.05, out nx, out ny);
        int dir = nx >= x ? 1 : -1, beat = (int)Math.Floor(t * 30) % 2;
        int wing = AuraMath.Mix(C[1], 0xffffff, 0.4);
        q.Px(X + dir, Y, C[0]);
        q.Px(X + dir * 2, Y, C[0]);
        q.Dot(X, Y - 1 - beat, wing, 0.7);
        q.Dot(X + dir, Y - 1 - beat, wing, 0.7);
        q.Px(X, Y, g > 0.3 ? C[5] : C[1]);
        q.Px(X - dir, Y, g > 0.5 ? C[4] : g > 0.15 ? C[3] : C[1]);
        if (g > 0.6) q.Px(X - dir, Y + 1, C[3]);
        if (g > 0.7)
        {
            int[][] arms = { new[] { 0, -2 }, new[] { 0, 2 }, new[] { -2, 0 }, new[] { 2, 0 } };
            foreach (int[] a in arms) q.Dot(X - dir + a[0], Y + a[1], C[3], (g - 0.7) * 3);
        }
        q.Glow(x, y, 28, C[2], 0.45 * g);
        q.Glow(x, y, 10, C[4], 0.5 * g);
        q.Glow(x, y, 4, C[5], 0.5 * g);
    }
}
