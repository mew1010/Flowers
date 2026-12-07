// Flowers · masaüstü programı
//
// Yaptıkları:
//   1. Çerçevesiz bir pencereyi masaüstü simgelerinin altına (duvar kâğıdı katmanı) takar; içinde WebView2 ile tema sayfası çalışır
//   2. Ayar penceresi (prototype/settings.html): tema seçimi ve parametreler; duvar kâğıdına anında uygulanır, settings.json'a kaydedilir
//   3. Masaüstü simgelerinin yerini 400 ms'de bir okur (masaüstü ListView'ine süreçler arası mesaj); değiştiyse sayfaya gönderir
//   4. Masaüstü görünmüyorken (pencereler, kilit, kapalı ekran) animasyonu duraklatır; tepsi simgesinden duraklatma, güncelleme ve çıkış
//   5. Windows Gezgini duvar kâğıdı katmanını yeniden kurunca (ör. Win+D) pencere yok olur → kendiliğinden yeniden takılır
//
// Windows'taki .NET Framework derleyicisiyle derlenir (C# 5), bkz. build.ps1.

using System;
using System.Diagnostics;
using System.Collections.Generic;
using System.Drawing;
using System.IO;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;
using System.Web.Script.Serialization;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
using Microsoft.Win32;

static class Program
{
    public static readonly string ExitEventName = "FlowersHost_Exit" + InstallProfile.Suffix;
    public static readonly string MenuEventName = "FlowersHost_Menu" + InstallProfile.Suffix;
    public static readonly string SettingsEventName = "FlowersHost_Settings" + InstallProfile.Suffix;

    // Çalışan örneğe haber ver (çık / menü aç)
    static void Signal(string name)
    {
        Native.AllowSetForegroundWindow(-1);            // çalışan örnek menüyü öne getirebilsin
        EventWaitHandle ev;
        if (EventWaitHandle.TryOpenExisting(name, out ev)) ev.Set();
    }

    [STAThread]
    static void Main(string[] args)
    {
        // Flowers.exe --exit: çalışan örnek düzgünce kapanır (eski duvar kâğıdı geri gelir)
        // Flowers.exe --menu: çalışan örnek fare konumunda menü açar
        // Flowers.exe --settings: çalışan örnek ayar penceresini açar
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
        // Beklenmeyen hatalar günlüğe yazılır; kutu açılmaz, sessizce de çıkılmaz
        Application.SetUnhandledExceptionMode(UnhandledExceptionMode.CatchException);
        Application.ThreadException += delegate(object s, ThreadExceptionEventArgs e) { Log.Write("İşlenmeyen hata: " + e.Exception); };
        AppDomain.CurrentDomain.UnhandledException += delegate(object s, UnhandledExceptionEventArgs e) { Log.Write("Ölümcül hata: " + e.ExceptionObject); };
        string exeDir = AppDomain.CurrentDomain.BaseDirectory;
        string pageDir = Path.GetFullPath(Path.Combine(exeDir, @"..\..\prototype"));
        // Windows 11 24H2+: varsayılan olarak Progman'ın katmanlı alt penceresi; --legacy: WorkerW içine (duvar kâğıdı değişince yok olur)
        string attach = "progman";
        bool autostart = false;                           // --autostart: oturum açılışı; ayar penceresi açılmaz
        foreach (string a in args)
        {
            if (a == "--legacy") attach = "legacy";
            else if (a == "--autostart") autostart = true;
            else if (!a.StartsWith("--")) pageDir = a;
        }
        WallpaperForm.AttachMode = attach;
        Application.Run(new HostContext(pageDir, !autostart));
        GC.KeepAlive(mutex);
    }
}

static class Log
{
    public static readonly string DataDir = InstallProfile.DataDir;
    public static readonly string FilePath = Path.Combine(DataDir, "host.log");

    // Açılışta 1 MB'ı aşan günlük host.log.old olur (öncekinin üstüne yazılır)
    public static void Rotate()
    {
        try
        {
            var f = new FileInfo(FilePath);
            if (!f.Exists || f.Length <= 1048576) return;
            File.Delete(FilePath + ".old");
            f.MoveTo(FilePath + ".old");
        }
        catch { }
    }

    public static void Write(string msg)
    {
        try
        {
            Directory.CreateDirectory(DataDir);
            File.AppendAllText(FilePath, DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss ") + msg + "\r\n");
        }
        catch { }
    }
}

// Oturum açılışında otomatik başlatma engellendi mi (güvenlik yazılımının başlangıç yöneticisi kaydı bırakıp çalışmasını engelleyebilir):
// --autostart ile her açılışta zaman yazılır; program elle açıldığında otomatik başlatma açıksa, oturum 3 dakikayı geçmişse
// ve bu oturumdan sonraya ait kayıt yoksa → açılışta çalışmamış demektir
static class AutoStartCheck
{
    static string LastPath { get { return Path.Combine(Log.DataDir, "autostart.last"); } }
    static string EnabledPath { get { return Path.Combine(Log.DataDir, "autostart.enabled"); } }

    static void Stamp(string path)
    {
        try { Directory.CreateDirectory(Log.DataDir); File.WriteAllText(path, DateTime.UtcNow.Ticks.ToString()); } catch { }
    }
    static DateTime ReadStamp(string path)
    {
        try { return new DateTime(long.Parse(File.ReadAllText(path).Trim()), DateTimeKind.Utc); } catch { return DateTime.MinValue; }
    }
    public static void MarkLaunched() { Stamp(LastPath); }
    public static void MarkEnabled() { Stamp(EnabledPath); }

    // Oturum açma zamanı (UTC): WTSQuerySessionInformation(WTSSessionInfo) içindeki LogonTime
    public static DateTime LogonTimeUtc()
    {
        IntPtr buf; int bytes;
        if (!Native.WTSQuerySessionInformation(IntPtr.Zero, -1, 24, out buf, out bytes)) return DateTime.MinValue;
        try { return bytes >= 216 ? DateTime.FromFileTimeUtc(Marshal.ReadInt64(buf, 200)) : DateTime.MinValue; }
        catch { return DateTime.MinValue; }
        finally { Native.WTSFreeMemory(buf); }
    }

    // Çalışan güvenlik yazılımı (uyarıda adı geçsin diye)
    public static string SecuritySoftware()
    {
        string[,] known = { { "HipsTray", "Huorong" }, { "HipsDaemon", "Huorong" }, { "360Tray", "360 Total Security" }, { "360sd", "360 Antivirus" },
                            { "QQPCTray", "Tencent PC Manager" }, { "kxetray", "Kingsoft Antivirus" }, { "2345SafeTray", "2345 Security Guard" } };
        for (int i = 0; i < known.GetLength(0); i++)
            if (Process.GetProcessesByName(known[i, 0]).Length > 0) return known[i, 1];
        return "";
    }

    // Sorun yoksa null; engellendiyse güvenlik yazılımının adı (tanınmadıysa ""). Cümleyi ayar sayfası kurar
    public static string Detect(bool autoStartOn)
    {
        if (!autoStartOn) return null;
        DateTime logon = LogonTimeUtc();
        if (logon == DateTime.MinValue || (DateTime.UtcNow - logon).TotalMinutes < 3) return null;   // oturum yeni açıldı: sıra henüz gelmemiş olabilir
        if (ReadStamp(EnabledPath) > logon) return null;                                           // otomatik başlatma bu oturumda açıldı
        if (ReadStamp(LastPath) > logon) return null;                                              // bu oturumda otomatik başlamış
        string sw = SecuritySoftware();
        Log.Write("Bu oturumda otomatik başlatma çalışmadı (oturum açılışı " + logon.ToLocalTime().ToString("yyyy-MM-dd HH:mm") + ")" + (sw != "" ? ", çalışan güvenlik yazılımı: " + sw : ""));
        return sw;
    }
}

static class Json
{
    static readonly JavaScriptSerializer S = new JavaScriptSerializer();
    public static object Parse(string s) { return S.DeserializeObject(s); }
    public static string Stringify(object o) { return S.Serialize(o); }
    public static Dictionary<string, object> Obj(params object[] kv)
    {
        var d = new Dictionary<string, object>();
        for (int i = 0; i + 1 < kv.Length; i += 2) d[(string)kv[i]] = kv[i + 1];
        return d;
    }
}

// Güneş saati ve yarımküre için kaba konum [enlem, boylam]: Windows "ülke veya bölge" ayarının merkezi; saat dilimi ondan
// çok uzaksa (geniş ülkeler) boylam dilimden alınır. Ağ ve izin gerekmez; dosyaya ve günlüğe yazılmaz. Bulunamazsa null → sayfa saate uyar
// shortcut: ülke merkezi, gün batımı yaklaşık 45 dakika şaşabilir; yetmezse Windows Konum API'si
static class Place
{
    public static readonly double[] Sun = Find();

    static double[] Find()
    {
        try
        {
            int geo = Native.GetUserGeoID(16 /* GEOCLASS_NATION */);
            double lat, lon;
            if (!Read(geo, 2 /* GEO_LATITUDE */, out lat) || !Read(geo, 3 /* GEO_LONGITUDE */, out lon)) return null;
            double zone = TimeZoneInfo.Local.BaseUtcOffset.TotalHours * 15, off = Math.Abs(lon - zone) % 360;
            return new double[] { lat, Math.Min(off, 360 - off) > 20 ? zone : lon };
        }
        catch (Exception ex) { Log.Write("Bölge konumu okunamadı: " + ex.Message); return null; }
    }

    static bool Read(int geo, int type, out double value)
    {
        value = 0;
        var s = new StringBuilder(64);
        return Native.GetGeoInfo(geo, type, s, s.Capacity, 0) > 0
            && double.TryParse(s.ToString(), System.Globalization.NumberStyles.Float, System.Globalization.CultureInfo.InvariantCulture, out value);
    }
}

// Kullanıcı ayarları: seçili tema + her temanın parametreleri (yalnız değiştirilenler saklanır)
// %LOCALAPPDATA%\Flowers\settings.json
static class Settings
{
    static readonly string FilePath = Path.Combine(Log.DataDir, "settings.json");
    public static string Theme = "beach";
    public static string SeenVersion = "";            // yenilikleri gösterilmiş son sürüm (boşsa ilk kurulum: popup çıkmaz)
    public static string Lang = "auto";                // arayüz dili: "auto" ya da I18n.Supported içinden biri
    public static Dictionary<string, Dictionary<string, object>> Params = new Dictionary<string, Dictionary<string, object>>();
    public static int Fps = 30;                        // genel tercih: kare hızı (15 / 30 / 60)
    public static int Res = 100;                       // genel tercih: görüntü kalitesi, çizim çözünürlüğü yüzdesi (100 / 75 / 50)

    public static int Vol = 20;                        // genel tercih: ortam sesi düzeyi (0-100)
    public static bool Mute;
    public static bool Shade;                          // genel tercih: simge ve etiketlerin arkasına yumuşak gölge
    public static bool Duck = true;                    // genel tercih: başka ses çalarken tema sesi sussun
    public static string Monitor = "";                 // genel tercih: duvar kâğıdının ekranı (Screen.DeviceName); boş = birincil ekran
    // Seçili ekran; takılı değilse (ayrılmış monitör) birincil ekrana düşer
    public static Screen Pick()
    {
        if (Monitor != "") foreach (Screen s in Screen.AllScreens) if (s.DeviceName == Monitor) return s;
        return Screen.PrimaryScreen;
    }
    public static bool Ducked;                         // şu an susturuluyor (kaydedilmez, kullanıcının ses ayarı kalır)

    // Kare hızını 15'e indiren neden (yoksa null). Unknown (masaüstü PC) prizde sayılır
    // shortcut: oyun kolu girdisi boşta süresini sıfırlamaz; gerekirse XInput sorgulanır
    public static string SlowBy
    {
        get
        {
            if (SystemInformation.PowerStatus.PowerLineStatus == PowerLineStatus.Offline) return "pilde";
            return Native.IdleMs() > 5 * 60000 ? "boşta" : null;
        }
    }
    // Duvar kâğıdının o anki kare hızı (kaydedilmez, kullanıcının seçimi kalır)
    public static int WallFps { get { return SlowBy != null ? 15 : Fps; } }
    public static bool CoverLow;                       // tam ekran / gizli masaüstü: kalite geçici olarak Düşük (kaydedilmez)
    public static int WallRes { get { return CoverLow ? 50 : Res; } }
    // Ayar penceresine: kare hızı neden 15'e indi (battery / idle), anlık kare hızı
    public static string SlowMsg() { string s = SlowBy; return Json.Stringify(Json.Obj("t", "slow", "why", s == null ? "" : s == "pilde" ? "battery" : "idle", "fps", WallFps)); }
    public static Dictionary<string, object> PrefObj() { int f = WallFps; return Json.Obj("cap30", f != 60, "fps", f, "res", WallRes, "vol", Mute || Ducked ? 0 : Vol, "shade", Shade ? 1 : 0); }

