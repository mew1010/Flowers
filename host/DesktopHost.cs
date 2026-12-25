// Flowers · masaüstü programı
//
// Yaptıkları:
//   1. Seçili ekranlara (ya da tüm ekranlara) masaüstü simgelerinin altına WebView2 ile tema sayfasını yerleştirir
//   2. Ayar penceresi (prototype/settings.html): tema seçimi, parametreler ve önbellek yönetimi; settings.json'a kaydedilir
//   3. Masaüstü simgelerinin yerini okur, tam ekran / gizli masaüstünde duraklatır, ses başka sese göre susar
//   4. Tepsi simgesinden duraklatma, güncelleme, ayar açma ve çıkış
//   5. Canlı (Alive, Pets.cs): görev çubuğunda dolaşan kedi; tepsi menüsü, güncelleme ve ayar penceresi bu programınkini kullanır
//   6. Aura (Aura.cs): bütün pencerelerin üstünde kar, yağmur, yaprak gibi ekran efektleri; tam ekran oyun ve videoda durur
//
// Windows'taki .NET Framework derleyicisiyle derlenir (C# 5), bkz. build.ps1.

using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Windows.Forms;
using Microsoft.Web.WebView2.WinForms;
using Microsoft.Win32;

static class Program
{
    public static readonly string ExitEventName = "FlowersHost_Exit" + InstallProfile.Suffix;
    public static readonly string MenuEventName = "FlowersHost_Menu" + InstallProfile.Suffix;
    public static readonly string SettingsEventName = "FlowersHost_Settings" + InstallProfile.Suffix;
    public static bool DevMode;

    // Çalışan örneğe haber ver (çık / menü aç / ayarlar)
    static void Signal(string name)
    {
        Native.AllowSetForegroundWindow(-1);            // çalışan örnek menüyü öne getirebilsin
        EventWaitHandle ev;
        if (EventWaitHandle.TryOpenExisting(name, out ev)) ev.Set();
    }

    [STAThread]
    static void Main(string[] args)
    {
        if (args.Length > 0 && args[0] == "--exit") { Signal(ExitEventName); return; }
        if (args.Length > 0 && args[0] == "--menu") { Signal(MenuEventName); return; }
        if (args.Length > 0 && args[0] == "--settings") { Signal(SettingsEventName); return; }
        bool fromAutostart = Array.IndexOf(args, "--autostart") >= 0;
        if (fromAutostart) AutoStartCheck.MarkLaunched();  // açılış kaydı (program zaten çalışıyor olsa bile)
        bool created;
        var mutex = new Mutex(true, "FlowersHost_Singleton" + InstallProfile.Suffix, out created);
        if (!created)
        {
            if (!fromAutostart) Signal(SettingsEventName); // zaten çalışıyor: yeniden açmak ayarları gösterir (oturum açılışında sessizce çıkar)
            return;
        }
        Log.Rotate();
        // Fiziksel pikselle çalışılır: simge koordinatları ve ekran boyutu fiziksel pikseldir
        if (!Native.SetProcessDpiAwarenessContext(new IntPtr(-4))) Native.SetProcessDPIAware();
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        Application.SetUnhandledExceptionMode(UnhandledExceptionMode.CatchException);
        Application.ThreadException += delegate(object s, ThreadExceptionEventArgs e) { Log.Write("İşlenmeyen hata: " + e.Exception); };
        AppDomain.CurrentDomain.UnhandledException += delegate(object s, UnhandledExceptionEventArgs e) { Log.Write("Ölümcül hata: " + e.ExceptionObject); };
        string exeDir = AppDomain.CurrentDomain.BaseDirectory;
        string pageDir = Path.GetFullPath(Path.Combine(exeDir, @"..\..\prototype"));
        string attach = "progman";
        bool autostart = false;                           // --autostart: oturum açılışı; ayar penceresi açılmaz
        foreach (string a in args)
        {
            if (a == "--legacy") attach = "legacy";
            else if (a == "--autostart") autostart = true;
            else if (a == "--dev") DevMode = true;
            else if (!a.StartsWith("--")) pageDir = a;
        }
        WallpaperForm.AttachMode = attach;
        Application.Run(new HostContext(pageDir, !autostart));
        GC.KeepAlive(mutex);
    }
}

// Tepsi ve ayar penceresi aynı simgeyi kullanır; derleme betiği simgeyi program klasörüne kopyalar.
static class AppIcon
{
    public static Icon Create()
    {
        return new Icon(Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "Flowers.ico"));
    }
}

// Duvar kâğıdı sesi kullanıcı tıklaması olmadan başlayabilsin diye otomatik oynatma izni verilir; NVIDIA RTX Video kapalı
static class WebEnv
{
    public static CoreWebView2CreationProperties Props()
    {
        return new CoreWebView2CreationProperties
        {
            UserDataFolder = Path.Combine(Log.DataDir, "WebView2"),
            AdditionalBrowserArguments = "--autoplay-policy=no-user-gesture-required --disable_direct_composition_video_overlays --disable_direct_composition_sw_video_overlays",
        };
    }
}

// Görünmez mesaj penceresi: genel kısayol, oturum kilidi ve ekranın açık / kapalı bildirimi
// shortcut: açılışta kilitsiz varsayılır, uzak masaüstü bağlantısının kopması izlenmez
class HotkeyWindow : NativeWindow, IDisposable
{
    public event EventHandler Pressed;
    public bool Locked { get; private set; }
    public bool DisplayOff { get; private set; }
    bool registered;
    IntPtr displayNotify;

    public HotkeyWindow()
    {
        var cp = new CreateParams();
        cp.Parent = new IntPtr(-3);                     // HWND_MESSAGE: yalnız mesaj penceresi
        CreateHandle(cp);
        if (!Native.WTSRegisterSessionNotification(Handle, 0 /* bu oturum */)) Log.Write("Oturum kilidi bildirimi alınamıyor");
        var displayState = new Guid("6fe69556-704a-47a0-8f24-c28d936fda47");   // GUID_CONSOLE_DISPLAY_STATE
        displayNotify = Native.RegisterPowerSettingNotification(Handle, ref displayState, 0);
        if (displayNotify == IntPtr.Zero) Log.Write("Ekran durumu bildirimi alınamıyor");
    }

    public bool Register(uint modifiers, Keys key)
    {
        registered = Native.RegisterHotKey(Handle, 1, modifiers, (uint)key);
        return registered;
    }

    protected override void WndProc(ref Message m)
    {
        if (m.Msg == 0x0312 /* WM_HOTKEY */ && Pressed != null) Pressed(this, EventArgs.Empty);
        if (m.Msg == 0x02B1 /* WM_WTSSESSION_CHANGE */)
        {
            long what = m.WParam.ToInt64();
            if (what == 7 /* kilitlendi */ || what == 8 /* açıldı */) Locked = what == 7;
        }
        if (m.Msg == 0x0218 /* WM_POWERBROADCAST */ && m.WParam.ToInt64() == 0x8013 /* PBT_POWERSETTINGCHANGE */)
        {
            int state = Marshal.ReadInt32(m.LParam, 20);            // GUID (16) + uzunluk (4) + değer: 0 kapalı, 1 açık, 2 kısık
            DisplayOff = state == 0;
            Log.Write("Ekran: " + (state == 0 ? "kapalı" : state == 1 ? "açık" : "kısık"));
        }
        base.WndProc(ref m);
    }

