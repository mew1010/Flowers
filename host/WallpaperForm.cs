using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

class WallpaperForm : Form
{
    static readonly List<IntPtr> LiveHandles = new List<IntPtr>();
    static bool cacheCleared;
    static readonly uint OwnPid = (uint)Process.GetCurrentProcess().Id;

    readonly WebView2 web;
    readonly System.Windows.Forms.Timer iconTimer, fgTimer, pointerTimer;
    readonly string pageDir;
    readonly bool isSilent;
    readonly Rectangle screen;
    readonly Rectangle workArea;
    readonly IconReader reader = new IconReader();

    bool pointerOn, lastDown;                           // sayfa imleç konumu istedi ("pointer"); sol tuş önceki durumu
    int lastPx = int.MinValue, lastPy, lastPOn = -1;
    IntPtr parentHwnd, insertAfter;
    string lastIcons = "";
    int lastPause = -1, lastFps = -1;
    string lastSlow;                                    // kare hızı düşüşünün nedeni (pilde / boşta / boş)
    bool coverLow;
    bool shuttingDown, memoryLow, memoryUnsupported;
    DateTime pausedAt;

    public bool Fatal { get; private set; }
    public bool IsSilent { get { return isSilent; } }
    public bool CoverLow { get { return coverLow; } }
    public string LastIcons { get { return lastIcons; } }

    public string ScreenId = "", Theme = "";            // ekranın kimliği (birincilde boş) ve o ekranda oynayan tema
    string page;                                        // seçili temanın sayfası (themes.json "page")
    public Func<string> SettingsJson;                   // sayfa hazır olunca ilk gönderilen ayar iletisi
    public Func<string> HostPause;                      // programın duraklatma nedeni (elle, kilit, kapalı ekran); yoksa null
    public event Action<string> IconsChanged;           // simgeler değişince ayar önizlemesine iletilir
    public event Action<string> SlowChanged;            // kare hızı düşüşü değişince ayar penceresine iletilir
    protected override bool ShowWithoutActivation { get { return true; } }

    public WallpaperForm(string pageDir, string page, Screen targetScreen, Color bgColor, bool silent)
    {
        this.pageDir = pageDir;
        this.page = page;
        this.isSilent = silent;
        this.screen = targetScreen.Bounds;
        this.workArea = targetScreen.WorkingArea;

        FormBorderStyle = FormBorderStyle.None;
        ShowInTaskbar = false;
        StartPosition = FormStartPosition.Manual;
        Location = new Point(-32000, -32000);
        Size = new Size(1, 1);
        BackColor = bgColor;
        Text = "FlowersWindow";

        web = new WebView2();
        web.Dock = DockStyle.Fill;
        web.DefaultBackgroundColor = bgColor;
        web.CreationProperties = WebEnv.Props();
        Controls.Add(web);

        iconTimer = new System.Windows.Forms.Timer();
        iconTimer.Interval = 400;
        iconTimer.Tick += delegate { PollIcons(); };
        fgTimer = new System.Windows.Forms.Timer();
        fgTimer.Interval = 500;
        fgTimer.Tick += delegate { PollForeground(); PostLoad(); };
        pointerTimer = new System.Windows.Forms.Timer();
        pointerTimer.Interval = 33;                     // ~30 Hz; yalnız sayfa isteyince çalışır
        pointerTimer.Tick += delegate { PollPointer(); };
    }

