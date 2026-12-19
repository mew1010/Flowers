// Aura: ekran efektleri (kar, yağmur, yapraklar...). Bütün pencerelerin üstünde, tıklamayı geçiren tek saydam pencere; çizimler AuraFx.cs'te.
// Ayar sayfası prototype/aura/settings.html; app.html içinde Flowers ve Alive sayfalarıyla yan yana durur, iletiler "app":"aura" ile ayrılır.
// Kapalıyken pencere, tuval ve zamanlayıcı hiç kurulmaz; tam ekran bir uygulama (oyun, video) öndeyken pencere gizlenir ve çizim durur.

using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Runtime.InteropServices;
using System.Windows.Forms;

// %LOCALAPPDATA%\Flowers\aura.json; yalnız tanınan değerler kabul edilir
static class AuraSettings
{
    static readonly string FilePath = Path.Combine(Log.DataDir, "aura.json");
    public static bool On;                              // varsayılan kapalı: güncelleme ekranı kendiliğinden kar yağdırmasın
    public static string Effect = "snow";
    public static int Level = 2;                        // 1 hafif, 2 orta, 3 yoğun
    public static string Monitor = "";                  // efektin ekranı (Screen.DeviceName); boş = birincil ekran

    public static void Load()
    {
        try
        {
            if (!File.Exists(FilePath)) return;
            var root = Json.Read(FilePath);
            if (root == null) return;
            object v;
            if (root.TryGetValue("on", out v) && v is bool) On = (bool)v;
            if (root.TryGetValue("effect", out v) && Array.IndexOf(AuraEffect.Ids, v as string) >= 0) Effect = (string)v;
            if (root.TryGetValue("level", out v) && v is int && (int)v >= 1 && (int)v <= 3) Level = (int)v;
            if (root.TryGetValue("monitor", out v) && v is string) Monitor = (string)v;
            Log.Write("Aura ayarları okundu: " + (On ? Effect + ", " + Level : "kapalı"));
        }
        catch (Exception ex) { Log.Write("Aura ayarları okunamadı (varsayılanlar kullanılacak): " + ex.Message); }
    }

    public static void Save()
    {
        try
        {
            Directory.CreateDirectory(Log.DataDir);
            Json.WriteAtomic(FilePath, Json.Obj("version", 1, "on", On, "effect", Effect, "level", Level, "monitor", Monitor));
        }
        catch (Exception ex) { Log.Write("Aura ayarları kaydedilemedi: " + ex.Message); }
    }

    public static Screen Pick() { return Settings.Find(Monitor); }
}

class AuraHost : IDisposable
{
    readonly Func<bool> hostHidden;                     // oturum kilitli ya da ekran kapalı
    readonly Action<string> send;                       // ayar penceresine ileti (pencere kapalıysa yutulur)
    AuraWindow win;
    DateTime saveDue = DateTime.MaxValue, nextCheck = DateTime.MinValue;
    string lastState = "";
    int logLines;

    readonly AuraWindow.CatProbe cat;                   // kedinin ayakları (canlı kapalıysa ya da yoksa null)
    readonly Action onRaised;                           // Aura öne çıkınca canlıyı üstünde tutar (z-sırası titremez)

    public AuraHost(Func<bool> hostHidden, Action<string> send, AuraWindow.CatProbe cat, Action onRaised)
    {
        this.hostHidden = hostHidden;
        this.cat = cat;
        this.onRaised = onRaised;
        this.send = send;
        AuraSettings.Load();
        Apply();
    }

    void Post(params object[] kv)
    {
        var o = Json.Obj(kv);
        o["app"] = "aura";                              // app.html iletiyi Aura sayfasına yönlendirir
        send(Json.Stringify(o));
    }

    // Açık-kapalı, efekt, seviye ve ekran ayarlara uydurulur; kapalıyken hiçbir şey tutulmaz
    void Apply()
    {
        if (!AuraSettings.On)
        {
            if (win != null) { win.Close(); win.Dispose(); win = null; Log.Write("Aura kapatıldı"); }
            return;
        }
        if (win == null) win = new AuraWindow { Cat = cat, Raised = onRaised };
        win.Paused = hostHidden() || PetHost.FullscreenFront(AuraSettings.Pick());   // açılırken tam ekran uygulama öndeyse hiç gösterilmez
        win.Configure(AuraSettings.Pick(), AuraSettings.Effect, AuraSettings.Level);
        nextCheck = DateTime.MinValue;
    }

    public void Refresh() { nextCheck = DateTime.MinValue; }                 // bir sonraki Tick duraklatma durumunu hemen yeniden okur

    public void ScreensChanged()
    {
        Post("t", "monitors", "monitors", Settings.MonitorList(), "monitor", AuraSettings.Monitor);
        if (win != null) win.Configure(AuraSettings.Pick(), AuraSettings.Effect, AuraSettings.Level);
    }

