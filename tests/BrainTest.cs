// Aklın ve hatırlatmaların küçük testleri:
// mcs -r:System.Drawing.dll host/Brain.cs host/Desktop.cs host/Native.cs host/Reminders.cs tests/BrainTest.cs -out:brain-test.exe && mono brain-test.exe
using System;
using System.Collections.Generic;

static class BrainTest
{
    static int fails;
    static void Check(bool ok, string what) { if (!ok) { fails++; Console.WriteLine("BAŞARISIZ: " + what); } }

    static Dictionary<string, AnimInfo> Anims()
    {
        var d = new Dictionary<string, AnimInfo>();
        Action<string, int, int, bool, double> a = delegate(string n, int f, int fps, bool loop, double sp)
        { d[n] = new AnimInfo { Frames = f, Fps = fps, Loop = loop, Speed = sp }; };
        a("stand", 12, 8, true, 0); a("walk", 12, 14, true, 38); a("run", 8, 16, true, 150); a("sit", 12, 6, true, 0);
        a("groom", 8, 8, true, 0); a("stretch", 12, 8, false, 0); a("sleep", 12, 4, true, 0); a("purr", 10, 8, false, 0);
        a("held", 9, 8, true, 0); a("fall", 4, 10, true, 0); a("land", 4, 14, false, 0);
        a("jump", 4, 10, true, 0);
        a("watch", 8, 6, true, 0); a("peek", 8, 6, true, 0);
        a("pounce", 18, 12, false, 0); a("knead", 8, 6, true, 0); a("yawn", 14, 8, false, 0); a("tailchase", 8, 12, true, 0);
        a("scratch", 12, 12, false, 0); a("tap", 18, 12, false, 0); a("sniff", 20, 10, false, 0); a("hiss", 14, 10, false, 0);
        a("loaf", 12, 4, true, 0); a("itch", 16, 12, false, 0); a("shake", 12, 16, false, 0); a("roll", 24, 12, false, 0); a("sleepside", 12, 4, true, 0);
        a("slowblink", 12, 6, false, 0); a("welcome", 16, 12, false, 0); a("drink", 12, 8, true, 0); a("trail", 12, 12, true, 12); a("dig", 16, 12, false, 0);
        d["held"].AnchorX = 41; d["held"].AnchorY = 30;
        d["scratch"].HitX = 74; d["scratch"].HitY = 62;
        d["tap"].HitX = 78; d["tap"].HitY = 56;
        d["sniff"].HitX = 81; d["sniff"].HitY = 45;
        return d;
    }

    // Kedi: ortak listeye ek olarak yalnız onda olan etkileşim çizimleri
    static Dictionary<string, AnimInfo> CatAnims()
    {
        var d = Anims();
        Action<string, int, int, bool, double> a = delegate(string n, int f, int fps, bool loop, double sp)
        { d[n] = new AnimInfo { Frames = f, Fps = fps, Loop = loop, Speed = sp }; };
        a("knock", 24, 10, false, 0); a("dangle", 12, 5, true, 0); a("headbump", 18, 10, false, 0); a("belly", 12, 6, true, 0); a("kick", 16, 14, false, 0);
        a("boxin", 20, 10, false, 0); a("box", 12, 4, true, 0); a("carry", 12, 14, true, 38); a("gift", 20, 10, false, 0); a("swat", 16, 12, true, 0);
        d["knock"].AnchorY = 79; d["dangle"].AnchorY = 70; d["gift"].HitX = 80; d["gift"].HitY = 84;
        return d;
    }

    static void Run(Pet p, World w, double secs) { for (double t = 0; t < secs; t += 1 / 30.0) p.Update(1 / 30.0, w); }

    static Dictionary<string, object> Item(params object[] kv)
    {
        var d = new Dictionary<string, object>();
        for (int i = 0; i + 1 < kv.Length; i += 2) d[(string)kv[i]] = kv[i + 1];
        return d;
    }

    // Saniye saniye ilerletir; ilk söyleme vaktinde durur ve o hatırlatmayı döner
    static Reminder Tick(Reminders rs, ref DateTime now, double secs, double idle)
    {
        for (double t = 0; t < secs; t += 1) { now = now.AddSeconds(1); Reminder r = rs.Tick(now, 1, idle); if (r != null) return r; }
        return null;
    }

