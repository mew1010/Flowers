// Ekrandaki geçici izler (cama çizik, pati izi, buğu).

using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.Windows.Forms;

// Tıklamayı geçiren, her zaman üstte, saydam küçük pencere: iz HBITMAP olarak önbelleklenir, çizik kısa sürede çizilir ve solar
class MarkWindow : Form
{
    const double ScratchDraw = 0.14;                     // çizik çizilme süresi (sn)
    readonly double Hold = 2.6, Life = 4.2;             // tam görünür süre, toplam süre (sn); hediye çiçek daha uzun kalır
    readonly DateTime born = DateTime.UtcNow;
    readonly double rise;                               // belirme süresi: buğu soluk verdikçe yavaşça oluşur
    readonly bool isScratch;
    readonly double scale;
    readonly int dir, size;
    readonly Point at;
    Bitmap image;
    IntPtr hbmp;
    byte shown = 255;
    double drawnProg = -1;

    public MarkWindow(string kind, double x, double y, double scale, int dir)
    {
        FormBorderStyle = FormBorderStyle.None;
        ShowInTaskbar = false;
        StartPosition = FormStartPosition.Manual;
        this.scale = scale;
        this.dir = dir;
        isScratch = kind != "paw" && kind != "fog" && kind != "flower";
        if (kind == "flower") { Hold = 9; Life = 11; }
        size = (int)Math.Ceiling(56 * scale);
        image = new Bitmap(size, size, PixelFormat.Format32bppArgb);
        at = new Point((int)Math.Round(x) - size / 2, (int)Math.Round(y) - size / 2);
        rise = kind == "fog" ? 0.6 : 0;
        Show();
        if (isScratch)
        {
            DrawScratch(0.05, 255);
            drawnProg = 0.05;
        }
        else
        {
            using (Graphics g = Graphics.FromImage(image))
            {
                g.SmoothingMode = SmoothingMode.AntiAlias;
                g.TranslateTransform(size / 2f, size / 2f);
                g.ScaleTransform((float)scale * dir, (float)scale);
                if (kind == "flower") { g.ResetTransform(); g.SmoothingMode = SmoothingMode.None; Flower(g, size, scale * 4 / 3, dir); }
                else if (kind == "paw") Paw(g); else Fog(g);
            }
            hbmp = image.GetHbitmap(Color.FromArgb(0));
            image.Dispose(); image = null;
            Blit(hbmp, rise > 0 ? (byte)0 : (byte)255);
        }
    }

    protected override CreateParams CreateParams
    {
        get
        {
            CreateParams cp = base.CreateParams;
            cp.ExStyle |= Native.WS_EX_LAYERED | Native.WS_EX_TRANSPARENT | Native.WS_EX_TOOLWINDOW | Native.WS_EX_NOACTIVATE | Native.WS_EX_TOPMOST;
            return cp;
        }
    }
    protected override bool ShowWithoutActivation { get { return true; } }

    // Üç pençe izi: yukarıdan aşağı, hafif eğik ve kavisli; progress ∈ (0,1] boyunca sırayla çizilir
    static void Scratch(Graphics g, double progress)
    {
        for (int i = 0; i < 3; i++)
        {
            double uMax = Math.Max(0, Math.Min(1, (progress - i * 0.14) / 0.72));
            if (uMax <= 0.02) continue;
            float ox = -6 + i * 6, len = i == 1 ? 34 : 29, top = -17 + (i == 1 ? -2 : 0);
            var pts = new List<PointF>();
            var back = new List<PointF>();
            const int n = 12;
            for (int k = 0; k <= n; k++)
            {
                float u = (float)((double)k / n * uMax);
                float w = (float)(Math.Sin(Math.PI * Math.Pow(u, 0.8)) * 1.5 + 0.15);
                float cx = ox + 5 * u - 3 * u * u, cy = top + len * u;
                pts.Add(new PointF(cx - w, cy)); back.Add(new PointF(cx + w, cy));
            }
            back.Reverse(); pts.AddRange(back);
            var poly = pts.ToArray();
            using (var shadow = new SolidBrush(Color.FromArgb(150, 25, 22, 28)))
            {
                g.TranslateTransform(.9f, .9f); g.FillPolygon(shadow, poly); g.TranslateTransform(-.9f, -.9f);
            }
            using (var light = new SolidBrush(Color.FromArgb(225, 246, 244, 238))) g.FillPolygon(light, poly);
        }
    }

    // Camda pati izi: buğulu, yarı saydam taban yastığı ve dört parmak
    static void Paw(Graphics g)
    {
        using (var b = new SolidBrush(Color.FromArgb(120, 232, 236, 244)))
        using (var edge = new Pen(Color.FromArgb(90, 90, 96, 110), .8f))
        {
            Action<float, float, float, float> blob = delegate(float x, float y, float w, float h)
            { g.FillEllipse(b, x - w / 2, y - h / 2, w, h); g.DrawEllipse(edge, x - w / 2, y - h / 2, w, h); };
            using (var pad = new GraphicsPath())
            {
                pad.AddBezier(-8, 7, -9, -1, -3, -1, 0, -1);
                pad.AddBezier(0, -1, 3, -1, 9, -1, 8, 7);
                pad.AddBezier(8, 7, 7, 11, -7, 11, -8, 7);
                g.FillPath(b, pad); g.DrawPath(edge, pad);
            }
            blob(-10, -6, 5.5f, 7); blob(-4, -11, 5.5f, 7.5f); blob(3, -11, 5.5f, 7.5f); blob(9.5f, -6, 5.5f, 7);
        }
    }