    // Genel tercihler yalnız sabit değerleri kabul eder
    public static bool SetPref(string key, object v)
    {
        int n;
        try { if (v == null) return false; n = Convert.ToInt32(v); }
        catch { return false; }
        if (key == "fps" && (n == 15 || n == 30 || n == 60)) { Fps = n; return true; }
        if (key == "res" && (n == 100 || n == 75 || n == 50)) { Res = n; return true; }
        if (key == "vol" && n >= 0 && n <= 100) { Vol = n; return true; }
        if (key == "mute" && (n == 0 || n == 1)) { Mute = n == 1; return true; }
        if (key == "shade" && (n == 0 || n == 1)) { Shade = n == 1; return true; }
        if (key == "duck" && (n == 0 || n == 1)) { Duck = n == 1; return true; }
        return false;
    }

    public static void Load()
    {
        try
        {
            if (!File.Exists(FilePath)) return;
            var root = Json.Parse(File.ReadAllText(FilePath, Encoding.UTF8)) as Dictionary<string, object>;
            if (root == null) return;
            object v;
            if (root.TryGetValue("theme", out v) && v is string) Theme = (string)v;
            if (root.TryGetValue("lang", out v) && v is string) Lang = (string)v;
            SeenVersion = "0.2.3";                            // ayar dosyası var ama kayıt yok: bu özellikten önceki sürümden güncelleme
            if (root.TryGetValue("seen", out v) && v is string) SeenVersion = (string)v;
            if (root.TryGetValue("fps", out v)) SetPref("fps", v);
            if (root.TryGetValue("res", out v)) SetPref("res", v);
            if (root.TryGetValue("vol", out v)) SetPref("vol", v);
            if (root.TryGetValue("mute", out v)) SetPref("mute", v);
            if (root.TryGetValue("shade", out v)) SetPref("shade", v);
            if (root.TryGetValue("duck", out v)) SetPref("duck", v);
            if (root.TryGetValue("monitor", out v) && v is string) Monitor = (string)v;
            if (root.TryGetValue("params", out v) && v is Dictionary<string, object>)
                foreach (var kv in (Dictionary<string, object>)v)
                {
                    var d = kv.Value as Dictionary<string, object>;
                    if (d != null) Params[kv.Key] = d;
                }
            Log.Write("Ayarlar okundu: tema " + Theme);
        }
        catch (Exception ex) { Log.Write("Ayarlar okunamadı (varsayılanlar kullanılacak): " + ex.Message); }
    }

    public static void Save()
    {
        try
        {
            Directory.CreateDirectory(Log.DataDir);
            string tmp = FilePath + ".tmp";               // önce geçici dosya: yarıda kesilen yazma ayarları bozmasın
            File.WriteAllText(tmp, Json.Stringify(Json.Obj("version", 1, "theme", Theme, "lang", Lang, "seen", SeenVersion, "fps", Fps, "res", Res, "vol", Vol, "mute", Mute ? 1 : 0, "shade", Shade ? 1 : 0, "duck", Duck ? 1 : 0, "monitor", Monitor, "params", Params)), new UTF8Encoding(false));
            if (File.Exists(FilePath)) File.Replace(tmp, FilePath, null); else File.Move(tmp, FilePath);
        }
        catch (Exception ex) { Log.Write("Ayarlar kaydedilemedi: " + ex.Message); }
    }

    public static Dictionary<string, object> For(string theme)
    {
        Dictionary<string, object> d;
        if (!Params.TryGetValue(theme, out d)) Params[theme] = d = new Dictionary<string, object>();
        return d;
    }
}

// Arayüz dili: metinler prototype/i18n/<dil>.json içinde (ui: ayar sayfası, host: tepsi menüsü ve iletiler, themes: tema adları ve parametreler;
// İngilizce tema metinleri themes.json'un kendisidir). Varsayılan "sistem dili"; desteklenmeyen dilde İngilizce.
static class I18n
{
    // Dil eklerken settings.html'deki LANGS listesini de güncelle.
    public static readonly string[] Supported = { "en", "tr" };
    public static string Code = "en", Sys = "en";     // kullanılan dil; "sistem dili" seçiliyken kullanılacak dil
    static Dictionary<string, object> cur, en;

    public static string FromCulture(System.Globalization.CultureInfo c)
    {
        string two = c.TwoLetterISOLanguageName;
        return Array.IndexOf(Supported, two) >= 0 ? two : "en";
    }

    public static void Load(string pageDir, string setting)
    {
        Sys = FromCulture(System.Globalization.CultureInfo.CurrentUICulture);
        Code = Array.IndexOf(Supported, setting) >= 0 ? setting : Sys;
        en = Read(pageDir, "en");
        cur = Code == "en" ? en : Read(pageDir, Code);
        Log.Write("Arayüz dili: " + Code + " (ayar: " + setting + ", sistem: " + Sys + ")");
    }

    static Dictionary<string, object> Read(string pageDir, string code)
    {
        try
        {
            var root = Json.Parse(File.ReadAllText(Path.Combine(Path.Combine(pageDir, "i18n"), code + ".json"), Encoding.UTF8)) as Dictionary<string, object>;
            object h;
            return root != null && root.TryGetValue("host", out h) ? h as Dictionary<string, object> : null;
        }
        catch (Exception ex) { Log.Write("Dil dosyası okunamadı (" + code + "): " + ex.Message); return null; }
    }

    // Bir metin: seçili dil → İngilizce; {ad} yerine sonradan çift olarak verilen değer yazılır
    public static string T(string key, params string[] kv)
    {
        object v = null;
        bool found = (cur != null && cur.TryGetValue(key, out v)) || (en != null && en.TryGetValue(key, out v));
        string str = found ? (v as string ?? key) : key;
        for (int i = 0; i + 1 < kv.Length; i += 2) str = str.Replace("{" + kv[i] + "}", kv[i + 1]);
        return str;
    }
}

// Programın yaşam döngüsü: tepsi simgesi hep durur; duvar kâğıdı penceresi yok olursa yenisi kurulur
// Menü: tepsi simgesine sağ tık, Ctrl+Alt+H (ya da --menu)
// Ayarlar: programı yeniden çalıştırma, tepsi simgesine sol tık, menü → Ayarlar (ya da --settings)
class HostContext : ApplicationContext
{
    public const string RunKey = @"Software\Microsoft\Windows\CurrentVersion\Run", RunName = "Flowers";
    static readonly MethodInfo ShowTrayMenu =
        typeof(NotifyIcon).GetMethod("ShowContextMenu", BindingFlags.Instance | BindingFlags.NonPublic);

    readonly string pageDir;
    Dictionary<string, List<string>> whatsNew;          // güncelleme sonrası gösterilecek yenilikler, dil koduna göre (yoksa null)
    readonly NotifyIcon tray;
    readonly ToolStripMenuItem pauseItem, muteItem, autoStartItem, settingsItem, updateItem, exitItem;
    readonly ResourceMonitor monitor = new ResourceMonitor();
    readonly AudioWatch audio = new AudioWatch();
    readonly AudioGate audioGate = new AudioGate();
    readonly System.Windows.Forms.Timer watch;
    readonly EventWaitHandle exitEvent, menuEvent, settingsEvent;
    readonly HotkeyWindow hotkey = new HotkeyWindow();
    readonly Queue<DateTime> restarts = new Queue<DateTime>();
    WallpaperForm form, dead;
    SettingsForm settingsWin;
    DateTime nextStart = DateTime.MaxValue, saveDue = DateTime.MaxValue;
    bool manualPause, exiting;
    string autoStartSw;                                 // otomatik başlatma çalışmadıysa güvenlik yazılımının adı ("" = tanınmadı); sorun yoksa null
    string updateVersion, updateStatus = "", updateError = "";
    bool updateAuto;                        // zamanlayıcı denetimi: sessiz, yalnız yeni sürümü bildirir, kurmaz
    string notifiedVersion;                 // bildirimi gösterilen son sürüm: aynı sürüm için saatte bir tekrarlanmasın
    readonly System.Windows.Forms.Timer updateTimer = new System.Windows.Forms.Timer();
    bool updateQuiet;                       // ayar penceresinden başlatılan denetim: sonucu sayfa söyler, kurulum için düğme beklenir
    Process updateProc;                                 // çalışan güncelleme betiği
    const string VersionUrl = "https://raw.githubusercontent.com/mew1010/Flowers/main/tools/version.json";
    bool updateBusy;                                    // denetleniyor / güncelleniyor
    volatile bool checkReady;                           // arka plan denetimi bitti: sonucu Watch() arayüz iş parçacığında alır
    string checkLatest, checkError;
    DateTime nextStats = DateTime.MinValue;             // ayar penceresi açıkken 2 saniyede bir kaynak kullanımı ölçülür
    bool statsBusy;
    volatile string statsMessage;

    public HostContext(string pageDir, bool showSettings)
    {
        this.pageDir = pageDir;
        Log.Write("Başladı, sayfa klasörü: " + pageDir + (showSettings ? "" : " (otomatik başlatma)"));
        if (showSettings) autoStartSw = AutoStartCheck.Detect(IsAutoStart());
        Settings.Load();
        I18n.Load(pageDir, Settings.Lang);
        PrepareWhatsNew();
        exitEvent = new EventWaitHandle(false, EventResetMode.AutoReset, Program.ExitEventName);
        menuEvent = new EventWaitHandle(false, EventResetMode.AutoReset, Program.MenuEventName);
        settingsEvent = new EventWaitHandle(false, EventResetMode.AutoReset, Program.SettingsEventName);

        // Ctrl+Alt+H: fare konumunda menü
        bool hotkeyOk = hotkey.Register(Native.MOD_CONTROL | Native.MOD_ALT | Native.MOD_NOREPEAT, Keys.H);
        hotkey.Pressed += delegate { ShowMenu(); };
        Log.Write(hotkeyOk ? "Ctrl+Alt+H kısayolu kaydedildi" : "Ctrl+Alt+H kısayolu kaydedilemedi (başka program kullanıyor olabilir)");

        pauseItem = new ToolStripMenuItem(I18n.T("trayPause"), null, delegate { SetPause(!manualPause); });
        muteItem = new ToolStripMenuItem(I18n.T("trayMute"), null, delegate { ToggleMute(); });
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
                    using (RegistryKey k = Registry.CurrentUser.CreateSubKey(RunKey))   // yedek kayıtta parametre eksikse ekle
                        k.SetValue(RunName, "\"" + Application.ExecutablePath + "\" --autostart");
            }
            catch (Exception ex) { Log.Write("Otomatik başlatma taşınamadı, eski kayıt duruyor: " + ex.Message); }
        }
        RemoveOldUpdaterShortcut();
        // Kalın: güncelle (yeşil oklu, sürümü yazar) ve ayarlar
        var bold = new Font(SystemFonts.MenuFont, FontStyle.Bold);
        updateItem = new ToolStripMenuItem(UpdateItemText(), UpdateArrow(), delegate { CheckForUpdates(false); }) { Font = bold };
        settingsItem = new ToolStripMenuItem(I18n.T("traySettings"), null, delegate { OpenSettings(); }) { Font = bold };
        exitItem = new ToolStripMenuItem(I18n.T("trayExit"), null, delegate { Exit(); });

        tray = new NotifyIcon();
        tray.Icon = AppIcon.Create();
        tray.Text = "Flowers";
        var menu = new ContextMenuStrip();
        menu.Items.AddRange(new ToolStripItem[] {
            updateItem,
            new ToolStripSeparator(),
            settingsItem,
            pauseItem,
            muteItem,
            autoStartItem,
            new ToolStripSeparator(),
            exitItem,
        });
        menu.Opening += delegate { autoStartItem.Checked = IsAutoStart(); muteItem.Checked = Settings.Mute; };   // sağ tık menüyü kendisi açar
        tray.ContextMenuStrip = menu;
        tray.MouseUp += delegate(object s, MouseEventArgs e) { if (e.Button == MouseButtons.Left) OpenSettings(); };   // sol tık: ayarlar
        tray.Visible = true;
        ShowWelcomeOnce(hotkeyOk);