    static void Reminders()
    {
        var t0 = new DateTime(2026, 12, 7, 8, 0, 0);   // pazartesi
        var now = t0;
        var rs = new Reminders(now);
        Check(Tick(rs, ref now, 29 * 60, 0) == null, "ayağa kalk 30 dakikadan önce söylenmez");
        Reminder r = Tick(rs, ref now, 120, 0);
        Check(r != null && r.Kind == "stand", "ayağa kalk 30 dakikada söylenir");
        rs.Later(r, now);
        Check(Tick(rs, ref now, 9 * 60, 0) == null, "10 dk sonra denince erken söylenmez");
        r = Tick(rs, ref now, 120, 0);
        Check(r != null && r.Kind == "stand", "10 dakika sonra yeniden söylenir");
        rs.Done(r, now);
        r = Tick(rs, ref now, 20 * 60, 0);
        Check(r != null && r.Kind == "water" && (now - t0).TotalMinutes <= 61, "su bir saatte söylenir");
        rs.Done(r, now);

        // bilgisayar başında değilken sayılmaz, 10 dakika boşta kalınca baştan sayar
        now = t0; rs = new Reminders(now);
        Check(Tick(rs, ref now, 25 * 60, 0) == null && Tick(rs, ref now, 30 * 60, 700) == null, "boştayken sayaç işlemez");
        Check(Tick(rs, ref now, 25 * 60, 0) == null, "boşta kaldıktan sonra baştan sayar");

        // geçersiz değerler alınmaz; su ve ayağa kalk silinemez
        now = t0; rs = new Reminders(now);
        rs.Apply(new object[] {
            Item("id", "water", "kind", "water", "on", false, "every", 45),
            Item("id", "c1", "kind", "custom", "text", "  Derse git\n", "every", 0, "at", 600, "repeat", "weekdays", "on", true),
            Item("id", "c2", "kind", "custom", "text", "Bozuk", "every", 7, "at", 600, "repeat", "daily"),
            Item("id", "c3", "kind", "custom", "text", "", "every", 0, "at", 600, "repeat", "daily"),
            Item("id", "c1", "kind", "custom", "text", "Aynı kimlik", "every", 0, "at", 60, "repeat", "daily"),
        }, now);
        Check(rs.List.Count == 3 && rs.Find("stand") != null && !rs.Find("water").On && rs.Find("water").Every == 45, "su ve ayağa kalk kalır, ayarları değişir");
        Check(rs.Find("c1") != null && rs.Find("c1").Text == "Derse git" && rs.Find("c2") == null && rs.Find("c3") == null, "yalnız geçerli hatırlatma eklenir");
        rs.Find("stand").On = false;

        // saatli: o saatte bir kez; hafta sonu yok; kaçırılanı bir saat içinde söyler
        r = Tick(rs, ref now, 2 * 3600 - 2, 0);
        Check(r == null, "saatinden önce söylenmez");
        r = Tick(rs, ref now, 5, 0);
        Check(r != null && r.Id == "c1" && now.Hour == 10 && now.Minute == 0, "10:00'da söylenir");
        rs.Done(r, now);
        Check(Tick(rs, ref now, 3 * 3600, 0) == null, "aynı gün yeniden söylenmez");
        now = new DateTime(2026, 12, 12, 9, 0, 0);     // cumartesi
        Check(Tick(rs, ref now, 2 * 3600, 0) == null, "hafta içi olan cumartesi söylenmez");
        now = new DateTime(2026, 12, 14, 10, 40, 0);   // pazartesi, bilgisayar 10:40'ta açıldı
        Check(Tick(rs, ref now, 2, 0) == r, "kaçırılan saat bir saat içinde söylenir");
        rs.Done(r, now);
        now = new DateTime(2026, 12, 15, 11, 30, 0);   // salı, 11:30'da açıldı
        Check(Tick(rs, ref now, 2, 0) == null, "bir saatten eski kaçırılan söylenmez");

        // bir kezlik: geçmiş saatte eklenirse ertesi gün söyler, söyleyince kapanır
        now = new DateTime(2026, 12, 7, 11, 0, 0);
        rs = new Reminders(now);
        rs.Find("water").On = rs.Find("stand").On = false;
        rs.Apply(new object[] { Item("id", "o1", "kind", "custom", "text", "Ara", "every", 0, "at", 600, "repeat", "once") }, now);
        Check(Tick(rs, ref now, 3600, 0) == null, "geçmiş saatte eklenen hemen söylenmez");
        now = new DateTime(2026, 12, 8, 9, 59, 0);
        r = Tick(rs, ref now, 120, 0);
        Check(r != null && r.Id == "o1", "bir kezlik ertesi gün söylenir");
        rs.Done(r, now);
        Check(!r.On, "bir kezlik söyleyince kapanır");

        // aralıklı kendi hatırlatması ve kayıttan geri yükleme
        now = t0;
        rs = new Reminders(now);
        rs.Find("water").On = rs.Find("stand").On = false;
        rs.Apply(new object[] { Item("id", "e1", "kind", "custom", "text", "Göz", "every", 120, "at", 0, "repeat", "daily") }, now);
        r = Tick(rs, ref now, 2 * 3600 + 5, 0);
        Check(r != null && r.Id == "e1" && Math.Abs((now - t0).TotalMinutes - 120) < 0.1, "her 2 saatte söylenir");
        var saved = rs.Data(true);
        var back = new Reminders(now);
        back.Apply(saved.ToArray(), now);
        Check(back.List.Count == 3 && back.Find("e1").Every == 120 && !back.Find("water").On, "kayıttan aynen geri gelir");

        // saatli hatırlatma ertelenip program yeniden açılınca kaybolmaz
        now = t0; rs = new Reminders(now);
        rs.Find("water").On = rs.Find("stand").On = false;
        rs.Apply(new object[] { Item("id", "s1", "kind", "custom", "text", "İlaç", "every", 0, "at", 9 * 60, "repeat", "daily") }, now);
        r = Tick(rs, ref now, 3600 + 5, 0);
        Check(r != null && r.Id == "s1", "saatinde söylenir");
        rs.Later(r, now);
        back = new Reminders(now); back.Apply(rs.Data(true).ToArray(), now);
        r = Tick(back, ref now, 60, 0);
        Check(r != null && r.Id == "s1", "ertelenmişken yeniden açılınca söylenir");
        back.Done(r, now);
        Check(Tick(back, ref now, 1800, 0) == null, "tamam denince aynı gün yinelenmez");

        // kalan dakika haritası (LeftMap) ve Data(false, now) içindeki left alanı
        now = t0;
        rs = new Reminders(now);
        rs.Apply(new object[] {
            Item("id", "water", "kind", "water", "on", true, "every", 60),
            Item("id", "stand", "kind", "stand", "on", true, "every", 30),
            Item("id", "at1", "kind", "custom", "text", "Saatli", "every", 0, "at", 900, "repeat", "daily", "on", true),
        }, now);
        var lm0 = rs.LeftMap(now);
        Check(lm0["water"] == 60 && lm0["stand"] == 30 && !lm0.ContainsKey("at1"), "başlangıç kalan dakikaları");
        Check(Tick(rs, ref now, 10 * 60, 0) == null, "10 dk içinde söylemez");
        var lm1 = rs.LeftMap(now);
        Check(lm1["water"] == 50 && lm1["stand"] == 20, "10 dk geçince kalan azalır");
        rs.Later(rs.Find("stand"), now);
        rs.Find("water").On = false;
        var lm2 = rs.LeftMap(now);
        Check(lm2["stand"] == 10 && lm2["water"] == -1, "ertelenen ve kapalı kalan dakikaları");
        var uiData = rs.Data(false, now);
        Check((int)uiData[1]["left"] == 10 && !uiData[2].ContainsKey("left"), "Data(false, now) yalnız aralıklıya left koyar");
    }

    // Kedinin etkileşimleri: kenardaki eşyayı iter, sarkar, kutuya girer, kar yağarken patiyle vurur, çiçek getirir,
    // göbek tuzağında imleci yakalar, durgun imlece kafa sürter. Öteki canlılarda (çizimi yok) bunlar hiç olmaz
    static void CatPlay()
    {
        var wl = new World(0, 0, 1920, 1032);
        wl.Ledges.Add(new Ledge(7, 300, 1100, 700));
        var seen = new HashSet<PetState>();
        var flowers = new List<double[]>();
        double floorErr = 0;
        for (int seed = 41; seed < 44; seed++)
        {
            var c = new Pet(CatAnims(), seed);
            c.Activity = 3.2; c.Flakes = true;
            c.Mark = delegate(string kind, double mx, double my) { if (kind == "flower") flowers.Add(new[] { mx - c.X, my - c.Y }); };
            c.Call(600, wl);
            for (int i = 0; i < 30 * 3600; i++)
            {
                c.See(1700, 300, 1 / 30.0);
                c.Update(1 / 30.0, wl);
                seen.Add(c.State);
                if (c.OnGround && c.On == 0) floorErr = Math.Max(floorErr, Math.Abs(c.Y - wl.Floor));
            }
        }
        Check(floorErr == 0, "kedi oynarken zeminden kopmaz " + floorErr);
        Check(seen.Contains(PetState.Knock) && seen.Contains(PetState.Dangle), "pencere kenarında eşyayı iter, patisini sarkıtır");
        Check(seen.Contains(PetState.BoxIn) && seen.Contains(PetState.Box), "kutuya girip içinde oturur");
        Check(seen.Contains(PetState.Swat), "kar yağarken patiyle vurur");
        Check(seen.Contains(PetState.Carry) && seen.Contains(PetState.Gift) && flowers.Count > 0, "kazınca çiçek bulup getirir");
        Check(flowers.TrueForAll(f => Math.Abs(f[1] + 4) < 0.01 && Math.Abs(Math.Abs(f[0]) - 32) < 0.01), "çiçek ağzından düştüğü yerde kalır");
        Check(seen.Contains(PetState.Belly), "sırtüstü göbeğini açar");

        // göbek tuzağı: imleç göbeğe değince yakalayıp tekmeler, sonra dönüp kalkar
        var w = new World(0, 0, 1920, 1032);
        Pet b = null;
        for (int seed = 1; seed < 80 && b == null; seed++)
        {
            var q = new Pet(CatAnims(), seed);
            q.Call(900, w); Run(q, w, 2);
            q.Pat();
            for (int i = 0; i < 30 * 3 && q.State != PetState.Belly; i++) q.Update(1 / 30.0, w);
            if (q.State == PetState.Belly) b = q;
        }
        Check(b != null, "sevilince bazen sırtüstü kalır");
        if (b != null)
        {
            b.See(b.X + 5, b.Y - 20, 1 / 30.0); b.Update(1 / 30.0, w);
            Check(b.State == PetState.Kick, "göbeğe dokununca yakalayıp tekmeler");
            bool up = false;
            for (int i = 0; i < 30 * 6 && !up; i++) { b.See(b.X + 400, b.Y - 300, 1 / 30.0); b.Update(1 / 30.0, w); up = b.State == PetState.Sit; }
            Check(up, "tekmeden sonra dönüp oturur");
        }

        // durgun imlece kafa sürter
        bool bumped = false;
        for (int seed = 5; seed < 15 && !bumped; seed++)
        {
            var hb = new Pet(CatAnims(), seed);
            hb.UserActive = false; hb.Call(900, w); Run(hb, w, 2);
            for (int i = 0; i < 30 * 30 && !bumped; i++) { hb.See(hb.X + 50 * hb.Dir, hb.Y - 50, 1 / 30.0); hb.Update(1 / 30.0, w); bumped = hb.State == PetState.HeadBump; }
        }
        Check(bumped, "durgun imlece kafa sürter");

        // köpekte bu çizimler yok: aynı oyun hiçbirini seçmez, hata vermez
        var dg = new Pet(Anims(), 41);
        dg.Activity = 3.2; dg.Flakes = true; dg.Call(600, wl);
        bool catOnly = false;
        for (int i = 0; i < 30 * 1800; i++) { dg.See(1700, 300, 1 / 30.0); dg.Update(1 / 30.0, wl); catOnly |= dg.State > PetState.Dig && dg.State < PetState.Held; dg.Pat(); }
        Check(!catOnly, "çizimi olmayan canlı kediye özgü davranışlara geçmez");
    }

