// Aura çizimlerinin küçük testleri (Windows'a bağlı değil):
// mcs host/AuraFx.cs tests/AuraTest.cs -out:aura-test.exe && mono aura-test.exe
// Gözle bakmak için: mono aura-test.exe dump <klasör>  (her efekt için koyu ve açık zeminde .ppm yazar; ffmpeg -i x.ppm x.png)
using System;
using System.Diagnostics;
using System.IO;

static class AuraTest
{
    static int fails;
    static void Check(bool ok, string what) { if (!ok) { fails++; Console.WriteLine("BAŞARISIZ: " + what); } }

    static double Level(short[] b) { double s = 0; foreach (short v in b) s += (double)v * v; return Math.Sqrt(s / b.Length); }
    static int Jump(short[] b) { int m = 0; for (int i = 2; i < b.Length; i++) m = Math.Max(m, Math.Abs(b[i] - b[i - 2])); return m; }

    // Döngüler ve karıştırıcı (check.sh depo kökünde çalışır): her efektin sesi var, dikişsiz döner, geçişler yumuşak, susunca biter
    static void Sound()
    {
        Func<string, AdpcmClip> open = delegate(string id) { return new AdpcmClip(File.ReadAllBytes(Path.Combine("prototype/aura/sounds", id + ".wav"))); };
        foreach (string id in AuraEffect.Ids)
        {
            AdpcmClip c = open(id);
            Check(c.Rate == AuraMixer.Rate && c.Frames >= 20 * c.Rate, id + ": ses hızı ya da uzunluğu yanlış");
            var mix = new AuraMixer(); mix.Play(id, c);
            var buf = new short[AuraMixer.Rate * 2 * 2];
            int parts = c.Frames / (AuraMixer.Rate * 2) - 1; double level = 0;      // düzey bütün döngüde ölçülür: kuş ötüşlerinin arası sessizdir
            for (int n = 0; n < parts; n++) { mix.Fill(buf, 1); level += Level(buf) / parts; }
            int usual = Jump(buf);
            Check(level > 300 && level < 6000, id + ": ses düzeyi aykırı (" + level + ")");
            var seam = new short[AuraMixer.Rate * 2 * 4]; mix.Fill(seam, 1);     // döngünün sonu ve başı
            Check(Jump(seam) < Math.Max(usual * 6, 9000), id + ": döngü dikişi duyuluyor (" + usual + " / " + Jump(seam) + ")");
        }
        var m = new AuraMixer(); var one = new short[AuraMixer.Rate * 2];
        AdpcmClip snow = open("snow"), rain = open("rain"), pop = open("pop");
        m.Play("snow", snow); m.Fill(one, 0.5);
        Check(Math.Abs((int)one[0]) < 50, "ses birden başlıyor");
        for (int i = 0; i < 3; i++) { m.Play("rain", rain); m.Fill(one, 0.5); }
        m.Play("snow", snow); m.Fill(one, 0.5); m.Play("rain", rain);            // yarıda geri dönülünce ses yığılmaz
        for (int i = 0; i < 3; i++) m.Fill(one, 0.5);
        m.Shot(pop, 0.8, -1);
        for (int i = 0; i < 3; i++) { m.Play(null, null); m.Fill(one, 0.5); }
        Check(m.Silent && Level(one) == 0, "ses susmuyor");
        m.Shot(pop, 0.8, -1); m.Fill(one, 1);
        int left = 0, right = 0;
        for (int i = 0; i < one.Length; i += 2) { left = Math.Max(left, Math.Abs((int)one[i])); right = Math.Max(right, Math.Abs((int)one[i + 1])); }
        Check(left > 1500 && right == 0 && m.Silent, "köpük sesi yok ya da bitmiyor (" + left + ", " + right + ")");
        bool threw = false; try { new AdpcmClip(new byte[60]); } catch (InvalidDataException) { threw = true; } Check(threw, "bozuk wav kabul edildi");
        // imleçle patlayan köpük duyulur
        var fx = AuraEffect.Create("bubbles"); var q = new AuraCanvas(640, 360) { Floor = 342 }; int heard = 0;
        for (int f = 0; f < 900; f++) { q.MouseX = f % 30 * 21; q.MouseY = 60 + f / 30 * 9 % 260; q.MouseVX = 600; q.Clear(); fx.Draw(q, 5 + f / 30.0, 3, f); heard += fx.Pops; fx.Pops = 0; }
        Check(heard > 5 && heard < 400, "köpük patlamaları duyulmuyor (" + heard + ")");
        Console.WriteLine("ses: tamam, patlama " + heard);
    }

    static int Painted(AuraCanvas q)
    {
        int n = 0;
        foreach (int p in q.Buf) if (p != 0) n++;
        return n;
    }

    // k: tampon katsayısı (varsayılan 1: hızlı, düşük çözünürlüklü deneme)
    static AuraCanvas Frame(string id, double t, int level, int w, int h, int frame, int k = 1)
    {
        var fx = AuraEffect.Create(id);
        var q = new AuraCanvas(w, h, k);
        q.Outline = fx.Outlined;
        if (h == 360) q.Floor = 342;                    // görev çubuğu ~54 ekran pikseli
        fx.Draw(q, t, level, frame);
        return q;
    }

