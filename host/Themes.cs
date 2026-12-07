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

    public static void Ensure(string pageDir, string id)
    {
        string url = Themes.VideoFor(pageDir, id);
        if (url == null) return;
        string file = Path.Combine(Dir, Themes.VideoName(url));
        if (File.Exists(file)) return;
        lock (busy) { if (!busy.Add(file)) return; }
        ThreadPool.QueueUserWorkItem(delegate
        {
            string part = file + ".part";               // yarım kalan indirme oynatılmasın diye ayrı adla yazılır
            try
            {
                Directory.CreateDirectory(Dir);
                System.Net.ServicePointManager.SecurityProtocol = (System.Net.SecurityProtocolType)3072;   // TLS 1.2
                using (var wc = new System.Net.WebClient())
                {
                    wc.Headers[System.Net.HttpRequestHeader.UserAgent] = "Flowers";
                    Log.Write("Video indiriliyor: " + url);
                    string name = Path.GetFileName(file);
                    using (var src = wc.OpenRead(url))
                    using (var dst = File.Create(part))
                    {
                        long want, got = 0;
                        string len = wc.ResponseHeaders == null ? null : wc.ResponseHeaders[System.Net.HttpResponseHeader.ContentLength];
                        if (len == null || !long.TryParse(len, out want)) want = -1;
                        var buf = new byte[81920];
                        for (int n; (n = src.Read(buf, 0, buf.Length)) > 0; )
                        {
                            dst.Write(buf, 0, n); got += n;
                            if (want > 0) lock (busy) percent[name] = (int)(got * 100 / want);
                        }
                        if (want > 0 && got != want) throw new IOException("eksik indirildi");
                    }
                }
                File.Move(part, file);
                Log.Write("Video indirildi: " + file);
            }
            catch (Exception ex)
            {
                Log.Write("Video indirilemedi (" + url + "): " + ex.Message);
                try { File.Delete(part); } catch { }
            }
            finally { lock (busy) { busy.Remove(file); percent.Remove(Path.GetFileName(file)); } }
        });
    }

    // WebView2 eşlemesi klasörün var olmasını ister
    public static string Folder() { try { Directory.CreateDirectory(Dir); } catch { } return Dir; }
}
