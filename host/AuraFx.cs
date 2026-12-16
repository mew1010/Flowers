// Aura'nın çizimleri: kar, yağmur, sonbahar yaprakları, kiraz çiçekleri, kuzey ışıkları, ateş böcekleri.
// Hareket ve çizim yöntemi pixelfx kitaplığından uyarlanmıştır (MIT; Copyright (c) 2026 Patch, Hugo Duprez / Sprite Fusion); bkz. THIRD-PARTY.md.
// Windows'a bağlı değildir: yalnızca int[] tuvale çizer. Her çizim zamanın işlevidir; tek durum, kedinin dağıttığı yatan parçacıkların kısa kaydıdır (Kick); denemesi tests/AuraTest.cs'te.
// Tuval düşük çözünürlüklüdür (yaklaşık 640x360; ekrana tam sayı katıyla büyütülür). Parçacık sayıları pixelfx'in 320x180'lik sahnesine göre alanla orantılı çoğalır, boyları ve hızları piksel olarak aynen kalır.

using System;
using System.Collections.Generic;
using System.Runtime.CompilerServices;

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

    // Döndürülmüş dikdörtgenin bir satırdaki yatay aralığı: dx*c + dy*s, [aLo, aHi] içinde ve -dx*s + dy*c, [-h, h] içinde. Boşsa false
    public static bool RowRange(double dy, double c, double s, double aLo, double aHi, double h, out double lo, out double hi)
    {
        lo = -1e9; hi = 1e9;
        double l1 = aLo - dy * s, h1 = aHi - dy * s;
        if (Math.Abs(c) > 1e-6) { double p = l1 / c, q = h1 / c; if (p > q) { double t = p; p = q; q = t; } lo = Math.Max(lo, p); hi = Math.Min(hi, q); }
        else if (l1 > 0 || h1 < 0) return false;
        double l2 = dy * c - h, h2 = dy * c + h;
        if (Math.Abs(s) > 1e-6) { double p = l2 / s, q = h2 / s; if (p > q) { double t = p; p = q; q = t; } lo = Math.Max(lo, p); hi = Math.Min(hi, q); }
        else if (l2 > 0 || h2 < 0) return false;
        return lo <= hi;
    }
    public static double Wrap(double x, double m) { return ((x % m) + m) % m; }
    public static int Wrap(int x, int m) { return ((x % m) + m) % m; }
    [MethodImpl(MethodImplOptions.AggressiveInlining)]
    public static double Clamp(double x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
    public static double Smooth(double e0, double e1, double x) { double t = Clamp((x - e0) / (e1 - e0)); return t * t * (3 - 2 * t); }
    public static int Round(double x) { return (int)Math.Floor(x + 0.5); }   // JS Math.round

    public static int Hex(string s) { return Convert.ToInt32(s.Substring(1), 16); }
    public static int[] Pal(params string[] list) { var r = new int[list.Length]; for (int i = 0; i < r.Length; i++) r[i] = Hex(list[i]); return r; }
    [MethodImpl(MethodImplOptions.AggressiveInlining)]
    public static int Mix(int a, int b, double t)
    {
        int w = (int)(Clamp(t) * 256), iw = 256 - w;   // tamsayı, SWAR: kırmızı+mavi ve yeşil birlikte
        uint ua = (uint)a, ub = (uint)b, rb = (((ua & 0xFF00FFu) * (uint)iw + (ub & 0xFF00FFu) * (uint)w) >> 8) & 0xFF00FFu, g = (((ua & 0xFF00u) * (uint)iw + (ub & 0xFF00u) * (uint)w) >> 8) & 0xFF00u;
        return (int)(rb | g);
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

// Tuval: önceden çarpılmış ARGB (0xAARRGGBB). Çizimler MANTIKSAL koordinatlarla (W x H, ~640x360) yapılır; tampon K kat büyüktür (PW x PH).
// K = 1: düşük çözünürlüklü tuval (kuzey ışıkları; ekrana büyütülür). K > 1: tampon ekranın kendisidir, parçacıklar tam çözünürlükte yumuşak kenarla çizilir.
// Işık (Light/Glow) alfayı değiştirmeden renk ekler; UpdateLayeredWindow bunu toplamalı ışık olarak gösterir
sealed class AuraCanvas
{
    public readonly int W, H, K, PW, PH;
    public readonly int[] Buf;
    // Zemin: görev çubuğunun üst kenarı (mantıksal satır). Kedi: zemindeyken ayaklarının x'i, yarıçapı ve yürüyüp yürümediği (parçacıkları dağıtır)
    public double Floor, CatX, CatR;
    public bool CatMoving;
    public bool Outline;                                // katı parçacıkların sağ-altına koyu, yarı saydam gölge: açık pencerelerde beyaz kar kaybolmasın
    const int ShadowColor = 0x10203a;
    static readonly double[] Bayer = { 0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5 };
    static AuraCanvas() { for (int i = 0; i < 16; i++) Bayer[i] = (Bayer[i] + 0.5) / 16; }

    public AuraCanvas(int w, int h) : this(w, h, 1) { }
    public AuraCanvas(int w, int h, int k) { W = w; H = h; K = k; PW = w * k; PH = h * k; Buf = new int[PW * PH]; Floor = h - 1; }
    public void Clear() { Array.Clear(Buf, 0, Buf.Length); }

    // ---- fiziksel piksel işlemleri (K = 1 çizimleri ve alt yapı) ----
    // Dağınık (dither) piksel: a < 1 iken Bayer eşiğinin altındakiler atlanır
    public void Put(int x, int y, int c, double a)
    {
        if ((uint)x >= (uint)PW || (uint)y >= (uint)PH) return;
        if (a < 1 && a <= Bayer[((y & 3) << 2) | (x & 3)]) return;
        Buf[y * PW + x] = unchecked((int)0xFF000000) | c;
    }
    public void Px(double x, double y, int c) { Put((int)Math.Floor(x), (int)Math.Floor(y), c, 1); }

    public void BlendPx(int x, int y, int c, double a)
    {
        if (a <= 0.004 || (uint)x >= (uint)PW || (uint)y >= (uint)PH) return;
        if (a > 1) a = 1;
        int i = y * PW + x, d = Buf[i];
        double ia = 1 - a, da = ((d >> 24) & 255) / 255.0;
        int r = (int)(((c >> 16) & 255) * a + ((d >> 16) & 255) * ia), g = (int)(((c >> 8) & 255) * a + ((d >> 8) & 255) * ia), b = (int)((c & 255) * a + (d & 255) * ia);
        int oa = (int)((a + da * ia) * 255);
        Buf[i] = (oa << 24) | (r << 16) | (g << 8) | b;
    }
    public void Blend(double x, double y, int c, double a) { BlendPx((int)Math.Floor(x), (int)Math.Floor(y), c, a); }

    public void AddPx(int x, int y, int c, double k)
    {
        if (k <= 0.004 || (uint)x >= (uint)PW || (uint)y >= (uint)PH) return;
        int i = y * PW + x, d = Buf[i];
        int r = Math.Min(255, (int)(((d >> 16) & 255) + ((c >> 16) & 255) * k)), g = Math.Min(255, (int)(((d >> 8) & 255) + ((c >> 8) & 255) * k)), b = Math.Min(255, (int)((d & 255) + (c & 255) * k));
        Buf[i] = (d & unchecked((int)0xFF000000)) | (r << 16) | (g << 8) | b;
    }

    // ---- tamsayı kaynaşım (yoğun döngülerde): a 0..255; c önceden çarpılmamış renk ----
    [MethodImpl(MethodImplOptions.AggressiveInlining)]
    static int Div255(int x) { x += 128; return (x + (x >> 8)) >> 8; }
    [MethodImpl(MethodImplOptions.AggressiveInlining)]
    void BlendI(int x, int y, int c, int a)
    {
        if (a <= 0 || (uint)x >= (uint)PW || (uint)y >= (uint)PH) return;
        int i = y * PW + x;
        if (a >= 255) { Buf[i] = unchecked((int)0xFF000000) | c; return; }
        int d = Buf[i], ia = 255 - a, da = (int)((uint)d >> 24);
        int r = Div255(((c >> 16) & 255) * a + ((d >> 16) & 255) * ia), g = Div255(((c >> 8) & 255) * a + ((d >> 8) & 255) * ia), b = Div255((c & 255) * a + (d & 255) * ia);
        Buf[i] = ((a + Div255(da * ia)) << 24) | (r << 16) | (g << 8) | b;
    }
    // Katı parçacığın sağ-altına 1 fiziksel piksellik koyu gölge (sonraki piksel gövdeyi zaten üstüne çizer)
    [MethodImpl(MethodImplOptions.AggressiveInlining)]
    void BlendS(int x, int y, int c, int a, bool shadow)
    {
        if (shadow) BlendI(x + 1, y + 1, ShadowColor, a * 45 / 100);
        BlendI(x, y, c, a);
    }

    // ---- mantıksal koordinatlı yumuşak kenarlı çizimler ----
    static readonly float[] GlowLut = MakeGlowLut();
    static float[] MakeGlowLut() { var l = new float[257]; for (int i = 0; i <= 256; i++) { double f = 1 - Math.Sqrt(i / 256.0); l[i] = (float)(f * f); } return l; }

    // Yumuşak ışık hâlesi (toplamalı). Büyük hâleler 2x2 bloklarla hesaplanır: zaten pürüzsüzdür
    public void Glow(double x, double y, double r, int c, double k)
    {
        x *= K; y *= K; r *= K;
        if (r < 1 || k <= 0.004) return;
        int x0 = Math.Max(0, (int)Math.Floor(x - r)), x1 = Math.Min(PW - 1, (int)Math.Ceiling(x + r));
        int y0 = Math.Max(0, (int)Math.Floor(y - r)), y1 = Math.Min(PH - 1, (int)Math.Ceiling(y + r));
        int st = r > 20 ? 2 : 1;
        double ir2 = 1 / (r * r), kr = ((c >> 16) & 255) * k, kg = ((c >> 8) & 255) * k, kb = (c & 255) * k;
        for (int py = y0; py <= y1; py += st)
        {
            double dy = py + 0.5 * st - y;
            for (int px = x0; px <= x1; px += st)
            {
                double dx = px + 0.5 * st - x, d = (dx * dx + dy * dy) * ir2;
                if (d >= 1) continue;
                float f = GlowLut[(int)(d * 256)];
                int ar = (int)(kr * f), ag = (int)(kg * f), ab = (int)(kb * f);
                if ((ar | ag | ab) == 0) continue;
                for (int yy = py; yy < py + st && yy < PH; yy++)
                    for (int xx = px; xx < px + st && xx < PW; xx++)
                    {
                        int i = yy * PW + xx, dd = Buf[i];
                        int rr = Math.Min(255, ((dd >> 16) & 255) + ar), gg = Math.Min(255, ((dd >> 8) & 255) + ag), bb = Math.Min(255, (dd & 255) + ab);
                        Buf[i] = (dd & unchecked((int)0xFF000000)) | (rr << 16) | (gg << 8) | bb;
                    }
            }
        }
    }

    // Yumuşak gölge: merkezde a, kenara doğru söner; açık pencerede beyaz kar kaybolmaz, koyu zeminde zaten görünmez. Zeminin altına inmez
    public void Shade(double x, double y, double r, double a)
    {
        x *= K; y *= K; r *= K;
        if (r < 0.8 || a <= 0.004) return;
        int x0 = Math.Max(0, (int)Math.Floor(x - r)), x1 = Math.Min(PW - 1, (int)Math.Ceiling(x + r));
        int y0 = Math.Max(0, (int)Math.Floor(y - r)), y1 = Math.Min(Math.Min(PH - 1, (int)(Floor * K) - 1), (int)Math.Ceiling(y + r));
        double ir = 1 / r, a255 = a * 255;
        for (int py = y0; py <= y1; py++)
        {
            double dy = (py + 0.5 - y) * ir;
            for (int px = x0; px <= x1; px++)
            {
                double dx = (px + 0.5 - x) * ir, d2 = dx * dx + dy * dy;
                if (d2 >= 1) continue;
                double f = 1 - d2;
                BlendI(px, py, ShadowColor, (int)(a255 * f * f));
            }
        }
    }

    // Disk: kenarı 1 fiziksel piksel boyunca yumuşar; r mantıksal piksel
    public void Disc(double x, double y, double r, int c, double a)
    {
        if (a <= 0.004) return;
        x *= K; y *= K; r *= K;
        if (r < 0.5) r = 0.5;
        bool sh = Outline && r >= 1.3;                  // küçücük benekler gölgesiz
        int x0 = Math.Max(0, (int)Math.Floor(x - r - 1)), x1 = Math.Min(PW - 1, (int)Math.Ceiling(x + r + 1));
        int y0 = Math.Max(0, (int)Math.Floor(y - r - 1)), y1 = Math.Min(PH - 1, (int)Math.Ceiling(y + r + 1));
        double inner = r - 0.5, in2 = inner > 0 ? inner * inner : -1, out2 = (r + 0.5) * (r + 0.5);
        int a255 = (int)(a * 255 + 0.5);
        for (int py = y0; py <= y1; py++)
        {
            double dy = py + 0.5 - y;
            for (int px = x0; px <= x1; px++)
            {
                double dx = px + 0.5 - x, d2 = dx * dx + dy * dy;
                if (d2 >= out2) continue;
                int al = d2 <= in2 ? a255 : (int)(a255 * (r + 0.5 - Math.Sqrt(d2)));
                BlendS(px, py, c, al, sh && al < a255);   // gölge yalnız kenar piksellerinde: iç kısmı gövde zaten örter
            }
        }
    }

    // Çizgi (uçları yuvarlak): genişlik w mantıksal piksel; alfa başta a0, sonda a1
    public void Seg(double x0, double y0, double x1, double y1, double w, int c, double a0, double a1)
    {
        x0 *= K; y0 *= K; x1 *= K; y1 *= K;
        double hw = Math.Max(0.55, w * K / 2);
        bool sh = Outline;
        double dx = x1 - x0, dy = y1 - y0, len2 = dx * dx + dy * dy, il2 = len2 > 0 ? 1 / len2 : 0, lim = hw + 0.5, lim2 = lim * lim, in2 = hw > 0.5 ? (hw - 0.5) * (hw - 0.5) : -1;
        int bx0 = Math.Max(0, (int)Math.Floor(Math.Min(x0, x1) - lim)), bx1 = Math.Min(PW - 1, (int)Math.Ceiling(Math.Max(x0, x1) + lim));
        int by0 = Math.Max(0, (int)Math.Floor(Math.Min(y0, y1) - lim)), by1 = Math.Min(PH - 1, (int)Math.Ceiling(Math.Max(y0, y1) + lim));
        double slope = Math.Abs(dy) >= Math.Abs(dx) && dy != 0 ? dx / dy : 0, span = Math.Abs(dy) >= Math.Abs(dx) && dy != 0 ? lim * Math.Sqrt(len2) / Math.Abs(dy) + 1 : -1;
        for (int py = by0; py <= by1; py++)
        {
            int px0 = bx0, px1 = bx1;
            if (span > 0)                               // dik çizgi: satır başına yalnız çizginin yakını taranır
            {
                double yc = Math.Max(Math.Min(y0, y1), Math.Min(Math.Max(y0, y1), py + 0.5)), xs = x0 + (yc - y0) * slope;
                px0 = Math.Max(bx0, (int)Math.Floor(xs - span)); px1 = Math.Min(bx1, (int)Math.Ceiling(xs + span));
            }
            for (int px = px0; px <= px1; px++)
            {
                double ex = px + 0.5 - x0, ey = py + 0.5 - y0, u = (ex * dx + ey * dy) * il2;
                u = u < 0 ? 0 : u > 1 ? 1 : u;
                double fx = ex - dx * u, fy = ey - dy * u, d2 = fx * fx + fy * fy;
                if (d2 >= lim2) continue;
                double al = a0 + (a1 - a0) * u;
                if (d2 > in2) al *= lim - Math.Sqrt(d2);
                BlendS(px, py, c, (int)(al * 255 + 0.5), sh);
            }
        }
    }

    // Taç yaprağı / yaprak çizicileri için: tek piksel, kapsama 0..1 ve alfa
    public void Plot(int px, int py, int c, double a, bool shadow) { int a255 = (int)(a * 255 + 0.5); BlendS(px, py, c, a255, shadow && a255 < 250); }
}

// Düşük çözünürlüklü (K = 1) tuvali ekrana "s" kat, en yakın komşuyla büyütür (kuzey ışıkları: yumuşak, yoğun, blok görünmez)
sealed class AuraUpscaler
{
    // dst: (PW*s) x (PH*s) piksel
    public void Run(AuraCanvas q, int s, int[] dst)
    {
        int w = q.PW, h = q.PH, bw = w * s;
        int[] src = q.Buf;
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
    }
}

abstract class AuraEffect
{
    // Hafif, orta, yoğun: parçacık sayısının pixelfx'in özgün sahnesine oranı (özgün sayı "orta ile yoğun" arasındadır)
    public static readonly double[] Levels = { 0.14, 0.42, 0.9 };
    protected virtual double[] Table { get { return Levels; } }
    public static readonly string[] Ids = { "snow", "rain", "leaves", "blossom", "aurora", "fireflies", "dandelion", "meteors" };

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
            case "dandelion": return new DandelionFx();
            case "meteors": return new MeteorsFx();
        }
        return null;
    }

    // t: saniye (sınırsız büyüyebilir; çizimler kendi döngüsüne göre mod alır), level 1..3, frame: kare sayacı
    public abstract void Draw(AuraCanvas q, double t, int level, int frame);
    public virtual bool Outlined { get { return false; } }
    public virtual bool Hi { get { return true; } }       // true: tampon ekran çözünürlüğünde, parçacıklar yumuşak kenarla çizilir; false: düşük çözünürlük, ekrana büyütülür (kuzey ışıkları)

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
            double y1 = L == 0 ? q.H * (0.33 + AuraMath.Rand(sd, i, j, 1) * 0.59) : q.Floor + 0.4 - AuraMath.Rand(sd, i, j, 9) * 1.4, y0 = -6, y = y0 + (y1 - y0) * Math.Min(1, u / air);
            double r6 = AuraMath.Rand(sd, i, j, 6), fa = 1;
            if (rest)
            {
                double rf = (u - air) / (1 - air);
                fa = rf < 0.6 ? 1 : 1 - (rf - 0.6) / 0.4;
                if (!Kick(q, Key(L, i, D, m, k), ref x, ref y, ref fa)) continue;
            }
            if (L == 0)
            {
                q.Disc(x, y, 0.42, r6 < 0.5 ? C[4] : C[5], Math.Min(1, (1 - u) * 6));   // uzak: küçük bir benek, bitmeden önce silinir
                continue;
            }
            if (L == 1)
            {
                bool big = r6 < 0.3;
                double r = big ? 0.78 : 0.52;
                q.Shade(x + 0.3, y + 0.45, r * 2.3, 0.3 * fa);           // açık zeminde de seçilsin
                q.Glow(x, y, r * 3.2, C[6], (big ? 0.5 : 0.32) * fa);   // yumuşak ışıma: kar tanesi sert bir nokta değil
                q.Disc(x, y, r, big ? White : C[7], fa);
                continue;
            }
            if (rest) { q.Shade(x + 0.3, y + 0.4, 1.9, 0.3 * fa); q.Glow(x, y, 2.4, C[6], 0.4 * fa); q.Disc(x, y, 0.85, White, fa); continue; }
            int rr = r6 < 0.4 ? 2 : r6 < 0.8 ? 3 : 4;
            double spin = (0.5 + AuraMath.Rand(sd, i, j, 7) * 1.1) * (AuraMath.Rand(sd, i, j, 10) < 0.5 ? -1 : 1);
            Crystal(q, x, y, rr, age * spin + AuraMath.Rand(sd, i, j, 8) * AuraMath.Tau);
        }
    }

    // Yakın kristal: altı kollu, her kolda iki dal, uçlarda parıltı; yavaşça döner. Ölçüler mantıksal piksel
    static void Crystal(AuraCanvas q, double x, double y, int r, double ang)
    {
        double L = 0.9 * r + 0.9;
        q.Shade(x + 0.4, y + 0.6, L + 0.9, 0.16);
        q.Outline = true;                               // kolların ince gölgesi: açık zeminde kristal biçimi seçilsin
        for (int a = 0; a < 6; a++)
        {
            double an = ang + a * Math.PI / 3, ca = Math.Cos(an), sa = Math.Sin(an);
            q.Seg(x, y, x + ca * L, y + sa * L, 0.36, C[6], 0.95, 0.95);
            double bx = x + ca * L * 0.58, by = y + sa * L * 0.58, bl = L * 0.34;
            for (int sg = -1; sg <= 1; sg += 2)
            {
                double ab = an + sg * 0.95;
                q.Seg(bx, by, bx + Math.Cos(ab) * bl, by + Math.Sin(ab) * bl, 0.3, C[6], 0.85, 0.65);
            }
            q.Disc(x + ca * L, y + sa * L, 0.26, White, 1);
        }
        q.Disc(x, y, 0.55, White, 1);
        q.Outline = false;
        q.Glow(x, y, r * 2 + 3, C[5], 0.13);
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
        int sd = 4 * 11 + L, n = Count(q, ly.N, level), nl = Bound(L, n), c1 = C[ly.Col[1]], c2 = C[ly.Col[2]], len = ly.Len;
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
            double wd = ly.Near ? 0.62 : 0.46;
            if (len <= 2) { q.Seg(x - Ux * 1.6, y - Uy * 1.6, x, y, wd * 0.8, c1, a * 0.4, a * 0.9); q.Disc(x, y, wd * 0.6, c2, a); }
            else
            {
                q.Seg(x - Ux * len, y - Uy * len, x, y, wd, c1, a * 0.12, a);   // kuyruk silikten gövdeye
                q.Disc(x, y, wd * 0.62, c2, a);
            }
            if (ly.Near) q.Glow(x, y - 1.5, 3, C[5], 0.12);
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

    // Sıçrama: çarpma anında parlak bir nokta, yayılıp sönen yassı bir halka, havaya fırlayan damlalar. Bittiğinde false
    static bool Crown(AuraCanvas q, double x, double z, double age, double size, double h)
    {
        int hot = C[6], cool = C[4];
        double L = 0.22 + 0.14 * size, u = age / L;
        if (u >= 1) return false;
        if (age < 0.1) q.Disc(x, z - 0.5, 0.5 + 0.35 * size, age < 0.05 ? White : hot, 1 - age * 4);
        if (u > 0.12)
        {
            double rx = 1 + (1.5 + 3.5 * size) * Math.Sqrt(u), ry = rx * 0.3, al = (1 - u) * (0.5 + 0.5 * size);
            int N = size > 0.5 ? 12 : 8;
            for (int i = 0; i < N; i++)
            {
                double a0 = AuraMath.Tau * i / N, a1 = AuraMath.Tau * (i + 1) / N;
                q.Seg(x + Math.Cos(a0) * rx, z - 0.3 + Math.Sin(a0) * ry, x + Math.Cos(a1) * rx, z - 0.3 + Math.Sin(a1) * ry, 0.34, u < 0.6 ? hot : cool, al, al);
            }
        }
        int nd = size > 0.5 ? 2 : 1, H = (int)Math.Floor(h * 1e6);
        for (int d = 0; d < nd; d++)
        {
            double vx = (AuraMath.Rand(H, d, 1) - 0.5) * 2 * (20 + 30 * size), vy = -(50 + AuraMath.Rand(H, d, 2) * 60 * (0.4 + size));
            double y = z - 1 + vy * age + 475 * age * age;
            if (y < z - 0.5 && age < 0.3) q.Disc(x + vx * age, y, 0.3, age < 0.1 ? White : hot, 1 - age / 0.3);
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
            double bottom = q.Floor - 0.5, p1 = 0.45 * dur + 0.9 * (Hc(w * dur + ph0) - Hc(ph0)) / w;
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
                tilt = (AuraMath.Rand(sd, i, j, 12) - 0.5) * 0.5; flip = 0.42;   // düz yatar
                if (!Kick(q, Key(near ? 1 : 0, i, D, m, k), ref x, ref y, ref fa)) continue;
            }
            Leaf(q, x, y, size, tilt, flip, shape, col, fa);
            // yüzü ışığa dönen yaprak bir an parlar
            if (!rest && flip > 0.86)
            {
                double kk = (flip - 0.86) / 0.14, hx = x - Math.Cos(tilt) * size * 0.3, hy = y - Math.Sin(tilt) * size * 0.3 - 1;
                q.Disc(hx, hy, 0.35, col[5], kk);
                q.Glow(hx, hy, 5 + size * 0.5, col[4], 0.22 * kk);
            }
        }
    }

    static double Atan2(double y, double x)               // hızlı yaklaşık (hata < 0.001 rad): yaprak şekli piksel başına çağırır
    {
        double ax = Math.Abs(x), ay = Math.Abs(y), mx = Math.Max(ax, ay), mn = Math.Min(ax, ay);
        if (mx == 0) return 0;
        double a = mn / mx, s2 = a * a, r = ((-0.0464964749 * s2 + 0.15931422) * s2 - 0.327622764) * s2 * a + a;
        if (ay > ax) r = Math.PI / 2 - r;
        if (x < 0) r = Math.PI - r;
        return y < 0 ? -r : r;
    }
    static double Shape(int s, double u, double v)
    {
        if (s == 0) return Math.Abs(u) >= 1 ? 9 : (v * v) / (0.36 * (1 - u * u) * (1.15 - 0.3 * u));
        if (s == 1) { double r = Math.Sqrt(u * u + v * 1.1 * v * 1.1), a = Atan2(v, u), cs = Math.Abs(Math.Cos(2.5 * a)); return r / (0.62 + 0.38 * cs * Math.Sqrt(cs)); }
        return Math.Abs(u) >= 1 ? 9 : (v * v) / (0.16 * (1 - u * u));
    }

    // Yaprak: dönerken enine ezilir (işaret hangi yüzü gösterdiğini söyler), eğilir; kenarı koyu bir çizgi, ortasında damar; arka yüz daha soluk.
    // Her fiziksel piksel için tek örnek, kenar kapsamasıyla yumuşatılır (alt örnekleme yok)
    static void Leaf(AuraCanvas q, double x, double y, double size, double ang, double flip, int shape, int[] col, double al)
    {
        bool back = flip < -0.25;
        double fs = 0.35 + 0.65 * Math.Abs(flip), c = Math.Cos(ang), s = Math.Sin(ang), L = size, Wd = size * 0.9, wfs = Wd * fs, ext = L + 1.5, K = q.K;
        int f0, f1, f2;
        if (back) { f0 = AuraMath.Mix(col[1], 0x9c8a78, 0.2); f1 = AuraMath.Mix(col[2], 0xc8b49c, 0.22); f2 = AuraMath.Mix(col[3], 0xe0d0b8, 0.22); }
        else { f0 = col[2]; f1 = col[3]; f2 = col[4]; }
        int rim = col[0], vein = back ? AuraMath.Mix(col[2], 0xe8dcc8, 0.5) : col[1];
        double pd = 1.0 / (Math.Max(0.6, Math.Min(L, wfs)) * K);   // bir fiziksel pikselin d birimindeki boyu
        int ya = Math.Max(0, (int)Math.Floor((y - ext) * K)), yb = Math.Min(q.PH - 1, (int)Math.Ceiling((y + ext) * K));
        double hh = wfs * 1.25 + 0.8;
        var lut = new int[17];                                    // iç renk: kenardan kenara f2 -> f1 -> f0
        for (int g = 0; g <= 16; g++) lut[g] = g < 8 ? AuraMath.Mix(f2, f1, g / 8.0) : AuraMath.Mix(f1, f0, (g - 8) / 8.0);
        for (int py = ya; py <= yb; py++)
        {
            double dy = (py + 0.5) / K - y, r0, r1;
            if (!AuraMath.RowRange(dy, c, s, -1.45 * L, 1.3 * L, hh, out r0, out r1)) continue;
            int xa = Math.Max(0, (int)Math.Floor((x + r0) * K - 0.5)), xb = Math.Min(q.PW - 1, (int)Math.Ceiling((x + r1) * K - 0.5));
            for (int px = xa; px <= xb; px++)
            {
                double dx = (px + 0.5) / K - x, lu = (dx * c + dy * s) / L, cw = -dx * s + dy * c, ac = Math.Abs(cw);
                if (lu < -1.45 || lu > 1.3 || ac > hh) continue;
                double lv = cw / wfs, d = Shape(shape, lu, lv);
                double covB = AuraMath.Clamp(0.5 + (1.32 - d) / pd), covS = 0;
                if (lu < -0.92 && lu > -1.25) covS = AuraMath.Clamp(0.5 + (0.5 - ac) * K);   // sap
                if (covB <= 0.01 && covS <= 0.01) continue;
                double w = lv + 0.5, rimT = AuraMath.Clamp(0.5 + (d - 1.0) / pd), vc = (lu > -0.9 && lu < 0.75 && ac < 0.22 + 1.0 / K) ? AuraMath.Clamp(0.5 + (0.22 - ac) * K) : 0;
                int fill = lut[w <= 0 ? 0 : w >= 1 ? 16 : (int)(w * 16)];
                if (vc > 0) fill = AuraMath.Mix(fill, vein, vc * 0.85);
                int cc = covS > covB ? rim : rimT > 0 ? AuraMath.Mix(fill, rim, rimT) : fill;
                q.Plot(px, py, cc, Math.Max(covB, covS) * al, false);
            }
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
                q.Disc(x, y - 0.8, 0.4, 0xffffff, g);
                q.Glow(x, y, near != 0 ? 7 : 5, C[4], (near != 0 ? 0.32 : 0.22) * g);
            }
        }
    }

    // Yaprak: tabanda koyu, uçta açık, bir yanı ışıklı; arka yüzü bir ton koyu
    static void Petal(AuraCanvas q, double x, double y, double len, double ang, double flip, double al)
    {
        // tek örnekli, kenar kapsamasıyla yumuşatılmış taç yaprağı
        double fs = 0.3 + 0.7 * Math.Abs(flip), c = Math.Cos(ang), s = Math.Sin(ang), e = len + 1, K = q.K, lf = len * fs;
        bool back = flip < -0.2;
        int f0 = back ? C[1] : C[2], f1 = back ? C[2] : C[3], f2 = back ? C[3] : C[4], tip = back ? C[3] : C[5];
        int ya = Math.Max(0, (int)Math.Floor((y - e) * K)), yb = Math.Min(q.PH - 1, (int)Math.Ceiling((y + e) * K));
        double hh = 0.8 * lf + 0.8;
        for (int py = ya; py <= yb; py++)
        {
            double dy = (py + 0.5) / K - y, r0, r1;
            if (!AuraMath.RowRange(dy, c, s, -1.05 * len, 1.05 * len, hh, out r0, out r1)) continue;
            int xa = Math.Max(0, (int)Math.Floor((x + r0) * K - 0.5)), xb = Math.Min(q.PW - 1, (int)Math.Ceiling((x + r1) * K - 0.5));
            for (int px = xa; px <= xb; px++)
            {
                double dx = (px + 0.5) / K - x, u = (dx * c + dy * s) / len, vw = -dx * s + dy * c, av = Math.Abs(vw);
                if (u < -1.05 || u > 1.05 || av > hh) continue;
                double hw = Math.Abs(u) >= 1 ? 0 : 0.55 * Math.Sqrt(1 - u * u) * (1 + 0.35 * u) * lf;
                double cov = AuraMath.Clamp(0.5 + (hw - av) * K) * AuraMath.Clamp(0.5 + (1 - Math.Abs(u)) * len * K);
                if (u > 0.7) cov *= AuraMath.Clamp(0.5 + (av - 0.12 * lf) * K);   // uçtaki çentik
                if (cov <= 0.01) continue;
                double vs = vw / lf, mid = AuraMath.Clamp(0.5 - vs * 1.2);
                int cc = AuraMath.Mix(f0, AuraMath.Mix(f1, f2, mid), AuraMath.Clamp((u + 0.55) / 0.5));
                double tm = AuraMath.Clamp((u - 0.35) / 0.3) * AuraMath.Clamp(0.5 - vs * 2);
                if (tm > 0) cc = AuraMath.Mix(cc, tip, tm);
                q.Plot(px, py, cc, cov * al, q.Outline);
            }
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
            q.Disc(x, y, 0.6, 0xffe08a, fa);
            q.Glow(x, y, 8, C[4], 0.2 * fa);
        }
    }
}

