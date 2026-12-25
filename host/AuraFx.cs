// Aura'nın çizimleri: kar, yağmur, sonbahar yaprakları, kiraz çiçekleri, kuzey ışıkları, ateş böcekleri, karahindiba, yıldız kayması, göçmen kuşlar, kelebekler, sabun köpükleri.
// Hareket ve çizim yöntemi pixelfx kitaplığından uyarlanmıştır (MIT; Copyright (c) 2026 Patch, Hugo Duprez / Sprite Fusion); bkz. THIRD-PARTY.md.
// Windows'a bağlı değildir: yalnızca int[] tuvale çizer. Her çizim zamanın işlevidir; tek durum, kedinin dağıttığı yatan parçacıkların kısa kaydıdır (Kick); denemesi tests/AuraTest.cs'te.
// Tuval düşük çözünürlüklüdür (yaklaşık 640x360; ekrana tam sayı katıyla büyütülür). Parçacık sayıları pixelfx'in 320x180'lik sahnesine göre alanla orantılı çoğalır, boyları ve hızları piksel olarak aynen kalır.

using System;
using System.Collections.Generic;
using System.IO;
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
    // Hızlı arksinüs (tablo) ve ara değerli tablo okuma: piksel başına çizimlerde
    static readonly float[] asin = MakeAsin();
    static float[] MakeAsin() { var a = new float[1026]; for (int i = 0; i < a.Length; i++) a[i] = (float)Math.Asin(Math.Min(1, i / 1024.0)); return a; }
    public static double Asin(double x) { double v = Lerp(asin, Math.Min(1, Math.Abs(x)) * 1024); return x < 0 ? -v : v; }
    public static double Lerp(float[] a, double i) { if (i < 0 || i >= a.Length - 1) return 0; int k = (int)i; return a[k] + (a[k + 1] - a[k]) * (i - k); }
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

// Açık bir pencerenin görünen üst kenarı (mantıksal koordinatlarda): kar birikmesi için kullanılır
struct AuraLedge
{
    public long Id;
    public double X1, X2, Y, Anchor;
    public AuraLedge(long id, double x1, double x2, double y, double anchor) { Id = id; X1 = x1; X2 = x2; Y = y; Anchor = anchor; }
}

// Tuval: önceden çarpılmış ARGB (0xAARRGGBB). Çizimler MANTIKSAL koordinatlarla (W x H, ~640x360) yapılır; tampon K kat büyüktür (PW x PH).
// K = 1: düşük çözünürlüklü tuval (kuzey ışıkları; ekrana büyütülür). K > 1: tampon ekranın kendisidir, parçacıklar tam çözünürlükte yumuşak kenarla çizilir.
// Işık (Light/Glow) alfayı değiştirmeden renk ekler; UpdateLayeredWindow bunu toplamalı ışık olarak gösterir
sealed class AuraCanvas
{
    public readonly int W, H, K, PW, PH;
    public readonly int[] Buf;
    // Zemin: görev çubuğunun üst kenarı (mantıksal satır). Kedi: ayaklarının konumu (NaN y = görev çubuğu), yarıçapı ve yürüyüp yürümediği
    public double Floor, CatX, CatY = double.NaN, CatR;
    public bool CatMoving;
    // Fare: yalnız hızla kar yığınından geçince ince kar tozu savurur (tıklamayı hiç engellemez)
    public double MouseX = double.NaN, MouseY = double.NaN, MouseVX, MouseVY;
    public bool SnowDrift = true;                       // kar birikmesi açık mı (AuraSettings.SnowDrift)
    public int SnowDepth = 2;                           // kar birikme yoğunluğu 1..3 (Az / Orta / Bol)
    public readonly List<AuraLedge> Ledges = new List<AuraLedge>();
    public readonly List<double> FloorBlocks = new List<double>();   // görev çubuğu çizgisini örten açık pencereler [x1, x2, ...]
    public bool FloorBlocked(double x)
    {
        for (int i = 0; i + 1 < FloorBlocks.Count; i += 2)
            if (x >= FloorBlocks[i] && x <= FloorBlocks[i + 1]) return true;
        return false;
    }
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
    public void BlendI(int x, int y, int c, int a)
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

