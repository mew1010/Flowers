// Konuşma ve hatırlatma balonu: kedinin başının üstünde kısa bir yazı (ve isteğe bağlı iki düğme: Tamam, 10 dk sonra).
// Kediyle birlikte gider; piksel düzeyinde saydam, odak çalmaz, her zaman üstte, HBITMAP önbellekli ve yumuşak açılışlı.

using System;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.Drawing.Text;
using System.Windows.Forms;

class BubbleWindow : Form
{
    const double FadeSecs = 0.15;
    public Action<bool> Answer;                         // true: Tamam / kapat, false: 10 dk sonra
    readonly string text, ok, later;
    readonly double autoClose;
    readonly float k;                                   // fiziksel px / mantıksal px
    readonly int w, h, margin, tailH;                   // pencere eni, boyu, gölge payı, kuyruk boyu
    readonly RectangleF body, textRect;
    readonly Rectangle okRect, laterRect;
    readonly Font font, buttonFont, okFont;
    Point at = new Point(int.MinValue, 0);
    int tailX = -1, hover = -1;                         // kuyruğun ucu (pencere içinde), üstünde durulan düğme (0 Tamam, 1 sonra)
    IntPtr hbmp;
    DateTime shownAt = DateTime.MinValue;
    byte alpha;

    bool HasButtons { get { return ok != null && later != null; } }

    public BubbleWindow(Point screen, string text, string ok, string later) : this(screen, text, ok, later, 0) { }
    public BubbleWindow(Point screen, string text, double autoCloseSecs) : this(screen, text, null, null, autoCloseSecs) { }

    BubbleWindow(Point screen, string text, string ok, string later, double autoCloseSecs)   // screen: balonun ekranından bir nokta (ölçek için)
    {
        this.text = text; this.ok = ok; this.later = later; autoClose = autoCloseSecs;
        FormBorderStyle = FormBorderStyle.None;
        ShowInTaskbar = false;
        StartPosition = FormStartPosition.Manual;
        k = Native.DpiAt(screen) / 96f;
        font = new Font("Segoe UI Semibold", 14.5f * k, GraphicsUnit.Pixel);
        buttonFont = new Font("Segoe UI", 13f * k, GraphicsUnit.Pixel);
        okFont = new Font("Segoe UI Semibold", 13f * k, GraphicsUnit.Pixel);
        float pad = 14 * k, gap = 8 * k, bh = 30 * k;
        margin = (int)Math.Ceiling(8 * k); tailH = (int)Math.Round(10 * k);
        SizeF ts, os = SizeF.Empty, ls = SizeF.Empty;
        using (var probe = new Bitmap(1, 1))
        using (Graphics g = Graphics.FromImage(probe))
        {
            g.TextRenderingHint = TextRenderingHint.AntiAliasGridFit;
            ts = g.MeasureString(text, font, (int)(280 * k));
            if (HasButtons) { os = g.MeasureString(ok, okFont); ls = g.MeasureString(later, buttonFont); }
        }
        if (HasButtons)
        {
            float bw = Math.Max(os.Width, ls.Width) + 26 * k;   // iki düğme aynı enli
            float inner = Math.Max(Math.Max(ts.Width, 2 * bw + gap), 190 * k);
            body = new RectangleF(margin, margin, inner + 2 * pad, pad + ts.Height + 10 * k + bh + pad);
            textRect = new RectangleF(body.X + pad, body.Y + pad, inner, ts.Height);
            bw = (inner - gap) / 2;
            float by = textRect.Bottom + 10 * k;
            okRect = Rectangle.Round(new RectangleF(body.X + pad, by, bw, bh));
            laterRect = Rectangle.Round(new RectangleF(body.X + pad + bw + gap, by, bw, bh));
        }
        else
        {
            float inner = Math.Max(ts.Width, 100 * k);
            body = new RectangleF(margin, margin, inner + 2 * pad, pad + ts.Height + pad);
            textRect = new RectangleF(body.X + pad, body.Y + pad, inner, ts.Height);
        }
        w = (int)Math.Ceiling(body.Right) + margin;
        h = (int)Math.Ceiling(body.Bottom) + tailH + margin;
    }