// ---------- Kuzey ışıkları ----------
sealed class AuroraFx : AuraEffect
{
    public override bool Hi { get { return false; } }
    const double D = 12;
    const int GW = 320, GH = 180;
    static readonly int[] G = AuraMath.Pal("#081a1e", "#0d3a36", "#13664e", "#1fa06a", "#3fd88e", "#9af7bf", "#e6fff0");
    static readonly int[] U = AuraMath.Pal("#120b2a", "#26164f", "#41208a", "#6a34c0", "#9c62e8", "#d2b4ff", "#f6eeff");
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
        // her tuval satırına, iki sütuna paylaştırılarak çizilir: kesiksiz, kenarı yumuşak bir tel
        foreach (Ray r in rays)
        {
            double rx = (r.X + 160) * sx - 0.5, y0 = (r.Hem + 180) * sy, len = r.H * sy;
            int ix = (int)Math.Floor(rx), end = (int)Math.Ceiling(y0 - len);
            double fr = rx - ix;
            for (int y = (int)Math.Floor(y0) - 1; y > end; y--)
            {
                double u = (y0 - y) / len, a = r.K * op * Math.Pow(1 - u, 1.3);
                int col = AuraMath.Mix(G[5], U[5], AuraMath.Smooth(0.3, 0.65, u));
                q.BlendPx(ix, y, col, a * (1 - fr));
                q.BlendPx(ix + 1, y, col, a * fr);
            }
            q.Px((r.X + 160) * sx, y0, G[6]);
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
        double fast = 256 * 2 * t / D, slow = 256 * t / D, p1 = 0, p2 = 0, lastX = -999, px = double.NaN;
        for (double s = c.S0; s < c.S1; s += 0.5)
        {
            double x = s + c.Fold * Math.Sin(AuraMath.Tau * s / c.Flam + Cyc(t, c.Cy[0], n * 2)) + 5 * Math.Sin(AuraMath.Tau * s / 64 + Cyc(t, c.Cy[2], n));
            // kıvrımda perde yandan görünür, ışık birikir; sınırsız birikim tam boy beyaz bir çizgi yapar, en çok ~3 kata izin verilir
            double fold = double.IsNaN(px) ? 1 : Math.Max(0.3, Math.Min(1, Math.Abs(x - px) * 2));
            px = x;
            if (x < X0 - 2 || x >= X0 + GW + 1) continue;
            double hem = c.Y + c.Slope * s + c.Amp * Math.Sin(AuraMath.Tau * s / c.Lam + Cyc(t, c.Cy[1], n * 1.7)) + c.Rip * Math.Sin(AuraMath.Tau * s / 23 - Cyc(t, 7, n));
            double env = AuraMath.Smooth(c.S0, c.S0 + 60, s) * (1 - AuraMath.Smooth(c.S1 - 70, c.S1, s));
            double r1 = AuraMath.Clamp((AuraMath.Sample(F, s * 5 - fast + n * 40, 10 + n * 30) - 0.38) * 3.2), r2 = AuraMath.Clamp((AuraMath.Sample(F, s * 4.3 + fast * 0.7 + n * 90, 50 + n * 13) - 0.35) * 3);
            double patch = AuraMath.Sample(F, s * 0.7 + slow + n * 17, 80 + n * 9);
            double k = c.K * env * breath * (0.2 + 0.8 * r1) * (0.3 + 1.4 * Math.Max(0, patch - 0.3)), kr = k;
            k *= fold;
            if (k < 0.01) continue;
            double h = c.Height * (0.45 + 0.75 * r2) * (0.75 + 0.5 * patch);
            int xi = (int)Math.Floor(x - X0);
            double fr = x - X0 - xi;
            if (p1 > 0.75 && p1 >= p2 && p1 >= r1 && Math.Abs(x - lastX) > 2 && kr > 0.25) { rays.Add(new Ray { X = x, Hem = hem - 1, H = h * 0.9, K = Math.Min(0.85, kr * 0.9) }); lastX = x; }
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
        if (depth == 0)
        {
            if (g < 0.08) return;
            q.Disc(x, y, 0.5, g > 0.6 ? C[4] : C[3], Math.Min(1, g * 1.6));
            q.Glow(x, y, 6, C[2], 0.45 * g);
            return;
        }
        // ışıdığı sürece az önce bulunduğu yerde kısa bir ışık izi
        if (g > 0.3)
            for (int j = 1; j <= 4; j++)
            {
                double tx, ty;
                Pos(q, i, t - j * 0.05, out tx, out ty);
                q.Disc(tx, ty, 0.4, C[2], (g - 0.3) * (1 - j / 5.0) * 1.3);
            }
        if (depth == 1)
        {
            q.Disc(x, y, 0.6, g > 0.5 ? C[5] : g > 0.15 ? C[3] : C[1], 1);
            q.Glow(x, y, 9, C[2], 0.5 * g);
            q.Glow(x, y, 3, C[4], 0.5 * g);
            return;
        }
        // yakın olan: koyu gövde, üstünde bulanık kanatlar, kuyruğunda fener; en parlak anında ışıltı
        double nx, ny;
        Pos(q, i, t + 0.05, out nx, out ny);
        int dir = nx >= x ? 1 : -1, beat = (int)Math.Floor(t * 30) % 2;
        int wing = AuraMath.Mix(C[1], 0xffffff, 0.4);
        q.Seg(x + dir * 0.3, y, x + dir * 2.2, y, 0.8, C[0], 1, 1);                 // gövde
        q.Seg(x, y - 1.1 - beat * 0.6, x + dir * 1.6, y - 1.1 - beat * 0.6, 0.7, wing, 0.55, 0.3);   // kanatlar
        q.Disc(x - dir * 0.4, y, 0.85, g > 0.5 ? C[4] : g > 0.15 ? C[3] : C[1], 1);   // fener
        if (g > 0.3) q.Disc(x - dir * 0.4, y, 0.5, C[5], 1);
        if (g > 0.7)
        {
            double[][] arms = { new[] { 0, -2.4 }, new[] { 0, 2.4 }, new[] { -2.4, 0 }, new[] { 2.4, 0 } };
            foreach (double[] a in arms) q.Disc(x - dir * 0.4 + a[0], y + a[1], 0.35, C[3], (g - 0.7) * 3);
        }
        q.Glow(x, y, 28, C[2], 0.45 * g);
        q.Glow(x, y, 10, C[4], 0.5 * g);
        q.Glow(x, y, 4, C[5], 0.5 * g);
    }
}

// ---------- Karahindiba tohumları ----------
sealed class DandelionFx : AuraEffect
{
    const double D = 16;
    static readonly int[] C = AuraMath.Pal("#5a4428", "#8a7048", "#e6e0cc", "#fffdf4");
    public override bool Outlined { get { return true; } }

