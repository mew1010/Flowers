// Hatırlatmalar: su iç, ayağa kalk ve kullanıcının kendi yazdıkları. Windows'a bağlı değildir (tests/BrainTest.cs).
// Aralıklı olanlar yalnız kullanıcı bilgisayar başındayken sayar; 10 dakika boşta kalınca sayaç sıfırlanır.
// Saatli olanlar o saatte bir kez söyler; bilgisayar kapalıyken kaçtıysa açıldıktan sonraki bir saat içinde söyler.
// Ekranda balon varken ya da kedi gizliyken (tam ekran, kilit) söylenecek olan bekler.

using System;
using System.Collections.Generic;
using System.Globalization;
using System.Text;

class Reminder
{
    public string Id = "", Kind = "custom", Text = "", Repeat = "daily";   // Kind: water, stand, custom; Repeat: once, daily, weekdays
    public bool On = true;
    public int Every;                                   // dakika; 0 ise belli saatte
    public int At;                                      // belli saat: gece yarısından beri dakika
    public DateTime Armed;                              // bu andan sonra gelen saatler sayılır (eklenince ve her söyleyişte)
    public double Elapsed;                              // aralıklı: bilgisayar başında geçen saniye
    public DateTime Snooze = DateTime.MinValue;         // "10 dk sonra" denince söyleyeceği an
}

class Reminders
{
    public static readonly int[] Intervals = { 20, 30, 45, 60, 90, 120, 180, 240 };
    public static readonly string[] Repeats = { "once", "daily", "weekdays" };
    public const int TextMax = 60, CustomMax = 20;
    public const double AwaySecs = 600, LateSecs = 3600, SnoozeSecs = 600;
    public readonly List<Reminder> List = new List<Reminder>();

    public Reminders(DateTime now)
    {
        List.Add(new Reminder { Id = "water", Kind = "water", Every = 60, Armed = now });
        List.Add(new Reminder { Id = "stand", Kind = "stand", Every = 30, Armed = now });
    }

    // Süre ilerler (dt sn); söyleme vakti gelmiş ilk hatırlatma döner, yoksa null. idleSecs: son klavye / fare girdisinden beri
    public Reminder Tick(DateTime now, double dt, double idleSecs)
    {
        Reminder due = null;
        foreach (Reminder r in List)
        {
            if (!r.On) continue;
            if (r.Every > 0) r.Elapsed = idleSecs >= AwaySecs ? 0 : r.Elapsed + dt;
            if (due == null && Due(r, now)) due = r;
        }
        return due;
    }

    static bool Due(Reminder r, DateTime now)
    {
        if (r.Snooze != DateTime.MinValue) return now >= r.Snooze;
        if (r.Every > 0) return r.Elapsed >= r.Every * 60;
        DateTime at = now.Date.AddMinutes(r.At);
        if (at > now) at = at.AddDays(-1);              // en son geçen saat (gece yarısından önceki olabilir)
        bool day = r.Repeat != "weekdays" || (at.DayOfWeek != DayOfWeek.Saturday && at.DayOfWeek != DayOfWeek.Sunday);
        return day && at > r.Armed && (now - at).TotalSeconds <= LateSecs;
    }

    // "Tamam": aralıklı baştan sayar, bir kezlik kapanır
    public void Done(Reminder r, DateTime now)
    {
        r.Snooze = DateTime.MinValue; r.Elapsed = 0; r.Armed = now;
        if (r.Every == 0 && r.Repeat == "once") r.On = false;
    }

    // "10 dk sonra"
    public void Later(Reminder r, DateTime now) { r.Snooze = now.AddSeconds(SnoozeSecs); }   // Armed değişmez: erteleme dosyaya yazılmaz, program yeniden açılırsa hatırlatma kaybolmasın

    // Aralıklı hatırlatmada kalan tam dakika; kapalıysa ya da saatliyse -1
    public int LeftMinutes(Reminder r, DateTime now)
    {
        if (!r.On || r.Every <= 0) return -1;
        double secs = r.Snooze != DateTime.MinValue ? (r.Snooze - now).TotalSeconds : r.Every * 60 - r.Elapsed;
        return secs <= 0 ? 0 : (int)Math.Ceiling(secs / 60.0);
    }

