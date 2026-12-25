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
    public static bool SnowDrift = true;                // kar birikmesi açık mı (yalnız Kar efektinde kullanılır)
    public static int SnowDepth = 2;                    // kar birikme yoğunluğu: 1 az, 2 orta, 3 bol
    public static bool Sound;                           // efektin sesi; varsayılan kapalı: güncelleme kendiliğinden ses çıkarmasın
    public static int Vol = 50;                         // 0..100
    public static string Monitor = "";                  // efektin ekranı (Screen.DeviceName); boş = birincil ekran, "*" = tüm ekranlar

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
            if (root.TryGetValue("snowDrift", out v) && v is bool) SnowDrift = (bool)v;
            if (root.TryGetValue("snowDepth", out v) && v is int && (int)v >= 1 && (int)v <= 3) SnowDepth = (int)v;
            if (root.TryGetValue("sound", out v) && v is bool) Sound = (bool)v;
            if (root.TryGetValue("vol", out v) && v is int && (int)v >= 0 && (int)v <= 100) Vol = (int)v;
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
            Json.WriteAtomic(FilePath, Json.Obj("version", 1, "on", On, "effect", Effect, "level", Level,
                "snowDrift", SnowDrift, "snowDepth", SnowDepth, "sound", Sound, "vol", Vol, "monitor", Monitor));
            CloudSync.MarkDirty();
        }
        catch (Exception ex) { Log.Write("Aura ayarları kaydedilemedi: " + ex.Message); }
    }

    public static Dictionary<string, object> ExportPortable()
    {
        return Json.Obj("on", On, "effect", Effect, "level", Level, "snowDrift", SnowDrift, "snowDepth", SnowDepth, "sound", Sound, "vol", Vol);
    }

    public static void ImportPortable(Dictionary<string, object> root)
    {
        if (root == null) return;
        object v;
        if (root.TryGetValue("on", out v) && v is bool) On = (bool)v;
        if (root.TryGetValue("effect", out v) && Array.IndexOf(AuraEffect.Ids, v as string) >= 0) Effect = (string)v;
        if (root.TryGetValue("level", out v) && v is int && (int)v >= 1 && (int)v <= 3) Level = (int)v;
        if (root.TryGetValue("snowDrift", out v) && v is bool) SnowDrift = (bool)v;
        if (root.TryGetValue("snowDepth", out v) && v is int && (int)v >= 1 && (int)v <= 3) SnowDepth = (int)v;
        if (root.TryGetValue("sound", out v) && v is bool) Sound = (bool)v;
        if (root.TryGetValue("vol", out v) && v is int && (int)v >= 0 && (int)v <= 100) Vol = (int)v;
    }
}

class AuraHost : IDisposable
{
    readonly Func<bool> hostHidden;                     // oturum kilitli ya da ekran kapalı
    readonly Action<string> send;                       // ayar penceresine ileti (pencere kapalıysa yutulur)
    readonly List<AuraWindow> wins = new List<AuraWindow>();   // seçili her ekranda bir pencere; Aura kapalıyken boş
    readonly AuraSound sound;
    DateTime saveDue = DateTime.MaxValue, nextCheck = DateTime.MinValue;
    string lastState = "";
    int logLines;

    readonly AuraWindow.CatProbe cat;                   // kedinin ayakları (canlı kapalıysa ya da yoksa null)
    readonly Action onRaised;                           // Aura öne çıkınca canlıyı üstünde tutar (z-sırası titremez)