    // Yumuşak ışık hâlesi (toplamalı). Yalnız çok büyük hâleler 2x2 bloklarla hesaplanır
    public void Glow(double x, double y, double r, int c, double k)
    {
        x *= K; y *= K; r *= K;
        if (r < 1 || k <= 0.004) return;
        int x0 = Math.Max(0, (int)Math.Floor(x - r)), x1 = Math.Min(PW - 1, (int)Math.Ceiling(x + r));
        int y0 = Math.Max(0, (int)Math.Floor(y - r)), y1 = Math.Min(PH - 1, (int)Math.Ceiling(y + r));
        int st = r > 80 ? 2 : 1;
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

    // Yumuşak kenarlı disk / bulut: merkezden kenara pürüzsüz söner (sert halka kenarı oluşturmaz)
    public void SoftDisc(double x, double y, double rx, double ry, int c, double a)
    {
        if (a <= 0.004) return;
        x *= K; y *= K; rx *= K; ry *= K;
        if (rx < 0.7) rx = 0.7;
        if (ry < 0.7) ry = 0.7;
        int x0 = Math.Max(0, (int)Math.Floor(x - rx)), x1 = Math.Min(PW - 1, (int)Math.Ceiling(x + rx));
        int y0 = Math.Max(0, (int)Math.Floor(y - ry)), y1 = Math.Min(PH - 1, (int)Math.Ceiling(y + ry));
        double irx = 1 / rx, iry = 1 / ry, a255 = a * 255;
        for (int py = y0; py <= y1; py++)
        {
            double dy = (py + 0.5 - y) * iry, dy2 = dy * dy;
            if (dy2 >= 1) continue;
            for (int px = x0; px <= x1; px++)
            {
                double dx = (px + 0.5 - x) * irx, d2 = dx * dx + dy2;
                if (d2 >= 1) continue;
                double f = 1 - d2;
                BlendI(px, py, c, (int)(a255 * f * f));
            }
        }
    }

    // Pürüzsüz eliptik su halkası: köşesiz, düğümsüz, her açıda eşit kalınlıklı yumuşak kenar (yağmur sıçramaları için)
    public void Ring(double x, double y, double rx, double ry, double w, int c, double a)
    {
        if (a <= 0.004 || rx < 0.4 || ry < 0.2) return;
        x *= K; y *= K; rx *= K; ry *= K;
        double hw = Math.Max(0.45, w * K * 0.5), pad = hw + 1.0;
        int x0 = Math.Max(0, (int)Math.Floor(x - rx - pad)), x1 = Math.Min(PW - 1, (int)Math.Ceiling(x + rx + pad));
        int y0 = Math.Max(0, (int)Math.Floor(y - ry - pad)), y1 = Math.Min(PH - 1, (int)Math.Ceiling(y + ry + pad));
        double irx = 1 / rx, iry = 1 / ry, irx2 = irx * irx, iry2 = iry * iry, a255 = a * 255;
        for (int py = y0; py <= y1; py++)
        {
            double dy = py + 0.5 - y, ny = dy * iry, ny2 = ny * ny, gy2 = dy * dy * iry2 * iry2;
            for (int px = x0; px <= x1; px++)
            {
                double dx = px + 0.5 - x, nx = dx * irx, s2 = nx * nx + ny2;
                if (s2 < 0.04) continue;
                double s = Math.Sqrt(s2), g = Math.Sqrt(dx * dx * irx2 * irx2 + gy2);
                if (g < 1e-6) continue;
                double dist = Math.Abs(s - 1.0) * s / g;
                double cov = AuraMath.Clamp(0.5 + hw - dist);
                if (cov > 0.01) BlendI(px, py, c, (int)(a255 * cov));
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

    // Dolu çokgen (mantıksal köşeler x0,y0,x1,y1...): satır başına 4 alt tarama, yatayda tam kapsama; kenarı yumuşak kalır
    readonly double[] crossX = new double[32];
    float[] cover = new float[0];                           // satırlar arasında hep sıfırdır
    double[] eTop = new double[64], eBot = new double[64], eX = new double[64], eK = new double[64];   // kenarlar: üst ve alt y, üstteki x, eğim
    int[] act = new int[64];
    public void Poly(double[] p, int n, int c, double a)
    {
        if (a <= 0.004 || n < 3) return;
        if (eTop.Length < n) { eTop = new double[n]; eBot = new double[n]; eX = new double[n]; eK = new double[n]; act = new int[n]; }
        if (cover.Length < PW + 1) cover = new float[PW + 1];
        double lox = 1e9, hix = -1e9, loy = 1e9, hiy = -1e9;
        int m = 0;
        for (int i = 0, j = n - 1; i < n; j = i++)
        {
            double x0 = p[j * 2] * K, y0 = p[j * 2 + 1] * K, x1 = p[i * 2] * K, y1 = p[i * 2 + 1] * K;
            if (x1 < lox) lox = x1; if (x1 > hix) hix = x1; if (y1 < loy) loy = y1; if (y1 > hiy) hiy = y1;
            if (y0 == y1) continue;
            if (y0 > y1) { double t = x0; x0 = x1; x1 = t; t = y0; y0 = y1; y1 = t; }
            int at = m++;                                   // üst uca göre sıralı
            while (at > 0 && eTop[at - 1] > y0) { eTop[at] = eTop[at - 1]; eBot[at] = eBot[at - 1]; eX[at] = eX[at - 1]; eK[at] = eK[at - 1]; at--; }
            eTop[at] = y0; eBot[at] = y1; eX[at] = x0; eK[at] = (x1 - x0) / (y1 - y0);
        }
        int bx0 = Math.Max(0, (int)Math.Floor(lox)), bx1 = Math.Min(PW - 1, (int)Math.Floor(hix)), by0 = Math.Max(0, (int)Math.Floor(loy)), by1 = Math.Min(PH - 1, (int)Math.Floor(hiy));
        if (bx1 < bx0) return;
        int next = 0, na = 0;
        for (int py = by0; py <= by1; py++)
        {
            int kept = 0;
            for (int i = 0; i < na; i++) if (eBot[act[i]] > py) act[kept++] = act[i];
            na = kept;
            while (next < m && eTop[next] < py + 1) { if (eBot[next] > py) act[na++] = next; next++; }
            if (na == 0) continue;
            int cx0 = bx1 + 1, cx1 = bx0 - 1;               // satırda boyanan aralık
            for (int sub = 0; sub < 4; sub++)
            {
                double sy = py + (sub + 0.5) / 4;
                int nc = 0;
                for (int i = 0; i < na; i++)
                {
                    int e = act[i];
                    if (eTop[e] > sy || eBot[e] <= sy || nc >= crossX.Length) continue;
                    double x = eX[e] + (sy - eTop[e]) * eK[e];
                    int at = nc++;
                    while (at > 0 && crossX[at - 1] > x) { crossX[at] = crossX[at - 1]; at--; }
                    crossX[at] = x;
                }
                for (int i = 0; i + 1 < nc; i += 2)
                {
                    double l = Math.Max(bx0, crossX[i]), h = Math.Min(bx1 + 1, crossX[i + 1]);
                    if (h <= l) continue;
                    if ((int)l < cx0) cx0 = (int)l;
                    int px = (int)l;
                    for (; px < h; px++) cover[px] += (float)((Math.Min(h, px + 1) - Math.Max(l, px)) * 0.25);
                    if (px - 1 > cx1) cx1 = px - 1;
                }
            }
            for (int px = cx0; px <= cx1; px++)
            {
                float cv = cover[px];
                cover[px] = 0;
                if (cv > 0.004f) BlendI(px, py, c, (int)(Math.Min(1f, cv) * a * 255 + 0.5));
            }
        }
    }

    // Zeminin (görev çubuğunun üst kenarı) altına taşan çizimi siler
    public void ClipFloor()
    {
        int y = Math.Max(0, Math.Min(PH, (int)((Floor + 1) * K)));
        Array.Clear(Buf, y * PW, (PH - y) * PW);
    }

    // Taç yaprağı / yaprak çizicileri için: tek piksel, kapsama 0..1 ve alfa
    public void Plot(int px, int py, int c, double a, bool shadow) { int a255 = (int)(a * 255 + 0.5); BlendS(px, py, c, a255, shadow && a255 < 250); }
}

// Düşük çözünürlüklü (K = 1) tuvali ekrana "s" kat, çift doğrusal (bilinear) yumuşaklıkla büyütür (kuzey ışıkları: pürüzsüz, blok görünmez)
sealed class AuraUpscaler
{
    int lastW, lastH, lastS;
    int[] x0, x1, wx, y0, y1, wy;
    uint[] rowAg, rowRb;

    void Prep(int w, int h, int s)
    {
        if (w == lastW && h == lastH && s == lastS) return;
        lastW = w; lastH = h; lastS = s;
        int bw = w * s, bh = h * s;
        rowAg = new uint[w]; rowRb = new uint[w];
        x0 = new int[bw]; x1 = new int[bw]; wx = new int[bw];
        y0 = new int[bh]; y1 = new int[bh]; wy = new int[bh];
        for (int dx = 0; dx < bw; dx++)
        {
            double fx = (dx + 0.5) / s - 0.5;
            if (fx < 0) fx = 0; else if (fx > w - 1) fx = w - 1;
            int i = (int)fx;
            x0[dx] = i; x1[dx] = i + 1 < w ? i + 1 : i;
            wx[dx] = (int)((fx - i) * 256 + 0.5);
        }
        for (int dy = 0; dy < bh; dy++)
        {
            double fy = (dy + 0.5) / s - 0.5;
            if (fy < 0) fy = 0; else if (fy > h - 1) fy = h - 1;
            int i = (int)fy;
            y0[dy] = i * w; y1[dy] = (i + 1 < h ? i + 1 : i) * w;
            wy[dy] = (int)((fy - i) * 256 + 0.5);
        }
    }

    // dst: (PW*s) x (PH*s) piksel
    public void Run(AuraCanvas q, int s, int[] dst)
    {
        int w = q.PW, h = q.PH, bw = w * s, bh = h * s;
        int[] src = q.Buf;
        if (s <= 1) { Array.Copy(src, dst, Math.Min(src.Length, dst.Length)); return; }
        Prep(w, h, s);
        // Önce iki kaynak satırı dikeyde karıştırılır, sonra o satır yatayda açılır: piksel başına dört yerine iki çarpım
        for (int dy = 0; dy < bh; dy++)
        {
            int r0 = y0[dy], r1 = y1[dy], dstRow = dy * bw;
            uint fy = (uint)wy[dy], ify = 256 - fy, any = 0;
            for (int x = 0; x < w; x++)
            {
                uint a = (uint)src[r0 + x], b = (uint)src[r1 + x];
                any |= a | b;
                rowAg[x] = ((((a >> 8) & 0x00FF00FFu) * ify + ((b >> 8) & 0x00FF00FFu) * fy + 0x00800080u) >> 8) & 0x00FF00FFu;
                rowRb[x] = (((a & 0x00FF00FFu) * ify + (b & 0x00FF00FFu) * fy + 0x00800080u) >> 8) & 0x00FF00FFu;
            }
            if (any == 0) { Array.Clear(dst, dstRow, bw); continue; }
            for (int dx = 0; dx < bw; dx++)
            {
                int c0 = x0[dx], c1 = x1[dx];
                uint fx = (uint)wx[dx], ifx = 256 - fx;
                uint ag = (rowAg[c0] * ifx + rowAg[c1] * fx + 0x00800080u) & 0xFF00FF00u;
                uint rb = ((rowRb[c0] * ifx + rowRb[c1] * fx + 0x00800080u) >> 8) & 0x00FF00FFu;
                dst[dstRow + dx] = (int)(ag | rb);
            }
        }
    }
}

abstract class AuraEffect
{
    // Hafif, orta, yoğun: parçacık sayısının pixelfx'in özgün sahnesine oranı (özgün sayı "orta ile yoğun" arasındadır)
    public static readonly double[] Levels = { 0.14, 0.42, 0.9 };
    protected virtual double[] Table { get { return Levels; } }
    public static readonly string[] Ids = { "snow", "rain", "leaves", "blossom", "aurora", "fireflies", "dandelion", "meteors", "birds", "butterflies", "bubbles", "jellyfish", "raindrops", "balloons" };

    // Bu karede duyulması gereken patlamalar (sabun köpüğü) ve yeri (-1 sol .. 1 sağ); çizen okuyup sıfırlar
    public int Pops; public double PopPan;
    // Bu kare öncekinin aynısı ve tuvale çizilmedi: pencere ekrana yeniden göndermez
    public bool Same;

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
            case "birds": return new BirdsFx();
            case "butterflies": return new ButterfliesFx();
            case "bubbles": return new BubblesFx();
            case "jellyfish": return new JellyfishFx();
            case "raindrops": return new RaindropsFx();
            case "balloons": return new BalloonsFx();
        }
        return null;
    }

    // t: saniye (sınırsız büyüyebilir; çizimler kendi döngüsüne göre mod alır), level 1..3, frame: kare sayacı
    public abstract void Draw(AuraCanvas q, double t, int level, int frame);
    public virtual bool Outlined { get { return false; } }
    public virtual bool Hi { get { return true; } }       // true: tampon ekran çözünürlüğünde, parçacıklar yumuşak kenarla çizilir; false: düşük çözünürlük, ekrana büyütülür (kuzey ışıkları)
    public virtual bool UsesMouse { get { return false; } }    // true: imlecin konumu tuvale aktarılır (karda yalnız birikme açıkken)
    public virtual bool UsesLedges { get { return false; } }   // true: açık pencerelerin üst kenarları tuvale aktarılır (kar birikmesi)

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
        if (q.CatMoving && (double.IsNaN(q.CatY) || Math.Abs(y - q.CatY) <= 14) && Math.Abs(x - q.CatX) < q.CatR && !kicked.ContainsKey(key)) kicked[key] = now;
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
    // (ax,ay)-(bx,by) parçasının (x,y)'ye en yakın noktası
    protected static void Nearest(double ax, double ay, double bx, double by, double x, double y, out double px, out double py)
    {
        double vx = bx - ax, vy = by - ay, len = vx * vx + vy * vy;
        double s = len < 1e-9 ? 0 : AuraMath.Clamp(((x - ax) * vx + (y - ay) * vy) / len);
        px = ax + vx * s; py = ay + vy * s;
    }
    // İp düğümlerinden (o'dan başlayan n nokta) geçen, ucuna doğru incelen yumuşak şerit; frill > 0 ise kenarı dalgalı. Tek çokgen: saydamken eklem yerleri koyulaşmaz
    double[] rib = new double[0];
    protected void Ribbon(AuraCanvas q, double[] xs, double[] ys, int o, int n, double w0, double w1, int c, double a, double frill, double phase)
    {
        const int Sub = 3;
        int m = (n - 1) * Sub + 1;
        if (rib.Length < m * 4) rib = new double[m * 4];
        for (int i = 0; i < m; i++)
        {
            int s = Math.Min(n - 2, i / Sub), p0 = o + Math.Max(0, s - 1), p1 = o + s, p2 = o + s + 1, p3 = o + Math.Min(n - 1, s + 2);
            double t = (i - s * Sub) / (double)Sub, t2 = t * t, t3 = t2 * t;                 // Catmull-Rom ve türevi
            double c0 = -t3 + 2 * t2 - t, c1 = 3 * t3 - 5 * t2 + 2, c2 = -3 * t3 + 4 * t2 + t, c3 = t3 - t2, d0 = -3 * t2 + 4 * t - 1, d1 = 9 * t2 - 10 * t, d2 = -9 * t2 + 8 * t + 1, d3 = 3 * t2 - 2 * t;
            double x = 0.5 * (c0 * xs[p0] + c1 * xs[p1] + c2 * xs[p2] + c3 * xs[p3]), y = 0.5 * (c0 * ys[p0] + c1 * ys[p1] + c2 * ys[p2] + c3 * ys[p3]);
            double dx = d0 * xs[p0] + d1 * xs[p1] + d2 * xs[p2] + d3 * xs[p3], dy = d0 * ys[p0] + d1 * ys[p1] + d2 * ys[p2] + d3 * ys[p3], l = Math.Sqrt(dx * dx + dy * dy);
            if (l < 1e-9) { dx = 0; dy = 1; l = 1; }
            double w = (w0 + (w1 - w0) * i / (m - 1)) * 0.5, wl = w, wr = w;
            if (frill > 0) { wl *= 1 + frill * Math.Sin(i * 1.15 - phase); wr *= 1 + frill * Math.Sin(i * 1.4 - phase * 1.2 + 2); }
            rib[i * 2] = x - dy / l * wl; rib[i * 2 + 1] = y + dx / l * wl;
            int j = 2 * m - 1 - i;
            rib[j * 2] = x + dy / l * wr; rib[j * 2 + 1] = y - dx / l * wr;
        }
        q.Poly(rib, 2 * m, c, a);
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
    public override bool UsesMouse { get { return true; } }
    public override bool UsesLedges { get { return true; } }
    const double D = 18;
    const int ColStep = 2, MaxPuffs = 480, MaxPrints = 36;
    static readonly int[] C = AuraMath.Pal("#0c1020", "#161d36", "#24304f", "#3a4a72", "#7c94bd", "#aec4e6", "#dce9fc", "#f6faff");
    const int White = 0xffffff;
    // uzaktan yakına: sayı, düşüş/döngü (en az, en çok), salınım (en az, en çok), rüzgâr, esinti
    static readonly double[][] Ly = {
        new double[] { 230, 1, 2, 1.5, 4, 3, 0.45 },
        new double[] { 145, 2, 3, 3.5, 8, 6, 0.75 },
        new double[] { 30, 2, 3, 8, 16, 9, 1.05 } };
    static readonly double[] WinMax = { 1.05, 4.5, 6.4 };      // pencere üstü kar yastığı (Az / Orta / Bol)
    static readonly double[] FloorMax = { 1.5, 6.4, 9.0 };     // görev çubuğu kar yığını (Az / Orta / Bol, iki katmanlı)
    static readonly double[] LevelScale = { 0.85, 1.0, 1.15 }; // yağış şiddeti birikime hafifçe yansır
    static readonly double[] BankRate = { 0.045, 0.23, 0.33 }; // saniyede birikme hızı (~25 sn'de dolgunlaşır)

    sealed class LedgeState
    {
        public float[] Cols = new float[0];
        public int[] Stamp = new int[0];
        public double Seen, PrevAnchor, PrevY, OldAnchor, OldY, Shed, Mvx, Mvy, MoveHold;
        public bool Init;
        public void Ensure(int n)
        {
            if (Cols.Length < n) { Array.Resize(ref Cols, n); Array.Resize(ref Stamp, n); }
        }
    }
    struct Puff { public double X, Y, VX, VY, R, Age, Life, Phase; public bool Dust; }
    struct Footprint { public long Surf; public double LocalX, Age; }

    static readonly double[] HexC = { 1.0, 0.5, -0.5, -1.0, -0.5, 0.5 };
    static readonly double[] HexS = { 0.0, 0.86602540378, 0.86602540378, 0.0, -0.86602540378, -0.86602540378 };

    readonly Dictionary<long, LedgeState> ledges = new Dictionary<long, LedgeState>();
    readonly Puff[] puffs = new Puff[MaxPuffs];
    readonly Footprint[] prints = new Footprint[MaxPrints];
    int puffNext, printNext;
    float[] floorH;
    double prevReal = double.NaN, lastStepX = double.NaN, lastPrintT;
    long lastStepSurf;

    static double Gust(double t) { return 10 * Math.Sin(AuraMath.Tau * t / D + 0.6) + 4 * Math.Sin(AuraMath.Tau * 2 * t / D + 2.1); }
    static double Profile(long id, double x)
    {
        double ph = ((id * 2654435761L) & 1023) / 1023.0 * AuraMath.Tau;
        double w = 0.72 + 0.17 * Math.Sin(x * 0.043 + ph) + 0.09 * Math.Sin(x * 0.112 + ph * 2.1) + 0.05 * Math.Sin(x * 0.23 - ph * 1.4);
        return Math.Max(0.32, Math.Min(1.05, w));
    }

    public override void Draw(AuraCanvas q, double t, int level, int frame)
    {
        double tReal = t;
        t = Begin(t) % D;
        UpdateDrifts(q, tReal, t, level, frame);
        if (q.SnowDrift) DrawDrifts(q, tReal);
        for (int L = 0; L < 3; L++) Layer(q, t, L, level);
        if (q.SnowDrift) DrawPuffs(q);
    }

    void ClearDrifts()
    {
        if (floorH != null) Array.Clear(floorH, 0, floorH.Length);
        if (ledges.Count > 0) ledges.Clear();
        Array.Clear(puffs, 0, puffs.Length);
        Array.Clear(prints, 0, prints.Length);
        lastStepX = double.NaN;
    }

    void SpawnPuff(double x, double y, double vx, double vy, double r, double life, bool dust)
    {
        double phase = ((puffNext * 2654435761L) & 1023) / 1023.0 * AuraMath.Tau;
        puffs[puffNext] = new Puff { X = x, Y = y, VX = vx, VY = vy, R = r, Age = 0.0001, Life = life, Phase = phase, Dust = dust };
        if (++puffNext >= MaxPuffs) puffNext = 0;
    }

    void AddPrint(long surf, double localX)
    {
        prints[printNext] = new Footprint { Surf = surf, LocalX = localX, Age = 0.0001 };
        if (++printNext >= MaxPrints) printNext = 0;
    }

    // Görev çubuğunun pencerelerle örtülmeyen görünen yatay parçaları
    static List<double[]> VisibleFloorSpans(AuraCanvas q)
    {
        var parts = new List<double[]> { new[] { 0.0, (double)q.W } };
        for (int i = 0; i + 1 < q.FloorBlocks.Count; i += 2)
        {
            double bx1 = q.FloorBlocks[i], bx2 = q.FloorBlocks[i + 1];
            var next = new List<double[]>();
            for (int j = 0; j < parts.Count; j++)
            {
                double[] p = parts[j];
                if (bx2 <= p[0] || bx1 >= p[1]) { next.Add(p); continue; }
                if (bx1 > p[0] + 1) next.Add(new[] { p[0], bx1 });
                if (bx2 < p[1] - 1) next.Add(new[] { bx2, p[1] });
            }
            parts = next;
        }
        return parts;
    }

    static double SampleCols(float[] cols, int step, double localX)
    {
        if (cols == null || cols.Length < 2) return 0;
        double f = Math.Max(0, Math.Min(cols.Length - 1.001, localX / step));
        int ix = (int)f;
        return cols[ix] + (cols[ix + 1] - cols[ix]) * (f - ix);
    }

    // Lokal bir oyuk açar ve iki yanına itilen karı hafifçe kabartır (ayak izi veya imleç geçişi)
    static void CarveDip(float[] cols, int step, double localX, double rad, double depthFrac, double rimBoost, double maxCap)
    {
        if (cols == null || cols.Length == 0) return;
        int i0 = Math.Max(0, (int)Math.Floor((localX - rad * 1.7) / step));
        int i1 = Math.Min(cols.Length - 1, (int)Math.Ceiling((localX + rad * 1.7) / step));
        for (int i = i0; i <= i1; i++)
        {
            double dist = Math.Abs(i * step - localX);
            if (dist < rad)
            {
                double k = Math.Cos(dist / rad * (Math.PI * 0.5));
                cols[i] = (float)Math.Max(0, cols[i] * (1 - depthFrac * k * k));
            }
            else if (rimBoost > 0 && dist < rad * 1.65)
            {
                double u = (dist - rad) / (rad * 0.65);
                double k = Math.Sin(u * Math.PI);
                cols[i] = (float)Math.Min(maxCap * 1.12, cols[i] + cols[i] * rimBoost * k);
            }
        }
    }

    // Görev çubuğu ve açık pencerelerin üst kenarlarında zamanla biriken kar yığını + etkileşimler
    void UpdateDrifts(AuraCanvas q, double tReal, double tMod, int level, int frame)
    {
        double dt = double.IsNaN(prevReal) ? 0 : Math.Max(0, Math.Min(0.15, tReal - prevReal));
        prevReal = tReal;
        if (!q.SnowDrift) { ClearDrifts(); return; }
        if (floorH == null || floorH.Length != q.W) floorH = new float[q.W];
        if (dt <= 0) return;
        int li = Math.Max(0, Math.Min(2, level - 1));
        int di = Math.Max(0, Math.Min(2, q.SnowDepth - 1));
        double ls = LevelScale[li];
        double fCap = FloorMax[di] * ls, wCap = WinMax[di] * ls, rate = BankRate[di] * (0.75 + 0.25 * (li + 1) * 0.5);
        int mark = frame + 1;

        // 1) Görev çubuğu yığını (bir pencere görev çubuğunun üstünü örtüyorsa o aralık temizlenir)
        for (int x = 0; x < q.W; x++)
        {
            if (q.FloorBlocked(x + 0.5)) { floorH[x] = 0; continue; }
            double target = fCap * Profile(17, x), cur = floorH[x];
            if (cur < target) cur = Math.Min(target, cur + rate * 1.25 * dt * (0.65 + 0.65 * Profile(31, x)));
            else cur = Math.Max(target, cur - 0.35 * dt);
            floorH[x] = (float)cur;
        }

        // 2) Açık pencerelerin kar yığınları + hareket anında yer çekimiyle eski konumdan toz toz dökülme
        for (int i = 0; i < q.Ledges.Count; i++)
        {
            AuraLedge l = q.Ledges[i];
            LedgeState st;
            if (!ledges.TryGetValue(l.Id, out st)) { st = new LedgeState(); ledges[l.Id] = st; }
            int need = Math.Max(8, (int)Math.Ceiling(Math.Max(0, l.X2 - l.Anchor) / ColStep) + 4);
            st.Ensure(need);
            if (st.Seen != tReal)                               // hareket pencere başına bir kez ölçülür
            {
                st.Seen = tReal;
                st.Shed = 0; st.Mvx = 0; st.Mvy = 0;
                st.OldAnchor = st.Init ? st.PrevAnchor : l.Anchor;
                st.OldY = st.Init ? st.PrevY : l.Y;
                if (st.Init)
                {
                    double dx = l.Anchor - st.PrevAnchor, dy = l.Y - st.PrevY;
                    double dist = Math.Sqrt(dx * dx + dy * dy), spd = dist / dt;
                    if (dist > 0.35 && spd > 6.0)
                    {
                        double moveShed = Math.Min(1.0, (spd - 4.0) / 85.0);
                        double dropShed = dy > 0.25 ? Math.Min(1.0, (dy / dt) / 65.0) * 1.2 : 0;
                        st.Shed = Math.Min(1.0, Math.Max(moveShed, dropShed));
                        st.Mvx = Math.Max(-220, Math.Min(220, dx / dt));
                        st.Mvy = Math.Max(-220, Math.Min(220, dy / dt));
                        st.MoveHold = 0.14;
                    }
                    else if (st.MoveHold > 0)
                    {
                        st.MoveHold = Math.Max(0, st.MoveHold - dt);
                        st.Shed = st.MoveHold * 1.4;            // durduktan hemen sonra son ince tozlar da süzülüp dökülür
                    }
                }
                st.PrevAnchor = l.Anchor; st.PrevY = l.Y; st.Init = true;
            }
            double shed = st.Shed, mvx = st.Mvx, mvy = st.Mvy;
            if (shed > 0.25)
                for (int pi = 0; pi < MaxPrints; pi++)
                    if (prints[pi].Age > 0 && prints[pi].Surf == l.Id) prints[pi].Age += dt * 14;

            int c0 = Math.Max(0, (int)Math.Floor((l.X1 - l.Anchor) / ColStep));
            int c1 = Math.Min(st.Cols.Length - 1, (int)Math.Ceiling((l.X2 - l.Anchor) / ColStep));
            int spanCols = Math.Max(1, c1 - c0 + 1), spawned = 0;
            // Tüm pencere genişliğine dengeli dağılan dökülme olasılığı (sola yığılmaz)
            double spawnChance = Math.Min(0.75, (10.0 + 30.0 * shed) / spanCols);
            for (int c = c0; c <= c1; c++)
            {
                st.Stamp[c] = mark;
                double target = wCap * Profile(l.Id, c * ColStep), cur = st.Cols[c];
                if (shed > 0 && cur > 0.15)
                {
                    double hRand = AuraMath.Rand((int)(l.Id & 1023), c, frame & 63);
                    double drop = cur * Math.Min(0.78, (0.35 + shed * 1.05) * dt * (3.0 + 3.2 * hRand));
                    cur = Math.Max(0, cur - drop);
                    if (spawned < 36 && drop > 0.02 && hRand < spawnChance)
                    {
                        double r2 = AuraMath.Rand((int)(l.Id & 1023), c + 19, frame & 63);
                        double r3 = AuraMath.Rand((int)(l.Id & 1023), c + 41, frame & 63);
                        // Pencerenin önceki konumundan doğar (atalet): yer çekimiyle toz toz ve kademeli aşağı dökülür
                        double wx = st.OldAnchor + c * ColStep + (r2 - 0.5) * 3.5;
                        if (wx >= -5 && wx <= q.W + 5)
                        {
                            double wy = st.OldY - cur * (0.1 + 0.75 * r3) + r2 * 3.5;
                            bool isDust = r3 < 0.68;
                            double pvx = mvx * (isDust ? 0.05 : 0.1) + (r2 - 0.5) * (isDust ? 28 : 20);
                            double pvy = mvy < -15
                                ? Math.Max(-24, mvy * 0.16) - r3 * 6    // pencere yukarı itilince kar önce hafifçe sıçrayıp sonra düşer
                                : (mvy > 0 ? Math.Min(26, mvy * 0.14) : 0) + (isDust ? 10 + r3 * 28 : 24 + r2 * 40);
                            double pr = isDust ? 0.55 + hRand * 0.55 : 0.88 + r2 * 0.58;
                            double life = isDust ? 1.05 + r2 * 0.95 : 0.85 + r2 * 0.65;
                            SpawnPuff(wx, wy, pvx, pvy, pr, life, isDust);
                            spawned++;
                        }
                    }
                }
                else if (cur < target) cur = Math.Min(target, cur + rate * dt * (0.7 + 0.55 * Profile(l.Id + 7, c * ColStep)));
                else cur = Math.Max(target, cur - 0.35 * dt);
                st.Cols[c] = (float)cur;
            }
        }
        // Daraltılan / örtülen sütunlar yavaşça erir (tekrar genişletilince eski kar ışınlanmaz); kapanan / küçültülen pencerenin karı toz olup dökülür
        if (ledges.Count > 0)
        {
            List<long> dead = null;
            foreach (KeyValuePair<long, LedgeState> kv in ledges)
            {
                LedgeState st = kv.Value;
                if (st.Seen == tReal)
                {
                    for (int c = 0; c < st.Cols.Length; c++)
                        if (st.Stamp[c] != mark && st.Cols[c] > 0) st.Cols[c] = (float)Math.Max(0, st.Cols[c] - 1.6 * dt);
                    continue;
                }
                // Pencere az önce kapandı, küçültüldü ya da ekranı kapladı: üstündeki kar aniden yok olmak yerine aşağı toz toz dökülür
                if (st.Init && tReal - st.Seen <= 0.16)
                {
                    int active = 0;
                    for (int c = 0; c < st.Cols.Length; c++) if (st.Cols[c] > 0.35) active++;
                    if (active > 0)
                    {
                        double prob = Math.Min(0.7, 28.0 / active);
                        int sp = 0;
                        for (int c = 0; c < st.Cols.Length; c++)
                        {
                            double h = st.Cols[c];
                            if (h <= 0.35) continue;
                            double r1 = AuraMath.Rand((int)(kv.Key & 1023), c, frame & 63);
                            if (sp < 32 && r1 < prob)
                            {
                                double r2 = AuraMath.Rand((int)(kv.Key & 1023), c + 23, frame & 63);
                                double wx = st.PrevAnchor + c * ColStep;
                                if (wx >= 0 && wx < q.W)
                                {
                                    bool isDust = r2 < 0.72;
                                    SpawnPuff(wx, st.PrevY + 1.5 + r2 * 3, (r1 - 0.5) * 24, 18 + r2 * 36, isDust ? 0.55 + r1 * 0.55 : 0.86 + r1 * 0.52, 0.95 + r2 * 0.85, isDust);
                                    sp++;
                                }
                            }
                        }
                    }
                    Array.Clear(st.Cols, 0, st.Cols.Length);
                    st.Init = false;
                }
                if (tReal - st.Seen > 5 || st.Seen > tReal)
                {
                    if (dead == null) dead = new List<long>();
                    dead.Add(kv.Key);
                }
            }
            if (dead != null) foreach (long id in dead) ledges.Remove(id);
        }

        // 3) Alive canlısı: hem görev çubuğunda hem açık pencere üstünde yumuşak adım ayak izleri + kar tozu
        if (q.CatMoving)
        {
            long surfId = 0; double localX = 0, baseY = q.Floor, maxCap = fCap;
            float[] cols = null; int step = 1;
            if ((double.IsNaN(q.CatY) || Math.Abs(q.CatY - q.Floor) <= 10) && !q.FloorBlocked(q.CatX))
            { surfId = 17; localX = q.CatX; baseY = q.Floor; cols = floorH; step = 1; maxCap = fCap; }
            else
            {
                for (int i = 0; i < q.Ledges.Count; i++)
                {
                    AuraLedge l = q.Ledges[i];
                    if (Math.Abs(q.CatY - l.Y) <= 10 && q.CatX >= l.X1 && q.CatX <= l.X2)
                    {
                        LedgeState st;
                        if (ledges.TryGetValue(l.Id, out st))
                        { surfId = l.Id; localX = q.CatX - l.Anchor; baseY = l.Y; cols = st.Cols; step = ColStep; maxCap = wCap; break; }
                    }
                }
            }
            if (cols != null)
            {
                if (q.CatR > 80)                                // geniş test süpürmesi (AuraTest uyumu; yüksek DPI ekranla çakışmaz)
                {
                    for (int i = 0; i < cols.Length; i++)
                    {
                        double d = Math.Abs(i * step - localX);
                        if (d < q.CatR) cols[i] = (float)Math.Max(0, cols[i] - dt * 18 * (1 - d / q.CatR));
                    }
                }
                else
                {
                    double moved = surfId != lastStepSurf || double.IsNaN(lastStepX) ? 99 : Math.Abs(localX - lastStepX);
                    if (moved >= 12.5 || tReal - lastPrintT > 0.75)
                    {
                        double dir = double.IsNaN(lastStepX) || surfId != lastStepSurf ? 1 : Math.Sign(localX - lastStepX);
                        if (dir == 0) dir = 1;
                        double curH = SampleCols(cols, step, localX);
                        if (curH > 0.7)
                        {
                            CarveDip(cols, step, localX, 4.2, 0.24, 0.04, maxCap);
                            AddPrint(surfId, localX);
                            for (int p = 0; p < 3; p++)
                            {
                                double r1 = AuraMath.Rand(frame, p, 11), r2 = AuraMath.Rand(frame, p, 17);
                                SpawnPuff(q.CatX - dir * (1 + r1 * 3), baseY - curH * 0.7, -dir * (10 + r1 * 18) + (r2 - 0.5) * 10, -(12 + r2 * 18), 0.55 + r1 * 0.5, 0.45 + r2 * 0.35, true);
                            }
                        }
                        lastStepSurf = surfId; lastStepX = localX; lastPrintT = tReal;
                    }
                }
            }
        }
        else lastStepX = double.NaN;

        // 4) İmleç dokunuşu: fare hızla kar yığınının içinden geçerse yumuşak oyuk açıp kar tozu savurur (tıklamayı hiç engellemez)
        if (!double.IsNaN(q.MouseX) && !double.IsNaN(q.MouseY))
        {
            double mspd = Math.Sqrt(q.MouseVX * q.MouseVX + q.MouseVY * q.MouseVY);
            if (mspd > 45)
            {
                double fh = q.FloorBlocked(q.MouseX) ? 0 : SampleCols(floorH, 1, q.MouseX);
                if (fh > 0.5 && q.MouseY >= q.Floor - fh - 2.5 && q.MouseY <= q.Floor + 2)
                {
                    CarveDip(floorH, 1, q.MouseX, 5.2, Math.Min(0.32, dt * 4.5), 0.04, fCap);
                    for (int p = 0; p < 2; p++)
                    {
                        double r1 = AuraMath.Rand(frame, p, 23);
                        SpawnPuff(q.MouseX + (r1 - 0.5) * 4, q.Floor - fh * 0.7, q.MouseVX * 0.2 + (r1 - 0.5) * 16, -10 - r1 * 16, 0.5 + r1 * 0.5, 0.4 + r1 * 0.35, true);
                    }
                }
                for (int i = 0; i < q.Ledges.Count; i++)
                {
                    AuraLedge l = q.Ledges[i];
                    if (q.MouseX < l.X1 || q.MouseX > l.X2) continue;
                    LedgeState st;
                    if (!ledges.TryGetValue(l.Id, out st)) continue;
                    double lx = q.MouseX - l.Anchor, lh = SampleCols(st.Cols, ColStep, lx);
                    if (lh > 0.5 && q.MouseY >= l.Y - lh - 2.5 && q.MouseY <= l.Y + 2)
                    {
                        CarveDip(st.Cols, ColStep, lx, 4.8, Math.Min(0.32, dt * 4.5), 0.04, wCap);
                        for (int p = 0; p < 2; p++)
                        {
                            double r1 = AuraMath.Rand(frame + i, p, 29);
                            SpawnPuff(q.MouseX + (r1 - 0.5) * 4, l.Y - lh * 0.7, q.MouseVX * 0.2 + (r1 - 0.5) * 16, -10 - r1 * 16, 0.5 + r1 * 0.5, 0.4 + r1 * 0.35, true);
                        }
                    }
                }
            }
        }

        // 5) Rüzgâr esince kar yığınlarının sırtından ince kar tozu savrulur
        double gustV = (Gust((tMod + 0.15) % D) - Gust(tMod)) / 0.15;
        if (Math.Abs(gustV) > 4.0 && (frame & 3) == 0)
        {
            double rx = AuraMath.Rand(frame, 7, 3) * q.W, fh = q.FloorBlocked(rx) ? 0 : SampleCols(floorH, 1, rx);
            if (fh > 1.8) SpawnPuff(rx, q.Floor - fh + 0.3, gustV * 3.2 + 8, -5 - AuraMath.Rand(frame, 8, 3) * 8, 0.55, 0.65, true);
            if (q.Ledges.Count > 0)
            {
                AuraLedge l = q.Ledges[(frame >> 2) % q.Ledges.Count];
                LedgeState st;
                if (ledges.TryGetValue(l.Id, out st))
                {
                    double wx = l.X1 + 4 + AuraMath.Rand(frame, 9, 5) * Math.Max(1, l.X2 - l.X1 - 8);
                    double lh = SampleCols(st.Cols, ColStep, wx - l.Anchor);
                    if (lh > 1.5) SpawnPuff(wx, l.Y - lh + 0.3, gustV * 3.2 + 8, -5 - AuraMath.Rand(frame, 10, 5) * 7, 0.5, 0.6, true);
                }
            }
        }

        // 6) Savrulan / dökülen kar parçacıkları (ince toz havada süzülerek, topak daha hızlı yer çekimiyle iner) ve ayak izi ömrü
        for (int i = 0; i < MaxPuffs; i++)
        {
            if (puffs[i].Age <= 0) continue;
            puffs[i].Age += dt;
            if (puffs[i].Age >= puffs[i].Life) { puffs[i].Age = 0; continue; }
            double sway = puffs[i].Dust ? Math.Sin(puffs[i].Age * 4.8 + puffs[i].Phase) * 16.0 : 0;
            puffs[i].X += (puffs[i].VX + sway) * dt;
            puffs[i].Y += puffs[i].VY * dt;
            puffs[i].VX *= 1 - Math.Min(0.5, dt * (puffs[i].Dust ? 2.2 : 0.9));
            puffs[i].VY = Math.Min(puffs[i].Dust ? 90 : 165, puffs[i].VY + (puffs[i].Dust ? 78 : 155) * dt);
            double bottomLim = q.FloorBlocked(puffs[i].X) ? q.H - 1 : q.Floor - 0.5;
            if (puffs[i].Y > bottomLim) puffs[i].Age = 0;
        }
        for (int i = 0; i < MaxPrints; i++)
        {
            if (prints[i].Age <= 0) continue;
            prints[i].Age += dt;
            if (prints[i].Age >= 28) prints[i].Age = 0;
        }
    }

    void DrawDrifts(AuraCanvas q, double tReal)
    {
        if (floorH != null && floorH.Length == q.W)
        {
            var spans = VisibleFloorSpans(q);
            for (int s = 0; s < spans.Count; s++)
            {
                double s1 = spans[s][0], s2 = spans[s][1];
                if (s2 - s1 < 3) continue;
                // Görev çubuğunda arka katman + ön parlak kar yastığı (yalnız açıkta kalan kısımlarda)
                DrawFloorBackRidge(q, floorH, s1, s2);
                DrawBank(q, 17, s1, s2, q.Floor + 0.45, 0, floorH, 1, true, tReal, 1.0);
                DrawFootprints(q, 17, s1, s2, q.Floor + 0.45, 0, floorH, 1);
            }
        }
        for (int i = 0; i < q.Ledges.Count; i++)
        {
            AuraLedge l = q.Ledges[i];
            LedgeState st;
            if (!ledges.TryGetValue(l.Id, out st) || st.Cols.Length < 2) continue;
            double x1 = l.X1 + 1.4, x2 = l.X2 - 1.4;           // Windows 11 yuvarlatılmış pencere köşelerinin içinde kalır
            if (x2 - x1 < 6) continue;
            double alphaMul = 1.0 - Math.Min(0.45, st.Shed * 0.45);
            DrawBank(q, l.Id, x1, x2, l.Y, l.Anchor, st.Cols, ColStep, false, tReal, alphaMul);
            DrawFootprints(q, l.Id, x1, x2, l.Y, l.Anchor, st.Cols, ColStep);
        }
    }

    // Görev çubuğundaki ikinci arka kar sırtı (geniş yumuşak ortalama: öndeki ayak izlerini taklit etmez, pencere sınırında yumuşak incelir)
    static void DrawFloorBackRidge(AuraCanvas q, float[] cols, double s1, double s2)
    {
        int K = q.K, maxPy = Math.Min(q.PH - 1, (int)Math.Floor((q.Floor + 1) * K) - 1);
        int px0 = Math.Max(0, (int)Math.Floor(s1 * K)), px1 = Math.Min(q.PW - 1, (int)Math.Ceiling(s2 * K) - 1);
        bool cutL = s1 > 0.5, cutR = s2 < q.W - 0.5;
        double botP = (q.Floor + 0.8) * K;
        for (int px = px0; px <= px1; px++)
        {
            double lx = (px + 0.5) / K;
            double local = SampleCols(cols, 1, lx);
            if (local < 0.25) continue;                         // henüz birikmemiş yeni açılan sütunlara taşmaz
            double taper = Math.Min(1.0, local / 0.9);
            if (cutL) taper = Math.Min(taper, Math.Max(0, (lx - s1) / 5.0));
            if (cutR) taper = Math.Min(taper, Math.Max(0, (s2 - lx) / 5.0));
            if (taper <= 0.02) continue;
            // geniş komşu ortalaması: öndeki lokal çukurları yumuşatır, komple silinen yerde (test) yine iner
            double avg = (SampleCols(cols, 1, lx - 14) + local + SampleCols(cols, 1, lx + 14)) / 3.0 * taper;
            if (avg < 0.8) continue;
            double bh = avg * (0.95 + 0.42 * Profile(29, lx + 47));
            double topP = (q.Floor + 0.45 - bh) * K, hp = Math.Max(1.0, botP - topP);
            int py0 = Math.Max(0, (int)Math.Floor(topP - 1.0));
            int py1 = Math.Min(maxPy, (int)Math.Ceiling((q.Floor + 0.45 - avg * 0.55) * K) + 2);
            for (int py = py0; py <= py1; py++)
            {
                double d = (py + 0.5) - topP;
                if (d < 0) continue;
                double cov = d < 1.3 ? d / 1.3 : 1.0;
                double u = Math.Min(1, d / hp);
                int col = AuraMath.Mix(0xd8e8fa, 0x8ea9cf, u);
                q.BlendI(px, py, col, (int)(cov * 168));
            }
        }
    }

    // Kabarık, üstte parlak beyaz, tabanda soğuk kış gölgeli kar yastığı + üst sırtta narin taze kar parıltısı
    static void DrawBank(AuraCanvas q, long id, double x1, double x2, double baseY, double anchor, float[] cols, int step, bool clipFloor, double tReal, double alphaMul)
    {
        int K = q.K, px0 = Math.Max(0, (int)Math.Floor(x1 * K)), px1 = Math.Min(q.PW - 1, (int)Math.Ceiling(x2 * K) - 1);
        int maxPy = Math.Min(q.PH - 1, clipFloor ? (int)Math.Floor((q.Floor + 1) * K) - 1 : q.PH - 1);
        bool cutL = clipFloor && x1 > 0.5, cutR = clipFloor && x2 < q.W - 0.5;
        double endW = Math.Min(11.0, (x2 - x1) * 0.26), botP = (baseY + (clipFloor ? 0.35 : 0.45)) * K;
        if (botP < 0) return;
        for (int px = px0; px <= px1; px++)
        {
            double lx = (px + 0.5) / K, h;
            if (clipFloor)
            {
                double taper = 1.0;
                if (cutL) taper = Math.Min(taper, Math.Max(0, (lx - x1) / 5.0));
                if (cutR) taper = Math.Min(taper, Math.Max(0, (x2 - lx) / 5.0));
                h = SampleCols(cols, step, lx) * taper;
            }
            else
            {
                double dEnd = Math.Min(lx - x1, x2 - lx);
                if (dEnd <= 0) continue;
                double taper = dEnd >= endW ? 1.0 : Math.Sin(dEnd / endW * (Math.PI * 0.5));
                h = SampleCols(cols, step, lx - anchor) * (0.18 + 0.82 * taper) * Math.Min(1, dEnd / 1.2);
            }
            if (h < 0.22) continue;
            double topP = (baseY - h) * K, hp = Math.Max(1.0, botP - topP);
            int py0 = Math.Max(0, (int)Math.Floor(topP - 1.5));
            int py1 = Math.Min(maxPy, (int)Math.Ceiling(botP + (clipFloor ? 0 : 1.4)));
            for (int py = py0; py <= py1; py++)
            {
                double d = (py + 0.5) - topP;
                if (d < 0)
                {
                    int sa = (int)((1 + d / 1.5) * 18 * alphaMul);        // açık pencerede/zeminde üst sınırı nazikçe ayırır
                    if (sa > 0) q.BlendI(px, py, 0x1a2e4d, sa);
                    continue;
                }
                if (d > hp)
                {
                    int sa = (int)((1 - (d - hp) / 1.4) * 50 * alphaMul); // pencere üst kenarına yaslanan ince temas gölgesi
                    if (sa > 0) q.BlendI(px, py, 0x162844, sa);
                    continue;
                }
                double cov = d < 1.1 ? d / 1.1 : 1.0;
                if (!clipFloor && hp - d < 1.1) cov *= Math.Max(0, (hp - d) / 1.1);
                double u = d / hp;
                int col = u < 0.32 ? AuraMath.Mix(White, 0xf2f7ff, u / 0.32)
                    : u < 0.76 ? AuraMath.Mix(0xf2f7ff, 0xcfe1f7, (u - 0.32) / 0.44)
                    : AuraMath.Mix(0xcfe1f7, 0x97b3d8, (u - 0.76) / 0.24);
                q.BlendI(px, py, col, (int)(cov * 242 * alphaMul));
            }
        }
        // Taze kar kristali parıltıları: seyrek ve ince ışıltılar (nokta dizisi gibi görünmez)
        int s0 = (int)Math.Floor((x1 - anchor) / 34.0), s1 = (int)Math.Ceiling((x2 - anchor) / 34.0);
        for (int si = s0; si <= s1; si++)
        {
            double sx = anchor + (si + AuraMath.Rand((int)(id & 1023), si, 41) * 0.8) * 34.0;
            if (sx < x1 + 6 || sx > x2 - 6) continue;
            double tw = Math.Sin(tReal * 2.2 + AuraMath.Rand((int)(id & 1023), si, 43) * AuraMath.Tau);
            if (tw < 0.96) continue;
            double sh = SampleCols(cols, step, sx - anchor);
            if (sh < 1.6) continue;
            double g = (tw - 0.96) / 0.04 * alphaMul, sy = baseY - sh * (0.68 + 0.24 * AuraMath.Rand((int)(id & 1023), si, 47));
            if (clipFloor && sy > q.Floor - 0.5) continue;
            q.Glow(sx, sy, 1.3, 0xe8f4ff, 0.16 * g);
            q.SoftDisc(sx, sy, 0.45, 0.45, White, 0.65 * g);
        }
    }

    // Canlının bıraktığı küçük gölgeli pati oyukları (zamanla yağan karla silinir)
    void DrawFootprints(AuraCanvas q, long id, double x1, double x2, double baseY, double anchor, float[] cols, int step)
    {
        for (int i = 0; i < MaxPrints; i++)
        {
            if (prints[i].Age <= 0 || prints[i].Surf != id) continue;
            double x = anchor + prints[i].LocalX;
            if (x < x1 + 3 || x > x2 - 3) continue;
            double h = SampleCols(cols, step, prints[i].LocalX);
            if (h < 0.35) continue;
            double fade = Math.Max(0, 1 - prints[i].Age / 28.0);
            double py = Math.Min(q.Floor - 0.3, baseY - h * 0.72);
            q.SoftDisc(x, py, 2.0, 0.8, 0x7e99be, 0.42 * fade);
            q.SoftDisc(x, py - 0.14, 1.1, 0.45, 0x5b779e, 0.26 * fade);
            if (py + 0.45 < q.Floor) q.SoftDisc(x, py + 0.42, 1.75, 0.42, White, 0.24 * fade);
        }
    }

    void DrawPuffs(AuraCanvas q)
    {
        for (int i = 0; i < MaxPuffs; i++)
        {
            if (puffs[i].Age <= 0) continue;
            double u = puffs[i].Age / puffs[i].Life;
            double env = u < 0.12 ? u / 0.12 : 1.0 - (u - 0.12) / 0.88;
            double a = env * (puffs[i].Dust ? 0.74 : 0.90);
            double x = puffs[i].X, y = puffs[i].Y, r = puffs[i].R * (puffs[i].Dust ? 1 + u * 0.35 : 1 - u * 0.25);
            if (y > (q.FloorBlocked(x) ? q.H - 1 : q.Floor - 0.5)) continue;
            if (!puffs[i].Dust) q.Shade(x + 0.2, y + 0.3, r * 1.25, 0.07 * a);
            q.SoftDisc(x, y, r, r, puffs[i].Dust ? C[7] : White, a);
        }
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
            double air = L == 0 ? 1 : L == 1 ? 0.72 : 0.68;   // sürenin bu kadarı havada, kalanı zeminde yatar (sonra söner)
            bool rest = u >= air;
            double dur = D / m, age = Math.Min(u, air) * dur;
            double sw = ly[3] + AuraMath.Rand(sd, i, j, 3) * (ly[4] - ly[3]), f = 0.22 + AuraMath.Rand(sd, i, j, 4) * 0.34, ph = AuraMath.Rand(sd, i, j, 5) * AuraMath.Tau;
            double x0 = -15 + AuraMath.Rand(sd, i, j, 2) * (q.W + 30), born = t - u * dur;
            double turb = 2.6 * ly[6] * Math.Sin(AuraMath.Tau * (born + age) / D * 2 + i * 0.73);
            double x = x0 + ly[5] * age + (Gust(born + age) - Gust(born)) * ly[6] + sw * Math.Sin(AuraMath.Tau * f * age + ph) + turb;
            double drift = 0.7 * (0.5 + 0.5 * Math.Sin(x * 0.055 + 0.8));   // görev çubuğu üstünde hafif engebeli kar kümecikleri
            bool floorBlk = false;                          // konacağı yerde görev çubuğunu bir pencere örtüyor; tane kenarda salınırken hedefi değişip sıçramasın diye iniş noktasına bakılır
            if (q.SnowDrift && L > 0)
            {
                double aL = air * dur;
                floorBlk = q.FloorBlocked(x0 + ly[5] * aL + (Gust(born + aL) - Gust(born)) * ly[6] + sw * Math.Sin(AuraMath.Tau * f * aL + ph) + 2.6 * ly[6] * Math.Sin(AuraMath.Tau * (born + aL) / D * 2 + i * 0.73));
            }
            double y1 = L == 0 ? q.H * (0.33 + AuraMath.Rand(sd, i, j, 1) * 0.59) : (floorBlk ? q.H + 4 : q.Floor + 0.35 - drift - AuraMath.Rand(sd, i, j, 9) * 1.1);
            double y0 = -8, y = y0 + (y1 - y0) * Math.Min(1, u / air);
            double r6 = AuraMath.Rand(sd, i, j, 6), fa = 1;
            // Orta katmanın yarısı sabit düşüş hızıyla pencere üstüne temas ettiği noktada konup yığına karışır (yukarı ışınlanma yok)
            if (L == 1 && q.SnowDrift && (i & 1) == 0 && q.Ledges.Count > 0)
            {
                double bestU = double.MaxValue, bestX = x, bestY = y;
                for (int li = 0; li < q.Ledges.Count; li++)
                {
                    AuraLedge ld = q.Ledges[li];
                    if (ld.Y <= y0 + 2 || ld.Y >= y1) continue;
                    double uHit = (ld.Y - y0) / (y1 - y0) * air;
                    if (uHit >= bestU) continue;
                    double aHit = uHit * dur;
                    double xHit = x0 + ly[5] * aHit + (Gust(born + aHit) - Gust(born)) * ly[6] + sw * Math.Sin(AuraMath.Tau * f * aHit + ph)
                        + 2.6 * ly[6] * Math.Sin(AuraMath.Tau * (born + aHit) / D * 2 + i * 0.73);
                    if (xHit < ld.X1 + 2 || xHit > ld.X2 - 2) continue;
                    LedgeState st;
                    double lh = ledges.TryGetValue(ld.Id, out st) ? SampleCols(st.Cols, ColStep, xHit - ld.Anchor) : 0;
                    bestU = uHit; bestX = xHit; bestY = ld.Y - lh * 0.75;
                }
                if (bestU < double.MaxValue && u >= bestU)
                {
                    double ageRest = (u - bestU) * dur;
                    if (ageRest > 0.45) continue;               // konduktan sonra kar yastığına hızla eriyip karışır
                    x = bestX; y = bestY; rest = true;
                    fa = 1 - ageRest / 0.45;
                    if (!Kick(q, Key(L, i, D, m, k), ref x, ref y, ref fa)) continue;
                }
            }
            if (rest && fa == 1 && u >= air)
            {
                if (floorBlk) continue;                         // görev çubuğunu örten pencerenin üstüne yatan kar tanesi çizilmez
                double rf = (u - air) / (1 - air);
                if (q.SnowDrift)
                {
                    if (rf > 0.22) continue;                    // birikme açıkken yatan taneler yığına karışıp erir (beyaz nokta bırakmaz)
                    fa = 1 - rf / 0.22;
                }
                else fa = rf < 0.6 ? 1 : 1 - (rf - 0.6) / 0.4;
                if (!Kick(q, Key(L, i, D, m, k), ref x, ref y, ref fa)) continue;
            }
            if (L == 0)
            {
                double al = Math.Min(1, (1 - u) * 6) * (0.40 + 0.32 * r6);
                q.SoftDisc(x, y, 0.52 + 0.22 * r6, 0.52 + 0.22 * r6, r6 < 0.5 ? C[4] : C[5], al);   // uzak: yumuşak, puslu kar tozları
                continue;
            }
            if (L == 1)
            {
                bool big = r6 < 0.36;
                if (rest && q.SnowDrift)
                {
                    double r = big ? 1.0 : 0.72;
                    q.Glow(x, y, r * 1.4, C[6], 0.10 * fa);
                    q.SoftDisc(x, y, r, r, White, 0.52 * fa);
                    continue;
                }
                if (big && !rest)
                {
                    double spin = (0.5 + AuraMath.Rand(sd, i, j, 7) * 0.8) * (AuraMath.Rand(sd, i, j, 10) < 0.5 ? -1 : 1);
                    double ang = age * spin + AuraMath.Rand(sd, i, j, 8) * AuraMath.Tau;
                    double tilt = 0.72 + 0.28 * Math.Abs(Math.Cos(age * 0.9 + ph));
                    MiniCrystal(q, x, y, 1.25 + AuraMath.Rand(sd, i, j, 7) * 0.55, ang, tilt, 0.88 * fa, true);
                    continue;
                }
                double sr = big ? 1.05 : 0.68 + r6 * 0.24, al = (big ? 0.86 : 0.74) * fa;
                q.Shade(x + 0.25, y + 0.35, sr * 1.55, 0.20 * fa);
                q.Glow(x, y, sr * 1.8, C[6], 0.16 * fa);
                q.SoftDisc(x, y, sr, sr, big ? White : C[7], al);
                continue;
            }
            // Yakın katman: 5 gerçek kar kristali morfolojisi; konarken kristal aniden fırlamadan yumuşakça kar yastığına oturur
            double sp2 = (0.32 + AuraMath.Rand(sd, i, j, 7) * 0.72) * (AuraMath.Rand(sd, i, j, 10) < 0.5 ? -1 : 1);
            double an2 = age * sp2 + AuraMath.Rand(sd, i, j, 8) * AuraMath.Tau;
            double tilt2 = 0.74 + 0.26 * Math.Abs(Math.Cos(age * (0.65 + AuraMath.Rand(sd, i, j, 9) * 0.75) + ph));
            double sz = AuraMath.Rand(sd, i, j, 7);
            int kind = r6 < 0.26 ? 0 : r6 < 0.46 ? 1 : r6 < 0.66 ? 2 : r6 < 0.84 ? 3 : 4;
            if (rest)
            {
                double rr = 1.2 + 0.35 * r6;
                double rf = (u - air) / (1 - air);
                double morph = AuraMath.Smooth(0, 0.07, rf);
                if (morph < 0.99) Crystal(q, x, y, kind, sz * 0.72, an2, 0.48, (1 - morph) * fa);
                if (!q.SnowDrift) q.Shade(x + 0.25, y + 0.3, rr * 1.4, 0.22 * fa * morph);
                q.Glow(x, y, rr * (q.SnowDrift ? 1.1 : 1.6), C[6], (q.SnowDrift ? 0.10 : 0.18) * fa * morph);
                q.SoftDisc(x, y, rr, rr * 0.65, White, (q.SnowDrift ? 0.55 : 0.9) * fa * morph);
                continue;
            }
            double settle = AuraMath.Smooth(air - 0.05, air, u);
            Crystal(q, x, y, kind, sz * (1 - 0.28 * settle), an2, tilt2 + (0.48 - tilt2) * settle, fa);
        }
    }

    // Orta katman ve küme kristalleri için hızlı, keskin 60° altı kollu minyatür buz kristali
    static void MiniCrystal(AuraCanvas q, double cx, double cy, double L, double ang, double tilt, double a, bool shade)
    {
        double ca = Math.Cos(ang), sa = Math.Sin(ang), ux = ca, uy = sa, vx = -sa * tilt, vy = ca * tilt;
        if (shade) q.Shade(cx + 0.28, cy + 0.38, L * 1.25, 0.20 * a);
        for (int k = 0; k < 3; k++)
        {
            double dx = (HexC[k] * ux + HexS[k] * vx) * L, dy = (HexC[k] * uy + HexS[k] * vy) * L;
            q.Seg(cx - dx, cy - dy, cx + dx, cy + dy, 0.24, C[5], 0.60 * a, 0.60 * a);
            q.Seg(cx - dx * 0.72, cy - dy * 0.72, cx + dx * 0.72, cy + dy * 0.72, 0.18, White, 0.80 * a, 0.80 * a);
        }
        q.Disc(cx, cy, Math.Max(0.24, L * 0.2), White, 0.90 * a);
    }

    // Gerçek altıgen buz plakası (düz kenarlı prizma yüzeyi, 60° köşe sırtları ve iç büyüme halkası)
    static void FillPlate(AuraCanvas q, double cx, double cy, double r, double ca, double sa, double tilt, double alpha, bool sectored)
    {
        int K = q.K;
        double h = r * 0.86602540378, invT = 1.0 / Math.Max(0.35, tilt), pad = r + 1.0;
        int x0 = Math.Max(0, (int)Math.Floor((cx - pad) * K)), x1 = Math.Min(q.PW - 1, (int)Math.Ceiling((cx + pad) * K));
        int y0 = Math.Max(0, (int)Math.Floor((cy - pad) * K)), y1 = Math.Min(q.PH - 1, (int)Math.Ceiling((cy + pad) * K));
        double cpx = cx * K, cpy = cy * K, invK = 1.0 / K;
        for (int py = y0; py <= y1; py++)
        {
            double dy = (py + 0.5 - cpy) * invK;
            for (int px = x0; px <= x1; px++)
            {
                double dx = (px + 0.5 - cpx) * invK;
                double lx = dx * ca + dy * sa, ly = (-dx * sa + dy * ca) * invT;
                double ax = Math.Abs(lx), ay = Math.Abs(ly);
                double hd = Math.Max(ay, ax * 0.86602540378 + ay * 0.5);
                if (hd > h + invK) continue;
                double cov = AuraMath.Clamp((h - hd) * K + 0.5);
                if (cov <= 0.01) continue;
                double u = hd / Math.Max(0.01, h);
                double lum = 0.55 + 0.16 * u;
                if (sectored)
                {
                    // 6 köşeye uzanan kristal sırtları + iç altıgen büyüme halkası + parlak prizma kenarı
                    double rd = Math.Min(ay, Math.Min(Math.Abs(ax * 0.86602540378 - ay * 0.5), Math.Abs(ax * 0.86602540378 + ay * 0.5)));
                    if (rd < 0.34) lum = Math.Max(lum, 0.72 + (1 - rd / 0.34) * 0.28);
                    double ring = Math.Abs(hd - h * 0.56);
                    if (ring < 0.28) lum = Math.Max(lum, 0.68 + (1 - ring / 0.28) * 0.24);
                    if (h - hd < 0.34) lum = Math.Max(lum, 0.82);
                }
                int col = AuraMath.Mix(0x9ebee8, White, AuraMath.Clamp((lum - 0.5) * 2.0));
                q.BlendI(px, py, col, (int)(cov * alpha * (0.64 + 0.36 * lum) * 255));
            }
        }
    }

    // 5 gerçek kar kristali türü: tam 60° altıgen simetri, ince dallanma/fasetler, 3B devrilme ve ışık parıltısı
    static void Crystal(AuraCanvas q, double cx, double cy, int kind, double sz, double ang, double tilt, double al)
    {
        if (al <= 0.01) return;
        double ca = Math.Cos(ang), sa = Math.Sin(ang), ux = ca, uy = sa, vx = -sa * tilt, vy = ca * tilt;
        double glint = (0.82 + 0.18 * tilt) * al;

        if (kind == 4)
        {
            // Doğal kar kümesi: 3 küçük kenetlenmiş buz kristali (bulanık gri nokta yerine gerçekçi kar topağı)
            double L = 1.9 + sz * 0.85;
            q.Shade(cx + 0.3, cy + 0.45, L * 1.25, 0.20 * al);
            q.Glow(cx, cy, L * 1.25, C[6], 0.10 * glint);
            MiniCrystal(q, cx, cy, L * 0.68, ang, tilt, 0.9 * glint, false);
            MiniCrystal(q, cx + ux * L * 0.42 + vx * L * 0.18, cy + uy * L * 0.42 + vy * L * 0.18, L * 0.52, ang + 0.52, tilt, 0.82 * glint, false);
            MiniCrystal(q, cx - ux * L * 0.34 + vx * L * 0.36, cy - uy * L * 0.34 + vy * L * 0.36, L * 0.46, ang - 0.68, tilt, 0.78 * glint, false);
            return;
        }

        if (kind == 2)
        {
            // Altıgen dilimli buz plakası (sectored hexagonal plate): şeffaf fasetli gövde + 6 keskin köşe sırtı
            double L = 2.05 + sz * 0.9;
            q.Shade(cx + 0.35, cy + 0.48, L * 1.25, 0.20 * al);
            FillPlate(q, cx, cy, L, ca, sa, tilt, 0.88 * glint, true);
            for (int a = 0; a < 6; a++)
            {
                double tx = cx + (HexC[a] * ux + HexS[a] * vx) * L, ty = cy + (HexC[a] * uy + HexS[a] * vy) * L;
                q.Disc(tx, ty, 0.18, White, 0.78 * glint);
            }
            q.Disc(cx, cy, 0.28, White, 0.85 * glint);
            q.Glow(cx, cy, L * 1.25, C[6], 0.10 * glint);
            return;
        }

        if (kind == 3)
        {
            // Geniş kollu yıldız plaka (broad-branched stellar plate): altıgen göbek + 6 geniş elmas yaprak kol
            double L = 2.5 + sz * 1.0;
            q.Shade(cx + 0.35, cy + 0.48, L * 1.15, 0.20 * al);
            FillPlate(q, cx, cy, L * 0.44, ca, sa, tilt, 0.84 * glint, true);
            for (int a = 0; a < 6; a++)
            {
                double ax = HexC[a] * ux + HexS[a] * vx, ay = HexC[a] * uy + HexS[a] * vy;
                double px = -HexS[a] * ux + HexC[a] * vx, py = -HexS[a] * uy + HexC[a] * vy;
                double mx = cx + ax * L * 0.64, my = cy + ay * L * 0.64;
                double tx = cx + ax * L, ty = cy + ay * L;
                double sx = cx + ax * L * 0.34, sy = cy + ay * L * 0.34, hw = L * 0.17;
                // Geniş elmas faset kollar + parlak orta sırt
                for (int sg = -1; sg <= 1; sg += 2)
                {
                    double fx = mx + px * hw * sg, fy = my + py * hw * sg;
                    q.Seg(sx, sy, fx, fy, 0.28, C[5], 0.78 * glint, 0.68 * glint);
                    q.Seg(fx, fy, tx, ty, 0.24, C[6], 0.72 * glint, 0.60 * glint);
                }
                q.Seg(cx, cy, tx, ty, 0.26, White, 0.88 * glint, 0.76 * glint);
                q.Disc(tx, ty, 0.18, White, 0.8 * glint);
            }
            q.Disc(cx, cy, 0.34, White, 0.92 * glint);
            q.Glow(cx, cy, L * 1.15, C[6], 0.09 * glint);
            return;
        }

        // kind == 0: Yıldız Dendrit (2 kademe 60° yan dal), kind == 1: Eğreltiotu Yıldızı (3 kademe tüysü 60° yan dal)
        bool fern = kind == 1;
        double len = fern ? 3.1 + sz * 1.15 : 2.55 + sz * 0.95;
        q.Shade(cx + 0.35, cy + 0.5, len * 1.15, 0.20 * al);
        FillPlate(q, cx, cy, len * (fern ? 0.17 : 0.23), ca, sa, tilt, 0.78 * glint, false);
        for (int a = 0; a < 6; a++)
        {
            double ax = HexC[a] * ux + HexS[a] * vx, ay = HexC[a] * uy + HexS[a] * vy;
            double p1x = HexC[(a + 1) % 6] * ux + HexS[(a + 1) % 6] * vx, p1y = HexC[(a + 1) % 6] * uy + HexS[(a + 1) % 6] * vy;
            double p2x = HexC[(a + 5) % 6] * ux + HexS[(a + 5) % 6] * vx, p2y = HexC[(a + 5) % 6] * uy + HexS[(a + 5) % 6] * vy;
            double tx = cx + ax * len, ty = cy + ay * len;
            q.Seg(cx, cy, tx, ty, fern ? 0.23 : 0.25, C[7], 0.88 * glint, 0.70 * glint);
            if (fern)
            {
                // 3 kademeli eğreltiotu dallanması: ortadaki dal en uzun, uca doğru incelir (tam 60°)
                double[] pos = { 0.31, 0.55, 0.77 };
                double[] bln = { 0.23, 0.36, 0.19 };
                for (int t = 0; t < 3; t++)
                {
                    double bx = cx + ax * len * pos[t], by = cy + ay * len * pos[t], bl = len * bln[t];
                    q.Seg(bx, by, bx + p1x * bl, by + p1y * bl, 0.19, C[5], 0.76 * glint, 0.42 * glint);
                    q.Seg(bx, by, bx + p2x * bl, by + p2y * bl, 0.19, C[5], 0.76 * glint, 0.42 * glint);
                }
            }
            else
            {
                // Klasik yıldız dendrit: 2 kademe tam 60° yan dal
                double b1x = cx + ax * len * 0.44, b1y = cy + ay * len * 0.44, bl1 = len * 0.34;
                q.Seg(b1x, b1y, b1x + p1x * bl1, b1y + p1y * bl1, 0.21, C[5], 0.78 * glint, 0.44 * glint);
                q.Seg(b1x, b1y, b1x + p2x * bl1, b1y + p2y * bl1, 0.21, C[5], 0.78 * glint, 0.44 * glint);
                double b2x = cx + ax * len * 0.73, b2y = cy + ay * len * 0.73, bl2 = len * 0.21;
                q.Seg(b2x, b2y, b2x + p1x * bl2, b2y + p1y * bl2, 0.19, C[6], 0.72 * glint, 0.40 * glint);
                q.Seg(b2x, b2y, b2x + p2x * bl2, b2y + p2y * bl2, 0.19, C[6], 0.72 * glint, 0.40 * glint);
            }
            q.Disc(tx, ty, 0.18, White, 0.8 * glint);
        }
        q.Disc(cx, cy, 0.36, White, 0.92 * glint);
        q.Glow(cx, cy, len * 1.15, C[5], 0.09 * glint);
    }
}

// ---------- Yağmur ----------
sealed class RainFx : AuraEffect
{
    static readonly double[] Lv = { 0.06, 0.25, 0.65 };   // yağmur kar kadar seyrek görünmüyor: hafif seviye özellikle ince
    protected override double[] Table { get { return Lv; } }
    const double D = 8;
    static readonly int[] C = AuraMath.Pal("#0e1322", "#1a2440", "#3a527a", "#5674a2", "#7a9ac8", "#a8c6e8", "#d6e8fb", "#f4f9ff");
    const int White = 0xffffff;
    static readonly AuraMath.Field RainField = AuraMath.MakeField(4 + 21, 256, 128, new[] { 4, 8, 16 });
    // uzaktan yakına: sayı, düşüş/döngü (en az, en çok), çizgi uzunluğu, renkler (kuyruk, gövde, baş), bitiş: havada (en az, en çok) ya da zeminde (z en az, en çok), sıçrama boyu (en az, en çok)
    sealed class Layer { public int N, M0, M1, Len; public int[] Col; public double A, B, Alpha; public bool Floor, Near; public double S0, S1; }
    static readonly Layer[] Ly = {
        new Layer { N = 200, M0 = 10, M1 = 13, Len = 3, Col = new[] { 2, 3, 4 }, A = -80, B = -6, Alpha = 0.34 },
        new Layer { N = 150, M0 = 14, M1 = 17, Len = 5, Col = new[] { 3, 4, 5 }, A = -45, B = -2, Alpha = 0.46 },
        new Layer { N = 96, M0 = 19, M1 = 23, Len = 8, Col = new[] { 3, 5, 6 }, A = 0, B = 1.4, Alpha = 0.62, Floor = true, S0 = 0.15, S1 = 0.4 },
        new Layer { N = 42, M0 = 25, M1 = 29, Len = 14, Col = new[] { 4, 6, 7 }, A = 2, B = 6.5, Alpha = 0.78, Floor = true, Near = true, S0 = 0.55, S1 = 0.95 } };

    public override void Draw(AuraCanvas q, double t, int level, int frame)
    {
        t = Begin(t) % D;
        double slant = -0.17 - 0.05 * Math.Sin(AuraMath.Tau * t / D + 0.5);   // rüzgârla hafif nefes alan eğim
        double inv = 1 / Math.Sqrt(slant * slant + 1), ux = slant * inv, uy = inv;
        for (int L = 0; L < 4; L++) DrawLayer(q, t, L, level, slant, ux, uy);
    }

    void DrawLayer(AuraCanvas q, double t, int L, int level, double slant, double ux, double uy)
    {
        Layer ly = Ly[L];
        int sd = 4 * 11 + L, n = Count(q, ly.N, level), nl = Bound(L, n), c1 = C[ly.Col[1]], c2 = C[ly.Col[2]], len = ly.Len;
        double sweep = 256 * t / D, ground = q.Floor - 7;   // "zemin": görev çubuğunun üstü; en yakın damlalar (+6.5) tam kenara düşer
        for (int i = 0; i < nl; i++)
        {
            int m, k; double u;
            Trip(t, D, i, sd, ly.M0, ly.M1, out m, out k, out u);
            if (!Alive(L, i, n, Fall(D, m, k))) continue;
            int j = AuraMath.Wrap(k, m);
            double xb = AuraMath.Rand(sd, i, j, 2);
            // yellerde sağanak daha yoğun, arada seyrek
            if (L < 2 && AuraMath.Rand(sd, i, j, 7) > 0.35 + 1.3 * (AuraMath.Sample(RainField, (-166 + xb * 332) * 0.8 + sweep, 9 + L * 40) - 0.32)) continue;
            double end = ground + ly.A + AuraMath.Rand(sd, i, j, 1) * (ly.B - ly.A);
            double y0 = -2 - len, y = y0 + (end - y0) * u, xe = -6 + xb * (q.W + 12), x = xe - (end - y) * slant;
            double a = ly.Alpha * (ly.Floor ? 1 : Math.Min(1, (1 - u) * 5));
            double wd = ly.Near ? 0.44 : L == 2 ? 0.34 : 0.28;
            if (L >= 2) q.Seg(x - ux * len + 0.22, y - uy * len + 0.22, x + 0.22, y + 0.22, wd * 1.15, C[2], 0, a * (ly.Near ? 0.24 : 0.16));   // açık zeminde hafif cam kontrastı
            q.Seg(x - ux * len, y - uy * len, x, y, wd, c1, 0.02, a * 0.86);   // şeffaf kuyruktan parlak damla ucuna
            q.Disc(x, y, wd * 0.46, c2, a);
            if (ly.Near) q.Glow(x, y - 1.5, 1.8, C[5], 0.05);
            if (!ly.Floor) continue;
            // önceki damlaların alt kenardaki sıçraması
            double dur = D / m;
            for (int back = 1; back < 4; back++)
            {
                double age = u * dur + (back - 1) * dur;
                if (age > 0.7) break;
                int jp = AuraMath.Wrap(k - back, m);
                if (!On(L, i, Fall(D, m, k - back))) continue;
                if (AuraMath.Rand(sd, i, jp, 5) > (ly.Near ? 0.85 : 0.52)) continue;
                double zf = AuraMath.Rand(sd, i, jp, 1), z = ground + ly.A + zf * (ly.B - ly.A);
                double xp = -6 + AuraMath.Rand(sd, i, jp, 2) * (q.W + 12), size = ly.S0 + zf * (ly.S1 - ly.S0);
                if (Crown(q, xp, z, age, size, AuraMath.Rand(sd, i, jp, 4)) && ly.Near && age < 0.14) q.Glow(xp, z - 0.8, 2.8, C[5], 0.08 * (1 - age / 0.14));
            }
        }
    }

    // Sıçrama: köşesiz pürüzsüz eliptik su halkaları, ince su buharı ve fırlayan damlacıklar. Bittiğinde false
    static bool Crown(AuraCanvas q, double x, double z, double age, double size, double h)
    {
        int hot = C[6], cool = C[4];
        double L = 0.22 + 0.14 * size, u = age / L;
        if (u >= 1) return false;
        if (age < 0.09)
        {
            double ma = (1 - age * 8.5) * 0.42;
            if (ma > 0.01)
            {
                q.SoftDisc(x + 0.15, z - 0.35, 0.75 + 0.3 * size, 0.45 + 0.18 * size, C[3], ma * 0.4);
                q.SoftDisc(x, z - 0.5, 0.6 + 0.3 * size, 0.4 + 0.18 * size, age < 0.04 ? White : hot, ma);
            }
        }
        if (u > 0.10)
        {
            double rx = 0.9 + (1.4 + 3.2 * size) * Math.Sqrt(u), ry = rx * 0.28, al = (1 - u) * (0.24 + 0.26 * size);
            q.Ring(x, z - 0.3, rx, ry, 0.26, u < 0.55 ? hot : cool, al);
            if (size > 0.55 && u > 0.30) q.Ring(x, z - 0.3, rx * 0.54, ry * 0.54, 0.2, cool, al * 0.55);
        }
        int nd = size > 0.5 ? 2 : 1, H = (int)Math.Floor(h * 1e6);
        for (int d = 0; d < nd; d++)
        {
            double vx = (AuraMath.Rand(H, d, 1) - 0.5) * 2 * (18 + 26 * size), vy = -(46 + AuraMath.Rand(H, d, 2) * 52 * (0.4 + size));
            double y = z - 1 + vy * age + 475 * age * age;
            if (y < z - 0.5 && age < 0.28) q.Disc(x + vx * age, y, 0.22, age < 0.09 ? White : hot, (1 - age / 0.28) * 0.56);
        }
        return true;
    }
}

// ---------- Sonbahar yaprakları ----------
sealed class LeavesFx : AuraEffect
{
    const double D = 22;
    static readonly int[][] Col = {
        AuraMath.Pal("#4a200d", "#863b16", "#c46220", "#ea9832", "#f9ca6e", "#fff0c4"),
        AuraMath.Pal("#42141c", "#7c2026", "#b4362e", "#e05e3e", "#f5986e", "#ffd8c4"),
        AuraMath.Pal("#443410", "#7c5e18", "#b89022", "#e2be3c", "#f6e68c", "#fffbe0"),
        AuraMath.Pal("#363814", "#66661c", "#9c8a24", "#d0aa30", "#ecd068", "#fff6cc") };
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
            double bottom = q.Floor - 0.35 - AuraMath.Rand(sd, i, j, 13) * 2.1, p1 = 0.45 * dur + 0.9 * (Hc(w * dur + ph0) - Hc(ph0)) / w;
            double vy = (bottom - y0) / p1, pa = 0.45 * a + 0.9 * (Hc(w * a + ph0) - Hc(ph0)) / w;
            double born = t - u * D / m, x = x0 + 7 * a + Math.Sin(w * a + ph0) * amp + (Gust(born + a) - Gust(born)) * (near ? 1 : 0.7);
            double y = y0 + vy * pa, size = (near ? 4.3 : 3.0) + AuraMath.Rand(sd, i, j, 6) * 1.2;
            int shape = (int)Math.Floor(AuraMath.Rand(sd, i, j, 7) * 3);
            int[] col = Col[(int)Math.Floor(AuraMath.Rand(sd, i, j, 8) * Col.Length)];
            double tilt = Math.Cos(w * a + ph0) * 0.75 + (near ? 0 : 0.3);
            double flip = Math.Cos(AuraMath.Rand(sd, i, j, 10) * AuraMath.Tau + a * (AuraMath.Rand(sd, i, j, 11) < 0.3 ? 4.2 : 1.1));
            double restTilt = (AuraMath.Rand(sd, i, j, 12) - 0.5) * 0.45, restFlip = 0.34 + AuraMath.Rand(sd, i, j, 14) * 0.14;
            double landT = AuraMath.Smooth(air - 0.08, air, u);
            tilt += (restTilt - tilt) * landT;
            flip += (restFlip - flip) * landT;
            double fa = 1;
            if (rest)
            {
                double rf = (u - air) / (1 - air);
                fa = rf < 0.65 ? 1 : 1 - (rf - 0.65) / 0.35;
                if (!Kick(q, Key(near ? 1 : 0, i, D, m, k), ref x, ref y, ref fa)) continue;
            }
            if (near && !rest) q.Shade(x + 0.5, y + 0.7, size * 0.9, 0.12 * fa);
            Leaf(q, x, y, size, tilt, flip, shape, col, fa);
            // yüzü ışığa dönen yaprak hafif bir güneş yansıması verir
            if (!rest && flip > 0.86)
            {
                double kk = (flip - 0.86) / 0.14 * (1 - landT), hx = x - Math.Cos(tilt) * size * 0.3, hy = y - Math.Sin(tilt) * size * 0.3 - 1;
                if (kk > 0.02)
                {
                    q.Disc(hx, hy, 0.25, col[5], 0.42 * kk);
                    q.Glow(hx, hy, 3.0 + size * 0.25, col[4], 0.08 * kk);
                }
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
    static readonly double[] LutW0 = MakeW0(), LutR1 = MakeR1(), LutW2 = MakeW2();
    static double[] MakeW0()
    {
        var t = new double[129];
        for (int i = 0; i <= 128; i++)
        {
            double uu = Math.Max(-0.999, Math.Min(0.999, -1.0 + i * 2.0 / 128.0));
            t[i] = Math.Max(0.06, 0.76 * Math.Pow((1.0 - uu) * 0.5, 0.42) * (0.72 + 0.38 * Math.Sqrt((uu + 1.0) * 0.5)));
        }
        return t;
    }
    static double[] MakeR1()
    {
        var t = new double[129];
        for (int i = 0; i <= 128; i++)
        {
            double a = i * Math.PI / 128.0;
            double l0 = Math.Exp(-a * a * 7.5) * 0.78;
            double d1 = a - 0.92, l1 = Math.Exp(-d1 * d1 * 9.5) * 0.64;
            double d2 = a - 1.72, l2 = Math.Exp(-d2 * d2 * 11.0) * 0.34;
            double notch = AuraMath.Smooth(2.2, Math.PI, a) * 0.22;
            t[i] = Math.Max(0.12, 0.36 + l0 + l1 + l2 - notch);
        }
        return t;
    }
    static double[] MakeW2()
    {
        var t = new double[129];
        for (int i = 0; i <= 128; i++)
        {
            double u2 = Math.Max(-0.999, Math.Min(0.999, -1.0 + i * 2.0 / 128.0));
            t[i] = Math.Max(0.05, 0.44 * Math.Pow((1.0 - u2) * 0.5, 0.38) * Math.Pow((u2 + 1.0) * 0.5, 0.22));
        }
        return t;
    }
    static double SampleLut(double[] lut, double t)
    {
        double f = AuraMath.Clamp(t) * 128.0;
        int i = (int)f;
        return i >= 128 ? lut[128] : lut[i] + (lut[i + 1] - lut[i]) * (f - i);
    }
    static double Shape(int s, double u, double v)
    {
        if (s == 0)
        {
            // Sivri uçlu huş/kayın yaprağı: gövdesi dolgun, ucu zarif sivrilir (küt jelibon değil)
            if (u <= -1.08 || u >= 1.08) return 9;
            double vs = v / SampleLut(LutW0, (u + 1.0) * 0.5);
            return 1.14 * Math.Sqrt(u * u + vs * vs);
        }
        if (s == 1)
        {
            // Gerçek 5 loblu akçaağaç/çınar yaprağı: sivri orta lob, iki yan ana lob, iki dip lob ve sap girintisi (deniz yıldızı değil)
            double lu0 = u + 0.22, av = Math.Abs(v), r = Math.Sqrt(lu0 * lu0 + av * av);
            double rad = SampleLut(LutR1, Atan2(av, lu0) / Math.PI);
            return 1.14 * r / rad;
        }
        // İnce mızrak biçimli söğüt/dişbudak yaprağı
        if (u <= -1.08 || u >= 1.08) return 9;
        double vs2 = v / SampleLut(LutW2, (u + 1.0) * 0.5);
        return 1.14 * Math.Sqrt(u * u + vs2 * vs2);
    }

    // Yaprak: yumuşak doğal kenar (sert siyah kontur yok), uçtan dibe organik ton, ana ve yanal damarlar; arka yüz daha mat
    static void Leaf(AuraCanvas q, double x, double y, double size, double ang, double flip, int shape, int[] col, double al)
    {
        bool back = flip < -0.25;
        double fs = 0.32 + 0.68 * Math.Abs(flip), c = Math.Cos(ang), s = Math.Sin(ang), L = size, Wd = size * 0.9, wfs = Wd * fs, ext = L + 1.5, K = q.K;
        int f0, f1, f2;
        if (back) { f0 = AuraMath.Mix(col[1], 0xa69480, 0.25); f1 = AuraMath.Mix(col[2], 0xd0bca4, 0.28); f2 = AuraMath.Mix(col[3], 0xe6d6c0, 0.26); }
        else { f0 = col[2]; f1 = col[3]; f2 = col[4]; }
        int edgeCol = col[1], stemCol = col[0], vein = back ? AuraMath.Mix(col[2], 0xede2ce, 0.45) : col[1];
        double pd = 1.0 / (Math.Max(0.6, Math.Min(L, wfs)) * K), stemStart = shape == 1 ? -0.34 : -0.86, stemEnd = stemStart - 0.38;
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
                double covB = AuraMath.Clamp(0.5 + (1.14 - d) / pd), covS = 0;
                if (lu < stemStart && lu > stemEnd)
                {
                    double sw = 0.22 + 0.14 * (lu - stemEnd) / (stemStart - stemEnd);
                    covS = AuraMath.Clamp(0.5 + (sw - ac) * K);   // gövdeye bağlı, uca doğru incelen sap
                }
                if (covB <= 0.01 && covS <= 0.01) continue;
                double w = lv * 0.85 + 0.5 + lu * 0.18;
                double rimT = AuraMath.Clamp((d - 0.82) / 0.34);
                double vc = (lu > stemStart && lu < 0.78 && ac < 0.16 + 0.8 / K) ? AuraMath.Clamp(0.5 + (0.16 - ac) * K) * 0.6 : 0;
                double rib = 0;
                if (shape == 1)
                {
                    // Akçaağaç yan loblarına uzanan ışınsal (palmat) damarlar
                    double lu0 = lu + 0.22, alv = Math.Abs(lv);
                    if (lu0 > -0.05 && d < 0.92)
                    {
                        double pd1 = Math.Abs(lu0 * 0.796 - alv * 0.605);
                        if (pd1 < 0.09) rib = (1 - pd1 / 0.09) * 0.36 * (1 - d * 0.55);
                    }
                }
                else if (lu > -0.62 && lu < 0.65 && ac > 0.16 && d < 0.88)
                    rib = Math.Max(0, 1 - Math.Abs(Math.Sin((lu * 3.0 - Math.Abs(lv) * 1.6) * Math.PI)) * 4.2) * 0.18 * (1 - d * 0.7);
                int fill = lut[w <= 0 ? 0 : w >= 1 ? 16 : (int)(w * 16)];
                double vt = Math.Min(1, vc + rib);
                if (vt > 0) fill = AuraMath.Mix(fill, vein, vt);
                int cc = covS > covB ? stemCol : rimT > 0 ? AuraMath.Mix(fill, edgeCol, rimT * 0.3) : fill;
                q.Plot(px, py, cc, Math.Max(covB, covS) * al, false);
            }
        }
    }
}

// ---------- Kiraz çiçekleri ----------
sealed class BlossomFx : AuraEffect
{
    const double D = 10;
    static readonly int[] C = AuraMath.Pal("#6c2a4a", "#b0567e", "#df8aae", "#f7bcd3", "#ffe0ec", "#fff8fb");
    static double Gust(double t) { return 22 * Math.Sin(AuraMath.Tau * t / D + 0.4) + 7 * Math.Sin(AuraMath.Tau * 2 * t / D - 1); }