        watch = new System.Windows.Forms.Timer();
        watch.Interval = 500;
        watch.Tick += delegate { Watch(); };
        watch.Start();
        updateTimer.Interval = 30000;                    // açılıştan 30 sn sonra ilk denetim (ağ geç gelebilir), sonra saatte bir
        updateTimer.Tick += delegate { updateTimer.Interval = 3600000; CheckForUpdates(true, true); };
        updateTimer.Start();
        StartForm();
        if (showSettings) OpenSettings();   // yalnız elle açılınca; oturum açılışında pencere de görev çubuğu parlaması da yok (bekleyen yenilikler ayarlar ilk açılınca gösterilir)
    }

    // Dil değişince tepsi menüsü metinleri de değişir
    void ApplyTrayTexts()
    {
        settingsItem.Text = I18n.T("traySettings");
        pauseItem.Text = I18n.T("trayPause");
        muteItem.Text = I18n.T("trayMute");
        autoStartItem.Text = I18n.T("trayAutostart");
        updateItem.Text = UpdateItemText();
        exitItem.Text = I18n.T("trayExit");
    }

    static string UpdateItemText()
    {
        return I18n.T("trayUpdate") + "  ·  " + I18n.T("trayVersion", "version", CurrentVersion());
    }

    // Menüde "Güncellemeleri denetle" simgesi: yeşil daire içinde yukarı ok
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

    // Elle duraklatma (tepsi ve ayar penceresi); kaydedilmez
    void SetPause(bool on)
    {
        manualPause = on;
        pauseItem.Checked = on;
        if (settingsWin != null) settingsWin.Post(Json.Stringify(Json.Obj("t", "paused", "v", on)));
    }

    void ToggleMute()
    {
        Settings.Mute = !Settings.Mute;
        SaveSoon();
        if (form != null) form.Post(Json.Stringify(Json.Obj("t", "settings", "v", Settings.PrefObj())));
        if (settingsWin != null) settingsWin.Post(Json.Stringify(Json.Obj("t", "sound", "vol", Settings.Vol, "mute", Settings.Mute)));
        Log.Write(Settings.Mute ? "Ses kapatıldı" : "Ses açıldı");
    }

    // Güncellemeden sonraki ilk açılışta prototype/whatsnew.json içinden, görülen sürümden yeni olanların maddeleri toplanır.
    // İlk kurulumda (görülen sürüm boş) popup çıkmaz; yeni sürüm kaydı yapılır.
    void PrepareWhatsNew()
    {
        string cur = CurrentVersion(), seen = Settings.SeenVersion;
        if (seen == cur) return;
        if (seen != "")
        {
            try
            {
                var root = Json.Parse(File.ReadAllText(Path.Combine(pageDir, "whatsnew.json"), Encoding.UTF8)) as Dictionary<string, object>;
                var versions = new List<string>();
                if (root != null) foreach (string k in root.Keys) if (IsNewer(k, seen) && !IsNewer(k, cur)) versions.Add(k);
                versions.Sort((a, b) => IsNewer(a, b) ? -1 : 1);       // yenisi üstte
                // Her sürümden başlık maddesi (büyük sürümlerden iki) mutlaka girer; kalan yer sırayla doldurulur. En çok 6 madde. Her dil için ayrı; pencere dil değişince kendini günceller.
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
                    // Büyük sürümün ilk maddesi en üste, yıldızlı ("★ " önekini sayfa yıldız imine çevirir)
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

    // Ayar penceresi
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
        // Program SW_HIDE ile başlatıldıysa WinForms Visible=true sayabilir ama pencere gizli kalır;
        // Activate / Show düzeltmez. SW_RESTORE hem gizliyi hem küçültülmüşü açar (SW_SHOW küçültülmüşü açmaz).
        Native.ShowWindow(settingsWin.Handle, Native.SW_RESTORE);
        settingsWin.Activate();
    }

    // Duvar kâğıdı sayfasına giden ayarlar: temanın parametreleri + genel kare hızı, kalite ve ses (cap30, fps, res, vol temaya kaydedilmez)
    string SettingsMessage()
    {
        var v = new Dictionary<string, object>(Settings.For(Settings.Theme));
        foreach (var kv in Settings.PrefObj()) v[kv.Key] = kv.Value;
        v["sun"] = Place.Sun;
        return Json.Stringify(Json.Obj("t", "settings", "v", v));
    }

    // Ayar sayfasından tema seçimi
    void SwitchTheme(string id)
    {
        string page = Themes.PageFor(pageDir, id);
        if (page == null || id == Settings.Theme) return;
        Settings.Theme = id;
        SaveSoon();
        Videos.Ensure(pageDir, id);
        if (form != null) form.LoadPage(page);
        Log.Write("Tema değişti: " + id);
    }

    string UpdateStateMessage()
    {
        return Json.Stringify(Json.Obj("t", "updateState", "version", updateVersion,
            "status", updateStatus, "error", updateError));
    }

    void PostUpdateState()
    {
        if (settingsWin != null) settingsWin.Post(UpdateStateMessage());
    }

    // ---- Güncelleme denetimi: GitHub tools/version.json sürümü okunur; yeniyse tools\update.ps1 çalışır (git pull, derleme, yeniden açma) ----
    static string CurrentVersion()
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
        if (updateBusy || exiting || updateProc != null) return;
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
        ThreadPool.QueueUserWorkItem(delegate
        {
            string latest = null, err = null;
            try
            {
                System.Net.ServicePointManager.SecurityProtocol = (System.Net.SecurityProtocolType)3072;   // TLS 1.2
                using (var wc = new System.Net.WebClient())
                {
                    wc.Encoding = Encoding.UTF8;
                    wc.Headers[System.Net.HttpRequestHeader.UserAgent] = "Flowers";
                    wc.Headers[System.Net.HttpRequestHeader.CacheControl] = "no-cache";
                    var o = Json.Parse(wc.DownloadString(VersionUrl + "?t=" + DateTime.UtcNow.Ticks)) as Dictionary<string, object>;
                    latest = o != null && o.ContainsKey("version") ? (o["version"] as string ?? "").Trim() : "";
                    Version tmp;
                    if (!Version.TryParse(latest, out tmp)) { latest = null; err = "version.json"; }
                }
            }
            catch (Exception ex) { err = ex.Message; }
            checkLatest = latest;
            checkError = err;
            checkReady = true;
        });
    }

    // Arka plan denetimi bitti (arayüz iş parçacığı, Watch() çağırır)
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
        else if (updateQuiet) PostUpdateState();             // ayar penceresi: popup'taki düğme beklenir
        else StartUpdate(false);                        // tepsi menüsü: hemen kurulur
    }

    // Bulunan yeni sürümü kurar: git kopyasında güncelleme betiği, değilse GitHub sayfası. quiet: ayar penceresinden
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
            updateStatus = "installing"; updateError = "";
            PostUpdateState();
            if (!quiet) Balloon(I18n.T("updateFound", "version", updateVersion));
            var psi = new ProcessStartInfo("powershell.exe", "-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File \"" + script + "\" -Silent");
            psi.WorkingDirectory = root;
            psi.UseShellExecute = false;
            psi.CreateNoWindow = true;
            updateProc = Process.Start(psi);     // betik önce bu programı kapatır, derler ve yeniden açar
        }
        catch (Exception ex)
        {
            Log.Write("Güncelleme betiği başlatılamadı: " + ex.Message);
            updateStatus = "error"; updateError = "start";
            PostUpdateState();
            Balloon(I18n.T("updateStartFail", "msg", ex.Message));
        }
    }

    // İnen videoların yüzdesi ayar penceresine de gider (kart ve önizleme "Yükleniyor %42" gösterir)
    string lastSettingsLoad = "";
    void PostSettingsLoad()
    {
        if (settingsWin == null) return;
        string json = Json.Stringify(Json.Obj("t", "load", "p", Videos.Progress()));
        if (json == lastSettingsLoad) return;
        lastSettingsLoad = json;
        settingsWin.Post(json);
    }

    // Ayar penceresi açıkken kaynak kullanımı arka planda ölçülür, sonucu Watch() sayfaya gönderir
    void PumpStats()
    {
        string msg = statsMessage;
        if (msg != null) { statsMessage = null; if (settingsWin != null) settingsWin.Post(msg); }
        if (settingsWin == null || statsBusy || DateTime.Now < nextStats) return;
        nextStats = DateTime.Now.AddSeconds(2);
        statsBusy = true;
        ThreadPool.QueueUserWorkItem(delegate
        {
            try
            {
                monitor.Sample();
                statsMessage = Json.Stringify(Json.Obj("t", "stats", "cpu", monitor.Cpu, "ram", monitor.Ram, "gpu", monitor.Gpu));
            }
            catch (Exception ex) { Log.Write("Kaynak kullanımı okunamadı: " + ex.Message); }
            finally { statsBusy = false; }
        });
    }

    // Başka ses çalarken duvar kâğıdı sesi susar; ses zaten kapalıysa ya da ayar kapalıysa hiç dinlenmez
    void PollAudio()
    {
        bool listen = Settings.Duck && !Settings.Mute && Settings.Vol > 0;
        if (!listen) audioGate.Reset();
        bool duck = listen && audioGate.Step(audio.OtherPlaying(), DateTime.UtcNow);
        if (duck == Settings.Ducked) return;
        Settings.Ducked = duck;
        if (form != null) form.Post(Json.Stringify(Json.Obj("t", "settings", "v", Settings.PrefObj())));
        Log.Write(duck ? "Başka ses çalıyor: tema sesi susturuldu" : "Tema sesi geri açıldı");
    }

    void SaveSoon() { saveDue = DateTime.Now.AddMilliseconds(600); }

    // Ayar sayfasından gelen iletiler: hello / set / reset / theme / pref / pause / autostartWarnSeen / whatsNewSeen / lang / updateCheck / updateProgram
    public void OnSettingsMessage(string s)
    {
        var m = Json.Parse(s) as Dictionary<string, object>;
        if (m == null || settingsWin == null) return;
        object t;
        m.TryGetValue("t", out t);
        switch (t as string)
        {
            case "hello":
                lastSettingsLoad = "";                          // yeni açılan sayfaya indirme durumu yeniden gider
                Rectangle scr = Settings.Pick().Bounds;
                settingsWin.Post(Json.Stringify(Json.Obj("t", "init", "theme", Settings.Theme, "params", Settings.Params,
                    "screen", Json.Obj("w", scr.Width, "h", scr.Height), "monitors", MonitorList(), "monitor", Settings.Monitor,
                    "autostartWarn", autoStartSw != null, "autostartSw", autoStartSw ?? "",
                    "langEff", I18n.Code, "langSys", I18n.Sys,
                    "fps", Settings.Fps, "res", Settings.Res, "vol", Settings.Vol, "mute", Settings.Mute, "sun", Place.Sun,
                    "shade", Settings.Shade, "duck", Settings.Duck, "autostart", IsAutoStart(), "isolated", InstallProfile.Isolated,
                    "paused", manualPause, "version", CurrentVersion(),
                    "whatsNew", whatsNew)));
                settingsWin.Post(Settings.SlowMsg());
                if (updateStatus != "") PostUpdateState();
                if (form != null && form.LastIcons != "") settingsWin.Post(form.LastIcons);
                break;
            case "set":
            {
                string theme = m["theme"] as string, key = m["key"] as string;
                if (theme == null || key == null) return;
                Settings.For(theme)[key] = m["value"];
                if (theme == Settings.Theme && form != null)
                    form.Post(Json.Stringify(Json.Obj("t", "settings", "v", Json.Obj(key, m["value"]))));
                SaveSoon();
                break;
            }
            case "reset":
            {
                string theme = m["theme"] as string;
                if (theme == null) return;
                Settings.Params.Remove(theme);
                if (theme == Settings.Theme && form != null)
                    form.Post(Json.Stringify(Json.Obj("t", "reset", "v", Settings.PrefObj())));
                SaveSoon();
                Log.Write("Varsayılana dönüldü: " + theme);
                break;
            }
            case "theme":
            {
                string id = m["id"] as string;
                if (id == null || Themes.PageFor(pageDir, id) == null)
                {
                    settingsWin.Post(Json.Stringify(Json.Obj("t", "themeChanged", "id", Settings.Theme)));
                    Log.Write("Bilinmeyen tema isteği reddedildi: " + (id ?? "null"));
                    return;
                }
                SwitchTheme(id);
                break;
            }
            case "pref":                                    // genel tercih: kare hızı, görüntü kalitesi, ses, simge gölgesi, otomatik başlatma
            {
                string key = m.ContainsKey("key") ? m["key"] as string : null;
                object v;
                if (key == null || !m.TryGetValue("v", out v)) return;
                if (key == "autostart")                       // Windows kaydıdır, settings.json'a yazılmaz
                {
                    if (v is int && ((int)v == 0 || (int)v == 1)) SetAutoStart((int)v == 1);
                    return;
                }
                if (key == "monitor") { SetMonitor(v as string); return; }
                if (!Settings.SetPref(key, v)) return;
                SaveSoon();
                if (form != null)
                    form.Post(Json.Stringify(Json.Obj("t", "settings", "v", Settings.PrefObj())));
                if (key != "vol") Log.Write("Tercih: " + key + " = " + v);   // sürgü sürüklenirken günlük dolmasın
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
            case "lang":                                    // dil değişti: kaydet, tepsi menüsünü güncelle, kullanılan dili sayfaya bildir
            {
                object v;
                if (!m.TryGetValue("v", out v) || !(v is string)) return;
                Settings.Lang = (string)v;
                SaveSoon();
                I18n.Load(pageDir, Settings.Lang);
                ApplyTrayTexts();
                settingsWin.Post(Json.Stringify(Json.Obj("t", "lang", "eff", I18n.Code)));
                break;
            }
            case "updateProgram":
                StartUpdate(true);
                break;
            case "updateCheck":
                CheckForUpdates(true);
                break;
        }
    }

    // Fare konumunda tepsi menüsü (NotifyIcon'un kendi yöntemi ön pencereyi yönetir, dışarı tıklayınca kapanır)
    void ShowMenu()
    {
        if (exiting) return;
        if (ShowTrayMenu != null) ShowTrayMenu.Invoke(tray, null);
    }

    // İlk çalıştırmada menünün yerini anlatan bildirim
    void ShowWelcomeOnce(bool hotkeyOk)
    {
        try
        {
            string flag = Path.Combine(Log.DataDir, "welcome.shown");
            if (File.Exists(flag)) return;
            Directory.CreateDirectory(Log.DataDir);
            tray.ShowBalloonTip(10000, I18n.T("welcomeTitle"),
                I18n.T("welcomeBody", "hotkey", hotkeyOk ? I18n.T("welcomeHotkey") : ""), ToolTipIcon.Info);
            File.WriteAllText(flag, DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss"));
        }
        catch (Exception ex) { Log.Write("İlk bildirim gösterilemedi: " + ex.Message); }
    }

    // Otomatik başlatma: önce kullanıcının Başlangıç klasöründeki kısayol; eski Run kaydı taşınır.
    // Ek yetki isteyen görev zamanlayıcı kullanılmaz; kısayol oluşturulamazsa Run kaydı yedek olarak kalır.
    static string AutoStartShortcutPath
    {
        get { return Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Startup), "Flowers.lnk"); }
    }

    // Eski sürümlerin kurduğu "Flowers güncelle" açılış kısayolu her oturum açılışında ayar penceresini açıyordu;
    // yalnız update.ps1'e giden bu kısayol silinir, başka bir şeye dokunulmaz.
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
            string target = link.GetType().InvokeMember("TargetPath", BindingFlags.GetProperty,
                null, link, null) as string;
            string arguments = link.GetType().InvokeMember("Arguments", BindingFlags.GetProperty,
                null, link, null) as string;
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
            link.GetType().InvokeMember("TargetPath", BindingFlags.SetProperty,
                null, link, new object[] { Application.ExecutablePath });
            link.GetType().InvokeMember("Arguments", BindingFlags.SetProperty,
                null, link, new object[] { "--autostart" });
            link.GetType().InvokeMember("WorkingDirectory", BindingFlags.SetProperty,
                null, link, new object[] { Path.GetDirectoryName(Application.ExecutablePath) });
            link.GetType().InvokeMember("IconLocation", BindingFlags.SetProperty,
                null, link, new object[] { Application.ExecutablePath + ",0" });
            link.GetType().InvokeMember("Description", BindingFlags.SetProperty,
                null, link, new object[] { "Flowers" });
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
            if (InstallProfile.Isolated) { }          // yalıtık kurulum kayda dokunmaz; arayüze yine gerçek durum bildirilir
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

    void StartForm()
    {
        nextStart = DateTime.MaxValue;
        if (Themes.PageFor(pageDir, Settings.Theme) == null) Settings.Theme = "beach";
        Videos.Ensure(pageDir, Settings.Theme);
        string page = Themes.PageFor(pageDir, Settings.Theme);
        if (page == null)
        {
            Log.Write("Yüklenebilir tema yok; 5 saniye sonra yeniden denenecek");
            nextStart = DateTime.Now.AddSeconds(5);
            return;
        }
        form = new WallpaperForm(pageDir, page);
        form.SettingsJson = SettingsMessage;
        form.HostPause = delegate { return manualPause ? "elle" : hotkey.Locked ? "oturum kilitli" : hotkey.DisplayOff ? "ekran kapalı" : null; };
        form.IconsChanged += delegate(string json) { if (settingsWin != null) settingsWin.Post(json); };
        form.SlowChanged += delegate(string json) { if (settingsWin != null) settingsWin.Post(json); };
        form.HandleDestroyed += OnFormGone;
        form.Show();
    }

    bool planned;                                       // duvar kâğıdı penceresi bilerek kapatıldı (ekran değişimi)

    // Ayar penceresine: takılı ekranlar. Birincilin kimliği boş (Windows birincili değiştirirse seçim onu izler)
    static List<object> MonitorList()
    {
        var l = new List<object>();
        foreach (Screen s in Screen.AllScreens)
            l.Add(Json.Obj("id", s.Primary ? "" : s.DeviceName, "w", s.Bounds.Width, "h", s.Bounds.Height, "primary", s.Primary));
        return l;
    }

    void SetMonitor(string id)
    {
        bool known = id == "";
        if (id != null) foreach (Screen s in Screen.AllScreens) if (s.DeviceName == id && !s.Primary) known = true;
        if (!known || id == Settings.Monitor) return;
        Settings.Monitor = id;
        SaveSoon();
        Rectangle scr = Settings.Pick().Bounds;
        if (settingsWin != null) settingsWin.Post(Json.Stringify(Json.Obj("t", "screen", "w", scr.Width, "h", scr.Height)));
        if (form != null) { planned = true; form.Shutdown(); }   // yeni ekranda yeniden kurulur (Watch)
        Log.Write("Ekran: " + (id == "" ? "birincil" : id));
    }

    void OnFormGone(object sender, EventArgs e)
    {
        var f = (WallpaperForm)sender;
        if (f != form) return;
        form = null;
        dead = f;                                        // yok edilme geri çağrısının içinde tekrar girmemek için sonra zamanlayıcıda bırakılır
        if (exiting) return;
        if (f.Fatal) { Exit(); return; }
        if (planned) { planned = false; nextStart = DateTime.Now; return; }   // ekran değişti: kasıtlı yeniden kurma, çökme sayılmaz

        // 1 dakikada defalarca yok olduysa yeniden deneme: Gezgin ile inatlaşma
        restarts.Enqueue(DateTime.Now);
        while (restarts.Count > 0 && (DateTime.Now - restarts.Peek()).TotalSeconds > 60) restarts.Dequeue();
        if (restarts.Count > 5)
        {
            Log.Write("Duvar kâğıdı penceresi 1 dakikada 5 kereden fazla yok oldu; deneme bırakıldı");
            MessageBox.Show(I18n.T("errRebuilt") + "\n\n" + I18n.T("errSeeLog", "path", Log.FilePath), "Flowers");
            Exit();
            return;
        }
        Log.Write("Duvar kâğıdı penceresi yok oldu (Gezgin katmanı yeniden kurdu); 1 saniye sonra yeniden takılacak");
        nextStart = DateTime.Now.AddSeconds(1);
    }

    void Watch()
    {
        if (dead != null) { try { dead.Dispose(); } catch { } dead = null; }
        if (exitEvent.WaitOne(0)) { Exit(); return; }
        if (menuEvent.WaitOne(0)) ShowMenu();
        if (checkReady) { checkReady = false; FinishUpdateCheck(); }
        if (updateProc != null && updateProc.HasExited)   // başarılı betik bu programı kapatır; açıkken bittiyse güncelleme alınamadı
        {
            int exitCode = updateProc.ExitCode;
            Log.Write("Güncelleme tamamlanamadı (ayrıntı update.log içinde), çıkış kodu " + exitCode);
            updateProc.Dispose(); updateProc = null;
            updateStatus = "error";
            updateError = exitCode == 2 ? "local" : exitCode == 3 ? "net" : "start";
            PostUpdateState();
        }
        PumpStats();
        PostSettingsLoad();
        PollAudio();
        if (settingsEvent.WaitOne(0)) OpenSettings();
        if (DateTime.Now >= saveDue) { saveDue = DateTime.MaxValue; Settings.Save(); }
        if (form == null && !exiting && DateTime.Now >= nextStart) StartForm();
    }

    void Exit()
    {
        if (exiting) return;
        exiting = true;
        watch.Stop(); updateTimer.Stop();
        if (saveDue != DateTime.MaxValue) Settings.Save();
        if (settingsWin != null) { try { settingsWin.Close(); } catch { } }
        hotkey.Dispose();
        tray.Visible = false;
        if (form != null) form.Shutdown();
        Log.Write("Çıkış");
        ExitThread();
    }
}

