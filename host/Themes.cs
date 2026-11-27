using System;
using System.Collections.Generic;
using System.IO;
using System.Text;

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

    public static List<string> ReadyIds(string pageDir)
    {
        return Ready(pageDir).ConvertAll(delegate(Dictionary<string, object> t) { return t["id"] as string; });
    }

    public static string PageFor(string pageDir, string id)
    {
        var theme = Find(pageDir, id);
        return theme == null ? null : theme["page"] as string;
    }
}