    public override void Draw(AuraCanvas q, double t, int level, int frame)
    {
        t = Begin(t) % D;
        Petals(q, t, level, 0);
        Petals(q, t, level, 1);
        Blossoms(q, t, level);
    }

    // Taç yaprağı: ipeksi, yarı saydam, rüzgârda dönerek süzülür; yüzü ışığa dönünce yumuşak parlar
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
            double yr = q.Floor - 1.1 - AuraMath.Rand(sd, i, j, 13) * 1.3;
            double x0 = -30 + AuraMath.Rand(sd, i, j, 1) * (q.W + 40), y0 = -14, vy = (yr - y0) / dur, vx = 9 + AuraMath.Rand(sd, i, j, 2) * 10;
            double rho = (near != 0 ? 3.2 : 2) + AuraMath.Rand(sd, i, j, 3) * 3, w = 2.2 + AuraMath.Rand(sd, i, j, 4) * 2.8, ph = AuraMath.Rand(sd, i, j, 5) * AuraMath.Tau, gk = near != 0 ? 1 : 0.6;
            double len = (near != 0 ? 3.4 : 2.4) + AuraMath.Rand(sd, i, j, 6) * 1.0;
            double damp = Math.Min(1, Math.Max(0, (air - u) * 8));
            double x = x0 + vx * a + (Gust(born + a) - Gust(born)) * gk + rho * Math.Cos(w * a + ph), y = y0 + vy * a + rho * 0.6 * damp * Math.Sin(w * a + ph);
            double flip = Math.Cos(AuraMath.Rand(sd, i, j, 8) * AuraMath.Tau + a * (3 + AuraMath.Rand(sd, i, j, 9) * 5));
            double ang = AuraMath.Rand(sd, i, j, 10) * AuraMath.Tau + a * (AuraMath.Rand(sd, i, j, 11) - 0.5) * 3, fa = near != 0 ? 0.9 : 0.78;
            double restAng = (AuraMath.Rand(sd, i, j, 12) - 0.5) * 0.65;
            double landT = AuraMath.Smooth(air - 0.08, air, u);
            double da = ((restAng - ang) % AuraMath.Tau + AuraMath.Tau * 1.5) % AuraMath.Tau - Math.PI;
            ang += da * landT;
            flip += (0.38 - flip) * landT;
            if (rest)
            {
                double rf = (u - air) / (1 - air);
                fa *= rf < 0.6 ? 1 : 1 - (rf - 0.6) / 0.4;
                y = yr;
                if (!Kick(q, Key(near, i, D, m, k), ref x, ref y, ref fa)) continue;
            }
            if (near != 0 && !rest) q.Shade(x + 0.35, y + 0.5, len * 0.85, 0.11 * fa);
            Petal(q, x, y, len, ang, flip, fa);
            if (!rest && flip > 0.9)
            {
                double g = (flip - 0.9) / 0.1 * (1 - landT);
                if (g > 0.02)
                {
                    q.Disc(x, y - 0.7, 0.26, 0xffffff, 0.45 * g);
                    q.Glow(x, y, near != 0 ? 4.2 : 3.2, C[4], (near != 0 ? 0.13 : 0.08) * g);
                }
            }
        }
    }

    // Taç yaprağı: tabanda gül pembesi, uçta ipeksi fildişi-beyaz; sert kontur yok
    static void Petal(AuraCanvas q, double x, double y, double len, double ang, double flip, double al)
    {
        double fs = 0.28 + 0.72 * Math.Abs(flip), c = Math.Cos(ang), s = Math.Sin(ang), e = len + 1, K = q.K, lf = len * fs;
        bool back = flip < -0.2;
        int f0 = back ? C[1] : C[2], f1 = back ? C[2] : C[3], f2 = back ? C[3] : C[4], tip = back ? C[4] : C[5];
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
                if (u > 0.72) cov *= AuraMath.Clamp(0.5 + (av - ((u - 0.72) * 0.68 - 0.03) * lf) * K);   // uçta pürüzsüz V sakura çentiği
                if (cov <= 0.01) continue;
                double vs = vw / lf, mid = AuraMath.Clamp(0.5 - vs * 1.15);
                int cc = AuraMath.Mix(f0, AuraMath.Mix(f1, f2, mid), AuraMath.Clamp((u + 0.5) / 0.55));
                double tm = AuraMath.Clamp((u - 0.3) / 0.35) * AuraMath.Clamp(0.55 - vs * 1.8);
                if (tm > 0) cc = AuraMath.Mix(cc, tip, tm);
                q.Plot(px, py, cc, cov * al, false);
            }
        }
    }

    // Nadir bütün çiçek: hafif 3B eğimle dönerek iner, pembe göbek + altın polenler, yerde canlıyla dağılır
    void Blossoms(AuraCanvas q, double t, int level)
    {
        int S = 12, sd = S * 31, n = Count(q, 3.5, level), nl = Bound(2, n);
        for (int i = 0; i < nl; i++)
        {
            int cyc = (int)Math.Floor(t / D + AuraMath.Rand(sd, i, 71));
            if (!Alive(2, i, n, Fall(D, 1, cyc))) continue;
            double u0 = AuraMath.Wrap(t / D + AuraMath.Rand(sd, i, 71), 1), u = Math.Min(u0, 0.85), born = t - u0 * D;
            double fa = (u0 < 0.93 ? 1 : 1 - (u0 - 0.93) / 0.07) * 0.90;
            double r = 2.7 + AuraMath.Rand(sd, i, 5) * 0.85;
            double y = -18 + (q.Floor - r * 1.1 + 18) * (u / 0.85);
            double x = -20 + AuraMath.Rand(sd, i, 1) * (q.W + 30) + 14 * u * D * 0.1 + (Gust(born + u * D) - Gust(born)) + 6 * Math.Sin(u * AuraMath.Tau * 2 + AuraMath.Rand(sd, i, 2) * 6);
            double rot = AuraMath.Rand(sd, i, 3) * AuraMath.Tau + u * D * (AuraMath.Rand(sd, i, 4) - 0.5) * 1.8;
            double airTilt = 0.48 + 0.52 * Math.Abs(Math.Cos(u * AuraMath.Tau + AuraMath.Rand(sd, i, 6) * 6));
            double landT = AuraMath.Smooth(0.77, 0.85, u0);
            double tilt = airTilt + (0.42 - airTilt) * landT;
            bool rest = u0 >= 0.85;
            if (rest && !Kick(q, Key(2, i, D, 1, cyc), ref x, ref y, ref fa)) continue;
            if (!rest) q.Shade(x + 0.4, y + 0.55, r * 1.15, 0.11 * fa);
            for (int p = 0; p < 5; p++)
            {
                double an = rot + p * AuraMath.Tau / 5;
                Petal(q, x + Math.Cos(an) * r * 0.58, y + Math.Sin(an) * r * 0.58 * tilt, r * 0.68, an, tilt, fa);
            }
            q.SoftDisc(x, y, r * 0.25, r * 0.25 * tilt, C[1], 0.72 * fa);
            for (int s = 0; s < 5; s++)
            {
                double sa = rot + (s + 0.5) * AuraMath.Tau / 5;
                q.Disc(x + Math.Cos(sa) * r * 0.24, y + Math.Sin(sa) * r * 0.24 * tilt, 0.20, 0xffe27a, 0.84 * fa);
            }
            q.Disc(x, y, 0.34, 0xffd166, fa);
            q.Glow(x, y, 4.2, C[4], 0.07 * fa);
        }
    }
}

