// Canlının penceresi: kendi boyunda, piksel düzeyinde saydam (UpdateLayeredWindow) ve her zaman üstte.
// Saydam pikseller tıklamayı alttaki pencereye geçirir; gövdeye tıklamak sever, basılı sürüklemek ensesinden tutar.

using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.IO;
using System.Text;
using System.Windows.Forms;

// pets/<id>/pet.json: animasyonlar, ayak noktası, piksel hücre boyu ve cinsler
// (sprite sayfası: <cins>[-kitten].png)
class PetDef
{
    public string Id, Dir;
    public Dictionary<string, string> Name = new Dictionary<string, string>();
    public Dictionary<string, AnimInfo> Anims = new Dictionary<string, AnimInfo>();
    public int Cell;                                    // sayfadaki kare (piksel)
    public List<string> Coats = new List<string>();
    public double Logical = 96, FeetX = 48, FeetY = 88;
    public double Kitten;                               // yavru sayfalarının (<cins>-kitten.png) gösterim ölçeği; 0: yavru yok
    public string Move = "";                            // "fly" uçup konar, "swim" bütün ekranda yüzer; boş: yerde yürür
    public double Scale = 1;                            // canlının seçilen boya göre gösterim ölçeği (Claude daha küçüktür)

    public static PetDef Load(string dir)
    {
        var root = Json.Read(Path.Combine(dir, "pet.json"));
        var d = new PetDef { Id = (string)root["id"], Dir = dir, Logical = Convert.ToDouble(root["logical"]) };
        var feet = (object[])root["feet"];
        d.FeetX = Convert.ToDouble(feet[0]); d.FeetY = Convert.ToDouble(feet[1]);
        foreach (var kv in (Dictionary<string, object>)root["name"]) d.Name[kv.Key] = (string)kv.Value;
        d.Cell = Convert.ToInt32(root["cell"]);
        foreach (object c in (object[])root["coats"]) d.Coats.Add((string)c);
        object k;
        if (root.TryGetValue("kitten", out k)) d.Kitten = Convert.ToDouble(k);
        if (root.TryGetValue("scale", out k)) d.Scale = Convert.ToDouble(k);
        if (root.TryGetValue("move", out k)) d.Move = (string)k;
        foreach (var kv in (Dictionary<string, object>)root["anims"])
        {
            var a = (Dictionary<string, object>)kv.Value;
            object v;
            var info = new AnimInfo
            {
                Row = Convert.ToInt32(a["row"]), Frames = Convert.ToInt32(a["frames"]), Fps = Convert.ToInt32(a["fps"]),
                Loop = a.TryGetValue("loop", out v) && v is bool && (bool)v,
                Speed = a.TryGetValue("speed", out v) ? Convert.ToDouble(v) : 0,
                AnchorX = d.FeetX, AnchorY = d.FeetY,
            };
            if (a.TryGetValue("anchor", out v))
            {
                var p = (object[])v;
                info.AnchorX = Convert.ToDouble(p[0]); info.AnchorY = Convert.ToDouble(p[1]);
            }
            if (a.TryGetValue("hit", out v))
            {
                var p = (object[])v;
                info.HitX = Convert.ToDouble(p[0]); info.HitY = Convert.ToDouble(p[1]);
            }
            d.Anims[kv.Key] = info;
        }
        return d;
    }

}

// Sprite sayfasından ekran boyunda kareler (sağa ve sola bakan); GDI bit eşlemleri bir kez üretilip saklanır
class Sprites : IDisposable
{
    readonly Bitmap sheet;
    readonly int cell;
    readonly double logical;
    public readonly int Size;                           // ekrandaki hücre (fiziksel px)
    public readonly double Scale;                       // fiziksel px / mantıksal px
    readonly Dictionary<long, IntPtr> cache = new Dictionary<long, IntPtr>();
    readonly Dictionary<long, Bitmap> sources = new Dictionary<long, Bitmap>();   // yalnız tutulan (held) kareler için
    IntPtr rotHbmp, rotBits;
    Bitmap rotBmp;
    Graphics rotG;
    ImageAttributes rotAttr;
    public int Pad { get { return Size / 3; } }         // döndürülmüş kare taşmasın diye her yanda boşluk