    // İmleç konumu ve sol tık: duvar kâğıdı simgelerin arkasında olduğundan sayfa fare olayı almaz, imleç buradan okunup iletilir.
    // on: imleç masaüstünün üstünde (başka pencerenin üstünde değil); d: sol tuş bu karede basıldı
    void PollPointer()
    {
        if (!pointerOn || web.CoreWebView2 == null || lastPause > 0) return;
        if (!Settings.Interact)
        {
            if (lastPOn == 1) { lastPOn = 0; lastDown = false; Post("{\"t\":\"ptr\",\"x\":0,\"y\":0,\"on\":0,\"d\":0}"); }
            return;
        }
        Native.POINT pt;
        if (!Native.GetCursorPos(out pt)) return;
        bool inside = screen.Contains(pt.X, pt.Y), on = false;
        if (inside)
        {
            IntPtr h = Native.WindowFromPoint(pt);
            if (h != IntPtr.Zero)
            {
                uint pid; Native.GetWindowThreadProcessId(h, out pid);
                string c = Native.ClassOf(h);
                on = pid == OwnPid || c == "SysListView32" || c == "SHELLDLL_DefView" || c == "Progman" || c == "WorkerW";
            }
        }
        bool down = on && (Native.GetAsyncKeyState(0x01) & 0x8000) != 0;
        bool click = down && !lastDown;
        lastDown = down;
        int px = pt.X - screen.X, py = pt.Y - screen.Y, o = on ? 1 : 0;
        if (!click && o == lastPOn && (!on || (Math.Abs(px - lastPx) < 2 && Math.Abs(py - lastPy) < 2))) return;
        lastPx = px; lastPy = py; lastPOn = o;
        Post("{\"t\":\"ptr\",\"x\":" + px + ",\"y\":" + py + ",\"on\":" + o + ",\"d\":" + (click ? 1 : 0) + "}");
    }

    public void Post(string json)
    {
        if (web.CoreWebView2 == null) return;
        try { web.CoreWebView2.PostWebMessageAsString(json); }
        catch (InvalidOperationException ex) { WebDead(ex); }
        catch (COMException ex) { WebDead(ex); }
    }

    // WebView2 çalışma zamanı güncellenir ya da süreci kapanırsa CoreWebView2 null olmaz ama kullanılamaz; her çağrı hata verir
    // (null denetimi yakalamaz). Pencere sistemce yok edilmiş gibi davranılır: kapatılır, HostContext 1 saniye sonra yeniden kurar
    void WebDead(Exception ex)
    {
        if (shuttingDown) return;
        Log.Write("WebView2 kullanılamıyor (güncelleme ya da süreç kapanması), pencere yeniden takılıyor: " + ex.Message);
        Shutdown();
    }
    string PageUrl { get { return "https://app.local/" + page + "?wallpaper=1"; } }

    // Tema değiştirme: yeni sayfa hazır olunca ayarlar ve simgeler yeniden gönderilir
    public void LoadPage(string newPage, Color bgColor)
    {
        page = newPage;
        BackColor = bgColor;
        web.DefaultBackgroundColor = bgColor;
        pointerOn = false; pointerTimer.Stop();         // yeni sayfa isterse yeniden ister
        if (web.CoreWebView2 == null) return;
        try
        {
            // Sayfanın kendisi yönlenince eski sahne yenisinin içinde erir (transition.js); dışarıdan verilen Navigate'te tarayıcı bu geçişi yapmaz
            if (revealed && web.CoreWebView2.Source.StartsWith("https://app.local/")) web.CoreWebView2.ExecuteScriptAsync("location.replace('" + PageUrl + "')");
            else web.CoreWebView2.Navigate(PageUrl);
        }
        catch (InvalidOperationException ex) { WebDead(ex); }
        catch (COMException ex) { WebDead(ex); }
    }