    // Tohumlar 2-4'lük seyrek kümelerle gelir: kümenin yeri ve zamanı ortak, üyeleri biraz dağınık. Yan rüzgârla yavaşça süzülür, ara sıra sıcak hava onları biraz kaldırır
    public override void Draw(AuraCanvas q, double t, int level, int frame)
    {
        t = Begin(t) % D;
        int sd = 57, n = Count(q, 26, level), nl = Bound(0, n);
        const double air = 0.8;                                // sonra zeminde yatar ve söner (~5 sn)
        for (int i = 0; i < nl; i++)
        {
            int g = i / 3;                                     // küme
            double ph = g * 0.618034 + AuraMath.Rand(sd, g, 71) * 0.15 + AuraMath.Rand(sd, i, 72) * 0.05;   // kümeler döngüye eşit yayılır: seyrek seviyede de ekran uzun süre boş kalmaz
            if (!Alive(0, i, n, Fall(D, 1, (int)Math.Floor(t / D + ph)))) continue;
            double u = AuraMath.Wrap(t / D + ph, 1), a = Math.Min(u, air) / air, dur = D * air;
            double vx = 14 + AuraMath.Rand(sd, g, 4) * 12, y0 = -10 - AuraMath.Rand(sd, i, 3) * 16;
            double x0 = AuraMath.Rand(sd, g, 1) * q.W - vx * dur * 0.5 + (AuraMath.Rand(sd, i, 2) - 0.5) * 22;   // uçuşun ortası ekrana eşit dağılır
            double w = 0.5 + AuraMath.Rand(sd, i, 5) * 0.6, p0 = AuraMath.Rand(sd, i, 6) * AuraMath.Tau;
            double s = Math.Sin(a * Math.PI), sway = Math.Sin(w * a * dur + p0);
            double x = x0 + vx * a * dur + 9 * s * Math.Sin(0.37 * a * dur + p0), y = y0 + (q.Floor - 1.4 - y0) * a - 16 * s * Math.Max(0, sway);
            double ang = -0.22 + 0.18 * Math.Cos(w * a * dur + p0), fa = 1, sc = 1.1 + AuraMath.Rand(sd, i, 7) * 0.4;
            bool rest = u >= air;
            if (rest)
            {
                double rf = (u - air) / (1 - air);
                fa = rf < 0.5 ? 1 : 1 - (rf - 0.5) / 0.5;
                ang = AuraMath.Rand(sd, i, 8) < 0.5 ? -1.25 : 1.25;   // yan yatar
                if (!Kick(q, Key(0, i, D, 1, (int)Math.Floor(t / D + ph)), ref x, ref y, ref fa)) continue;
            }
            Seed(q, x, y, ang, sc, fa, rest);
        }
    }