// Flowers'ın kaynak kullanımı: bu süreç ve başlattığı WebView2 alt süreçleri (çizimi asıl onlar yapar).
// CPU = süreçlerin CPU süresi artışı / (aralık × mantıksal işlemci); RAM = çalışma kümesi (MB); GPU = "GPU Engine" sayaçlarında motor türlerinin en yükseği. Alınamayan -1.
class ResourceMonitor
{
    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Auto)]
    struct PROCESSENTRY32
    {
        public uint dwSize, cntUsage, th32ProcessID;
        public UIntPtr th32DefaultHeapID;
        public uint th32ModuleID, cntThreads, th32ParentProcessID;
        public int pcPriClassBase;
        public uint dwFlags;
        [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 260)] public string szExeFile;
    }
    [DllImport("kernel32.dll", SetLastError = true)] static extern IntPtr CreateToolhelp32Snapshot(uint flags, uint pid);
    [DllImport("kernel32.dll", CharSet = CharSet.Auto)] static extern bool Process32First(IntPtr snap, ref PROCESSENTRY32 e);
    [DllImport("kernel32.dll", CharSet = CharSet.Auto)] static extern bool Process32Next(IntPtr snap, ref PROCESSENTRY32 e);
    [DllImport("kernel32.dll")] static extern bool CloseHandle(IntPtr h);

    public double Cpu = -1, Ram = -1, Gpu = -1;
    readonly Dictionary<int, TimeSpan> lastCpu = new Dictionary<int, TimeSpan>();
    readonly Dictionary<string, PerformanceCounter> gpuCounters = new Dictionary<string, PerformanceCounter>();
    DateTime lastTime = DateTime.MinValue;
    int gpuFails;
    bool gpuOff;

    internal static List<int> FamilyPids()
    {
        var parent = new Dictionary<int, int>();
        IntPtr snap = CreateToolhelp32Snapshot(2, 0);          // TH32CS_SNAPPROCESS
        if (snap != new IntPtr(-1))
        {
            try
            {
                var e = new PROCESSENTRY32();
                e.dwSize = (uint)Marshal.SizeOf(typeof(PROCESSENTRY32));
                if (Process32First(snap, ref e))
                    do { parent[(int)e.th32ProcessID] = (int)e.th32ParentProcessID; } while (Process32Next(snap, ref e));
            }
            finally { CloseHandle(snap); }
        }
        var family = new List<int>();
        family.Add(Process.GetCurrentProcess().Id);
        bool grew = true;
        while (grew)
        {
            grew = false;
            foreach (var kv in parent)
                if (!family.Contains(kv.Key) && family.Contains(kv.Value)) { family.Add(kv.Key); grew = true; }
        }
        return family;
    }

    public void Sample()
    {
        List<int> pids = FamilyPids();
        DateTime now = DateTime.UtcNow;
        double cpuMs = 0, ram = 0;
        var seen = new Dictionary<int, TimeSpan>();
        foreach (int pid in pids)
        {
            try
            {
                using (Process p = Process.GetProcessById(pid))
                {
                    TimeSpan t = p.TotalProcessorTime, prev;
                    seen[pid] = t;
                    if (lastCpu.TryGetValue(pid, out prev)) cpuMs += (t - prev).TotalMilliseconds;
                    ram += p.WorkingSet64;
                }
            }
            catch { }       // süreç az önce kapandı
        }
        if (lastTime != DateTime.MinValue)
        {
            double wall = (now - lastTime).TotalMilliseconds * Environment.ProcessorCount;
            Cpu = wall > 0 ? Math.Min(100, cpuMs / wall * 100) : 0;
        }
        lastTime = now;
        lastCpu.Clear();
        foreach (var kv in seen) lastCpu[kv.Key] = kv.Value;
        Ram = ram / 1048576.0;
        Gpu = SampleGpu(pids);
    }

    double SampleGpu(List<int> pids)
    {
        if (gpuOff) return -1;
        try
        {
            string[] names = new PerformanceCounterCategory("GPU Engine").GetInstanceNames();
            var live = new Dictionary<string, bool>();
            var byType = new Dictionary<string, double>();
            foreach (string n in names)
            {
                if (!n.StartsWith("pid_")) continue;           // pid_1234_luid_0x..._phys_0_eng_0_engtype_3D
                int us = n.IndexOf('_', 4), pid;
                if (us < 0 || !int.TryParse(n.Substring(4, us - 4), out pid) || !pids.Contains(pid)) continue;
                live[n] = true;
                PerformanceCounter c;
                if (!gpuCounters.TryGetValue(n, out c))
                {
                    c = new PerformanceCounter("GPU Engine", "Utilization Percentage", n, true);
                    gpuCounters[n] = c;
                    c.NextValue();                              // ilk okuma anlamsızdır
                    continue;
                }
                int et = n.LastIndexOf("engtype_");
                string type = et >= 0 ? n.Substring(et) : "";
                double sum;
                byType.TryGetValue(type, out sum);
                byType[type] = sum + c.NextValue();
            }
            var stale = new List<string>();
            foreach (string k in gpuCounters.Keys) if (!live.ContainsKey(k)) stale.Add(k);
            foreach (string k in stale) { try { gpuCounters[k].Dispose(); } catch { } gpuCounters.Remove(k); }
            double max = 0;
            foreach (double v in byType.Values) if (v > max) max = v;
            gpuFails = 0;
            return Math.Min(100, max);
        }
        catch (Exception ex)
        {
            if (++gpuFails >= 3) { gpuOff = true; Log.Write("GPU kullanımı alınamıyor: " + ex.Message); }
            return -1;
        }
    }
}