    protected override CreateParams CreateParams
    {
        get
        {
            CreateParams cp = base.CreateParams;
            cp.ExStyle |= Native.WS_EX_LAYERED | Native.WS_EX_TOOLWINDOW | Native.WS_EX_NOACTIVATE | Native.WS_EX_TOPMOST;
            return cp;
        }
    }
    protected override bool ShowWithoutActivation { get { return true; } }

    public bool Expired { get { return autoClose > 0 && shownAt != DateTime.MinValue && (DateTime.UtcNow - shownAt).TotalSeconds >= autoClose; } }

    public void ResetFade() { shownAt = DateTime.MinValue; alpha = 0; }

    public void RaiseTopmost()
    {
        if (Visible) Native.RaiseTopmost(Handle);
    }

    // Kuyruğun ucu (x, y) kedinin başının üstüne gelir; balon ekrandan taşmaz
    public void Place(double x, double y, Rectangle screen)
    {
        int left = (int)Math.Round(x) - w / 2, top = (int)Math.Round(y) - h + margin;
        left = Math.Max(screen.Left, Math.Min(screen.Right - w, left));
        top = Math.Max(screen.Top, top);
        int tail = Math.Max((int)body.Left + (int)(18 * k), Math.Min((int)body.Right - (int)(18 * k), (int)Math.Round(x) - left));
        bool first = !Visible || shownAt == DateTime.MinValue;
        if (first) shownAt = DateTime.UtcNow;
        byte a = (byte)Math.Min(255, (int)((DateTime.UtcNow - shownAt).TotalSeconds / FadeSecs * 255));
        if (Visible && left == at.X && top == at.Y && tail == tailX && a == alpha) return;
        if (tail != tailX) InvalidateBmp();
        at = new Point(left, top); tailX = tail; alpha = a;
        if (!Visible) Show();
        Blit();
    }

    void InvalidateBmp()
    {
        if (hbmp != IntPtr.Zero) { Native.DeleteObject(hbmp); hbmp = IntPtr.Zero; }
    }

    void Blit()
    {
        if (hbmp == IntPtr.Zero) using (Bitmap bmp = Picture()) hbmp = bmp.GetHbitmap(Color.FromArgb(0));
        var dst = new Native.POINT(at.X, at.Y);
        var size = new Native.SIZE(w, h);
        var src = new Native.POINT(0, 0);
        var blend = new Native.BLENDFUNCTION { Op = 0, Flags = 0, Alpha = alpha, Format = 1 /* AC_SRC_ALPHA */ };
        IntPtr screen = Native.GetDC(IntPtr.Zero), mem = Native.CreateCompatibleDC(screen);
        IntPtr old = Native.SelectObject(mem, hbmp);
        Native.UpdateLayeredWindow(Handle, screen, ref dst, ref size, mem, ref src, 0, ref blend, 2 /* ULW_ALPHA */);
        Native.SelectObject(mem, old);
        Native.DeleteDC(mem);
        Native.ReleaseDC(IntPtr.Zero, screen);
    }

    Bitmap Picture()
    {
        var bmp = new Bitmap(w, h, PixelFormat.Format32bppArgb);
        using (Graphics g = Graphics.FromImage(bmp))
        {
            g.SmoothingMode = SmoothingMode.AntiAlias;
            g.TextRenderingHint = TextRenderingHint.AntiAliasGridFit;
            using (GraphicsPath shape = Shape())
            {
                for (int i = 3; i >= 1; i--)            // yumuşak gölge
                    using (var p = new Pen(Color.FromArgb(16, 20, 10, 0), i * 2.4f * k) { LineJoin = LineJoin.Round })
                    {
                        g.TranslateTransform(0, 1.5f * k); g.DrawPath(p, shape); g.ResetTransform();
                    }
                using (var fill = new SolidBrush(Color.FromArgb(255, 255, 250, 242))) g.FillPath(fill, shape);
                using (var edge = new Pen(Color.FromArgb(255, 232, 220, 203), k)) g.DrawPath(edge, shape);
            }
            using (var ink = new SolidBrush(Color.FromArgb(255, 42, 29, 16))) g.DrawString(text, font, ink, textRect);
            if (HasButtons)
            {
                Button(g, okRect, ok, true, hover == 0);
                Button(g, laterRect, later, false, hover == 1);
            }
        }
        return bmp;
    }