    // Gerçek görünüm: 640x360 mantıksal tuval 1920x1080 ekrana (Hi efektler tam çözünürlükte, kuzey ışıkları büyütülerek)
    static AuraCanvas Screen(string id, double t, int level)
    {
        bool hi = AuraEffect.Create(id).Hi;
        var q = Frame(id, t, level, 640, 360, 0, hi ? 3 : 1);
        if (hi) return q;
        var big = new AuraCanvas(1920, 1080);
        new AuraUpscaler().Run(q, 3, big.Buf);
        return big;
    }

    static void Dump(string dir, string name, AuraCanvas q, int bg)
    {
        var b = new byte[q.PW * q.PH * 3];
        for (int i = 0; i < q.Buf.Length; i++)
        {
            int p = q.Buf[i], a = (p >> 24) & 255;
            int r = (p >> 16) & 255, g = (p >> 8) & 255, bl = p & 255;
            int br = (bg >> 16) & 255, bgc = (bg >> 8) & 255, bb = bg & 255;
            // UpdateLayeredWindow: önceden çarpılmış kaynak + arka * (1 - alfa)
            b[i * 3] = (byte)Math.Min(255, r + br * (255 - a) / 255);
            b[i * 3 + 1] = (byte)Math.Min(255, g + bgc * (255 - a) / 255);
            b[i * 3 + 2] = (byte)Math.Min(255, bl + bb * (255 - a) / 255);
        }
        using (var f = File.Create(Path.Combine(dir, name + ".ppm")))
        {
            var head = System.Text.Encoding.ASCII.GetBytes("P6\n" + q.PW + " " + q.PH + "\n255\n");
            f.Write(head, 0, head.Length);
            f.Write(b, 0, b.Length);
        }
    }

