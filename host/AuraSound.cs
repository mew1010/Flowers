// Aura'nın sesleri: her efektin kendi dikişsiz döngüsü (prototype/aura/sounds/<efekt>.wav) ve patlayan köpüğün "pıt"ı.
// Çözme ve karıştırma AuraFx.cs'teki AuraMixer'dadır (Linux'ta denenir); burada yalnız Windows'un waveOut çıkışı var.
// Döngüler studio/aura-sounds.py ile gerçek kayıtlardan üretilir.
// Ses kapalıyken, Aura duraklamışken ya da başka bir uygulama ses çalarken aygıt da iş parçacığı da açık tutulmaz.

using System;
using System.IO;
using System.Runtime.InteropServices;
using System.Threading;

// waveOut çıkışı: kendi arka plan iş parçacığında dört küçük tampon döner; susunca aygıtı bırakır
sealed class AuraSound : IDisposable
{
    readonly string dir;
    readonly object gate = new object();
    readonly AutoResetEvent wake = new AutoResetEvent(false);
    string want;                                        // çalınacak efekt (null: sus)
    double volume;
    int pops; double popPan;
    Thread thread;
    bool closing;
    string lastError;
    DateTime retryAt = DateTime.MinValue;               // aygıt açılamadıysa (ses kartı yok) 10 sn sonra yeniden

    public AuraSound(string dir) { this.dir = dir; }

    // id null ya da ses 0 ise yumuşakça susar
    public void Set(string id, double vol)
    {
        lock (gate)
        {
            want = vol > 0 ? id : null;
            if (vol > 0) volume = vol;
            if (want != null && thread == null && !closing && DateTime.UtcNow >= retryAt)
            {
                thread = new Thread(Run) { IsBackground = true, Name = "Aura sesi", Priority = ThreadPriority.AboveNormal };
                thread.Start();
            }
        }
        wake.Set();
    }
    public void Pop(int count, double pan) { lock (gate) { if (thread != null && want != null) { pops = Math.Min(4, pops + count); popPan = pan; } } }

    AdpcmClip Load(string id)
    {
        try { return new AdpcmClip(File.ReadAllBytes(Path.Combine(dir, id + ".wav"))); }
        catch (Exception ex) { Log.Write("Aura sesi okunamadı (" + id + "): " + ex.Message); return null; }
    }

    void Run()
    {
        const int Count = 4, Frames = AuraMixer.Rate / 20;   // 4 x 50 ms
        IntPtr dev = IntPtr.Zero, heads = IntPtr.Zero, mem = IntPtr.Zero;
        int headSize = Marshal.SizeOf(typeof(WAVEHDR)), bytes = Frames * 4;
        try
        {
            var fmt = new WAVEFORMATEX { Tag = 1, Channels = 2, Rate = AuraMixer.Rate, BytesPerSec = AuraMixer.Rate * 4, Align = 4, Bits = 16 };
            int err = waveOutOpen(out dev, -1 /* varsayılan aygıt */, ref fmt, wake.SafeWaitHandle.DangerousGetHandle(), IntPtr.Zero, 0x50000 /* CALLBACK_EVENT */);
            if (err != 0) { dev = IntPtr.Zero; throw new InvalidOperationException("waveOutOpen " + err); }
            heads = Marshal.AllocHGlobal(headSize * Count); mem = Marshal.AllocHGlobal(bytes * Count);
            for (int i = 0; i < Count; i++)
            {
                var h = new WAVEHDR { Data = mem + i * bytes, Length = bytes };
                Marshal.StructureToPtr(h, heads + i * headSize, false);
                err = waveOutPrepareHeader(dev, heads + i * headSize, headSize);
                if (err != 0) throw new InvalidOperationException("waveOutPrepareHeader " + err);
            }
            var mix = new AuraMixer(); var buf = new short[Frames * 2];
            AdpcmClip clip = null, pop = null; string loaded = null; bool[] queued = new bool[Count];
            int flagsAt = (int)Marshal.OffsetOf(typeof(WAVEHDR), "Flags"), quiet = 0;
            while (true)
            {
                string id; double vol; int shots; double pan;
                lock (gate) { if (closing) break; id = want; vol = volume; shots = pops; pan = popPan; pops = 0; }
                if (id != loaded && id != null) { clip = Load(id); loaded = id; }
                mix.Play(id, id == null ? null : clip);
                if (shots > 0) { if (pop == null) pop = Load("pop"); for (int k = 0; k < shots; k++) mix.Shot(pop, 0.8, pan); }
                for (int i = 0; i < Count; i++)
                {
                    if (queued[i] && (Marshal.ReadInt32(heads + i * headSize, flagsAt) & 1 /* WHDR_DONE */) == 0) continue;
                    mix.Fill(buf, vol);
                    Marshal.Copy(buf, 0, mem + i * bytes, buf.Length);
                    err = waveOutWrite(dev, heads + i * headSize, headSize);
                    if (err != 0) throw new InvalidOperationException("waveOutWrite " + err);   // aygıt çıkarıldı
                    queued[i] = true;
                    quiet = mix.Silent ? quiet + 1 : 0;
                }
                if (quiet > Count)                      // sönme bitti: aygıtı bırak; o sırada yeniden istendiyse sürdür
                    lock (gate) if (want == null) { thread = null; break; }
                wake.WaitOne(200);
            }
        }
        catch (Exception ex)
        {
            if (ex.Message != lastError) Log.Write("Aura sesi çalınamadı: " + (lastError = ex.Message));   // aygıt yokken 10 sn'de bir aynı satır yazılmasın
            lock (gate) { retryAt = DateTime.UtcNow.AddSeconds(10); thread = null; }
        }
        finally
        {
            if (dev != IntPtr.Zero)
            {
                waveOutReset(dev);
                if (heads != IntPtr.Zero) for (int i = 0; i < Count; i++) waveOutUnprepareHeader(dev, heads + i * headSize, headSize);
                waveOutClose(dev);
            }
            if (heads != IntPtr.Zero) Marshal.FreeHGlobal(heads);
            if (mem != IntPtr.Zero) Marshal.FreeHGlobal(mem);
        }
    }

    public void Dispose()
    {
        Thread t;
        lock (gate) { closing = true; t = thread; }
        wake.Set();
        if (t != null) t.Join(1000);
    }

    [StructLayout(LayoutKind.Sequential, Pack = 2)]
    struct WAVEFORMATEX { public short Tag, Channels; public int Rate, BytesPerSec; public short Align, Bits, Extra; }
    [StructLayout(LayoutKind.Sequential)]
    struct WAVEHDR { public IntPtr Data; public int Length, Recorded; public IntPtr User; public int Flags, Loops; public IntPtr Next, Reserved; }
    [DllImport("winmm.dll")] static extern int waveOutOpen(out IntPtr dev, int id, ref WAVEFORMATEX fmt, IntPtr callback, IntPtr instance, int flags);
    [DllImport("winmm.dll")] static extern int waveOutPrepareHeader(IntPtr dev, IntPtr head, int size);
    [DllImport("winmm.dll")] static extern int waveOutUnprepareHeader(IntPtr dev, IntPtr head, int size);
    [DllImport("winmm.dll")] static extern int waveOutWrite(IntPtr dev, IntPtr head, int size);
    [DllImport("winmm.dll")] static extern int waveOutReset(IntPtr dev);
    [DllImport("winmm.dll")] static extern int waveOutClose(IntPtr dev);
}
