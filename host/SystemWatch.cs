using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.Runtime.InteropServices;
using System.Text;

// Flowers'ın kaynak kullanımı: bu süreç ve başlattığı WebView2 alt süreçleri (çizimi asıl onlar yapar).
// CPU = süreçlerin CPU süresi artışı / (aralık × mantıksal işlemci); RAM = çalışma kümesi (MB); GPU = "GPU Engine" sayaçlarında motor türlerinin en yükseği. Alınamayan -1.
class ResourceMonitor
{
    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Auto)]
    struct PROCESSENTRY32
    {
        public uint dwSize, cntUsage, th32ProcessID;
        public UIntPtr th32DefaultHeapID;
        public uint th32ModuleID, cntThreads, th32ParentProcessID;
        public int pcPriClassBase;
        public uint dwFlags;
        [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 260)] public string szExeFile;
    }
    [DllImport("kernel32.dll", SetLastError = true)] static extern IntPtr CreateToolhelp32Snapshot(uint flags, uint pid);
    [DllImport("kernel32.dll", CharSet = CharSet.Auto)] static extern bool Process32First(IntPtr snap, ref PROCESSENTRY32 e);
    [DllImport("kernel32.dll", CharSet = CharSet.Auto)] static extern bool Process32Next(IntPtr snap, ref PROCESSENTRY32 e);
    [DllImport("kernel32.dll")] static extern bool CloseHandle(IntPtr h);

    public double Cpu = -1, Ram = -1, Gpu = -1;
    public bool OwnOnly;     // yalnız ana program süreci (canlı: WebView2 alt süreçleri sayılmaz)
    readonly Dictionary<int, TimeSpan> lastCpu = new Dictionary<int, TimeSpan>();
    readonly Dictionary<string, PerformanceCounter> gpuCounters = new Dictionary<string, PerformanceCounter>();
    DateTime lastTime = DateTime.MinValue;
    int gpuFails;
    bool gpuOff;

    internal static List<int> FamilyPids()
    {
        var parent = new Dictionary<int, int>();
        IntPtr snap = CreateToolhelp32Snapshot(2, 0);          // TH32CS_SNAPPROCESS
        if (snap != new IntPtr(-1))
        {
            try
            {
                var e = new PROCESSENTRY32();
                e.dwSize = (uint)Marshal.SizeOf(typeof(PROCESSENTRY32));
                if (Process32First(snap, ref e))
                    do { parent[(int)e.th32ProcessID] = (int)e.th32ParentProcessID; } while (Process32Next(snap, ref e));
            }
            finally { CloseHandle(snap); }
        }
        var family = new List<int>();
        family.Add(Process.GetCurrentProcess().Id);
        bool grew = true;
        while (grew)
        {
            grew = false;
            foreach (var kv in parent)
                if (!family.Contains(kv.Key) && family.Contains(kv.Value)) { family.Add(kv.Key); grew = true; }
        }
        return family;
    }

    public void Sample()
    {
        List<int> pids = OwnOnly ? new List<int> { Process.GetCurrentProcess().Id } : FamilyPids();
        DateTime now = DateTime.UtcNow;
        double cpuMs = 0, ram = 0;
        var seen = new Dictionary<int, TimeSpan>();
        foreach (int pid in pids)
        {
            try
            {
                using (Process p = Process.GetProcessById(pid))
                {
                    TimeSpan t = p.TotalProcessorTime, prev;
                    seen[pid] = t;
                    if (lastCpu.TryGetValue(pid, out prev)) cpuMs += (t - prev).TotalMilliseconds;
                    ram += p.WorkingSet64;
                }
            }
            catch { }       // süreç az önce kapandı
        }
        if (lastTime != DateTime.MinValue)
        {
            double wall = (now - lastTime).TotalMilliseconds * Environment.ProcessorCount;
            Cpu = wall > 0 ? Math.Min(100, cpuMs / wall * 100) : 0;
        }
        lastTime = now;
        lastCpu.Clear();
        foreach (var kv in seen) lastCpu[kv.Key] = kv.Value;
        Ram = ram / 1048576.0;
        Gpu = SampleGpu(pids);
    }

    double SampleGpu(List<int> pids)
    {
        if (gpuOff) return -1;
        try
        {
            string[] names = new PerformanceCounterCategory("GPU Engine").GetInstanceNames();
            var live = new Dictionary<string, bool>();
            var byType = new Dictionary<string, double>();
            foreach (string n in names)
            {
                if (!n.StartsWith("pid_")) continue;           // pid_1234_luid_0x..._phys_0_eng_0_engtype_3D
                int us = n.IndexOf('_', 4), pid;
                if (us < 0 || !int.TryParse(n.Substring(4, us - 4), out pid) || !pids.Contains(pid)) continue;
                live[n] = true;
                PerformanceCounter c;
                if (!gpuCounters.TryGetValue(n, out c))
                {
                    c = new PerformanceCounter("GPU Engine", "Utilization Percentage", n, true);
                    gpuCounters[n] = c;
                    c.NextValue();                              // ilk okuma anlamsızdır
                    continue;
                }
                int et = n.LastIndexOf("engtype_");
                string type = et >= 0 ? n.Substring(et) : "";
                double sum;
                byType.TryGetValue(type, out sum);
                byType[type] = sum + c.NextValue();
            }
            var stale = new List<string>();
            foreach (string k in gpuCounters.Keys) if (!live.ContainsKey(k)) stale.Add(k);
            foreach (string k in stale) { try { gpuCounters[k].Dispose(); } catch { } gpuCounters.Remove(k); }
            double max = 0;
            foreach (double v in byType.Values) if (v > max) max = v;
            gpuFails = 0;
            return Math.Min(100, max);
        }
        catch (Exception ex)
        {
            if (++gpuFails >= 3) { gpuOff = true; Log.Write("GPU kullanımı alınamıyor: " + ex.Message); }
            return -1;
        }
    }
}