    public void Dispose()
    {
        if (registered) Native.UnregisterHotKey(Handle, 1);
        registered = false;
        if (displayNotify != IntPtr.Zero) Native.UnregisterPowerSettingNotification(displayNotify);
        displayNotify = IntPtr.Zero;
        if (Handle != IntPtr.Zero) { Native.WTSUnRegisterSessionNotification(Handle); DestroyHandle(); }
    }
}

// Programın yaşam döngüsü: tepsi simgesi hep durur; duvar kâğıdı pencereleri seçili ekranlarda çalışır
class HostContext : ApplicationContext
{
    public const string RunKey = @"Software\Microsoft\Windows\CurrentVersion\Run", RunName = "Flowers";
    static readonly MethodInfo ShowTrayMenu =
        typeof(NotifyIcon).GetMethod("ShowContextMenu", BindingFlags.Instance | BindingFlags.NonPublic);

    readonly string pageDir;
    Dictionary<string, List<string>> whatsNew;
    readonly NotifyIcon tray;
    readonly ToolStripMenuItem autoStartItem, settingsItem, updateItem, exitItem, panicItem;
    readonly ResourceMonitor monitor = new ResourceMonitor();
    readonly ResourceMonitor petMonitor = new ResourceMonitor { OwnOnly = true };   // canlı: yalnız ana program süreci
    PetHost pet;                                            // canlı (Alive); çizimleri bulunamazsa null
    AuraHost aura;                                          // ekran efektleri (Aura); başlatılamazsa null
    readonly AudioWatch audio = new AudioWatch();
    readonly AudioGate audioGate = new AudioGate();
    readonly System.Windows.Forms.Timer watch;
    readonly EventWaitHandle exitEvent, menuEvent, settingsEvent;
    readonly HotkeyWindow hotkey = new HotkeyWindow();
    readonly Queue<DateTime> restarts = new Queue<DateTime>();
    readonly List<WallpaperForm> forms = new List<WallpaperForm>();
    readonly List<WallpaperForm> deadForms = new List<WallpaperForm>();
    SettingsForm settingsWin;
    DateTime nextStart = DateTime.MaxValue, saveDue = DateTime.MaxValue;
    bool manualPause, exiting, planned, waitingDesktop;
    static readonly string[] Falling = { "snow", "leaves", "blossom", "dandelion" };   // kedinin patiyle yakalamaya çalıştığı Aura efektleri
    DateTime nightAt;
    bool night;

    // Duvar kâğıdı oynuyor ve gece ışığında mı (yarım dakikada bir bakılır): canlı da uykulu olur
    bool WallNight()
    {
        if (DateTime.UtcNow < nightAt) return night;
        nightAt = DateTime.UtcNow.AddSeconds(30);
        Dictionary<string, object> p; object v;
        int mode = Settings.Params.TryGetValue(Settings.Theme, out p) && p.TryGetValue("time", out v) ? Convert.ToInt32(v) : 1;
        return night = !manualPause && !panic && Place.Night(mode, DateTime.Now);
    }
    bool panic;                                             // acil durdurma: duvar kâğıdı, Alive ve Aura birlikte durur (kaydedilmez)
    string autoStartSw;
    string updateVersion, updateStatus = "", updateError = "";
    bool updateAuto, updateQuiet, updateBusy;
    string notifiedVersion;
    readonly System.Windows.Forms.Timer updateTimer = new System.Windows.Forms.Timer();
    Process updateProc;
    int updatePercent = -1;   // yalnız kurulurken; update.ps1'in yazdığı git ilerlemesinden (-1: bilinmiyor)
    const string VersionApiUrl = "https://api.github.com/repos/mew1010/Flowers/contents/tools/version.json?ref=main";
    const string VersionUrl = "https://raw.githubusercontent.com/mew1010/Flowers/main/tools/version.json";
    volatile bool checkReady;
    string checkLatest, checkError;
    DateTime nextStats = DateTime.MinValue;
    bool statsBusy;
    volatile string statsMessage, petStatsMessage;
    volatile bool audioBusy, audioResultReady, audioOtherPlaying;
    long displayDueTicks;

    new WallpaperForm MainForm
    {
        get
        {
            foreach (WallpaperForm f in forms) if (!f.IsSilent) return f;
            return forms.Count > 0 ? forms[0] : null;
        }
    }

    public HostContext(string pageDir, bool showSettings)
    {
        this.pageDir = pageDir;
        Log.Write("Başladı, sayfa klasörü: " + pageDir + (showSettings ? "" : " (otomatik başlatma)"));
        if (showSettings) autoStartSw = AutoStartCheck.Detect(IsAutoStart());
        Settings.Load();
        I18n.Load(pageDir, Settings.Lang);
        PrepareWhatsNew();
        ThreadPool.QueueUserWorkItem(delegate { Videos.CleanOrphans(pageDir); });
        exitEvent = new EventWaitHandle(false, EventResetMode.AutoReset, Program.ExitEventName);
        menuEvent = new EventWaitHandle(false, EventResetMode.AutoReset, Program.MenuEventName);
        settingsEvent = new EventWaitHandle(false, EventResetMode.AutoReset, Program.SettingsEventName);

        bool hotkeyOk = hotkey.Register(Native.MOD_CONTROL | Native.MOD_ALT | Native.MOD_NOREPEAT, Keys.H);
        hotkey.Pressed += delegate { ShowMenu(); };
        Log.Write(hotkeyOk ? "Ctrl+Alt+H kısayolu kaydedildi" : "Ctrl+Alt+H kısayolu kaydedilemedi (başka program kullanıyor olabilir)");

        autoStartItem = new ToolStripMenuItem(I18n.T("trayAutostart"), null, delegate { SetAutoStart(!autoStartItem.Checked); });
        autoStartItem.Checked = IsAutoStart();
        if (autoStartItem.Checked && AutoStartValue() != "")
        {
            try
            {
                if (CreateAutoStartShortcut())
                {
                    DeleteRunAutoStart();
                    Log.Write("Otomatik başlatma kullanıcının Başlangıç klasörüne taşındı");
                }
                else if (AutoStartValue().IndexOf("--autostart") < 0)
                    using (RegistryKey k = Registry.CurrentUser.CreateSubKey(RunKey))
                        k.SetValue(RunName, "\"" + Application.ExecutablePath + "\" --autostart");
            }
            catch (Exception ex) { Log.Write("Otomatik başlatma taşınamadı, eski kayıt duruyor: " + ex.Message); }
        }
        RemoveOldUpdaterShortcut();

        try
        {
            pet = new PetHost(Path.Combine(pageDir, @"alive\pets"), delegate { return hotkey.Locked || hotkey.DisplayOff || panic; },
                delegate { return whatsNew != null; }, delegate(string json) { if (settingsWin != null) settingsWin.Post(json); });
        }
        catch (Exception ex) { Log.Write("Canlı başlatılamadı: " + ex); }
        try { aura = new AuraHost(Path.Combine(pageDir, @"aura\sounds"), delegate { return hotkey.Locked || hotkey.DisplayOff || panic; }, delegate(string json) { if (settingsWin != null) settingsWin.Post(json); },
            pet == null ? (AuraWindow.CatProbe)null : pet.CatFeet, pet == null ? (Action)null : pet.RaiseTopmost); }
        catch (Exception ex) { Log.Write("Aura başlatılamadı: " + ex); }
        if (pet != null) pet.Link(WallNight, delegate { return aura != null && AuraSettings.On && Array.IndexOf(Falling, AuraSettings.Effect) >= 0; });

        var bold = new Font(SystemFonts.MenuFont, FontStyle.Bold);
        updateItem = new ToolStripMenuItem(UpdateItemText(), UpdateArrow(), delegate { CheckForUpdates(false); }) { Font = bold };
        settingsItem = new ToolStripMenuItem(I18n.T("traySettings"), null, delegate { OpenSettings(); }) { Font = bold };
        exitItem = new ToolStripMenuItem(I18n.T("trayExit"), null, delegate { Exit(); });
        panicItem = new ToolStripMenuItem(I18n.T("trayPanic"), null, delegate { SetPanic(!panic); });

        tray = new NotifyIcon();
        tray.Icon = AppIcon.Create();
        tray.Text = "Flowers";
        var menu = new ContextMenuStrip();
        menu.Items.AddRange(new ToolStripItem[] { updateItem, settingsItem, panicItem, autoStartItem, new ToolStripSeparator(), exitItem });
        if (pet != null) pet.SetMenu(menu);             // kediye sağ tık aynı menüyü açar
        menu.Opening += delegate { autoStartItem.Checked = IsAutoStart(); };
        tray.ContextMenuStrip = menu;
        tray.MouseUp += delegate(object s, MouseEventArgs e) { if (e.Button == MouseButtons.Left) OpenSettings(); };
        tray.Visible = true;
        ShowWelcomeOnce(hotkeyOk);

        SystemEvents.DisplaySettingsChanged += OnDisplayChanged;

        watch = new System.Windows.Forms.Timer();
        watch.Interval = 500;
        watch.Tick += delegate { Watch(); };
        watch.Start();
        updateTimer.Interval = 30000;
        updateTimer.Tick += delegate { updateTimer.Interval = 3600000; CheckForUpdates(true, true); };
        updateTimer.Start();
        StartForms();
        CloudSync.Load();
        if (showSettings) OpenSettings();
    }

