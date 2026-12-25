// Canlılar (Alive): görev çubuğunda yaşayan kedi (PetWindow, Brain), hatırlatmalar, ayar iletileri.
// Eski Alive.exe'nin kodudur; tepsi, güncelleme, tek örnek ve ayar penceresi artık Flowers'ınkini kullanır (DesktopHost.cs).
// Ayar sayfası prototype/alive/settings.html; app.html içinde Flowers sayfasıyla yan yana durur, iletiler "app":"alive" ile ayrılır.

using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Text;
using System.Windows.Forms;

// %LOCALAPPDATA%\Flowers\alive.json; yalnız tanınan değerler kabul edilir. Dosya yoksa eski Alive.exe'nin settings.json'ı okunur
static class PetSettings
{
    static readonly string FilePath = Path.Combine(Log.DataDir, "alive.json");
    public static string Pet = "cat";
    public static string Name = "";                     // kullanıcının verdiği ad (boşsa "kedin")
    public static string Coat = "mainecoon";            // cins: pet.json "coats" listesinden
    public static readonly Dictionary<string, string> CoatOf = new Dictionary<string, string>();   // tür başına son seçilen cins: köpeğe bakıp kediye dönünce cins kaybolmasın
    public static bool Kitten;                          // 1-2 aylık yavru hâli
    public static bool Two;                             // ikinci canlı da var; boy, hareketlilik, davranış ve ekran ortaktır
    public static string Pet2 = "cat", Name2 = "", Coat2 = "sarman";
    public static bool Kitten2;
    public static int Size = 158;                       // mantıksal px: 94 küçük, 125 orta, 158 büyük
    public static string Activity = "playful";          // calm, normal, playful
    public static bool Windows = true;                  // pencerelerin üstüne çıkma
    public static bool Interact = true;                 // ekranla oynama: çizik, pati izi
    public static bool Quiet = true;                    // yazarken çalışılan pencerenin önünden çekilme
    public static string Monitor = "";                  // canlının ekranı (Screen.DeviceName); boş = birincil ekran, "*" = her ekranda bir canlı
    public static bool Hidden;                          // canlı gizli (tepsi menüsü ya da ayar sayfası)
    public static bool Welcomed = true;                 // karşılama penceresi gösterildi (ayar dosyası hiç yoksa false)
    public static string LastGreet = "";                // son selamlama (yyyy-MM-dd:m veya :n)
    public static readonly Reminders Reminders = new Reminders(DateTime.Now);

    public static readonly int[] Sizes = { 94, 125, 158 };
    public static readonly string[] Activities = { "calm", "normal", "playful" };
    public const int NameMax = 24;

    public static double ActivityFactor { get { return Activity == "calm" ? 1.56 : Activity == "playful" ? 3.84 : 2.4; } }

