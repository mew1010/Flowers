using System;
using System.Collections.Generic;
using System.Drawing;
using System.Runtime.InteropServices;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

// Ayar penceresi: içinde WebView2 ile prototype/app.html (Flowers ve Alive ayar sayfaları yan yana)
class SettingsForm : Form
{
    readonly WebView2 web;
    readonly HostContext host;
    readonly string pageDir;

    public SettingsForm(string pageDir, HostContext host)
    {
        this.pageDir = pageDir;
        this.host = host;
        Text = "Alive in Flowers " + HostContext.CurrentVersion();
        AccessibleName = "Alive in Flowers";
        ShowIcon = true;
        Icon = AppIcon.Create();
        StartPosition = FormStartPosition.CenterScreen;
        Point at = Cursor.Position;                     // CenterScreen da imlecin ekranını kullanır
        Rectangle wa = Screen.FromPoint(at).WorkingArea;
        dpi = Native.DpiAt(at);
        float s = dpi / 96f;                            // süreç fiziksel pikselle çalıştığı için boyut o ekranın ölçeğine göre hesaplanır
        ClientSize = new Size(Math.Min((int)(1040 * s), (int)(wa.Width * 0.94)), Math.Min((int)(840 * s), (int)(wa.Height * 0.92)));   // açılışta Fit hedefine yakın boyut: sıçrama ve daralma olmaz
        BackColor = Color.FromArgb(14, 26, 43);       // settings.html --bg ile aynı

        web = new WebView2();
        web.Dock = DockStyle.Fill;
        web.DefaultBackgroundColor = BackColor;
        web.CreationProperties = WebEnv.Props();
        Controls.Add(web);
        SetMinimum(wa);
    }

    // En küçük boy: üst çubuk tek satırda kalır, Alive sayfası kaydırmadan sığar (~710 px iç boy); en, boya göre ayarlanır (Fit).
    // Ekran bundan küçükse (1366x768, %150) sayfa o oranda küçültülür: içerik kırpılmaz, kaydırma çubuğu çıkmaz
    int dpi;
    void SetMinimum(Rectangle wa)
    {
        float s = dpi / 96f;
        var min = new Size(Math.Min((int)(1020 * s), wa.Width), Math.Min((int)(750 * s), wa.Height));
        MinimumSize = min;
        web.ZoomFactor = Math.Min(1, Math.Min(min.Width / (1020.0 * s), min.Height / (750.0 * s)));
    }

    // Pencere başka ölçekli ekrana geçti ya da ekran ayarı değişti: boy yeni ölçeğe çevrilir ve pencere ekranın içinde kalır
    void Rescale(int newDpi, Rectangle bounds)
    {
        if (newDpi <= 0) return;
        fitB = fitB * newDpi / dpi;
        dpi = newDpi;
        Rectangle wa = Screen.FromRectangle(bounds).WorkingArea;
        bool normal = WindowState == FormWindowState.Normal;
        if (normal) MinimumSize = Size.Empty;           // küçülürken eski alt sınır engellemesin
        if (normal)
        {
            int w = Math.Min(bounds.Width, wa.Width), h = Math.Min(bounds.Height, wa.Height);
            Bounds = new Rectangle(Math.Max(wa.Left, Math.Min(bounds.X, wa.Right - w)), Math.Max(wa.Top, Math.Min(bounds.Y, wa.Bottom - h)), w, h);
        }
        SetMinimum(wa);
        Post("{\"t\":\"refit\"}");                      // önizleme oranı yeni ölçekle yeniden istensin
    }

    // Ekran çözünürlüğü, ölçeği ya da monitör değişti (HostContext bildirir)
    public void ScreensChanged()
    {
        if (!IsHandleCreated || IsDisposed) return;
        int d = (int)Native.GetDpiForWindow(Handle);
        Rectangle b = WindowState == FormWindowState.Normal ? Bounds : RestoreBounds;
        if (d > 0 && d != dpi) { b.Width = b.Width * d / dpi; b.Height = b.Height * d / dpi; }
        Rescale(d, b);
    }

    // Başlık çubuğu settings.html zemin rengine boyanır (#0e1a2b).
    // DWMWA_CAPTION_COLOR / koyu mod Windows 11 ister; eski sistemde çağrı başarısız olur, görünüm değişmez
    void ThemeTitleBar()
    {
        int dark = 1;
        int color = 0x002B1A0E;                            // COLORREF 0x00BBGGRR
        Native.DwmSetWindowAttribute(Handle, 20, ref dark, 4);    // DWMWA_USE_IMMERSIVE_DARK_MODE: açık renkli başlık yazısı
        Native.DwmSetWindowAttribute(Handle, 35, ref color, 4);   // DWMWA_CAPTION_COLOR
    }
    protected override void OnHandleCreated(EventArgs e) { base.OnHandleCreated(e); ThemeTitleBar(); }