    void OnDisplayChanged(object sender, EventArgs e)
    {
        Interlocked.Exchange(ref displayDueTicks, DateTime.UtcNow.AddMilliseconds(800).Ticks);
    }

    void ApplyTrayTexts()
    {
        settingsItem.Text = I18n.T("traySettings");
        autoStartItem.Text = I18n.T("trayAutostart");
        panicItem.Text = (panic ? I18n.T("trayPanicOn") : I18n.T("trayPanic"));
        updateItem.Text = UpdateItemText();
        exitItem.Text = I18n.T("trayExit");
    }

    static string UpdateItemText()
    {
        return I18n.T("trayUpdate") + "  ·  " + I18n.T("trayVersion", "version", CurrentVersion());
    }

    static Bitmap UpdateArrow()
    {
        var image = new Bitmap(16, 16);
        using (Graphics g = Graphics.FromImage(image))
        using (var back = new SolidBrush(Color.FromArgb(30, 160, 110)))
        {
            g.SmoothingMode = System.Drawing.Drawing2D.SmoothingMode.AntiAlias;
            g.FillEllipse(back, 0, 0, 15, 15);
            g.FillPolygon(Brushes.White, new[] { new PointF(7.5f, 3f), new PointF(12f, 8f), new PointF(9f, 8f), new PointF(9f, 12f), new PointF(6f, 12f), new PointF(6f, 8f), new PointF(3f, 8f) });
        }
        return image;
    }

    void BroadcastSettings()
    {
        foreach (WallpaperForm f in forms.ToArray())
            f.Post(SettingsMessage(f));
    }

    void SetPause(bool on)
    {
        manualPause = on;
        if (settingsWin != null) settingsWin.Post(Json.Stringify(Json.Obj("t", "paused", "v", on)));
    }

    // Acil durdurma: Alive ve Aura hemen gizlenir, duvar kâğıdı yarım saniye içinde durur (WallpaperForm.PollForeground)
    void SetPanic(bool on)
    {
        if (panic == on) return;
        panic = on;
        panicItem.Text = (on ? I18n.T("trayPanicOn") : I18n.T("trayPanic"));
        panicItem.Checked = on;
        Log.Write(on ? "Acil durdurma: hepsi durdu" : "Acil durdurma kalktı");
        if (settingsWin != null) settingsWin.Post(Json.Stringify(Json.Obj("t", "panic", "v", on)));
        if (aura != null) { aura.Refresh(); aura.Tick(settingsWin != null); }
    }

    void PrepareWhatsNew()
    {
        string cur = CurrentVersion(), seen = Settings.SeenVersion;
        if (seen == cur) return;
        if (seen != "")
        {
            try
            {
                var root = Json.Read(Path.Combine(pageDir, "whatsnew.json"));
                var versions = new List<string>();
                if (root != null) foreach (string k in root.Keys) if (IsNewer(k, seen) && !IsNewer(k, cur)) versions.Add(k);
                versions.Sort((a, b) => IsNewer(a, b) ? -1 : 1);
                var all = new Dictionary<string, List<string>>();
                foreach (string code in I18n.Supported)
                {
                    var lists = new List<List<string>>(); var majors = new List<bool>();
                    foreach (string v in versions)
                    {
                        var entry = root[v] as Dictionary<string, object>;
                        object list;
                        if (entry == null || (!entry.TryGetValue(code, out list) && !entry.TryGetValue("en", out list))) continue;
                        var one = new List<string>(); var arr = list as System.Collections.IEnumerable;
                        if (arr != null) foreach (object o in arr) if (o is string) one.Add((string)o);
                        object mj; bool major = entry.TryGetValue("major", out mj) && mj is bool && (bool)mj;
                        if (one.Count > 0) { lists.Add(one); majors.Add(major); }
                    }
                    const int MaxItems = 6;
                    var pick = new List<bool[]>(); int count = 0;
                    foreach (var l in lists) pick.Add(new bool[l.Count]);
                    for (int li = 0; li < lists.Count; li++)
                        for (int ii = 0; ii < (majors[li] ? 2 : 1) && ii < lists[li].Count; ii++) if (count < MaxItems) { pick[li][ii] = true; count++; }
                    for (int li = 0; li < lists.Count; li++)
                        for (int ii = 0; ii < lists[li].Count; ii++) if (!pick[li][ii] && count < MaxItems) { pick[li][ii] = true; count++; }
                    var items = new List<string>(); int top = 0;
                    for (int li = 0; li < lists.Count; li++) for (int ii = 0; ii < lists[li].Count; ii++)
                        if (pick[li][ii]) { if (majors[li] && ii == 0) items.Insert(top++, "★ " + lists[li][ii]); else items.Add(lists[li][ii]); }
                    if (items.Count > 0) all[code] = items;
                }
                if (all.Count > 0) whatsNew = all;
            }
            catch (Exception ex) { Log.Write("Yenilikler okunamadı: " + ex.Message); }
        }
        if (whatsNew == null) { Settings.SeenVersion = cur; SaveSoon(); }
    }

