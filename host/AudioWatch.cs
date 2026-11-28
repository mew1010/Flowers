using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Runtime.InteropServices;

// Karar: son 4 örneğin 3'ü sesliyse sus (kısa bildirim sesi susturmaz), 5 sn kesintisiz sessizlikten sonra geri aç
class AudioGate
{
    int history;                                        // son 4 örnek, her biri bir bit
    DateTime lastHeard;
    bool ducked;

    public bool Step(bool heard, DateTime now)
    {
        history = ((history << 1) | (heard ? 1 : 0)) & 15;
        if (heard) lastHeard = now;
        int loud = (history & 1) + (history >> 1 & 1) + (history >> 2 & 1) + (history >> 3 & 1);
        if (loud >= 3) ducked = true;
        else if ((now - lastHeard).TotalSeconds >= 5) ducked = false;
        return ducked;
    }

    public void Reset() { history = 0; ducked = false; }
}

// Başka bir uygulama ses çalıyor mu? Windows Core Audio: varsayılan çıkış aygıtındaki oturumların anlık tepe düzeyi.
// Hangi uygulama olduğu saklanmaz ve günlüğe yazılmaz.
// shortcut: yalnız varsayılan çıkış aygıtı; ses başka aygıta yönlendirildiyse algılanmaz, gerekirse bütün etkin aygıtlar gezilir
// shortcut: arayüz iş parçacığında örneklenir (birkaç ms); ses hizmeti takılırsa arka plana alınmalı
class AudioWatch
{
    readonly Dictionary<int, bool> mine = new Dictionary<int, bool>();   // süreç bizim mi (10 sn'lik önbellek)
    DateTime forgetAt = DateTime.MinValue;
    bool failed;

    public bool OtherPlaying()
    {
        var used = new List<object>();
        try
        {
            var devices = (IMMDeviceEnumerator)new MMDeviceEnumeratorCom();
            used.Add(devices);
            IMMDevice device;
            devices.GetDefaultAudioEndpoint(0 /* çıkış */, 1 /* çoklu ortam */, out device);
            used.Add(device);
            Guid iid = typeof(IAudioSessionManager2).GUID;
            object manager;
            device.Activate(ref iid, 23 /* CLSCTX_ALL */, IntPtr.Zero, out manager);
            used.Add(manager);
            IAudioSessionEnumerator sessions;
            ((IAudioSessionManager2)manager).GetSessionEnumerator(out sessions);
            used.Add(sessions);
            int count;
            sessions.GetCount(out count);
            bool playing = false;
            for (int i = 0; i < count && !playing; i++)
            {
                object session;
                sessions.GetSession(i, out session);
                used.Add(session);
                var control = (IAudioSessionControl2)session;
                int state;
                control.GetState(out state);
                if (state != 1 /* etkin */ || control.IsSystemSoundsSession() == 0 /* S_OK: sistem sesleri */) continue;
                float peak;
                ((IAudioMeterInformation)session).GetPeakValue(out peak);
                uint pid;
                playing = peak > 0.001f && control.GetProcessId(out pid) >= 0 && !Mine((int)pid);
            }
            failed = false;
            return playing;
        }
        catch (Exception ex)                            // ses aygıtı yok ya da ses hizmeti yeniden başlıyor: "ses yok"
        {
            if (!failed) Log.Write("Sesler dinlenemedi: " + ex.Message);
            failed = true;
            return false;
        }
        finally
        {
            for (int i = used.Count - 1; i >= 0; i--) Marshal.ReleaseComObject(used[i]);
        }
    }

    // Kendi sesimiz WebView2 alt sürecinden çıkar; programın açtırdığı bir tarayıcı ise "başka" sayılır
    bool Mine(int pid)
    {
        if (DateTime.UtcNow >= forgetAt) { mine.Clear(); forgetAt = DateTime.UtcNow.AddSeconds(10); }
        bool own;
        if (mine.TryGetValue(pid, out own)) return own;
        own = false;
        if (ResourceMonitor.FamilyPids().Contains(pid))
        {
            try
            {
                using (Process p = Process.GetProcessById(pid))
                    own = pid == Process.GetCurrentProcess().Id || p.ProcessName.Equals("msedgewebview2", StringComparison.OrdinalIgnoreCase);
            }
            catch (ArgumentException) { }               // süreç az önce kapandı
        }
        mine[pid] = own;
        return own;
    }
}

// ---- Core Audio arayüzleri: yöntem sırası Windows'taki sırayla aynı olmalı; çağrılmayanlar yalnız yer tutar ----
[ComImport, Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")]
class MMDeviceEnumeratorCom { }

[ComImport, Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IMMDeviceEnumerator
{
    void EnumAudioEndpoints();
    void GetDefaultAudioEndpoint(int dataFlow, int role, out IMMDevice device);
}

[ComImport, Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IMMDevice
{
    void Activate(ref Guid iid, int clsCtx, IntPtr args, [MarshalAs(UnmanagedType.IUnknown)] out object instance);
}

[ComImport, Guid("77AA99A0-1BD6-484F-8BC7-2C654C9A9B6F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IAudioSessionManager2
{
    void GetAudioSessionControl();
    void GetSimpleAudioVolume();
    void GetSessionEnumerator(out IAudioSessionEnumerator sessions);
}

[ComImport, Guid("E2F5BB11-0570-40CA-ACDD-3AA01277DEE8"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IAudioSessionEnumerator
{
    void GetCount(out int count);
    void GetSession(int index, [MarshalAs(UnmanagedType.IUnknown)] out object session);
}

[ComImport, Guid("BFB7FF88-7239-4FC9-8FA2-07C950BE9C6D"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IAudioSessionControl2
{
    void GetState(out int state);
    void GetDisplayName();
    void SetDisplayName();
    void GetIconPath();
    void SetIconPath();
    void GetGroupingParam();
    void SetGroupingParam();
    void RegisterAudioSessionNotification();
    void UnregisterAudioSessionNotification();
    void GetSessionIdentifier();
    void GetSessionInstanceIdentifier();
    [PreserveSig] int GetProcessId(out uint pid);
    [PreserveSig] int IsSystemSoundsSession();
}

[ComImport, Guid("C02216F6-8C67-4B5B-9D00-D008E73E0064"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IAudioMeterInformation
{
    void GetPeakValue(out float peak);
}
