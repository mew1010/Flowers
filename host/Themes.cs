using System;
using System.Collections.Generic;
using System.Drawing;
using System.IO;
using System.Net;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;

// Tema listesi: prototype/themes.json
static class Themes
{
    static readonly object CacheGate = new object();
    static string cachedPath;
    static DateTime cachedMtime;
    static List<Dictionary<string, object>> cachedReady;

    // Listedeki hazır temalar (liste sırasıyla, dosya değişmedikçe önbellekten)
    static List<Dictionary<string, object>> Ready(string pageDir)
    {
        string path = Path.Combine(pageDir, "themes.json");
        lock (CacheGate)
        {
            DateTime mtime = File.Exists(path) ? File.GetLastWriteTimeUtc(path) : DateTime.MinValue;
            if (cachedReady != null && cachedPath == path && cachedMtime == mtime)
                return cachedReady;
            var list = new List<Dictionary<string, object>>();
            try
            {
                var root = Json.Parse(File.ReadAllText(path, Encoding.UTF8)) as Dictionary<string, object>;
                if (root != null)
                {
                    foreach (object o in (System.Collections.IEnumerable)root["themes"])
                    {
                        var theme = o as Dictionary<string, object>;
                        if (theme != null && theme.ContainsKey("status") && (theme["status"] as string) == "ready")
                            list.Add(theme);
                    }
                    cachedPath = path;
                    cachedMtime = mtime;
                    cachedReady = list;
                }
            }
            catch (Exception ex) { Log.Write("themes.json okunamadı: " + ex.Message); }
            return list;
        }
    }

    static Dictionary<string, object> Find(string pageDir, string id)
    {
        if (id == null) return null;
        return Ready(pageDir).Find(delegate(Dictionary<string, object> t) { return (t["id"] as string) == id; });
    }

    public static string PageFor(string pageDir, string id)
    {
        var theme = Find(pageDir, id);
        return theme == null ? null : theme["page"] as string;
    }

    public static Color BgFor(string pageDir, string id)
    {
        var theme = Find(pageDir, id);
        string bg = theme != null && theme.ContainsKey("bg") ? theme["bg"] as string : null;
        try { if (!string.IsNullOrEmpty(bg)) return ColorTranslator.FromHtml(bg); }
        catch { }
        return Color.FromArgb(26, 163, 196);
    }

    // Video temasının bulut adresi (themes.json "video"); yalnız https ve düz .mp4 dosya adı kabul edilir
    public static string VideoFor(string pageDir, string id)
    {
        var theme = Find(pageDir, id);
        string url = theme != null && theme.ContainsKey("video") ? theme["video"] as string : null;
        if (url == null || !url.StartsWith("https://")) return null;
        return Regex.IsMatch(VideoName(url), @"^[A-Za-z0-9._-]+\.mp4$") ? url : null;
    }

    public static HashSet<string> AllVideoNames(string pageDir)
    {
        var set = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        foreach (var theme in Ready(pageDir))
        {
            string url = theme.ContainsKey("video") ? theme["video"] as string : null;
            if (url != null && url.StartsWith("https://"))
            {
                string name = VideoName(url);
                if (Regex.IsMatch(name, @"^[A-Za-z0-9._-]+\.mp4$")) set.Add(name);
            }
        }
        return set;
    }

    // Yerel ad adresin son parçasıdır; video yenilenince yeni adla yüklenirse yeniden indirilir
    public static string VideoName(string url) { return url.Substring(url.LastIndexOf('/') + 1); }
}

// Video temaları: seçilince bir kez indirilir, sayfa media.local üzerinden yerelden oynatır (inene kadar buluttan)
static class Videos
{
    public static readonly string Dir = Path.Combine(Log.DataDir, "videos");
    static readonly HashSet<string> busy = new HashSet<string>();
    static readonly Dictionary<string, object> percent = new Dictionary<string, object>();   // dosya adı → inen yüzde (sayfa "Yükleniyor %42" gösterir)

    public static Dictionary<string, object> Progress() { lock (busy) return new Dictionary<string, object>(percent); }

    public static List<string> CachedFiles()
    {
        var list = new List<string>();
        try
        {
            if (!Directory.Exists(Dir)) return list;
            foreach (string f in Directory.GetFiles(Dir, "*.mp4"))
                list.Add(Path.GetFileName(f));
            list.Sort(StringComparer.OrdinalIgnoreCase);
        }
        catch { }
        return list;
    }

