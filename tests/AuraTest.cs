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

    static int Painted(AuraCanvas q)
    {
        int n = 0;
        foreach (int p in q.Buf) if (p != 0) n++;
        return n;
    }

    static AuraCanvas Frame(string id, double t, int level, int w, int h, int frame)
    {
        var q = new AuraCanvas(w, h);
        if (h == 360) q.Floor = 342;                    // görev çubuğu ~54 ekran pikseli
        AuraEffect.Create(id).Draw(q, t, level, frame);
        return q;
    }

    static void Dump(string dir, string name, AuraCanvas q, bool outline, int bg)
    {
        if (outline) q.Edge(0x10203a, 0.55);
        var b = new byte[q.W * q.H * 3];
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
            var head = System.Text.Encoding.ASCII.GetBytes("P6\n" + q.W + " " + q.H + "\n255\n");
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
                    var q = Frame(id, 4.3, lv, 640, 360, 0);
                    bool outl = AuraEffect.Create(id).Outlined;
                    Dump(args[1], id + "-" + lv + "-dark", q, outl, 0x1a2a40);
                    q = Frame(id, 4.3, lv, 640, 360, 0);
                    Dump(args[1], id + "-" + lv + "-light", q, outl, 0xe8e8ee);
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
        foreach (string id in new[] { "snow", "rain", "leaves", "blossom", "fireflies" })
        {
            double d = id == "snow" || id == "fireflies" ? 12 : id == "rain" ? 8 : 10;
            var x = Frame(id, 2.5, 3, 320, 180, 0);
            var y = Frame(id, 2.5 + d / (id == "fireflies" ? 1 : 0.7), 3, 320, 180, 0);
            int diff = 0;
            for (int i = 0; i < x.Buf.Length; i++) if (x.Buf[i] != y.Buf[i]) diff++;
            Check(diff == 0, id + " döngü başa dönmüyor (" + diff + " piksel farklı)");
        }

        // zemin: görev çubuğunun üstü. Efektler zeminin altına (çubuğun üstüne) çizmez; yağmur, yaprak ve kar zeminde birikir
        foreach (string id in new[] { "rain", "leaves", "blossom", "aurora" })
        {
            var q = new AuraCanvas(640, 360) { Floor = 300 };
            var fx = AuraEffect.Create(id);
            int below = 0;
            for (int f = 0; f < 90; f++) { q.Clear(); fx.Draw(q, 1 + f * 0.2, 3, f); for (int y = 305; y < 360; y++) for (int x = 0; x < 640; x++) if ((q.Buf[y * 640 + x] >> 24) != 0) below++; }
            Check(below == 0, id + " zeminin altına çizdi (" + below + " piksel)");
        }
        // yatan parçacıklar kımıldamaz: bitişik iki karede zemin şeridi neredeyse aynıdır
        foreach (string id in new[] { "leaves", "blossom", "snow" })
        {
            var fx = AuraEffect.Create(id);
            var a = new AuraCanvas(640, 360) { Floor = 300 };
            var b = new AuraCanvas(640, 360) { Floor = 300 };
            int diff = 0, on = 0;
            for (int f = 0; f < 40; f++)
            {
                a.Clear(); b.Clear();
                fx.Draw(a, 5 + f * 0.7, 3, 0); fx.Draw(b, 5 + f * 0.7 + 0.034, 3, 0);
                for (int y = 299; y < 301; y++) for (int x = 0; x < 640; x++) { int i = y * 640 + x; if (a.Buf[i] != 0) on++; if (a.Buf[i] != b.Buf[i]) diff++; }
            }
            Check(on > 0 && diff < on * 0.33, id + " zeminde kayıyor (" + diff + "/" + on + ")");
        }
        // kedi zeminde yürüyünce yatan yapraklar/çiçekler dağılır: zemin şeridindeki toplam piksel azalır
        foreach (string id in new[] { "leaves", "blossom", "snow" })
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

        // süre: 640x360 tuvalde kare başına ortalama (yoğun)
        foreach (string id in AuraEffect.Ids)
        {
            var fx = AuraEffect.Create(id);
            var q = new AuraCanvas(640, 360);
            var sw = Stopwatch.StartNew();
            const int N = 60;
            for (int f = 0; f < N; f++) { q.Clear(); fx.Draw(q, f / 30.0, 3, f); }
            Console.WriteLine(id.PadRight(10) + (sw.Elapsed.TotalMilliseconds / N).ToString("0.00") + " ms/kare (yoğun)");
        }

        Console.WriteLine(fails == 0 ? "Tamam" : fails + " başarısız");
        return fails == 0 ? 0 : 1;
    }
}