// Birkaç pencere birlikte masaüstünü örtüyor mu (tek büyük pencere, yan yana iki pencere, odakta olmayan büyütülmüş pencere)
static class Occlusion
{
    static readonly int Own = Process.GetCurrentProcess().Id;

    static Occlusion()                                  // küçük öz denetim: bozulursa günlükte görünür
    {
        var area = new Rectangle(0, 0, 1000, 600);
        var full = new Rectangle(0, 0, 1000, 600);
        var left = new Rectangle(0, 0, 498, 600);
        var right = new Rectangle(502, 0, 498, 600);
        if (!FullCover(area, full) || !Covered(area, new List<Rectangle> { left, right }) || Covered(area, new List<Rectangle> { left }) || Covered(area, new List<Rectangle>()))
            Log.Write("Öz denetim başarısız: pencere örtme hesabı");
    }

    static bool FullCover(Rectangle area, Rectangle w)
    {
        return w.Left <= area.Left + 8 && w.Top <= area.Top + 8 && w.Right >= area.Right - 8 && w.Bottom >= area.Bottom - 8;
    }

    // Alan 24 px aralıklı noktalarla taranır; pencereler 8 px geniş sayılır (aralarındaki ince boşluk görünür sayılmasın)
    static bool Covered(Rectangle area, List<Rectangle> windows)
    {
        if (windows.Count == 0) return false;
        foreach (Rectangle w in windows) if (FullCover(area, w)) return true;
        for (int y = area.Top + 12; y < area.Bottom; y += 24)
            for (int x = area.Left + 12; x < area.Right; x += 24)
            {
                bool hit = false;
                foreach (Rectangle w in windows)
                    if (x >= w.Left - 8 && x < w.Right + 8 && y >= w.Top - 8 && y < w.Bottom + 8) { hit = true; break; }
                if (!hit) return false;
            }
        return true;
    }

    // Örtülüyse neden metni (yalnız pencere sınıfları; başlık okunmaz), değilse null. Programın kendi pencereleri sayılmaz
    // shortcut: katmanlı ve etkinleşmeyen pencereler (kaplama araçları) opak olsa da sayılmaz; böyle bir uygulamada duraklamıyorsa saydamlık değeri okunur
    public static string Find(Rectangle area)
    {
        var windows = new List<Rectangle>();
        var names = new List<string>();
        string fullName = null;
        Native.EnumWindows(delegate(IntPtr h, IntPtr l)
        {
            string c = Native.ClassOf(h);
            // Sıralama üstten alta: masaüstünün altında kalan pencere görünmez ("masaüstünü göster" onu öne alır)
            if ((c == "Progman" || c == "WorkerW") && Native.FindWindowEx(h, IntPtr.Zero, "SHELLDLL_DefView", null) != IntPtr.Zero) return false;
            if (!Native.IsWindowVisible(h) || Native.IsIconic(h)) return true;
            if ((Native.GetWindowLong(h, Native.GWL_EXSTYLE) & (Native.WS_EX_LAYERED | Native.WS_EX_TRANSPARENT | Native.WS_EX_TOOLWINDOW | Native.WS_EX_NOACTIVATE)) != 0) return true;
            uint pid;
            Native.GetWindowThreadProcessId(h, out pid);
            if (pid == Own || Native.IsCloaked(h)) return true;
            Native.RECT r;
            if (Native.IsDesktopOrTaskbar(c) || Native.DwmGetWindowAttribute(h, 9 /* DWMWA_EXTENDED_FRAME_BOUNDS: gölgesiz çerçeve */, out r, 16) != 0) return true;
            Rectangle rect = Rectangle.FromLTRB(r.Left, r.Top, r.Right, r.Bottom);
            if (!rect.IntersectsWith(area)) return true;
            if (FullCover(area, rect)) { fullName = c; return false; }
            windows.Add(rect);
            if (!names.Contains(c)) names.Add(c);
            return true;
        }, IntPtr.Zero);
        if (fullName != null) return "pencereler masaüstünü örtüyor (" + fullName + ")";
        return Covered(area, windows) ? "pencereler masaüstünü örtüyor (" + string.Join(", ", names.ToArray()) + ")" : null;
    }
}