    // Tohum: kahverengi tane, ince sap, tepesinde ışın ışın açılan beyaz paraşüt
    static void Seed(AuraCanvas q, double x, double y, double ang, double sc, double al, bool rest)
    {
        double ux = Math.Sin(ang), uy = -Math.Cos(ang), lim = q.Floor - 0.4;   // "yukarı" yönü
        double bx = x - ux * 1.3 * sc, by = y - uy * 1.3 * sc, tx = x + ux * 2.6 * sc, ty = y + uy * 2.6 * sc;
        q.Seg(bx, Math.Min(by, lim), x, Math.Min(y, lim), 0.55 * sc, C[0], al, al);            // tane
        q.Seg(x, y, tx, ty, 0.22 * sc, C[1], 0.8 * al, 0.6 * al);                               // sap
        for (int k = 0; k < 9; k++)
        {
            double sp = (k - 4) / 4.0 * 1.4, ca = Math.Cos(sp), sa = Math.Sin(sp), l = (2.4 + (k % 2) * 0.5) * sc;
            double dx = ux * ca - uy * sa, dy = ux * sa + uy * ca;
            double ex = tx + dx * l, ey = Math.Min(lim, ty + dy * l - (rest ? 0 : 0.35 * l * (1 - Math.Abs(sp))));
            q.Seg(tx, ty, ex, ey, 0.2 * sc, C[2], 0.75 * al, 0.35 * al);
            q.Disc(ex, ey, 0.28 * sc, C[3], 0.6 * al);
        }
        if (!rest) q.Glow(tx, ty, 4 * sc, C[3], 0.08 * al);
    }
}

// ---------- Yıldız kayması ----------
sealed class MeteorsFx : AuraEffect
{
    const double D = 30;
    const int S = 91, Max = 12;
    // Seviyeler iç içe: hafifte i % 3 == 0 (4 tane, ~7.5 sn'de bir), ortada i % 3 != 2 (8 tane), yoğunda hepsi (12, ~2.5 sn'de bir)
    static readonly int[] C = AuraMath.Pal("#9fd8ff", "#dff3ff", "#ffffff", "#c8ffe0");