    protected override async void OnShown(EventArgs e)
    {
        base.OnShown(e);
        try
        {
            await web.EnsureCoreWebView2Async(null);
            if (IsDisposed) return;
            var core = web.CoreWebView2;
            core.SetVirtualHostNameToFolderMapping("app.local", pageDir, CoreWebView2HostResourceAccessKind.Allow);
            core.SetVirtualHostNameToFolderMapping("media.local", Videos.Folder(), CoreWebView2HostResourceAccessKind.Allow);   // indirilen videolar
            core.Settings.AreDefaultContextMenusEnabled = false;
            core.Settings.AreDevToolsEnabled = Program.DevMode || InstallProfile.Isolated;
            core.Settings.IsStatusBarEnabled = false;
            core.Settings.IsZoomControlEnabled = false;
            core.WebMessageReceived += delegate(object s, CoreWebView2WebMessageReceivedEventArgs a)
            {
                try
                {
                    string msg = a.TryGetWebMessageAsString();
                    if (msg.StartsWith("{\"t\":\"fitOff\"")) { fitOn = false; return; }      // Alive sekmesi: pencere boyu serbest
                    var o = msg.StartsWith("{\"t\":\"fit\"") ? Json.Parse(msg) as Dictionary<string, object> : null;
                    if (o != null) { Fit(Convert.ToDouble(o["a"]) / 10000, Convert.ToDouble(o["b"])); return; }
                    host.OnSettingsMessage(msg);
                }
                catch (Exception ex) { Log.Write("Ayar iletisi işlenemedi: " + ex.Message); }
            };
            // Sayfa süreci çöker ya da donarsa boş pencere kalmasın: sayfa yeniden yüklenir ("hello" ile ayarlar yeniden gelir); WebView2'nin kendisi kapandıysa pencere kapanır
            core.ProcessFailed += delegate(object s, CoreWebView2ProcessFailedEventArgs a)
            {
                Log.Write("Ayar sayfası süreci: " + a.ProcessFailedKind);
                if (a.ProcessFailedKind == CoreWebView2ProcessFailedKind.BrowserProcessExited) BeginInvoke((Action)Close);
                else if (a.ProcessFailedKind == CoreWebView2ProcessFailedKind.RenderProcessExited
                    || a.ProcessFailedKind == CoreWebView2ProcessFailedKind.RenderProcessUnresponsive) core.Reload();
            };
            string settingsUrl = "https://app.local/app.html?v=" + Uri.EscapeDataString(Application.ProductVersion);
            Log.Write("Ayar sayfası: " + settingsUrl);
            core.Navigate(settingsUrl);
        }
        catch (Exception ex)
        {
            Log.Write("Ayar penceresi açılamadı: " + ex);
            MessageBox.Show(I18n.T("errSettings", "msg", ex.Message), "Flowers");
            Close();
        }
    }

    // Pencere eni = a × iç boy + b (sayfa hesaplar): önizleme boşluksuz sığar, ayar paneli sabit kalır
    double fitA, fitB;
    bool fitOn;
    void Fit(double a, double b)
    {
        if (a <= 0 || a > 10) return;
        fitA = a; fitB = b; fitOn = true;
        if (WindowState != FormWindowState.Normal) return;
        int dh = Height - ClientSize.Height, minW = MinimumSize.Width - (Width - ClientSize.Width);
        int maxH = Math.Max(MinimumSize.Height - dh, Screen.FromControl(this).WorkingArea.Height - dh - 8);
        int w = (int)Math.Round(a * ClientSize.Height + b), h = ClientSize.Height;
        if (w < minW) { w = minW; h = Math.Min(maxH, (int)Math.Round((w - b) / a)); }   // en alt sınırdaysa boy ona uyar, ekranı taşmaz
        if (Math.Abs(w - ClientSize.Width) > 2 || Math.Abs(h - ClientSize.Height) > 2) ClientSize = new Size(w, h);
    }

    protected override void WndProc(ref Message m)
    {
        if (m.Msg == 0x02E0)                              // WM_DPICHANGED: Windows yeni ölçeğe uygun dikdörtgeni önerir
        {
            var to = (Native.RECT)Marshal.PtrToStructure(m.LParam, typeof(Native.RECT));
            Rescale(unchecked((int)(long)m.WParam) & 0xffff, Rectangle.FromLTRB(to.Left, to.Top, to.Right, to.Bottom));
            m.Result = IntPtr.Zero;
            return;
        }
        if (fitOn && m.Msg == 0x0084)                     // WM_NCHITTEST: kenarlar büyütmez, yalnız köşeler
        {
            base.WndProc(ref m);
            int hit = m.Result.ToInt32();
            if (hit == 10 || hit == 11 || hit == 12 || hit == 15) m.Result = (IntPtr)18;   // HTLEFT/RIGHT/TOP/BOTTOM → HTBORDER
            return;
        }
        if (fitOn && m.Msg == 0x0214)                     // WM_SIZING: köşeden sürüklerken en boya göre hesaplanır
        {
            var r = (Native.RECT)Marshal.PtrToStructure(m.LParam, typeof(Native.RECT));
            int dw = Width - ClientSize.Width, dh = Height - ClientSize.Height;
            int w = (int)Math.Round(fitA * (r.Bottom - r.Top - dh) + fitB) + dw;
            int edge = m.WParam.ToInt32();
            if (w < MinimumSize.Width)                    // en alt sınırda: boy enden hesaplanır, pencere daha fazla küçülmez
            {
                w = MinimumSize.Width;
                int h = (int)Math.Round((w - dw - fitB) / fitA) + dh;
                if (edge == 4 || edge == 5) r.Top = r.Bottom - h; else r.Bottom = r.Top + h;   // üst köşeler üst kenarı taşır
            }
            if (edge == 4 || edge == 7) r.Left = r.Right - w; else r.Right = r.Left + w;   // sol köşeler sol kenarı taşır
            Marshal.StructureToPtr(r, m.LParam, false);
            m.Result = (IntPtr)1;
            return;
        }
        base.WndProc(ref m);
    }

    public void Post(string json)
    {
        // Ayar penceresi geçicidir: WebView2 geçersizse gönderme (kapatıp açınca düzelir), hatayı duvar kâğıdı döngüsüne taşıma
        try { if (!IsDisposed && web.CoreWebView2 != null) web.CoreWebView2.PostWebMessageAsString(json); }
        catch { }
    }
}