    // Kuş ve balık: bütün ekranda gezer; kuş pencerelere, zemine ve yan kenarlara konar
    // Türe özgü davranışlar: sincap, panda, kirpi
    static void Species()
    {
        var w = new World(0, 0, 1920, 1040);
        string[][] kinds = { new[] { "nibble", "bury*", "tailflick" }, new[] { "bamboo", "tumble", "rearup*" }, new[] { "anoint", "forage*", "curl*", "ball", "uncurl*" } };
        foreach (string[] kind in kinds)
        {
            var an = Anims(); var seen = new HashSet<string>();
            foreach (string k in kind) an[k.TrimEnd('*')] = new AnimInfo { Frames = 16, Fps = 12, Loop = !k.EndsWith("*"), Speed = k == "tumble" ? 80 : 0 };
            var p = new Pet(an, 21); p.Call(900, w); Run(p, w, 2);
            double rolled = 0;
            for (int i = 0; i < 30 * 1500; i++) { double x = p.X; p.Update(1 / 30.0, w); seen.Add(p.Anim); if (p.Anim == "tumble") rolled = Math.Max(rolled, Math.Abs(p.X - x)); }
            foreach (string k in kind) { string n = k.TrimEnd('*'); if (n != "curl" && n != "ball" && n != "uncurl") Check(seen.Contains(n), "türe özgü davranış kendiliğinden gelir: " + n); }
            if (kind[0] == "bamboo") Check(rolled > 0, "takla atarken ilerler");
            Check(kind[0] != "anoint" || !seen.Contains("ball"), "kirpi durduk yere top olmaz");
            if (kind[0] != "anoint") continue;
            // hızla geçen imleç: top olur, imleç uzaklaşınca açılır
            var h = new Pet(an, 5); h.Call(900, w); Run(h, w, 3);
            bool ball = false;
            for (int i = 0; i < 60 && !ball; i++) { h.See(h.X + (i % 2 == 0 ? -120 : 120), h.Y - 20, 1 / 30.0); h.Update(1 / 30.0, w); ball = h.State == PetState.Curl || h.State == PetState.Ball; }
            Check(ball, "ürkünce top olur " + h.State);
            for (int i = 0; i < 90; i++) { h.See(1900, 100, 1 / 30.0); h.Update(1 / 30.0, w); }
            Check(h.State == PetState.Ball, "bir süre kapalı kalır " + h.State);
            Run(h, w, 14);
            Check(h.State < PetState.Curl, "tehlike geçince açılır " + h.State);
            Check(an.ContainsKey(h.Anim), "geçerli animasyon " + h.Anim);
        }
    }

    static Dictionary<string, AnimInfo> RoamAnims(string[] names, string once)
    {
        var d = new Dictionary<string, AnimInfo>();
        foreach (string n in names) d[n] = new AnimInfo { Frames = 8, Fps = 12, Loop = Array.IndexOf(once.Split(' '), n) < 0, Speed = n == "walk" ? 24 : 0, AnchorX = 48, AnchorY = 56 };
        return d;
    }
    static void Roaming()
    {
        var birdAnims = RoamAnims("stand walk sit groom stretch sleep purr held land jump fly glide turn cling watch peek sing shake welcome drink".Split(' '), "stretch purr land jump turn sing shake welcome");
        foreach (string n in new[] { "fly", "glide", "turn" }) { birdAnims[n].AnchorX = 50; birdAnims[n].AnchorY = 52; }
        var fishAnims = RoamAnims("stand walk run turn sleep purr held watch yawn stretch shake dig welcome drink".Split(' '), "turn purr yawn stretch shake welcome");
        foreach (var kv in fishAnims) { kv.Value.AnchorX = 50; kv.Value.AnchorY = kv.Key == "held" ? 40 : 48; }
        var w = new World(0, 0, 1920, 1040);
        w.Ledges.Add(new Ledge(7, 500, 1300, 400));

        var b = new Pet(birdAnims, 3) { Scale = 1.3, UserActive = false };
        b.SetAnims(birdAnims, 48, 56, "fly");
        b.Call(1500, w);
        Check(b.State == PetState.Fly && b.X > 1920, "kuş ekrana yandan girer");
        bool ledge = false, floor = false, left = false, right = false, corner = false, sane = true, flips = true, jump = false;
        double px = b.X, py = b.Y; int dir = b.Dir; var seen = new HashSet<string>();
        for (int i = 0; i < 30 * 3600; i++)
        {
            PetState was = b.State;
            b.Update(1 / 30.0, w);
            seen.Add(b.Anim);
            if (!birdAnims.ContainsKey(b.Anim)) { Check(false, "kuşta olmayan animasyon: " + b.Anim); break; }
            sane &= b.X > -80 && b.X < 2000 && b.Y >= 0 && b.Y <= 1040;
            jump |= Math.Abs(b.X - px) > 45 || Math.Abs(b.Y - py) > 45;
            if (b.Flying && was == b.State && b.Dir != dir) flips = false;   // havada yalnız dönüş animasyonuyla yön değişir
            px = b.X; py = b.Y; dir = b.Dir;
            if (b.State == PetState.Land) { if (b.On == 7 && b.Y == 400) { ledge = true; corner |= b.X < 510 || b.X > 1290; } if (b.On == 0 && b.Y == 1040) floor = true; }
            if (b.State == PetState.Cling) { left |= b.Wall < 0 && b.X == 0 && b.Dir < 0; right |= b.Wall > 0 && b.X == 1920 && b.Dir > 0; }
        }
        Check(sane, "kuş ekrandan çıkmaz"); Check(!jump, "kuş ışınlanmaz"); Check(flips, "kuş havada birden ters dönmez");
        Check(ledge && corner && floor && left && right, "kuş pencereye, köşesine, zemine ve iki yan kenara konar: " + ledge + corner + floor + left + right);
        foreach (string n in new[] { "sing", "groom", "peek", "glide", "turn", "sleep", "walk" }) Check(seen.Contains(n), "kuş yapar: " + n);

        // penceresi kapanınca uçar, sallanınca ürker, sürüklenince birlikte gider
        Func<bool> onLedge = delegate { for (int i = 0; i < 30 * 3600; i++) { b.Update(1 / 30.0, w); if (b.On == 7 && b.State == PetState.Stand) return true; } return false; };
        Check(onLedge(), "kuş pencereye yeniden konar");
        double x0 = b.X; w.Ledges[0] = new Ledge(7, 510, 1310, 402); b.Update(1 / 30.0, w);
        Check(Math.Abs(b.X - x0 - 10) < 0.01 && b.Y == 402, "pencere kayınca kuş da kayar");
        for (int i = 0; i < 20; i++) { w.Ledges[0] = new Ledge(7, 510 + i % 2 * 60, 1310 + i % 2 * 60, 402); b.Update(1 / 30.0, w); }
        Check(!b.OnGround, "sallanan pencereden uçar");
        w.Ledges[0] = new Ledge(7, 500, 1300, 400);
        Check(onLedge(), "sonra yine konar");
        w.Ledges.Clear(); Run(b, w, 0.2);
        Check(b.State == PetState.Jump, "pencere kapanınca havalanır: " + b.State);
        b.Wait(true); Run(b, w, 25);
        Check(b.State == PetState.Sit && b.On == 0 && b.Y == 1040, "hatırlatmada düz yere konup bekler: " + b.State);
        b.Wait(false); Run(b, w, 5);
        b.Grab(700, 500); b.Drag(705, 500, 0.03); b.Drag(740, 500, 0.03); b.Update(0.03, w); b.Release();
        Check(b.State == PetState.Fly && b.Vx > 0, "bırakınca uçar");
        Run(b, w, 40);
        b.Pat(); if (b.OnGround) Check(b.State == PetState.Purr, "sevilir");
        // yazarken pencerenin önünde durmaz
        var typing = new World(0, 0, 1920, 1040) { AvoidX1 = 400, AvoidX2 = 1500 };
        for (int i = 0; i < 30 * 20; i++) { b.Hush(); b.Update(1 / 30.0, typing); }
        bool clear = true;
        for (int i = 0; i < 30 * 60; i++) { b.Hush(); b.Update(1 / 30.0, typing); if (b.OnGround) clear &= b.X < 400 || b.X > 1500; }
        Check(clear, "yazarken kuş pencerenin önüne konmaz");

        var f = new Pet(fishAnims, 5) { Scale = 1.3, UserActive = false };
        f.SetAnims(fishAnims, 50, 48, "swim");
        f.Call(200, w);
        bool inside = true, smooth = true; flips = true; seen.Clear();
        double minX = 1e9, maxX = 0, minY = 1e9, maxY = 0; px = f.X; py = f.Y; dir = f.Dir;
        for (int i = 0; i < 30 * 3600; i++)
        {
            PetState was = f.State;
            f.Update(1 / 30.0, w);
            seen.Add(f.Anim);
            if (!fishAnims.ContainsKey(f.Anim)) { Check(false, "balıkta olmayan animasyon: " + f.Anim); break; }
            if (i > 300) inside &= f.X > 20 && f.X < 1900 && f.Y > 20 && f.Y < 1020;
            smooth &= Math.Abs(f.X - px) < 14 && Math.Abs(f.Y - py) < 14;
            if (f.Dir != dir && was != PetState.Turn) flips = false;
            if (i > 300) { minX = Math.Min(minX, f.X); maxX = Math.Max(maxX, f.X); minY = Math.Min(minY, f.Y); maxY = Math.Max(maxY, f.Y); }
            px = f.X; py = f.Y; dir = f.Dir;
        }
        Check(inside, "balık camın içinde kalır"); Check(smooth, "balık sıçramaz"); Check(flips, "balık yalnız dönerek yön değiştirir");
        Check(maxX - minX > 1500 && maxY - minY > 750, "balık bütün ekranda yüzer: " + (int)(maxX - minX) + "x" + (int)(maxY - minY));
        foreach (string n in new[] { "stand", "run", "turn", "yawn", "dig", "sleep", "stretch" }) Check(seen.Contains(n), "balık yapar: " + n);
        f.Call(100, w); Run(f, w, 4); double wx = f.X;
        f.Wait(true, true); Run(f, w, 12);
        Check(Math.Abs(f.X - wx) < 80, "hatırlatma gelince balık yakında durur: " + (int)Math.Abs(f.X - wx));
        Check(f.State == PetState.Drink, "balık hatırlatırken yerinde bekler: " + f.State);
        f.Wait(false); Run(f, w, 8);
        f.Grab(900, 300); f.Drag(900, 300, 0.03); f.Release();
        Check(f.State == PetState.Walk && Math.Abs(f.Y - 300) < 30, "bırakılan balık düşmez, yüzer");
        for (int seed = 1; seed <= 20; seed++)
        {
            var q = new Pet(fishAnims, seed) { Scale = 1.3, UserActive = false };
            q.SetAnims(fishAnims, 50, 48, "swim"); q.Call(seed * 90, w); Run(q, w, 20 + seed);
            for (int i = 0; i < 30 * 12; i++) { q.Hush(); q.Update(1 / 30.0, typing); }
            clear = true;
            for (int i = 0; i < 30 * 40; i++) { q.Hush(); q.Update(1 / 30.0, typing); clear &= q.X < 400 || q.X > 1500; }
            Check(clear, "yazarken balık pencerenin önünden çekilir (" + seed + ")");
        }

        // tür değişimi: kedi → balık → kuş → kedi
        var s = new Pet(CatAnims(), 8); s.Call(900, w); Run(s, w, 3);
        s.SetAnims(fishAnims, 50, 48, "swim"); Check(s.State == PetState.Walk, "kediden balığa"); Run(s, w, 10);
        s.SetAnims(birdAnims, 48, 56, "fly"); Check(s.Flying, "balıktan kuşa"); Run(s, w, 30);
        s.SetAnims(CatAnims()); Run(s, w, 4);
        Check(s.OnGround && s.Y == 1040 && s.Angle == 0, "kuştan kediye: yere iner: " + s.State);
    }