// ---------- Kuzey ışıkları ----------
sealed class AuroraFx : AuraEffect
{
    public override bool Hi { get { return false; } }
    const double D = 12;
    const int GW = 320, GH = 180;
    static readonly int[] G = AuraMath.Pal("#061a1e", "#0c3a36", "#146e54", "#22ad76", "#46e09a", "#a2f8c8", "#e8fff3");
    static readonly int[] U = AuraMath.Pal("#120b2a", "#26164f", "#45228e", "#7038c8", "#a468ec", "#d4b8ff", "#f6eeff");
    const int EdgePink = 0xe84a86;   // güçlü alt kıyıda gerçek atmosferik azot (N2) pembe-kızıl geçişi
    static readonly AuraMath.Field AuroraField = AuraMath.MakeField(3 * 5 + 1, 256, 128, new[] { 8, 16, 32 });
    static readonly float[] I = new float[GW * GH], HV = new float[GW * GH], BL = new float[GW * GH], Tmp = new float[GW * GH];
    static readonly double[] Prof = MakeProf();
    static int[] MakeLut(int[] pal) { var r = new int[121]; for (int i = 0; i <= 120; i++) { double p = 1 + i / 24.0; int lo = Math.Min(5, (int)p); r[i] = AuraMath.Mix(pal[lo], pal[lo + 1], p - lo); } return r; }
    static readonly int[] LutG = MakeLut(G), LutU = MakeLut(U);
    static int[] gx0 = new int[0]; static float[] gfx = new float[0];
    static double Bil(float[] a, int p0, int p1, float fx, float fy)
    {
        float top = a[p0] + (a[p0 + 1] - a[p0]) * fx, bot = a[p1] + (a[p1 + 1] - a[p1]) * fx;
        return top + (bot - top) * fy;
    }
    static double[] MakeProf()
    {
        var p = new double[201];
        // alt kenardan yumuşak yükseliş, kesintisiz parlak etek (v ≈ 0.085) ve yukarıya doğru pürüzsüz sönen ışın
        for (int i = 0; i < 201; i++)
        {
            double v = i / 200.0;
            double rise = AuraMath.Smooth(0, 0.085, v);
            double d = (v - 0.085) / 0.105;
            double peak = 0.64 * Math.Exp(-d * d);
            double tail = 1.12 * Math.Pow(Math.Max(0, 1.0 - v), 1.75);
            p[i] = rise * (tail + peak);
        }
        return p;
    }
    // perde: üçü de göğün üst yarısında katmanlı kemer kurar (ekranın dibinde kopuk şerit kalmaz)
    sealed class Curtain { public double Y, Slope, Amp, Lam, Fold, Flam, Height, K, S0, S1, Rip, Hue; public int[] Cy; }
    static readonly Curtain[] Curtains = {
        new Curtain { Y = -134, Slope = -0.08, Amp = 8, Lam = 210, Fold = 14, Flam = 150, Height = 44, K = 0.58, S0 = -210, S1 = 210, Rip = 1.6, Cy = new[] { 1, 1, 2 }, Hue = 0.32 },
        new Curtain { Y = -92, Slope = 0.19, Amp = 13, Lam = 250, Fold = 19, Flam = 165, Height = 82, K = 1.45, S0 = -195, S1 = 185, Rip = 2.4, Cy = new[] { 1, 2, 3 }, Hue = 0 },
        new Curtain { Y = -108, Slope = -0.14, Amp = 9, Lam = 175, Fold = 15, Flam = 128, Height = 56, K = 0.55, S0 = -205, S1 = 205, Rip = 1.8, Cy = new[] { 2, 1, 3 }, Hue = 0.45 } };
    // Seviye: 1 perde (ana), 2 perde, 3 perde
    static readonly int[][] Use = { new[] { 1 }, new[] { 1, 0 }, new[] { 0, 1, 2 } };
    static readonly double[] Opacity = { 0.58, 0.78, 0.96 };
    sealed class Ray { public double X, Hem, H, K; }

    int lastLevel;
    double lastFloor;
    static double Cyc(double t, double c, double ph) { return AuraMath.Tau * c * t / D + ph; }

    // Işık yavaş değişir: iki karede bir çizilir (~15 fps), aradaki karede ekrandaki görüntü kalır
    public override void Draw(AuraCanvas q, double t, int level, int frame)
    {
        Same = (frame & 1) == 1 && lastLevel == level && lastFloor == q.Floor;
        if (Same) return;
        Render(q, t % D, level);
        lastLevel = level; lastFloor = q.Floor;
    }

    void Render(AuraCanvas q, double t, int level)
    {
        Array.Clear(I, 0, I.Length);
        Array.Clear(HV, 0, HV.Length);
        double breath = 0.78 + 0.22 * Math.Sin(Cyc(t, 1, -1.2));
        var rays = new List<Ray>();
        foreach (int n in Use[Math.Max(0, Math.Min(2, level - 1))]) DoCurtain(Curtains[n], n, t, AuroraField, breath, rays);
        Blur(I, BL, 6);
        double op = Opacity[Math.Max(0, Math.Min(2, level - 1))];
        double sy = q.Floor / 168.0, gsx = GW / (double)q.W;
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
                double raw = Bil(I, o0 + x0, o1 + x0, fx, fy), bl = Bil(BL, o0 + x0, o1 + x0, fx, fy), k = bl > 0.012 ? Math.Min(0.32, bl * 0.48) : 0;
                int lightCol = G[4];
                if (raw >= 0.025)
                {
                    double e = (raw * 1.45) / (1 + raw * 1.45), v = Bil(HV, o0 + x0, o1 + x0, fx, fy) / raw, tv = AuraMath.Clamp((v - 0.16) / 0.48);
                    double lf = AuraMath.Clamp((e - 0.22) / 0.64);
                    if (v > 0.35) lf = Math.Min(lf, 0.8);
                    int li = (int)(lf * 120);
                    int col = AuraMath.Mix(LutG[li], LutU[li], tv);
                    // çok parlak alt kıyıda ince pembe-kızıl atmosferik kıyı geçişi
                    double edge = v < 0.09 ? (1 - v / 0.09) * AuraMath.Clamp((e - 0.45) * 2.2) * 0.32 : 0;
                    if (edge > 0.01) col = AuraMath.Mix(col, EdgePink, edge);
                    q.BlendPx(cx, cy, col, AuraMath.Clamp((e - 0.14) * 1.92) * op);
                    lightCol = edge > 0.05 ? AuraMath.Mix(G[4], EdgePink, edge) : AuraMath.Mix(G[4], U[4], tv);
                    k += e * (0.44 - 0.26 * AuraMath.Smooth(0.3, 0.5, e));
                }
                if (k > 0) q.AddPx(cx, cy, lightCol, k * op);
            }
        }
        // en parlak ışınlar yumuşak ışık demetleri olarak yukarı doğru mora solar (keskin iğne çizgisi yok)
        double sx = q.W / (double)GW; sy = q.Floor / 168.0;
        double[] rw = { 0.08, 0.24, 0.52, 0.72, 0.52, 0.24, 0.08 };
        foreach (Ray r in rays)
        {
            double rx = (r.X + 160) * sx - 0.5, y0 = (r.Hem + 180) * sy, len = r.H * sy;
            int ix = (int)Math.Round(rx), end = Math.Max(0, (int)Math.Ceiling(y0 - len));
            for (int y = Math.Min(rowsMax - 1, (int)Math.Floor(y0) - 1); y > end; y--)
            {
                double u = (y0 - y) / len, a = r.K * op * 0.24 * Math.Pow(1 - u, 1.5) * AuraMath.Smooth(0, 0.18, u);
                int col = AuraMath.Mix(G[5], U[5], AuraMath.Smooth(0.28, 0.65, u));
                for (int dx = -3; dx <= 3; dx++) q.BlendPx(ix + dx, y, col, a * rw[dx + 3]);
            }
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
            double fold = double.IsNaN(px) ? 1 : Math.Max(0.32, Math.Min(1, Math.Abs(x - px) * 2));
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
            if (p1 > 0.64 && p1 >= p2 && p1 >= r1 && Math.Abs(x - lastX) > 2.5 && kr > 0.22)
            {
                double rk = Math.Min(0.85, kr * 0.9 * AuraMath.Smooth(0.64, 0.86, p1));
                if (rk > 0.02) { rays.Add(new Ray { X = x, Hem = hem - 1, H = h * 0.9, K = rk }); lastX = x; }
            }
            p2 = p1;
            p1 = r1;
            if (xi < -1 || xi >= GW) continue;
            int top = Math.Max(0, (int)Math.Floor(hem - h - Y0)), bot = Math.Min(GH - 1, (int)Math.Floor(hem - Y0) + 7);
            double inv = 1 / h, k0 = k * 0.5 * (1 - fr), k1 = k * 0.5 * fr, v = (hem - Y0 - 0.5 - top) * inv;
            for (int yi = top; yi <= bot; yi++, v -= inv)
            {
                double pr = v >= 0 ? Prof[Math.Min(200, (int)(v * 200))] : Math.Max(0, 0.45 * Math.Exp(v * h * 0.42));
                double hv = v + c.Hue < 0 ? 0 : v + c.Hue > 1 ? 1 : v + c.Hue;
                if (pr <= 0.002) continue;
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
    // sıcak altın-kehribar / sarı-yeşil biyolüminesan palet
    static readonly int[] C = AuraMath.Pal("#4c3c0e", "#9e821c", "#d8be38", "#f7e268", "#fff6b0", "#fffdf0");
    static double Cyc(double t, double n, double ph) { return AuraMath.Tau * n * t / D + ph; }
    // organik nefes alan parıltı: yumuşak açılış, sıcak tepe, uzun yumuşak sönüş
    static double Pulse(double v)
    {
        if (v <= 0 || v >= 0.52) return 0;
        if (v < 0.12) return AuraMath.Smooth(0, 0.12, v);
        if (v < 0.19) return 1;
        double d = (v - 0.19) / 0.33;
        return (1 - d) * (1 - d);
    }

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
            double g = Math.Max(Pulse(u), two ? Pulse(u - 0.24) * 0.78 : 0);
            double x, y;
            Pos(q, i, tm, out x, out y);
            Fly(q, tm, i, depth, g, x, y);
        }
    }

    static void Fly(AuraCanvas q, double t, int i, int depth, double g, double x, double y)
    {
        if (g < 0.03) return;
        if (depth == 0)
        {
            q.SoftDisc(x, y, 0.9, 0.9, C[2], Math.Min(0.65, g * 0.75));
            q.SoftDisc(x, y, 0.65, 0.65, g > 0.55 ? C[4] : C[3], Math.Min(0.88, g * 1.05));
            q.Glow(x, y, 5.2, C[2], 0.28 * g);
            return;
        }
        // ışıdığı sürece arkada iki parçalı kavisli, yumuşak sönen hareket izi
        if (g > 0.24)
        {
            double mx, my, tx, ty;
            Pos(q, i, t - 0.09, out mx, out my);
            Pos(q, i, t - 0.19, out tx, out ty);
            double ta = (g - 0.24) * 0.44, w = depth == 2 ? 0.46 : 0.30;
            q.Seg(tx, ty, mx, my, w * 0.75, C[2], 0, ta * 0.48);
            q.Seg(mx, my, x, y, w, C[3], ta * 0.48, ta);
        }
        if (depth == 1)
        {
            q.Glow(x, y, 9.0, C[2], 0.38 * g);
            q.Glow(x, y, 3.2, C[4], 0.42 * g);
            q.SoftDisc(x, y, 1.35, 1.35, C[2], 0.52 * g);
            q.SoftDisc(x, y, 0.92, 0.92, g > 0.45 ? C[5] : C[3], Math.Min(1, 0.28 + g * 0.85));
            return;
        }
        // yakın katman: pürüzsüz sıcak altın bokeh hâlesi ve biyolüminesan çekirdek
        q.Glow(x, y, 22, C[2], 0.28 * g);
        q.Glow(x, y, 9.5, C[3], 0.38 * g);
        q.Glow(x, y, 3.8, C[4], 0.44 * g);
        q.SoftDisc(x, y, 2.2, 2.2, C[2], 0.36 * g);
        q.SoftDisc(x, y, 1.55, 1.55, C[4], 0.55 * g);
        q.SoftDisc(x, y, 0.95, 0.95, C[5], Math.Min(1, 0.35 + g * 0.82));
    }
}