    public void OpenSettings()
    {
        if (exiting) return;
        if (settingsWin == null || settingsWin.IsDisposed)
        {
            settingsWin = new SettingsForm(pageDir, this);
            settingsWin.FormClosed += delegate { settingsWin = null; };
            Log.Write("Ayar penceresi açıldı");
        }
        if (settingsWin.WindowState == FormWindowState.Minimized) settingsWin.WindowState = FormWindowState.Normal;
        settingsWin.Show();
        Native.ShowWindow(settingsWin.Handle, Native.SW_RESTORE);
        settingsWin.Activate();
    }

    string SettingsMessage(WallpaperForm f)
    {
        var v = new Dictionary<string, object>(Settings.For(f.Theme));
        foreach (var kv in Settings.PrefObj(f.IsSilent, f.CoverLow)) v[kv.Key] = kv.Value;
        v["sun"] = Place.Sun;
        return Json.Stringify(Json.Obj("t", "settings", "v", v));
    }

    void SwitchTheme(string id, string screen)
    {
        Settings.SetTheme(id, screen);
        SaveSoon();
        LoadThemes(false);
        Log.Write("Tema değişti: " + id + (string.IsNullOrEmpty(screen) || screen == "*" ? "" : " (" + screen + ")"));
    }

    // Ekranın teması; artık listede olmayan temada genel tema
    string ThemeOn(string screen)
    {
        string id = Settings.ThemeFor(screen);
        return Themes.PageFor(pageDir, id) == null ? Settings.Theme : id;
    }

    // Pencerelere ekranlarının temasını yükler; all değilse yalnız teması değişenlere
    void LoadThemes(bool all)
    {
        foreach (WallpaperForm f in forms.ToArray())
        {
            string id = ThemeOn(f.ScreenId), page = Themes.PageFor(pageDir, id);
            if (page == null || (!all && id == f.Theme)) continue;
            f.Theme = id;
            Videos.Ensure(pageDir, id);
            f.LoadPage(page, Themes.BgFor(pageDir, id));
        }
    }

    // app: "alive" ise ileti Alive sayfasına gider (app.html "app" alanına bakar)
    string UpdateStateMessage(string app)
    {
        var o = Json.Obj("t", "updateState", "version", updateVersion, "status", updateStatus, "error", updateError);
        o["percent"] = updateStatus == "installing" && updatePercent >= 0 ? (object)updatePercent : null;
        if (app != null) o["app"] = app;
        return Json.Stringify(o);
    }

    void PostUpdateState()
    {
        if (settingsWin == null) return;
        settingsWin.Post(UpdateStateMessage(null));
    }

    void PostCacheState()
    {
        if (settingsWin == null) return;
        settingsWin.Post(Json.Stringify(Json.Obj("t", "cache", "cachedVideos", Videos.CachedFiles())));
    }

    void PostSyncState()
    {
        if (settingsWin == null) return;
        var o = CloudSync.StateObj();
        o["t"] = "syncState";
        settingsWin.Post(Json.Stringify(o));
    }

    void ApplySyncedSettings()
    {
        if (Themes.PageFor(pageDir, Settings.Theme) == null) Settings.Theme = "beach";
        I18n.Load(pageDir, Settings.Lang);
        ApplyTrayTexts();
        LoadThemes(true);
        BroadcastSettings();
        var common = Json.Obj("lang", Settings.Lang, "langEff", I18n.Code, "autostart", IsAutoStart(), "isolated", InstallProfile.Isolated, "version", CurrentVersion());
        if (pet != null) pet.ReloadFromSettings(common);
        if (aura != null) aura.ReloadFromSettings(common);
        if (settingsWin != null)
        {
            OnSettingsMessage(Json.Stringify(Json.Obj("t", "hello")));
            settingsWin.Post(Json.Stringify(Json.Obj("t", "lang", "eff", I18n.Code)));
            settingsWin.Post(Json.Stringify(Json.Obj("t", "lang", "eff", I18n.Code, "app", "alive")));
            settingsWin.Post(Json.Stringify(Json.Obj("t", "lang", "eff", I18n.Code, "app", "aura")));
            PostSyncState();
        }
    }

    public static string CurrentVersion()
    {
        Version v = new Version(Application.ProductVersion);
        return v.Major + "." + v.Minor + "." + Math.Max(v.Build, 0);
    }

    static bool IsNewer(string latest, string current)
    {
        Version a, b;
        if (!Version.TryParse(latest, out a) || !Version.TryParse(current, out b)) return false;
        return new Version(a.Major, a.Minor, Math.Max(a.Build, 0)).CompareTo(new Version(b.Major, b.Minor, Math.Max(b.Build, 0))) > 0;
    }

    void Balloon(string text)
    {
        try { tray.ShowBalloonTip(6000, I18n.T("updateTitle"), text, ToolTipIcon.Info); } catch { }
    }

    void CheckForUpdates(bool quiet, bool auto = false)
    {
        if (exiting || updateProc != null) return;
        bool running = updateBusy;
        if (running && (auto || !updateAuto)) return;
        updateBusy = true;
        updateQuiet = quiet;
        updateAuto = auto;
        if (!auto)
        {
            updateItem.Enabled = false;
            updateStatus = "checking";
            updateError = "";
            PostUpdateState();
        }
        if (running) return;                            // otomatik denetim sürerken elle istendi: o denetimin sonucu bu isteğinki gibi gösterilir
        ThreadPool.QueueUserWorkItem(delegate
        {
            string latest = null, err = null;
            try
            {
                System.Net.ServicePointManager.SecurityProtocol = (System.Net.SecurityProtocolType)3072;   // TLS 1.2
                string body = null;
                try
                {
                    using (var api = new System.Net.WebClient())
                    {
                        api.Encoding = Encoding.UTF8;
                        api.Headers[System.Net.HttpRequestHeader.UserAgent] = "Flowers";
                        api.Headers[System.Net.HttpRequestHeader.Accept] = "application/vnd.github.raw+json";
                        body = api.DownloadString(VersionApiUrl);
                    }
                }
                catch { }
                if (string.IsNullOrEmpty(body))
                {
                    using (var wc = new System.Net.WebClient())
                    {
                        wc.Encoding = Encoding.UTF8;
                        wc.Headers[System.Net.HttpRequestHeader.UserAgent] = "Flowers";
                        wc.Headers[System.Net.HttpRequestHeader.CacheControl] = "no-cache";
                        body = wc.DownloadString(VersionUrl + "?t=" + DateTime.UtcNow.Ticks);
                    }
                }
                var o = Json.Parse(body) as Dictionary<string, object>;
                latest = o != null && o.ContainsKey("version") ? (o["version"] as string ?? "").Trim() : "";
                Version tmp;
                if (!Version.TryParse(latest, out tmp)) { latest = null; err = "version.json"; }
            }
            catch (Exception ex) { err = ex.Message; }
            checkLatest = latest;
            checkError = err;
            checkReady = true;
        });
    }