    public static void Load()
    {
        try
        {
            string path = FilePath;
            if (!File.Exists(path))
            {
                string old = InstallProfile.Isolated ? "" : Path.Combine(Path.Combine(
                    Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Alive"), "settings.json");
                if (old == "" || !File.Exists(old)) { Welcomed = false; return; }   // canlıyı ilk kez kullanıyor
                path = old;
            }
            var root = Json.Read(path);
            if (root == null) return;
            object v;
            if (root.TryGetValue("pet", out v) && v is string) Pet = (string)v;   // listede yoksa ilk canlı kullanılır
            if (root.TryGetValue("name", out v) && v is string) Name = CleanName((string)v);
            if (root.TryGetValue("coat", out v) && v is string) Coat = (string)v;   // canlının listesinde yoksa ilk cins kullanılır
            if (root.TryGetValue("coatOf", out v) && v is Dictionary<string, object>)
                foreach (var kv in (Dictionary<string, object>)v) if (kv.Value is string) CoatOf[kv.Key] = (string)kv.Value;
            if (root.TryGetValue("kitten", out v) && v is bool) Kitten = (bool)v;
            ReadSecond(root);
            if (root.TryGetValue("size", out v) && v is int)
            {
                int n = (int)v, old = Math.Max(Array.IndexOf(new[] { 64, 80, 96 }, n), Array.IndexOf(new[] { 78, 104, 132 }, n));   // eski boylar
                if (Array.IndexOf(Sizes, n) >= 0) Size = n;
                else if (old >= 0) Size = Sizes[old];
            }
            if (root.TryGetValue("activity", out v) && Array.IndexOf(Activities, v as string) >= 0) Activity = (string)v;
            if (root.TryGetValue("windows", out v) && v is bool) Windows = (bool)v;
            if (root.TryGetValue("interact", out v) && v is bool) Interact = (bool)v;
            if (root.TryGetValue("quiet", out v) && v is bool) Quiet = (bool)v;
            if (root.TryGetValue("hidden", out v) && v is bool) Hidden = (bool)v;
            if (root.TryGetValue("monitor", out v) && v is string) Monitor = (string)v;
            if (root.TryGetValue("welcomed", out v) && v is bool) Welcomed = (bool)v;
            if (root.TryGetValue("lastGreet", out v) && v is string) LastGreet = (string)v;
            if (root.TryGetValue("reminders", out v)) Reminders.Apply(v, DateTime.Now);
            Log.Write("Canlı ayarları okundu: " + Coat + ", " + Size + ", " + Activity);
        }
        catch (Exception ex) { Log.Write("Canlı ayarları okunamadı (varsayılanlar kullanılacak): " + ex.Message); }
    }

    static void ReadSecond(Dictionary<string, object> root)
    {
        object v;
        if (root.TryGetValue("two", out v) && v is bool) Two = (bool)v;
        if (root.TryGetValue("pet2", out v) && v is string && (string)v != "") Pet2 = (string)v;
        if (root.TryGetValue("name2", out v) && v is string) Name2 = CleanName((string)v);
        if (root.TryGetValue("coat2", out v) && v is string) Coat2 = (string)v;
        if (root.TryGetValue("kitten2", out v) && v is bool) Kitten2 = (bool)v;
    }

    public static void Save()
    {
        try
        {
            Directory.CreateDirectory(Log.DataDir);
            Json.WriteAtomic(FilePath, Json.Obj("version", 3, "pet", Pet, "name", Name, "coat", Coat, "coatOf", CoatOf, "kitten", Kitten,
                "two", Two, "pet2", Pet2, "name2", Name2, "coat2", Coat2, "kitten2", Kitten2,
                "size", Size, "activity", Activity, "windows", Windows, "interact", Interact, "quiet", Quiet, "hidden", Hidden, "monitor", Monitor,
                "welcomed", Welcomed, "lastGreet", LastGreet, "reminders", Reminders.Data(true)));
            CloudSync.MarkDirty();
        }
        catch (Exception ex) { Log.Write("Canlı ayarları kaydedilemedi: " + ex.Message); }
    }

    public static Dictionary<string, object> ExportPortable()
    {
        return Json.Obj("pet", Pet, "name", Name, "coat", Coat, "coatOf", CoatOf, "kitten", Kitten,
            "two", Two, "pet2", Pet2, "name2", Name2, "coat2", Coat2, "kitten2", Kitten2,
            "size", Size, "activity", Activity, "windows", Windows, "interact", Interact,
            "quiet", Quiet, "hidden", Hidden, "reminders", Reminders.Data(true));
    }

    public static void ImportPortable(Dictionary<string, object> root)
    {
        if (root == null) return;
        object v;
        if (root.TryGetValue("pet", out v) && v is string && !string.IsNullOrEmpty((string)v)) Pet = (string)v;
        if (root.TryGetValue("name", out v) && v is string) Name = CleanName((string)v);
        if (root.TryGetValue("coat", out v) && v is string) Coat = (string)v;
        if (root.TryGetValue("coatOf", out v) && v is Dictionary<string, object>)
        {
            CoatOf.Clear();
            foreach (var kv in (Dictionary<string, object>)v) if (kv.Value is string) CoatOf[kv.Key] = (string)kv.Value;
        }
        if (root.TryGetValue("kitten", out v) && v is bool) Kitten = (bool)v;
        ReadSecond(root);
        if (root.TryGetValue("size", out v) && v is int && Array.IndexOf(Sizes, (int)v) >= 0) Size = (int)v;
        if (root.TryGetValue("activity", out v) && Array.IndexOf(Activities, v as string) >= 0) Activity = (string)v;
        if (root.TryGetValue("windows", out v) && v is bool) Windows = (bool)v;
        if (root.TryGetValue("interact", out v) && v is bool) Interact = (bool)v;
        if (root.TryGetValue("quiet", out v) && v is bool) Quiet = (bool)v;
        if (root.TryGetValue("hidden", out v) && v is bool) Hidden = (bool)v;
        if (root.TryGetValue("reminders", out v)) Reminders.Apply(v, DateTime.Now);
    }

    // ad: denetim karakterleri atılır, kırpılır, en çok 24 karakter
    public static string CleanName(string s)
    {
        var b = new StringBuilder();
        foreach (char ch in s) if (!char.IsControl(ch)) b.Append(ch);
        string n = b.ToString().Trim();
        return n.Length > NameMax ? n.Substring(0, NameMax) : n;
    }
}

class PetHost : IDisposable
{
    readonly List<PetDef> pets = new List<PetDef>();
    PetDef def, def2;                                   // ilk ve ikinci canlının türü
    readonly List<PetWindow> wins = new List<PetWindow>();   // önce seçili her ekranın ilk canlısı (ilki birincil ya da seçili ekranda), sonra aynı sırayla ikinciler
    Func<bool> night, flakes;
    ContextMenuStrip menu;
    readonly Action<string> send;                       // ayar penceresine ileti (pencere kapalıysa yutulur)
    readonly Func<bool> hostHidden;                     // oturum kilitli ya da ekran kapalı
    readonly Func<bool> newsOpen;                       // yenilikler penceresi açık: selamlama beklesin
    DateTime saveDue = DateTime.MaxValue, nextRemLeft, lastRemind = DateTime.Now;
    readonly DateTime startedAt = DateTime.Now;
    string lastRemLeft = "", lastState = "";
    int logLines;

    public PetHost(string petsDir, Func<bool> hostHidden, Func<bool> newsOpen, Action<string> send)
    {
        this.hostHidden = hostHidden;
        this.newsOpen = newsOpen;
        this.send = send;
        PetSettings.Load();
        var order = new List<string> { "cat", "dog", "bird", "fish", "deer", "rabbit", "squirrel", "panda", "hedgehog", "blox" };
        if (Directory.Exists(petsDir))
            foreach (string d in Directory.GetDirectories(petsDir))
            {
                string id = Path.GetFileName(d);
                if (!order.Contains(id) && File.Exists(Path.Combine(d, "pet.json"))) order.Add(id);
            }
        foreach (string id in order)
        {
            string d = Path.Combine(petsDir, id);
            if (File.Exists(Path.Combine(d, "pet.json"))) pets.Add(PetDef.Load(d));
        }
        if (pets.Count == 0) throw new FileNotFoundException("Canlı çizimleri bulunamadı: " + petsDir);
        Resolve();
        SyncWindows();
    }

    // Ayardaki tür ve cinsler; listede yoksa ilki
    void Resolve()
    {
        def = pets.Find(p => p.Id == PetSettings.Pet) ?? def ?? pets[0];
        def2 = pets.Find(p => p.Id == PetSettings.Pet2) ?? def2 ?? pets[0];
        PetSettings.Pet = def.Id; PetSettings.Pet2 = def2.Id;
        if (!def.Coats.Contains(PetSettings.Coat)) PetSettings.Coat = def.Coats[0];
        if (!def2.Coats.Contains(PetSettings.Coat2)) PetSettings.Coat2 = def2.Coats[0];
    }

    // Pencereler seçili ekranlara uydurulur: fazlası kapanır, kalanlar ekranına taşınır, eksikler açılır
    void SyncWindows(bool move = true)
    {
        List<Screen> screens = Settings.PickAll(PetSettings.Monitor);
        int n = screens.Count, all = PetSettings.Two ? 2 * n : n;
        for (int i = wins.Count - 1; i >= all; i--) { wins[i].Close(); wins[i].Dispose(); wins.RemoveAt(i); }
        for (int i = 0; i < all; i++)
        {
            if (i < wins.Count)
            {
                wins[i].Second = i >= n;
                if (!move) continue;
                wins[i].Area = screens[i % n];
                Dress(wins[i]);                         // yeni ekranın ölçeği farklı olabilir
                wins[i].Relocate();
                continue;
            }
            var w = new PetWindow(i >= n ? def2 : def, screens[i % n]) { Second = i >= n, Night = night, Flakes = flakes, PopupMenu = menu };
            w.Hidden = delegate { return PetSettings.Hidden || hostHidden() || FullscreenFront(w.Area); };
            Tune(w);
            Dress(w);
            wins.Add(w);
            w.Show();
        }
        for (int i = 0; i < all; i++) wins[i].Pet.Mate = PetSettings.Two ? wins[(i + n) % all].Pet : null;   // aynı ekrandaki iki canlı birbirini tanır
    }

    static void Tune(PetWindow w)
    {
        w.Pet.Activity = PetSettings.ActivityFactor;
        w.Pet.CanUseWindows = PetSettings.Windows;
        w.Pet.CanInteract = PetSettings.Interact;
        w.Pet.Polite = PetSettings.Quiet;
    }

    void Dress(PetWindow w)
    {
        PetDef d = w.Second ? def2 : def;
        string coat = w.Second ? PetSettings.Coat2 : PetSettings.Coat;
        bool kitten = w.Second ? PetSettings.Kitten2 : PetSettings.Kitten;
        if (w.Def != d) w.SetPet(d, coat, kitten, PetSettings.Size); else w.Configure(coat, kitten, PetSettings.Size);
    }

    // Balonu söyleyecek canlı: imlecin ekranındaki, o gizliyse görünen ilk canlı; hiçbiri görünmüyorsa null
    PetWindow Speaker()
    {
        List<PetWindow> seen = wins.FindAll(w => !w.Hidden());
        return seen.Find(w => w.Area.Bounds.Contains(Cursor.Position)) ?? (seen.Count > 0 ? seen[0] : null);
    }

    bool Asking { get { return wins.Exists(w => w.Asking); } }

    public void SetMenu(ContextMenuStrip menu) { this.menu = menu; foreach (PetWindow w in wins) w.PopupMenu = menu; }

    void Post(params object[] kv)
    {
        var o = Json.Obj(kv);
        o["app"] = "alive";                             // app.html iletiyi Alive sayfasına yönlendirir
        send(Json.Stringify(o));
    }

    void SaveSoon() { saveDue = DateTime.UtcNow.AddMilliseconds(600); }

    void SetHidden(bool on)
    {
        PetSettings.Hidden = on;
        SaveSoon();
        Post("t", "show", "v", !on);
    }

    // Ayar sayfasından gelen iletiler (Windows ile başlat, dil ve güncelleme Flowers'ınkilerdir, burada işlenmez); değerler yalnız tanınan listelerden kabul edilir
    // common: ana programın ortak alanları (lang, langEff, autostart, isolated, version)
    public void Handle(Dictionary<string, object> m, Dictionary<string, object> common)
    {
        object t, v;
        m.TryGetValue("t", out t);
        m.TryGetValue("v", out v);
        switch (t as string)
        {
            case "hello":
            {
                lastRemLeft = ""; lastState = "";
                var petList = new List<object>();
                foreach (PetDef p in pets) petList.Add(Json.Obj("id", p.Id, "name", p.Name));
                var init = Json.Obj("t", "init", "pet", def.Id, "pets", petList, "name", PetSettings.Name,
                    "coat", def.Coats.Contains(PetSettings.Coat) ? PetSettings.Coat : def.Coats[0], "coats", def.Coats, "kitten", PetSettings.Kitten,
                    "two", PetSettings.Two, "pet2", PetSettings.Pet2, "name2", PetSettings.Name2, "coat2", PetSettings.Coat2, "kitten2", PetSettings.Kitten2,
                    "size", PetSettings.Size, "activity", PetSettings.Activity, "windows", PetSettings.Windows, "interact", PetSettings.Interact,
                    "quiet", PetSettings.Quiet, "monitors", Settings.MonitorList(), "monitor", PetSettings.Monitor, "show", !PetSettings.Hidden, "whatsNew", null, "welcome", !PetSettings.Welcomed,
                    "reminders", PetSettings.Reminders.Data(false, DateTime.Now), "intervals", Reminders.Intervals);
                foreach (var kv in common) init[kv.Key] = kv.Value;
                init["app"] = "alive";
                send(Json.Stringify(init));
                break;
            }
            case "log":                                 // sayfadaki hata (en çok 8 kez, kısaltılır)
                if (v is string && logLines++ < 8) Log.Write("Alive sayfası: " + ((string)v).Substring(0, Math.Min(((string)v).Length, 300)));
                break;
            case "whatsNewSeen":                        // karşılama penceresi kapandı
                if (!PetSettings.Welcomed) { PetSettings.Welcomed = true; SaveSoon(); }
                break;
            case "pref":
                object key, who;
                if (m.TryGetValue("key", out key)) SetPref(key as string, v, m.TryGetValue("who", out who) && who is int && (int)who == 2);
                break;
            case "reminders":                           // hatırlatma listesi (eklendi, silindi, açıldı / kapandı, aralığı değişti)
                object list;
                if (m.TryGetValue("list", out list)) { PetSettings.Reminders.Apply(list, DateTime.Now); lastRemLeft = ""; Log.Write("Hatırlatmalar: " + PetSettings.Reminders.List.Count); SaveSoon(); }
                break;
        }
    }

    // second: tür, cins, ad ve yaş ikinci canlının; öteki ayarlar ortak
    void SetPref(string key, object v, bool second)
    {
        if (key == "pet" && v is string)
        {
            PetDef next = null;
            foreach (PetDef p in pets) if (p.Id == (string)v) { next = p; break; }
            if (next == null) return;
            string last = second ? PetSettings.Coat2 : PetSettings.Coat;
            PetSettings.CoatOf[(second ? def2 : def).Id] = last;
            string coat = PetSettings.CoatOf.TryGetValue(next.Id, out last) && next.Coats.Contains(last) ? last : next.Coats[0];
            if (second) { def2 = next; PetSettings.Pet2 = next.Id; PetSettings.Coat2 = coat; }
            else { def = next; PetSettings.Pet = next.Id; PetSettings.Coat = coat; }
            foreach (PetWindow w in wins) if (w.Second == second) Dress(w);
            Post("t", "coat", "v", coat, "who", second ? 2 : 1);
            Log.Write("Tercih: pet" + (second ? "2" : "") + " = " + next.Id + ", " + coat);
            SaveSoon();
            return;
        }
        if (second && key == "coat" && def2.Coats.Contains(v as string)) PetSettings.Coat2 = (string)v;
        else if (second && key == "name" && v is string) PetSettings.Name2 = PetSettings.CleanName((string)v);
        else if (second && key == "kitten" && v is int) PetSettings.Kitten2 = (int)v == 1;
        else if (second) return;
        else if (key == "two" && v is int) { PetSettings.Two = (int)v == 1; SyncWindows(false); }
        else if (key == "coat" && def.Coats.Contains(v as string)) PetSettings.Coat = (string)v;
        else if (key == "name" && v is string) PetSettings.Name = PetSettings.CleanName((string)v);
        else if (key == "kitten" && v is int) PetSettings.Kitten = (int)v == 1;
        else if (key == "interact" && v is int) PetSettings.Interact = (int)v == 1;
        else if (key == "quiet" && v is int) PetSettings.Quiet = (int)v == 1;
        else if (key == "size" && v is int && Array.IndexOf(PetSettings.Sizes, (int)v) >= 0) PetSettings.Size = (int)v;
        else if (key == "activity" && Array.IndexOf(PetSettings.Activities, v as string) >= 0) PetSettings.Activity = (string)v;
        else if (key == "monitor" && v is string && Settings.KnownMonitor((string)v)) { PetSettings.Monitor = (string)v; SyncWindows(); }
        else if (key == "windows" && v is int) PetSettings.Windows = (int)v == 1;
        else if (key == "show" && v is int) { SetHidden((int)v == 0); Log.Write("Tercih: show = " + v); return; }
        else return;
        foreach (PetWindow w in wins) { Tune(w); if (key == "size" || (key == "coat" || key == "kitten") && w.Second == second) Dress(w); }
        Log.Write("Tercih: " + key + " = " + v);
        SaveSoon();
    }

    // Öndeki pencere verilen ekranın tamamını kaplıyor (tam ekran video, oyun, sunum): canlı ve Aura gizlenir
    static readonly int OwnPid = Process.GetCurrentProcess().Id;
    public static bool FullscreenFront(Screen screen)
    {
        IntPtr fg = Native.GetForegroundWindow();
        if (fg == IntPtr.Zero || !Native.IsWindowVisible(fg) || Native.IsCloaked(fg)) return false;
        // masaüstü penceresi bütün ekranlara yayılır, hangi ekranda tıklandığı ondan anlaşılmaz
        if (Native.IsDesktopOrTaskbar(Native.ClassOf(fg)) || Screen.FromHandle(fg).Bounds != screen.Bounds) return FullscreenBehind(screen.Bounds);
        uint pid;
        Native.GetWindowThreadProcessId(fg, out pid);
        return pid != OwnPid && FillsScreen(fg, screen.Bounds);
    }

    // Büyütülmüş pencere kenarlığıyla ekrandan taşar: görev çubuğu olmayan ikinci ekranda tam ekran sayılmaz
    static bool FillsScreen(IntPtr h, Rectangle s)
    {
        Native.RECT r;
        Native.GetWindowRect(h, out r);
        return Screen.FromHandle(h).Bounds == s && r.Left <= s.Left && r.Top <= s.Top && r.Right >= s.Right && r.Bottom >= s.Bottom && !(Native.IsZoomed(h) && r.Left < s.Left);
    }

    // Kullanıcı başka ekranda çalışırken bu ekranda tam ekran bir uygulama açık mı: ekranın en üstteki olağan penceresine bakılır.
    // Canlı her karede sorar; pencereler ekran başına en çok 400 ms'de bir taranır
    static readonly Dictionary<Rectangle, KeyValuePair<int, bool>> behind = new Dictionary<Rectangle, KeyValuePair<int, bool>>();
    static bool FullscreenBehind(Rectangle s)
    {
        KeyValuePair<int, bool> old;
        int now = Environment.TickCount;
        if (behind.TryGetValue(s, out old) && unchecked(now - old.Key) < 400) return old.Value;
        bool full = false;
        Native.EnumWindows(delegate(IntPtr h, IntPtr l)
        {
            string c = Native.ClassOf(h);
            if ((c == "Progman" || c == "WorkerW") && Native.FindWindowEx(h, IntPtr.Zero, "SHELLDLL_DefView", null) != IntPtr.Zero) return false;   // altı görünmez
            if (!Native.IsWindowVisible(h) || Native.IsIconic(h) || Native.IsDesktopOrTaskbar(c)) return true;
            int ex = Native.GetWindowLong(h, Native.GWL_EXSTYLE);
            if ((ex & (Native.WS_EX_TRANSPARENT | Native.WS_EX_TOOLWINDOW | Native.WS_EX_NOACTIVATE)) != 0) return true;
            uint pid;
            Native.GetWindowThreadProcessId(h, out pid);
            if (pid == OwnPid || Native.IsCloaked(h) || Screen.FromHandle(h).Bounds != s) return true;
            full = FillsScreen(h, s);
            return !full && (ex & Native.WS_EX_TOPMOST) != 0;   // her zaman üstte duran küçük pencere kararı vermez
        }, IntPtr.Zero);
        behind[s] = new KeyValuePair<int, bool>(now, full);
        return full;
    }

    // Öteki uygulamalarla bağ: duvar kâğıdı gece mi, Aura kar ya da yaprak yağdırıyor mu
    public void Link(Func<bool> night, Func<bool> flakes)
    {
        this.night = night; this.flakes = flakes;
        foreach (PetWindow w in wins) { w.Night = night; w.Flakes = flakes; }
    }

    public void ReloadFromSettings(Dictionary<string, object> common)
    {
        Resolve();
        SyncWindows(false);
        foreach (PetWindow w in wins) { Tune(w); Dress(w); }
        Handle(Json.Obj("t", "hello"), common);
    }

    public void RaiseTopmost() { foreach (PetWindow w in wins) w.RaiseTopmost(); }

    // Aura için: verilen ekranda görünen canlının ayaklarının konumu ve yürüyüp yürümediği (yürürken zemindeki yaprakları dağıtır)
    public bool CatFeet(Rectangle screen, out double x, out double y, out bool moving)
    {
        x = y = 0; moving = false;
        bool found = false;
        foreach (PetWindow w in wins)
        {
            Pet p = w.Pet;
            if (!w.Visible || p.Roams || p.X < screen.Left || p.X >= screen.Right || p.Y < screen.Top || p.Y > screen.Bottom) continue;   // uçan ve yüzen canlı yerdeki yaprağa basmaz
            bool walks = p.State == PetState.Walk || p.State == PetState.Run || p.State == PetState.Trail || p.State == PetState.Carry || p.State == PetState.Tumble || Math.Abs(p.Vx) > 20;
            if (found && !walks) continue;
            x = p.X; y = p.Y; moving = walks; found = true;
            if (moving) break;                          // iki canlıdan yürüyeni yaprakları dağıtır
        }
        return found;
    }

    // Ekran takıldı / çıkarıldı: sayfaya yeni liste, canlının ekranı yoksa birincile geçer
    public void ScreensChanged()
    {
        Post("t", "monitors", "monitors", Settings.MonitorList(), "monitor", PetSettings.Monitor);
        SyncWindows();
    }

    // Yarım saniyede bir (HostContext.Watch)
    public void Tick(bool settingsOpen)
    {
        Remind();
        Greet();
        if (settingsOpen && DateTime.UtcNow >= nextRemLeft)
        {
            nextRemLeft = DateTime.UtcNow.AddSeconds(2);
            var leftMap = PetSettings.Reminders.LeftMap(DateTime.Now);
            string cur = Json.Stringify(leftMap);
            if (cur != lastRemLeft) { lastRemLeft = cur; Post("t", "remLeft", "map", leftMap); }
        }
        if (settingsOpen)                               // ayar sayfasında "şu an ne yapıyor" yazısı
        {
            string st = StateName();
            if (st != lastState) { lastState = st; Post("t", "petState", "v", st); }
        }
        if (DateTime.UtcNow >= saveDue) { saveDue = DateTime.MaxValue; PetSettings.Save(); }
    }

    string StateName()
    {
        if (PetSettings.Hidden) return "hidden";
        switch (wins[0].Pet.State)
        {
            case PetState.Walk: case PetState.Run: case PetState.Trail: case PetState.Carry: case PetState.Fly: case PetState.Glide: case PetState.Turn: return "walking";
            case PetState.Stand: case PetState.Sit: case PetState.Loaf: case PetState.Watch: case PetState.SlowBlink: case PetState.Dangle: case PetState.Box: case PetState.Cling:
            case PetState.Curl: case PetState.Ball: case PetState.Uncurl: return "resting";
            case PetState.Sleep: return "sleeping";
            case PetState.Groom: case PetState.Itch: case PetState.Shake: case PetState.Anoint: return "grooming";
            case PetState.Nibble: case PetState.Bamboo: case PetState.Forage: return "eating";
            case PetState.Purr: case PetState.Knead: return "purring";
            case PetState.Held: return "held";
            default: return "playing";
        }
    }

    // Vakti gelen hatırlatma, kedi görünürken ve başka balon yokken söylenir
    void Remind()
    {
        DateTime now = DateTime.Now;
        double dt = (now - lastRemind).TotalSeconds;
        lastRemind = now;
        if (dt < 0 || dt > 60) dt = 0;                  // uyku ya da saat değişikliği sayılmaz
        Reminder r = PetSettings.Reminders.Tick(now, dt, Native.IdleMs() / 1000.0);
        if (r == null || Asking) return;
        PetWindow win = Speaker();
        if (win == null) return;
        string text = r.Kind == "water" ? I18n.T("remindWater") : r.Kind == "stand" ? I18n.T("remindStand") : r.Text;
        Log.Write("Hatırlatma: " + r.Kind);
        win.Ask(text, I18n.T("remindOk"), I18n.T("remindLater"), delegate(bool ok)
        {
            DateTime doneAt = DateTime.Now;
            if (ok) PetSettings.Reminders.Done(r, doneAt); else PetSettings.Reminders.Later(r, doneAt);
            lastRemLeft = "";
            SaveSoon();
            Post("t", "reminders", "list", PetSettings.Reminders.Data(false, doneAt));   // bir kezlik olan kapanmış olabilir
        }, r.Kind == "water");   // su hatırlatmasında kabın başında su içer
    }

    // Sabah günaydın, gece geç saatte dinlenme önerisi (tıklamadan kendiliğinden kapanır)
    void Greet()
    {
        DateTime now = DateTime.Now;
        if ((now - startedAt).TotalSeconds < 6 || Asking || newsOpen()) return;
        PetWindow win = Speaker();
        if (win == null) return;
        string today = now.ToString("yyyy-MM-dd");
        int hour = now.Hour;
        if (hour >= 6 && hour < 12 && PetSettings.LastGreet != today + ":m" && Native.IdleMs() < 60000)
        {
            foreach (PetWindow w in wins) w.Pet.Morning();   // sabah esneyip gerinerek karşılar
            PetSettings.LastGreet = today + ":m"; SaveSoon();
            win.Say(I18n.T("greetMorning"), 5.0);
        }
        else if ((hour >= 23 || hour < 4) && Native.IdleMs() < 60000)
        {
            string nightKey = (hour < 4 ? now.AddDays(-1) : now).ToString("yyyy-MM-dd") + ":n";
            if (PetSettings.LastGreet != nightKey)
            {
                PetSettings.LastGreet = nightKey; SaveSoon();
                win.Say(I18n.T("greetNight"), 5.5);
            }
        }
    }

    public void Dispose()
    {
        if (saveDue != DateTime.MaxValue) PetSettings.Save();
        foreach (PetWindow w in wins) w.Close();
    }
}