// Genel kısayol tuşunu alan gizli pencere (yalnız mesaj alır)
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

// Tepsi ve ayar penceresi aynı simgeyi kullanır; derleme betiği simgeyi program klasörüne kopyalar.
static class AppIcon
{
    public static Icon Create()
    {
        return new Icon(Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "Flowers.ico"));
    }
}

// Ayar penceresi: içinde WebView2 ile prototype/settings.html
class SettingsForm : Form
{
    readonly WebView2 web;
    readonly HostContext host;
    readonly string pageDir;

    public SettingsForm(string pageDir, HostContext host)
    {
        this.pageDir = pageDir;
        this.host = host;
        Text = "Flowers";
        AccessibleName = "Flowers";
        ShowIcon = true;
        Icon = AppIcon.Create();
        StartPosition = FormStartPosition.CenterScreen;
        float s = Native.GetDpiForSystem() / 96f;       // süreç fiziksel pikselle çalıştığı için boyut ölçeğe göre hesaplanır
        ClientSize = new Size((int)(1120 * s), (int)(800 * s));     // solda önizleme, sağda parametreler, altta temalar
        MinimumSize = new Size((int)(940 * s), (int)(680 * s));   // sayfa bundan dara sığmaz; en, boya göre ayarlanır (Fit)
        BackColor = Color.FromArgb(14, 26, 43);       // settings.html --bg ile aynı

        web = new WebView2();
        web.Dock = DockStyle.Fill;
        web.DefaultBackgroundColor = BackColor;
        web.CreationProperties = WebEnv.Props();
        Controls.Add(web);
    }

    // Başlık çubuğu settings.html zemin rengine boyanır (#0e1a2b).
    // DWMWA_CAPTION_COLOR / koyu mod Windows 11 ister; eski sistemde çağrı başarısız olur, görünüm değişmez
    void ThemeTitleBar()
    {
        int dark = 1;
        int color = 0x002B1A0E;                            // COLORREF 0x00BBGGRR
        Native.DwmSetWindowAttribute(Handle, 20, ref dark, 4);    // DWMWA_USE_IMMERSIVE_DARK_MODE: açık renkli başlık yazısı
        Native.DwmSetWindowAttribute(Handle, 35, ref color, 4);   // DWMWA_CAPTION_COLOR
    }
    protected override void OnHandleCreated(EventArgs e) { base.OnHandleCreated(e); ThemeTitleBar(); }

    protected override async void OnShown(EventArgs e)
    {
        base.OnShown(e);
        try
        {
            await web.EnsureCoreWebView2Async(null);
            if (IsDisposed) return;
            var core = web.CoreWebView2;
            core.SetVirtualHostNameToFolderMapping("app.local", pageDir, CoreWebView2HostResourceAccessKind.Allow);
            core.SetVirtualHostNameToFolderMapping("media.local", Videos.Folder(), CoreWebView2HostResourceAccessKind.Allow);   // indirilen videolar
            core.Settings.AreDefaultContextMenusEnabled = false;
            core.Settings.IsStatusBarEnabled = false;
            core.Settings.IsZoomControlEnabled = false;
            core.WebMessageReceived += delegate(object s, CoreWebView2WebMessageReceivedEventArgs a)
            {
                try
                {
                    string msg = a.TryGetWebMessageAsString();
                    var o = msg.StartsWith("{\"t\":\"fit\"") ? Json.Parse(msg) as Dictionary<string, object> : null;
                    if (o != null) { Fit(Convert.ToDouble(o["a"]) / 10000, Convert.ToDouble(o["b"])); return; }
                    host.OnSettingsMessage(msg);
                }
                catch (Exception ex) { Log.Write("Ayar iletisi işlenemedi: " + ex.Message); }
            };
            string settingsUrl = "https://app.local/settings.html?v=" + Uri.EscapeDataString(Application.ProductVersion);
            Log.Write("Ayar sayfası: " + settingsUrl);
            core.Navigate(settingsUrl);
        }
        catch (Exception ex)
        {
            Log.Write("Ayar penceresi açılamadı: " + ex);
            MessageBox.Show(I18n.T("errSettings", "msg", ex.Message), "Flowers");
            Close();
        }
    }

    // Pencere eni = a × iç boy + b (sayfa hesaplar): önizleme boşluksuz sığar, ayar paneli sabit kalır
    double fitA, fitB;
    bool fitOn;
    void Fit(double a, double b)
    {
        if (a <= 0 || a > 10) return;
        fitA = a; fitB = b; fitOn = true;
        if (WindowState != FormWindowState.Normal) return;
        int w = (int)Math.Round(a * ClientSize.Height + b), h = ClientSize.Height, minW = MinimumSize.Width - (Width - ClientSize.Width);
        if (w < minW) { w = minW; h = (int)Math.Round((w - b) / a); }   // en alt sınırdaysa boy ona uyar
        if (Math.Abs(w - ClientSize.Width) > 2 || h != ClientSize.Height) ClientSize = new Size(w, h);
    }

    protected override void WndProc(ref Message m)
    {
        if (fitOn && m.Msg == 0x0084)                     // WM_NCHITTEST: kenarlar büyütmez, yalnız köşeler
        {
            base.WndProc(ref m);
            int hit = m.Result.ToInt32();
            if (hit == 10 || hit == 11 || hit == 12 || hit == 15) m.Result = (IntPtr)18;   // HTLEFT/RIGHT/TOP/BOTTOM → HTBORDER
            return;
        }
        if (fitOn && m.Msg == 0x0214)                     // WM_SIZING: köşeden sürüklerken en boya göre hesaplanır
        {
            var r = (Native.RECT)Marshal.PtrToStructure(m.LParam, typeof(Native.RECT));
            int dw = Width - ClientSize.Width, dh = Height - ClientSize.Height;
            int w = (int)Math.Round(fitA * (r.Bottom - r.Top - dh) + fitB) + dw;
            int edge = m.WParam.ToInt32();
            if (w < MinimumSize.Width)                    // en alt sınırda: boy enden hesaplanır, pencere daha fazla küçülmez
            {
                w = MinimumSize.Width;
                int h = (int)Math.Round((w - dw - fitB) / fitA) + dh;
                if (edge == 4 || edge == 5) r.Top = r.Bottom - h; else r.Bottom = r.Top + h;   // üst köşeler üst kenarı taşır
            }
            if (edge == 4 || edge == 7) r.Left = r.Right - w; else r.Right = r.Left + w;   // sol köşeler sol kenarı taşır
            Marshal.StructureToPtr(r, m.LParam, false);
            m.Result = (IntPtr)1;
            return;
        }
        base.WndProc(ref m);
    }

    public void Post(string json)
    {
        // Ayar penceresi geçicidir: WebView2 geçersizse gönderme (kapatıp açınca düzelir), hatayı duvar kâğıdı döngüsüne taşıma
        try { if (!IsDisposed && web.CoreWebView2 != null) web.CoreWebView2.PostWebMessageAsString(json); }
        catch { }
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
            AdditionalBrowserArguments = "--autoplay-policy=no-user-gesture-required --disable_direct_composition_video_overlays --disable_direct_composition_sw_video_overlays",   // video ekran kartının video işlemcisinden geçmesin: NVIDIA RTX Video orada devreye girip 4070'i 10 W'tan 90 W'a çıkarıyordu (vp_super_resolution anahtarları yetmedi)
        };
    }
}

class WallpaperForm : Form
{
    readonly WebView2 web;
    readonly System.Windows.Forms.Timer iconTimer, fgTimer, pointerTimer;
    readonly string pageDir;
    bool pointerOn, lastDown;                           // sayfa imleç konumu istedi ("pointer"); sol tuş önceki durumu
    int lastPx = int.MinValue, lastPy, lastPOn = -1;
    static readonly uint OwnPid = (uint)System.Diagnostics.Process.GetCurrentProcess().Id;
    readonly IconReader reader = new IconReader();
    Rectangle screen;
    IntPtr parentHwnd, insertAfter;
    string lastIcons = "";
    int lastPause = -1, lastFps = -1;
    string lastSlow;                                    // kare hızı düşüşünün nedeni (pilde / boşta / boş)
    bool shuttingDown, memoryLow, memoryUnsupported;
    DateTime pausedAt;

    public bool Fatal { get; private set; }

    string page;                                        // seçili temanın sayfası (themes.json "page")
    public Func<string> SettingsJson;                   // sayfa hazır olunca ilk gönderilen ayar iletisi
    public Func<string> HostPause;                      // programın duraklatma nedeni (elle, kilit, kapalı ekran); yoksa null
    public event Action<string> IconsChanged;           // simgeler değişince ayar önizlemesine iletilir
    public event Action<string> SlowChanged;            // kare hızı düşüşü değişince ayar penceresine iletilir
    public string LastIcons { get { return lastIcons; } }
    protected override bool ShowWithoutActivation { get { return true; } }

    public WallpaperForm(string pageDir, string page)
    {
        this.pageDir = pageDir;
        this.page = page;
        FormBorderStyle = FormBorderStyle.None;
        ShowInTaskbar = false;
        StartPosition = FormStartPosition.Manual;
        BackColor = Color.FromArgb(26, 163, 196);
        Text = "FlowersWindow";

        web = new WebView2();
        web.Dock = DockStyle.Fill;
        web.DefaultBackgroundColor = BackColor;
        web.CreationProperties = WebEnv.Props();
        Controls.Add(web);

        iconTimer = new System.Windows.Forms.Timer();
        iconTimer.Interval = 400;
        iconTimer.Tick += delegate { PollIcons(); };
        fgTimer = new System.Windows.Forms.Timer();
        fgTimer.Interval = 500;
        fgTimer.Tick += delegate { PollForeground(); PostLoad(); };
        pointerTimer = new System.Windows.Forms.Timer();
        pointerTimer.Interval = 33;                     // ~30 Hz; yalnız sayfa isteyince çalışır
        pointerTimer.Tick += delegate { PollPointer(); };
    }