    public static int CacheMb()
    {
        try
        {
            if (!Directory.Exists(Dir)) return 0;
            long total = 0;
            foreach (string f in Directory.GetFiles(Dir, "*.mp4"))
                total += new FileInfo(f).Length;
            return total > 0 ? Math.Max(1, (int)Math.Round(total / 1048576.0)) : 0;
        }
        catch { return 0; }
    }

    // themes.json'dan artık olmayan eski video ve yarım kalmış artık dosyalar temizlenir
    public static void CleanOrphans(string pageDir)
    {
        try
        {
            if (!Directory.Exists(Dir)) return;
            HashSet<string> keep = Themes.AllVideoNames(pageDir);
            if (keep.Count == 0) return;
            foreach (string f in Directory.GetFiles(Dir))
            {
                string name = Path.GetFileName(f);
                int mp4Idx = name.IndexOf(".mp4.", StringComparison.OrdinalIgnoreCase);
                string baseName = name.EndsWith(".mp4", StringComparison.OrdinalIgnoreCase) ? name :
                    mp4Idx >= 0 ? name.Substring(0, mp4Idx + 4) : null;
                if (baseName == null || keep.Contains(baseName)) continue;
                string full = Path.Combine(Dir, baseName);
                lock (busy) { if (busy.Contains(full)) continue; }
                try { File.Delete(f); Log.Write("Eski video artığı silindi: " + name); } catch { }
            }
        }
        catch (Exception ex) { Log.Write("Video artıkları temizlenemedi: " + ex.Message); }
    }

    // Önbellekteki videoları temizler; açık/inen video korunur
    public static int ClearCache(string activeVideoName, out bool keptActive)
    {
        keptActive = false;
        long freed = 0;
        try
        {
            if (!Directory.Exists(Dir)) return 0;
            foreach (string f in Directory.GetFiles(Dir))
            {
                string name = Path.GetFileName(f);
                int mp4Idx = name.IndexOf(".mp4.", StringComparison.OrdinalIgnoreCase);
                string baseName = name.EndsWith(".mp4", StringComparison.OrdinalIgnoreCase) ? name :
                    mp4Idx >= 0 ? name.Substring(0, mp4Idx + 4) : name;
                string basePath = Path.Combine(Dir, baseName);
                bool inUse;
                lock (busy) { inUse = busy.Contains(basePath); }
                if (inUse || (activeVideoName != null && string.Equals(baseName, activeVideoName, StringComparison.OrdinalIgnoreCase)))
                {
                    if (name.EndsWith(".mp4", StringComparison.OrdinalIgnoreCase)) keptActive = true;
                    continue;
                }
                try { long len = new FileInfo(f).Length; File.Delete(f); freed += len; } catch { }
            }
        }
        catch (Exception ex) { Log.Write("Video önbelleği temizlenemedi: " + ex.Message); }
        return freed > 0 ? Math.Max(1, (int)Math.Round(freed / 1048576.0)) : 0;
    }

    const int Parts = 12;  // GitHub tek bağlantıya ~1 MB/sn veriyor (860 Mbps hatta ölçüldü): dosya 12 parçada aynı anda iner (6 da belirgin hızlandı)