    // Yuvarlak köşeli gövde ve altında kediye bakan kuyruk
    GraphicsPath Shape()
    {
        float r = 14 * k, x = body.X, y = body.Y, R = body.Right, B = body.Bottom, t = 9 * k;
        var p = new GraphicsPath();
        p.AddArc(x, y, 2 * r, 2 * r, 180, 90);
        p.AddArc(R - 2 * r, y, 2 * r, 2 * r, 270, 90);
        p.AddArc(R - 2 * r, B - 2 * r, 2 * r, 2 * r, 0, 90);
        p.AddLine(tailX + t, B, tailX, B + tailH);
        p.AddLine(tailX, B + tailH, tailX - t, B);
        p.AddArc(x, B - 2 * r, 2 * r, 2 * r, 90, 90);
        p.CloseFigure();
        return p;
    }

    void Button(Graphics g, Rectangle r, string label, bool primary, bool hot)
    {
        Color back = primary ? (hot ? Color.FromArgb(255, 240, 136, 44) : Color.FromArgb(255, 255, 154, 60)) : (hot ? Color.FromArgb(255, 246, 238, 226) : Color.White);
        float rad = 8 * k;
        using (var p = new GraphicsPath())
        {
            p.AddArc(r.X, r.Y, 2 * rad, 2 * rad, 180, 90);
            p.AddArc(r.Right - 2 * rad, r.Y, 2 * rad, 2 * rad, 270, 90);
            p.AddArc(r.Right - 2 * rad, r.Bottom - 2 * rad, 2 * rad, 2 * rad, 0, 90);
            p.AddArc(r.X, r.Bottom - 2 * rad, 2 * rad, 2 * rad, 90, 90);
            p.CloseFigure();
            using (var b = new SolidBrush(back)) g.FillPath(b, p);
            if (!primary) using (var e = new Pen(Color.FromArgb(255, 227, 214, 195), k)) g.DrawPath(e, p);
        }
        using (var ink = new SolidBrush(primary ? Color.FromArgb(255, 42, 19, 0) : Color.FromArgb(255, 42, 29, 16)))
        using (var f = new StringFormat { Alignment = StringAlignment.Center, LineAlignment = StringAlignment.Center })
            g.DrawString(label, primary ? okFont : buttonFont, ink, r, f);
    }

    int HitButton(Point p) { return !HasButtons ? -1 : okRect.Contains(p) ? 0 : laterRect.Contains(p) ? 1 : -1; }

    protected override void OnMouseMove(MouseEventArgs e)
    {
        base.OnMouseMove(e);
        if (!HasButtons) { Cursor = Cursors.Hand; return; }
        int over = HitButton(e.Location);
        Cursor = over >= 0 ? Cursors.Hand : Cursors.Default;
        if (over != hover) { hover = over; InvalidateBmp(); if (Visible) Blit(); }
    }

    protected override void OnMouseLeave(EventArgs e)
    {
        base.OnMouseLeave(e);
        if (hover != -1) { hover = -1; InvalidateBmp(); if (Visible) Blit(); }
    }

    protected override void OnMouseUp(MouseEventArgs e)
    {
        base.OnMouseUp(e);
        if (e.Button != MouseButtons.Left) return;
        if (!HasButtons) { if (Answer != null) BeginInvoke((Action)delegate { if (Answer != null) Answer(true); }); return; }
        int b = HitButton(e.Location);
        if (b >= 0 && Answer != null) BeginInvoke((Action)delegate { if (Answer != null) Answer(b == 0); });
    }

    protected override void WndProc(ref Message m)
    {
        if (m.Msg == 0x0021 /* WM_MOUSEACTIVATE */) { m.Result = (IntPtr)3 /* MA_NOACTIVATE */; return; }
        base.WndProc(ref m);
    }

    protected override void Dispose(bool disposing)
    {
        if (disposing) { InvalidateBmp(); font.Dispose(); buttonFont.Dispose(); okFont.Dispose(); }
        base.Dispose(disposing);
    }
}