    public void Handle(Dictionary<string, object> m, Dictionary<string, object> common)
    {
        object t, v;
        m.TryGetValue("t", out t);
        m.TryGetValue("v", out v);
        switch (t as string)
        {
            case "hello":
            {
                lastState = "";
                var init = Json.Obj("t", "init", "on", AuraSettings.On, "effect", AuraSettings.Effect, "level", AuraSettings.Level,
                    "effects", new List<object>(AuraEffect.Ids), "monitors", Settings.MonitorList(), "monitor", AuraSettings.Monitor);
                foreach (var kv in common) init[kv.Key] = kv.Value;
                init["app"] = "aura";
                send(Json.Stringify(init));
                break;
            }
            case "log":                                 // sayfadaki hata (en çok 8 kez, kısaltılır)
                if (v is string && logLines++ < 8) Log.Write("Aura sayfası: " + ((string)v).Substring(0, Math.Min(((string)v).Length, 300)));
                break;
            case "pref":
                object key;
                if (m.TryGetValue("key", out key)) SetPref(key as string, v);
                break;
        }
    }

    // Değerler yalnız tanınan listelerden kabul edilir
    void SetPref(string key, object v)
    {
        if (key == "on" && v is int) AuraSettings.On = (int)v == 1;
        else if (key == "effect" && Array.IndexOf(AuraEffect.Ids, v as string) >= 0) AuraSettings.Effect = (string)v;
        else if (key == "level" && v is int && (int)v >= 1 && (int)v <= 3) AuraSettings.Level = (int)v;
        else if (key == "monitor" && v is string && Settings.KnownMonitor((string)v, false)) AuraSettings.Monitor = (string)v;
        else return;
        Log.Write("Tercih: aura " + key + " = " + v);
        Apply();
        saveDue = DateTime.Now.AddMilliseconds(600);
    }

    // Yarım saniyede bir (HostContext.Watch)
    public void Tick(bool settingsOpen)
    {
        if (DateTime.Now >= saveDue) { saveDue = DateTime.MaxValue; AuraSettings.Save(); }
        if (win != null && DateTime.Now >= nextCheck)
        {
            nextCheck = DateTime.Now.AddMilliseconds(450);
            win.Paused = hostHidden() || PetHost.FullscreenFront(AuraSettings.Pick());
            win.SetFloor(AuraSettings.Pick());          // görev çubuğu taşındı ya da gizlenme ayarı değişti
        }
        if (settingsOpen)                               // ayar sayfasında "şu an ne yapıyor" yazısı
        {
            string st = !AuraSettings.On ? "off" : win == null ? "off" : win.Paused ? "paused" : "running";
            if (st != lastState) { lastState = st; Post("t", "state", "v", st); }
        }
    }

    public void Dispose()
    {
        if (saveDue != DateTime.MaxValue) AuraSettings.Save();
        if (win != null) { win.Close(); win.Dispose(); win = null; }
    }
}

// Ekranın tamamını kaplayan, tıklamayı geçiren, her zaman üstte, piksel düzeyinde saydam pencere
sealed class AuraWindow : Form
{
    readonly Timer timer = new Timer();
    readonly Stopwatch clock = Stopwatch.StartNew();
    AuraCanvas canvas;
    AuraEffect fx;
    string fxId;
    const int TargetRows = 360;
    int level = 2, scale = 3, bw, bh, frame, raiseTick;
    Rectangle bounds;
    IntPtr dc, bmp, bits, oldBmp;
    int[] pix;                                          // düşük çözünürlüklü efektlerde büyütülmüş kare (bw x bh)
    readonly AuraUpscaler up = new AuraUpscaler();
    bool paused;
    public delegate bool CatProbe(out double x, out double y, out bool moving);
    public CatProbe Cat;
    public Action Raised;