    // İmleç konumu ve sol tık: duvar kâğıdı simgelerin arkasında olduğundan sayfa fare olayı almaz, imleç buradan okunup iletilir.
    // on: imleç masaüstünün üstünde (başka pencerenin üstünde değil); d: sol tuş bu karede basıldı
    void PollPointer()
    {
        if (!pointerOn || web.CoreWebView2 == null || lastPause > 0) return;
        Native.POINT pt;
        if (!Native.GetCursorPos(out pt)) return;
        bool inside = screen.Contains(pt.X, pt.Y), on = false;
        if (inside)
        {
            IntPtr h = Native.WindowFromPoint(pt);
            if (h != IntPtr.Zero)
            {
                uint pid; Native.GetWindowThreadProcessId(h, out pid);
                string c = Native.ClassOf(h);
                on = pid == OwnPid || c == "SysListView32" || c == "SHELLDLL_DefView" || c == "Progman" || c == "WorkerW";
            }
        }
        bool down = on && (Native.GetAsyncKeyState(0x01) & 0x8000) != 0;
        bool click = down && !lastDown;
        lastDown = down;
        int px = pt.X - screen.X, py = pt.Y - screen.Y, o = on ? 1 : 0;
        if (!click && o == lastPOn && (!on || (Math.Abs(px - lastPx) < 2 && Math.Abs(py - lastPy) < 2))) return;
        lastPx = px; lastPy = py; lastPOn = o;
        Post("{\"t\":\"ptr\",\"x\":" + px + ",\"y\":" + py + ",\"on\":" + o + ",\"d\":" + (click ? 1 : 0) + "}");
    }

    public void Post(string json)
    {
        if (web.CoreWebView2 == null) return;
        try { web.CoreWebView2.PostWebMessageAsString(json); }
        catch (InvalidOperationException ex) { WebDead(ex); }
        catch (COMException ex) { WebDead(ex); }
    }

    // WebView2 çalışma zamanı güncellenir ya da süreci kapanırsa CoreWebView2 null olmaz ama kullanılamaz; her çağrı hata verir
    // (null denetimi yakalamaz). Pencere sistemce yok edilmiş gibi davranılır: kapatılır, HostContext 1 saniye sonra yeniden kurar
    void WebDead(Exception ex)
    {
        if (shuttingDown) return;
        Log.Write("WebView2 kullanılamıyor (güncelleme ya da süreç kapanması), pencere yeniden takılıyor: " + ex.Message);
        Shutdown();
    }
    string PageUrl { get { return "https://app.local/" + page + "?wallpaper=1"; } }

    // Tema değiştirme: yeni sayfa hazır olunca ayarlar ve simgeler yeniden gönderilir
    public void LoadPage(string newPage)
    {
        page = newPage;
        pointerOn = false; pointerTimer.Stop();         // yeni sayfa isterse yeniden ister
        if (web.CoreWebView2 == null) return;
        try { web.CoreWebView2.Navigate(PageUrl); }
        catch (InvalidOperationException ex) { WebDead(ex); }
        catch (COMException ex) { WebDead(ex); }
    }

    protected override async void OnShown(EventArgs e)
    {
        base.OnShown(e);
        try
        {
            if (!File.Exists(Path.Combine(pageDir, page)))
            {
                Fail(I18n.T("errNoPage", "path", Path.Combine(pageDir, page)));
                return;
            }
            if (!AttachToDesktop())
            {
                Fail(I18n.T("errNoDesktop"));
                return;
            }
            await web.EnsureCoreWebView2Async(null);
            if (shuttingDown || IsDisposed) return;
            var core = web.CoreWebView2;
            core.SetVirtualHostNameToFolderMapping("app.local", pageDir, CoreWebView2HostResourceAccessKind.Allow);
            core.SetVirtualHostNameToFolderMapping("media.local", Videos.Folder(), CoreWebView2HostResourceAccessKind.Allow);   // indirilen videolar
            core.Settings.AreDefaultContextMenusEnabled = false;
            core.Settings.AreDevToolsEnabled = true;
            core.Settings.IsStatusBarEnabled = false;
            // Sayfa hazır olunca ("ready") önce ayarlar, sonra simgeler ve duraklatma durumu gönderilir (kıyı çizgisi ayardaki uzaklığa göre hesaplanır)
            core.WebMessageReceived += delegate(object sender, CoreWebView2WebMessageReceivedEventArgs args)
            {
                string msg = null;
                try { msg = args.TryGetWebMessageAsString(); } catch { }
                if (msg == "pointer") { pointerOn = true; lastPOn = -1; pointerTimer.Start(); return; }   // sayfa imleç konumu ister
                if (msg != "ready") return;
                if (SettingsJson != null) core.PostWebMessageAsString(SettingsJson());
                lastIcons = ""; lastLoad = ""; lastPause = -1; lastFps = -1; lastSlow = null; PollIcons(); PollForeground();
            };
            // Tema dosyaları (ör. video.js) sürüm almadan önbellekten gelebiliyor: güncellemeden sonra eski kod çalışmasın
            try { await core.Profile.ClearBrowsingDataAsync(CoreWebView2BrowsingDataKinds.DiskCache); }
            catch (Exception ex) { Log.Write("Önbellek temizlenemedi: " + ex.Message); }
            if (shuttingDown || IsDisposed) return;
            core.Navigate(PageUrl);
            iconTimer.Start();
            fgTimer.Start();
            Log.Write("WebView2 hazır: " + core.Environment.BrowserVersionString);
        }
        catch (Exception ex)
        {
            if (shuttingDown || IsDisposed) return;       // açılış sırasında pencere yok edildi: HostContext yeniden dener
            Log.Write("Başlatılamadı: " + ex);
            Fail(I18n.T("errStart", "msg", ex.Message));
        }
    }

    void Fail(string msg)
    {
        Log.Write(msg);
        MessageBox.Show(msg + "\n\n" + I18n.T("errSeeLog", "path", Log.FilePath), "Flowers");
        Fatal = true;
        Shutdown();
    }

    // Duvar kâğıdı katmanına takma
    // İki masaüstü yapısı var:
    //   · Windows 11 24H2+: Progman altında sırayla simge katmanı (SHELLDLL_DefView) → sistem duvar kâğıdı (WorkerW).
    //     Sistem katmanı duvar kâğıdı değişince (slayt / spotlight) yeniden kurulur; bu yüzden içine değil, Progman'ın katmanlı alt penceresi
    //     (WS_EX_LAYERED, alpha 255) olarak simge katmanının hemen altına takılır ve bu sıra korunur.
    //     (Progman'da normal alt pencerenin çizebileceği yüzey yoktur; katmanlı alt pencere için app.manifest Win8+ desteği bildirmelidir)
    //   · Eski sürümler: simge katmanı üst düzey bir WorkerW içindedir; arkasındaki WorkerW duvar kâğıdını çizer → onun içine takılır
    public static string AttachMode = "progman";
    bool raised;
    IntPtr zAnchor;                                     // hemen altında durmamız gereken pencere (simge katmanı)
    IntPtr winEventHook;
    Native.WinEventDelegate winEventProc;               // GC toplamasın diye tutulur

    static IntPtr FindClassicWorker()
    {
        IntPtr host = IntPtr.Zero;
        Native.EnumWindows(delegate(IntPtr h, IntPtr l)
        {
            if (Native.FindWindowEx(h, IntPtr.Zero, "SHELLDLL_DefView", null) != IntPtr.Zero) { host = h; return false; }
            return true;
        }, IntPtr.Zero);
        return host != IntPtr.Zero ? Native.FindWindowEx(IntPtr.Zero, host, "WorkerW", null) : IntPtr.Zero;
    }

    // Gezgin'den duvar kâğıdı katmanını iste (yalnız 0xD,1 gönderilir; 0xD,0 yeni katmanı siler), en çok 2 saniye bekle
    static void RequestWorkerW(IntPtr progman, Func<bool> ready)
    {
        IntPtr res;
        Native.SendMessageTimeout(progman, 0x052C, new IntPtr(0xD), new IntPtr(1), 0, 1000, out res);
        for (int i = 0; i < 20 && !ready(); i++) Thread.Sleep(100);
    }

    bool AttachToDesktop()
    {
        screen = Settings.Pick().Bounds;               // süreç DPI farkında → fiziksel piksel
        IntPtr progman = Native.FindWindow("Progman", null);
        if (progman == IntPtr.Zero) { Log.Write("Progman bulunamadı"); return false; }
        IntPtr defView = Native.FindWindowEx(progman, IntPtr.Zero, "SHELLDLL_DefView", null);
        string mode;
        raised = defView != IntPtr.Zero;

        if (raised)
        {
            if (Native.FindWindowEx(progman, IntPtr.Zero, "WorkerW", null) == IntPtr.Zero)
                RequestWorkerW(progman, delegate { return Native.FindWindowEx(progman, IntPtr.Zero, "WorkerW", null) != IntPtr.Zero; });
            IntPtr listView = Native.FindWindowEx(defView, IntPtr.Zero, "SysListView32", null);
            if (AttachMode == "legacy")
            {
                parentHwnd = Native.FindWindowEx(progman, IntPtr.Zero, "WorkerW", null);
                if (parentHwnd == IntPtr.Zero) { Log.Write("WorkerW bulunamadı"); return false; }
                insertAfter = IntPtr.Zero; raised = false; mode = "24H2+ eski yöntem: WorkerW alt penceresi";
            }
            else
            {
                parentHwnd = progman; insertAfter = defView; zAnchor = defView;
                mode = "24H2+: Progman'ın katmanlı alt penceresi, simge katmanının altında";
            }
            if (raised)
            {
                int ex = Native.GetWindowLong(Handle, Native.GWL_EXSTYLE);
                Native.SetWindowLong(Handle, Native.GWL_EXSTYLE, ex | Native.WS_EX_LAYERED);
                Native.SetLayeredWindowAttributes(Handle, 0, 255, Native.LWA_ALPHA);
            }
        }
        else
        {
            IntPtr worker = FindClassicWorker();
            if (worker == IntPtr.Zero)
            {
                RequestWorkerW(progman, delegate { return FindClassicWorker() != IntPtr.Zero; });
                worker = FindClassicWorker();
            }
            if (worker == IntPtr.Zero) { Log.Write("WorkerW / SHELLDLL_DefView bulunamadı"); return false; }
            parentHwnd = worker; insertAfter = IntPtr.Zero; mode = "klasik: üst düzey WorkerW alt penceresi";
        }

        int style = Native.GetWindowLong(Handle, Native.GWL_STYLE);
        style = (style & ~(Native.WS_POPUP | Native.WS_CAPTION | Native.WS_THICKFRAME)) | Native.WS_CHILD | Native.WS_VISIBLE;
        Native.SetWindowLong(Handle, Native.GWL_STYLE, style);
        Native.SetParent(Handle, parentHwnd);

        var pt = new Native.POINT { X = screen.X, Y = screen.Y };
        Native.ScreenToClient(parentHwnd, ref pt);
        Native.SetWindowPos(Handle, insertAfter, pt.X, pt.Y, screen.Width, screen.Height,
            Native.SWP_NOACTIVATE | Native.SWP_SHOWWINDOW | Native.SWP_FRAMECHANGED);
        EnsureZOrder();

        if (raised)
        {
            // Gezgin duvar kâğıdı katmanını kurar / sıralarsa sırayı hemen düzelt (yeni WorkerW'yi üstümüze koyar)
            uint pid;
            Native.GetWindowThreadProcessId(progman, out pid);
            winEventProc = delegate(IntPtr hook, uint ev, IntPtr hwnd, int idObject, int idChild, uint thread, uint time)
            {
                if (idObject == 0 && !shuttingDown && IsHandleCreated) EnsureZOrder();
            };
            winEventHook = Native.SetWinEventHook(0x8000 /* OBJECT_CREATE */, 0x8004 /* OBJECT_REORDER */, IntPtr.Zero,
                winEventProc, pid, 0, 0 /* WINEVENT_OUTOFCONTEXT */);
        }
        Log.Write(string.Format("Takıldı ({0}), ekran {1}", mode, screen));
        return true;
    }