// ---------- Karahindiba tohumları ----------
sealed class DandelionFx : AuraEffect
{
    const double D = 16;
    static readonly int[] C = AuraMath.Pal("#6c5234", "#9c845e", "#d8d0be", "#fffdf6");

    // Tohumlar 2-3'lük gevşek kümelerle ağırlıksız süzülür; incecik ipeksi tüyler hem koyu hem açık zeminde okunur
    public override void Draw(AuraCanvas q, double t, int level, int frame)
    {
        t = Begin(t) % D;
        int sd = 57, n = Count(q, 26, level), nl = Bound(0, n);
        const double air = 0.8;                                // sonra zeminde yatar ve söner (~5 sn)
        for (int i = 0; i < nl; i++)
        {
            int g = i / 3;
            double ph = g * 0.618034 + AuraMath.Rand(sd, g, 71) * 0.15 + AuraMath.Rand(sd, i, 72) * 0.06;
            if (!Alive(0, i, n, Fall(D, 1, (int)Math.Floor(t / D + ph)))) continue;
            double u = AuraMath.Wrap(t / D + ph, 1), a = Math.Min(u, air) / air, dur = D * air;
            bool near = AuraMath.Rand(sd, i, 9) < 0.45;
            double vx = (near ? 14 : 11) + AuraMath.Rand(sd, g, 4) * 11, y0 = -12 - AuraMath.Rand(sd, i, 3) * 16;
            double x0 = AuraMath.Rand(sd, g, 1) * q.W - vx * dur * 0.5 + (AuraMath.Rand(sd, i, 2) - 0.5) * 28;
            double w = 0.45 + AuraMath.Rand(sd, i, 5) * 0.55, p0 = AuraMath.Rand(sd, i, 6) * AuraMath.Tau;
            double s = Math.Sin(a * Math.PI), sway = Math.Sin(w * a * dur + p0);
            double x = x0 + vx * a * dur + 10 * s * Math.Sin(0.35 * a * dur + p0);
            double y = y0 + (q.Floor - 1.2 - AuraMath.Rand(sd, i, 10) * 0.8 - y0) * a - 18 * s * Math.Max(0, sway);
            double ang = -0.2 + 0.22 * Math.Cos(w * a * dur + p0), fa = near ? 0.92 : 0.7, sc = (near ? 1.12 : 0.86) + AuraMath.Rand(sd, i, 7) * 0.35;
            double restAng = AuraMath.Rand(sd, i, 8) < 0.5 ? -1.25 : 1.25;
            double landT = AuraMath.Smooth(air - 0.08, air, u);
            ang += (restAng - ang) * landT;
            bool rest = u >= air;
            if (rest)
            {
                double rf = (u - air) / (1 - air);
                fa *= rf < 0.5 ? 1 : 1 - (rf - 0.5) / 0.5;
                if (!Kick(q, Key(0, i, D, 1, (int)Math.Floor(t / D + ph)), ref x, ref y, ref fa)) continue;
            }
            Seed(q, x, y, ang, sc, fa, rest, i);
        }
    }

    // Tohum: sıcak kahve tane, narin sap, tepesinde 11 incecik yarı saydam ipeksi tüy (pappus)
    static void Seed(AuraCanvas q, double x, double y, double ang, double sc, double al, bool rest, int id)
    {
        double ux = Math.Sin(ang), uy = -Math.Cos(ang), lim = q.Floor - 0.4;
        double bx = x - ux * 1.25 * sc, by = y - uy * 1.25 * sc, tx = x + ux * 2.7 * sc, ty = y + uy * 2.7 * sc;
        q.Shade(tx + 0.3, ty + 0.45, 3.1 * sc, (rest ? 0.11 : 0.17) * al);   // açık zeminde ipeksi tacı belirginleştirir, koyu zeminde görünmez
        q.Seg(bx, Math.Min(by, lim), x, Math.Min(y, lim), 0.45 * sc, C[0], 0.9 * al, 0.85 * al);   // tane
        q.Seg(x, y, tx, ty, 0.16 * sc, C[1], 0.76 * al, 0.52 * al);                                // ince sap
        for (int k = 0; k < 11; k++)
        {
            double jit = (AuraMath.Rand(57, id, 20 + k) - 0.5) * 0.14;
            double sp = (k - 5) / 5.0 * 1.45 + jit, ca = Math.Cos(sp), sa = Math.Sin(sp);
            double l = (2.15 + AuraMath.Rand(57, id, 40 + k) * 0.85) * sc;
            double dx = ux * ca - uy * sa, dy = ux * sa + uy * ca;
            double ex = tx + dx * l, ey = Math.Min(lim, ty + dy * l - (rest ? 0 : 0.32 * l * (1 - Math.Abs(sp) * 0.7)));
            q.Seg(tx, ty, ex, ey, 0.18 * sc, C[2], 0.78 * al, 0.14 * al);   // gümüş-fildişi ipeksi tüy
        }
        q.SoftDisc(tx, ty, 0.52 * sc, 0.52 * sc, C[3], 0.72 * al);
        if (!rest) q.Glow(tx, ty, 2.6 * sc, C[3], 0.05 * al);
    }
}

// ---------- Yıldız kayması ----------
sealed class MeteorsFx : AuraEffect
{
    const double D = 30;
    const int S = 91, Max = 36;
    // Seviyeler iç içe: hafifte i % 3 == 0 (12 tane, ~2.5 sn'de bir), ortada i % 3 != 2 (24 tane), yoğunda hepsi (36, saniyede birden çok)
    static readonly int[] C = AuraMath.Pal("#9fd8ff", "#dff3ff", "#ffffff", "#b8ffe0", "#ffdca8");
    static readonly int[] StarCol = AuraMath.Pal("#a9c6ff", "#cfe0ff", "#f4f7ff", "#fff6e4", "#ffe2b8", "#ffc795");   // sıcaktan soğuğa gerçek yıldız renkleri (O-B ... K-M)

    // Gökte gerçek parlaklık dağılımıyla yüzlerce yıldız (çoğu sönük, birkaçı parlak; samanyolu kuşağında sık) + radyanttan dağılan meteorlar (sönen iyonizasyon izi ve kıvılcımlarla)
    public override void Draw(AuraCanvas q, double t, int level, int frame)
    {
        double tm = AuraMath.Wrap(t + 4.76, D), top = q.Floor * 0.62;
        int lv = Math.Max(1, Math.Min(3, level)), ns = Count(q, 260, level);
        for (int i = 0; i < ns; i++)
        {
            double sx = AuraMath.Rand(S, i, 1) * q.W, v = AuraMath.Rand(S, i, 2), sy = Math.Pow(v, 1.25) * top;
            if (i % 5 < 2)                                      // samanyolu: sağ üstten sola inen eğik kuşak
            {
                double off = AuraMath.Rand(S, i, 7) + AuraMath.Rand(S, i, 8) + AuraMath.Rand(S, i, 9) - 1.5;
                sy = top * (0.78 - 0.62 * sx / q.W + off * 0.26);
                if (sy < 0 || sy > top) continue;
            }
            double mag = Math.Pow(AuraMath.Rand(S, i, 5), 9), low = sy / top;                        // parlaklık: her kadirde yıldız sayısı hızla artar
            // hava titremesi: ufka yakın yıldız daha çok ve hızlı kırpışır
            double f1 = 6 + (int)(AuraMath.Rand(S, i, 3) * 14), f2 = 23 + (int)(AuraMath.Rand(S, i, 10) * 30), ph = AuraMath.Rand(S, i, 4) * 6.3;
            double tw = 1 - (0.10 + 0.32 * low) * (0.5 + 0.5 * Math.Sin(AuraMath.Tau * f1 * tm / D + ph)) - (0.05 + 0.22 * low) * (0.5 + 0.5 * Math.Sin(AuraMath.Tau * f2 * tm / D + ph * 3));
            double fade = 1 - AuraMath.Smooth(0.75, 1, low), al = (0.32 + 0.66 * Math.Min(1, mag * 1.6 + 0.35 * AuraMath.Rand(S, i, 6))) * tw * fade;
            int sc = StarCol[(int)(AuraMath.Rand(S, i, 11) * StarCol.Length)];
            double sr = 0.40 + 0.56 * mag;
            q.SoftDisc(sx, sy, sr, sr, sc, Math.Min(0.98, al * 1.3));
            if (mag > 0.45)
            {
                q.Glow(sx, sy, 1.6 + 3.4 * mag, sc, 0.30 * mag * tw * fade);
                q.Disc(sx, sy, 0.20 + 0.16 * mag, 0xffffff, al);
            }
        }
        double rx = q.W * 0.86, ry = -q.Floor * 0.30, far = Math.Sqrt(q.W * q.W + q.Floor * q.Floor);
        for (int i = 0; i < Max; i++)
        {
            if (lv == 1 ? i % 3 != 0 : lv == 2 && i % 3 == 2) continue;
            // aralık düzenli değil: kimi üst üste gelir, kimi bekletir
            double ts = (i + AuraMath.Rand(S, i, 10) * 1.6) / Max * D, dur = 0.32 + AuraMath.Rand(S, i, 11) * 0.6;
            double glow = AuraMath.Rand(S, i, 15) < 0.4 ? 0.35 : 0.8;   // geçişten sonra yerinde sönen iyonizasyon izi
            double age = AuraMath.Wrap(tm - ts, D);
            if (age >= dur + glow) continue;
            double sx = q.W * (0.02 + AuraMath.Rand(S, i, 12) * 0.96), sy = top * (0.02 + AuraMath.Rand(S, i, 13) * 0.55);
            double dx = sx - rx, dy = sy - ry, dl = Math.Sqrt(dx * dx + dy * dy), persp = 0.35 + 0.9 * Math.Min(1, dl / far * 1.3);   // radyanta yakın olan bize doğru gelir: kısa ve yavaş görünür
            if (AuraMath.Rand(S, i, 17) < 0.15) { double ang = 0.35 + 2.4 * AuraMath.Rand(S, i, 18); dx = Math.Cos(ang); dy = Math.Sin(ang); dl = 1; }   // sürüden bağımsız gelen tek tük meteor
            dx /= dl; dy /= dl;
            bool big = AuraMath.Rand(S, i, 15) < 0.14;          // ara sıra parlak, magnezyum yeşil-altın ateş topu
            double lum = big ? 1 : 0.42 + 0.52 * Math.Pow(AuraMath.Rand(S, i, 16), 1.8), v = (210 + AuraMath.Rand(S, i, 14) * 170) * persp;   // çoğu sönük ve ince
            double tEnd = Math.Min(age, dur), p = tEnd / dur, x = sx + dx * v * tEnd, y = sy + dy * v * tEnd;
            double skyFade = AuraMath.Clamp((top * 1.05 - y) / (top * 0.2));
            if (skyFade <= 0.005) continue;
            // iz: yalnız geçtiği yol kadar uzar; sönünce yerinde incelip erir, yüksek rüzgârla hafifçe kayar
            double wakeFade = age <= dur ? 1.0 : Math.Pow(Math.Max(0, 1.0 - (age - dur) / glow), 1.8), path = v * tEnd, drift = age > dur ? (age - dur) * 2.5 : 0;
            double wake = (big ? 0.34 : 0.17) * lum * skyFade * AuraMath.Smooth(0.10, 0.5, p) * wakeFade, wakeLen = Math.Min(path, (big ? 110 : 60) * persp);
            if (wake > 0.004) q.Seg(x + drift, y, x - dx * wakeLen + drift, y - dy * wakeLen, big ? 1.3 : 0.7, big ? C[3] : C[0], wake, 0);
            if (age >= dur) continue;
            double b = Math.Pow(Math.Sin(Math.PI * Math.Pow(p, big ? 1.7 : 1.15)), 0.7) * skyFade * lum;   // yanış sona doğru parlar, sonra birden söner
            if (b <= 0.01) continue;
            double mLen = Math.Min(path, (big ? 130 : 46 + 58 * lum) * persp);
            q.Seg(x, y, x - dx * mLen, y - dy * mLen, big ? 1.5 : 0.8, big ? C[3] : C[0], 0.34 * b, 0);
            q.Seg(x, y, x - dx * mLen * 0.6, y - dy * mLen * 0.6, big ? 0.72 : 0.34, C[1], b, 0);
            q.Disc(x, y, big ? 0.8 : 0.26 + 0.22 * lum, C[2], b);
            q.Glow(x, y, big ? 9 : 2.6 + 2.4 * lum, big ? C[3] : C[0], (big ? 0.5 : 0.30) * b);
            if (big && p > 0.35 && p < 0.92)
                for (int sp = 0; sp < 4; sp++)                  // ateş topundan geride kalan sıcak parçacıklar
                {
                    double lag = 0.05 + sp * 0.045 + AuraMath.Rand(S, i, 20 + sp) * 0.04, off = (AuraMath.Rand(S, i, 30 + sp) - 0.5) * 4.5 * (p - 0.2);
                    double px = x - dx * v * lag - dy * off, py = y - dy * v * lag + dx * off;
                    if (py >= 0 && py < q.Floor - 4) q.SoftDisc(px, py, 0.45, 0.45, C[4], 0.8 * b * (1 - sp * 0.2));
                }
        }
    }
}

// ---------- Göçmen kuşlar ----------
// Ara sıra bir sürü ekranı bir uçtan öbürüne geçer; her geçişte tür, yön, yükseklik ve uzaklık değişir.
// Kuş üç boyutlu düşünülür: iki parçalı kanat (kol ve el) gövdenin iki yanında çırpar, hafif alttan bakan göze izdüşürülür; uzak kanat gövdenin arkasında, yakın kanat önünde kalır
sealed class BirdsFx : AuraEffect
{
    const int S = 117;
    static readonly double[] Period = { 60, 36, 20 };          // iki sürü arası (sn): hafif, orta, yoğun
    static readonly double[] Crowd = { 0.6, 0.85, 1.15 };

    // Boylar kanat açıklığının yarısına (Span) oranlıdır
    sealed class Kind
    {
        public double Span, Chord, Neck, Head, Beak, Legs, Tail, Fork, Body, Flap, Amp, Cross, Gap, Tip;
        public int N, Shape;                                    // Shape 0: V, 1: dağınık/süzülen, 2: tek sıra, 3: hızlı dağınık, 4: bulut (sığırcık)
        public bool Glide;
        public int CBody, CBelly, CNeck, CIn, COut, CBill, CLeg;
    }
    static readonly Kind[] Kinds = {
        // yaban kazı
        new Kind { Span = 11.5, Chord = 0.30, Neck = 0.42, Head = 0.075, Beak = 0.10, Tail = 0.16, Body = 0.155, Flap = 2.9, Amp = 0.62, Cross = 24, Gap = 13, Tip = 0.55, N = 17, Shape = 0,
            CBody = 0x8a7866, CBelly = 0xd8cdbd, CNeck = 0x5d4f43, CIn = 0x9d8d7c, COut = 0x4a4039, CBill = 0xe08a3c },
        // leylek: ak gövde, kara uçma tüyleri, geride uzanan kırmızı bacaklar; çoğunlukla süzülür
        new Kind { Span = 14, Chord = 0.34, Neck = 0.40, Head = 0.07, Beak = 0.22, Legs = 0.42, Tail = 0.14, Body = 0.135, Flap = 1.8, Amp = 0.52, Cross = 30, Gap = 21, Tip = 0.8, N = 13, Shape = 1, Glide = true,
            CBody = 0xe2ddd2, CBelly = 0xbdb8ae, CNeck = 0xdcd7cc, CIn = 0xe6e2d8, COut = 0x23232a, CBill = 0xd8432c, CLeg = 0xc84a34 },
        // flamingo: uzun boyun ve bacak, mercan kanat örtüsü, kara uçlar; tek sıra uçar
        new Kind { Span = 11.5, Chord = 0.27, Neck = 0.78, Head = 0.07, Beak = 0.10, Legs = 0.78, Tail = 0.10, Body = 0.125, Flap = 2.8, Amp = 0.58, Cross = 25, Gap = 15, Tip = 0.6, N = 14, Shape = 2,
            CBody = 0xf6c9c6, CBelly = 0xf2dcd6, CNeck = 0xf7d3cf, CIn = 0xf0707a, COut = 0x2b2126, CBill = 0x3a2c30, CLeg = 0xe58a92 },
        // kırlangıç: dar, sivri kanat ve çatal kuyruk; hızlı, kısa süzülüşlü
        new Kind { Span = 5.4, Chord = 0.27, Neck = 0.10, Head = 0.12, Beak = 0.06, Tail = 0.55, Fork = 0.30, Body = 0.17, Flap = 5.2, Amp = 0.75, Cross = 14, Gap = 17, Tip = 0.2, N = 24, Shape = 3, Glide = true,
            CBody = 0x3f5c98, CBelly = 0xe9dfd2, CNeck = 0x8c3b2a, CIn = 0x4c69a6, COut = 0x2f4172, CBill = 0x20222a },
        // sığırcık: yüzlercesi birlikte kıvrılıp açılan bir bulut
        new Kind { Span = 2.5, Chord = 0.42, Neck = 0.12, Head = 0.13, Beak = 0.12, Tail = 0.28, Body = 0.22, Flap = 7, Amp = 0.7, Cross = 20, Gap = 0, Tip = 0.25, N = 190, Shape = 4,
            CBody = 0x5a5768, CBelly = 0x77728a, CNeck = 0x5a5768, CIn = 0x6c687c, COut = 0x4b4859, CBill = 0xb59a58 }
    };

    readonly double[] poly = new double[20];

    public override void Draw(AuraCanvas q, double t, int level, int frame)
    {
        int li = Math.Max(0, Math.Min(2, level - 1));
        double P = Period[li];
        long k = (long)Math.Floor((t + 7) / P);
        for (long j = k - 1; j <= k; j++) if (j >= 0) Flock(q, t, t + 7 - j * P, (int)(j % 100000), li);   // en uzun geçiş (~33 sn) en kısa aralıktan uzun olabilir: önceki sürü de çizilir
    }

    void Flock(AuraCanvas q, double t, double age, int f, int li)
    {
        // İlk sürü kaz; sonrakiler art arda aynı tür olmasın diye sırayla karışık ilerler
        Kind b = Kinds[(f * 2 + (f / 5)) % Kinds.Length];
        age -= AuraMath.Rand(S, f, 1) * 1.5;
        double near = 0.72 + 0.5 * AuraMath.Rand(S, f, 2), sp = b.Span * near;
        int n = Math.Max(3, (int)(b.N * Crowd[li] * (0.8 + 0.4 * AuraMath.Rand(S, f, 3)) * (b.Shape == 4 ? Math.Min(1.4, 0.4 + q.W / 640.0 * 0.6) : 1)));
        double tail = b.Shape == 0 ? (n / 2 + 1) * b.Gap * 0.95 : b.Shape == 2 ? n * b.Gap * 0.95 : b.Shape == 4 ? 60 : Math.Sqrt(n) * b.Gap * 1.7;
        tail *= near;
        double cross = b.Cross * (0.9 + 0.2 * AuraMath.Rand(S, f, 4)) / (0.6 + 0.4 * near), speed = (q.W + sp * 2) / cross;
        double lead = -sp + speed * age;
        if (age < 0 || lead - tail > q.W + sp * 3) return;
        int dir = AuraMath.Rand(S, f, 25) < 0.5 ? 1 : -1;
        double y0 = q.Floor * (0.14 + 0.34 * AuraMath.Rand(S, f, 6)), climb = (AuraMath.Rand(S, f, 7) - 0.5) * q.Floor * 0.16;
        double elev = 0.34 + 0.22 * AuraMath.Rand(S, f, 8);     // bakış açısının sinüsü: kanatların ne kadar açık göründüğü
        double low = q.Floor * 0.78;
        for (int i = n - 1; i >= 0; i--)
        {
            double r1 = AuraMath.Rand(S + f, i, 11), r2 = AuraMath.Rand(S + f, i, 12), r3 = AuraMath.Rand(S + f, i, 13), r4 = AuraMath.Rand(S + f, i, 14);
            double back, side, sc = near;
            switch (b.Shape)
            {
                case 0:                                         // V: iki kol, biri biraz uzun; aralıklar milimetrik değil
                {
                    int arm = r4 < 0.04 ? 0 : i % 5 == 4 ? 1 : i & 1, rank = (i + 1) / 2;
                    back = rank * b.Gap * 0.88 * (1 + 0.10 * (r1 - 0.5)); side = (arm == 0 ? -1 : 1) * rank * b.Gap * 0.72 * (1 + 0.12 * (r2 - 0.5));
                    break;
                }
                case 2: back = i * b.Gap * 0.9 * (1 + 0.05 * (r1 - 0.5)); side = 5 * Math.Sin(i * 0.5 + t * 0.5) + (r2 - 0.5) * 3; break;
                case 4:
                {
                    // küre içindeki sabit yerler yavaşça döner, uzar ve bükülür: sürü tek bir gövde gibi kıvrılır
                    double u = r1 * AuraMath.Tau, v = r2 * 2 - 1, rr = Math.Pow(r3, 0.42), cs = Math.Sqrt(1 - v * v);
                    double px = rr * cs * Math.Cos(u + t * 0.33), pz = rr * cs * Math.Sin(u + t * 0.33), py = rr * v;
                    double bend = Math.Sin(t * 0.55 + f) * 0.55;
                    back = 45 - 58 * (1 + 0.28 * Math.Sin(t * 0.43 + f)) * px; side = 24 * (1 - 0.35 * Math.Sin(t * 0.43 + f)) * py / 0.45 + 26 * bend * Math.Sin(px * 2.6 + t * 0.7) / 0.45;
                    sc *= 1 + 0.25 * pz;
                    break;
                }
                default: back = Math.Sqrt(n) * b.Gap * 1.5 * r1; side = (r2 - 0.5) * Math.Sqrt(n) * b.Gap * 1.5; break;
            }
            // küçük kişisel sapmalar: sıra bozulmadan yerinden oynar
            double w1 = Math.Sin(t * (0.35 + 0.3 * r3) + r1 * 6.3), w2 = Math.Sin(t * (0.5 + 0.4 * r4) + r2 * 6.3), loose = b.Shape == 3 ? 9 : b.Shape == 1 ? 5 : 1.4;
            double along = lead - (back + w1 * loose) * near;
            double xs = dir > 0 ? along : q.W - along;
            if (xs < -sp * 1.6 || xs > q.W + sp * 1.6) continue;
            double prog = AuraMath.Clamp(along / q.W);
            double y = y0 + climb * prog + 5 * Math.Sin(age * 0.33 + f) + (side * 0.45 + w2 * loose * 0.6) * near;
            if (y > low) y = low;
            // çırpış: V'de öndeki kuşun ardından gecikmeyle dalga gibi geçer; süzülen türler birkaç çırpıp kanat açık kayar
            double hz = b.Flap * (0.93 + 0.14 * r4), ph = t * hz * AuraMath.Tau + (b.Shape == 0 || b.Shape == 2 ? -i * 0.55 : r3 * 6.3), power = 1;
            if (b.Glide)
            {
                double cyc = AuraMath.Wrap(t / (b.Shape == 1 ? 6.5 : 1.7) + r1, 1);
                power = AuraMath.Smooth(0, 0.07, cyc) * (1 - AuraMath.Smooth(b.Shape == 1 ? 0.30 : 0.55, b.Shape == 1 ? 0.42 : 0.68, cyc));
            }
            double lift = Math.Sin(ph) * b.Amp * power + 0.12, hand = Math.Sin(ph - 0.85) * b.Amp * 1.25 * power + 0.16;
            y -= Math.Cos(ph) * sp * 0.045 * power;             // aşağı vuruşta gövde hafif yükselir
            Bird(q, b, xs, y, b.Span * sc, dir, lift, hand, elev, (climb * -0.0008 + w2 * 0.05) * dir);
        }
    }