    public AuraWindow()
    {
        FormBorderStyle = FormBorderStyle.None;
        ShowInTaskbar = false;
        StartPosition = FormStartPosition.Manual;
        Text = "Aura";
        timer.Interval = 33;                            // ~30 fps
        timer.Tick += delegate { Step(); };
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

    // Fare hiçbir zaman bu pencereye "değmez": isabet sınaması her zaman altındaki pencereye geçer (imleç ve tıklamalar etkilenmez)
    protected override void WndProc(ref Message m)
    {
        if (m.Msg == 0x0084 /* WM_NCHITTEST */) { m.Result = (IntPtr)(-1) /* HTTRANSPARENT */; return; }
        base.WndProc(ref m);
    }

    // Tam ekran bir uygulama öndeyken (oyun, video): gizlenir, zamanlayıcı ve saat durur
    public bool Paused
    {
        get { return paused; }
        set
        {
            if (paused == value) return;
            paused = value;
            if (value) { clock.Stop(); timer.Stop(); if (Visible) Hide(); }
            else if (canvas != null) { clock.Start(); timer.Start(); Step(); }
        }
    }

    // Ekran, efekt ya da seviye değişti
    public void Configure(Screen screen, string id, int lv)
    {
        level = lv;
        if (id != fxId) { fx = AuraEffect.Create(id); fxId = id; }
        Rectangle b = screen.Bounds;
        int k = fx.Hi ? Math.Max(2, (int)Math.Round(b.Height / (double)TargetRows)) : 1;   // tuval katsayısı: Hi ise tampon ekranın kendisi
        if (canvas == null || b != bounds || canvas.K != k)
        {
            bounds = b;
            // tuval yüksekliği ~TargetRows piksel kalacak biçimde ekran büyütülür (1080p'de 3x); parçacıklar küçülsün diye düşürün, büyüsün diye artırın
            scale = Math.Max(2, (int)Math.Round(b.Height / (double)TargetRows));
            int lw = Math.Max(1, b.Width / scale), lh = Math.Max(1, b.Height / scale);
            bw = lw * scale; bh = lh * scale;
            canvas = new AuraCanvas(lw, lh, k);
            pix = k == 1 ? new int[bw * bh] : null;
            FreeBitmap();
            var bmi = new Native.BITMAPINFOHEADER { biSize = 40, biWidth = bw, biHeight = -bh, biPlanes = 1, biBitCount = 32 };
            IntPtr screenDc = Native.GetDC(IntPtr.Zero);
            dc = Native.CreateCompatibleDC(screenDc);
            Native.ReleaseDC(IntPtr.Zero, screenDc);
            bmp = Native.CreateDIBSection(IntPtr.Zero, ref bmi, 0, out bits, IntPtr.Zero, 0);
            if (bmp == IntPtr.Zero) { Log.Write("Aura: bitmap oluşturulamadı"); canvas = null; timer.Stop(); if (Visible) Hide(); return; }   // son kare ekranda donmasın
            oldBmp = Native.SelectObject(dc, bmp);
            SetBounds(b.Left, b.Top, bw, bh);
        }
        SetFloor(screen);
        if (!Visible && !paused) Show();
        if (!paused) { clock.Start(); timer.Start(); Step(); }
    }

    // Zemin görev çubuğunun üst kenarıdır (çalışma alanının altı); çubuk gizliyse ya da altta değilse ekranın dibi
    public void SetFloor(Screen screen)
    {
        if (canvas != null) canvas.Floor = Math.Max(0, Math.Min(canvas.H - 1, Math.Floor((screen.WorkingArea.Bottom - bounds.Top) / (double)scale) - 1));
    }

    // Kedi zemindeyse (ayakları çubuğun üstünde) tuvale x'ini ve yürüyüp yürümediğini bildirir
    void ProbeCat()
    {
        canvas.CatMoving = false;
        double x, y; bool mv;
        if (Cat == null || !Cat(out x, out y, out mv)) return;
        double dpi = Native.GetDpiForSystem() / 96.0;
        if (Math.Abs(y - (bounds.Top + (canvas.Floor + 1) * scale)) > 30 * dpi || x < bounds.Left || x >= bounds.Right) return;
        canvas.CatX = (x - bounds.Left) / scale;
        canvas.CatR = 36 * dpi / scale;
        canvas.CatMoving = mv;
    }

    void Step()
    {
        if (canvas == null || fx == null || paused) return;
        if (!Visible) Show();
        canvas.Clear();
        canvas.Outline = fx.Outlined;
        ProbeCat();
        fx.Draw(canvas, clock.Elapsed.TotalSeconds, level, frame++);
        int[] frameBuf = canvas.Buf;
        if (canvas.K == 1) { up.Run(canvas, scale, pix); frameBuf = pix; }
        Marshal.Copy(frameBuf, 0, bits, frameBuf.Length);
        var dst = new Native.POINT(bounds.Left, bounds.Top);
        var size = new Native.SIZE(bw, bh);
        var from = new Native.POINT(0, 0);
        var blend = new Native.BLENDFUNCTION { Op = 0, Flags = 0, Alpha = 255, Format = 1 /* AC_SRC_ALPHA */ };
        IntPtr screen = Native.GetDC(IntPtr.Zero);
        Native.UpdateLayeredWindow(Handle, screen, ref dst, ref size, dc, ref from, 0, ref blend, 2 /* ULW_ALPHA */);
        Native.ReleaseDC(IntPtr.Zero, screen);
        if (++raiseTick >= 60)                          // iki saniyede bir: başka üstte-duran pencerelerin altında kalmasın
        {
            raiseTick = 0;
            Native.RaiseTopmost(Handle);
            if (Raised != null) Raised();
        }
    }

    void FreeBitmap()
    {
        if (dc != IntPtr.Zero)
        {
            if (oldBmp != IntPtr.Zero) Native.SelectObject(dc, oldBmp);
            Native.DeleteDC(dc);
            dc = IntPtr.Zero; oldBmp = IntPtr.Zero;
        }
        if (bmp != IntPtr.Zero) { Native.DeleteObject(bmp); bmp = IntPtr.Zero; }
    }

    protected override void Dispose(bool disposing)
    {
        if (disposing) { timer.Stop(); timer.Dispose(); }
        FreeBitmap();
        base.Dispose(disposing);
    }
}