    // Günlük ritim, sabah karşılaması, uzun aradan dönüş ve iki canlının birlikte yaşaması
    static void Together()
    {
        var w = new World(0, 0, 1920, 1032);
        Func<double, bool, double> asleep = delegate(double hour, bool late)
        {
            double n = 0;
            for (int seed = 1; seed <= 6; seed++)
            {
                var r = new Pet(Anims(), seed) { Hour = hour, Drowsy = late, UserActive = false };
                r.Call(900, w);
                for (int i = 0; i < 30 * 1800; i++) { r.Update(1 / 30.0, w); if (r.State == PetState.Sleep) n++; }
            }
            return n / (6 * 30 * 1800);
        };
        double morning = asleep(8, false), noon = asleep(14, false), night = asleep(2, true);
        Check(night > 0.6 && night > noon && noon > morning, "gece en çok, sabah en az uyur " + night + " " + noon + " " + morning);

        var m = new Pet(Anims(), 4); m.Call(900, w); Run(m, w, 3);
        m.Morning();
        var seen = new List<PetState>();
        for (int i = 0; i < 30 * 12; i++) { m.Update(1 / 30.0, w); if (seen.Count == 0 || seen[seen.Count - 1] != m.State) seen.Add(m.State); }
        int y = seen.IndexOf(PetState.Yawn);
        Check(y >= 0 && y + 2 < seen.Count && seen[y + 1] == PetState.Stretch && seen[y + 2] == PetState.Welcome, "sabah esner, gerinir, karşılar: " + string.Join(",", seen));

        var far = new Pet(Anims(), 5); far.Call(300, w); Run(far, w, 3);
        far.See(1500, 500, 1 / 30.0); far.See(1500, 500, 1 / 30.0);
        far.Welcome(true);
        bool ran = false, met = false;
        for (int i = 0; i < 30 * 15 && !met; i++) { far.See(1500, 500, 1 / 30.0); far.Update(1 / 30.0, w); ran |= far.State == PetState.Run; met = far.State == PetState.Welcome; }
        Check(ran && met && Math.Abs(far.X - 1500) < 120, "uzun aradan sonra imlecin yanına koşup karşılar " + far.X);

        int chases = 0, naps = 0; double worst = 0;
        for (int seed = 1; seed <= 8; seed++)
        {
            Pet a = new Pet(CatAnims(), seed) { UserActive = false }, b = new Pet(Anims(), seed + 50) { UserActive = false };
            a.Mate = b; b.Mate = a;
            a.Call(900, w); b.Call(1000, w);
            double over = 0; bool running = false, napping = false;
            for (int i = 0; i < 30 * 3600; i++)
            {
                if (i == 30 * 1800) { a.Drowsy = b.Drowsy = true; a.Hour = b.Hour = 23.5; }
                a.Update(1 / 30.0, w); b.Update(1 / 30.0, w);
                bool run = a.State == PetState.Run && b.State == PetState.Run;
                if (run && !running) chases++;
                running = run;
                double gap = Math.Abs(a.X - b.X) / (68 * a.Scale);
                bool both = a.State == PetState.Sleep && b.State == PetState.Sleep, nap = both && gap < 0.9;
                if (nap && !napping) naps++;
                napping = nap;
                over = both && gap < 0.4 ? over + 1 / 30.0 : 0;
                worst = Math.Max(worst, over);
            }
            Check(a.X >= 0 && a.X <= 1920 && b.X >= 0 && b.X <= 1920, "ikisi de ekranda kalır");
        }
        Check(chases >= 8, "kovalaşırlar " + chases);
        Check(naps >= 8, "yan yana uyurlar " + naps);
        Check(worst < 1, "üst üste uyumazlar " + worst);

        string[] names = { "stand", "walk", "run", "sleep", "stretch", "yawn", "dig", "shake", "watch", "purr", "held", "turn", "welcome", "fly", "glide", "land", "cling", "sing", "sit", "groom", "peek", "jump", "drink" };
        foreach (string move in new[] { "fly", "swim" })
        {
            Pet a = new Pet(RoamAnims(names, "stretch yawn shake purr turn welcome land"), 3) { UserActive = false }, b = new Pet(RoamAnims(names, "stretch yawn shake purr turn welcome land"), 8) { UserActive = false };
            a.SetAnims(a.Anims, 48, 88, move); b.SetAnims(b.Anims, 48, 88, move);
            a.Mate = b; b.Mate = a;
            a.Call(500, w); b.Call(1400, w);
            double near = 0, over = 0, worstR = 0;
            for (int i = 0; i < 30 * 1800; i++)
            {
                a.Update(1 / 30.0, w); b.Update(1 / 30.0, w);
                double d = Math.Abs(a.X - b.X) + Math.Abs(a.Y - b.Y);
                if (d < 160) near++;
                over = d < 12 && a.State == PetState.Sleep && b.State == PetState.Sleep ? over + 1 / 30.0 : 0;
                worstR = Math.Max(worstR, over);
            }
            Check(near / (30 * 1800) > 0.08 && worstR < 5, move + ": birbirine yakın gezer, üst üste durmaz " + near / (30 * 1800) + " " + worstR);
        }
    }