    // x ileri (uçuş yönü), yan açıklık z; göz hafif alttan bakar
    void Bird(AuraCanvas q, Kind b, double x, double y, double s, int dir, double lift, double hand, double elev, double tilt)
    {
        double ct = Math.Cos(tilt), st = Math.Sin(tilt);
        bool tiny = s < 4;
        Wing(q, b, x, y, s, dir, lift, hand, -elev, ct, st, 0.82, tiny);
        // gövde: gaganın ucundan kuyruğa iğ biçimi, alt yanı açık
        double bl = 0.36 * s, bh = b.Body * s * 0.66;
        if (b.Legs > 0) q.Seg(X(x, -bl * 0.7, 0, dir, ct, st), Y(y, -bl * 0.7, 0, ct, st), X(x, -bl - b.Legs * s, 0.02 * s, dir, ct, st), Y(y, -bl - b.Legs * s, 0.02 * s, ct, st), 0.028 * s, b.CLeg, 1, 0.95);
        Set(0, x, y, bl, -bh * 0.25, dir, ct, st); Set(1, x, y, bl * 0.45, -bh, dir, ct, st); Set(2, x, y, -bl * 0.45, -bh * 0.75, dir, ct, st);
        Set(3, x, y, -bl - b.Tail * s, -bh * (b.Fork > 0 ? 0.7 : 0.35), dir, ct, st);
        if (b.Fork > 0) Set(4, x, y, -bl - (b.Tail - b.Fork) * s, 0, dir, ct, st); else Set(4, x, y, -bl - b.Tail * s, bh * 0.1, dir, ct, st);
        Set(5, x, y, -bl - b.Tail * s * (b.Fork > 0 ? 0.92 : 0.96), bh * (b.Fork > 0 ? 0.75 : 0.45), dir, ct, st); Set(6, x, y, -bl * 0.4, bh * 0.85, dir, ct, st); Set(7, x, y, bl * 0.5, bh * 0.95, dir, ct, st); Set(8, x, y, bl, bh * 0.45, dir, ct, st);
        q.Poly(poly, 9, b.CBody, 1);
        if (!tiny) q.Seg(X(x, bl * 0.55, bh * 0.45, dir, ct, st), Y(y, bl * 0.55, bh * 0.45, ct, st), X(x, -bl * 0.55, bh * 0.4, dir, ct, st), Y(y, -bl * 0.55, bh * 0.4, ct, st), bh * 0.75, b.CBelly, 0.85, 0.6);
        // boyun ve baş
        double nx = bl * 0.85 + b.Neck * s, ny = -bh * 0.2 - b.Neck * s * 0.05;
        q.Seg(X(x, bl * 0.7, 0, dir, ct, st), Y(y, bl * 0.7, 0, ct, st), X(x, nx, ny, dir, ct, st), Y(y, nx, ny, ct, st), Math.Max(b.Head * 0.85, bh / s * 0.8) * s, b.CNeck, 1, 1);
        if (!tiny)
        {
            q.Seg(X(x, nx, ny, dir, ct, st), Y(y, nx, ny, ct, st), X(x, nx + b.Beak * s, ny + b.Beak * s * 0.16, dir, ct, st), Y(y, nx + b.Beak * s, ny + b.Beak * s * 0.16, ct, st), 0.035 * s, b.CBill, 1, 1);
            q.Disc(X(x, nx, ny, dir, ct, st), Y(y, nx, ny, ct, st), b.Head * s * 0.62, b.CNeck, 1);
        }
        Wing(q, b, x, y, s, dir, lift, hand, elev, ct, st, 1, tiny);
    }

    static double X(double x, double a, double b, int dir, double ct, double st) { return x + dir * (a * ct - b * st); }
    static double Y(double y, double a, double b, double ct, double st) { return y + a * st + b * ct; }
    void Set(int i, double x, double y, double a, double b, int dir, double ct, double st) { poly[i * 2] = X(x, a, b, dir, ct, st); poly[i * 2 + 1] = Y(y, a, b, ct, st); }

    // side: yakın kanatta +, uzak kanatta - bakış sinüsü; light: uzak kanat biraz gölgede
    void Wing(AuraCanvas q, Kind b, double x, double y, double s, int dir, double lift, double hand, double side, double ct, double st, double light, bool tiny)
    {
        double arm = 0.46 * s, rest = 0.54 * s, ch = b.Chord * 1.3 * s, root = 0.12 * s, yaw = side > 0 ? -0.30 : 0.30;   // yaw: kuş tam yandan değil, biraz önden görülür; kanatlar birbirinin üstüne binmez
        double ey = -Math.Sin(lift) * arm + Math.Cos(lift) * arm * side, ex = root + 0.05 * s + yaw * arm * Math.Cos(lift);
        double ty = ey - Math.Sin(hand) * rest + Math.Cos(hand) * rest * side, tx = ex - (0.16 + (0.55 - b.Tip) * 0.25) * s + yaw * rest * Math.Cos(hand);
        int cin = light < 1 ? AuraMath.Mix(b.CIn, 0x1c2230, 1 - light) : b.CIn, cout = light < 1 ? AuraMath.Mix(b.COut, 0x1c2230, (1 - light) * 0.6) : b.COut;
        // el (uçma tüyleri)
        Set(0, x, y, ex, ey, dir, ct, st); Set(1, x, y, ex - 0.03 * s, ey + (ty - ey) * 0.45, dir, ct, st); Set(2, x, y, tx + ch * b.Tip * 0.35, ty, dir, ct, st);
        Set(3, x, y, tx - ch * b.Tip * 0.45, ty - (ty - ey) * 0.06, dir, ct, st); Set(4, x, y, ex - ch * 0.88, ey + (ty - ey) * 0.42, dir, ct, st); Set(5, x, y, ex - ch, ey, dir, ct, st);
        q.Poly(poly, 6, cout, 1);
        // kol: örtü tüyleri açık, arka kenarda uçma tüyü şeridi
        double mid = tiny ? 1 : 0.62;
        Set(0, x, y, root, 0, dir, ct, st); Set(1, x, y, ex, ey, dir, ct, st);
        if (!tiny)
        {
            Set(2, x, y, ex - ch, ey, dir, ct, st); Set(3, x, y, root - ch * 1.08, 0, dir, ct, st);
            q.Poly(poly, 4, cout, 1);
        }
        Set(2, x, y, ex - ch * mid, ey + (ty - ey) * (tiny ? 0 : 0.10), dir, ct, st); Set(3, x, y, root - ch * 1.05 * mid, 0, dir, ct, st);
        q.Poly(poly, 4, cin, 1);
    }
}

// ---------- Sabun köpükleri ----------
// Zar gerçek bir sabun filmi gibi renklenir: kalınlık yukarıdan aşağı artar (sıvı süzülür), girişim renkleri kenarda belirginleşir; ortası neredeyse saydamdır.
// Aşağıda belirip esintiyle yükselir, şeklini hafifçe bozarak salınır, sonunda patlayıp birkaç damlaya dağılır; imleç değerse hemen patlar
sealed class BubblesFx : AuraEffect
{
    const double D = 30;
    const int S = 143;
    public override bool UsesMouse { get { return true; } }
    readonly Dictionary<long, double[]> popped = new Dictionary<long, double[]>();   // imleçle patlayanlar: köpük anahtarı -> x, y, an, damlaların savrulma yönü x, y
    double lastReal = double.NaN;
    double lastX = double.NaN, lastY;                          // imlecin önceki karedeki yeri: hızlı geçişte arada kalan köpükler de patlar
    static readonly int[] Film = MakeFilm();
    // İnce film girişimi: üç dalga boyu için sin²(2πnd/λ); d 0..900 nm, açık zeminde de görünsün diye renk doygun tutulur
    static int[] MakeFilm()
    {
        var f = new int[256];
        for (int i = 0; i < 256; i++)
        {
            double d = 90 + i / 255.0 * 760, r = Math.Pow(Math.Sin(AuraMath.Tau * 1.33 * d / 640), 2), g = Math.Pow(Math.Sin(AuraMath.Tau * 1.33 * d / 535), 2), b = Math.Pow(Math.Sin(AuraMath.Tau * 1.33 * d / 450), 2);
            f[i] = ((int)(70 + 185 * r) << 16) | ((int)(70 + 185 * g) << 8) | (int)(80 + 175 * b);
        }
        return f;
    }

    public override void Draw(AuraCanvas q, double t, int level, int frame)
    {
        double real = t;
        t = Begin(t) % D;
        int n = Math.Max(3, Count(q, 13, level)), nb = Bound(0, n);
        bool mouse = !double.IsNaN(q.MouseX), moving = mouse && !double.IsNaN(lastX) && (q.MouseVX != 0 || q.MouseVY != 0);   // hız 0: imleç durdu ya da ekrana yeni girdi, önceki yeri geçersiz
        double ax = moving ? lastX : q.MouseX, ay = moving ? lastY : q.MouseY;
        lastX = q.MouseX; lastY = q.MouseY;
        if (popped.Count > 300)
        {
            var old = new List<long>();
            foreach (KeyValuePair<long, double[]> kv in popped) if (real - kv.Value[2] > D) old.Add(kv.Key);
            foreach (long key in old) popped.Remove(key);
        }
        for (int i = 0; i < nb; i++)
        {
            int m, k; double u;
            Trip(t, D, i, S, 2, 3, out m, out k, out u);
            if (!Alive(0, i, n, Fall(D, m, k))) continue;
            int id = i * 8 + k % m;                        // döngü başa dönerken k = m ile 0 aynı köpüktür
            double r = 3.2 + 10.5 * Math.Pow(AuraMath.Rand(S, id, 1), 2.2), life = 0.72 + 0.26 * AuraMath.Rand(S, id, 2), secs = u * D / m / Slow;
            // büyük köpük ağırdır, yavaş yükselir; esinti hepsini aynı yöne taşır
            double rise = (q.Floor * (0.55 + 0.5 * AuraMath.Rand(S, id, 3))) * Math.Pow(Math.Min(u, life), 0.92) * (1.12 - r / 60);
            double breeze = 14 * Math.Sin(AuraMath.Tau * real / 37 + 1) + 6 * Math.Sin(AuraMath.Tau * real / 13);
            double x = AuraMath.Rand(S, id, 4) * (q.W + 40) - 20 + (AuraMath.Rand(S, id, 5) - 0.4) * 70 * u + breeze * u + (2 + r * 0.35) * Math.Sin(secs * (0.7 + 0.5 * AuraMath.Rand(S, id, 6)) + i);
            double y = q.Floor - r - 4 - q.Floor * 0.42 * AuraMath.Rand(S, id, 7) - rise;
            if (y < -r) continue;
            double born = AuraMath.Smooth(0, 0.05, u), popAge = (u - life) * D / m / Slow;
            long fall = Key(0, i, D, m, k);
            double[] hit;
            if (!popped.TryGetValue(fall, out hit) && mouse && popAge <= 0)
            {
                double px, py;                          // köpüğe en yakın imleç noktası
                Nearest(ax, ay, q.MouseX, q.MouseY, x, y, out px, out py);
                double dx = x - px, dy = y - py, dist = Math.Sqrt(dx * dx + dy * dy);
                if (dist <= r * (0.35 + 0.65 * born) + 0.7) { popped[fall] = hit = new[] { x, y, real, dx / Math.Max(dist, r), dy / Math.Max(dist, r) }; Heard(q, x); }
            }
            if (hit != null) { if (real - hit[2] < 0.5) Pop(q, hit[0], hit[1], r, real - hit[2], id, hit[3], hit[4]); }
            else if (popAge <= 0) Bubble(q, x, y, r * (0.35 + 0.65 * born), born, secs, i);
            else if (popAge < 0.5) { if (popAge <= real - lastReal) Heard(q, x); Pop(q, x, y, r, popAge, id, 0, 0); }
        }
        lastReal = real;
    }
    void Heard(AuraCanvas q, double x) { Pops++; PopPan = (x / q.W * 2 - 1) * 0.7; }

    // Zar dokunulan yerden yırtılıp karşı yana doğru toplanır: damlaların çoğu (ox, oy) yönüne savrulur
    static void Pop(AuraCanvas q, double x, double y, double r, double age, int id, double ox, double oy)
    {
        if (age < 0.07) q.Ring(x, y, r * (1 + age * 2.5), r * (1 + age * 2.5), 0.4, 0xffffff, 0.55 * (1 - age / 0.07));
        int n = 6 + (int)(r * 0.7);
        for (int j = 0; j < n; j++)
        {
            double a = AuraMath.Tau * (j + AuraMath.Rand(S, id, 20 + j)) / n, v = 16 + 30 * AuraMath.Rand(S, id, 50 + j), go = v * (1 - Math.Exp(-6 * age)) / 6;
            double push = 0.9 * go, px = x + Math.Cos(a) * (r + go) + ox * push, py = y + Math.Sin(a) * (r + go) + oy * push + 60 * age * age;
            if (py < q.Floor) q.SoftDisc(px, py, 0.55, 0.55, 0xeaf6ff, 0.8 * (1 - age / 0.5));
        }
    }

    static void Bubble(AuraCanvas q, double lx, double ly, double lr, double alpha, double t, int seed)
    {
        double wob = 0.045 * Math.Sin(t * 5.1 + seed) * Math.Exp(-t * 0.35) + 0.014 * Math.Sin(t * 2.3 + seed * 2);   // ilk anda titrer, sonra yatışır
        double x = lx * q.K, y = ly * q.K, rx = lr * q.K * (1 + wob), ry = lr * q.K * (1 - wob);
        int x0 = Math.Max(0, (int)(x - rx - 1)), x1 = Math.Min(q.PW - 1, (int)(x + rx + 1)), y0 = Math.Max(0, (int)(y - ry - 1)), y1 = Math.Min(q.PH - 1, (int)(y + ry + 1));
        double edge = 1.0 / Math.Max(2, Math.Min(rx, ry)), ph = seed * 1.7;
        for (int py = y0; py <= y1; py++)
        {
            double v = (py + 0.5 - y) / ry;
            for (int px = x0; px <= x1; px++)
            {
                double u = (px + 0.5 - x) / rx, d2 = u * u + v * v;
                if (d2 >= 1 + edge * 2) continue;
                double d = Math.Sqrt(d2), cov = AuraMath.Clamp((1 - d) / edge + 0.5);
                if (cov <= 0) continue;
                double cz = Math.Sqrt(Math.Max(0, 1 - d2)), fres = Math.Pow(1 - cz, 2.6);          // kenara doğru yansıma artar
                double swirl = 0.10 * Math.Sin(u * 3.1 + v * 2.2 + t * 0.6 + ph) + 0.07 * Math.Sin(u * 5.3 - v * 4.1 - t * 0.45 + ph * 2);
                double thick = 0.40 + 0.24 * v + swirl - 0.16 * (1 - cz);
                int c = Film[(int)(AuraMath.Clamp(thick) * 255)];
                double a = 0.035 + 0.78 * fres;
                // pencere yansıması: sol üstte eğri parlak dörtgen, sağ altta içten gelen soluk eşi
                double hu = u + 0.46, hv = v + 0.50, h = 1 - (hu * hu * 14 + hv * hv * 26 + hu * hv * -22);
                double hu2 = u - 0.48, hv2 = v - 0.52, h2 = 1 - (hu2 * hu2 * 26 + hv2 * hv2 * 40 + hu2 * hv2 * -38);
                double shine = Math.Max(AuraMath.Smooth(0, 0.35, h) * 0.85, AuraMath.Smooth(0, 0.8, h2) * 0.34);
                if (shine > 0.01) { c = AuraMath.Mix(c, 0xffffff, shine); a = Math.Max(a, shine); }
                q.BlendI(px, py, c, (int)(255 * a * cov * alpha));
            }
        }
    }
}

// ---------- Kelebekler ----------
// Kanatlar gövde ekseni çevresinde açılıp kapanır: kanadın yana uzanan payı açının kosinüsüyle kısalır, kapanınca alt yüzü görünür. Uçuş düz değildir; birkaç çırpış, kısa süzülüş, ani yön değişimi
sealed class ButterfliesFx : AuraEffect
{
    const double D = 48;
    const int S = 171;
    // kanat üstü, dip, kenar, benek, alt yüz
    static readonly int[][] Coats = {
        AuraMath.Pal("#ee8a22", "#b9560f", "#1f1512", "#fff4e0", "#dca564"),   // kral kelebeği
        AuraMath.Pal("#3f8fe8", "#2a5fc4", "#10182c", "#d8efff", "#8f8272"),   // mavi morfo
        AuraMath.Pal("#f4e27a", "#e3c23f", "#b08a2c", "#f09a3c", "#e8e2a0"),   // limon kelebeği
        AuraMath.Pal("#f5f2ea", "#d9d8d2", "#4a4a50", "#3a3a40", "#e4e6c8"),   // lahana kelebeği
        AuraMath.Pal("#d8452e", "#7d2a1c", "#1d1518", "#f7efe6", "#6b5448") };  // atalanta
    // sağ kanadın çizgisi: (yana, ileri), gövdeden ölçülür; kanat boyu 1
    static readonly double[] Fore = { 0.02, 0.10, 0.34, 0.44, 0.74, 0.72, 0.98, 0.78, 1.00, 0.62, 0.86, 0.36, 0.78, 0.10, 0.44, -0.04, 0.03, -0.06 };
    static readonly double[] Hind = { 0.03, 0.02, 0.42, 0.02, 0.72, -0.10, 0.76, -0.34, 0.62, -0.58, 0.42, -0.68, 0.24, -0.62, 0.08, -0.30 };
    readonly double[] poly = new double[20];
    double[] shown = new double[0];
    double prev = double.NaN;

    static void Place(AuraCanvas q, int i, double t, out double x, out double y)
    {
        double p = t / D, rx = 0.9 + AuraMath.Rand(S, i, 3) * 0.7, ry = 1.0 + AuraMath.Rand(S, i, 4) * 0.8;
        x = q.W * (0.5 + 0.62 * AuraMath.LoopNoise(p + AuraMath.Rand(S, i, 1), rx, S + i * 3)) + 13 * AuraMath.LoopNoise(p + 0.3, 6.5, S + 700 + i);
        y = q.Floor * (0.48 + 0.42 * AuraMath.LoopNoise(p + AuraMath.Rand(S, i, 2), ry, S + 300 + i * 3)) + 9 * AuraMath.LoopNoise(p + 0.7, 8.5, S + 900 + i);
    }

    public override void Draw(AuraCanvas q, double t, int level, int frame)
    {
        double dt = double.IsNaN(prev) ? 10 : Math.Max(0, Math.Min(0.2, t - prev));
        prev = t;
        t = t % D;
        int n = Count(q, 5.5, level), all = Math.Max(n, shown.Length);
        if (shown.Length < all) Array.Resize(ref shown, all);
        for (int i = 0; i < all; i++)
        {
            // seviye değişince bir anda belirip kaybolmaz
            shown[i] = i < n ? Math.Min(1, shown[i] + dt * 0.8) : Math.Max(0, shown[i] - dt * 0.8);
            if (shown[i] <= 0) continue;
            double x, y, x1, y1;
            Place(q, i, t, out x, out y); Place(q, i, t + 0.35, out x1, out y1);
            double vx = x1 - x, vy = y1 - y, head = Math.Atan2(vx, -vy);     // 0: yukarı
            // yana ve yukarı uçarken gövde uçuş yönüne tam dönmez, biraz dik durur
            head = Math.Atan2(Math.Sin(head), Math.Cos(head) + 0.55);
            double cyc = AuraMath.Wrap(t / (D / Math.Round(D / (1.6 + 1.2 * AuraMath.Rand(S, i, 5)))) + AuraMath.Rand(S, i, 6), 1);
            double flap = 1 - AuraMath.Smooth(0.68, 0.76, cyc) * (1 - AuraMath.Smooth(0.94, 1.0, cyc));
            double beat = Math.Sin(AuraMath.Tau * t * Math.Round(D * (5.2 + 1.6 * AuraMath.Rand(S, i, 7))) / D);
            double open = 0.30 + 0.92 * beat * flap;            // radyan: + yukarı, - aşağı
            double s = 7.2 + 4.2 * AuraMath.Rand(S, i, 8);
            y -= beat * flap * -1.6;
            y = Math.Max(s, Math.Min(q.Floor - s * 1.3, y));
            Fly(q, Coats[(int)(AuraMath.Rand(S, i, 9) * Coats.Length)], x, y, s, head, open, shown[i]);
        }
    }

    void Shape(double[] w, double x, double y, double s, double ch, double sh, int side, double open, double grow)
    {
        // kanat noktası üç boyutta: yana cos, yukarı (bakışa ve ekranın üstüne doğru) sin
        double co = Math.Cos(open), si = Math.Sin(open) * 0.42;
        double cx = side * 0.45, cy = w == Fore ? 0.30 : -0.28;
        for (int j = 0; j < w.Length / 2; j++)
        {
            double a = side * w[j * 2], f = w[j * 2 + 1], z = w[j * 2] * si;
            a = cx + (a - cx) * grow; f = cy + (f - cy) * grow;
            double px = a * co * s, py = -f * s * 0.92;
            poly[j * 2] = x + px * ch - py * sh; poly[j * 2 + 1] = y + px * sh + py * ch - z * s;
        }
    }

    void Fly(AuraCanvas q, int[] c, double x, double y, double s, double head, double open, double alpha)
    {
        double ch = Math.Cos(head), sh = Math.Sin(head);
        // yukarı kapanan kanadın alt yüzü görünür; ışık açıyla değişir
        double under = AuraMath.Smooth(0.75, 1.15, open), lit = 0.10 * Math.Sin(open * 1.4);
        for (int side = -1; side <= 1; side += 2)
            for (int part = 0; part < 2; part++)
            {
                double[] w = part == 0 ? Hind : Fore;
                int n = w.Length / 2, top = AuraMath.Mix(part == 0 ? AuraMath.Mix(c[0], c[1], 0.25) : c[0], c[4], under * 0.8);
                top = lit > 0 ? AuraMath.Mix(top, 0xffffff, lit) : AuraMath.Mix(top, 0x000000, -lit * 1.6);
                Shape(w, x, y, s, ch, sh, side, open, 1); q.Poly(poly, n, c[2], alpha);
                Shape(w, x, y, s, ch, sh, side, open, 0.80); q.Poly(poly, n, top, alpha);
                Shape(w, x, y, s, ch, sh, side, open, 1);
                // damarlar dipten kenara; kenarda ak benekler
                double rx = x, ry = y - (part == 0 ? 0 : 0);
                for (int j = 2; j < n - 1; j++)
                {
                    double ex = poly[j * 2], ey = poly[j * 2 + 1];
                    q.Seg(rx + (ex - rx) * 0.18, ry + (ey - ry) * 0.18, ex, ey, 0.10, c[2], 0.55 * alpha * (1 - under * 0.5), 0.8 * alpha);
                    double mx = (ex + poly[j * 2 + 2]) / 2, my = (ey + poly[j * 2 + 3]) / 2;
                    if (j < n - 2) q.SoftDisc(rx + (mx - rx) * 0.90, ry + (my - ry) * 0.90, s * 0.055, s * 0.055, c[3], alpha);
                }
                // dipteki koyu gölge
                q.SoftDisc(x + side * 0.12 * s * Math.Cos(open) * ch, y + side * 0.12 * s * Math.Cos(open) * sh, s * 0.26, s * 0.26, c[1], 0.45 * alpha);
            }
        // gövde: karın, göğüs, baş ve duyargalar
        double fx = sh, fy = -ch;
        q.Seg(x + fx * s * 0.10, y + fy * s * 0.10, x - fx * s * 0.46, y - fy * s * 0.46, s * 0.075, 0x2a211d, alpha, alpha);
        q.Seg(x + fx * s * 0.22, y + fy * s * 0.22, x - fx * s * 0.08, y - fy * s * 0.08, s * 0.13, 0x3a2e28, alpha, alpha);
        q.Disc(x + fx * s * 0.28, y + fy * s * 0.28, s * 0.065, 0x231b18, alpha);
        for (int side = -1; side <= 1; side += 2)
        {
            double ax = x + fx * s * 0.62 + side * ch * s * 0.20, ay = y + fy * s * 0.62 + side * sh * s * 0.20;
            q.Seg(x + fx * s * 0.30, y + fy * s * 0.30, ax, ay, 0.12, 0x2a211d, 0.9 * alpha, 0.9 * alpha);
            q.Disc(ax, ay, s * 0.028, 0x2a211d, alpha);
        }
    }
}

// ---------- Denizanaları ----------
// Şemsiye hızla kasılıp suyu iter, yavaşça açılırken süzülür; güç kesilince ağır ağır batar. Dokunaçlar ve ağız kolları suyun sürüklediği iplerdir.
// İmleç yaklaşınca ters yöne döner ve daha sık atarak uzaklaşır
sealed class JellyfishFx : AuraEffect
{
    const int S = 167, Nodes = 11;
    static readonly double[] Lv = { 0.2, 0.42, 0.68 };
    protected override double[] Table { get { return Lv; } }
    public override bool UsesMouse { get { return true; } }

    // Boylar şemsiyenin yarıçapına (R) oranlıdır
    sealed class Kind
    {
        public int Body, Limb, Stripe, Arm, Tent, Lobes, Tents, Arms;
        public double High, Len, ArmLen, ArmWide, StripeK, Alpha, Period;
        public bool Moon;                                       // ay denizanası: dört halka, kısa saçak
    }
    static readonly Kind[] Kinds = {
        // ay denizanası (Aurelia)
        new Kind { Body = 0xa9c8ee, Limb = 0xe2eeff, Stripe = 0x7f9fd4, Arm = 0xd4e2fa, Tent = 0xa9c4ee, Lobes = 16, Tents = 26, Arms = 4, High = 0.62, Len = 0.6, ArmLen = 0.95, ArmWide = 0.13, StripeK = 0.35, Alpha = 0.15, Period = 2.3, Moon = true },
        // pusula denizanası (Chrysaora)
        new Kind { Body = 0xeba05a, Limb = 0xffd294, Stripe = 0xa8441f, Arm = 0xffdcb8, Tent = 0xb9482e, Lobes = 16, Tents = 12, Arms = 4, High = 0.86, Len = 4.2, ArmLen = 3.3, ArmWide = 0.24, StripeK = 0.75, Alpha = 0.26, Period = 1.7 },
        // mor denizanası (Pelagia)
        new Kind { Body = 0xc878d0, Limb = 0xf3bdec, Stripe = 0x8a3fa6, Arm = 0xf0b4e6, Tent = 0xa452b8, Lobes = 16, Tents = 8, Arms = 4, High = 0.92, Len = 3.4, ArmLen = 1.9, ArmWide = 0.26, StripeK = 0.4, Alpha = 0.24, Period = 1.4 },
        // mavi yele denizanası (Cyanea)
        new Kind { Body = 0x4f82e0, Limb = 0xa2c8ff, Stripe = 0x2648a8, Arm = 0xa8c4ff, Tent = 0x4a72d0, Lobes = 8, Tents = 18, Arms = 4, High = 0.66, Len = 2.9, ArmLen = 1.5, ArmWide = 0.34, StripeK = 0.55, Alpha = 0.24, Period = 1.9 }
    };