    // Sırayı koru: zAnchor'ın hemen altında; Progman yönteminde sistem duvar kâğıdı en alta itilir (yalnız bozulunca)
    int zFixes;
    void EnsureZOrder()
    {
        if (!raised || zAnchor == IntPtr.Zero || !Native.IsWindow(zAnchor)) return;
        bool fixedAny = false;
        if (Native.GetWindow(zAnchor, 2 /* GW_HWNDNEXT */) != Handle)
        {
            Native.SetWindowPos(Handle, zAnchor, 0, 0, 0, 0, Native.SWP_NOMOVE | Native.SWP_NOSIZE | Native.SWP_NOACTIVATE);
            fixedAny = true;
        }
        if (AttachMode == "progman")
        {
            for (IntPtr w = Native.FindWindowEx(parentHwnd, IntPtr.Zero, "WorkerW", null); w != IntPtr.Zero;
                 w = Native.FindWindowEx(parentHwnd, w, "WorkerW", null))
            {
                if (Native.GetWindow(w, 2) != IntPtr.Zero)   // en altta değil → alta it
                {
                    Native.SetWindowPos(w, new IntPtr(1) /* HWND_BOTTOM */, 0, 0, 0, 0, Native.SWP_NOMOVE | Native.SWP_NOSIZE | Native.SWP_NOACTIVATE);
                    fixedAny = true;
                }
            }
        }
        if (fixedAny && ++zFixes <= 20) Log.Write("Pencere sırası düzeltildi (Gezgin yeniden sıraladı)");
    }

    // Masaüstü simgelerini okuma
    void PollIcons()
    {
        EnsureZOrder();
        if (web.CoreWebView2 == null) return;
        bool visible;
        List<Native.RECT> rects = reader.Read(out visible);
        if (rects == null) return;
        var sb = new StringBuilder();
        sb.Append("{\"t\":\"icons\",\"vis\":").Append(visible ? "true" : "false").Append(",\"r\":[");
        int shown = 0;
        for (int i = 0; i < rects.Count; i++)
        {
            Native.RECT r = rects[i];
            if (r.Right <= screen.Left || r.Left >= screen.Right || r.Bottom <= screen.Top || r.Top >= screen.Bottom) continue;   // başka ekrandaki simge
            if (shown++ > 0) sb.Append(',');
            sb.Append('[').Append(r.Left - screen.X).Append(',').Append(r.Top - screen.Y).Append(',')
              .Append(r.Right - screen.X).Append(',').Append(r.Bottom - screen.Y).Append(']');
        }
        sb.Append("]}");
        string json = sb.ToString();
        if (json == lastIcons) return;
        lastIcons = json;
        if (IconsChanged != null) IconsChanged(json);
        Post(json);
        Log.Write(string.Format("Simgeler değişti: {0} adet, görünür={1}", rects.Count, visible));
    }

    // Masaüstü görünmüyorsa duraklat; kare hızı da burada izlenir
    void PollForeground()
    {
        if (web.CoreWebView2 == null) return;
        int fps = Settings.WallFps;                    // fiş takılınca / çekilince kare hızı değişir
        string slow = Settings.SlowBy ?? "";
        if (fps != lastFps || slow != lastSlow)
        {
            bool fpsChanged = fps != lastFps;
            lastFps = fps; lastSlow = slow;
            if (fpsChanged) Post(Json.Stringify(Json.Obj("t", "settings", "v", Settings.PrefObj())));
            if (SlowChanged != null) SlowChanged(Settings.SlowMsg());
            Log.Write("Kare hızı: " + fps + (Settings.SlowBy != null ? " (" + Settings.SlowBy + ")" : ""));
            if (shuttingDown) return;                  // gönderim sırasında WebView2 öldüyse pencere kapatıldı
        }
        string held = HostPause != null ? HostPause() : null;
        string why = held ?? FrontCovers() ?? Occlusion.Find(Settings.Pick().WorkingArea);
        bool cover = why != null && held == null;       // yalnız pencereler örtüyor: görüntü durur, ambiyans sesi sürer
        int p = why == null ? 0 : cover ? 2 : 1;
        bool low = why != null && why != "elle";        // elle duraklatınca kare görünür kalır, kalite düşmez
        if (low != Settings.CoverLow)
        {
            Settings.CoverLow = low;
            Post(Json.Stringify(Json.Obj("t", "settings", "v", Settings.PrefObj())));
            Log.Write("Kalite: " + Settings.WallRes + (low ? " (tam ekran / gizli)" : ""));
            if (shuttingDown) return;
        }
        if (p != lastPause)
        {
            lastPause = p;
            pausedAt = DateTime.UtcNow;
            Post("{\"t\":\"pause\",\"v\":" + (why != null ? "true" : "false") + (cover ? ",\"cover\":true" : "") + "}");
            Log.Write(why != null ? "Duraklatıldı: " + why : "Devam ediyor");
            if (shuttingDown) return;
        }
        SetMemoryLow(why != null && (DateTime.UtcNow - pausedAt).TotalSeconds >= 60);
    }

    // Öndeki pencere ekranı kaplıyor ya da büyütülmüşse neden metni
    string FrontCovers()
    {
        IntPtr fg = Native.GetForegroundWindow();
        if (fg == IntPtr.Zero || fg == Handle || !Native.IsWindowVisible(fg) || Native.IsCloaked(fg)) return null;
        string c = Native.ClassOf(fg);
        if (Native.IsDesktopOrTaskbar(c)) return null;
        Native.RECT wr;
        Native.GetWindowRect(fg, out wr);
        bool covers = wr.Left <= screen.Left && wr.Top <= screen.Top && wr.Right >= screen.Right && wr.Bottom >= screen.Bottom;
        int cx = (wr.Left + wr.Right) / 2, cy = (wr.Top + wr.Bottom) / 2;
        return screen.Contains(cx, cy) && (covers || Native.IsZoomed(fg)) ? "ön pencere ekranı kaplıyor (" + c + ")" : null;
    }

    // İnen videoların yüzdesi sayfaya gider ({dosya: yüzde}; değişince). Listeden çıkan dosya indi demektir: sayfa onu yerelden açar
    string lastLoad = "";
    void PostLoad()
    {
        var p = Videos.Progress();
        string json = Json.Stringify(Json.Obj("t", "load", "p", p));
        if (json == lastLoad) return;
        if (p.Count > 0 && (lastLoad == "" || lastLoad.EndsWith("{}}"))) Log.Write("Yükleme yüzdesi sayfaya gidiyor: " + json);
        lastLoad = json;
        Post(json);
    }

    // Uzun duraklamada WebView2'den belleği bırakması istenir. Askıya alınmaz: gizlemek gerekir, ekran yanıp söner
    void SetMemoryLow(bool low)
    {
        if (low == memoryLow || memoryUnsupported) return;
        memoryLow = low;
        try
        {
            web.CoreWebView2.MemoryUsageTargetLevel = low ? CoreWebView2MemoryUsageTargetLevel.Low : CoreWebView2MemoryUsageTargetLevel.Normal;
            Log.Write(low ? "Bellek hedefi düşürüldü" : "Bellek hedefi olağana döndü");
        }
        catch (Exception ex) { memoryUnsupported = true; Log.Write("Bellek hedefi ayarlanamadı: " + ex.Message); }
    }

    // Çıkış: pencereyi sök, Gezgin eski duvar kâğıdını yeniden çizsin
    public void Shutdown()
    {
        if (shuttingDown) return;
        shuttingDown = true;
        iconTimer.Stop(); fgTimer.Stop(); pointerTimer.Stop();
        reader.Dispose();
        IntPtr parent = parentHwnd;
        try { web.Dispose(); } catch { }
        if (IsHandleCreated) { Native.SetParent(Handle, IntPtr.Zero); Hide(); }
        // duvar kâğıdı ayarına dokunulmaz (slayt / spotlight etkilenmez), yalnız yeniden çizim istenir
        if (parent != IntPtr.Zero && Native.IsWindow(parent))
            Native.RedrawWindow(parent, IntPtr.Zero, IntPtr.Zero, 0x1 | 0x4 | 0x80 | 0x100);
        Close();
    }

    protected override void OnHandleDestroyed(EventArgs e)
    {
        if (winEventHook != IntPtr.Zero) { Native.UnhookWinEvent(winEventHook); winEventHook = IntPtr.Zero; }
        iconTimer.Stop(); fgTimer.Stop(); pointerTimer.Stop();
        reader.Dispose();
        base.OnHandleDestroyed(e);
    }
}

// Birkaç pencere birlikte masaüstünü örtüyor mu (yan yana iki pencere, odakta olmayan büyütülmüş pencere)
static class Occlusion
{
    static readonly int Own = Process.GetCurrentProcess().Id;

    static Occlusion()                                  // küçük öz denetim: bozulursa günlükte görünür
    {
        var area = new Rectangle(0, 0, 1000, 600);
        var left = new Rectangle(0, 0, 498, 600);
        var right = new Rectangle(502, 0, 498, 600);
        if (!Covered(area, new List<Rectangle> { left, right }) || Covered(area, new List<Rectangle> { left }) || Covered(area, new List<Rectangle>()))
            Log.Write("Öz denetim başarısız: pencere örtme hesabı");
    }

    // Alan 24 px aralıklı noktalarla taranır; pencereler 8 px geniş sayılır (aralarındaki ince boşluk görünür sayılmasın)
    static bool Covered(Rectangle area, List<Rectangle> windows)
    {
        for (int y = area.Top + 12; y < area.Bottom; y += 24)
            for (int x = area.Left + 12; x < area.Right; x += 24)
            {
                bool hit = false;
                foreach (Rectangle w in windows)
                    if (x >= w.Left - 8 && x < w.Right + 8 && y >= w.Top - 8 && y < w.Bottom + 8) { hit = true; break; }
                if (!hit) return false;
            }
        return true;
    }

    // Örtülüyse neden metni (yalnız pencere sınıfları; başlık okunmaz), değilse null. Programın kendi pencereleri sayılmaz
    // shortcut: katmanlı ve etkinleşmeyen pencereler (kaplama araçları) opak olsa da sayılmaz; böyle bir uygulamada duraklamıyorsa saydamlık değeri okunur
    public static string Find(Rectangle area)
    {
        var windows = new List<Rectangle>();
        var names = new List<string>();
        Native.EnumWindows(delegate(IntPtr h, IntPtr l)
        {
            string c = Native.ClassOf(h);
            // Sıralama üstten alta: masaüstünün altında kalan pencere görünmez ("masaüstünü göster" onu öne alır)
            if ((c == "Progman" || c == "WorkerW") && Native.FindWindowEx(h, IntPtr.Zero, "SHELLDLL_DefView", null) != IntPtr.Zero) return false;
            if (!Native.IsWindowVisible(h) || Native.IsIconic(h)) return true;
            if ((Native.GetWindowLong(h, Native.GWL_EXSTYLE) & (Native.WS_EX_LAYERED | Native.WS_EX_TRANSPARENT | Native.WS_EX_TOOLWINDOW | Native.WS_EX_NOACTIVATE)) != 0) return true;
            uint pid;
            Native.GetWindowThreadProcessId(h, out pid);
            if (pid == Own || Native.IsCloaked(h)) return true;
            Native.RECT r;
            if (Native.IsDesktopOrTaskbar(c) || Native.DwmGetWindowAttribute(h, 9 /* DWMWA_EXTENDED_FRAME_BOUNDS: gölgesiz çerçeve */, out r, 16) != 0) return true;
            Rectangle rect = Rectangle.FromLTRB(r.Left, r.Top, r.Right, r.Bottom);
            if (!rect.IntersectsWith(area)) return true;
            windows.Add(rect);
            if (!names.Contains(c)) names.Add(c);
            return true;
        }, IntPtr.Zero);
        return Covered(area, windows) ? "pencereler masaüstünü örtüyor (" + string.Join(", ", names.ToArray()) + ")" : null;
    }
}

// Simge dikdörtgenleri masaüstü ListView'ine süreçler arası mesajla okunur (simge + yazı, fiziksel piksel, ekran koordinatı)
class IconReader : IDisposable
{
    IntPtr listView, proc, mem;