    public Sprites(PetDef def, string coat, bool kitten, double wantScale)
    {
        kitten = kitten && def.Kitten > 0;
        if (kitten) wantScale *= def.Kitten;              // yavru küçük gösterilir; fizik de bu ölçekle küçülür
        wantScale *= def.Scale;
        if (!def.Coats.Contains(coat)) coat = def.Coats[0];
        cell = def.Cell;
        logical = def.Logical;
        // kopya alınır: dosya kilitli kalırsa güncelleme (git pull) onu değiştiremez
        using (var file = new Bitmap(Path.Combine(def.Dir, coat + (kitten ? "-kitten" : "") + ".png"))) sheet = new Bitmap(file);
        Size = (int)Math.Round(def.Logical * wantScale);
        Scale = Size / def.Logical;
    }

    // Sayfadan kesilen kare; sabit kareler keskin ölçeklenir, tutulurken döndürülenler hızlı PArgb formatında tutulur
    Bitmap Source(AnimInfo a, int frame, bool keep)
    {
        long key = ((long)a.Row << 32) + frame;
        Bitmap from;
        if (keep && sources.TryGetValue(key, out from)) return from;
        int m = keep ? Math.Max(1, (int)Math.Ceiling((double)Size / cell))
            : Size % cell == 0 ? Math.Max(1, Size / cell) : Math.Min(4, Math.Max(2, (int)Math.Ceiling((double)Size / cell) * 2));
        PixelFormat fmt = keep ? PixelFormat.Format32bppPArgb : PixelFormat.Format32bppArgb;
        from = sheet.Clone(new Rectangle(frame * cell, a.Row * cell, cell, cell), fmt);
        if (m > 1)
        {
            var up = new Bitmap(cell * m, cell * m, fmt);
            using (Graphics u = Graphics.FromImage(up))
            {
                u.InterpolationMode = InterpolationMode.NearestNeighbor; u.PixelOffsetMode = PixelOffsetMode.Half;
                u.DrawImage(from, new Rectangle(0, 0, up.Width, up.Height), 0, 0, cell, cell, GraphicsUnit.Pixel);
            }
            from.Dispose();
            from = up;
        }
        if (keep) sources[key] = from;
        return from;
    }

    void EnsureRot()
    {
        if (rotHbmp != IntPtr.Zero) return;
        int rw = Size + 2 * Pad;
        var bmi = new Native.BITMAPINFOHEADER { biSize = 40, biWidth = rw, biHeight = -rw, biPlanes = 1, biBitCount = 32 };
        rotHbmp = Native.CreateDIBSection(IntPtr.Zero, ref bmi, 0, out rotBits, IntPtr.Zero, 0);
        if (rotHbmp == IntPtr.Zero) return;
        rotBmp = new Bitmap(rw, rw, rw * 4, PixelFormat.Format32bppPArgb, rotBits);
        rotG = Graphics.FromImage(rotBmp);
        rotG.InterpolationMode = InterpolationMode.Bilinear;
        rotG.PixelOffsetMode = PixelOffsetMode.Half;
        rotG.SmoothingMode = SmoothingMode.None;
        rotG.CompositingQuality = CompositingQuality.HighSpeed;
        rotAttr = new ImageAttributes();
        rotAttr.SetWrapMode(WrapMode.TileFlipXY);
    }

    // Sabit kare (döndürülmemiş) üretimi
    Bitmap Draw(AnimInfo a, int frame, int dir)
    {
        var bmp = new Bitmap(Size, Size, PixelFormat.Format32bppArgb);
        Bitmap from = Source(a, frame, false);
        try
        {
            using (Graphics g = Graphics.FromImage(bmp))
            using (var attr = new ImageAttributes())
            {
                g.InterpolationMode = from.Width == Size ? InterpolationMode.NearestNeighbor : InterpolationMode.HighQualityBilinear;
                g.PixelOffsetMode = PixelOffsetMode.Half;
                g.SmoothingMode = SmoothingMode.HighQuality;
                if (dir < 0) { g.TranslateTransform(Size, 0); g.ScaleTransform(-1, 1); }
                attr.SetWrapMode(WrapMode.TileFlipXY);
                g.DrawImage(from, new Rectangle(0, 0, Size, Size), 0, 0, from.Width, from.Height, GraphicsUnit.Pixel, attr);
            }
        }
        finally { from.Dispose(); }
        return bmp;
    }