    protected override async void OnShown(EventArgs e)
    {
        base.OnShown(e);
        try
        {
            if (!File.Exists(Path.Combine(pageDir, page)))
            {
                Fail(I18n.T("errNoPage", "path", Path.Combine(pageDir, page)));
                return;
            }
            if (!AttachToDesktop())
            {
                if (everAttached) { Shutdown(); return; }    // Gezgin yeniden kuruluyor: HostContext yeniden dener, program kapanmaz
                Fail(I18n.T("errNoDesktop"));
                return;
            }
            await web.EnsureCoreWebView2Async(null);
            if (shuttingDown || IsDisposed) return;
            var core = web.CoreWebView2;
            core.SetVirtualHostNameToFolderMapping("app.local", pageDir, CoreWebView2HostResourceAccessKind.Allow);
            core.SetVirtualHostNameToFolderMapping("media.local", Videos.Folder(), CoreWebView2HostResourceAccessKind.Allow);   // indirilen videolar
            core.Settings.AreDefaultContextMenusEnabled = false;
            core.Settings.AreDevToolsEnabled = Program.DevMode || InstallProfile.Isolated;
            core.Settings.IsStatusBarEnabled = false;
            core.NavigationCompleted += delegate { Reveal(); };
            // Sayfa süreci çöker ya da donarsa çağrılar hata vermez, duvar kâğıdı boş kalır: pencere yeniden kurulur (olayın içinden değil, sonra)
            core.ProcessFailed += delegate(object sender, CoreWebView2ProcessFailedEventArgs args)
            {
                CoreWebView2ProcessFailedKind kind = args.ProcessFailedKind;
                bool pageGone = kind == CoreWebView2ProcessFailedKind.RenderProcessExited || kind == CoreWebView2ProcessFailedKind.RenderProcessUnresponsive
                    || kind == CoreWebView2ProcessFailedKind.BrowserProcessExited;   // GPU ve yardımcı süreçleri WebView2 kendisi yeniden başlatır
                if (!pageGone || shuttingDown || !IsHandleCreated) return;
                BeginInvoke((Action)delegate { WebDead(new Exception("WebView2 süreci: " + kind)); });
            };
            // Sayfa hazır olunca ("ready") önce ayarlar, sonra simgeler ve duraklatma durumu gönderilir (kıyı çizgisi ayardaki uzaklığa göre hesaplanır)
            core.WebMessageReceived += delegate(object sender, CoreWebView2WebMessageReceivedEventArgs args)
            {
                string msg = null;
                try { msg = args.TryGetWebMessageAsString(); } catch { }
                if (msg == "pointer") { pointerOn = true; lastPOn = -1; pointerTimer.Start(); return; }   // sayfa imleç konumu ister
                if (msg != "ready") return;
                if (SettingsJson != null) core.PostWebMessageAsString(SettingsJson());
                lastIcons = ""; lastLoad = ""; lastPause = -1; lastFps = Settings.WallFps; lastSlow = null; PollIcons(); PollForeground();
                Reveal();
            };
            // Sürüm değiştiğinde önbellek bir kez temizlenir; aynı sürümde her açılışta silinmez
            if (!cacheCleared)
            {
                cacheCleared = true;
                string verPath = Path.Combine(Log.DataDir, "cache.version"), curVer = Application.ProductVersion, prevVer = "";
                try { if (File.Exists(verPath)) prevVer = File.ReadAllText(verPath).Trim(); } catch { }
                if (prevVer != curVer)
                {
                    try
                    {
                        await core.Profile.ClearBrowsingDataAsync(CoreWebView2BrowsingDataKinds.DiskCache);
                        Directory.CreateDirectory(Log.DataDir);
                        File.WriteAllText(verPath, curVer);
                    }
                    catch (Exception ex) { Log.Write("Önbellek temizlenemedi: " + ex.Message); }
                }
            }
            if (shuttingDown || IsDisposed) return;
            core.Navigate(PageUrl);
            iconTimer.Start();
            fgTimer.Start();
            Log.Write("WebView2 hazır: " + core.Environment.BrowserVersionString);
        }
        catch (Exception ex)
        {
            if (shuttingDown || IsDisposed) return;       // açılış sırasında pencere yok edildi: HostContext yeniden dener
            Log.Write("Başlatılamadı: " + ex);
            Fail(I18n.T("errStart", "msg", ex.Message));
        }
    }