    void FinishUpdateCheck()
    {
        updateBusy = false;
        updateItem.Enabled = true;
        string latest = checkLatest, err = checkError, current = CurrentVersion();
        if (latest == null)
        {
            Log.Write("Güncelleme denetlenemedi: " + err);
            if (updateAuto) return;
            updateStatus = "error"; updateVersion = null; updateError = "check";
            PostUpdateState();
            if (!updateQuiet) Balloon(I18n.T("updateCheckFail", "msg", err ?? ""));
            return;
        }
        if (!IsNewer(latest, current))
        {
            Log.Write("Sürüm güncel: " + current + " (sunucudaki: " + latest + ")");
            if (updateAuto) return;
            updateStatus = "latest"; updateVersion = current; updateError = "";
            PostUpdateState();
            if (!updateQuiet) Balloon(I18n.T("updateNone", "version", current));
            return;
        }
        Log.Write("Yeni sürüm: " + latest + " (şu anki " + current + ")");
        updateVersion = latest; updateStatus = "available"; updateError = "";
        if (updateAuto)
        {
            PostUpdateState();
            if (notifiedVersion != latest) { notifiedVersion = latest; Balloon(I18n.T("updateReady", "version", latest)); }
        }
        else if (updateQuiet) PostUpdateState();
        else StartUpdate(false);
    }

    void StartUpdate(bool quiet)
    {
        if (updateBusy || exiting || updateProc != null || (updateStatus != "available" && updateStatus != "error") || updateVersion == null) return;
        string root = Path.GetFullPath(Path.Combine(Path.GetDirectoryName(Application.ExecutablePath), @"..\.."));
        string script = Path.Combine(Path.Combine(root, "tools"), "update.ps1");
        bool canSelfUpdate = File.Exists(script) && (Directory.Exists(Path.Combine(root, ".git")) || File.Exists(Path.Combine(root, ".git")));
        if (!canSelfUpdate)
        {
            updateStatus = "available"; updateError = "";
            PostUpdateState();
            Balloon(I18n.T("updateManual", "version", updateVersion));
            try { Process.Start("https://github.com/mew1010/Flowers"); } catch { }
            return;
        }
        try
        {
            try { File.Delete(ProgressFile); } catch { }   // önceki güncellemenin %100'ü görünmesin
            updateStatus = "installing"; updateError = ""; updatePercent = 0;
            PostUpdateState();
            if (!quiet) Balloon(I18n.T("updateFound", "version", updateVersion));
            var psi = new ProcessStartInfo("powershell.exe", "-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File \"" + script + "\" -Silent");
            psi.WorkingDirectory = root;
            psi.UseShellExecute = false;
            psi.CreateNoWindow = true;
            updateProc = Process.Start(psi);
        }
        catch (Exception ex)
        {
            Log.Write("Güncelleme betiği başlatılamadı: " + ex.Message);
            updateStatus = "error"; updateError = "start";
            PostUpdateState();
            Balloon(I18n.T("updateStartFail", "msg", ex.Message));
        }
    }

    string lastSettingsLoad = "";
    bool lastHadLoad;
    void PostSettingsLoad()
    {
        if (settingsWin == null) return;
        var p = Videos.Progress();
        string json = Json.Stringify(Json.Obj("t", "load", "p", p));
        if (json == lastSettingsLoad) return;
        bool finished = lastHadLoad && p.Count == 0;
        lastHadLoad = p.Count > 0;
        lastSettingsLoad = json;
        settingsWin.Post(json);
        if (finished) PostCacheState();
    }

    void PumpStats()
    {
        string msg = statsMessage, petMsg = petStatsMessage;
        if (msg != null) { statsMessage = null; if (settingsWin != null) settingsWin.Post(msg); }
        if (petMsg != null) { petStatsMessage = null; if (settingsWin != null) settingsWin.Post(petMsg); }
        if (settingsWin == null || statsBusy || DateTime.UtcNow < nextStats) return;
        nextStats = DateTime.UtcNow.AddSeconds(2);
        statsBusy = true;
        ThreadPool.QueueUserWorkItem(delegate
        {
            try
            {
                monitor.Sample();
                petMonitor.Sample();
                statsMessage = Json.Stringify(Json.Obj("t", "stats", "cpu", monitor.Cpu, "ram", monitor.Ram, "gpu", monitor.Gpu));
                petStatsMessage = Json.Stringify(Json.Obj("t", "stats", "cpu", petMonitor.Cpu, "ram", petMonitor.Ram, "gpu", petMonitor.Gpu, "app", "alive"));
            }
            catch (Exception ex) { Log.Write("Kaynak kullanımı okunamadı: " + ex.Message); }
            finally { statsBusy = false; }
        });
    }

    void PollAudio()
    {
        bool listen = Settings.Duck && (!Settings.Mute && Settings.Vol > 0 || AuraSettings.On && AuraSettings.Sound);
        if (audioResultReady)
        {
            audioResultReady = false;
            bool duck = listen && audioGate.Step(audioOtherPlaying, DateTime.UtcNow);
            if (duck != Settings.Ducked)
            {
                Settings.Ducked = duck;
                BroadcastSettings();
                Log.Write(duck ? "Başka ses çalıyor: tema sesi susturuldu" : "Tema sesi geri açıldı");
            }
        }
        if (!listen)
        {
            audioGate.Reset();
            if (Settings.Ducked) { Settings.Ducked = false; BroadcastSettings(); }
            return;
        }
        if (audioBusy) return;
        audioBusy = true;
        ThreadPool.QueueUserWorkItem(delegate
        {
            try { audioOtherPlaying = audio.OtherPlaying(); audioResultReady = true; }
            finally { audioBusy = false; }
        });
    }

    void SaveSoon() { saveDue = DateTime.UtcNow.AddMilliseconds(600); }