    public AuraHost(string soundDir, Func<bool> hostHidden, Action<string> send, AuraWindow.CatProbe cat, Action onRaised)
    {
        this.hostHidden = hostHidden;
        this.cat = cat;
        this.onRaised = onRaised;
        this.send = send;
        sound = new AuraSound(soundDir);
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
            if (wins.Count > 0) { Trim(0); Log.Write("Aura kapatıldı"); }
            ApplySound();
            return;
        }
        List<Screen> screens = Settings.PickAll(AuraSettings.Monitor);
        Trim(screens.Count);
        for (int i = 0; i < screens.Count; i++)
        {
            if (i == wins.Count) wins.Add(new AuraWindow { Cat = cat, Raised = onRaised, Popped = sound.Pop, Phase = i * 23.7 });
            wins[i].Paused = hostHidden() || PetHost.FullscreenFront(screens[i]);   // açılırken tam ekran uygulama öndeyse hiç gösterilmez
            wins[i].Configure(screens[i], AuraSettings.Effect, AuraSettings.Level, AuraSettings.SnowDrift, AuraSettings.SnowDepth);
        }
        ApplySound();
        nextCheck = DateTime.MinValue;
    }

    void Trim(int count)
    {
        for (int i = wins.Count - 1; i >= count; i--) { wins[i].Close(); wins[i].Dispose(); wins.RemoveAt(i); }
    }

    // Efekt en az bir ekranda görünürken çalar; tam ekran uygulamada, kilitte ve (ayar açıksa) başka bir uygulama ses çalarken yumuşakça susar
    void ApplySound()
    {
        bool play = AuraSettings.On && AuraSettings.Sound && wins.Exists(w => !w.Paused) && !Settings.Ducked;
        sound.Set(play ? AuraSettings.Effect : null, Math.Pow(AuraSettings.Vol / 100.0, 1.5) * 1.6);   // kulağa eşit adımlı gelsin
    }

    public void ReloadFromSettings(Dictionary<string, object> common)
    {
        Apply();
        Handle(Json.Obj("t", "hello"), common);
    }

    public void Refresh() { nextCheck = DateTime.MinValue; }                 // bir sonraki Tick duraklatma durumunu hemen yeniden okur

    public void ScreensChanged()
    {
        Post("t", "monitors", "monitors", Settings.MonitorList(), "monitor", AuraSettings.Monitor);
        Apply();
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
                    "snowDrift", AuraSettings.SnowDrift, "snowDepth", AuraSettings.SnowDepth, "sound", AuraSettings.Sound, "vol", AuraSettings.Vol,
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
        else if (key == "snowDrift" && v is int) AuraSettings.SnowDrift = (int)v == 1;
        else if (key == "snowDepth" && v is int && (int)v >= 1 && (int)v <= 3) AuraSettings.SnowDepth = (int)v;
        else if (key == "sound" && v is int) AuraSettings.Sound = (int)v == 1;
        else if (key == "vol" && v is int && (int)v >= 0 && (int)v <= 100) { AuraSettings.Vol = (int)v; ApplySound(); saveDue = DateTime.UtcNow.AddMilliseconds(600); return; }   // kaydırırken pencere yeniden kurulmasın
        else if (key == "monitor" && v is string && Settings.KnownMonitor((string)v)) AuraSettings.Monitor = (string)v;
        else return;
        Log.Write("Tercih: aura " + key + " = " + v);
        Apply();
        saveDue = DateTime.UtcNow.AddMilliseconds(600);
    }

    // Yarım saniyede bir (HostContext.Watch)
    public void Tick(bool settingsOpen)
    {
        if (DateTime.UtcNow >= saveDue) { saveDue = DateTime.MaxValue; AuraSettings.Save(); }
        if (DateTime.UtcNow >= nextCheck)
        {
            nextCheck = DateTime.UtcNow.AddMilliseconds(450);
            foreach (AuraWindow w in wins)
            {
                w.Paused = hostHidden() || PetHost.FullscreenFront(w.Area);
                w.SetFloor();                           // görev çubuğu taşındı ya da gizlenme ayarı değişti
            }
        }
        ApplySound();
        if (settingsOpen)                               // ayar sayfasında "şu an ne yapıyor" yazısı
        {
            string st = wins.Count == 0 ? "off" : wins.Exists(w => !w.Paused) ? "running" : "paused";
            if (st != lastState) { lastState = st; Post("t", "state", "v", st); }
        }
    }

    public void Dispose()
    {
        if (saveDue != DateTime.MaxValue) AuraSettings.Save();
        sound.Dispose();
        Trim(0);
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
    int level = 2, snowDepth = 2, scale = 3, bw, bh, frame, raiseTick;
    bool snowDrift = true;
    double prevMouseX = double.NaN, prevMouseY = double.NaN, prevMouseT = double.NaN;
    Rectangle bounds, workArea;
    IntPtr dc, bmp, bits, oldBmp;
    int[] pix;                                          // düşük çözünürlüklü efektlerde büyütülmüş kare (bw x bh)
    readonly AuraUpscaler up = new AuraUpscaler();
    bool paused;
    public delegate bool CatProbe(Rectangle screen, out double x, out double y, out bool moving);
    public CatProbe Cat;
    public Action Raised;
    public double Phase;                                // zaman kayması: ekranlarda aynı kar tanesi aynı yerde olmasın
    public Screen Area { get; private set; }
    public Action<int, double> Popped;                  // patlayan köpük sayısı ve yeri

    public AuraWindow()
    {
        FormBorderStyle = FormBorderStyle.None;
        ShowInTaskbar = false;
        StartPosition = FormStartPosition.Manual;
        Text = "Aura";
        timer.Interval = 31;                            // ~32 fps; Windows zamanlayıcısı 15,6 ms adımlıdır, 33 yazılırsa 47 ms'ye (21 fps) yuvarlanır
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
            if (value) { clock.Stop(); timer.Stop(); prevMouseX = double.NaN; prevMouseT = double.NaN; if (Visible) Hide(); }
            else if (canvas != null) { clock.Start(); timer.Start(); Step(); }
        }
    }

    // Ekran, efekt ya da seviye değişti
    public void Configure(Screen screen, string id, int lv, bool drift, int depth)
    {
        Area = screen;
        level = lv;
        snowDrift = drift;
        snowDepth = depth;
        if (id != fxId) { fx = AuraEffect.Create(id); fxId = id; }
        Rectangle b = screen.Bounds;
        int k = fx.Hi ? Math.Max(2, (int)Math.Round(b.Height / (double)TargetRows)) : 1;   // tuval katsayısı: Hi ise tampon ekranın kendisi
        if (canvas == null || b != bounds || canvas.K != k)
        {
            bounds = b;
            prevMouseX = double.NaN; prevMouseT = double.NaN;
            // tuval yüksekliği ~TargetRows piksel kalacak biçimde ekran büyütülür (1080p'de 3x); parçacıklar küçülsün diye düşürün, büyüsün diye artırın
            scale = Math.Max(2, (int)Math.Round(b.Height / (double)TargetRows));
            int lw = Math.Max(1, b.Width / scale), lh = Math.Max(1, b.Height / scale);
            bw = lw * scale; bh = lh * scale;
            canvas = new AuraCanvas(lw, lh, k);
            frame = 0;                                  // yeni bitmap boş: ilk kare atlanmasın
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
        SetFloor();
        if (!Visible && !paused) Show();
        if (!paused) { clock.Start(); timer.Start(); Step(); }
    }

    // Zemin görev çubuğunun üst kenarıdır (çalışma alanının altı); çubuk gizliyse ya da altta değilse ekranın dibi
    public void SetFloor()
    {
        workArea = Area.WorkingArea;
        if (canvas != null) canvas.Floor = Math.Max(0, Math.Min(canvas.H - 1, Math.Floor((workArea.Bottom - bounds.Top) / (double)scale) - 1));
    }

    // Kedi ekrandaysa (görev çubuğunda ya da açık bir pencerenin üstünde) ayaklarının konumunu tuvale bildirir
    void ProbeCat()
    {
        canvas.CatMoving = false;
        canvas.CatY = double.NaN;
        double x, y; bool mv;
        if (Cat == null || !Cat(bounds, out x, out y, out mv)) return;
        double dpi = Native.DpiAt(bounds.Location) / 96.0;
        canvas.CatX = (x - bounds.Left) / scale;
        canvas.CatY = (y - bounds.Top) / scale;
        canvas.CatR = 36 * dpi / scale;
        canvas.CatMoving = mv;
    }

    // Fare konumu ve hızı: kar yığınından hızlı geçerken kar tozu savurur, sabun köpüğüne değince patlatır (tıklamayı hiç engellemez)
    void ProbeMouse(double tNow)
    {
        if (!fx.UsesMouse || fx.UsesLedges && !snowDrift) { canvas.MouseX = double.NaN; canvas.MouseY = double.NaN; prevMouseX = double.NaN; return; }
        Point mp = Cursor.Position;
        if (!bounds.Contains(mp)) { canvas.MouseX = double.NaN; canvas.MouseY = double.NaN; prevMouseX = double.NaN; return; }
        double mx = (mp.X - bounds.Left) / (double)scale, my = (mp.Y - bounds.Top) / (double)scale;
        double dt = double.IsNaN(prevMouseT) ? 0 : tNow - prevMouseT;
        if (!double.IsNaN(prevMouseX) && dt > 0.005 && dt < 0.25)
        {
            canvas.MouseVX = Math.Max(-900, Math.Min(900, (mx - prevMouseX) / dt));
            canvas.MouseVY = Math.Max(-900, Math.Min(900, (my - prevMouseY) / dt));
        }
        else { canvas.MouseVX = 0; canvas.MouseVY = 0; }
        canvas.MouseX = mx; canvas.MouseY = my;
        prevMouseX = mx; prevMouseY = my; prevMouseT = tNow;
    }

    // Açık pencerelerin görünen üst kenarları + görev çubuğu çizgisini örten pencereler (her kare güncellenir: sürükleme başlangıcında gecikme olmaz)
    void ProbeLedges()
    {
        canvas.FloorBlocks.Clear();
        if (!fx.UsesLedges || !snowDrift) { canvas.Ledges.Clear(); return; }
        double dpi = Native.DpiAt(bounds.Location) / 96.0;
        int floorCheckY = Math.Min(bounds.Bottom - 2, workArea.Bottom + 4);
        var blocks = new List<double[]>();
        var raw = Desktop.Ledges(workArea, 80 * dpi, 20 * dpi, floorCheckY, blocks);
        canvas.Ledges.Clear();
        for (int i = 0; i < raw.Count; i++)
        {
            Ledge l = raw[i];
            double x1 = Math.Max(0, (l.X1 - bounds.Left) / (double)scale);
            double x2 = Math.Min(canvas.W, (l.X2 - bounds.Left) / (double)scale);
            double y = (l.Y - bounds.Top) / (double)scale;
            if (x2 - x1 < 12 || y < 2 || y > canvas.Floor - 4) continue;
            canvas.Ledges.Add(new AuraLedge(l.Id, x1, x2, y, (l.Anchor - bounds.Left) / (double)scale));
        }
        for (int i = 0; i < blocks.Count; i++)
        {
            double x1 = Math.Max(0, (blocks[i][0] - bounds.Left) / (double)scale);
            double x2 = Math.Min(canvas.W, (blocks[i][1] - bounds.Left) / (double)scale);
            if (x2 - x1 >= 2) { canvas.FloorBlocks.Add(x1); canvas.FloorBlocks.Add(x2); }
        }
    }

    void Step()
    {
        if (canvas == null || fx == null || paused) return;
        if (!Visible) Show();
        double tNow = clock.Elapsed.TotalSeconds;
        canvas.Clear();
        canvas.Outline = fx.Outlined;
        canvas.SnowDrift = snowDrift;
        canvas.SnowDepth = snowDepth;
        ProbeCat();
        ProbeLedges();
        ProbeMouse(tNow);
        fx.Draw(canvas, tNow + Phase, level, frame++);
        if (fx.Pops > 0) { if (Popped != null) Popped(fx.Pops, fx.PopPan); fx.Pops = 0; }
        if (!fx.Same) Present();
        if (++raiseTick >= 60)                          // iki saniyede bir: başka üstte-duran pencerelerin altında kalmasın
        {
            raiseTick = 0;
            Native.RaiseTopmost(Handle);
            if (Raised != null) Raised();
        }
    }

    // Tuvali ekrana verir
    void Present()
    {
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