    void Fail(string msg)
    {
        Log.Write(msg);
        MessageBox.Show(msg + "\n\n" + I18n.T("errSeeLog", "path", Log.FilePath), "Flowers");
        Fatal = true;
        Shutdown();
    }

    bool revealed;
    void Reveal()
    {
        if (revealed || shuttingDown || IsDisposed || !IsHandleCreated) return;
        revealed = true;
        Native.ShowWindow(Handle, Native.SW_SHOWNA);
        EnsureZOrder();
    }

    // Duvar kâğıdı katmanına takma
    public static string AttachMode = "progman";
    bool raised;
    IntPtr zAnchor;                                     // hemen altında durmamız gereken pencere (simge katmanı)
    IntPtr winEventHook;
    Native.WinEventDelegate winEventProc;               // GC toplamasın diye tutulur

    // Simge katmanını taşıyan üst düzey pencere
    static IntPtr FindIconHost()
    {
        IntPtr host = IntPtr.Zero;
        Native.EnumWindows(delegate(IntPtr h, IntPtr l)
        {
            if (Native.FindWindowEx(h, IntPtr.Zero, "SHELLDLL_DefView", null) != IntPtr.Zero) { host = h; return false; }
            return true;
        }, IntPtr.Zero);
        return host;
    }

    static IntPtr FindClassicWorker()
    {
        IntPtr host = FindIconHost();
        return host != IntPtr.Zero ? Native.FindWindowEx(IntPtr.Zero, host, "WorkerW", null) : IntPtr.Zero;
    }

    // Gezgin'den duvar kâğıdı katmanını iste (yalnız 0xD,1 gönderilir; 0xD,0 yeni katmanı siler), en çok 2 saniye bekle
    static void RequestWorkerW(IntPtr progman, Func<bool> ready)
    {
        IntPtr res;
        Native.SendMessageTimeout(progman, 0x052C, new IntPtr(0xD), new IntPtr(1), 0, 1000, out res);
        for (int i = 0; i < 20 && !ready(); i++) Thread.Sleep(100);
    }

    static bool everAttached;

    // Gezgin masaüstünü kurdu mu (yeniden başlarken birkaç saniye simge katmanı olmaz)
    public static bool DesktopReady()
    {
        return Native.FindWindow("Progman", null) != IntPtr.Zero && FindIconHost() != IntPtr.Zero;
    }