    public Dictionary<string, int> LeftMap(DateTime now)
    {
        var d = new Dictionary<string, int>();
        foreach (Reminder r in List) if (r.Every > 0) d[r.Id] = LeftMinutes(r, now);
        return d;
    }

    // Ayar sayfasına (file: false) ya da settings.json'a (true)
    public List<Dictionary<string, object>> Data(bool file) { return Data(file, DateTime.Now); }

    public List<Dictionary<string, object>> Data(bool file, DateTime now)
    {
        var list = new List<Dictionary<string, object>>();
        foreach (Reminder r in List)
        {
            var d = new Dictionary<string, object>();
            d["id"] = r.Id; d["kind"] = r.Kind; d["on"] = r.On; d["every"] = r.Every;
            if (r.Kind == "custom") { d["text"] = r.Text; d["at"] = r.At; d["repeat"] = r.Repeat; }
            if (!file && r.Every > 0) d["left"] = LeftMinutes(r, now);
            if (file) d["armed"] = r.Armed.ToString("o", CultureInfo.InvariantCulture);
            list.Add(d);
        }
        return list;
    }

    // Ayar sayfasından gelen liste ya da settings.json; yalnız geçerli değerler alınır. Su ve ayağa kalk hep listede kalır.
    // Saati, aralığı ya da tekrarı değişen hatırlatma baştan sayar
    public void Apply(object data, DateTime now)
    {
        var items = data as object[];
        if (items == null) return;
        var next = new List<Reminder> { Find("water"), Find("stand") };
        foreach (object o in items)
        {
            var d = o as Dictionary<string, object>;
            if (d == null) continue;
            string id = Str(d, "id"), kind = Str(d, "kind");
            if (id == "" || id.Length > 24) continue;
            int every = Int(d, "every", -1);
            if (every != 0 && Array.IndexOf(Intervals, every) < 0) continue;
            Reminder r = Find(id);
            if (kind == "water" || kind == "stand")
            {
                if (r == null || r.Kind != kind || every == 0) continue;
                if (r.Every != every) { r.Every = every; r.Elapsed = 0; }
            }
            else
            {
                string text = CleanText(Str(d, "text")), repeat = Str(d, "repeat");
                int at = Int(d, "at", -1);
                if (text == "" || at < 0 || at >= 1440 || Array.IndexOf(Repeats, repeat) < 0 || next.Count >= CustomMax + 2 || next.Exists(x => x.Id == id)) continue;
                if (r == null || r.Kind != "custom") r = new Reminder { Id = id, Armed = now };
                else if (r.Every != every || r.At != at || r.Repeat != repeat) { r.Armed = now; r.Elapsed = 0; r.Snooze = DateTime.MinValue; }
                r.Text = text; r.Every = every; r.At = at; r.Repeat = repeat;
                next.Add(r);
            }
            object on;
            if (d.TryGetValue("on", out on) && on is bool && r.On != (bool)on)
            {
                r.On = (bool)on;
                if (r.On) { r.Armed = now; r.Elapsed = 0; r.Snooze = DateTime.MinValue; }   // yeniden açılınca baştan sayar
            }
            object armed;
            DateTime a;
            if (d.TryGetValue("armed", out armed) && armed is string
                && DateTime.TryParse((string)armed, CultureInfo.InvariantCulture, DateTimeStyles.RoundtripKind, out a) && a <= now) r.Armed = a;
        }
        List.Clear();
        List.AddRange(next);
    }

    public Reminder Find(string id)
    {
        foreach (Reminder r in List) if (r.Id == id) return r;
        return null;
    }

    static string Str(Dictionary<string, object> d, string k) { object v; return d.TryGetValue(k, out v) && v is string ? (string)v : ""; }
    static int Int(Dictionary<string, object> d, string k, int no) { object v; return d.TryGetValue(k, out v) && v is int ? (int)v : no; }

    // denetim karakterleri atılır, kırpılır, en çok 60 karakter
    public static string CleanText(string s)
    {
        var b = new StringBuilder();
        foreach (char ch in s) if (!char.IsControl(ch)) b.Append(ch);
        string t = b.ToString().Trim();
        return t.Length > TextMax ? t.Substring(0, TextMax) : t;
    }
}