    static int Main()
    {
        Console.OutputEncoding = System.Text.Encoding.UTF8;
        var w = new World(0, 0, 1920, 1032);
        var p = new Pet(Anims(), 1);
        p.Call(500, w);
        Check(p.State == PetState.Fall, "çağrılınca düşer");
        Run(p, w, 2);
        Check(p.Y == w.Floor && p.State != PetState.Fall, "zemine iner");

        // uzun süre dolaşınca alandan çıkmaz, hep zeminde kalır
        double minX = 1e9, maxX = -1e9;
        for (int i = 0; i < 30 * 600; i++) { p.Update(1 / 30.0, w); minX = Math.Min(minX, p.X); maxX = Math.Max(maxX, p.X); }
        Check(minX >= w.Left && maxX <= w.Right, "alanın içinde kalır " + minX + ".." + maxX);
        Check(p.Y == w.Floor, "zeminde kalır");
        Check(maxX - minX > 200, "dolaşır " + (maxX - minX));

        // çoğunlukla görev çubuğunun sağdaki %30'unda (tepsi simgelerinin yanında), ara sıra solda
        var hp = new Pet(Anims(), 21);
        hp.Activity = 2.4;
        hp.Call(300, w);
        int inHome = 0, total = 0; double leftMost = 1e9;
        for (int i = 0; i < 30 * 3600; i++)
        {
            hp.Update(1 / 30.0, w);
            if (i < 30 * 60) continue;                 // ilk dakika: sağa varması
            total++; if (hp.X >= w.Right * Pet.Home - 40) inHome++;
            leftMost = Math.Min(leftMost, hp.X);
        }
        Check(inHome > total * 0.6, "çoğunlukla sağda " + inHome * 100 / total + "%");
        Check(leftMost < w.Right * 0.5, "ara sıra sola geçer " + leftMost);

        // tut, sürükle, fırlat
        p.Grab(800, 400);
        Check(p.State == PetState.Held, "tutulur");
        for (int i = 1; i <= 10; i++) { p.Drag(800 + i * 30, 400, 1 / 30.0); p.Update(1 / 30.0, w); }
        Check(p.Angle > 0 && p.Angle <= 0.7, "sağa çekilince geride sallanır " + p.Angle);
        Check(p.Limb < 0 && p.Frame != 4, "bacaklar ve kuyruk dikeye doğru sarkar " + p.Limb + " kare " + p.Frame);
        // el durunca gidip gelir ve yavaşça durulur
        double minA = 0, maxLate = 0;
        for (int i = 0; i < 30 * 4; i++) { p.Drag(1100, 400, 1 / 30.0); p.Update(1 / 30.0, w); minA = Math.Min(minA, p.Angle); if (i > 90) maxLate = Math.Max(maxLate, Math.Abs(p.Angle)); }
        Check(minA < -0.05, "el durunca öbür yana salınır " + minA);
        Check(maxLate < 0.02 && p.Frame == 4, "salınım söner " + maxLate);
        p.Release();
        Check(p.State == PetState.Fall && p.Vx > 0, "bırakınca fırlar");
        Run(p, w, 3);
        Check(p.Y == w.Floor, "fırlatılınca yere iner");

        // sevme
        Run(p, w, 1);
        p.Pat();
        Check(p.State == PetState.Purr || p.State == PetState.Roll, "sevilince mırlar ya da yuvarlanır");
        Run(p, w, 2);
        Check(p.State != PetState.Purr, "mırlama biter");

        // görev çubuğu büyüyüp zemin yükselirse kedi yukarı itilir; zemin alçalırsa düşüp yeni zemine iner
        var w2 = new World(0, 0, 1920, 1000);
        p.Update(1 / 30.0, w2);
        Check(p.Y == 1000, "zemin yükselince ona oturur");
        p.Update(1 / 30.0, w);
        Check(p.State == PetState.Fall, "zemin alçalınca düşer");
        Run(p, w, 2);
        Check(p.Y == w.Floor, "yeni zemine iner");

        // zorla uyut / uyandır
        p.SetSleep(true);
        Run(p, w, 300);
        Check(p.State == PetState.Sleep, "uyutulunca uyur");
        p.SetSleep(false);
        Check(p.State == PetState.Stretch, "uyanınca gerinir");

        // uzun gezinti: pencerelere çıkar; hep alanın içinde kalır
        var wl = new World(0, 0, 1920, 1032);
        wl.Ledges.Add(new Ledge(7, 300, 1100, 700));
        var q = new Pet(Anims(), 3);
        q.Activity = 3.2;
        q.Call(600, wl);
        var seen = new HashSet<PetState>();
        bool onLedge = false, floating = false, outside = false;
        for (int i = 0; i < 30 * 3600; i++)
        {
            q.Update(1 / 30.0, wl);
            seen.Add(q.State);
            if (q.OnGround && q.On == 7) { onLedge = true; if (q.Y != 700) floating = true; }
            if (q.OnGround && q.On == 0 && q.Y != wl.Floor) floating = true;
            if (q.X < wl.Left - 1 || q.X > wl.Right + 1 || q.Y < wl.Top - 1 || q.Y > wl.Floor + 1) outside = true;
        }
        Check(onLedge, "pencerenin üstüne çıkar");
        Check(!floating, "yerdeyken hep bir kenarın üstündedir");
        Check(!outside, "alanın dışına çıkmaz");
        Check(seen.Contains(PetState.Peek), "pencere kenarından aşağı bakar");
        Check(seen.Contains(PetState.Pounce) && seen.Contains(PetState.Knead) && seen.Contains(PetState.Yawn) && seen.Contains(PetState.TailChase), "pusu kurar, yoğurur, esner, kuyruğunu kovalar");
        Check(seen.Contains(PetState.Scratch) && seen.Contains(PetState.Tap) && seen.Contains(PetState.Sniff), "ekrana çizik atar, cama vurur, camı buğular");

        // çizik: pençe değince tek iz ve ses; kapalıysa hiç çizik atmaz
        var sc = new Pet(Anims(), 17);
        sc.Activity = 3.84;
        sc.Call(1500, w);
        var marks = new List<string>();
        sc.Mark = delegate(string kind, double mx, double my) { if (kind != "scratch") return; marks.Add(kind); Check(Math.Abs(my - (w.Floor - 26)) < 1 && Math.Abs(Math.Abs(mx - sc.X) - 26) < 1, "iz pençenin yerinde " + mx + "," + my); };
        bool scratched = false, oneMark = true;
        for (int i = 0; i < 30 * 1800 && !scratched; i++)
        {
            sc.Update(1 / 30.0, w);
            if (sc.State == PetState.Scratch)
            {
                int before0 = marks.Count;
                while (sc.State == PetState.Scratch) sc.Update(1 / 30.0, w);
                oneMark = marks.Count == before0 + 1;
                scratched = true;
            }
        }
        Check(scratched && oneMark && marks[0] == "scratch", "çizik bir kez iz bırakır");
        // cama vurma: üç pati izi; buğulama: bir buğu
        var tp = new Pet(Anims(), 19);
        tp.Activity = 3.84; tp.Call(1500, w);
        var tm = new List<string>();
        tp.Mark = delegate(string kind, double mx, double my) { tm.Add(kind); };
        bool tapped = false, sniffed = false;
        for (int i = 0; i < 30 * 3600 && !(tapped && sniffed); i++)
        {
            tp.Update(1 / 30.0, w);
            if (tp.State == PetState.Tap || tp.State == PetState.Sniff)
            {
                PetState s0 = tp.State; tm.Clear();
                while (tp.State == s0) tp.Update(1 / 30.0, w);
                if (s0 == PetState.Tap) { tapped = true; Check(tm.Count == 3 && tm.TrueForAll(k => k == "paw"), "cama üç kez vurur: " + string.Join(",", tm)); }
                else { sniffed = true; Check(tm.Count == 1 && tm[0] == "fog", "camı bir kez buğular: " + string.Join(",", tm)); }
            }
        }
        Check(tapped && sniffed, "cama vurur ve camı buğular");
        var nc = new Pet(Anims(), 17);
        nc.CanInteract = false; nc.Activity = 3.84; nc.Call(1500, w);
        bool any = false;
        for (int i = 0; i < 30 * 1800; i++) { nc.Update(1 / 30.0, w); any |= nc.State == PetState.Scratch; }
        Check(!any, "ekranla oynama kapalıyken çizmez");

        // tutulup bırakılınca inince silkinir; sarsılmışsa çoğunlukla tıslar, sonra kaçar
        Pet h = null; int hisses = 0, shakesN = 0;
        for (int seed = 23; seed < 63; seed++)
        {
            var hq = new Pet(Anims(), seed);
            hq.Call(900, w); Run(hq, w, 2);
            hq.Grab(900, 600);
            for (int i = 0; i < 30; i++) { hq.Drag(900 + (i / 3 % 2 == 0 ? 60 : -60), 600, 1 / 30.0); hq.Update(1 / 30.0, w); }
            hq.Release();
            bool hs = false, sk = false;
            for (int i = 0; i < 30 * 4 && !hs && !sk; i++) { hq.Update(1 / 30.0, w); hs = hq.State == PetState.Hiss; sk = hq.State == PetState.Shake; }
            if (hs) { hisses++; if (h == null) h = hq; }
            if (sk) shakesN++;
        }
        Check(hisses > 12 && shakesN > 3, "sarsılınca çoğunlukla tıslar, bazen silkinir " + hisses + "/" + shakesN);
        Run(h, w, 1.5);
        Check(h.State == PetState.Run, "tıslayınca kaçar");
        int shook = 0;
        for (int seed = 1; seed < 41; seed++)
        {
            var hq = new Pet(Anims(), seed);
            hq.Call(900, w); Run(hq, w, 2);
            hq.Grab(900, 600);
            for (int i = 0; i < 30; i++) { hq.Drag(900 + i * 3, 600, 1 / 30.0); hq.Update(1 / 30.0, w); }
            hq.Release();
            for (int i = 0; i < 30 * 3; i++) { hq.Update(1 / 30.0, w); if (hq.State == PetState.Shake) { shook++; break; } }
        }
        Check(shook > 15 && shook < 40, "bırakılınca çoğunlukla silkinir " + shook);
        h.Grab(900, 600);
        for (int i = 0; i < 30; i++) { h.Drag(900 + i * 3, 600, 1 / 30.0); h.Update(1 / 30.0, w); }
        h.Release();
        bool calm = true;
        for (int i = 0; i < 30 * 4; i++) { h.Update(1 / 30.0, w); calm &= h.State != PetState.Hiss; }
        Check(calm, "yavaşça taşınınca tıslamaz");

        // havadaki imlece pusu kurup sıçrar, patiyle imlecin yanına varır
        var hu = new Pet(Anims(), 29);
        hu.Activity = 3.84; hu.Call(900, w); Run(hu, w, 2);
        bool leapt = false; double peak = 1e9, tx = 0, ty = 0;
        for (int i = 0; i < 30 * 120 && !(leapt && hu.OnGround); i++)
        {
            if (!leapt) { tx = hu.X + 120; ty = hu.Y - 200; }
            hu.See(tx, ty, 1 / 30.0); hu.Update(1 / 30.0, w);
            if (hu.State == PetState.Fall && hu.Vy < 0) leapt = true;
            if (leapt) peak = Math.Min(peak, hu.Y);
        }
        Check(leapt && Math.Abs(peak - (ty + 34)) < 12, "havadaki imlece sıçrar " + peak + " / " + (ty + 34));

        // saat biliniyorsa ara sıra saatin üstüne gidip aşağı bakar, orada oturur
        var wc = new World(0, 0, 1920, 1032); wc.Clock = 1840;
        var ck = new Pet(Anims(), 31);
        ck.Call(1000, wc);
        bool atClock = false;
        for (int i = 0; i < 30 * 3600 && !atClock; i++) { ck.Update(1 / 30.0, wc); atClock = ck.State == PetState.Peek && Math.Abs(ck.X - (1840 - ck.Dir * 14)) < 2; }
        Check(atClock, "saatin üstüne gidip bakar");
        if (atClock) { while (ck.State == PetState.Peek) ck.Update(1 / 30.0, wc); Check(ck.State == PetState.Sit && ck.On == 0, "saatin üstünde oturur"); }

        // kendiliğinden uyurken çoğunlukla köşede kıvrılır
        var z = new Pet(Anims(), 11);
        z.Call(900, w);
        int sleeps = 0, cornerSleeps = 0; bool wasSleeping = false;
        for (int i = 0; i < 30 * 7200; i++)
        {
            z.Update(1 / 30.0, w);
            if (z.State == PetState.Sleep && !wasSleeping) { sleeps++; if (z.X < 100 || z.X > w.Right - 100) cornerSleeps++; }
            wasSleeping = z.State == PetState.Sleep;
        }
        Check(sleeps > 0 && cornerSleeps * 2 > sleeps, "köşede uyur " + cornerSleeps + "/" + sleeps);

        // imleç yakında durursa bakar; zemin hizasında hızla geçerse yaramaz kedi kovalar
        var c = new Pet(Anims(), 13);
        c.Call(800, w);
        Run(c, w, 2);
        bool watched = false;
        for (int i = 0; i < 30 * 60 && !watched; i++) { c.See(c.X + 120, c.Y - 80, 1 / 30.0); c.Update(1 / 30.0, w); watched = c.State == PetState.Watch; }
        Check(watched, "yakındaki imlece bakar");
        c.Activity = 3.2;
        bool chased = false; double cx = 300;
        for (int i = 0; i < 30 * 60 && !chased; i++)
        {
            cx = cx > 1600 ? 300 : cx + 90;             // saniyede 2700 px
            c.See(cx, c.Y - 30, 1 / 30.0); c.Update(1 / 30.0, w);
            chased = c.State == PetState.Run;
        }
        Check(chased, "hızlı geçen imleci kovalar");

        // pencere taşınınca kedi de taşınır; pencere kapanınca düşer
        var r = new Pet(Anims(), 5);
        var wr = new World(0, 0, 1920, 1032);
        wr.Ledges.Add(new Ledge(9, 400, 1000, 600));
        r.Call(700, wr);
        for (int i = 0; i < 60 && r.On != 9; i++) r.Update(1 / 30.0, wr);
        Check(r.On == 9 && r.Y == 600, "üstten düşünce pencereye konar");
        r.SetSleep(true);
        double before = r.X;
        wr.Ledges[0] = new Ledge(9, 450, 1050, 550);
        r.Update(1 / 30.0, wr);
        Check(r.Y == 550 && Math.Abs(r.X - before - 50) < 0.01, "pencereyle birlikte taşınır");
        wr.Ledges.Clear();
        r.Update(1 / 30.0, wr);
        Check(r.State == PetState.Fall, "pencere kapanınca düşer");
        Run(r, wr, 2);
        Check(r.Y == wr.Floor, "görev çubuğuna iner");

        // hızlı pencere sürükleme: tek adımda 400 px kayınca kedi düşmeden gider
        var wf = new World(0, 0, 1920, 1032);
        wf.Ledges.Add(new Ledge(11, 200, 600, 600, 200));
        var fp = new Pet(Anims(), 7);
        fp.Call(250, wf);
        for (int i = 0; i < 60 && fp.On != 11; i++) fp.Update(1 / 30.0, wf);
        Check(fp.On == 11, "hızlı sürükleme öncesi kenara konar");
        fp.SetSleep(true);
        double fBefore = fp.X;
        wf.Ledges[0] = new Ledge(11, 600, 1000, 600, 600);
        fp.Update(1 / 30.0, wf);
        Check(fp.On == 11 && fp.State != PetState.Fall && Math.Abs(fp.X - fBefore - 400) < 0.01, "hızlı sürüklenen pencereden düşmez");

        // kısmi pencere örtülmesi: Anchor sabitken X1 artınca açık kısımdaki kedi sabit kalır, örtülen düşer
        var wo = new World(0, 0, 1920, 1032);
        wo.Ledges.Add(new Ledge(12, 200, 700, 600, 200));
        var pClear = new Pet(Anims(), 8);
        pClear.Call(550, wo);
        for (int i = 0; i < 60 && pClear.On != 12; i++) pClear.Update(1 / 30.0, wo);
        pClear.SetSleep(true);
        double clearX = pClear.X;
        var pCov = new Pet(Anims(), 9);
        pCov.Call(250, wo);
        for (int i = 0; i < 60 && pCov.On != 12; i++) pCov.Update(1 / 30.0, wo);
        pCov.SetSleep(true);
        wo.Ledges[0] = new Ledge(12, 350, 700, 600, 200);
        pClear.Update(1 / 30.0, wo);
        pCov.Update(1 / 30.0, wo);
        Check(pClear.On == 12 && Math.Abs(pClear.X - clearX) < 0.01, "örtülmeyen kısımdaki kedi ışınlanmaz");
        Check(pCov.State == PetState.Fall, "örtülen kısımdaki kedi düşer");

        // pencere kenarının örtülen kısmı çıkarılır
        var vis = Desktop.Visible(100, 900, 300, new List<System.Drawing.Rectangle> { System.Drawing.Rectangle.FromLTRB(400, 200, 600, 500), System.Drawing.Rectangle.FromLTRB(0, 310, 2000, 600) });
        Check(vis.Count == 2 && vis[0][1] == 400 && vis[1][0] == 600, "örtülen kenar parçalanır");

        // hatırlatma balonu açıkken oturup bekler, kapanınca kendi işine döner; balon açıkken SetSleep kilitlenmez
        var wp = new Pet(Anims(), 9);
        wp.Call(900, w);
        Run(wp, w, 3);
        wp.Wait(true);
        wp.SetSleep(true);
        Check(wp.State != PetState.Sleep, "balon açıkken uyutma kilitlenmez");
        Run(wp, w, 60);
        Check(wp.State == PetState.Sit && wp.Y == w.Floor, "balon açıkken oturur");
        wp.Wait(false);
        Run(wp, w, 4);
        Check(wp.State != PetState.Sit || wp.Dur < 100, "balon kapanınca oturmayı bırakır");
        bool reactsAfter = false;
        for (int i = 0; i < 30 * 60 && !reactsAfter; i++) { wp.See(wp.X + 120, wp.Y - 80, 1 / 30.0); wp.Update(1 / 30.0, w); reactsAfter = wp.State == PetState.Watch; }
        Check(reactsAfter, "balon kapanınca imlece yeniden tepki verir");

        // okşama: imleç kedinin üstünde sağa-sola gidince tıklamadan mırlar
        var pp = new Pet(Anims(), 15);
        pp.Call(900, w);
        Run(pp, w, 2);
        double[] sweep = { -10, 0, 10, 0, -10, 0, 10, 0 };
        for (int i = 0; i < sweep.Length && pp.State != PetState.Purr; i++)
        {
            pp.See(pp.X + sweep[i], pp.Y - 25, 1 / 30.0);
            pp.Update(1 / 30.0, w);
        }
        Check(pp.State == PetState.Purr, "imleçle okşayınca mırlar");

        // akıllı kaçınma: kullanıcı etkinken imleç kedinin üstünde durursa kenara yürür; boşta, uyurken veya balonda kaçmaz
        var wd = new World(0, 0, 1920, 1032);
        var dp = new Pet(Anims(), 16) { Activity = 0 };
        dp.Call(900, wd);
        Run(dp, wd, 2);
        double startX = dp.X;
        dp.UserActive = true;
        for (int i = 0; i < 40 && dp.State != PetState.Walk; i++) { dp.See(dp.X + 5, dp.Y - 25, 1 / 30.0); dp.Update(1 / 30.0, wd); }
        Check(dp.State == PetState.Walk, "etkin imleç üstünde bekleyince kenara yürür");
        Run(dp, wd, 3);
        Check(dp.X < startX - 60, "imlecin ters yönüne uzaklaşır");

        // dar pencere kenarında yan yer yoksa aşağı iner; UserActive false iken, SetSleep(true) veya Wait(true) iken kaçmaz
        var wNarrow = new World(0, 0, 1920, 1032);
        wNarrow.Ledges.Add(new Ledge(20, 500, 620, 400));
        var lp = new Pet(Anims(), 17) { Activity = 0 };
        lp.Call(560, wNarrow);
        for (int i = 0; i < 60 && lp.On != 20; i++) lp.Update(1 / 30.0, wNarrow);
        Run(lp, wNarrow, 1);
        Check(lp.On == 20, "dar pencere kenarına konar");
        lp.UserActive = false;
        for (int i = 0; i < 45; i++) { lp.See(lp.X, lp.Y - 25, 1 / 30.0); lp.Update(1 / 30.0, wNarrow); }
        Check(lp.On == 20 && lp.State != PetState.Fall, "kullanıcı boştayken imleçten kaçmaz");
        lp.UserActive = true;
        lp.SetSleep(true);
        for (int i = 0; i < 45; i++) { lp.See(lp.X, lp.Y - 25, 1 / 30.0); lp.Update(1 / 30.0, wNarrow); }
        Check(lp.On == 20 && lp.State == PetState.Sleep, "uyutulmuşken imleçten kaçmaz");
        lp.See(0, 0, 1 / 30.0);
        lp.SetSleep(false);
        Run(lp, wNarrow, 2);
        Check(lp.On == 20, "uyanırken dar kenarda kalır");
        lp.Wait(true);
        for (int i = 0; i < 45; i++) { lp.See(lp.X, lp.Y - 25, 1 / 30.0); lp.Update(1 / 30.0, wNarrow); }
        Check(lp.On == 20 && lp.State != PetState.Fall, "balon beklerken imleçten kaçmaz");
        lp.Wait(false);
        for (int i = 0; i < 45 && lp.State != PetState.Fall; i++) { lp.See(lp.X, lp.Y - 25, 1 / 30.0); lp.Update(1 / 30.0, wNarrow); }
        Check(lp.On == -1 && lp.State == PetState.Fall, "dar kenarda yan yer yoksa aşağı iner");

        // yeni davranışlar: somun, kaşınma, iz sürüp eşelenme, yan uyku; her durumun animasyonu var
        var nb = new Pet(Anims(), 5);
        nb.Call(900, w);
        var nSeen = new HashSet<string>(); var seenAnims = new HashSet<string>(); bool trailMoved = false, digAfterTrail = false; PetState prev = PetState.Fall; double tx0 = 0;
        for (int i = 0; i < 30 * 3600 * 3; i++)
        {
            nb.Drowsy = i / (30 * 3600) == 1;
            nb.Update(1 / 30.0, w);
            nSeen.Add(nb.State.ToString()); seenAnims.Add(nb.Anim); int fr = nb.Frame;
            if (nb.State == PetState.Trail) { if (prev != PetState.Trail) tx0 = nb.X; else if (Math.Abs(nb.X - tx0) > 10) trailMoved = true; }
            if (prev == PetState.Trail && nb.State == PetState.Dig) digAfterTrail = true;
            prev = nb.State;
        }
        foreach (string n in new[] { "Loaf", "Itch", "Trail", "Dig" }) Check(nSeen.Contains(n), "kendiliğinden başlar: " + n);
        Check(seenAnims.Contains("sleepside") && seenAnims.Contains("sleep"), "bazen yan yatarak uyur");
        Check(trailMoved && digAfterTrail, "iz sürerek ilerler, sonra eşelenir");

        // okşanınca çoğunlukla mırlar, ara sıra yuvarlanır; yuvarlanma bitince oturur
        int purrs = 0, rolls = 0; bool rollEnded = true;
        for (int seed = 1; seed < 61; seed++)
        {
            var nq = new Pet(Anims(), seed);
            nq.Call(900, w); Run(nq, w, 2);
            nq.Pat();
            if (nq.State == PetState.Purr) purrs++;
            else if (nq.State == PetState.Roll) { rolls++; Run(nq, w, 0.1 + Anims()["roll"].Length); rollEnded &= nq.State != PetState.Roll; }
        }
        Check(purrs > rolls && rolls > 5, "okşanınca mırlar ya da yuvarlanır " + purrs + "/" + rolls);
        Check(rollEnded, "yuvarlanma biter");

        // imleç yakında hiç kıpırdamazsa yavaşça göz kırpar
        var sb = new Pet(Anims(), 8);
        sb.Call(900, w); Run(sb, w, 2);
        bool blinked = false;
        for (int i = 0; i < 30 * 300 && !blinked; i++) { sb.See(sb.X + 120, sb.Y - 30, 1 / 30.0); sb.Update(1 / 30.0, w); blinked = sb.State == PetState.SlowBlink; }
        Check(blinked, "imleç durunca göz kırpar");
        Run(sb, w, Anims()["slowblink"].Length + 0.1);
        Check(sb.State != PetState.SlowBlink, "göz kırpma biter");

        // uzun aradan dönünce karşılar; uyuyorsa önce gerinir
        var nw = new Pet(Anims(), 3);
        nw.Call(900, w); Run(nw, w, 2);
        nw.Welcome();
        Check(nw.State == PetState.Welcome, "karşılar");
        Run(nw, w, Anims()["welcome"].Length + 0.1);
        Check(nw.State != PetState.Welcome, "karşılama biter");
        nw.SetSleep(true);
        nw.Welcome();
        Check(nw.State == PetState.Stretch, "uyuyorsa önce gerinir");
        for (int i = 0; i < 30 * 3 && nw.State != PetState.Welcome; i++) nw.Update(1 / 30.0, w);
        Check(nw.State == PetState.Welcome, "gerinince karşılar");

        // su hatırlatması: kabın başında su içer; balon kapanınca oturur
        var dr = new Pet(Anims(), 4);
        dr.Call(900, w); Run(dr, w, 2);
        dr.Wait(true, true); Run(dr, w, 20);
        Check(dr.State == PetState.Drink && dr.Anim == "drink", "su içer");
        dr.Wait(false); Run(dr, w, 4);
        Check(dr.State != PetState.Drink, "balon kapanınca su içmeyi bırakır");
        dr.Wait(true); Run(dr, w, 2);
        Check(dr.State == PetState.Sit, "diğer hatırlatmada oturur");

        // yazarken çalışılan pencerenin önünden çekilir: en yakın boş yere gider, pencereye girmez; yazma bitince yine dolaşır
        var pw = new World(0, 0, 1920, 1032) { AvoidX1 = 600, AvoidX2 = 1400 };
        var pl = new Pet(Anims(), 9);
        pl.Call(900, pw); Run(pl, pw, 2);
        pl.X = 900;
        bool pIn = false; double pHw = 34 * pl.Scale;
        for (int i = 0; i < 30 * 40; i++) { pl.Hush(); pl.Update(1 / 30.0, pw); if (i > 30 * 12) pIn |= pl.X + pHw > 601 && pl.X - pHw < 1399; }
        Check(pl.X < 600 && !pIn, "yazarken pencerenin yanına çekilir, içine girmez " + pl.X);
        var pf = new World(0, 0, 1920, 1032) { AvoidX1 = 0, AvoidX2 = 1920 };
        var pc = new Pet(Anims(), 10);
        pc.Call(1300, pf); Run(pc, pf, 2);
        pc.X = 1300;
        for (int i = 0; i < 30 * 20; i++) { pc.Hush(); pc.Update(1 / 30.0, pf); }
        Check(pc.X > 1920 - 34 * 1.5 - 20 && pc.State == PetState.Sit, "boş yer yoksa en yakın köşede oturur " + pc.X + " " + pc.State);
        double cMin = 1e9, cMax = -1e9;
        for (int i = 0; i < 30 * 600; i++) { pc.Update(1 / 30.0, pf); cMin = Math.Min(cMin, pc.X); cMax = Math.Max(cMax, pc.X); }
        Check(cMax - cMin > 100, "yazma bitince yine dolaşır " + (cMax - cMin));
        var pn = new Pet(Anims(), 9) { Polite = false };
        pn.Call(900, pw); Run(pn, pw, 2);
        bool pnIn = false;
        for (int i = 0; i < 30 * 60; i++) { pn.Hush(); pn.Update(1 / 30.0, pw); pnIn |= pn.X + pHw > 601 && pn.X - pHw < 1399; }
        Check(pnIn, "kapalıyken çekilmez");

        // tür değişince yeni türün animasyonları yüklenir; kediye özel durumdan (kutu) çıkılır
        {
            var sp = new Pet(CatAnims(), 15);
            sp.Call(900, w); Run(sp, w, 2);
            bool inCatOnly = false;
            for (int i = 0; i < 30 * 600 && !inCatOnly; i++)
            {
                sp.Update(1 / 30.0, w);
                inCatOnly = sp.State == PetState.BoxIn || sp.State == PetState.Box || sp.State == PetState.Belly || sp.State == PetState.HeadBump || sp.State == PetState.Carry || sp.State == PetState.Gift;
            }
            Check(inCatOnly, "kedi özel bir duruma geçer");
            var dogAnims = Anims();
            sp.SetAnims(dogAnims, 50, 88);
            Check(dogAnims.ContainsKey(sp.Anim), "tür değişince geçerli animasyona geçer: " + sp.Anim);
            Run(sp, w, 3);
            Check(dogAnims.ContainsKey(sp.Anim), "tür değişimi sonrası yeni türde kalır: " + sp.Anim);
            // yuvarlanma yarıda kesilip göbeği olmayan türe geçilince sonraki yuvarlanma çökmez
            for (int seed = 1; seed <= 20; seed++)
            {
                var bl = new Pet(CatAnims(), seed);
                bl.Call(900, w);
                for (int i = 0; i < 30 * 300 && bl.State != PetState.Roll; i++) bl.Update(1 / 30.0, w);
                bl.Grab(900, w.Floor - 200); bl.SetAnims(dogAnims, 50, 88); bl.Release();
                Run(bl, w, 200);
                Check(dogAnims.ContainsKey(bl.Anim), "yarım yuvarlanmadan sonra köpek: " + bl.Anim);
            }
        }

        Reminders();
        CatPlay();
        Species();
        Roaming();
        Together();
        Console.WriteLine(fails == 0 ? "Tüm testler geçti" : fails + " test başarısız");
        return fails == 0 ? 0 : 1;
    }
}