    bool AttachToDesktop()
    {
        IntPtr progman = Native.FindWindow("Progman", null);
        if (progman == IntPtr.Zero) { Log.Write("Progman bulunamadı"); return false; }
        IntPtr defView = Native.FindWindowEx(progman, IntPtr.Zero, "SHELLDLL_DefView", null);
        string mode;
        raised = defView != IntPtr.Zero;

        if (raised)
        {
            if (Native.FindWindowEx(progman, IntPtr.Zero, "WorkerW", null) == IntPtr.Zero)
                RequestWorkerW(progman, delegate { return Native.FindWindowEx(progman, IntPtr.Zero, "WorkerW", null) != IntPtr.Zero; });
            if (AttachMode == "legacy")
            {
                parentHwnd = Native.FindWindowEx(progman, IntPtr.Zero, "WorkerW", null);
                if (parentHwnd == IntPtr.Zero) { Log.Write("WorkerW bulunamadı"); return false; }
                insertAfter = IntPtr.Zero; raised = false; mode = "24H2+ eski yöntem: WorkerW alt penceresi";
            }
            else
            {
                parentHwnd = progman; insertAfter = defView; zAnchor = defView;
                mode = "24H2+: Progman'ın katmanlı alt penceresi, simge katmanının altında";
            }
            if (raised)
            {
                int ex = Native.GetWindowLong(Handle, Native.GWL_EXSTYLE);
                Native.SetWindowLong(Handle, Native.GWL_EXSTYLE, ex | Native.WS_EX_LAYERED);
                Native.SetLayeredWindowAttributes(Handle, 0, 255, Native.LWA_ALPHA);
            }
        }
        else
        {
            IntPtr worker = FindClassicWorker();
            if (worker == IntPtr.Zero)
            {
                RequestWorkerW(progman, delegate { return FindClassicWorker() != IntPtr.Zero; });
                worker = FindClassicWorker();
            }
            if (worker == IntPtr.Zero) { Log.Write("WorkerW / SHELLDLL_DefView bulunamadı"); return false; }
            parentHwnd = worker; insertAfter = IntPtr.Zero; mode = "klasik: üst düzey WorkerW alt penceresi";
        }

        if (!LiveHandles.Contains(Handle)) LiveHandles.Add(Handle);
        int style = Native.GetWindowLong(Handle, Native.GWL_STYLE);
        style = (style & ~(Native.WS_POPUP | Native.WS_CAPTION | Native.WS_THICKFRAME | Native.WS_VISIBLE)) | Native.WS_CHILD;
        Native.SetWindowLong(Handle, Native.GWL_STYLE, style);
        Native.SetParent(Handle, parentHwnd);

        var pt = new Native.POINT { X = screen.X, Y = screen.Y };
        Native.ScreenToClient(parentHwnd, ref pt);
        Native.SetWindowPos(Handle, insertAfter, pt.X, pt.Y, screen.Width, screen.Height,
            Native.SWP_NOACTIVATE | Native.SWP_FRAMECHANGED);
        EnsureZOrder();

        if (raised)
        {
            // Gezgin duvar kâğıdı katmanını kurar / sıralarsa sırayı hemen düzelt (yeni WorkerW'yi üstümüze koyar)
            uint pid;
            Native.GetWindowThreadProcessId(progman, out pid);
            winEventProc = delegate(IntPtr hook, uint ev, IntPtr hwnd, int idObject, int idChild, uint thread, uint time)
            {
                if (idObject == 0 && !shuttingDown && IsHandleCreated) EnsureZOrder();
            };
            winEventHook = Native.SetWinEventHook(0x8000 /* OBJECT_CREATE */, 0x8004 /* OBJECT_REORDER */, IntPtr.Zero,
                winEventProc, pid, 0, 0 /* WINEVENT_OUTOFCONTEXT */);
        }
        everAttached = true;
        Log.Write(string.Format("Takıldı ({0}), ekran {1}", mode, screen));
        return true;
    }

    // Sırayı koru: zAnchor ile Handle arasında yalnızca kardeş duvar kâğıdı pencereleri varsa yer değiştirme (çok ekranda sonsuz döngü olmaz)
    int zFixes;
    void EnsureZOrder()
    {
        if (!raised || zAnchor == IntPtr.Zero || !Native.IsWindow(zAnchor)) return;
        bool fixedAny = false;
        bool needMove = true;
        IntPtr cur = Native.GetWindow(zAnchor, 2 /* GW_HWNDNEXT */);
        for (int steps = 0; cur != IntPtr.Zero && steps < 32; steps++, cur = Native.GetWindow(cur, 2 /* GW_HWNDNEXT */))
        {
            if (cur == Handle) { needMove = false; break; }
            if (!LiveHandles.Contains(cur)) break;
        }
        if (needMove)
        {
            Native.SetWindowPos(Handle, zAnchor, 0, 0, 0, 0, Native.SWP_NOMOVE | Native.SWP_NOSIZE | Native.SWP_NOACTIVATE);
            fixedAny = true;
        }
        if (AttachMode == "progman")
        {
            for (IntPtr w = Native.FindWindowEx(parentHwnd, IntPtr.Zero, "WorkerW", null); w != IntPtr.Zero;
                 w = Native.FindWindowEx(parentHwnd, w, "WorkerW", null))
            {
                if (Native.GetWindow(w, 2) != IntPtr.Zero)   // en altta değil → alta it
                {
                    Native.SetWindowPos(w, new IntPtr(1) /* HWND_BOTTOM */, 0, 0, 0, 0, Native.SWP_NOMOVE | Native.SWP_NOSIZE | Native.SWP_NOACTIVATE);
                    fixedAny = true;
                }
            }
        }
        if (fixedAny && ++zFixes <= 20) Log.Write("Pencere sırası düzeltildi (Gezgin yeniden sıraladı)");
    }