    sealed class Jelly
    {
        public Kind K; public int Id; public double X, Y, VX, VY, Ang, R, Phase, Tx, Ty, Left, Fear, Power; public bool Leaving;
        public double[] Px, Py, Qx, Qy;                         // ip düğümleri: önce dokunaçlar, sonra ağız kolları; Q: hız
    }
    readonly List<Jelly> list = new List<Jelly>();
    int born;
    double last = double.NaN;

    double R01(int a) { return AuraMath.Rand(S, born, a); }

    Jelly Make(AuraCanvas q, bool inside, int slot, int n)
    {
        born++;
        var j = new Jelly { Id = born, K = Kinds[(born * 3 + born / 4) % Kinds.Length], Phase = R01(1), Ang = (R01(2) - 0.5) * 0.9, Power = 1 };
        j.R = (13 + 17 * Math.Pow(R01(3), 1.4)) * (j.K.Moon ? 1.1 : 1);
        if (inside) { j.X = q.W * (0.08 + 0.84 * ((slot + 0.15 + 0.7 * R01(4)) / n)); j.Y = q.Floor * (0.18 + 0.5 * R01(5)); }
        else if (R01(6) < 0.5) { j.X = q.W * (0.1 + 0.8 * R01(4)); j.Y = q.Floor + j.R * 1.2; }
        else { bool l = R01(7) < 0.5; j.X = l ? -j.R * 2 : q.W + j.R * 2; j.Y = q.Floor * (0.35 + 0.4 * R01(5)); j.Ang = l ? 0.9 : -0.9; }
        int c = (j.K.Tents + j.K.Arms) * Nodes;
        j.Px = new double[c]; j.Py = new double[c]; j.Qx = new double[c]; j.Qy = new double[c];
        for (int s = 0; s < j.K.Tents + j.K.Arms; s++)
        {
            double ax, ay; Root(j, s, 0, out ax, out ay);
            double seg = SegLen(j, s);
            for (int k = 0; k < Nodes; k++) { j.Px[s * Nodes + k] = ax - Math.Sin(j.Ang) * seg * k; j.Py[s * Nodes + k] = ay + Math.Cos(j.Ang) * seg * k; }
        }
        Aim(q, j);
        return j;
    }

    static double SegLen(Jelly j, int s)
    {
        double v = 0.75 + 0.5 * AuraMath.Rand(S, j.Id, 100 + s);
        return j.R * (s < j.K.Tents ? j.K.Len : j.K.ArmLen) * v / (Nodes - 1);
    }

    void Aim(AuraCanvas q, Jelly j)
    {
        int n = (int)(j.X * 7 + j.Y * 13) & 0xffff;
        j.Tx = q.W * (0.06 + 0.88 * AuraMath.Rand(S, j.Id, n, 1)); j.Ty = q.Floor * (0.12 + 0.62 * AuraMath.Rand(S, j.Id, n, 2)); j.Left = 14 + 16 * AuraMath.Rand(S, j.Id, n, 3);
    }

    // Kasılma 0..1: hızlı kasılır, yavaş açılır, kısa dinlenir
    static double Squeeze(double p) { return p < 0.28 ? AuraMath.Smooth(0, 0.28, p) : 1 - AuraMath.Smooth(0.28, 0.88, p); }
    static double Wide(Jelly j, double c) { return j.R * (1 - 0.24 * c); }
    static double Tall(Jelly j, double c) { return j.R * j.K.High * (1 + 0.16 * c); }
    static double Rim(Jelly j) { return j.R * 0.20; }           // şemsiye ağzının basık elipsi (hafif alttan bakış)

    // s'inci ipin şemsiyeye bağlandığı nokta
    static void Root(Jelly j, int s, double c, out double x, out double y)
    {
        double u, a;
        if (s < j.K.Tents)
        {
            double th = AuraMath.Tau * (s + 0.5) / j.K.Tents, w = Wide(j, c) * (1 - 0.16 * c) * 0.96;
            u = Math.Cos(th) * w; a = -Math.Sin(th) * Rim(j) * 0.9;
        }
        else { double th = AuraMath.Tau * (s - j.K.Tents + 0.35) / j.K.Arms; u = Math.Cos(th) * j.R * 0.13; a = j.R * 0.16 - Math.Sin(th) * j.R * 0.04; }
        double ca = Math.Cos(j.Ang), sa = Math.Sin(j.Ang);
        x = j.X + u * ca + a * sa; y = j.Y + u * sa - a * ca;
    }

    void Move(AuraCanvas q, Jelly j, double dt)
    {
        double sa = Math.Sin(j.Ang), ca = Math.Cos(j.Ang), dx = j.Tx - j.X, dy = j.Ty - j.Y;
        j.Left -= dt;
        if (!j.Leaving && (j.Left < 0 || dx * dx + dy * dy < j.R * j.R)) Aim(q, j);
        // yukarı ve yana yüzer; aşağıdaki hedefe atmayı seyreltip batarak iner
        double want = Math.Max(-0.8, Math.Min(0.8, Math.Atan2(dx, Math.Max(20, -dy) + 60))), power = dy > 15 || j.Y < j.R * 1.3 ? 0.1 : 1, turn = 0.35;
        if (!double.IsNaN(q.MouseX))
        {
            double mx = j.X + sa * j.R * 0.3 - q.MouseX, my = j.Y - ca * j.R * 0.3 - q.MouseY, d = Math.Sqrt(mx * mx + my * my), reach = j.R + 34;
            if (d < reach) { j.Fear = Math.Max(j.Fear, 1.6 * (1.15 - d / reach)); if (d > 0.1) { double push = 14 * (1 - d / reach) * dt; j.VX += mx / d * push; j.VY += my / d * push; } }
            if (j.Fear > 0.05 && d < reach * 2.2) { want = Math.Max(-2.3, Math.Min(2.3, Math.Atan2(mx, -my))); turn = 1.5; }
        }
        j.Fear *= Math.Exp(-0.7 * dt);
        if (j.Fear > 0.05) power = 1 + 0.5 * Math.Min(1, j.Fear);
        j.Power += (power - j.Power) * Math.Min(1, dt * 1.2);
        double diff = Math.IEEERemainder(want - j.Ang, AuraMath.Tau);
        j.Ang += Math.Max(-turn, Math.Min(turn, diff * 0.8)) * dt;

        double rate = (0.55 + 0.45 * j.Power) * (1 + 0.7 * Math.Min(1, j.Fear)) / (j.K.Period * (0.65 + j.R / 60));
        j.Phase += rate * dt;
        if (j.Phase >= 1) j.Phase -= Math.Floor(j.Phase);
        if (j.Phase < 0.28) { double f = Math.Sin(j.Phase / 0.28 * Math.PI) * 58 * j.Power * dt; j.VX += sa * f; j.VY -= ca * f; }
        double drag = Math.Exp(-0.95 * dt);
        j.VX *= drag; j.VY = j.VY * drag + 2.6 * dt;
        j.X += j.VX * dt; j.Y += j.VY * dt;

        // ipler: suda sürüklenir, hafifçe batar, boyu değişmez
        double c = Squeeze(j.Phase), keep = Math.Exp(-2.6 * dt), idt = 1 / dt;
        for (int s = 0; s < j.K.Tents + j.K.Arms; s++)
        {
            int o = s * Nodes; double ax, ay, seg = SegLen(j, s);
            Root(j, s, c, out ax, out ay);
            double cx = j.Px[o], cy = j.Py[o];
            j.Px[o] = ax; j.Py[o] = ay; j.Qx[o] = (ax - cx) * idt; j.Qy[o] = (ay - cy) * idt;
            for (int k = 1; k < Nodes; k++)
            {
                int i = o + k;
                double ox = j.Px[i], oy = j.Py[i], sway = (seg < 2 ? 0.3 : 1) * Math.Sin(last * 0.9 + s * 1.7 + k * 0.55) * 5 + Math.Sin(last * 0.37 + j.Id + oy * 0.02) * 4;
                double stiff = (k == 1 ? 6 : 0) + (seg < 2 ? 14 : 0);           // dipte şemsiyenin eksenine uyar; kısa saçak zaten kıvrılmaz
                double nx = ox + (j.Qx[i] * keep + sway * dt - sa * stiff) * dt, ny = oy + (j.Qy[i] * keep + 9 * dt + ca * stiff) * dt;
                double lx = nx - j.Px[i - 1], ly = ny - j.Py[i - 1], l = Math.Sqrt(lx * lx + ly * ly);
                if (l > 1e-6) { double f = seg / l; nx = j.Px[i - 1] + lx * f; ny = j.Py[i - 1] + ly * f; }
                j.Qx[i] = Math.Max(-80, Math.Min(80, (nx - ox) * idt)); j.Qy[i] = Math.Max(-80, Math.Min(80, (ny - oy) * idt));
                j.Px[i] = nx; j.Py[i] = ny;
            }
        }
    }

    public override void Draw(AuraCanvas q, double t, int level, int frame)
    {
        int n = Math.Max(2, Count(q, 2.2, level));
        if (double.IsNaN(last))
        {
            for (int i = 0; i < n; i++) list.Add(Make(q, true, i, n));
            last = t;
            for (int k = 0; k < 90; k++) { last = t - 3 + k / 30.0; foreach (Jelly j in list) Move(q, j, 1 / 30.0); }   // ilk karede ipler dümdüz durmasın
            last = t;
        }
        double dt = Math.Min(0.05, t - last);
        last = t;
        int stay = 0;
        foreach (Jelly j in list) if (!j.Leaving) stay++;
        for (; stay < n; stay++) list.Add(Make(q, false, 0, 1));
        foreach (Jelly j in list) if (stay > n && !j.Leaving) { j.Leaving = true; j.Tx = j.X < q.W / 2.0 ? -q.W : q.W * 2; j.Ty = j.Y - 40; stay--; }   // seviye azaldı: yüzüp gider
        if (dt > 1e-4) foreach (Jelly j in list) Move(q, j, dt);
        list.RemoveAll(delegate(Jelly j) { double m = j.R * 6; return j.Leaving && (j.X < -m || j.X > q.W + m || j.Y < -m); });
        list.Sort(delegate(Jelly a, Jelly b) { int k = a.R.CompareTo(b.R); return k != 0 ? k : a.Id.CompareTo(b.Id); });   // küçük olan uzaktadır
        foreach (Jelly j in list) Paint(q, j);
        q.ClipFloor();
    }

    void Paint(AuraCanvas q, Jelly j)
    {
        Kind b = j.K;
        double c = Squeeze(j.Phase), near = 0.62 + 0.38 * AuraMath.Clamp((j.R - 13) / 14), sa = Math.Sin(j.Ang), ca = Math.Cos(j.Ang);
        q.Glow(j.X + sa * j.R * 0.35, j.Y - ca * j.R * 0.35, j.R * 1.9, b.Body, (0.10 + 0.07 * c) * near);
        for (int s = 0; s < b.Tents; s++) Ribbon(q, j.Px, j.Py, s * Nodes, Nodes, b.Moon ? 0.34 : 0.62 * j.R / 22, 0.12, b.Tent, (b.Moon ? 0.42 : 0.62) * near, 0, 0);
        for (int s = b.Tents; s < b.Tents + b.Arms; s++)
        {
            double w = b.ArmWide * j.R;
            Ribbon(q, j.Px, j.Py, s * Nodes, Nodes, w, w * 0.25, b.Arm, 0.26 * near, 0.55, last * 1.3 + s * 2);          // tül gibi kıvrımlı kenar
            Ribbon(q, j.Px, j.Py, s * Nodes, Nodes, w * 0.42, w * 0.08, AuraMath.Mix(b.Arm, 0xffffff, 0.35), 0.34 * near, 0.5, last * 1.3 + s * 2 + 1.5);
        }
        Bell(q, j, c, near, sa, ca);
    }

    // Piksel başına hesap ucuz kalsın diye tablolar: 1/sqrt(1 - t²) ve kosinüs
    const double CosK = 1024 / AuraMath.Tau;
    static readonly float[] Rows = Tab(280, delegate(int i) { double v = i / 256.0; return 1 / Math.Sqrt(Math.Max(0.02, 1 - v * v)); }), Cosine = Tab(1024, delegate(int i) { return Math.Cos(i / CosK); });
    static float[] Tab(int n, Func<int, double> f) { var a = new float[n]; for (int i = 0; i < n; i++) a[i] = (float)f(i); return a; }

    static void Bell(AuraCanvas q, Jelly j, double c, double near, double sa, double ca)
    {
        Kind b = j.K;
        double k = q.K, R = Wide(j, c) * k, h = Tall(j, c) * k, rim = Rim(j) * k, curl = 0.16 * c - 0.05 * (1 - c), cx = j.X * k, cy = j.Y * k, ext = Math.Sqrt(R * R * 1.12 + h * h) + 2;
        int x0 = Math.Max(0, (int)(cx - ext)), x1 = Math.Min(q.PW - 1, (int)(cx + ext)), y0 = Math.Max(0, (int)(cy - ext)), y1 = Math.Min(q.PH - 1, (int)(cy + ext));
        double edge = Math.Min(R, h) * 0.5, spin = 16 + j.Id * 1.3, ih = 1 / h, iR = 1 / R, gr = 0.34 * R;
        for (int py = y0; py <= y1; py++)
        {
            int lastCol = 0, lastA = -1;                        // iç kısım yumuşaktır: her iki pikselden biri hesaplanır, yanındaki onu kullanır
            for (int px = x0; px <= x1; px++)
            {
                if (lastA >= 0) { q.BlendI(px, py, lastCol, lastA); lastA = -1; continue; }
                double dx = px + 0.5 - cx, dy = py + 0.5 - cy, a = dx * sa - dy * ca, u = dx * ca + dy * sa;
                double tt = a >= 0 ? a * ih : 0;
                if (tt >= 1.05 || a < -rim * 1.2) continue;
                double bend = 1 - curl * (1 - tt) * (1 - tt), un = u * iR / bend, u2 = un * un;
                if (u2 > 1.1) continue;
                double row = Rows[(int)(tt * 256)], sn = un * row, th = AuraMath.Asin(sn) + spin, g;
                double lobe = Cosine[(int)(b.Lobes * th * CosK) & 1023];
                double rb = rim * (1 + 0.10 * lobe);
                if (a >= 0) g = u2 + tt * tt * (0.72 + 0.28 * tt); else { double v = a / rb; g = u2 + v * v; }
                if (g >= 1.12) continue;
                double cov = AuraMath.Clamp((1 - g) * edge + 0.5);
                if (cov <= 0) continue;
                double g2 = Math.Min(1, g), limb = g2 * g2 * g2;                              // eğimli kenarda bakış yolu jöleden daha uzun geçer: daha dolgun görünür
                double line = 0.5 + 0.5 * lobe; line *= line; line *= line;
                double stripe = line * b.StripeK * (a >= 0 ? AuraMath.Smooth(1.0, 0.72, tt) : 1);
                int col = AuraMath.Mix(AuraMath.Mix(b.Body, b.Limb, 0.25 * tt + 0.75 * limb), b.Stripe, stripe);
                double al = b.Alpha + (0.62 - b.Alpha * 0.5) * limb + stripe * 0.30;
                // ağız çizgisi: ön kenar parlak, arka kenar şemsiyenin içinden silik görünür
                double ur = un * bend / (1 - curl), e = ur * ur + a * a / (rb * rb), ring = 1 - Math.Min(1, Math.Abs(e - 0.94) * 5);
                if (ring > 0) { col = AuraMath.Mix(col, b.Limb, ring * 0.8); al += ring * (a < 0 ? 0.30 : 0.14); }
                else if (e < 0.9) al += 0.05;
                if (b.Moon)
                    for (int m = 0; m < 4; m++)                 // dört at nalı üreme halkası
                    {
                        double ph = m * Math.PI / 2 + 0.6 + j.Id, gx = (u - Math.Cos(ph) * gr) / (0.19 * R), gy = (a - h * 0.50 - Math.Sin(ph) * gr * 0.42) / (0.115 * R), gd = gx * gx + gy * gy;
                        if (gd < 1.7) { double o = 1 - Math.Min(1, Math.Abs(gd - 0.95) * 1.5); if (o > 0) { col = AuraMath.Mix(col, 0xd58fd6, o * 0.8); al += 0.34 * o; } }
                    }
                // yukarıdan süzülen ışık: tepenin sol yanında yumuşak parlama
                double lx = un + 0.36, ly = tt - 0.62, hl = 1 - (lx * lx * 7 + ly * ly * 16);
                if (hl > 0) { col = AuraMath.Mix(col, 0xffffff, hl * hl * 0.55); al += 0.22 * hl * hl; }
                int alpha = (int)(255 * Math.Min(0.92, al) * cov * near);
                q.BlendI(px, py, col, alpha);
                if (g < 0.75) { lastCol = col; lastA = alpha; }
            }
        }
    }
}

// ---------- Camda yağmur damlaları ----------
// Damlalar cama düşer, değince birleşir; ağırlaşan damla tutunamayıp duraksaya duraksaya süzülür, yolundakileri toplar, ardında ıslak iz ve boncuklar bırakır.
// İmleç geçtiği yeri siler; toplanan su izin kenarında damla olur
sealed class RaindropsFx : AuraEffect
{
    const int Cell = 12;
    static readonly double[] Lv = { 0.14, 0.4, 0.75 };
    protected override double[] Table { get { return Lv; } }
    public override bool UsesMouse { get { return true; } }
    sealed class Drop
    {
        public double X, Y, R, V, Hold, Age, Grip, Sx, Lean, Drip; public bool Slide, Dead, Touched; public int Seed;
        public double[] Tx, Ty, Ta; public int Tn;              // süzülen damlanın son geçtiği yerler
    }
    readonly List<Drop> drops = new List<Drop>();
    Random rnd;
    List<Drop>[] grid; int gw, gh;
    double last = double.NaN, due, lastX = double.NaN, lastY, wiped;
    const int Trail = 26;

    double R01() { return rnd.NextDouble(); }
    double Grow() { return 0.45 + 3.1 * Math.Pow(R01(), 3.4); }

    Drop Add(double x, double y, double r)
    {
        var d = new Drop { X = x, Y = y, R = r, Grip = 3.1 + 1.6 * R01(), Seed = rnd.Next(1000), Touched = true };
        drops.Add(d);
        return d;
    }

    static double Cube(double r) { return r * r * r; }

    void Index(AuraCanvas q)
    {
        int w = q.W / Cell + 1, h = q.H / Cell + 1;
        if (grid == null || w != gw || h != gh) { gw = w; gh = h; grid = new List<Drop>[w * h]; for (int i = 0; i < grid.Length; i++) grid[i] = new List<Drop>(); }
        foreach (List<Drop> g in grid) g.Clear();
        foreach (Drop d in drops) grid[Row(d.Y) * gw + Col(d.X)].Add(d);
    }
    int Col(double x) { return Math.Max(0, Math.Min(gw - 1, (int)(x / Cell))); }
    int Row(double y) { return Math.Max(0, Math.Min(gh - 1, (int)(y / Cell))); }

    // Büyüyen ya da süzülen damla değdiklerini içine çeker
    void Join(Drop d)
    {
        int c0 = Col(d.X - Cell), c1 = Col(d.X + Cell), r0 = Row(d.Y - Cell), r1 = Row(d.Y + Cell);
        for (int r = r0; r <= r1; r++)
            for (int c = c0; c <= c1; c++)
                foreach (Drop o in grid[r * gw + c])
                {
                    if (o == d || o.Dead || d.Dead) continue;
                    double dx = o.X - d.X, dy = o.Y - d.Y, reach = (o.R + d.R) * 0.92;
                    if (dx * dx + dy * dy > reach * reach) continue;
                    if (d.Slide && !o.Slide && o.Age < 0.6 && o.Y < d.Y) continue;   // kendi bıraktığı boncuğu geri yutmaz
                    Drop big = d.R >= o.R || d.Slide ? d : o, small = big == d ? o : d;
                    double v0 = Cube(big.R), v1 = Cube(small.R), f = v1 / (v0 + v1);
                    big.X += (small.X - big.X) * f; if (!big.Slide) big.Y += (small.Y - big.Y) * f;
                    big.R = Math.Min(6.8, Math.Pow(v0 + v1, 1 / 3.0));
                    big.Touched = true; small.Dead = true;
                }
    }

    void Step(AuraCanvas q, double dt, int target)
    {
        due += target / 22.0 * dt;
        while (due >= 1)
        {
            due -= 1;
            if (drops.Count < target * 1.6) Add(R01() * q.W, R01() * q.Floor, Grow());
        }
        double dry = drops.Count > target ? 0.030 * Math.Min(6, Math.Pow(drops.Count / (double)target, 4)) : 0.008;
        for (int i = 0, n = drops.Count; i < n; i++)
        {
            Drop d = drops[i];
            d.Age += dt;
            if (!d.Slide)
            {
                d.R += (d.R < 1.6 ? -dry : 0.017) * dt;         // küçükler kurur, büyükler çiseleyen yağmurla ağırlaşır
                if (d.R < 0.22) { d.Dead = true; continue; }
                if (d.R > d.Grip) { d.Slide = true; d.V = 0; d.Hold = 0; d.Sx = 0; d.Tn = 0; if (d.Tx == null) { d.Tx = new double[Trail]; d.Ty = new double[Trail]; d.Ta = new double[Trail]; } }
            }
            for (int k = 0; k < d.Tn; k++) d.Ta[k] += dt;
            while (d.Tn > 0 && d.Ta[d.Tn - 1] > 1.7) d.Tn--;
            if (!d.Slide) continue;
            // cam her yerde aynı tutmaz: damla hızlanır, takılır, yeniden kayar
            d.Hold -= dt;
            if (d.Hold < 0) { d.Hold = 0.15 + 0.9 * R01(); d.Drip = R01() < 0.24 ? 0.08 : 0.5 + 0.9 * R01(); d.Lean = (R01() - 0.5) * 0.5; }
            d.Sx += (d.Lean - d.Sx) * Math.Min(1, dt * 3);            // yön yumuşak değişir, iz kırılmaz
            double want = Math.Min(95, 15 * (d.R - 1.5) * (d.R - 1.5) + 8) * d.Drip;
            d.V += (want - d.V) * Math.Min(1, dt * 4);
            double step = d.V * dt;
            d.Y += step; d.X += d.Sx * step;
            if (d.Tn == 0 || d.Y - d.Ty[0] > 2.6)
            {
                if (d.Tn < Trail) d.Tn++;
                for (int k = d.Tn - 1; k > 0; k--) { d.Tx[k] = d.Tx[k - 1]; d.Ty[k] = d.Ty[k - 1]; d.Ta[k] = d.Ta[k - 1]; }
                d.Tx[0] = d.X; d.Ty[0] = d.Y; d.Ta[0] = 0;
                double left = Cube(d.R) * 0.988;                // ıslak izde kalan su
                if (R01() < 0.42)
                {
                    double br = 0.28 + 0.62 * R01() * R01();
                    if (left > Cube(br) * 3) { left -= Cube(br); Add(d.X + (R01() - 0.5) * d.R * 0.7, d.Y - d.R * 1.5, br); }
                }
                d.R = Math.Pow(left, 1 / 3.0);
            }
            if (d.R < d.Grip * 0.74) { d.Slide = false; d.V = 0; d.Grip = Math.Max(3.0, d.R * 1.15); }
            }
        foreach (Drop d in drops) if (d.Y - d.R * 2 > q.Floor || d.X > q.W + 10) d.Dead = true;   // görev çubuğuna indi ya da ekran küçüldü
        Wipe(q);
        Index(q);
        for (int i = 0; i < drops.Count; i++) { Drop d = drops[i]; if (!d.Dead && (d.Slide || d.Touched)) { d.Touched = false; Join(d); } }
        drops.RemoveAll(delegate(Drop d) { return d.Dead; });
    }

    void Wipe(AuraCanvas q)
    {
        bool moving = !double.IsNaN(q.MouseX) && !double.IsNaN(lastX) && (q.MouseVX != 0 || q.MouseVY != 0);
        double ax = lastX, ay = lastY;
        lastX = q.MouseX; lastY = q.MouseY;
        if (!moving) return;
        const double Wide = 7;
        double vx = q.MouseX - ax, vy = q.MouseY - ay, len = Math.Sqrt(vx * vx + vy * vy);
        if (len < 0.3) return;
        foreach (Drop d in drops)
        {
            double px, py; Nearest(ax, ay, q.MouseX, q.MouseY, d.X, d.Y, out px, out py);
            double dx = d.X - px, dy = d.Y - py, reach = Wide + d.R * 0.4;
            if (dx * dx + dy * dy < reach * reach) { d.Dead = true; wiped += Cube(d.R); }
        }
        while (wiped > 1.2)                                     // silinen su izin iki yanında boncuklanır
        {
            double r = Math.Min(2.3, Math.Pow(wiped, 1 / 3.0) * (0.45 + 0.4 * R01())), side = (R01() < 0.5 ? -1 : 1) * (Wide + r + 0.4 + 5 * R01() * R01()), f = R01();
            wiped = (wiped - Cube(r)) * 0.7;
            double nx = ax + vx * f - vy / len * side, ny = ay + vy * f + vx / len * side;
            if (nx > 0 && nx < q.W && ny > 0 && ny < q.Floor) Add(nx, ny, r);
        }
    }

    public override void Draw(AuraCanvas q, double t, int level, int frame)
    {
        int target = Count(q, 400, level);
        if (double.IsNaN(last))
        {
            rnd = new Random((int)(t * 1000));
            for (int i = 0; i < target; i++) Add(R01() * q.W, R01() * q.Floor, Grow() * (R01() < 0.05 ? 1.7 : 1)).Age = 1;
            for (int i = 0; i < 100; i++) Step(q, 0.05, target);   // cam baştan ıslak: izler ve birleşmeler oluşmuş olsun
            last = t;
        }
        double dt = Math.Min(0.05, t - last);
        last = t;
        if (dt > 1e-4) Step(q, dt, target);
        foreach (Drop d in drops) if (d.Tn > 1) Streak(q, d);
        foreach (Drop d in drops) Paint(q, d);
        q.ClipFloor();
    }

    // Süzülen damlanın ardındaki ince su filmi: iki kenarı belli belirsiz parlar
    void Streak(AuraCanvas q, Drop d)
    {
        double px = d.X, py = d.Y - d.R * 0.5;
        for (int k = 0; k < d.Tn; k++)
        {
            double a0 = Math.Max(0, 1 - (k == 0 ? 0 : d.Ta[k - 1]) / 1.7), a1 = Math.Max(0, 1 - d.Ta[k] / 1.7), w = d.R * 0.62;
            q.Seg(px - w, py, d.Tx[k] - w, d.Ty[k], 0.3, 0x101a28, 0.18 * a0, 0.18 * a1);
            q.Seg(px + w, py, d.Tx[k] + w, d.Ty[k], 0.3, 0xffffff, 0.16 * a0, 0.16 * a1);
            px = d.Tx[k]; py = d.Ty[k];
        }
    }