    // Saklanan kare; DeleteObject edilmez (Dispose eder)
    public IntPtr Frame(AnimInfo a, int frame, int dir)
    {
        long key = ((long)a.Row << 32) | ((long)frame << 1) | (dir > 0 ? 1L : 0L);
        IntPtr h;
        if (cache.TryGetValue(key, out h)) return h;
        using (Bitmap b = Draw(a, frame, dir)) h = b.GetHbitmap(Color.FromArgb(0));
        cache[key] = h;
        return h;
    }

    // Döndürülmüş kare (tutulurken sallanma), kalıcı DIBSection üstüne sıfır ayırımla çizilir (DeleteObject edilmez)
    public IntPtr Rotated(AnimInfo a, int frame, int dir, double angle)
    {
        EnsureRot();
        if (rotHbmp == IntPtr.Zero) return IntPtr.Zero;
        Bitmap from = Source(a, frame, true);
        rotG.ResetTransform();
        rotG.Clear(Color.Transparent);
        rotG.TranslateTransform(Pad, Pad);
        float px = (float)((dir > 0 ? a.AnchorX : logical - a.AnchorX) * Scale), py = (float)(a.AnchorY * Scale);
        rotG.TranslateTransform(px, py);
        rotG.RotateTransform((float)(angle * 180 / Math.PI));
        rotG.TranslateTransform(-px, -py);
        if (dir < 0) { rotG.TranslateTransform(Size, 0); rotG.ScaleTransform(-1, 1); }
        rotG.DrawImage(from, new Rectangle(0, 0, Size, Size), 0, 0, from.Width, from.Height, GraphicsUnit.Pixel, rotAttr);
        rotG.Flush(FlushIntention.Sync);
        return rotHbmp;
    }

    public void Dispose()
    {
        if (rotAttr != null) { rotAttr.Dispose(); rotAttr = null; }
        if (rotG != null) { rotG.Dispose(); rotG = null; }
        if (rotBmp != null) { rotBmp.Dispose(); rotBmp = null; }
        if (rotHbmp != IntPtr.Zero) { Native.DeleteObject(rotHbmp); rotHbmp = IntPtr.Zero; }
        foreach (IntPtr h in cache.Values) Native.DeleteObject(h);
        cache.Clear();
        foreach (Bitmap b in sources.Values) b.Dispose();
        sources.Clear();
        sheet.Dispose();
    }
}

class PetWindow : Form
{
    PetDef def;
    readonly Pet pet;
    Sprites sprites;
    readonly Timer timer = new Timer();
    readonly Stopwatch clock = Stopwatch.StartNew();
    double last;
    bool pressed, dragging;
    DateTime lastActive = DateTime.Now;                 // kullanıcının son hareketi; gizliyken ve kilitliyken de tutulur
    double awayFor;                                     // karşılanmayı bekleyen ayrılık süresi (dk)
    Point downAt;
    int topmostTick, ledgeTick, keyTick;
    bool leftDown;
    double avoidX1 = double.NaN, avoidX2;
    List<Ledge> ledges = new List<Ledge>();
    public Func<bool> Night, Flakes;                    // duvar kâğıdı gece mi, Aura bir şey yağdırıyor mu (ana program bağlar)
    public Func<bool> Hidden;                           // program kediyi gizlemek istiyor (elle, kilit, tam ekran)
    public ContextMenuStrip PopupMenu;
    readonly List<MarkWindow> marks = new List<MarkWindow>();   // ekrandaki geçici çizikler ve pati izleri
    BubbleWindow bubble;                                // hatırlatma ya da kısa selamlama balonu (yoksa null)
    bool passiveBubble;
    IntPtr lastBmp;
    int lastX = int.MinValue, lastY, lastPad;