    public static void Ensure(string pageDir, string id)
    {
        string url = Themes.VideoFor(pageDir, id);
        if (url == null) return;
        string file = Path.Combine(Dir, Themes.VideoName(url)), name = Path.GetFileName(file);
        if (File.Exists(file)) return;
        lock (busy) { if (!busy.Add(file)) return; }
        ThreadPool.QueueUserWorkItem(delegate
        {
            try
            {
                Directory.CreateDirectory(Dir);
                ServicePointManager.SecurityProtocol = (SecurityProtocolType)3072;   // TLS 1.2
                ServicePointManager.DefaultConnectionLimit = Math.Max(ServicePointManager.DefaultConnectionLimit, Parts * 2);   // varsayılan sunucu başına 2 bağlantı
                // shortcut: sunucu parçalı indirmeyi (Range) desteklemezse inmez, sayfa 5 dk sonra buluttan oynar; GitHub destekliyor
                long total = Size(url);
                if (total <= 0) throw new IOException("dosya boyutu alınamadı");
                Log.Write("Video indiriliyor (" + Parts + " parça, " + total / 1048576 + " MB): " + url);
                // Parça başına inen bayt: yeniden denemede sayaç sapmaz
                var partGot = new long[Parts];
                var paths = new string[Parts];
                for (int k = 0; k < Parts; k++)
                {
                    paths[k] = file + ".part" + k + "of" + Parts;
                    if (File.Exists(paths[k])) partGot[k] = new FileInfo(paths[k]).Length;
                }
                // Parça sayısı değiştiyse eski bölüşümün yarım parçaları işe yaramaz (sınırlar kayar): silinir
                foreach (string old in Directory.GetFiles(Dir, name + ".part*"))
                    if (Array.IndexOf(paths, old) < 0) try { File.Delete(old); } catch { }
                Exception fail = null;
                var threads = new List<Thread>();
                for (int k = 0; k < Parts; k++)
                {
                    int idx = k;
                    long from = total * k / Parts, to = total * (k + 1) / Parts - 1;
                    string path = paths[k];
                    var th = new Thread(delegate()
                    {
                        for (int attempt = 1; ; attempt++)
                            try
                            {
                                Fetch(url, path, from, to, delegate(long partHave)
                                {
                                    lock (busy)
                                    {
                                        partGot[idx] = partHave;
                                        long sum = 0;
                                        for (int i = 0; i < Parts; i++) sum += partGot[i];
                                        percent[name] = (int)Math.Min(100, sum * 100 / total);
                                    }
                                });
                                return;
                            }
                            catch (Exception ex) { if (attempt >= 3) { lock (busy) fail = ex; return; } Thread.Sleep(2000 * attempt); }
                    });
                    th.IsBackground = true; th.Start(); threads.Add(th);
                }
                foreach (var th in threads) th.Join();
                if (fail != null) throw fail;
                string joined = file + ".join";
                using (var dst = File.Create(joined))
                    foreach (string path in paths) using (var src = File.OpenRead(path)) src.CopyTo(dst);
                if (new FileInfo(joined).Length != total) { File.Delete(joined); foreach (string path in paths) File.Delete(path); throw new IOException("boyut tutmadı, baştan inecek"); }
                File.Move(joined, file);
                foreach (string path in paths) File.Delete(path);
                Log.Write("Video indirildi: " + file);
            }
            catch (Exception ex) { Log.Write("Video indirilemedi (" + url + "): " + ex.Message); }
            finally { lock (busy) { busy.Remove(file); percent.Remove(name); } }
        });
    }

    static HttpWebResponse Get(string url, long from, long to)
    {
        var req = (HttpWebRequest)WebRequest.Create(url);
        req.UserAgent = "Flowers";
        req.Timeout = 30000; req.ReadWriteTimeout = 60000;
        req.AddRange(from, to);
        var resp = (HttpWebResponse)req.GetResponse();
        if (resp.StatusCode != HttpStatusCode.PartialContent) { resp.Close(); throw new IOException("sunucu parçalı indirmeyi desteklemiyor"); }
        return resp;
    }

    // Toplam boyut: ilk baytın yanıtındaki "Content-Range: bytes 0-0/TOPLAM"
    static long Size(string url)
    {
        using (var resp = Get(url, 0, 0))
        {
            string cr = resp.Headers["Content-Range"];
            long t;
            return cr != null && long.TryParse(cr.Substring(cr.LastIndexOf('/') + 1), out t) ? t : -1;
        }
    }

    // [from, to] aralığını path'e indirir; dosyada olanın üstüne ekler
    static void Fetch(string url, string path, long from, long to, Action<long> progress)
    {
        long have = File.Exists(path) ? new FileInfo(path).Length : 0;
        if (have > to - from + 1) { File.Delete(path); have = 0; progress(0); }   // bozuk parça: baştan
        if (from + have <= to)
            using (var resp = Get(url, from + have, to))
            using (var src = resp.GetResponseStream())
            using (var dst = new FileStream(path, FileMode.Append, FileAccess.Write, FileShare.Read))
            {
                var buf = new byte[81920];
                for (int n; (n = src.Read(buf, 0, buf.Length)) > 0; )
                {
                    dst.Write(buf, 0, n);
                    have += n;
                    progress(have);
                }
            }
        if (new FileInfo(path).Length != to - from + 1) throw new IOException("parça eksik");
    }

    // WebView2 eşlemesi klasörün var olmasını ister
    public static string Folder() { try { Directory.CreateDirectory(Dir); } catch { } return Dir; }
}
