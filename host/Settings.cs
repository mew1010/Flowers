using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Globalization;
using System.IO;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Text;
using System.Web.Script.Serialization;
using System.Windows.Forms;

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
        using (var hash = SHA256.Create())
            return "_Preview_" + BitConverter.ToString(hash.ComputeHash(Encoding.UTF8.GetBytes(DataDir.ToUpperInvariant()))).Replace("-", "").Substring(0, 24);
    }
}

static class Log
{
    static readonly object Gate = new object();
    public static readonly string DataDir = InstallProfile.DataDir;
    public static readonly string FilePath = Path.Combine(DataDir, "host.log");
    static int writes;

    // 1 MB'ı aşan günlük host.log.old olur (öncekinin üstüne yazılır): açılışta ve program haftalarca açık kalırsa diye her 500 yazmada
    public static void Rotate()
    {
        lock (Gate)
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
    }

    public static void Write(string msg)
    {
        lock (Gate)
        {
            try
            {
                if (++writes % 500 == 0) Rotate();
                Directory.CreateDirectory(DataDir);
                File.AppendAllText(FilePath, DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss ") + msg + "\r\n");
            }
            catch { }
        }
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
    // JavaScriptSerializer iş parçacığı güvenli değildir; her iş parçacığı kendi örneğini kullanır
    [ThreadStatic] static JavaScriptSerializer serializer;
    static JavaScriptSerializer S { get { return serializer ?? (serializer = new JavaScriptSerializer()); } }
    public static object Parse(string s) { return S.DeserializeObject(s); }
    public static string Stringify(object o) { return S.Serialize(o); }
    public static Dictionary<string, object> Read(string path) { return Parse(File.ReadAllText(path, Encoding.UTF8)) as Dictionary<string, object>; }
    // önce geçici dosya: yarıda kesilen yazma ayar dosyasını bozmasın
    public static void WriteAtomic(string path, object o)
    {
        string tmp = path + ".tmp";
        File.WriteAllText(tmp, Stringify(o), new UTF8Encoding(false));
        if (File.Exists(path)) File.Replace(tmp, path, null); else File.Move(tmp, path);
    }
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

    // Güneşin ufuktan yüksekliği, derece (prototype/daylight.js ile aynı NOAA kısa formülü)
    public static double Elevation(DateTime utc, double lat, double lon)
    {
        double rad = Math.PI / 180, g = 2 * Math.PI / 365 * (utc - new DateTime(utc.Year, 1, 1, 0, 0, 0, DateTimeKind.Utc)).TotalDays;
        double eq = 229.18 * (0.000075 + 0.001868 * Math.Cos(g) - 0.032077 * Math.Sin(g) - 0.014615 * Math.Cos(2 * g) - 0.040849 * Math.Sin(2 * g));
        double decl = 0.006918 - 0.399912 * Math.Cos(g) + 0.070257 * Math.Sin(g) - 0.006758 * Math.Cos(2 * g) + 0.000907 * Math.Sin(2 * g)
            - 0.002697 * Math.Cos(3 * g) + 0.00148 * Math.Sin(3 * g);
        double h = ((utc.Hour * 60 + utc.Minute + eq) / 4 + lon - 180) * rad;
        return Math.Asin(Math.Min(1, Math.Sin(lat * rad) * Math.Sin(decl) + Math.Cos(lat * rad) * Math.Cos(decl) * Math.Cos(h))) / rad;
    }

    // Duvar kâğıdı gece ışığında mı: tema "Gece"ye ayarlı ya da "Otomatik"te güneş 6° altında (konum yoksa saat 19-6). Sayfadaki kuralın aynısı
    public static bool Night(int mode, DateTime now)
    {
        if (mode != 0) return mode == 3;
        if (Sun != null) return Elevation(now.ToUniversalTime(), Sun[0], Sun[1]) <= -6;
        double h = now.Hour + now.Minute / 60.0;
        return h < 6 || h >= 19;
    }

    static bool Read(int geo, int type, out double value)
    {
        value = 0;
        var s = new StringBuilder(64);
        return Native.GetGeoInfo(geo, type, s, s.Capacity, 0) > 0
            && double.TryParse(s.ToString(), NumberStyles.Float, CultureInfo.InvariantCulture, out value);
    }
}

// Kullanıcı ayarları: seçili tema + her temanın parametreleri (yalnız değiştirilenler saklanır)
// %LOCALAPPDATA%\Flowers\settings.json
static class Settings
{
    static readonly string FilePath = Path.Combine(Log.DataDir, "settings.json");
    public static string Theme = "beach";
    public static Dictionary<string, string> ThemeOf = new Dictionary<string, string>();   // birincil dışındaki ekranın kendi teması (Screen.DeviceName → tema); yalnız Monitor "*" iken kullanılır, bu bilgisayara özeldir (eşitlenmez)
    public static string SeenVersion = "";            // yenilikleri gösterilmiş son sürüm (boşsa ilk kurulum: popup çıkmaz)
    public static string Lang = "auto";                // arayüz dili: "auto" ya da I18n.Supported içinden biri
    public static Dictionary<string, Dictionary<string, object>> Params = new Dictionary<string, Dictionary<string, object>>();
    public static List<string> Favs = new List<string>();
    public static int Fps = 30;                        // genel tercih: kare hızı (15 / 30 / 60)
    public static int Res = 100;                       // genel tercih: görüntü kalitesi, çizim çözünürlüğü yüzdesi (100 / 75 / 50)

    public static int Vol = 20;                        // genel tercih: ortam sesi düzeyi (0-100)
    public static bool Mute;
    public static bool Shade;                          // genel tercih: simge ve etiketlerin arkasına yumuşak gölge
    public static bool Duck = true;                    // genel tercih: başka ses çalarken tema sesi sussun
    public static bool Interact = true;                // genel tercih: masaüstü fare etkileşimi
    public static string Monitor = "";                 // genel tercih: duvar kâğıdının ekranı (Screen.DeviceName); boş = birincil ekran, "*" = tüm ekranlar

    // Ayar önizlemesinin ölçüsü / seçili tek ekran; "*" iken birincil ekran döner
    public static Screen Pick() { return Find(Monitor); }

    // Ekran kimliğinden ekran (boş, "*" ya da artık takılı olmayan ekran: birincil). Duvar kâğıdı ve canlı ortak kullanır
    public static Screen Find(string id)
    {
        if (!string.IsNullOrEmpty(id) && id != "*")
            foreach (Screen s in Screen.AllScreens)
                if (s.DeviceName == id) return s;
        return Screen.PrimaryScreen;
    }

    // Ayar sayfalarındaki ekran listesi; kimlik birincil ekranda boştur
    public static List<object> MonitorList()
    {
        var l = new List<object>();
        foreach (Screen s in Screen.AllScreens)
            l.Add(Json.Obj("id", s.Primary ? "" : s.DeviceName, "w", s.Bounds.Width, "h", s.Bounds.Height, "primary", s.Primary));
        return l;
    }

    // Sayfadan gelen ekran kimliği geçerli mi (birincil: boş, tümü: "*", ya da takılı bir ekran)
    public static bool KnownMonitor(string id)
    {
        if (id == "" || id == "*") return true;
        if (id != null) foreach (Screen s in Screen.AllScreens) if (s.DeviceName == id && !s.Primary) return true;
        return false;
    }

    // Ekranın teması; kimlik birincil ekranda boştur
    public static string ThemeFor(string screen)
    {
        string id;
        return Monitor == "*" && ThemeOf.TryGetValue(screen, out id) ? id : Theme;
    }

    // screen: "*" bütün ekranlar, "" birincil (ötekiler şimdiki temasında kalır), başka bir ekran ya da null (tek ekran seçili: ekranların kendi teması korunur)
    public static void SetTheme(string id, string screen)
    {
        if (screen == "*") ThemeOf.Clear();
        else if (screen == "")
        {
            foreach (Screen s in Screen.AllScreens)
                if (!s.Primary && !ThemeOf.ContainsKey(s.DeviceName)) ThemeOf[s.DeviceName] = Theme;
        }
        else if (screen != null) { ThemeOf[screen] = id; return; }
        Theme = id;
    }

    // Pencere kurulacak ekranlar ("*" iken hepsi, birincil başta). Duvar kâğıdı, canlı ve Aura ortak kullanır
    public static List<Screen> PickAll(string id)
    {
        var list = new List<Screen>();
        if (id == "*")
        {
            Screen primary = Screen.PrimaryScreen;
            list.Add(primary);
            foreach (Screen s in Screen.AllScreens)
                if (s.DeviceName != primary.DeviceName) list.Add(s);
            return list;
        }
        list.Add(Find(id));
        return list;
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
    // Ayar penceresine: kare hızı neden 15'e indi (battery / idle), anlık kare hızı
    public static string SlowMsg() { string s = SlowBy; return Json.Stringify(Json.Obj("t", "slow", "why", s == null ? "" : s == "pilde" ? "battery" : "idle", "fps", WallFps)); }
    public static Dictionary<string, object> PrefObj(bool silent, bool coverLow)
    {
        int f = WallFps, res = coverLow ? 50 : Res, vol = silent || Mute || Ducked ? 0 : Vol;
        return Json.Obj("cap30", f != 60, "fps", f, "res", res, "vol", vol, "shade", Shade ? 1 : 0, "lang", I18n.Code);
    }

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
        if (key == "interact" && (n == 0 || n == 1)) { Interact = n == 1; return true; }
        return false;
    }

    public static void SetFavs(System.Collections.IEnumerable list)
    {
        var next = new List<string>();
        if (list != null)
            foreach (object o in list)
            {
                string id = o as string;
                if (!string.IsNullOrEmpty(id) && !next.Contains(id)) next.Add(id);
            }
        Favs = next;
    }

    public static void Load()
    {
        try
        {
            if (!File.Exists(FilePath)) return;
            var root = Json.Read(FilePath);
            if (root == null) return;
            object v;
            if (root.TryGetValue("theme", out v) && v is string) Theme = (string)v;
            if (root.TryGetValue("themeOf", out v) && v is Dictionary<string, object>)
                foreach (var kv in (Dictionary<string, object>)v)
                    if (kv.Value is string) ThemeOf[kv.Key] = (string)kv.Value;
            if (root.TryGetValue("lang", out v) && v is string) Lang = (string)v;
            SeenVersion = "0.2.3";                            // ayar dosyası var ama kayıt yok: bu özellikten önceki sürümden güncelleme
            if (root.TryGetValue("seen", out v) && v is string) SeenVersion = (string)v;
            if (root.TryGetValue("fps", out v)) SetPref("fps", v);
            if (root.TryGetValue("res", out v)) SetPref("res", v);
            if (root.TryGetValue("vol", out v)) SetPref("vol", v);
            if (root.TryGetValue("mute", out v)) SetPref("mute", v);
            if (root.TryGetValue("shade", out v)) SetPref("shade", v);
            if (root.TryGetValue("duck", out v)) SetPref("duck", v);
            if (root.TryGetValue("interact", out v)) SetPref("interact", v);
            if (root.TryGetValue("monitor", out v) && v is string) Monitor = (string)v;
            if (root.TryGetValue("favs", out v) && !(v is string) && v is System.Collections.IEnumerable)
                SetFavs((System.Collections.IEnumerable)v);
            if (root.TryGetValue("params", out v) && v is Dictionary<string, object>)
                foreach (var kv in (Dictionary<string, object>)v)
                {
                    var d = kv.Value as Dictionary<string, object>;
                    if (d != null) Params[kv.Key] = d;
                }
            Log.Write("Ayarlar okundu: tema " + Theme);
        }
        catch (Exception ex)
        {
            Log.Write("Ayarlar okunamadı (varsayılanlar kullanılacak): " + ex.Message);
            try { File.Copy(FilePath, FilePath + ".bad", true); } catch { }   // ilk kayıt bozuk dosyanın üstüne yazar, kopyası kalsın
        }
    }

    public static void Save()
    {
        try
        {
            Directory.CreateDirectory(Log.DataDir);
            Json.WriteAtomic(FilePath, Json.Obj("version", 1, "theme", Theme, "themeOf", ThemeOf, "lang", Lang, "seen", SeenVersion,
                "fps", Fps, "res", Res, "vol", Vol, "mute", Mute ? 1 : 0, "shade", Shade ? 1 : 0, "duck", Duck ? 1 : 0,
                "interact", Interact ? 1 : 0, "monitor", Monitor, "favs", Favs, "params", Params));
            CloudSync.MarkDirty();
        }
        catch (Exception ex) { Log.Write("Ayarlar kaydedilemedi: " + ex.Message); }
    }

    // Bulut eşitleme için taşınabilir ayarlar (ekran kimliği ve sürüm geçmişi hariç)
    public static Dictionary<string, object> ExportPortable()
    {
        return Json.Obj("theme", Theme, "lang", Lang, "fps", Fps, "res", Res, "vol", Vol,
            "mute", Mute ? 1 : 0, "shade", Shade ? 1 : 0, "duck", Duck ? 1 : 0,
            "interact", Interact ? 1 : 0, "favs", Favs, "params", Params);
    }

    public static void ImportPortable(Dictionary<string, object> root)
    {
        if (root == null) return;
        object v;
        if (root.TryGetValue("theme", out v) && v is string && !string.IsNullOrEmpty((string)v)) Theme = (string)v;
        if (root.TryGetValue("lang", out v) && v is string) Lang = (string)v;
        if (root.TryGetValue("fps", out v)) SetPref("fps", v);
        if (root.TryGetValue("res", out v)) SetPref("res", v);
        if (root.TryGetValue("vol", out v)) SetPref("vol", v);
        if (root.TryGetValue("mute", out v)) SetPref("mute", v);
        if (root.TryGetValue("shade", out v)) SetPref("shade", v);
        if (root.TryGetValue("duck", out v)) SetPref("duck", v);
        if (root.TryGetValue("interact", out v)) SetPref("interact", v);
        if (root.TryGetValue("favs", out v) && !(v is string) && v is System.Collections.IEnumerable)
            SetFavs((System.Collections.IEnumerable)v);
        if (root.TryGetValue("params", out v) && v is Dictionary<string, object>)
        {
            Params.Clear();
            foreach (var kv in (Dictionary<string, object>)v)
            {
                var d = kv.Value as Dictionary<string, object>;
                if (d != null) Params[kv.Key] = d;
            }
        }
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

    public static string FromCulture(CultureInfo c)
    {
        string two = c.TwoLetterISOLanguageName;
        return Array.IndexOf(Supported, two) >= 0 ? two : "en";
    }

    public static void Load(string pageDir, string setting)
    {
        Sys = FromCulture(CultureInfo.CurrentUICulture);
        Code = Array.IndexOf(Supported, setting) >= 0 ? setting : Sys;
        en = Read(pageDir, "en");
        cur = Code == "en" ? en : Read(pageDir, Code);
        Log.Write("Arayüz dili: " + Code + " (ayar: " + setting + ", sistem: " + Sys + ")");
    }

    static Dictionary<string, object> Read(string pageDir, string code)
    {
        try
        {
            var root = Json.Read(Path.Combine(Path.Combine(pageDir, "i18n"), code + ".json"));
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