    static IntPtr FindListView()
    {
        IntPtr defView = IntPtr.Zero;
        IntPtr progman = Native.FindWindow("Progman", null);
        if (progman != IntPtr.Zero) defView = Native.FindWindowEx(progman, IntPtr.Zero, "SHELLDLL_DefView", null);
        if (defView == IntPtr.Zero)
        {
            Native.EnumWindows(delegate(IntPtr h, IntPtr l)
            {
                IntPtr d = Native.FindWindowEx(h, IntPtr.Zero, "SHELLDLL_DefView", null);
                if (d != IntPtr.Zero) { defView = d; return false; }
                return true;
            }, IntPtr.Zero);
        }
        return defView == IntPtr.Zero ? IntPtr.Zero : Native.FindWindowEx(defView, IntPtr.Zero, "SysListView32", null);
    }

    bool Open()
    {
        Close();
        listView = FindListView();
        if (listView == IntPtr.Zero) return false;
        uint pid;
        Native.GetWindowThreadProcessId(listView, out pid);
        proc = Native.OpenProcess(0x0008 | 0x0010 | 0x0020, false, pid);   // VM_OPERATION | VM_READ | VM_WRITE
        if (proc == IntPtr.Zero) return false;
        mem = Native.VirtualAllocEx(proc, IntPtr.Zero, new IntPtr(64), 0x1000 | 0x2000, 0x04);
        return mem != IntPtr.Zero;
    }

    public List<Native.RECT> Read(out bool visible)
    {
        visible = false;
        if (listView == IntPtr.Zero || mem == IntPtr.Zero || !Native.IsWindow(listView)) { if (!Open()) return null; }
        visible = Native.IsWindowVisible(listView);
        var result = new List<Native.RECT>();
        if (!visible) return result;                   // kullanıcı masaüstü simgelerini gizlemiş
        IntPtr res;
        if (!Ask(0x1004 /* LVM_GETITEMCOUNT */, IntPtr.Zero, IntPtr.Zero, out res)) { Close(); return null; }
        int count = (int)res;
        var origin = new Native.POINT();
        Native.ClientToScreen(listView, ref origin);
        for (int i = 0; i < count; i++)
        {
            var r = new Native.RECT();                 // Left = LVIR_BOUNDS (0): simge + yazı
            IntPtr n;
            if (!Native.WriteProcessMemory(proc, mem, ref r, 16, out n)) { Close(); return null; }
            // Zaman aşımında mem serbest bırakılmaz: Explorer geç işlerse dikdörtgeni hâlâ bize ait bloğa yazar
            if (!Ask(0x100E /* LVM_GETITEMRECT */, new IntPtr(i), mem, out res)) return null;
            if (!Native.ReadProcessMemory(proc, mem, out r, 16, out n)) { Close(); return null; }
            r.Left += origin.X; r.Right += origin.X; r.Top += origin.Y; r.Bottom += origin.Y;
            result.Add(r);
        }
        return result;
    }

    // Explorer takılırsa arayüz iş parçacığı beklemesin: 200 ms içinde yanıt yoksa ya da pencere takılmışsa başarısız
    bool Ask(uint msg, IntPtr w, IntPtr l, out IntPtr res)
    {
        return Native.SendMessageTimeout(listView, msg, w, l, 0x2 /* SMTO_ABORTIFHUNG */, 200, out res) != IntPtr.Zero;
    }

    void Close()
    {
        if (mem != IntPtr.Zero && proc != IntPtr.Zero) Native.VirtualFreeEx(proc, mem, IntPtr.Zero, 0x8000);
        if (proc != IntPtr.Zero) Native.CloseHandle(proc);
        mem = proc = IntPtr.Zero;
    }

    public void Dispose() { Close(); }
}

static class Native
{
    public const int GWL_STYLE = -16, GWL_EXSTYLE = -20, WS_EX_LAYERED = 0x00080000;
    public const uint LWA_ALPHA = 0x2, SWP_NOSIZE = 0x0001, SWP_NOMOVE = 0x0002;
    public const uint MOD_ALT = 0x1, MOD_CONTROL = 0x2, MOD_NOREPEAT = 0x4000;
    public const int SW_RESTORE = 9;
    public const int WS_EX_TRANSPARENT = 0x00000020, WS_EX_TOOLWINDOW = 0x00000080, WS_EX_NOACTIVATE = 0x08000000;
    [StructLayout(LayoutKind.Sequential)] struct LASTINPUTINFO { public uint cbSize, dwTime; }
    [DllImport("user32.dll")] static extern bool GetLastInputInfo(ref LASTINPUTINFO info);
    // Son klavye / fare girdisinden bu yana geçen süre (ms); sayaç başa dönse de fark doğru kalır
    public static uint IdleMs()
    {
        var i = new LASTINPUTINFO { cbSize = 8 };
        return GetLastInputInfo(ref i) ? unchecked((uint)Environment.TickCount - i.dwTime) : 0;
    }
    [DllImport("wtsapi32.dll")] public static extern bool WTSRegisterSessionNotification(IntPtr h, int flags);
    [DllImport("wtsapi32.dll")] public static extern bool WTSUnRegisterSessionNotification(IntPtr h);
    [DllImport("user32.dll")] public static extern IntPtr RegisterPowerSettingNotification(IntPtr recipient, ref Guid setting, int flags);
    [DllImport("user32.dll")] public static extern bool UnregisterPowerSettingNotification(IntPtr handle);
    [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr h);
    [DllImport("dwmapi.dll")] public static extern int DwmGetWindowAttribute(IntPtr h, int attribute, out RECT value, int size);
    public static bool IsCloaked(IntPtr h) { int c; return DwmGetWindowAttribute(h, 14 /* DWMWA_CLOAKED */, out c, 4) == 0 && c != 0; }
    public static string ClassOf(IntPtr h) { var s = new StringBuilder(64); GetClassName(h, s, 64); return s.ToString(); }
    public static bool IsDesktopOrTaskbar(string c) { return c == "Progman" || c == "WorkerW" || c == "Shell_TrayWnd" || c == "Shell_SecondaryTrayWnd"; }
    [DllImport("user32.dll")] public static extern bool RegisterHotKey(IntPtr h, int id, uint modifiers, uint vk);
    [DllImport("dwmapi.dll")] public static extern int DwmSetWindowAttribute(IntPtr h, int attr, ref int val, int size);
    [DllImport("user32.dll")] public static extern bool UnregisterHotKey(IntPtr h, int id);
    [DllImport("user32.dll")] public static extern bool AllowSetForegroundWindow(int pid);
    [DllImport("user32.dll")] public static extern uint GetDpiForSystem();
    [DllImport("kernel32.dll")] public static extern int GetUserGeoID(int geoClass);
    [DllImport("kernel32.dll", CharSet = CharSet.Unicode)] public static extern int GetGeoInfo(int geo, int type, StringBuilder data, int size, ushort lang);
    [DllImport("wtsapi32.dll", CharSet = CharSet.Unicode)] public static extern bool WTSQuerySessionInformation(IntPtr server, int session, int infoClass, out IntPtr buffer, out int bytes);
    [DllImport("wtsapi32.dll")] public static extern void WTSFreeMemory(IntPtr p);
    public delegate void WinEventDelegate(IntPtr hook, uint ev, IntPtr hwnd, int idObject, int idChild, uint thread, uint time);
    [DllImport("user32.dll")] public static extern bool SetLayeredWindowAttributes(IntPtr h, uint key, byte alpha, uint flags);
    [DllImport("user32.dll")] public static extern IntPtr GetWindow(IntPtr h, uint cmd);
    [DllImport("user32.dll")] public static extern IntPtr SetWinEventHook(uint min, uint max, IntPtr mod, WinEventDelegate proc, uint pid, uint tid, uint flags);
    [DllImport("user32.dll")] public static extern bool UnhookWinEvent(IntPtr hook);
    public const int WS_CHILD = 0x40000000, WS_VISIBLE = 0x10000000, WS_POPUP = unchecked((int)0x80000000);
    public const int WS_CAPTION = 0x00C00000, WS_THICKFRAME = 0x00040000;
    public const uint SWP_NOACTIVATE = 0x0010, SWP_SHOWWINDOW = 0x0040, SWP_FRAMECHANGED = 0x0020;

    [StructLayout(LayoutKind.Sequential)] public struct RECT { public int Left, Top, Right, Bottom; }
    [StructLayout(LayoutKind.Sequential)] public struct POINT { public int X, Y; }
    public delegate bool EnumWindowsProc(IntPtr hWnd, IntPtr lParam);

    [DllImport("user32.dll")] public static extern bool SetProcessDpiAwarenessContext(IntPtr value);
    [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern IntPtr FindWindow(string cls, string title);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern IntPtr FindWindowEx(IntPtr parent, IntPtr after, string cls, string title);
    [DllImport("user32.dll")] public static extern bool EnumWindows(EnumWindowsProc cb, IntPtr lParam);
    [DllImport("user32.dll")] public static extern IntPtr SendMessageTimeout(IntPtr h, uint msg, IntPtr w, IntPtr l, uint flags, uint timeout, out IntPtr result);
    [DllImport("user32.dll")] public static extern IntPtr SendMessage(IntPtr h, uint msg, IntPtr w, IntPtr l);
    [DllImport("user32.dll")] public static extern IntPtr SetParent(IntPtr child, IntPtr parent);
    [DllImport("user32.dll")] public static extern int GetWindowLong(IntPtr h, int index);
    [DllImport("user32.dll")] public static extern int SetWindowLong(IntPtr h, int index, int value);
    [DllImport("user32.dll")] public static extern bool SetWindowPos(IntPtr h, IntPtr after, int x, int y, int cx, int cy, uint flags);
    [DllImport("user32.dll")] public static extern bool ScreenToClient(IntPtr h, ref POINT p);
    [DllImport("user32.dll")] public static extern bool ClientToScreen(IntPtr h, ref POINT p);
    [DllImport("user32.dll")] public static extern bool IsWindow(IntPtr h);
    [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
    [DllImport("user32.dll")] public static extern bool GetCursorPos(out POINT p);
    [DllImport("user32.dll")] public static extern IntPtr WindowFromPoint(POINT p);
    [DllImport("user32.dll")] public static extern short GetAsyncKeyState(int vKey);
    [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int cmd);
    [DllImport("user32.dll")] public static extern bool IsZoomed(IntPtr h);
    [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern int GetClassName(IntPtr h, StringBuilder sb, int max);
    [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out RECT r);
    [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
    [DllImport("user32.dll")] public static extern bool RedrawWindow(IntPtr h, IntPtr rect, IntPtr rgn, uint flags);
    [DllImport("dwmapi.dll")] public static extern int DwmGetWindowAttribute(IntPtr h, int attribute, out int value, int size);
    [DllImport("kernel32.dll")] public static extern IntPtr OpenProcess(uint access, bool inherit, uint pid);
    [DllImport("kernel32.dll")] public static extern bool CloseHandle(IntPtr h);
    [DllImport("kernel32.dll")] public static extern IntPtr VirtualAllocEx(IntPtr proc, IntPtr addr, IntPtr size, uint type, uint protect);
    [DllImport("kernel32.dll")] public static extern bool VirtualFreeEx(IntPtr proc, IntPtr addr, IntPtr size, uint type);
    [DllImport("kernel32.dll")] public static extern bool WriteProcessMemory(IntPtr proc, IntPtr addr, ref RECT buf, int size, out IntPtr written);
    [DllImport("kernel32.dll")] public static extern bool ReadProcessMemory(IntPtr proc, IntPtr addr, out RECT buf, int size, out IntPtr read);
}

// Veri klasörü ve tek örnek kimliği. FLOWERS_PROFILE_DIR ile yalıtılmış profil açılır (deneme için).
static class InstallProfile
{
    public static readonly string Override = Environment.GetEnvironmentVariable("FLOWERS_PROFILE_DIR");
    public static readonly bool Isolated = !string.IsNullOrEmpty(Override);
    public static readonly string DataDir = Isolated ? Path.GetFullPath(Override) : Path.Combine(
        Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Flowers");
    public static readonly string Suffix = MakeSuffix();
    static string MakeSuffix()
    {
        if (!Isolated) return "_Preview";
        using (var hash = System.Security.Cryptography.SHA256.Create())
            return "_Preview_" + BitConverter.ToString(hash.ComputeHash(Encoding.UTF8.GetBytes(DataDir.ToUpperInvariant()))).Replace("-", "").Substring(0, 24);
    }
}