    // Masaüstü simgelerini okuma (duraklatılmışken ve simge verisi zaten gönderilmişken süreçler arası okuma atlanır)
    void PollIcons()
    {
        EnsureZOrder();
        if (web.CoreWebView2 == null) return;
        if (lastPause > 0 && lastIcons != "") return;
        bool visible;
        List<Native.RECT> rects = reader.Read(out visible);
        if (rects == null) return;
        var sb = new StringBuilder();
        sb.Append("{\"t\":\"icons\",\"vis\":").Append(visible ? "true" : "false").Append(",\"r\":[");
        int shown = 0;
        for (int i = 0; i < rects.Count; i++)
        {
            Native.RECT r = rects[i];
            if (r.Right <= screen.Left || r.Left >= screen.Right || r.Bottom <= screen.Top || r.Top >= screen.Bottom) continue;   // başka ekrandaki simge
            if (shown++ > 0) sb.Append(',');
            sb.Append('[').Append(r.Left - screen.X).Append(',').Append(r.Top - screen.Y).Append(',')
              .Append(r.Right - screen.X).Append(',').Append(r.Bottom - screen.Y).Append(']');
        }
        sb.Append("]}");
        string json = sb.ToString();
        if (json == lastIcons) return;
        lastIcons = json;
        if (IconsChanged != null) IconsChanged(json);
        Post(json);
        Log.Write(string.Format("Simgeler değişti: {0} adet, görünür={1}", rects.Count, visible));
    }

    // Masaüstü görünmüyorsa duraklat; kare hızı da burada izlenir
    void PollForeground()
    {
        if (web.CoreWebView2 == null) return;
        int fps = Settings.WallFps;                    // fiş takılınca / çekilince kare hızı değişir
        string slow = Settings.SlowBy ?? "";
        if (fps != lastFps || slow != lastSlow)
        {
            bool fpsChanged = fps != lastFps;
            lastFps = fps; lastSlow = slow;
            if (fpsChanged) Post(Json.Stringify(Json.Obj("t", "settings", "v", Settings.PrefObj(isSilent, coverLow))));
            if (SlowChanged != null) SlowChanged(Settings.SlowMsg());
            Log.Write("Kare hızı: " + fps + (Settings.SlowBy != null ? " (" + Settings.SlowBy + ")" : ""));
            if (shuttingDown) return;                  // gönderim sırasında WebView2 öldüyse pencere kapatıldı
        }
        string held = HostPause != null ? HostPause() : null;
        string why = held ?? FrontCovers() ?? Occlusion.Find(workArea);
        bool cover = why != null && held == null;       // yalnız pencereler örtüyor: görüntü durur, ambiyans sesi sürer
        int p = why == null ? 0 : cover ? 2 : 1;
        bool low = why != null && why != "elle";        // elle duraklatınca kare görünür kalır, kalite düşmez
        if (low != coverLow)
        {
            coverLow = low;
            Post(Json.Stringify(Json.Obj("t", "settings", "v", Settings.PrefObj(isSilent, coverLow))));
            Log.Write("Kalite: " + (coverLow ? 50 : Settings.Res) + (low ? " (tam ekran / gizli)" : ""));
            if (shuttingDown) return;
        }
        if (p != lastPause)
        {
            int prevPause = lastPause;
            lastPause = p;
            pausedAt = DateTime.UtcNow;
            Post("{\"t\":\"pause\",\"v\":" + (why != null ? "true" : "false") + (cover ? ",\"cover\":true" : "") + "}");
            Log.Write(why != null ? "Duraklatıldı: " + why : "Devam ediyor");
            if (shuttingDown) return;
            if (p == 0 && prevPause > 0) PollIcons();
        }
        SetMemoryLow(why != null && (DateTime.UtcNow - pausedAt).TotalSeconds >= 60);
    }