    // Kedinin getirdiği çiçek: yerde yatan, kedi çizimiyle aynı piksel boyunda küçük pembe çiçek (x: sap → taç, dir yönünde)
    static readonly string[] FlowerPix = { "......pPp", "..g..PyP.", "gggggPpP.", "...g.....", };
    static void Flower(Graphics g, int size, double px, int dir)
    {
        var col = new Dictionary<char, Color> { { 'g', Color.FromArgb(95, 160, 82) }, { 'p', Color.FromArgb(239, 127, 160) }, { 'P', Color.FromArgb(196, 82, 122) }, { 'y', Color.FromArgb(244, 207, 85) } };
        int w = FlowerPix[0].Length, h = FlowerPix.Length;
        float k = (float)Math.Max(1, Math.Round(px)), x0 = size / 2f - w * k / 2, y0 = size / 2f - h * k + k;
        for (int y = 0; y < h; y++)
            for (int x = 0; x < w; x++)
            {
                char c = FlowerPix[y][dir > 0 ? x : w - 1 - x];
                if (c == '.') continue;
                using (var b = new SolidBrush(col[c])) g.FillRectangle(b, x0 + x * k, y0 + y * k, k, k);
            }
    }

    // Camda buğu: soluğun yoğunlaştığı yumuşak kenarlı beyazımsı leke, ortasında hafif burun izi
    static void Fog(Graphics g)
    {
        using (var path = new GraphicsPath())
        {
            path.AddEllipse(-20, -14, 40, 28);
            using (var b = new PathGradientBrush(path))
            {
                b.CenterColor = Color.FromArgb(170, 232, 238, 245);
                b.SurroundColors = new[] { Color.FromArgb(0, 232, 238, 245) };
                b.FocusScales = new PointF(.45f, .4f);
                g.FillPath(b, path);
            }
        }
        using (var nose = new SolidBrush(Color.FromArgb(70, 120, 128, 140)))
        {
            g.FillEllipse(nose, -6.5f, -2.5f, 5.5f, 4f);
            g.FillEllipse(nose, 1f, -2.5f, 5.5f, 4f);
        }
    }

    void DrawScratch(double progress, byte alpha)
    {
        using (Graphics g = Graphics.FromImage(image))
        {
            g.Clear(Color.Transparent);
            g.SmoothingMode = SmoothingMode.AntiAlias;
            g.TranslateTransform(size / 2f, size / 2f);
            g.ScaleTransform((float)scale * dir, (float)scale);
            Scratch(g, progress);
        }
        if (progress >= 1.0)
        {
            hbmp = image.GetHbitmap(Color.FromArgb(0));
            image.Dispose(); image = null;
            Blit(hbmp, alpha);
        }
        else
        {
            IntPtr tmp = image.GetHbitmap(Color.FromArgb(0));
            Blit(tmp, alpha);
            Native.DeleteObject(tmp);
        }
    }

    // Belirir, bekler, soldurur; bitince false
    public bool Fade()
    {
        double t = (DateTime.UtcNow - born).TotalSeconds;
        if (t >= Life) return false;
        byte a = (byte)(t < rise ? 255 * t / rise : t <= Hold ? 255 : 255 * (1 - (t - Hold) / (Life - Hold)));
        if (isScratch && hbmp == IntPtr.Zero)
        {
            double p = Math.Min(1.0, Math.Max(0.05, t / ScratchDraw));
            if (p > drawnProg || p >= 1.0) { DrawScratch(p, a); drawnProg = p; }
            else if (a != shown) DrawScratch(drawnProg, a);
        }
        else if (a != shown) Blit(hbmp, a);
        return true;
    }

    void Blit(IntPtr bmp, byte alpha)
    {
        shown = alpha;
        var dst = new Native.POINT(at.X, at.Y);
        var sz = new Native.SIZE(size, size);
        var src = new Native.POINT(0, 0);
        var blend = new Native.BLENDFUNCTION { Op = 0, Flags = 0, Alpha = alpha, Format = 1 /* AC_SRC_ALPHA */ };
        IntPtr screen = Native.GetDC(IntPtr.Zero), mem = Native.CreateCompatibleDC(screen);
        IntPtr old = Native.SelectObject(mem, bmp);
        Native.UpdateLayeredWindow(Handle, screen, ref dst, ref sz, mem, ref src, 0, ref blend, 2 /* ULW_ALPHA */);
        Native.SelectObject(mem, old);
        Native.DeleteDC(mem);
        Native.ReleaseDC(IntPtr.Zero, screen);
    }

    protected override void Dispose(bool disposing)
    {
        if (disposing && image != null) { image.Dispose(); image = null; }
        if (hbmp != IntPtr.Zero) { Native.DeleteObject(hbmp); hbmp = IntPtr.Zero; }
        base.Dispose(disposing);
    }
}