    static int Main(string[] args)
    {
        if (args.Length >= 2 && args[0] == "dump")
        {
            Directory.CreateDirectory(args[1]);
            foreach (string id in AuraEffect.Ids)
                for (int lv = 1; lv <= 3; lv++)
                {
                    double t = id == "meteors" ? 1.45 : id == "birds" ? 5.5 : 4.3;   // kayan yıldız ve sürü karede görünsün
                    Dump(args[1], id + "-" + lv + "-dark", Screen(id, t, lv), 0x1a2a40);
                    Dump(args[1], id + "-" + lv + "-light", Screen(id, t, lv), 0xe8e8ee);
                }
            return 0;
        }

        foreach (string id in AuraEffect.Ids)
        {
            // sürekli çizilir, çökmez; her seviyede bir şey vardır, seviye arttıkça daha çok piksel
            int last = 0;
            for (int lv = 1; lv <= 3; lv++)
            {
                int n = Painted(Frame(id, 3.7, lv, 320, 180, 0));
                Check(n > 0, id + " seviye " + lv + " boş");
                Check(n >= last, id + " seviye " + lv + " bir önceki seviyeden seyrek (" + n + " < " + last + ")");
                last = n;
            }
            // farklı ekran oranları ve çok küçük / çok büyük tuvaller
            foreach (int[] sz in new[] { new[] { 427, 240 }, new[] { 640, 180 }, new[] { 180, 320 }, new[] { 48, 32 }, new[] { 480, 270 } })
                Check(Painted(Frame(id, 9.1, 2, sz[0], sz[1], 1)) >= 0, id + " " + sz[0] + "x" + sz[1]);
            // aynı zaman aynı kare; zamanın ilerlemesi kareyi değiştirir
            var a = Frame(id, 5.0, 3, 320, 180, 0);
            var b = Frame(id, 5.0, 3, 320, 180, 0);
            Check(Painted(a) == Painted(b), id + " aynı zamanda aynı kareyi vermedi");
            var c = Frame(id, 5.2, 3, 320, 180, 0);
            bool differ = false;
            for (int i = 0; i < a.Buf.Length && !differ; i++) differ = a.Buf[i] != c.Buf[i];
            Check(differ, id + " zaman ilerleyince değişmedi");
            // sonsuza yakın zamanda da sağlam kalır (döngü kendi süresine göre mod alır)
            Check(Painted(Frame(id, 86400.0 * 30, 3, 320, 180, 0)) > 0, id + " çok büyük zamanda boş");
        }

        // döngü: bir süre sonra aynı kare (aurora ve kuyruklar hariç hepsi tam süre döngüsüdür)
        foreach (string id in new[] { "snow", "rain", "leaves", "blossom", "fireflies", "dandelion", "meteors", "butterflies" })
        {
            double d = id == "butterflies" ? 48 : id == "snow" ? 18 : id == "fireflies" ? 12 : id == "rain" ? 8 : id == "leaves" ? 22 : id == "dandelion" ? 16 : id == "meteors" ? 30 : 10;
            var x = Frame(id, 2.5, 3, 320, 180, 0);
            var y = Frame(id, 2.5 + d / (id == "fireflies" || id == "meteors" || id == "butterflies" ? 1 : 0.63), 3, 320, 180, 0);
            int diff = 0;
            for (int i = 0; i < x.Buf.Length; i++) if (x.Buf[i] != y.Buf[i]) diff++;
            Check(diff <= 8, id + " döngü başa dönmüyor (" + diff + " piksel farklı)");
        }

        // zemin: görev çubuğunun üstü. Efektler zeminin altına (çubuğun üstüne) çizmez; yağmur, yaprak ve kar zeminde birikir
        foreach (string id in new[] { "rain", "leaves", "blossom", "aurora", "dandelion", "meteors", "birds", "butterflies", "bubbles", "jellyfish", "raindrops", "balloons" })
        {
            var q = new AuraCanvas(640, 360) { Floor = 300 };
            var fx = AuraEffect.Create(id);
            int below = 0;
            for (int f = 0; f < 90; f++) { q.Clear(); fx.Draw(q, 1 + f * 0.2, 3, f); for (int y = 305; y < 360; y++) for (int x = 0; x < 640; x++) if ((q.Buf[y * 640 + x] >> 24) != 0) below++; }
            Check(below == 0, id + " zeminin altına çizdi (" + below + " piksel)");
        }
        // yatan parçacıklar kımıldamaz: bitişik iki karede zemin şeridi neredeyse aynıdır
        foreach (string id in new[] { "leaves", "blossom", "snow", "dandelion" })
        {
            var fx = AuraEffect.Create(id);
            var a = new AuraCanvas(640, 360) { Floor = 300 };
            var b = new AuraCanvas(640, 360) { Floor = 300 };
            int diff = 0, on = 0;
            for (int f = 0; f < 40; f++)
            {
                a.Clear(); b.Clear();
                fx.Draw(a, 5 + f * 0.7, 3, 0); fx.Draw(b, 5 + f * 0.7 + 0.034, 3, 0);
                for (int y = 299; y < 301; y++) for (int x = 0; x < 640; x++) { int i = y * 640 + x; if (a.Buf[i] != 0) on++; if (Math.Abs(((a.Buf[i] >> 24) & 255) - ((b.Buf[i] >> 24) & 255)) > 40) diff++; }
            }
            Check(on > 0 && diff < on * 0.33, id + " zeminde kayıyor (" + diff + "/" + on + ")");
        }
        // seviye hafiften yoğuna geçerken zemin bir anda dolmaz: geçişten hemen sonra zemin şeridi kabaca aynı, sonra yavaşça artar
        foreach (string id in new[] { "snow", "leaves", "blossom", "rain", "dandelion" })
        {
            var fx = AuraEffect.Create(id);
            var q = new AuraCanvas(640, 360) { Floor = 300 };
            double T = 0;
            Func<int, int, int> strip = delegate(int lv, int frames)
            {
                int tot = 0;
                for (int f = 0; f < frames; f++)
                {
                    q.Clear(); T += 1 / 30.0;
                    fx.Draw(q, T, lv, f);
                    if (f == frames - 1) for (int y = 292; y < 301; y++) for (int x = 0; x < 640; x++) if (q.Buf[y * 640 + x] != 0) tot++;
                }
                return tot;
            };
            strip(1, 30 * 120);                         // hafif seviyede iki dakika
            int before = strip(1, 2), right = strip(3, 2), later = strip(3, 30 * 120);
            Check(right <= before * 1.5 + 20, id + " seviye geçişinde zemin bir anda doldu (" + before + " -> " + right + ")");
            Check(later > before, id + " yoğun seviyede zemin dolmadı (" + before + " -> " + later + ")");
        }
        // kedi zeminde yürüyünce yatan yapraklar/çiçekler dağılır: zemin şeridindeki toplam piksel azalır
        foreach (string id in new[] { "leaves", "blossom", "snow", "dandelion" })
        {
            int[] tot = new int[2];
            for (int cat = 0; cat < 2; cat++)
            {
                var fx = AuraEffect.Create(id);
                var q = new AuraCanvas(640, 360) { Floor = 300 };
                for (int f = 0; f < 600; f++)
                {
                    q.Clear();
                    q.CatMoving = cat == 1; q.CatX = 320; q.CatR = 400;
                    fx.Draw(q, 1 + f / 30.0, 3, f);
                    if (f >= 300) for (int y = 290; y < 301; y++) for (int x = 0; x < 640; x++) if (q.Buf[y * 640 + x] != 0) tot[cat]++;
                }
            }
            Check(tot[0] > 0 && tot[1] < tot[0] * 0.8, id + " zemin şeridi: kedisiz " + tot[0] + ", kedili " + tot[1]);
        }

        // göçmen kuşlar: sürü ekranı baştan sona geçip çıkar, arada gök boş kalır
        {
            var fx = AuraEffect.Create("birds");
            var q = new AuraCanvas(320, 180);
            int full = 0, empty = 0;
            for (double T = 0; T < 180; T += 1) { q.Clear(); fx.Draw(q, T, 1, 0); if (Painted(q) > 0) full++; else empty++; }
            Check(full > 40 && empty > 40, "birds ara sıra geçmiyor (dolu " + full + " sn, boş " + empty + " sn)");
        }

        // büyütme (düşük çözünürlüklü efektler): çift doğrusal yumuşatma — merkez tam parlak, kenarlar ara tonda
        {
            var q = new AuraCanvas(8, 6);
            q.Buf[3 * 8 + 4] = unchecked((int)0xFFFFFFFF);
            var dst = new int[24 * 18];
            new AuraUpscaler().Run(q, 3, dst);
            int lit = 0;
            foreach (int p in dst) if (p != 0) lit++;
            int center = dst[(3 * 3 + 1) * 24 + 4 * 3 + 1];
            int edge = dst[(3 * 3 + 1) * 24 + 4 * 3];
            int ea = (edge >> 24) & 255;
            Check(center == unchecked((int)0xFFFFFFFF) && ea > 0 && ea < 255 && lit > 9 && lit <= 25,
                "çift doğrusal büyütme bekleneni vermedi (lit=" + lit + ", edgeA=" + ea + ")");
        }
        // aurora iki karede bir çizer; aradaki kare "aynı" der ve tuvale dokunmaz, yoğunluk ya da zemin değişince beklemez
        {
            var q = new AuraCanvas(320, 180); q.Floor = 170;
            var fx = new AuroraFx();
            fx.Draw(q, 4, 2, 0); bool first = !fx.Same && Painted(q) > 0;
            q.Clear(); fx.Draw(q, 4.03, 2, 1); bool skip = fx.Same && Painted(q) == 0;
            fx.Draw(q, 4.03, 3, 1); bool level = !fx.Same && Painted(q) > 0;
            q.Floor = 160; fx.Draw(q, 4.03, 3, 1); bool floor = !fx.Same;
            fx.Draw(q, 4.06, 3, 2);
            Check(first && skip && level && floor && !fx.Same, "aurora kare atlaması yanlış (" + first + " " + skip + " " + level + " " + floor + ")");
        }
        // tam çözünürlüklü çizim: K = 3 tamponda her efekt bir şey çizer, boyut K katıdır
        foreach (string id in AuraEffect.Ids)
        {
            var q = Frame(id, 3.7, 2, 160, 90, 0, AuraEffect.Create(id).Hi ? 3 : 1);
            Check(q.PW == 160 * q.K && q.Buf.Length == q.PW * q.PH && Painted(q) > 0, id + " K=" + q.K + " tamponu boş ya da yanlış boyutta");
        }
        // kuzey ışıkları üst gökyüzünde kalır (görev çubuğu üstünde yapay alt şerit yok)
        {
            var q = Frame("aurora", 4.3, 3, 640, 360, 0);
            int low = 0;
            for (int y = 260; y < 360; y++) for (int x = 0; x < 640; x++) if (((q.Buf[y * 640 + x] >> 24) & 255) > 0) low++;
            Check(low == 0, "aurora alt şeride taşmış (" + low + " piksel)");
        }
        // kar birikmesi: pencere üstünde zamanla birikir, taşınınca takip eder, hızlı sallanınca dökülür, imleç/kedi oyuk açar, kapanınca kalkar
        {
            var fx = AuraEffect.Create("snow");
            var q = new AuraCanvas(640, 360) { Floor = 342 };
            q.Ledges.Add(new AuraLedge(42, 120, 360, 140, 120));
            for (int f = 0; f < 450; f++) { q.Clear(); fx.Draw(q, f / 30.0, 2, f); }   // 15 sn birikim
            Func<int, int, int, int, int> countOpaque = delegate(int x0, int x1, int y0, int y1)
            {
                int n = 0;
                for (int y = y0; y <= y1; y++) for (int x = x0; x < x1; x++) if (((q.Buf[y * 640 + x] >> 24) & 255) > 150) n++;
                return n;
            };
            int onTop = countOpaque(130, 350, 135, 140);
            Check(onTop > 250, "pencere üstünde kar birikmedi (" + onTop + " piksel)");
            // pencere yavaşça taşınınca birikim yeni yere geçer
            q.Ledges.Clear();
            q.Ledges.Add(new AuraLedge(42, 121, 361, 140, 121));
            q.Clear(); fx.Draw(q, 450 / 30.0, 2, 450);
            int movedTop = countOpaque(131, 351, 135, 140);
            Check(movedTop > 250, "pencere taşınınca kar takip etmedi (" + movedTop + " piksel)");
            // pencere hızla sallanınca üstündeki kar dökülüp azalır
            for (int f = 451; f < 471; f++)
            {
                double ox = 121 + ((f & 1) == 0 ? 18 : -18);
                q.Ledges.Clear();
                q.Ledges.Add(new AuraLedge(42, ox, ox + 240, 140, ox));
                q.Clear(); fx.Draw(q, f / 30.0, 2, f);
            }
            int afterShake = countOpaque(120, 340, 135, 140);
            Check(afterShake < onTop * 0.7, "pencere sallanınca kar dökülmedi (" + onTop + " -> " + afterShake + ")");
            // görev çubuğu birikimi + kedi ayak izi + imleç geçişi: görev çubuğunun altına taşmaz
            int floorBefore = countOpaque(200, 260, 332, 342);
            q.CatMoving = true; q.CatR = 12; q.CatY = 342;
            for (int f = 471; f < 495; f++) { q.CatX = 205 + (f - 471) * 2.2; q.Clear(); fx.Draw(q, f / 30.0, 2, f); }
            q.CatMoving = false;
            q.MouseX = 320; q.MouseY = 340; q.MouseVX = 300; q.MouseVY = 0;
            for (int f = 495; f < 501; f++) { q.Clear(); fx.Draw(q, f / 30.0, 2, f); }
            q.MouseX = double.NaN;
            int belowFloor = 0;
            for (int y = 347; y < 360; y++) for (int x = 0; x < 640; x++) if ((q.Buf[y * 640 + x] >> 24) != 0) belowFloor++;
            Check(floorBefore > 150 && belowFloor == 0, "görev çubuğu birikimi/alt sınırı hatalı (floor=" + floorBefore + ", below=" + belowFloor + ")");
            // pencere küçültülünce / kapanınca (Ledges boş) üstünde kar kalmaz
            q.Ledges.Clear();
            q.Clear(); fx.Draw(q, 501 / 30.0, 2, 501);
            int afterClose = countOpaque(120, 340, 135, 140);
            Check(afterClose < 40, "pencere kapanınca kar silinmedi (" + afterClose + " piksel)");
            // bölünmüş pencere (iki görünür parça, aynı Id): ikinci parçada da kar birikir
            var fxSplit = AuraEffect.Create("snow");
            var qs = new AuraCanvas(640, 360) { Floor = 342, SnowDepth = 3 };
            qs.Ledges.Add(new AuraLedge(99, 60, 180, 140, 60));
            qs.Ledges.Add(new AuraLedge(99, 300, 440, 140, 60));
            for (int f = 0; f < 450; f++) { qs.Clear(); fxSplit.Draw(qs, f / 30.0, 2, f); }
            int seg2 = 0;
            for (int y = 134; y <= 140; y++) for (int x = 310; x < 430; x++) if (((qs.Buf[y * 640 + x] >> 24) & 255) > 150) seg2++;
            Check(seg2 > 180, "bölünmüş pencerenin ikinci parçasında kar birikmedi (" + seg2 + " piksel)");
            // SnowDepth=3 (Bol), SnowDepth=1'den (Az) belirgin biçimde daha kalın birikir; SnowDrift=false birikimi kapatır
            var fxLow = AuraEffect.Create("snow");
            var ql = new AuraCanvas(640, 360) { Floor = 342, SnowDepth = 1 };
            ql.Ledges.Add(new AuraLedge(99, 300, 440, 140, 60));
            for (int f = 0; f < 450; f++) { ql.Clear(); fxLow.Draw(ql, f / 30.0, 2, f); }
            int lowSeg = 0;
            for (int y = 134; y <= 140; y++) for (int x = 310; x < 430; x++) if (((ql.Buf[y * 640 + x] >> 24) & 255) > 150) lowSeg++;
            Check(seg2 > lowSeg * 1.4, "Bol birikme Az birikmeden kalın değil (" + lowSeg + " vs " + seg2 + ")");
            Check(lowSeg * 2 <= onTop * 120 / 220.0, "Az birikme Orta'nın yarısından fazla (" + lowSeg + " / " + onTop + ")");
            qs.SnowDrift = false; qs.Clear(); fxSplit.Draw(qs, 451 / 30.0, 2, 451);
            int offSeg = 0;
            for (int y = 134; y <= 140; y++) for (int x = 310; x < 430; x++) if (((qs.Buf[y * 640 + x] >> 24) & 255) > 150) offSeg++;
            Check(offSeg < 30, "Kar birikmesi kapatılınca yığın silinmedi (" + offSeg + " piksel)");
            // görev çubuğu pencere örtmesi: pencerenin örttüğü yatay aralıkta görev çubuğu karı çizilmez, açıkta kalan yerde birikir
            var fxBlk = AuraEffect.Create("snow");
            var qb = new AuraCanvas(640, 360) { Floor = 342, SnowDepth = 3 };
            qb.FloorBlocks.Add(200); qb.FloorBlocks.Add(480);
            for (int f = 0; f < 450; f++) { qb.Clear(); fxBlk.Draw(qb, f / 30.0, 2, f); }
            int exposedFloor = 0, blockedFloor = 0;
            for (int y = 334; y <= 342; y++)
            {
                for (int x = 20; x < 180; x++) if (((qb.Buf[y * 640 + x] >> 24) & 255) > 150) exposedFloor++;
                for (int x = 220; x < 460; x++) if (((qb.Buf[y * 640 + x] >> 24) & 255) > 150) blockedFloor++;
            }
            Check(exposedFloor > 300 && blockedFloor < exposedFloor * 0.08, "görev çubuğu pencere örtmesi çalışmadı (açık=" + exposedFloor + ", örtülü=" + blockedFloor + ")");
            // normal pencere sürüklemesi: kar hızla incelir ve eski konumun altından hem sol hem sağ tarafa toz toz dökülür
            var fxDrag = AuraEffect.Create("snow");
            var qd = new AuraCanvas(640, 360) { Floor = 342, SnowDepth = 3 };
            qd.Ledges.Add(new AuraLedge(77, 100, 380, 120, 100));
            for (int f = 0; f < 450; f++) { qd.Clear(); fxDrag.Draw(qd, f / 30.0, 1, f); }
            int dragBefore = 0;
            for (int y = 112; y <= 120; y++) for (int x = 110; x < 370; x++) if (((qd.Buf[y * 640 + x] >> 24) & 255) > 150) dragBefore++;
            int shedLeft = 0, shedRight = 0;
            for (int f = 450; f < 464; f++)
            {
                double nx = 100 + (f - 449) * 3.5, ny = 120 + (f - 449) * 1.2;
                qd.Ledges.Clear();
                qd.Ledges.Add(new AuraLedge(77, nx, nx + 280, ny, nx));
                qd.Clear(); fxDrag.Draw(qd, f / 30.0, 1, f);
                if (f >= 456)
                {
                    for (int y = 126; y <= 170; y++)
                    {
                        for (int x = 100; x < 240; x++) if (((qd.Buf[y * 640 + x] >> 24) & 255) > 35) shedLeft++;
                        for (int x = 240; x < 410; x++) if (((qd.Buf[y * 640 + x] >> 24) & 255) > 35) shedRight++;
                    }
                }
            }
            int dragAfter = 0;
            double endX = 100 + 14 * 3.5, endY = 120 + 14 * 1.2;
            for (int y = (int)endY - 8; y <= (int)endY; y++)
                for (int x = (int)endX + 10; x < (int)endX + 270; x++)
                    if (((qd.Buf[y * 640 + x] >> 24) & 255) > 150) dragAfter++;
            Check(dragAfter < dragBefore * 0.45 && shedLeft > 120 && shedRight > 120,
                "normal sürüklemede kar toz dökülmedi (before=" + dragBefore + ", after=" + dragAfter + ", L=" + shedLeft + ", R=" + shedRight + ")");
            // pencere kapanınca / küçültülünce kar aniden yok olmak yerine aşağıya toz toz dökülür
            var fxClose = AuraEffect.Create("snow");
            var qc = new AuraCanvas(640, 360) { Floor = 342, SnowDepth = 3 };
            qc.Ledges.Add(new AuraLedge(88, 140, 420, 130, 140));
            for (int f = 0; f < 450; f++) { qc.Clear(); fxClose.Draw(qc, f / 30.0, 1, f); }
            qc.Ledges.Clear();
            int closeFall = 0;
            for (int f = 450; f < 458; f++)
            {
                qc.Clear(); fxClose.Draw(qc, f / 30.0, 1, f);
                if (f >= 453)
                    for (int y = 135; y <= 175; y++)
                        for (int x = 140; x < 420; x++) if (((qc.Buf[y * 640 + x] >> 24) & 255) > 35) closeFall++;
            }
            Check(closeFall > 120, "pencere kapanınca kar aşağı toz dökülmedi (" + closeFall + " piksel)");
            // pencere daraltılıp sonra tekrar genişletilince eski bayat kar anında geri ışınlanmaz
            var fxRes = AuraEffect.Create("snow");
            var qr = new AuraCanvas(640, 360) { Floor = 342, SnowDepth = 3 };
            qr.Ledges.Add(new AuraLedge(55, 100, 380, 140, 100));
            for (int f = 0; f < 450; f++) { qr.Clear(); fxRes.Draw(qr, f / 30.0, 2, f); }
            qr.Ledges.Clear(); qr.Ledges.Add(new AuraLedge(55, 100, 220, 140, 100));
            for (int f = 450; f < 660; f++) { qr.Clear(); fxRes.Draw(qr, f / 30.0, 2, f); }   // 7 sn daraltılmış
            qr.Ledges.Clear(); qr.Ledges.Add(new AuraLedge(55, 100, 380, 140, 100));
            qr.Clear(); fxRes.Draw(qr, 660 / 30.0, 2, 660);
            int staleRight = 0;
            for (int y = 134; y <= 140; y++) for (int x = 240; x < 360; x++) if (((qr.Buf[y * 640 + x] >> 24) & 255) > 150) staleRight++;
            Check(staleRight < 25, "daraltılıp genişletilen pencerede bayat kar ışınlandı (" + staleRight + " piksel)");
            // pencere yukarı itilince de kar dökülür
            var fxUp = AuraEffect.Create("snow");
            var qu = new AuraCanvas(640, 360) { Floor = 342, SnowDepth = 3 };
            qu.Ledges.Add(new AuraLedge(66, 120, 380, 200, 120));
            for (int f = 0; f < 450; f++) { qu.Clear(); fxUp.Draw(qu, f / 30.0, 1, f); }
            int upBefore = 0;
            for (int y = 192; y <= 200; y++) for (int x = 130; x < 370; x++) if (((qu.Buf[y * 640 + x] >> 24) & 255) > 150) upBefore++;
            for (int f = 450; f < 462; f++)
            {
                double ny = 200 - (f - 449) * 3.5;
                qu.Ledges.Clear(); qu.Ledges.Add(new AuraLedge(66, 120, 380, ny, 120));
                qu.Clear(); fxUp.Draw(qu, f / 30.0, 1, f);
            }
            int upAfter = 0;
            for (int y = 150; y <= 159; y++) for (int x = 130; x < 370; x++) if (((qu.Buf[y * 640 + x] >> 24) & 255) > 150) upAfter++;
            Check(upAfter < upBefore * 0.5, "pencere yukarı itilince kar dökülmedi (before=" + upBefore + ", after=" + upAfter + ")");
        }

        // eliptik su halkası (Ring): merkez boş, halka çevresi boyalı ve simetrik
        {
            var qr = new AuraCanvas(64, 48, 3);
            qr.Ring(32, 24, 8, 2.4, 0.3, 0xffffff, 0.8);
            int centerA = (qr.Buf[(24 * 3) * qr.PW + (32 * 3)] >> 24) & 255;
            int leftA = (qr.Buf[(24 * 3) * qr.PW + (24 * 3)] >> 24) & 255;
            int rightA = (qr.Buf[(24 * 3) * qr.PW + (40 * 3 - 1)] >> 24) & 255;
            Check(centerA == 0 && leftA > 40 && Math.Abs(leftA - rightA) <= 2, "Ring halka simetrisi/merkezi hatalı (c=" + centerA + ", L=" + leftA + ", R=" + rightA + ")");
        }
        // yıldız kayması sönüş sürekliliği: meteor sönme anında (age == dur) iyonizasyon izi aniden parlayıp sıçramaz
        {
            var fxM = AuraEffect.Create("meteors");
            var q0 = new AuraCanvas(320, 180) { Floor = 171 };
            var q1 = new AuraCanvas(320, 180) { Floor = 171 };
            var qp = new AuraCanvas(320, 180) { Floor = 171 };
            const double Dm = 30;
            bool okPop = true;
            for (int i = 0; i < 36; i++)
            {
                double ts = (i + AuraMath.Rand(91, i, 10) * 1.6) / 36 * Dm;
                double dur = 0.32 + AuraMath.Rand(91, i, 11) * 0.6;
                double tBurn = AuraMath.Wrap(ts + dur - 4.76, Dm);
                qp.Clear(); q0.Clear(); q1.Clear();
                fxM.Draw(qp, tBurn - 0.012, 3, 0);        // aynı anda parlayan başka meteor varsa onun artışı sıçrama sayılmaz
                fxM.Draw(q0, tBurn - 0.004, 3, 0);
                fxM.Draw(q1, tBurn + 0.004, 3, 0);
                long sump = 0, sum0 = 0, sum1 = 0;
                for (int p = 0; p < q0.Buf.Length; p++) { sump += (qp.Buf[p] >> 24) & 255; sum0 += (q0.Buf[p] >> 24) & 255; sum1 += (q1.Buf[p] >> 24) & 255; }
                if (sum1 > sum0 + 400 + 2 * Math.Max(0, sum0 - sump)) { okPop = false; break; }
            }
            Check(okPop, "meteors sönüş anında iyonizasyon izi sıçrama yaptı");
        }
        // kuzey ışıkları dikey süreklilik: alt etekten yukarıya ani basamak (çizgi kopması) olmaz
        {
            var qa = Frame("aurora", 4.3, 3, 640, 360, 0);
            int maxStep = 0;
            for (int x = 40; x < 600; x += 8)
                for (int y = 10; y < 220; y++)
                {
                    int a0 = (qa.Buf[y * 640 + x] >> 24) & 255, a1 = (qa.Buf[(y + 1) * 640 + x] >> 24) & 255;
                    int d = Math.Abs(a1 - a0);
                    if (d > maxStep) maxStep = d;
                }
            Check(maxStep < 70, "aurora dikey profilde sert basamak var (maxStep=" + maxStep + ")");
        }

        // sabun köpüğü imleç değince patlar: yavaş ve hızlı geçişte, yalnız imlecin yolundakiler; bir daha geri gelmez
        foreach (double step in new[] { 4.0, 160.0 })
        {
            AuraEffect fa = AuraEffect.Create("bubbles"), fb = AuraEffect.Create("bubbles");
            AuraCanvas a = new AuraCanvas(640, 360) { Floor = 342 }, b = new AuraCanvas(640, 360) { Floor = 342 };
            double t = 40;
            for (double y = 20; y < 340; y += 6)        // ekranın sol yarısını satır satır tarar
                for (double x = 0; x <= 320; x += step)
                {
                    t += 0.0005; b.MouseX = x; b.MouseY = y; b.MouseVX = x == 0 ? 0 : 900;
                    a.Clear(); b.Clear(); fa.Draw(a, t, 3, 0); fb.Draw(b, t, 3, 0);
                }
            b.MouseX = b.MouseY = double.NaN;
            t += 0.6; a.Clear(); b.Clear(); fa.Draw(a, t, 3, 0); fb.Draw(b, t, 3, 0);
            int leftA = 0, leftB = 0, right = 0;
            for (int i = 0; i < a.Buf.Length; i++)
            {
                int cx = i % 640;
                if (cx < 300) { if (a.Buf[i] != 0) leftA++; if (b.Buf[i] != 0) leftB++; }
                else if (cx > 350 && a.Buf[i] != b.Buf[i]) right++;
            }
            int popped = leftA - leftB;
            Check(leftA > 500 && popped > leftA * 0.9 && right == 0, "köpükler imleçle patlamıyor (adım " + step + ": sol " + leftA + " -> " + leftB + ", sağda fark " + right + ")");
        }

        // köpükler döngü başa dönerken (30 / 0.63 sn) yer değiştirmez: bitişik iki kare neredeyse aynıdır
        {
            var fx = AuraEffect.Create("bubbles");
            AuraCanvas a = new AuraCanvas(640, 360) { Floor = 342 }, b = new AuraCanvas(640, 360) { Floor = 342 };
            fx.Draw(a, 30 / 0.63 - 0.001, 3, 0); fx.Draw(b, 30 / 0.63 + 0.001, 3, 0);
            int on = 0, diff = 0;
            for (int i = 0; i < a.Buf.Length; i++) { if (a.Buf[i] != 0) on++; if (Math.Abs(((a.Buf[i] >> 24) & 255) - ((b.Buf[i] >> 24) & 255)) > 40) diff++; }
            Check(on > 500 && diff < on * 0.02, "köpükler döngü başında sıçrıyor (" + diff + "/" + on + ")");
        }

        // denizanaları imleçten kaçar: imlecin çevresi boşalır, imleçsiz sahnede ise dolu kalır
        {
            Func<bool, int> close = delegate(bool mouse)
            {
                var fx = AuraEffect.Create("jellyfish");
                var q = new AuraCanvas(640, 360) { Floor = 342 };
                double sx = 0, sy = 0; int on = 0;
                for (int f = 0; f < 90; f++)
                {
                    q.Clear(); fx.Draw(q, 5 + f / 30.0, 1, f);
                    if (f > 0) continue;
                    // ilk karede en solda duran şemsiyenin yakınına git
                    int n = 0;
                    for (int i = 0; i < q.Buf.Length; i++) if (((q.Buf[i] >> 24) & 255) > 25 && i % 640 < 320) { sx += i % 640; sy += i / 640; n++; }
                    sx /= n; sy /= n;
                    if (mouse) { q.MouseX = sx; q.MouseY = sy; }
                }
                for (int i = 0; i < q.Buf.Length; i++) { double dx = i % 640 - sx, dy = i / 640 - sy; if (dx * dx + dy * dy < 35 * 35 && ((q.Buf[i] >> 24) & 255) > 25) on++; }
                return on;
            };
            int calm = close(false), scared = close(true);
            Check(calm > 100 && scared < calm * 0.6, "denizanaları imleçten kaçmıyor (" + calm + " -> " + scared + ")");
            Console.WriteLine("denizanası: " + calm + " -> " + scared);
        }

        // denizanaları uzun sürede ekrandan kaçıp gitmez: 12 dakika boyunca her dakika sahnede yeterince şemsiye vardır
        {
            var fx = AuraEffect.Create("jellyfish");
            var q = new AuraCanvas(640, 360) { Floor = 342 };
            int least = int.MaxValue;
            for (int f = 0; f <= 20 * 60 * 12; f++)
            {
                q.Clear(); fx.Draw(q, 5 + f * 0.05, 1, f);
                if (f % 1200 == 0) least = Math.Min(least, Painted(q));
            }
            Console.WriteLine("denizanası 12 dk, en az: " + least);
            Check(least > 1500, "denizanaları ekrandan çıkıp dönmüyor (en az " + least + " piksel)");
        }

        // camdaki damlalar: imlecin geçtiği şerit silinir, başka yer etkilenmez; uzun sürede ne kurur ne taşar
        {
            var fx = AuraEffect.Create("raindrops");
            var q = new AuraCanvas(640, 360) { Floor = 342 };
            double t = 3;
            Func<int, int, int> rows = delegate(int y0, int y1) { int n = 0; for (int y = y0; y < y1; y++) for (int x = 40; x < 600; x++) if (q.Buf[y * 640 + x] != 0) n++; return n; };
            fx.Draw(q, t, 3, 0);
            int strip = rows(176, 185), rest = rows(20, 120);
            for (int f = 0; f <= 20; f++) { q.MouseX = 20 + f * 30; q.MouseY = 180; q.MouseVX = f == 0 ? 0 : 900; q.Clear(); fx.Draw(q, t += 1 / 30.0, 3, f); }
            Check(strip > 100 && rows(176, 185) < strip * 0.35 && rows(20, 120) > rest * 0.7, "damlalar imleçle silinmiyor (şerit " + strip + " -> " + rows(176, 185) + ")");
            // küçük tuvalde 4 dakika: miktar dengede kalır, seviye azalınca fazlası kurur
            fx = AuraEffect.Create("raindrops"); q = new AuraCanvas(320, 180) { Floor = 170 };
            Func<int, int, double> mean = delegate(int lv, int frames) { double sum = 0; for (int f = 0; f < frames; f++) { q.Clear(); fx.Draw(q, t += 0.05, lv, f); if (f >= frames - 100) sum += Painted(q) / 100.0; } return sum; };
            double first = mean(3, 100), later = mean(3, 4800), less = mean(1, 1200);
            Check(later > first * 0.5 && later < first * 2, "camdaki damla miktarı dengede kalmıyor (" + first + " -> " + later + ")");
            Check(less < later * 0.6, "seviye azalınca damlalar azalmıyor (" + later + " -> " + less + ")");
            Console.WriteLine("damlalar: " + (int)first + " -> " + (int)later + " -> " + (int)less);
        }

        Sound();

        // süre: 640x360 tuvalde kare başına ortalama (yoğun)
        foreach (string id in AuraEffect.Ids)
        {
            var fx = AuraEffect.Create(id);
            var q = new AuraCanvas(640, 360, fx.Hi ? 3 : 1);
            q.Outline = fx.Outlined;
            var sw = Stopwatch.StartNew();
            const int N = 60;
            for (int f = 0; f < N; f++) { q.Clear(); fx.Draw(q, f / 30.0, 3, f); }
            Console.WriteLine(id.PadRight(10) + (sw.Elapsed.TotalMilliseconds / N).ToString("0.00") + " ms/kare (yoğun)");
        }

        Console.WriteLine(fails == 0 ? "Tamam" : fails + " başarısız");
        return fails == 0 ? 0 : 1;
    }
}