    public Pet Pet { get { return pet; } }
    public PetDef Def { get { return def; } }
    public bool Second;                                 // ikinci canlı
    public Screen Area;                                 // canlının yaşadığı ekran
    static readonly Random seeds = new Random();        // aynı anda açılan canlılar birbirinin eşi davranmasın

    public PetWindow(PetDef def, Screen area)
    {
        this.def = def;
        Area = area;
        pet = new Pet(def.Anims, seeds.Next());
        pet.SetAnims(def.Anims, def.FeetX, def.FeetY, def.Move);
        FormBorderStyle = FormBorderStyle.None;
        ShowInTaskbar = false;
        StartPosition = FormStartPosition.Manual;
        Text = "Alive";
        timer.Interval = 33;                            // ~30 fps
        timer.Tick += delegate { Tick(); };
        pet.Mark = delegate(string kind, double x, double y) { if (marks.Count < 6) marks.Add(new MarkWindow(kind, x, y, pet.Scale, pet.Dir)); };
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

    // Maskot değişince tanım ve animasyon listesi güncellenir, kareler yeniden üretilir
    public void SetPet(PetDef nextDef, string coat, bool kitten, int size)
    {
        def = nextDef;
        pet.SetAnims(def.Anims, def.FeetX, def.FeetY, def.Move);
        Configure(coat, kitten, size);
    }

    // Cins, yaş ya da boy değişince kareler yeniden üretilir
    public void Configure(string coat, bool kitten, int size)
    {
        lastBmp = IntPtr.Zero;
        double dpi = Native.DpiAt(Area.Bounds.Location) / 96.0;
        var next = new Sprites(def, coat, kitten, size / def.Logical * dpi);
        if (sprites != null) sprites.Dispose();
        sprites = next;
        pet.Scale = sprites.Scale;
    }

    World CurrentWorld()
    {
        Rectangle r = Area.WorkingArea, b = Area.Bounds;   // görev çubuğu dışında kalan alan: alt kenarı görev çubuğunun üstü
        var w = new World(r.Left, r.Top, r.Right, r.Bottom);
        // görev çubuğu alttaysa saat sağ uçta: masaüstünü göster şeridi ve bildirim simgesinin solunda, ortası ≈72 px içeride
        if (r.Bottom < b.Bottom && r.Right == b.Right) w.Clock = b.Right - 72 * Native.DpiAt(b.Location) / 96.0;
        return w;
    }

    protected override void OnShown(EventArgs e)
    {
        base.OnShown(e);
        World w = CurrentWorld();
        pet.Call(w.Left + (w.Right - w.Left) * (Pet.Home + seeds.NextDouble() * (0.95 - Pet.Home)), w);   // sağda, tepsinin yanında belirir
        last = clock.Elapsed.TotalSeconds;
        timer.Start();
    }

    // Hatırlatma: kedi oturur, başının üstünde balon çıkar; düğmeye basılınca balon kapanır ve cevap bildirilir
    public bool Asking { get { return bubble != null && !passiveBubble; } }
    public void Ask(string text, string ok, string later, Action<bool> answer, bool drink = false)
    {
        CloseBubble();
        passiveBubble = false;
        bubble = new BubbleWindow(Area.Bounds.Location, text, ok, later);
        bubble.Answer = delegate(bool yes) { CloseBubble(); answer(yes); };
        pet.Wait(true, drink);
    }

    // Kısa selamlama / özel an balonu: kediyi oturtmaz, kendiliğinden ya da tıklanınca kapanır
    public void Say(string text, double secs)
    {
        if (Asking) return;
        CloseBubble();
        passiveBubble = true;
        bubble = new BubbleWindow(Area.Bounds.Location, text, secs);
        bubble.Answer = delegate { CloseBubble(); };
    }

    void CloseBubble()
    {
        if (bubble == null) return;
        bubble.Answer = null;
        bubble.Close(); bubble.Dispose(); bubble = null;
        if (!passiveBubble) pet.Wait(false);
        passiveBubble = false;
    }

    // Ekran değişti: kedi yeni ekranın içine düşer (gizliyse gösterilmez)
    public void Relocate()
    {
        World w = CurrentWorld();
        pet.Call(w.Left + (w.Right - w.Left) * 0.7, w);
    }

    void Tick()
    {
        double now = clock.Elapsed.TotalSeconds, dt = now - last;
        last = now;
        uint idle = Native.IdleMs();
        DateTime clockNow = DateTime.Now;
        if (idle < 3000)
        {
            double gone = (clockNow - lastActive).TotalMinutes;
            if (gone > 10) awayFor = gone;              // kilit ve uyku da sayılır; canlı görününce karşılar
            lastActive = clockNow;
        }
        bool hide = Hidden != null && Hidden();
        for (int i = marks.Count - 1; i >= 0; i--) if (hide || !marks[i].Fade()) { marks[i].Close(); marks[i].Dispose(); marks.RemoveAt(i); }
        if (hide)
        {
            if (Visible) { CancelDrag(); Hide(); lastBmp = IntPtr.Zero; }
            if (bubble != null) { bubble.ResetFade(); if (bubble.Visible) bubble.Hide(); }
            return;
        }
        if (!Visible) Show();
        if (bubble != null && bubble.Expired) CloseBubble();

        int hour = clockNow.Hour;
        pet.Hour = clockNow.TimeOfDay.TotalHours;
        pet.Drowsy = hour >= 23 || hour < 7 || idle > 3 * 60000 || (Night != null && Night());   // duvar kâğıdında gece: o da uykulu
        pet.Flakes = Flakes != null && Flakes();
        pet.UserActive = idle < 3000;
        if (awayFor > 0) { pet.Welcome(awayFor > 60); awayFor = 0; }   // uzun aradan dönen kullanıcıyı karşılar
        Point c = Cursor.Position;
        if (pet.Polite)
        {
            // yazıyor (hangi tuş olduğuna bakılmaz) ya da kedinin yakınına tıkladı: çalıştığı pencereden uzak durur
            if (++keyTick >= 3) { keyTick = 0; if (Native.AnyKeyDown()) pet.Hush(); }
            bool lb = (Native.GetAsyncKeyState(0x01) & 0x8000) != 0, onPet = pet.OverPet(c.X, c.Y);
            if (lb && !leftDown && !pressed && !onPet && Math.Abs(c.X - pet.X) < 150 * pet.Scale && c.Y >= pet.Y - 150 * pet.Scale && c.Y <= pet.Y + 4 * pet.Scale) pet.Hush();
            leftDown = lb;
        }
        if (pressed && !dragging && (Math.Abs(c.X - downAt.X) > 4 || Math.Abs(c.Y - downAt.Y) > 4))
        {
            dragging = true;
            pet.Grab(c.X, c.Y);
        }
        if (dragging) pet.Drag(c.X, c.Y, dt);
        else pet.See(c.X, c.Y, dt);
        int interval = dragging ? 10 : pet.Flying ? 16 : 33;   // tutarken imleci ve sallanmayı, uçarken hızlı yolu akıcı izler (~60 fps), sonra ~30 fps
        if (timer.Interval != interval) timer.Interval = interval;
        World w = CurrentWorld();
        // pencere kenarları tutulmuyorken 150 ms'de bir okunur
        if (!dragging && ++ledgeTick >= 5)
        {
            ledgeTick = 0;
            if (!pet.Hushed || !Desktop.FrontSpan(Area.WorkingArea, pet.Roams ? w.Floor - w.Top : 90 * pet.Scale, out avoidX1, out avoidX2)) avoidX1 = double.NaN;
            ledges = pet.CanUseWindows ? Desktop.Ledges(Area.WorkingArea, 120 * pet.Scale, (pet.Roams ? 50 : 110) * pet.Scale) : new List<Ledge>();
        }
        w.Ledges = ledges;
        w.AvoidX1 = avoidX1; w.AvoidX2 = avoidX2;
        pet.Update(dt, w);
        Render();
        if (bubble != null) bubble.Place(pet.X + pet.Dir * 12 * pet.Scale, pet.Y - pet.HeadUp * pet.Scale, Area.WorkingArea);
        // görev çubuğuna tıklanınca o öne geçer; kedi ve balon yeniden en üste alınır
        if (++topmostTick >= 60)
        {
            topmostTick = 0;
            RaiseTopmost();
        }
    }

    public void RaiseTopmost()
    {
        if (!Visible || IsDisposed) return;
        Native.RaiseTopmost(Handle);
        if (bubble != null) bubble.RaiseTopmost();
    }

    void Render()
    {
        if (sprites == null) return;
        AnimInfo a = def.Anims[pet.Anim];
        int frame = pet.Frame, dir = pet.Dir;
        bool rotated = (pet.State == PetState.Held || pet.Roams) && Math.Abs(pet.Angle) > (pet.State == PetState.Held ? 0.005 : 0.04);
        IntPtr bmp = rotated ? sprites.Rotated(a, frame, dir, pet.Angle) : IntPtr.Zero;
        if (bmp == IntPtr.Zero) { rotated = false; bmp = sprites.Frame(a, frame, dir); }
        double s = sprites.Scale, ax = dir > 0 ? a.AnchorX : def.Logical - a.AnchorX;
        int pad = rotated ? sprites.Pad : 0;
        var dst = new Native.POINT((int)Math.Round(pet.X - ax * s) - pad, (int)Math.Round(pet.Y - a.AnchorY * s) - pad);
        if (!rotated && bmp == lastBmp && dst.X == lastX && dst.Y == lastY && pad == lastPad) return;
        var size = new Native.SIZE(sprites.Size + 2 * pad, sprites.Size + 2 * pad);
        var src = new Native.POINT(0, 0);
        var blend = new Native.BLENDFUNCTION { Op = 0, Flags = 0, Alpha = 255, Format = 1 /* AC_SRC_ALPHA */ };
        IntPtr screen = Native.GetDC(IntPtr.Zero), mem = Native.CreateCompatibleDC(screen);
        IntPtr old = Native.SelectObject(mem, bmp);
        Native.UpdateLayeredWindow(Handle, screen, ref dst, ref size, mem, ref src, 0, ref blend, 2 /* ULW_ALPHA */);
        Native.SelectObject(mem, old);
        Native.DeleteDC(mem);
        Native.ReleaseDC(IntPtr.Zero, screen);
        if (rotated) lastBmp = IntPtr.Zero;
        else { lastBmp = bmp; lastX = dst.X; lastY = dst.Y; lastPad = pad; }
    }

    protected override void OnMouseDown(MouseEventArgs e)
    {
        base.OnMouseDown(e);
        if (e.Button == MouseButtons.Left) { pressed = true; dragging = false; downAt = Cursor.Position; }
    }

    protected override void OnMouseUp(MouseEventArgs e)
    {
        base.OnMouseUp(e);
        if (e.Button == MouseButtons.Right && PopupMenu != null) { PopupMenu.Show(Cursor.Position); return; }
        if (e.Button != MouseButtons.Left || !pressed) return;
        pressed = false;
        if (dragging) { dragging = false; ledgeTick = 5; pet.Release(); }
        else pet.Pat();
    }

    protected override void OnMouseCaptureChanged(EventArgs e)
    {
        base.OnMouseCaptureChanged(e);
        if (pressed && !Capture) CancelDrag();             // fare yakalaması kaybolursa (ör. Alt+Tab) kedi düşer
    }

    void CancelDrag()
    {
        if (dragging) { ledgeTick = 5; pet.Release(); }
        pressed = dragging = false;
    }

    protected override void WndProc(ref Message m)
    {
        if (m.Msg == 0x0021 /* WM_MOUSEACTIVATE */) { m.Result = (IntPtr)3 /* MA_NOACTIVATE */; return; }
        base.WndProc(ref m);
    }

    protected override void Dispose(bool disposing)
    {
        if (disposing) { timer.Dispose(); if (sprites != null) sprites.Dispose(); foreach (MarkWindow m in marks) m.Dispose(); if (bubble != null) bubble.Dispose(); }
        base.Dispose(disposing);
    }
}
