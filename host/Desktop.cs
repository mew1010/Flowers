// Pencerelerin görünen üst kenarları: kedinin üstüne çıkabildiği zeminler (World.Ledges).
// Sıralama üstten alta; bir kenarın üstteki pencerelerin örttüğü kısımları çıkarılır.
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;

static class Desktop
{
    static readonly uint OwnPid = (uint)Process.GetCurrentProcess().Id;

    public static List<Ledge> Ledges(Rectangle area, double minWidth, double headroom)
    {
        return Ledges(area, minWidth, headroom, int.MinValue, null);
    }

    public static List<Ledge> Ledges(Rectangle area, double minWidth, double headroom, int floorCheckY, List<double[]> floorBlocks)
    {
        var ledges = new List<Ledge>();
        var above = new List<Rectangle>();
        Native.EnumWindows(delegate(IntPtr h, IntPtr l)
        {
            string c = Native.ClassOf(h);
            // masaüstünün altında kalan pencere görünmez
            if ((c == "Progman" || c == "WorkerW") && Native.FindWindowEx(h, IntPtr.Zero, "SHELLDLL_DefView", null) != IntPtr.Zero) return false;
            if (!Native.IsWindowVisible(h) || Native.IsIconic(h) || Native.IsDesktopOrTaskbar(c)) return true;
            if ((Native.GetWindowLong(h, Native.GWL_EXSTYLE) & (Native.WS_EX_TRANSPARENT | Native.WS_EX_TOOLWINDOW | Native.WS_EX_NOACTIVATE)) != 0) return true;
            uint pid;
            Native.GetWindowThreadProcessId(h, out pid);
            if (Native.IsCloaked(h)) return true;
            Native.RECT r;
            if (Native.DwmGetWindowAttribute(h, 9 /* DWMWA_EXTENDED_FRAME_BOUNDS: gölgesiz çerçeve */, out r, 16) != 0) return true;
            Rectangle rect = Rectangle.FromLTRB(r.Left, r.Top, r.Right, r.Bottom);
            if (rect.Width < minWidth || rect.Height < 60 || !rect.IntersectsWith(area)) return true;
            if (pid == OwnPid)
            {
                // Kendi ayar penceremiz üstüne kar/kedi almaz ama arkasındaki pencerelerin karını örter (UI'ın içinden kar geçmez)
                if (floorBlocks != null && (rect.Width < area.Width || rect.Height < area.Height))
                {
                    if (rect.Top < floorCheckY && rect.Bottom > floorCheckY) floorBlocks.Add(new[] { (double)rect.Left, (double)rect.Right });
                    above.Add(rect);
                }
                return true;
            }
            // görev çubuğu çizgisini aşan/örten pencere: o yatay aralıkta görev çubuğu karı çizilmez
            if (floorBlocks != null && rect.Top < floorCheckY && rect.Bottom > floorCheckY)
                floorBlocks.Add(new[] { (double)rect.Left, (double)rect.Right });
            // üstünde kediye yer olan kenar: büyütülmüş pencerenin üstü sayılmaz
            if (rect.Top > area.Top + headroom && rect.Top < area.Bottom - 20)
                foreach (var seg in Visible(rect.Left, rect.Right, rect.Top, above))
                    if (seg[1] - seg[0] >= minWidth) ledges.Add(new Ledge(h.ToInt64(), seg[0], seg[1], rect.Top, rect.Left));
            above.Add(rect);
            return true;
        }, IntPtr.Zero);
        return ledges;
    }

    // Öndeki (kullanıcının çalıştığı) pencere, kedinin boyuna kadar inen alanı kaplıyorsa yatay aralığı; yoksa false
    public static bool FrontSpan(Rectangle area, double reach, out double x1, out double x2)
    {
        x1 = double.NaN; x2 = 0;
        IntPtr h = Native.GetForegroundWindow();
        if (h == IntPtr.Zero || !Native.IsWindowVisible(h) || Native.IsIconic(h) || Native.IsCloaked(h) || Native.IsDesktopOrTaskbar(Native.ClassOf(h))) return false;
        uint pid;
        Native.GetWindowThreadProcessId(h, out pid);
        Native.RECT r;
        if (pid == OwnPid || Native.DwmGetWindowAttribute(h, 9, out r, 16) != 0) return false;
        if (r.Bottom <= area.Bottom - reach || r.Top >= area.Bottom || r.Right <= area.Left || r.Left >= area.Right) return false;
        x1 = r.Left; x2 = r.Right;
        return true;
    }

    // [x1, x2] aralığından, y çizgisini örten dikdörtgenlerin kapladığı kısımlar çıkarılır
    public static List<double[]> Visible(double x1, double x2, double y, List<Rectangle> covers)
    {
        var parts = new List<double[]> { new[] { x1, x2 } };
        foreach (Rectangle c in covers)
        {
            if (y < c.Top || y > c.Bottom) continue;
            var next = new List<double[]>();
            foreach (var p in parts)
            {
                if (c.Right <= p[0] || c.Left >= p[1]) { next.Add(p); continue; }
                if (c.Left > p[0]) next.Add(new[] { p[0], (double)c.Left });
                if (c.Right < p[1]) next.Add(new[] { (double)c.Right, p[1] });
            }
            parts = next;
        }
        return parts;
    }
}