    // Ekranın üst %40'ında çok soluk, göz kırpan yıldızlar; ara sıra ortak bir noktadan (radyant) saçılan ince, parlak çizgiler
    public override void Draw(AuraCanvas q, double t, int level, int frame)
    {
        double tm = AuraMath.Wrap(t + 4.76, D), top = q.Floor * 0.4;
        int lv = Math.Max(1, Math.Min(3, level)), ns = Count(q, 30, level);
        for (int i = 0; i < ns; i++)
        {
            double tw = 0.5 + 0.5 * Math.Sin(AuraMath.Tau * (1 + (int)(AuraMath.Rand(S, i, 3) * 3)) * tm / D + AuraMath.Rand(S, i, 4) * 6.3);
            q.Disc(AuraMath.Rand(S, i, 1) * q.W, AuraMath.Rand(S, i, 2) * top, 0.34, C[1], (0.18 + 0.22 * tw) * (0.5 + 0.5 * AuraMath.Rand(S, i, 5)));
        }
        double rx = q.W * 0.9, ry = -q.Floor * 0.45;
        for (int i = 0; i < Max; i++)
        {
            if (lv == 1 ? i % 3 != 0 : lv == 2 && i % 3 == 2) continue;
            double ts = (i + 0.15 + AuraMath.Rand(S, i, 10) * 0.7) / Max * D, dur = 0.45 + AuraMath.Rand(S, i, 11) * 0.55;
            double age = AuraMath.Wrap(tm - ts, D);
            if (age >= dur) continue;
            double p = age / dur;
            double sx = q.W * (0.05 + AuraMath.Rand(S, i, 12) * 0.7), sy = top * (0.05 + AuraMath.Rand(S, i, 13) * 0.45);
            double dx = sx - rx, dy = sy - ry, dl = Math.Sqrt(dx * dx + dy * dy);
            dx /= dl; dy /= dl;
            double v = 220 + AuraMath.Rand(S, i, 14) * 140, x = sx + dx * v * age, y = sy + dy * v * age;
            bool big = AuraMath.Rand(S, i, 15) < 0.2;          // ara sıra daha parlak, hafif yeşilimsi bir ateş topu
            double b = Math.Pow(Math.Sin(Math.PI * Math.Pow(p, 0.7)), 0.6) * AuraMath.Clamp((top * 1.05 - y) / (top * 0.15));
            if (b <= 0.01) continue;
            double len = (big ? 105 : 62) * (0.4 + 0.6 * Math.Min(1, p * 3)) * (0.6 + 0.4 * AuraMath.Rand(S, i, 16));
            q.Seg(x, y, x - dx * len, y - dy * len, big ? 1.8 : 1.3, C[0], 0.35 * b, 0);           // soluk, geniş kuyruk
            q.Seg(x, y, x - dx * len * 0.6, y - dy * len * 0.6, big ? 0.8 : 0.55, C[1], 0.95 * b, 0);
            q.Disc(x, y, big ? 0.9 : 0.6, C[2], b);
            q.Glow(x, y, big ? 9 : 6, big ? C[3] : C[0], (big ? 0.6 : 0.4) * b);
        }
    }
}