// Simge dikdörtgenleri masaüstü ListView'ine süreçler arası mesajla okunur (simge + yazı, fiziksel piksel, ekran koordinatı)
class IconReader : IDisposable
{
    IntPtr listView, proc, mem;

    static IntPtr FindListView()
    {
        IntPtr defView = IntPtr.Zero;
        IntPtr progman = Native.FindWindow("Progman", null);
        if (progman != IntPtr.Zero) defView = Native.FindWindowEx(progman, IntPtr.Zero, "SHELLDLL_DefView", null);
        if (defView == IntPtr.Zero)
        {
            Native.EnumWindows(delegate(IntPtr h, IntPtr l)
            {
                IntPtr d = Native.FindWindowEx(h, IntPtr.Zero, "SHELLDLL_DefView", null);
                if (d != IntPtr.Zero) { defView = d; return false; }
                return true;
            }, IntPtr.Zero);
        }
        return defView == IntPtr.Zero ? IntPtr.Zero : Native.FindWindowEx(defView, IntPtr.Zero, "SysListView32", null);
    }

    bool Open()
    {
        Close();
        listView = FindListView();
        if (listView == IntPtr.Zero) return false;
        uint pid;
        Native.GetWindowThreadProcessId(listView, out pid);
        proc = Native.OpenProcess(0x0008 | 0x0010 | 0x0020, false, pid);   // VM_OPERATION | VM_READ | VM_WRITE
        if (proc == IntPtr.Zero) return false;
        mem = Native.VirtualAllocEx(proc, IntPtr.Zero, new IntPtr(64), 0x1000 | 0x2000, 0x04);
        return mem != IntPtr.Zero;
    }

    public List<Native.RECT> Read(out bool visible)
    {
        visible = false;
        if (listView == IntPtr.Zero || mem == IntPtr.Zero || !Native.IsWindow(listView)) { if (!Open()) return null; }
        visible = Native.IsWindowVisible(listView);
        var result = new List<Native.RECT>();
        if (!visible) return result;                   // kullanıcı masaüstü simgelerini gizlemiş
        IntPtr res;
        if (!Ask(0x1004 /* LVM_GETITEMCOUNT */, IntPtr.Zero, IntPtr.Zero, out res)) { Close(); return null; }
        int count = (int)res;
        var origin = new Native.POINT();
        Native.ClientToScreen(listView, ref origin);
        for (int i = 0; i < count; i++)
        {
            var r = new Native.RECT();                 // Left = LVIR_BOUNDS (0): simge + yazı
            IntPtr n;
            if (!Native.WriteProcessMemory(proc, mem, ref r, 16, out n)) { Close(); return null; }
            // Zaman aşımında mem serbest bırakılmaz: Explorer geç işlerse dikdörtgeni hâlâ bize ait bloğa yazar
            if (!Ask(0x100E /* LVM_GETITEMRECT */, new IntPtr(i), mem, out res)) return null;
            if (!Native.ReadProcessMemory(proc, mem, out r, 16, out n)) { Close(); return null; }
            r.Left += origin.X; r.Right += origin.X; r.Top += origin.Y; r.Bottom += origin.Y;
            result.Add(r);
        }
        return result;
    }

    // Explorer takılırsa arayüz iş parçacığı beklemesin: 200 ms içinde yanıt yoksa ya da pencere takılmışsa başarısız
    bool Ask(uint msg, IntPtr w, IntPtr l, out IntPtr res)
    {
        return Native.SendMessageTimeout(listView, msg, w, l, 0x2 /* SMTO_ABORTIFHUNG */, 200, out res) != IntPtr.Zero;
    }

    void Close()
    {
        if (mem != IntPtr.Zero && proc != IntPtr.Zero) Native.VirtualFreeEx(proc, mem, IntPtr.Zero, 0x8000);
        if (proc != IntPtr.Zero) Native.CloseHandle(proc);
        mem = proc = IntPtr.Zero;
    }

    public void Dispose() { Close(); }
}