    // Damla küçük bir mercektir, arkasını ters gösterir: üst kenarı koyu, altı aydınlık; ışık sol üstte parlar. Ortası saydam kalır
    static void Paint(AuraCanvas q, Drop d)
    {
        double k = q.K, r = d.R * k * (d.Age < 0.09 ? 0.45 + 0.55 * d.Age / 0.09 : 1), cx = d.X * k, cy = d.Y * k;
        double run = d.Slide ? AuraMath.Clamp(d.V / 45) : 0, sag = AuraMath.Clamp((d.R - 1.4) / 3) * 0.16;
        double a2 = 0.055 * Math.Sin(d.Seed), b2 = 0.055 * Math.Cos(d.Seed * 1.7), a3 = 0.04 * Math.Sin(d.Seed * 2.3), wide = 1 - 0.10 * run, up = 1 + sag + 0.75 * run, down = 1 + sag * 0.4;
        if (r < 0.75) { q.BlendI((int)cx, (int)cy, 0xdfeaf6, (int)(150 * r)); return; }
        int x0 = Math.Max(0, (int)(cx - r * 1.2 - 1)), x1 = Math.Min(q.PW - 1, (int)(cx + r * 1.2 + 1)), y0 = Math.Max(0, (int)(cy - r * up * 1.15 - 1)), y1 = Math.Min(q.PH - 1, (int)(cy + r * down * 1.15 + 1));
        double ir = 1 / r;
        if (d.R > 1.1) q.Shade(d.X, d.Y + d.R * 0.32, d.R * 1.3, 0.16);                      // camdaki ince gölgesi
        for (int py = y0; py <= y1; py++)
        {
            double v0 = (py + 0.5 - cy) * ir, v = v0 < 0 ? v0 / up : v0 / down, taper = v0 < 0 ? 1 - (0.30 * run + 0.10 * sag) * -v : 1;
            for (int px = x0; px <= x1; px++)
            {
                double u = (px + 0.5 - cx) * ir / (wide * taper), d2 = u * u + v * v;
                if (d2 > 1.4) continue;
                double dd = Math.Sqrt(d2), form = 1;
                if (dd > 0.3) { double cs = u / dd, sn = v / dd; form = 1 + a2 * (cs * cs - sn * sn) + b2 * 2 * cs * sn + a3 * sn * (3 * cs * cs - sn * sn); }   // pürüzlü camda tam yuvarlak damla olmaz
                double s = dd / form, cov = AuraMath.Clamp((1 - s) * r + 0.5);
                if (cov <= 0) continue;
                double lens = AuraMath.Smooth(0.35, 1.0, s), dark = lens * (0.20 + 0.46 * AuraMath.Clamp(0.25 - v)), lit = AuraMath.Smooth(0.30, 0.80, s) * (1 - AuraMath.Smooth(0.86, 1.02, s) * 0.6) * AuraMath.Clamp(v * 1.15 - 0.10) * 0.62;
                lit += 0.045;
                double al = 1 - (1 - dark) * (1 - lit);
                q.BlendI(px, py, AuraMath.Mix(0x0c1522, 0xeaf4ff, lit / al), (int)(255 * al * cov));
                double hu = u + 0.34, hv = v + 0.42, spec = 1 - (hu * hu * 22 + hv * hv * 42 + hu * hv * 22);
                if (spec > 0) q.BlendI(px, py, 0xffffff, (int)(255 * Math.Min(1, spec * 1.7) * 0.92 * cov));
            }
        }
    }
}

// ---------- Sıcak hava balonları ----------
// Dilimli kumaş gövde güneş altında gölgelenir, ağır ağır döner; hepsi aynı rüzgârla sürüklenir. Ara sıra brülör yanar: kumaş içten aydınlanır, balon yavaşça yükselir, soğudukça alçalır
sealed class BalloonsFx : AuraEffect
{
    const int S = 191, Gores = 16;
    static readonly double[] Lv = { 0.5, 1, 1.6 };
    protected override double[] Table { get { return Lv; } }
    // desen: 0 dikey şerit, 1 sarmal gökkuşağı, 2 kuşaklı, 3 zikzak, 4 geniş kuşak
    sealed class Look { public int Kind; public int[] C; }
    static readonly Look[] Looks = {
        new Look { Kind = 1, C = AuraMath.Pal("#d8322c", "#ee7a24", "#f6c02e", "#4aa24c", "#2a78c4", "#5a3f9c") },
        new Look { Kind = 0, C = AuraMath.Pal("#c92f2c", "#f3eee2") },
        new Look { Kind = 3, C = AuraMath.Pal("#1f4f96", "#f4c43a", "#d63a2e", "#f1ece0") },
        new Look { Kind = 4, C = AuraMath.Pal("#f0a42a", "#c8342a", "#f6e6c4") },
        new Look { Kind = 0, C = AuraMath.Pal("#23708c", "#f0b63c", "#23708c", "#e9e4d8") },
        new Look { Kind = 2, C = AuraMath.Pal("#6c3a8c", "#d8568c", "#f2a65a", "#f6dca0") },
        new Look { Kind = 3, C = AuraMath.Pal("#2f7d4a", "#f2ead6", "#e58a2c", "#1f4d3a") }
    };

    // Yandan görünüş (yarıçapa oranlı): üstü küre, altı ağza doğru daralan koni. Satır -> yarı genişlik ve eğim
    const double Mouth = 1.40, MouthW = 0.17;
    static double Half(double v)
    {
        if (v <= -1 || v >= Mouth) return 0;
        const double v0 = 0.42;
        if (v < v0) return Math.Sqrt(1 - v * v);
        double w0 = Math.Sqrt(1 - v0 * v0), m0 = -v0 / w0, L = Mouth - v0, t = (v - v0) / L, t2 = t * t, t3 = t2 * t;
        return w0 * (2 * t3 - 3 * t2 + 1) + m0 * L * (t3 - 2 * t2 + t) + MouthW * (3 * t2 - 2 * t3) - 0.62 * L * (t3 - t2);
    }

    public override void Draw(AuraCanvas q, double t, int level, int frame)
    {
        Begin(t);
        int n = Math.Max(1, Count(q, 1.1, level)), nb = Bound(0, n);
        if (order.Length != nb) { order = new int[nb]; for (int i = 0; i < nb; i++) order[i] = i; Array.Sort(order, delegate(int a, int b) { return Far(b).CompareTo(Far(a)); }); }   // uzaktaki önce çizilir
        foreach (int i in order)
        {
            // yavaş olan uzaktadır; altın oranla dağılan başlangıçlar üst üste binmez
            double far = Far(i), cross = 95 + 95 * far, lap = t / cross + AuraMath.Wrap(i * 0.618 + 0.30, 1);
            int turn = (int)(Math.Floor(lap) % 100000);
            if (!Alive(0, i, n, (long)Math.Floor(lap))) continue;
            double r1 = AuraMath.Rand(S, i, turn, 1), r2 = AuraMath.Rand(S, i, turn, 2), r3 = AuraMath.Rand(S, i, turn, 3);
            double R = (27 - 17 * far) * (0.92 + 0.16 * r1), u = lap - Math.Floor(lap), x = -R * 1.5 + (q.W + R * 3) * u;
            // brülör: birkaç saniyede bir yanar; balon ısındıktan sonra gecikmeyle yükselir
            double P = 11 + 7 * r2, bt = AuraMath.Wrap(t + r3 * P, P), fire = bt < 1.9 ? AuraMath.Smooth(0, 0.12, bt) * (1 - AuraMath.Smooth(1.65, 1.9, bt)) : 0;
            double bob = -Math.Cos(AuraMath.Tau * (bt - 1.5) / P) * R * 0.13;
            double y = R * 1.15 + (q.Floor * 0.86 - R * 4.3) * (0.05 + 0.80 * AuraMath.Wrap(i * 0.45 + r1 * 0.35, 1)) + bob + 6 * Math.Sin(t / 23 + i * 2);
            double tilt = 0.022 * Math.Sin(t * 0.55 + i * 1.9) + 0.012 * Math.Sin(t * 0.93 + i);
            Look look = Looks[(int)((i * 3 + turn * 5L) % Looks.Length)];
            One(q, look, x, y, R, far, tilt, t * (0.022 + 0.02 * r2) * (r3 < 0.5 ? 1 : -1) + r1 * 6, fire, t, i * 31 + turn);
        }
        q.ClipFloor();
    }

    int[] order = new int[0];
    static double Far(int i) { return AuraMath.Wrap(i * 0.382 + 0.10, 1); }

    static int Panel(Look l, int g, int band)
    {
        g = AuraMath.Wrap(g, Gores);
        int n = l.C.Length;
        switch (l.Kind)
        {
            case 0: return l.C[g % n];
            case 1: return l.C[AuraMath.Wrap(g + band, Gores) * n / Gores];
            case 2: return l.C[Math.Min(n - 1, Math.Max(0, band) * n / 12)];
            case 3: { int z = band + ((g & 3) < 2 ? g & 3 : 4 - (g & 3)); return z < 4 ? l.C[0] : z < 6 ? l.C[1] : z < 8 ? l.C[2] : z < 9 ? l.C[3] : l.C[0]; }
            default: return band >= 5 && band < 8 ? l.C[(g & 1) == 0 ? 1 : 2] : l.C[0];
        }
    }

    static void One(AuraCanvas q, Look look, double lx, double ly, double lr, double far, double tilt, double spin, double fire, double t, int seed)
    {
        double k = q.K, R = lr * k, cx = lx * k, cy = ly * k, ct = Math.Cos(tilt), st = Math.Sin(tilt), haze = 0.06 + 0.34 * far, flick = fire * (0.86 + 0.14 * Math.Sin(t * 41 + seed) * Math.Sin(t * 23));
        const int Haze = 0xb4c4d8;
        // sepet, ipler ve brülör gövdenin altında asılı
        double bw = 0.185, bt = 1.98, bh = 0.27;
        for (int s = 0; s < 4; s++)
        {
            double a = s < 2 ? -1 : 1, inn = s % 2 == 0 ? 1 : 0.55;
            Line(q, lx, ly, lr, ct, st, a * MouthW * inn, Mouth - 0.02, a * bw * 0.92 * (inn < 1 ? 0.8 : 1), bt, 0.014, AuraMath.Mix(0x3a3230, Haze, haze), 0.85);
        }
        Quad(q, lx, ly, lr, ct, st, -bw, bt, bw, bt, bw * 0.88, bt + bh, -bw * 0.88, bt + bh, AuraMath.Mix(0x8a5a30, Haze, haze));
        Quad(q, lx, ly, lr, ct, st, bw * 0.25, bt, bw, bt, bw * 0.88, bt + bh, bw * 0.22, bt + bh, AuraMath.Mix(0x5f3b1e, Haze, haze));
        if (R > 34)
            for (int s = 1; s < 5; s++) Line(q, lx, ly, lr, ct, st, -bw * 0.95, bt + bh * s / 5, bw * 0.95, bt + bh * s / 5, 0.012, AuraMath.Mix(0x4a2d16, Haze, haze), 0.5);   // hasır örgü
        for (int p = 0; p < 2 + seed % 2; p++)                  // yolcular
        {
            double hx = -bw * 0.55 + p * bw * 0.55 + 0.01 * Math.Sin(t * 0.7 + p * 2 + seed);
            int coat = new[] { 0x8c3a34, 0x35557e, 0x4a6b48, 0xb08a3c }[(seed + p) & 3];
            Line(q, lx, ly, lr, ct, st, hx, bt - 0.02, hx, bt - 0.05, 0.075, AuraMath.Mix(coat, Haze, haze), 1);
            Line(q, lx, ly, lr, ct, st, hx, bt - 0.115, hx, bt - 0.12, 0.055, AuraMath.Mix(0xc99874, Haze, haze), 1);
        }
        Line(q, lx, ly, lr, ct, st, -bw, bt, bw, bt, 0.045, AuraMath.Mix(0x3f2714, Haze, haze), 1);
        Line(q, lx, ly, lr, ct, st, -0.06, 1.70, 0.06, 1.70, 0.045, AuraMath.Mix(0x54585e, Haze, haze), 1);

        double ext = R * 1.03, pad = Math.Abs(st) * R * 1.4;
        int x0 = Math.Max(0, (int)(cx - ext - pad)), x1 = Math.Min(q.PW - 1, (int)(cx + ext + pad)), y0 = Math.Max(0, (int)(cy - ext)), y1 = Math.Min(q.PH - 1, (int)(cy + R * (Mouth + 0.1)));
        double ir = 1 / R;
        for (int py = y0; py <= y1; py++)
        {
            // eğim çok küçük olduğundan (~2 derece) gövde satır satır kaydırılır; satırda değişmeyenler bir kez hesaplanır
            double v = (py + 0.5 - cy) * ir, w = AuraMath.Lerp(Prof, (v + 1) * 200), slope = AuraMath.Lerp(Slope, (v + 1) * 200), norm = 1 / Math.Sqrt(1 + slope * slope), mid = cx - v * R * st;
            if (w <= 0) continue;
            double bf = AuraMath.Lerp(Arc, (v + 1) * 200) * 12, bi = Math.Floor(bf), bx = bf - bi, bs = bx < 0.5 ? bx : 1 - bx, mb = 0.5 - bs * R * 0.21, ny = slope * norm, sky = 0.5 + 0.5 * ny;   // kuşaklar kumaşın boyunca eşit aralıklı; ny: üstte +, altta -
            int bd = (int)bi, near = bx < 0.5 ? bd - 1 : bd + 1, r0 = Math.Max(x0, (int)(mid - w * R - 1.5)), r1 = Math.Min(x1, (int)(mid + w * R + 1.5));
            double heat = flick * 0.62 * AuraMath.Smooth(-0.9, 1.25, v), iw = ir / w;
            for (int px = r0; px <= r1; px++)
            {
                double u = (px + 0.5 - mid) * ir, cov = AuraMath.Clamp((w - Math.Abs(u)) * R * norm + 0.5);
                if (cov <= 0) continue;
                double s = Math.Max(-1, Math.Min(1, (px + 0.5 - mid) * iw)), cz = Math.Sqrt(Math.Max(0.0004, 1 - s * s));
                double lon = (AuraMath.Asin(s) + spin) * Gores / AuraMath.Tau, gf = Math.Floor(lon), gx = lon - gf;
                int g = (int)gf, c = Panel(look, g, bd);
                double gpx = R * w * cz * AuraMath.Tau / Gores, side = gx < 0.5 ? gx : 1 - gx, mg = 0.5 - side * gpx;                            // renk sınırları bir piksel boyunca karışır
                if (mg > 0) c = AuraMath.Mix(c, Panel(look, gx < 0.5 ? g - 1 : g + 1, bd), mg);
                if (mb > 0) c = AuraMath.Mix(c, Panel(look, g, near), mb);
                if (v < -0.955) c = AuraMath.Mix(c, look.C[look.C.Length - 1], 0.7);         // tepe kapağı
                if (v > 1.24) c = AuraMath.Mix(look.C[0], 0x1c1c22, 0.35);                    // ateşe dayanıklı etek
                // dilimler iplerin arasında şişer: her birinin kendi küçük kavisi var
                double puff = (gx - 0.5) * 0.55 * AuraMath.Clamp(gpx / 5), nx = (s + puff * cz) * norm, nz = (cz - puff * s) * norm;
                double light = Math.Max(0, -0.50 * nx + 0.62 * ny + 0.60 * nz);
                double sh = 0.34 + 0.20 * sky + 0.62 * light;
                double seam = AuraMath.Clamp(1 - side * gpx / 0.9) * AuraMath.Clamp(gpx / 7);
                sh *= 1 - 0.24 * seam;
                int lit = sh <= 1 ? AuraMath.Mix(0x0e1424, c, sh) : AuraMath.Mix(c, 0xfff6e4, (sh - 1) * 0.9);
                // ince kumaş ışığı geçirir: gölge yanı kendi renginde parlar, brülör içeriden aydınlatır
                lit = AuraMath.Mix(lit, c, 0.12);
                if (flick > 0) lit = AuraMath.Mix(lit, AuraMath.Mix(c, 0xffb347, 0.55), heat * (0.55 + 0.45 * cz));
                lit = AuraMath.Mix(lit, Haze, haze);
                q.BlendI(px, py, lit, (int)(255 * cov));
            }
        }
        // ağız: hafif alttan bakınca koyu iç görünür
        double mx = lx - st * Mouth * lr, my = ly + ct * Mouth * lr;
        q.SoftDisc(mx, my, MouthW * lr * 1.05, 0.055 * lr, AuraMath.Mix(AuraMath.Mix(0x15100e, 0xffa040, flick * 0.8), Haze, haze), 1);
        if (flick > 0.02)
        {
            double fx0 = lx - st * 1.66 * lr, fy0 = ly + ct * 1.66 * lr, fl = 0.30 * lr * (0.85 + 0.15 * Math.Sin(t * 37));
            q.Glow(fx0, fy0 - fl * 0.6, 0.55 * lr, 0xff9a3c, 0.55 * flick);
            q.SoftDisc(fx0, fy0 - fl * 0.55, 0.075 * lr, fl * 0.75, 0xffa53a, 0.9 * flick);
            q.SoftDisc(fx0, fy0 - fl * 0.40, 0.042 * lr, fl * 0.50, 0xfff2c8, flick);
            q.SoftDisc(fx0, fy0 - fl * 0.10, 0.045 * lr, fl * 0.20, 0x6aa8ff, 0.8 * flick);
        }
    }

    static readonly float[] Prof = Table3(0), Slope = Table3(1), Arc = Table3(2);
    static float[] Table3(int kind)
    {
        var a = new float[(int)((Mouth + 1) * 200) + 4];
        double len = 0, total = 0;
        for (int pass = 0; pass < 2; pass++)
        {
            len = 0;
            for (int i = 0; i < a.Length; i++)
            {
                double v = -1 + i / 200.0, w = Half(v), dw = (Half(Math.Min(Mouth - 1e-6, v + 0.004)) - Half(Math.Max(-1 + 1e-6, v - 0.004))) / 0.008;
                if (v < Mouth) len += Math.Sqrt(1 + Math.Min(400, dw * dw)) / 200;
                a[i] = (float)(kind == 0 ? w : kind == 1 ? Math.Max(-30, Math.Min(30, dw)) : pass == 0 ? 0 : len / total);
            }
            total = len;
        }
        return a;
    }

    static double Tx(double lx, double r, double ct, double st, double u, double v) { return lx + r * (u * ct - v * st); }
    static double Ty(double ly, double r, double ct, double st, double u, double v) { return ly + r * (u * st + v * ct); }
    static void Line(AuraCanvas q, double lx, double ly, double r, double ct, double st, double u0, double v0, double u1, double v1, double w, int c, double a)
    { q.Seg(Tx(lx, r, ct, st, u0, v0), Ty(ly, r, ct, st, u0, v0), Tx(lx, r, ct, st, u1, v1), Ty(ly, r, ct, st, u1, v1), w * r, c, a, a); }
    static readonly double[] quad = new double[8];
    static void Quad(AuraCanvas q, double lx, double ly, double r, double ct, double st, double u0, double v0, double u1, double v1, double u2, double v2, double u3, double v3, int c)
    {
        quad[0] = Tx(lx, r, ct, st, u0, v0); quad[1] = Ty(ly, r, ct, st, u0, v0); quad[2] = Tx(lx, r, ct, st, u1, v1); quad[3] = Ty(ly, r, ct, st, u1, v1);
        quad[4] = Tx(lx, r, ct, st, u2, v2); quad[5] = Ty(ly, r, ct, st, u2, v2); quad[6] = Tx(lx, r, ct, st, u3, v3); quad[7] = Ty(ly, r, ct, st, u3, v3);
        q.Poly(quad, 4, c, 1);
    }
}

// ---------- Ses ----------
// Stereo IMA ADPCM wav: bellekte sıkışık durur, blok blok çözülür (30 sn'lik döngü 5 MB yerine 0,8 MB)
class AdpcmClip
{
    static readonly int[] Steps = { 7, 8, 9, 10, 11, 12, 13, 14, 16, 17, 19, 21, 23, 25, 28, 31, 34, 37, 41, 45, 50, 55, 60, 66, 73, 80, 88, 97, 107, 118, 130, 143, 157, 173, 190, 209, 230, 253, 279, 307, 337, 371, 408, 449, 494, 544, 598, 658, 724, 796, 876, 963, 1060, 1166, 1282, 1411, 1552, 1707, 1878, 2066, 2272, 2499, 2749, 3024, 3327, 3660, 4026, 4428, 4871, 5358, 5894, 6484, 7132, 7845, 8630, 9493, 10442, 11487, 12635, 13899, 15289, 16818, 18500, 20350, 22385, 24623, 27086, 29794, 32767 };
    static readonly int[] Moves = { -1, -1, -1, -1, 2, 4, 6, 8 };
    readonly byte[] file;
    readonly int data, dataLen, align, perBlock;
    public readonly int Rate, Frames;                   // Frames: gerçek uzunluk (son bloktaki dolgu sayılmaz)

    public AdpcmClip(byte[] wav)
    {
        file = wav;
        if (wav.Length < 44 || BitConverter.ToUInt32(wav, 0) != 0x46464952 /* RIFF */) throw new InvalidDataException("wav değil");
        int fact = 0;
        for (int p = 12; p + 8 <= wav.Length; )
        {
            uint id = BitConverter.ToUInt32(wav, p); int len = BitConverter.ToInt32(wav, p + 4), at = p + 8;
            if (len < 0 || at + len > wav.Length) throw new InvalidDataException("bozuk wav");
            if (id == 0x20746d66 /* fmt */)
            {
                if (BitConverter.ToInt16(wav, at) != 0x11 || BitConverter.ToInt16(wav, at + 2) != 2) throw new InvalidDataException("stereo IMA ADPCM bekleniyor");
                Rate = BitConverter.ToInt32(wav, at + 4); align = BitConverter.ToUInt16(wav, at + 12);
            }
            else if (id == 0x74636166 /* fact */) fact = BitConverter.ToInt32(wav, at);
            else if (id == 0x61746164 /* data */) { data = at; dataLen = len; }
            p = at + len + (len & 1);
        }
        if (align < 16 || align % 8 != 0 || dataLen < align) throw new InvalidDataException("bozuk wav");
        perBlock = (align - 8) + 1;                     // iki kanal, örnek başına 4 bit
        int blocks = dataLen / align;
        Frames = fact > 0 ? Math.Min(fact, blocks * perBlock) : blocks * perBlock;
    }
    public int PerBlock { get { return perBlock; } }

    // Bloğu l/r içine açar; dönen değer bloktaki geçerli örnek sayısı
    public int Decode(int block, short[] l, short[] r)
    {
        int at = data + block * align;
        for (int ch = 0; ch < 2; ch++)
        {
            short[] o = ch == 0 ? l : r;
            int v = BitConverter.ToInt16(file, at + ch * 4), ix = Math.Max(0, Math.Min(88, (int)file[at + ch * 4 + 2])), n = 0;
            o[n++] = (short)v;
            for (int p = at + 8 + ch * 4; p < at + align; p += 8)
                for (int b = 0; b < 8; b++)
                {
                    int code = file[p + (b >> 1)] >> ((b & 1) * 4) & 15, st = Steps[ix], d = st >> 3;
                    if ((code & 4) != 0) d += st;
                    if ((code & 2) != 0) d += st >> 1;
                    if ((code & 1) != 0) d += st >> 2;
                    v = Math.Max(-32768, Math.Min(32767, (code & 8) != 0 ? v - d : v + d));
                    ix = Math.Max(0, Math.Min(88, ix + Moves[code & 7]));
                    o[n++] = (short)v;
                }
        }
        return Math.Min(perBlock, Frames - block * perBlock);
    }
}

// Döngüler yumuşakça açılıp kapanır; efekt değişince eskisi sönerken yenisi yükselir. Tek iş parçacığından çağrılır
class AuraMixer
{
    public const int Rate = 32000;
    class Voice
    {
        public AdpcmClip Clip; public string Id; public int Block = -1, Pos, Len; public short[] L, R; public double Gain, Goal; public bool Once; public double PanL = 1, PanR = 1;
        public bool Next(out int l, out int r)
        {
            l = r = 0;
            if (Pos >= Len)
            {
                Block++;
                if (Block * Clip.PerBlock >= Clip.Frames) { if (Once) return false; Block = 0; }
                Len = Clip.Decode(Block, L, R); Pos = 0;
            }
            l = L[Pos]; r = R[Pos++];
            return true;
        }
    }
    readonly List<Voice> voices = new List<Voice>();
    const double FadeSec = 1.6;
    double master;

    public bool Silent { get { return voices.Count == 0; } }

    // Çalması gereken döngü (null: sus)
    public void Play(string id, AdpcmClip clip)
    {
        bool have = false;
        foreach (Voice v in voices) if (!v.Once) { v.Goal = v.Id == id && clip != null ? 1 : 0; have |= v.Goal > 0; }
        if (!have && clip != null) voices.Add(Make(id, clip, 1, false));
    }
    static Voice Make(string id, AdpcmClip clip, double goal, bool once)
    {
        return new Voice { Clip = clip, Id = id, L = new short[clip.PerBlock], R = new short[clip.PerBlock], Goal = goal, Once = once, Gain = once ? goal : 0 };
    }
    // Tek seferlik ses; pan -1 sol .. 1 sağ
    public void Shot(AdpcmClip clip, double gain, double pan)
    {
        if (clip == null || voices.Count > 10) return;
        Voice v = Make("", clip, gain, true);
        v.PanL = Math.Min(1, 1 - pan); v.PanR = Math.Min(1, 1 + pan);
        voices.Add(v);
    }

    // 16 bit stereo doldurur; volume 0..1 (değişince çıtırdamasın diye yumuşak izlenir)
    public void Fill(short[] buf, double volume)
    {
        const double slide = 1.0 / (Rate * 0.08), fade = 1.0 / (Rate * FadeSec);
        for (int i = 0; i + 1 < buf.Length; i += 2)
        {
            master += Math.Max(-slide, Math.Min(slide, volume - master));
            double l = 0, r = 0;
            for (int k = voices.Count - 1; k >= 0; k--)
            {
                Voice v = voices[k];
                int a, b;
                if (!v.Once) v.Gain += Math.Max(-fade, Math.Min(fade, v.Goal - v.Gain));
                if (!v.Once && v.Gain <= 0 && v.Goal <= 0 || !v.Next(out a, out b)) { voices.RemoveAt(k); continue; }
                double g = v.Once ? v.Gain : Math.Sin(v.Gain * Math.PI / 2);
                l += a * g * v.PanL; r += b * g * v.PanR;
            }
            buf[i] = Clip16(l * master); buf[i + 1] = Clip16(r * master);
        }
    }
    static short Clip16(double v) { return (short)Math.Max(-32768, Math.Min(32767, Math.Round(v))); }
}