    // Öndeki pencere ekranı kaplıyor ya da büyütülmüşse neden metni
    string FrontCovers()
    {
        IntPtr fg = Native.GetForegroundWindow();
        if (fg == IntPtr.Zero || fg == Handle || !Native.IsWindowVisible(fg) || Native.IsCloaked(fg)) return null;
        string c = Native.ClassOf(fg);
        if (Native.IsDesktopOrTaskbar(c)) return null;
        Native.RECT wr;
        Native.GetWindowRect(fg, out wr);
        bool covers = wr.Left <= screen.Left && wr.Top <= screen.Top && wr.Right >= screen.Right && wr.Bottom >= screen.Bottom;
        int cx = (wr.Left + wr.Right) / 2, cy = (wr.Top + wr.Bottom) / 2;
        return screen.Contains(cx, cy) && (covers || Native.IsZoomed(fg)) ? "ön pencere ekranı kaplıyor (" + c + ")" : null;
    }

    // İnen videoların yüzdesi sayfaya gider ({dosya: yüzde}; değişince). Listeden çıkan dosya indi demektir: sayfa onu yerelden açar
    string lastLoad = "";
    void PostLoad()
    {
        var p = Videos.Progress();
        string json = Json.Stringify(Json.Obj("t", "load", "p", p));
        if (json == lastLoad) return;
        if (p.Count > 0 && (lastLoad == "" || lastLoad.EndsWith("{}}"))) Log.Write("Yükleme yüzdesi sayfaya gidiyor: " + json);
        lastLoad = json;
        Post(json);
    }

    // Uzun duraklamada WebView2'den belleği bırakması istenir. Askıya alınmaz: gizlemek gerekir, ekran yanıp söner
    void SetMemoryLow(bool low)
    {
        if (low == memoryLow || memoryUnsupported) return;
        memoryLow = low;
        try
        {
            web.CoreWebView2.MemoryUsageTargetLevel = low ? CoreWebView2MemoryUsageTargetLevel.Low : CoreWebView2MemoryUsageTargetLevel.Normal;
            Log.Write(low ? "Bellek hedefi düşürüldü" : "Bellek hedefi olağana döndü");
        }
        catch (Exception ex) { memoryUnsupported = true; Log.Write("Bellek hedefi ayarlanamadı: " + ex.Message); }
    }

    // Çıkış: pencereyi sök, Gezgin eski duvar kâğıdını yeniden çizsin
    public void Shutdown()
    {
        if (shuttingDown) return;
        shuttingDown = true;
        iconTimer.Stop(); fgTimer.Stop(); pointerTimer.Stop();
        reader.Dispose();
        IntPtr parent = parentHwnd;
        if (IsHandleCreated) LiveHandles.Remove(Handle);
        try { web.Dispose(); } catch { }
        if (IsHandleCreated) { Native.SetParent(Handle, IntPtr.Zero); Hide(); }
        // duvar kâğıdı ayarına dokunulmaz (slayt / spotlight etkilenmez), yalnız yeniden çizim istenir
        if (parent != IntPtr.Zero && Native.IsWindow(parent))
            Native.RedrawWindow(parent, IntPtr.Zero, IntPtr.Zero, 0x1 | 0x4 | 0x80 | 0x100);
        Close();
    }

    protected override void OnHandleDestroyed(EventArgs e)
    {
        LiveHandles.Remove(Handle);
        if (winEventHook != IntPtr.Zero) { Native.UnhookWinEvent(winEventHook); winEventHook = IntPtr.Zero; }
        iconTimer.Stop(); fgTimer.Stop(); pointerTimer.Stop();
        reader.Dispose();
        base.OnHandleDestroyed(e);
    }
}
