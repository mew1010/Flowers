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

    // Video temasının bulut adresi: themes.json "video" çözünürlük sırasıyla adreslerdir, "quality" ayarı sırayı seçer
    // (ayar yoksa ilk adres: themes.json'da varsayılan 0). Yalnız https ve düz .mp4 dosya adı kabul edilir
    public static string VideoFor(string pageDir, string id)
    {
        var theme = Find(pageDir, id);
        object v, q;
        if (theme == null || !theme.TryGetValue("video", out v)) return null;
        var list = v as System.Collections.IList;
        int i = Settings.For(id).TryGetValue("quality", out q) && q is int ? (int)q : 0;
        string url = list == null ? v as string : list[i >= 0 && i < list.Count ? i : 0] as string;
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
                    wc.DownloadFile(url, part);
                    long want;
                    string len = wc.ResponseHeaders == null ? null : wc.ResponseHeaders[System.Net.HttpResponseHeader.ContentLength];
                    if (len != null && long.TryParse(len, out want) && new FileInfo(part).Length != want) throw new IOException("eksik indirildi");
                }
                File.Move(part, file);
                Log.Write("Video indirildi: " + file);
            }
            catch (Exception ex)
            {
                Log.Write("Video indirilemedi (" + url + "): " + ex.Message);
                try { File.Delete(part); } catch { }
            }
            finally { lock (busy) busy.Remove(file); }
        });
    }

    // WebView2 eşlemesi klasörün var olmasını ister
    public static string Folder() { try { Directory.CreateDirectory(Dir); } catch { } return Dir; }
}