    public void OnSettingsMessage(string s)
    {
        var m = Json.Parse(s) as Dictionary<string, object>;
        if (m == null || settingsWin == null) return;
        object app, t;
        if (m.TryGetValue("app", out app) && "alive".Equals(app)) { OnPetMessage(m); return; }
        if ("aura".Equals(app)) { OnAuraMessage(m); return; }
        m.TryGetValue("t", out t);
        switch (t as string)
        {
            case "shellHello":
                settingsWin.Post(Json.Stringify(Json.Obj("t", "shellInit", "version", CurrentVersion(),
                    "langEff", I18n.Code, "autostart", IsAutoStart(), "isolated", InstallProfile.Isolated,
                    "panic", panic, "whatsNew", whatsNew, "sync", CloudSync.StateObj())));
                if (updateStatus != "") PostUpdateState();
                break;
            case "hello":
                lastSettingsLoad = "";
                lastHadLoad = false;
                Rectangle scr = Settings.Pick().Bounds;
                settingsWin.Post(Json.Stringify(Json.Obj("t", "init", "theme", Settings.Theme, "themeOf", Settings.ThemeOf, "params", Settings.Params,
                    "screen", Json.Obj("w", scr.Width, "h", scr.Height), "monitors", Settings.MonitorList(), "monitor", Settings.Monitor,
                    "autostartWarn", autoStartSw != null, "autostartSw", autoStartSw ?? "",
                    "langEff", I18n.Code, "langSys", I18n.Sys,
                    "fps", Settings.Fps, "res", Settings.Res, "vol", Settings.Vol, "mute", Settings.Mute, "sun", Place.Sun,
                    "shade", Settings.Shade, "duck", Settings.Duck, "interact", Settings.Interact, "favs", Settings.Favs,
                    "cachedVideos", Videos.CachedFiles(),
                    "autostart", IsAutoStart(), "isolated", InstallProfile.Isolated,
                    "paused", manualPause, "panic", panic, "version", CurrentVersion())));
                settingsWin.Post(Settings.SlowMsg());
                if (updateStatus != "") PostUpdateState();
                WallpaperForm main = MainForm;
                if (main != null && main.LastIcons != "") settingsWin.Post(main.LastIcons);
                break;
            case "set":
            {
                string theme = m["theme"] as string, key = m["key"] as string;
                if (theme == null || key == null) return;
                Settings.For(theme)[key] = m["value"];
                string msg = Json.Stringify(Json.Obj("t", "settings", "v", Json.Obj(key, m["value"])));
                foreach (WallpaperForm f in forms.ToArray()) if (f.Theme == theme) f.Post(msg);
                SaveSoon();
                break;
            }
            case "reset":
            {
                string theme = m["theme"] as string;
                if (theme == null) return;
                Settings.Params.Remove(theme);
                foreach (WallpaperForm f in forms.ToArray())
                    if (f.Theme == theme)
                        f.Post(Json.Stringify(Json.Obj("t", "reset", "v", Settings.PrefObj(f.IsSilent, f.CoverLow))));
                SaveSoon();
                Log.Write("Varsayılana dönüldü: " + theme);
                break;
            }
            case "theme":
            {
                string id = m["id"] as string, screen = m.ContainsKey("screen") ? m["screen"] as string : null;
                if (id == null || Themes.PageFor(pageDir, id) == null || (screen != null && !Settings.KnownMonitor(screen)))
                {
                    settingsWin.Post(Json.Stringify(Json.Obj("t", "themeChanged", "id", Settings.Theme, "themeOf", Settings.ThemeOf)));
                    Log.Write("Bilinmeyen tema isteği reddedildi: " + (id ?? "null"));
                    return;
                }
                SwitchTheme(id, screen);
                break;
            }
            case "pref":
            {
                string key = m.ContainsKey("key") ? m["key"] as string : null;
                object v;
                if (key == null || !m.TryGetValue("v", out v)) return;
                if (key == "autostart")
                {
                    if (v is int && ((int)v == 0 || (int)v == 1)) SetAutoStart((int)v == 1);
                    return;
                }
                if (key == "monitor") { SetMonitor(v as string); return; }
                if (!Settings.SetPref(key, v)) return;
                SaveSoon();
                BroadcastSettings();
                if (key != "vol") Log.Write("Tercih: " + key + " = " + v);
                break;
            }
            case "favs":
            {
                object v;
                if (m.TryGetValue("v", out v) && !(v is string) && v is System.Collections.IEnumerable)
                {
                    Settings.SetFavs((System.Collections.IEnumerable)v);
                    SaveSoon();
                }
                break;
            }
            case "panic":
            {
                object v;
                if (m.TryGetValue("v", out v) && v is int) SetPanic((int)v == 1);
                break;
            }
            case "pause":
            {
                object v;
                if (m.TryGetValue("v", out v) && v is int) SetPause((int)v == 1);
                break;
            }
            case "whatsNewSeen":
                whatsNew = null;
                Settings.SeenVersion = CurrentVersion();
                SaveSoon();
                break;
            case "autostartWarnSeen":
                autoStartSw = null;
                break;
            case "lang":
            {
                object v;
                if (!m.TryGetValue("v", out v) || !(v is string)) return;
                Settings.Lang = (string)v;
                SaveSoon();
                I18n.Load(pageDir, Settings.Lang);
                ApplyTrayTexts();
                settingsWin.Post(Json.Stringify(Json.Obj("t", "lang", "eff", I18n.Code)));
                settingsWin.Post(Json.Stringify(Json.Obj("t", "lang", "eff", I18n.Code, "app", "alive")));
                settingsWin.Post(Json.Stringify(Json.Obj("t", "lang", "eff", I18n.Code, "app", "aura")));
                BroadcastSettings();
                break;
            }
            case "updateProgram":
                StartUpdate(true);
                break;
            case "updateCheck":
                CheckForUpdates(true);
                break;
            case "syncSignIn":
                CloudSync.StartSignIn(I18n.Code);
                PostSyncState();
                break;
            case "syncNow":
                CloudSync.SyncNow();
                PostSyncState();
                break;
            case "syncSignOut":
                CloudSync.SignOut();
                PostSyncState();
                break;
        }
    }

    // Alive sayfasından gelen iletiler: güncelleme Flowers'ınkiyle ortak, gerisini canlı işler
    void OnPetMessage(Dictionary<string, object> m)
    {
        object t;
        m.TryGetValue("t", out t);
        if ("updateCheck".Equals(t)) { CheckForUpdates(true); return; }
        if ("updateProgram".Equals(t)) { StartUpdate(true); return; }
        if (pet == null) return;
        pet.Handle(m, Json.Obj("lang", Settings.Lang, "langEff", I18n.Code, "autostart", IsAutoStart(), "isolated", InstallProfile.Isolated, "version", CurrentVersion()));
        if ("hello".Equals(t) && updateStatus != "") PostUpdateState();
    }

    // Aura sayfasından gelen iletiler: güncelleme Flowers'ınkiyle ortak, gerisini Aura işler
    void OnAuraMessage(Dictionary<string, object> m)
    {
        object t;
        m.TryGetValue("t", out t);
        if ("updateCheck".Equals(t)) { CheckForUpdates(true); return; }
        if ("updateProgram".Equals(t)) { StartUpdate(true); return; }
        if (aura == null) return;
        aura.Handle(m, Json.Obj("lang", Settings.Lang, "langEff", I18n.Code, "autostart", IsAutoStart(), "isolated", InstallProfile.Isolated, "version", CurrentVersion()));
        if ("hello".Equals(t) && updateStatus != "") PostUpdateState();
    }

    void ShowMenu()
    {
        if (exiting) return;
        if (ShowTrayMenu != null) ShowTrayMenu.Invoke(tray, null);
    }

    // update.ps1'in yazdığı git stderr'i; git ilerlemeyi \r ile aynı satıra yazar
    static readonly string ProgressFile = Path.Combine(Log.DataDir, "update-progress.txt");
    static readonly Regex ProgressLine = new Regex(@"^(Receiving objects|Unpacking objects|Resolving deltas|Updating files):\s+(\d+)%");

