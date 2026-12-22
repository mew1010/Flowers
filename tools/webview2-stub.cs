// Yalnız Linux'ta derleme denetimi için WebView2 saplaması (gerçek kitaplık Windows'ta build.ps1 ile iner); programa girmez:
//   mcs -langversion:5 -r:System.Windows.Forms.dll -r:System.Drawing.dll -r:System.Web.Extensions.dll -r:Microsoft.CSharp.dll -target:winexe -out:/tmp/flowers-check.exe tools/webview2-stub.cs host/*.cs
using System; using System.Threading.Tasks; using System.Windows.Forms;
namespace Microsoft.Web.WebView2.Core {
  public enum CoreWebView2HostResourceAccessKind { Allow, Deny, DenyCors }
  public enum CoreWebView2MemoryUsageTargetLevel { Normal, Low }
  public enum CoreWebView2BrowsingDataKinds { DiskCache }
  public class CoreWebView2WebMessageReceivedEventArgs : EventArgs { public string TryGetWebMessageAsString() { return null; } }
  public class CoreWebView2NavigationCompletedEventArgs : EventArgs { public bool IsSuccess; }
  public enum CoreWebView2ProcessFailedKind { BrowserProcessExited, RenderProcessExited, RenderProcessUnresponsive }
  public class CoreWebView2ProcessFailedEventArgs : EventArgs { public CoreWebView2ProcessFailedKind ProcessFailedKind; }
  public class CoreWebView2Settings { public bool AreDefaultContextMenusEnabled, AreDevToolsEnabled, IsStatusBarEnabled, IsZoomControlEnabled, IsWebMessageEnabled, AreDefaultScriptDialogsEnabled; }
  public class CoreWebView2Profile { public Task ClearBrowsingDataAsync(CoreWebView2BrowsingDataKinds k) { return null; } }
  public class CoreWebView2Environment { public string BrowserVersionString; }
  public class CoreWebView2 {
    public CoreWebView2Settings Settings; public CoreWebView2Profile Profile; public CoreWebView2Environment Environment;
    public CoreWebView2MemoryUsageTargetLevel MemoryUsageTargetLevel; public string Source { get { return null; } }
    public void SetVirtualHostNameToFolderMapping(string h, string f, CoreWebView2HostResourceAccessKind k) { }
    public void PostWebMessageAsString(string s) { } public void Navigate(string u) { }
    public void Reload() { } public void Stop() { }
    public Task<string> ExecuteScriptAsync(string s) { return null; }
    public event EventHandler<CoreWebView2WebMessageReceivedEventArgs> WebMessageReceived;
    public event EventHandler<CoreWebView2NavigationCompletedEventArgs> NavigationCompleted;
    public event EventHandler<CoreWebView2ProcessFailedEventArgs> ProcessFailed;
  }
}
namespace Microsoft.Web.WebView2.WinForms {
  using Microsoft.Web.WebView2.Core;
  public class CoreWebView2CreationProperties { public string UserDataFolder; public string AdditionalBrowserArguments; }
  public class WebView2 : Control {
    public CoreWebView2 CoreWebView2; public CoreWebView2CreationProperties CreationProperties; public System.Drawing.Color DefaultBackgroundColor; public double ZoomFactor;
    public Task EnsureCoreWebView2Async(object env) { return null; }
  }
}
