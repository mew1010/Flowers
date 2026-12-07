using System;
using System.Collections.Generic;
using System.IO;
using System.Text;
using System.Threading;

// Tema listesi: prototype/themes.json
static class Themes
{
    // Listedeki hazır temalar (liste sırasıyla)
    static List<Dictionary<string, object>> Ready(string pageDir)
    {
        var list = new List<Dictionary<string, object>>();
        try
        {
            var root = Json.Parse(File.ReadAllText(Path.Combine(pageDir, "themes.json"), Encoding.UTF8)) as Dictionary<string, object>;
            if (root == null) return list;
            foreach (object o in (System.Collections.IEnumerable)root["themes"])
            {
                var theme = o as Dictionary<string, object>;
                if (theme != null && theme.ContainsKey("status") && (theme["status"] as string) == "ready")
                    list.Add(theme);
            }
        }
        catch (Exception ex) { Log.Write("themes.json okunamadı: " + ex.Message); }
        return list;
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

    // Video temasının bulut adresi (themes.json "video"); yalnız https ve düz .mp4 dosya adı kabul edilir
    public static string VideoFor(string pageDir, string id)
    {
        var theme = Find(pageDir, id);
        string url = theme != null && theme.ContainsKey("video") ? theme["video"] as string : null;
        if (url == null || !url.StartsWith("https://")) return null;
        return System.Text.RegularExpressions.Regex.IsMatch(VideoName(url), @"^[A-Za-z0-9._-]+\.mp4$") ? url : null;
    }

    // Yerel ad adresin son parçasıdır; video yenilenince yeni adla yüklenirse yeniden indirilir
    // shortcut: eski sürüm dosyası silinmez, videolar sık değişirse temizlik eklenmeli
    public static string VideoName(string url) { return url.Substring(url.LastIndexOf('/') + 1); }
}

// Video temaları: seçilince bir kez indirilir, sayfa media.local üzerinden yerelden oynatır (inene kadar buluttan)
static class Videos
{
    public static readonly string Dir = Path.Combine(Log.DataDir, "videos");
    static readonly HashSet<string> busy = new HashSet<string>();
    static readonly Dictionary<string, object> percent = new Dictionary<string, object>();   // dosya adı → inen yüzde (sayfa "Yükleniyor %42" gösterir)

    public static Dictionary<string, object> Progress() { lock (busy) return new Dictionary<string, object>(percent); }

    const int Parts = 12;  // GitHub tek bağlantıya ~1 MB/sn veriyor (860 Mbps hatta ölçüldü): dosya 12 parçada aynı anda iner (6 da belirgin hızlandırdı)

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
                System.Net.ServicePointManager.SecurityProtocol = (System.Net.SecurityProtocolType)3072;   // TLS 1.2
                System.Net.ServicePointManager.DefaultConnectionLimit = Math.Max(System.Net.ServicePointManager.DefaultConnectionLimit, Parts * 2);   // varsayılan sunucu başına 2 bağlantı
                // shortcut: sunucu parçalı indirmeyi (Range) desteklemezse inmez, sayfa 5 dk sonra buluttan oynar; GitHub destekliyor
                long total = Size(url);
                if (total <= 0) throw new IOException("dosya boyutu alınamadı");
                Log.Write("Video indiriliyor (" + Parts + " parça, " + total / 1048576 + " MB): " + url);
                // Yarım parçalar diskte kalır: program kapanıp açılınca kaldığı yerden sürer
                long got = 0;
                var paths = new string[Parts];
                for (int k = 0; k < Parts; k++) { paths[k] = file + ".part" + k + "of" + Parts; if (File.Exists(paths[k])) got += new FileInfo(paths[k]).Length; }
                // Parça sayısı değiştiyse eski bölüşümün yarım parçaları işe yaramaz (sınırlar kayar): silinir
                foreach (string old in Directory.GetFiles(Dir, name + ".part*"))
                    if (Array.IndexOf(paths, old) < 0) try { File.Delete(old); } catch { }
                Exception fail = null;
                var threads = new List<Thread>();
                for (int k = 0; k < Parts; k++)
                {
                    long from = total * k / Parts, to = total * (k + 1) / Parts - 1;
                    string path = paths[k];
                    var th = new Thread(delegate()
                    {
                        for (int attempt = 1; ; attempt++)
                            try
                            {
                                Fetch(url, path, from, to, delegate(int n) { lock (busy) { got += n; percent[name] = (int)(got * 100 / total); } });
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

    static System.Net.HttpWebResponse Get(string url, long from, long to)
    {
        var req = (System.Net.HttpWebRequest)System.Net.WebRequest.Create(url);
        req.UserAgent = "Flowers";
        req.Timeout = 30000; req.ReadWriteTimeout = 60000;
        req.AddRange(from, to);
        var resp = (System.Net.HttpWebResponse)req.GetResponse();
        if (resp.StatusCode != System.Net.HttpStatusCode.PartialContent) { resp.Close(); throw new IOException("sunucu parçalı indirmeyi desteklemiyor"); }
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
    static void Fetch(string url, string path, long from, long to, Action<int> added)
    {
        long have = File.Exists(path) ? new FileInfo(path).Length : 0;
        if (have > to - from + 1) { File.Delete(path); have = 0; }   // bozuk parça: baştan
        if (from + have <= to)
            using (var resp = Get(url, from + have, to))
            using (var src = resp.GetResponseStream())
            using (var dst = new FileStream(path, FileMode.Append, FileAccess.Write, FileShare.Read))
            {
                var buf = new byte[81920];
                for (int n; (n = src.Read(buf, 0, buf.Length)) > 0; ) { dst.Write(buf, 0, n); added(n); }
            }
        if (new FileInfo(path).Length != to - from + 1) throw new IOException("parça eksik");
    }

    // WebView2 eşlemesi klasörün var olmasını ister
    public static string Folder() { try { Directory.CreateDirectory(Dir); } catch { } return Dir; }
}