    // İndirme %0-90, delta çözme %90-98, dosyaların yazılması %98-100; bulunamazsa -1
    static int ReadProgress()
    {
        try
        {
            using (var f = new FileStream(ProgressFile, FileMode.Open, FileAccess.Read, FileShare.ReadWrite | FileShare.Delete))
            {
                var buf = new byte[Math.Min(f.Length, 1024)];
                f.Seek(-buf.Length, SeekOrigin.End);
                int n = f.Read(buf, 0, buf.Length);
                string[] lines = Encoding.ASCII.GetString(buf, 0, n).Split('\r', '\n');
                for (int i = lines.Length - 1; i >= 0; i--)
                {
                    Match m = ProgressLine.Match(lines[i]);
                    if (!m.Success) continue;
                    int p = Math.Min(int.Parse(m.Groups[2].Value), 100);
                    string phase = m.Groups[1].Value;
                    return phase == "Resolving deltas" ? 90 + p * 8 / 100 : phase == "Updating files" ? 98 + p * 2 / 100 : p * 90 / 100;
                }
            }
        }
        catch { }
        return -1;
    }

    void ShowWelcomeOnce(bool hotkeyOk)
    {
        try
        {
            string flag = Path.Combine(Log.DataDir, "welcome.shown");
            if (File.Exists(flag)) return;
            Directory.CreateDirectory(Log.DataDir);
            SetAutoStart(true);   // ilk kurulumda Windows ile başlar (sonra tepsiden ya da ayarlardan kapatılabilir)
            tray.ShowBalloonTip(10000, I18n.T("welcomeTitle"),
                I18n.T("welcomeBody", "hotkey", hotkeyOk ? I18n.T("welcomeHotkey") : ""), ToolTipIcon.Info);
            File.WriteAllText(flag, DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss"));
        }
        catch (Exception ex) { Log.Write("İlk bildirim gösterilemedi: " + ex.Message); }
    }

    static string AutoStartShortcutPath
    {
        get { return Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Startup), "Flowers.lnk"); }
    }

    static void RemoveOldUpdaterShortcut()
    {
        string path = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Startup), "Flowers güncelle.lnk");
        if (!File.Exists(path)) return;
        object shell = null, link = null;
        try
        {
            shell = Activator.CreateInstance(Type.GetTypeFromProgID("WScript.Shell"));
            link = shell.GetType().InvokeMember("CreateShortcut", BindingFlags.InvokeMethod, null, shell, new object[] { path });
            string args = link.GetType().InvokeMember("Arguments", BindingFlags.GetProperty, null, link, null) as string;
            if (args == null || args.IndexOf("update.ps1", StringComparison.OrdinalIgnoreCase) < 0) return;
            File.Delete(path);
            Log.Write("Eski güncelleme kısayolu Başlangıç klasöründen kaldırıldı");
        }
        catch (Exception ex) { Log.Write("Eski güncelleme kısayolu kaldırılamadı: " + ex.Message); }
        finally
        {
            if (link != null) Marshal.FinalReleaseComObject(link);
            if (shell != null) Marshal.FinalReleaseComObject(shell);
        }
    }

    static object OpenAutoStartShortcut()
    {
        object shell = Activator.CreateInstance(Type.GetTypeFromProgID("WScript.Shell"));
        try
        {
            return shell.GetType().InvokeMember("CreateShortcut", BindingFlags.InvokeMethod,
                null, shell, new object[] { AutoStartShortcutPath });
        }
        finally { Marshal.FinalReleaseComObject(shell); }
    }

    static bool AutoStartShortcutEnabled()
    {
        if (!File.Exists(AutoStartShortcutPath)) return false;
        object link = null;
        try
        {
            link = OpenAutoStartShortcut();
            string target = link.GetType().InvokeMember("TargetPath", BindingFlags.GetProperty, null, link, null) as string;
            string arguments = link.GetType().InvokeMember("Arguments", BindingFlags.GetProperty, null, link, null) as string;
            return string.Equals(target, Application.ExecutablePath, StringComparison.OrdinalIgnoreCase)
                && arguments != null && arguments.IndexOf("--autostart", StringComparison.OrdinalIgnoreCase) >= 0;
        }
        catch { return false; }
        finally { if (link != null) Marshal.FinalReleaseComObject(link); }
    }

    static bool CreateAutoStartShortcut()
    {
        object link = null;
        try
        {
            link = OpenAutoStartShortcut();
            link.GetType().InvokeMember("TargetPath", BindingFlags.SetProperty, null, link, new object[] { Application.ExecutablePath });
            link.GetType().InvokeMember("Arguments", BindingFlags.SetProperty, null, link, new object[] { "--autostart" });
            link.GetType().InvokeMember("WorkingDirectory", BindingFlags.SetProperty, null, link, new object[] { Path.GetDirectoryName(Application.ExecutablePath) });
            link.GetType().InvokeMember("IconLocation", BindingFlags.SetProperty, null, link, new object[] { Application.ExecutablePath + ",0" });
            link.GetType().InvokeMember("Description", BindingFlags.SetProperty, null, link, new object[] { "Flowers" });
            link.GetType().InvokeMember("Save", BindingFlags.InvokeMethod, null, link, null);
            return File.Exists(AutoStartShortcutPath);
        }
        catch (Exception ex) { Log.Write("Başlangıç kısayolu oluşturulamadı: " + ex.Message); return false; }
        finally { if (link != null) Marshal.FinalReleaseComObject(link); }
    }

    static string AutoStartValue()
    {
        if (InstallProfile.Isolated) return "";
        using (RegistryKey k = Registry.CurrentUser.OpenSubKey(RunKey))
        {
            string v = k == null ? null : k.GetValue(RunName) as string;
            return v ?? "";
        }
    }

    static void DeleteRunAutoStart()
    {
        using (RegistryKey k = Registry.CurrentUser.OpenSubKey(RunKey, true))
            if (k != null) k.DeleteValue(RunName, false);
    }

    static bool IsAutoStart()
    {
        return AutoStartShortcutEnabled()
            || AutoStartValue().IndexOf(Application.ExecutablePath, StringComparison.OrdinalIgnoreCase) >= 0;
    }

    void SetAutoStart(bool on)
    {
        try
        {
            if (InstallProfile.Isolated) { }
            else if (on)
            {
                bool shortcut = CreateAutoStartShortcut();
                if (shortcut) DeleteRunAutoStart();
                else
                    using (RegistryKey k = Registry.CurrentUser.CreateSubKey(RunKey))
                        k.SetValue(RunName, "\"" + Application.ExecutablePath + "\" --autostart");
                AutoStartCheck.MarkEnabled();
                Log.Write(shortcut ? "Otomatik başlatma açıldı (Başlangıç klasörü)" : "Otomatik başlatma açıldı (yedek: Run kaydı)");
            }
            else
            {
                DeleteRunAutoStart();
                if (File.Exists(AutoStartShortcutPath)) File.Delete(AutoStartShortcutPath);
                Log.Write(IsAutoStart() ? "Otomatik başlatma kapatılamadı, kayıt duruyor" : "Otomatik başlatma kapatıldı");
            }
        }
        catch (Exception ex) { Log.Write("Otomatik başlatma ayarlanamadı: " + ex.Message); }
        autoStartItem.Checked = IsAutoStart();
        if (settingsWin != null) settingsWin.Post(Json.Stringify(Json.Obj("t", "autostart", "v", autoStartItem.Checked)));
    }

    void StartForms()
    {
        if (forms.Count > 0 || exiting) return;
        nextStart = DateTime.MaxValue;
        if (!WallpaperForm.DesktopReady())
        {
            if (!waitingDesktop) Log.Write("Masaüstü henüz hazır değil; hazır olunca takılacak");
            waitingDesktop = true;
            nextStart = DateTime.UtcNow.AddSeconds(2);
            return;
        }
        waitingDesktop = false;
        if (Themes.PageFor(pageDir, Settings.Theme) == null) Settings.Theme = "beach";
        if (Themes.PageFor(pageDir, Settings.Theme) == null)
        {
            Log.Write("Yüklenebilir tema yok; 5 saniye sonra yeniden denenecek");
            nextStart = DateTime.UtcNow.AddSeconds(5);
            return;
        }
        List<Screen> screens = Settings.PickAll(Settings.Monitor);
        for (int i = 0; i < screens.Count; i++)
        {
            bool silent = i > 0;
            string screenId = screens[i].Primary ? "" : screens[i].DeviceName, theme = ThemeOn(screenId);
            Videos.Ensure(pageDir, theme);
            var f = new WallpaperForm(pageDir, Themes.PageFor(pageDir, theme), screens[i], Themes.BgFor(pageDir, theme), silent) { ScreenId = screenId, Theme = theme };
            f.SettingsJson = delegate { return SettingsMessage(f); };
            f.HostPause = delegate { return panic ? "acil durdurma" : manualPause ? "elle" : hotkey.Locked ? "oturum kilitli" : hotkey.DisplayOff ? "ekran kapalı" : null; };
            if (!silent)
            {
                f.IconsChanged += delegate(string json) { if (settingsWin != null) settingsWin.Post(json); };
                f.SlowChanged += delegate(string json) { if (settingsWin != null) settingsWin.Post(json); };
            }
            f.HandleDestroyed += OnFormGone;
            forms.Add(f);
            f.Show();
        }
    }

    void RebuildForms()
    {
        if (forms.Count == 0) { nextStart = DateTime.UtcNow; return; }
        planned = true;
        nextStart = DateTime.MaxValue;
        foreach (WallpaperForm f in forms.ToArray()) f.Shutdown();
    }

    void SetMonitor(string id)
    {
        if (!Settings.KnownMonitor(id) || id == Settings.Monitor) return;
        Settings.Monitor = id;
        SaveSoon();
        Rectangle scr = Settings.Pick().Bounds;
        if (settingsWin != null)
            settingsWin.Post(Json.Stringify(Json.Obj("t", "screen", "w", scr.Width, "h", scr.Height, "monitors", Settings.MonitorList(), "monitor", Settings.Monitor)));
        RebuildForms();
        Log.Write("Ekran: " + (id == "" ? "birincil" : id == "*" ? "tümü" : id));
    }

    void OnFormGone(object sender, EventArgs e)
    {
        var f = (WallpaperForm)sender;
        if (!forms.Remove(f)) return;
        if (!deadForms.Contains(f)) deadForms.Add(f);
        if (exiting) return;
        if (f.Fatal) { Exit(); return; }
        if (planned)
        {
            if (forms.Count == 0)
            {
                planned = false;
                if (nextStart == DateTime.MaxValue) nextStart = DateTime.UtcNow;
            }
            return;
        }

        restarts.Enqueue(DateTime.UtcNow);
        while (restarts.Count > 0 && (DateTime.UtcNow - restarts.Peek()).TotalSeconds > 60) restarts.Dequeue();
        if (restarts.Count > 5)
        {
            Log.Write("Duvar kâğıdı penceresi 1 dakikada 5 kereden fazla yok oldu; deneme bırakıldı");
            MessageBox.Show(I18n.T("errRebuilt") + "\n\n" + I18n.T("errSeeLog", "path", Log.FilePath), "Flowers");
            Exit();
            return;
        }
        Log.Write("Duvar kâğıdı penceresi yok oldu (Gezgin katmanı yeniden kurdu); 1 saniye sonra yeniden takılacak");
        nextStart = DateTime.UtcNow.AddSeconds(1);
        if (forms.Count > 0)
        {
            planned = true;
            foreach (WallpaperForm other in forms.ToArray()) other.Shutdown();
        }
    }

    void Watch()
    {
        if (deadForms.Count > 0)
        {
            foreach (WallpaperForm d in deadForms) try { d.Dispose(); } catch { }
            deadForms.Clear();
        }
        if (exitEvent.WaitOne(0)) { Exit(); return; }
        if (menuEvent.WaitOne(0)) ShowMenu();
        if (checkReady) { checkReady = false; FinishUpdateCheck(); }
        if (updateProc != null && !updateProc.HasExited)
        {
            int p = ReadProgress();
            if (p > updatePercent) { updatePercent = p; PostUpdateState(); }
        }
        if (updateProc != null && updateProc.HasExited)
        {
            int exitCode = updateProc.ExitCode;
            Log.Write("Güncelleme tamamlanamadı (ayrıntı update.log içinde), çıkış kodu " + exitCode);
            updateProc.Dispose(); updateProc = null;
            updateStatus = "error";
            updateError = exitCode == 2 ? "local" : exitCode == 3 ? "net" : "start";
            PostUpdateState();
        }
        long dt = Interlocked.Read(ref displayDueTicks);
        if (dt > 0 && DateTime.UtcNow.Ticks >= dt && Interlocked.CompareExchange(ref displayDueTicks, 0, dt) == dt)
        {
            Rectangle scr = Settings.Pick().Bounds;
            if (settingsWin != null)
                settingsWin.Post(Json.Stringify(Json.Obj("t", "screen", "w", scr.Width, "h", scr.Height, "monitors", Settings.MonitorList(), "monitor", Settings.Monitor)));
            if (settingsWin != null) settingsWin.ScreensChanged();
            RebuildForms();
            if (pet != null) pet.ScreensChanged();
            if (aura != null) aura.ScreensChanged();
            Log.Write("Ekran düzeni değişti; duvar kâğıdı yeniden kuruluyor");
        }
        PumpStats();
        if (pet != null) pet.Tick(settingsWin != null);
        if (aura != null) aura.Tick(settingsWin != null);
        CloudSync.Tick(ApplySyncedSettings, PostSyncState);
        PostSettingsLoad();
        PollAudio();
        if (settingsEvent.WaitOne(0)) OpenSettings();
        if (DateTime.UtcNow >= saveDue) { saveDue = DateTime.MaxValue; Settings.Save(); }
        if (forms.Count == 0 && !exiting && DateTime.UtcNow >= nextStart) StartForms();
    }

    void Exit()
    {
        if (exiting) return;
        exiting = true;
        SystemEvents.DisplaySettingsChanged -= OnDisplayChanged;
        watch.Stop(); updateTimer.Stop();
        if (saveDue != DateTime.MaxValue) Settings.Save();
        CloudSync.Dispose();
        if (settingsWin != null) { try { settingsWin.Close(); } catch { } }
        hotkey.Dispose();
        if (pet != null) pet.Dispose();
        if (aura != null) aura.Dispose();
        tray.Visible = false;
        foreach (WallpaperForm f in forms.ToArray()) f.Shutdown();
        Log.Write("Çıkış");
        ExitThread();
    }
}
