// Bulut eşitleme (Google ile Giriş + Firestore flowers-db):
// Ayarları cihazlar arasında eşitlemek için Firebase Auth (Cloud Run giriş köprüsü -> yerel 127.0.0.1 callback)
// ve Firestore REST API kullanır. Oturum yenileme belirteci Windows DPAPI ile şifrelenerek account.dat içinde saklanır.
// Gizli anahtar (client_secret) içermez; erişim yalnızca Firestore güvenlik kurallarıyla kullanıcıya (ownerId == uid) özeldir.

using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Globalization;
using System.IO;
using System.Net;
using System.Net.Sockets;
using System.Security.Cryptography;
using System.Text;
using System.Threading;

static class CloudSync
{
    const string AuthPortalUrl = "https://flowers-sync.cloud.run";
    const string ApiKey = "AIzaSyANdV9Jaqf9Gdc7sf1hnXQaDncoSsoJf6Q";
    const string ProjectId = "durable-net-b3x0l";
    const string DatabaseId = "flowers-db";
    static readonly string AccountPath = Path.Combine(Log.DataDir, "account.dat");

    static readonly object Gate = new object();
    static string uid = "", email = "", name = "", photo = "", refreshToken = "", idToken = "";
    static DateTime idExpiry = DateTime.MinValue, lastSyncUtc = DateTime.MinValue;
    static string status = "signed_out";                // signed_out, signing_in, syncing, synced, error
    static string errorCode = "";                       // "", "net", "auth", "timeout"
    static bool dirty, applyingPull, busy, stateChanged, pendingApply, retryPull;   // retryPull: başarısız olan işlem buluta bakarak başlamıştı, yinelenince de öyle başlar
    static DateTime pushDue = DateTime.MaxValue;
    static HttpListener activeListener;
    static Dictionary<string, object> pulledFlowers, pulledAlive, pulledAura;

    public static bool SignedIn { get { lock (Gate) return !string.IsNullOrEmpty(uid) && !string.IsNullOrEmpty(refreshToken); } }

    public static Dictionary<string, object> StateObj()
    {
        lock (Gate)
        {
            string syncedStr = lastSyncUtc == DateTime.MinValue ? "" : lastSyncUtc.ToLocalTime().ToString("HH:mm");
            return Json.Obj("signedIn", !string.IsNullOrEmpty(uid) && !string.IsNullOrEmpty(refreshToken),
                "uid", uid, "email", email, "name", name, "photo", photo,
                "status", status, "error", errorCode, "lastSync", syncedStr);
        }
    }

    public static void Load()
    {
        try
        {
            if (!File.Exists(AccountPath)) return;
            byte[] raw = File.ReadAllBytes(AccountPath);
            byte[] plain = Native.Unprotect(raw);
            if (plain == null) return;
            var o = Json.Parse(Encoding.UTF8.GetString(plain)) as Dictionary<string, object>;
            if (o == null) return;
            bool unsent;
            object v;
            lock (Gate)
            {
                if (o.TryGetValue("uid", out v) && v is string) uid = (string)v;
                if (o.TryGetValue("email", out v) && v is string) email = (string)v;
                if (o.TryGetValue("name", out v) && v is string) name = (string)v;
                if (o.TryGetValue("photo", out v) && v is string) photo = (string)v;
                if (o.TryGetValue("refreshToken", out v) && v is string) refreshToken = (string)v;
                if (o.TryGetValue("lastSyncUtc", out v) && v is string)
                {
                    DateTime parsed;
                    if (DateTime.TryParse((string)v, CultureInfo.InvariantCulture, DateTimeStyles.AdjustToUniversal, out parsed))
                        lastSyncUtc = parsed;
                }
                unsent = o.TryGetValue("dirty", out v) && v is bool && (bool)v;
                if (!string.IsNullOrEmpty(uid) && !string.IsNullOrEmpty(refreshToken))
                {
                    status = "synced";
                    Log.Write("Bulut hesabı yüklendi: " + email);
                }
            }
            if (SignedIn) StartBackgroundSync(true, unsent);   // önceki oturumda gönderilemeden kalan değişiklik, bulut daha yeni değilse şimdi gider
        }
        catch (Exception ex) { Log.Write("Bulut hesabı okunamadı: " + ex.Message); }
    }

    static void SaveAccount()
    {
        try
        {
            string json;
            lock (Gate)
            {
                if (string.IsNullOrEmpty(uid) || string.IsNullOrEmpty(refreshToken)) return;
                json = Json.Stringify(Json.Obj("uid", uid, "email", email, "name", name, "photo", photo,
                    "refreshToken", refreshToken, "dirty", dirty,
                    "lastSyncUtc", lastSyncUtc == DateTime.MinValue ? "" : lastSyncUtc.ToString("o", CultureInfo.InvariantCulture)));
            }
            byte[] cipher = Native.Protect(Encoding.UTF8.GetBytes(json));
            if (cipher == null) return;
            Directory.CreateDirectory(Log.DataDir);
            string tmp = AccountPath + ".tmp";
            File.WriteAllBytes(tmp, cipher);
            if (File.Exists(AccountPath)) File.Replace(tmp, AccountPath, null); else File.Move(tmp, AccountPath);
        }
        catch (Exception ex) { Log.Write("Bulut hesabı kaydedilemedi: " + ex.Message); }
    }

    // Yerel bir ayar değiştiğinde 3 sn sonra arka planda buluta gönderir
    public static void MarkDirty()
    {
        bool first;
        lock (Gate)
        {
            if (applyingPull || string.IsNullOrEmpty(uid) || string.IsNullOrEmpty(refreshToken)) return;
            first = !dirty;
            dirty = true; retryPull = false;
            pushDue = DateTime.UtcNow.AddSeconds(3);
        }
        if (first) SaveAccount();                       // gönderilemeden kapanırsa sonraki açılışta gönderilir
    }

    public static void StartSignIn(string lang)
    {
        CancelListener();
        int port = FreePort();
        string nonce = RandomNonce();
        var listener = new HttpListener();
        try
        {
            listener.Prefixes.Add("http://127.0.0.1:" + port + "/");
            listener.Start();
        }
        catch (Exception ex)
        {
            Log.Write("Giriş dinleyicisi başlatılamadı: " + ex.Message);
            lock (Gate) { status = "error"; errorCode = "auth"; stateChanged = true; }
            return;
        }
        lock (Gate) { activeListener = listener; status = "signing_in"; errorCode = ""; stateChanged = true; }
        string url = AuthPortalUrl + "/?port=" + port + "&state=" + nonce + "&lang=" + (lang == "tr" ? "tr" : "en");
        try { Process.Start(url); }
        catch (Exception ex)
        {
            Log.Write("Tarayıcı açılamadı: " + ex.Message);
            CancelListener();
            lock (Gate) { status = "error"; errorCode = "auth"; stateChanged = true; }
            return;
        }
        ThreadPool.QueueUserWorkItem(delegate { WaitForCallback(listener, nonce, lang == "tr"); });
    }

    static void WaitForCallback(HttpListener listener, string expectedNonce, bool tr)
    {
        try
        {
            IAsyncResult ar = listener.BeginGetContext(null, null);
            if (!ar.AsyncWaitHandle.WaitOne(TimeSpan.FromMinutes(3)))
            {
                lock (Gate)
                {
                    if (activeListener == listener && status == "signing_in") { status = SignedIn ? "synced" : "signed_out"; errorCode = "timeout"; stateChanged = true; }
                }
                return;
            }
            HttpListenerContext ctx;
            try { ctx = listener.EndGetContext(ar); }
            catch { return; }

            string body = "";
            using (var sr = new StreamReader(ctx.Request.InputStream, Encoding.UTF8)) body = sr.ReadToEnd();
            var form = ParseForm(body);
            string st = Get(form, "state"), u = Get(form, "uid"), rt = Get(form, "refreshToken"), tok = Get(form, "idToken");
            bool ok = st == expectedNonce && !string.IsNullOrEmpty(u) && !string.IsNullOrEmpty(rt);
            WriteCallbackHtml(ctx.Response, ok, tr);
            if (!ok)
            {
                lock (Gate) { status = SignedIn ? "synced" : "signed_out"; errorCode = "auth"; stateChanged = true; }
                return;
            }
            lock (Gate)
            {
                uid = u;
                email = Get(form, "email");
                name = Get(form, "name");
                photo = Get(form, "photo");
                refreshToken = rt;
                idToken = tok;
                idExpiry = string.IsNullOrEmpty(tok) ? DateTime.MinValue : DateTime.UtcNow.AddMinutes(50);
                lastSyncUtc = DateTime.MinValue;
                status = "syncing";
                errorCode = "";
                stateChanged = true;
            }
            SaveAccount();
            Log.Write("Google ile giriş yapıldı: " + email);
            StartBackgroundSync(true, true);            // ilk girişte bulut varsa çek, yoksa yerel ayarları gönder
        }
        catch (Exception ex)
        {
            Log.Write("Giriş dönüşü başarısız: " + ex.Message);
            lock (Gate) { if (status == "signing_in") { status = SignedIn ? "synced" : "signed_out"; errorCode = "auth"; stateChanged = true; } }
        }
        finally
        {
            try { listener.Close(); } catch { }
            lock (Gate) { if (activeListener == listener) activeListener = null; }
        }
    }

    public static void SyncNow()
    {
        if (!SignedIn) return;
        bool hasLocalChanges;
        lock (Gate) hasLocalChanges = dirty;
        StartBackgroundSync(!hasLocalChanges, true);
    }

    public static void SignOut()
    {
        CancelListener();
        lock (Gate)
        {
            uid = email = name = photo = refreshToken = idToken = "";
            idExpiry = lastSyncUtc = DateTime.MinValue;
            status = "signed_out"; errorCode = "";
            dirty = false; pushDue = DateTime.MaxValue;
            pendingApply = false;
            pulledFlowers = pulledAlive = pulledAura = null;
            stateChanged = true;
        }
        try { if (File.Exists(AccountPath)) File.Delete(AccountPath); } catch { }
        Log.Write("Bulut hesabından çıkış yapıldı");
    }

    public static void Dispose() { CancelListener(); }

    static void CancelListener()
    {
        HttpListener l;
        lock (Gate) { l = activeListener; activeListener = null; }
        if (l != null) try { l.Close(); } catch { }
    }

    // HostContext.Watch() içinden UI iş parçacığında çağrılır
    public static void Tick(Action applySettings, Action postState)
    {
        bool doApply = false, doPost = false, doPush = false;
        Dictionary<string, object> pf = null, pa = null, pu = null;
        lock (Gate)
        {
            if (pendingApply)
            {
                pendingApply = false;
                pf = pulledFlowers; pa = pulledAlive; pu = pulledAura;
                pulledFlowers = pulledAlive = pulledAura = null;
                doApply = true;
            }
            if (dirty && !busy && DateTime.UtcNow >= pushDue && !string.IsNullOrEmpty(uid) && !string.IsNullOrEmpty(refreshToken))
            {
                dirty = false;
                pushDue = DateTime.MaxValue;
                doPush = true;
            }
            if (stateChanged) { stateChanged = false; doPost = true; }
        }
        if (doApply)
        {
            lock (Gate) applyingPull = true;
            try
            {
                if (pf != null) { Settings.ImportPortable(pf); Settings.Save(); }
                if (pa != null) { PetSettings.ImportPortable(pa); PetSettings.Save(); }
                if (pu != null) { AuraSettings.ImportPortable(pu); AuraSettings.Save(); }
                if (applySettings != null) applySettings();
            }
            finally { lock (Gate) applyingPull = false; }
            Log.Write("Buluttan ayarlar uygulandı");
        }
        if (doPush) StartBackgroundSync(false, true);
        if (doPost && postState != null) postState();
    }

    // Snapshot UI iş parçacığından alınır (Thread-safe), ağ işlemi arka planda yapılır
    static void StartBackgroundSync(bool preferPull, bool pushIfMissing)
    {
        string flJson, alJson, auJson;
        lock (Gate)
        {
            if (busy || string.IsNullOrEmpty(uid) || string.IsNullOrEmpty(refreshToken)) return;
            busy = true;
            preferPull |= retryPull || lastSyncUtc == DateTime.MinValue;   // hiç eşitlenmemiş cihaz önce buluta bakar, yedeğin üstüne yazmaz
            status = "syncing";
            errorCode = "";
            stateChanged = true;
        }
        try
        {
            flJson = Json.Stringify(Settings.ExportPortable());
            alJson = Json.Stringify(PetSettings.ExportPortable());
            auJson = Json.Stringify(AuraSettings.ExportPortable());
        }
        catch { lock (Gate) { busy = false; status = "error"; errorCode = "net"; stateChanged = true; } throw; }   // ilk girişte arka planda alınır: o anda değişen ayar listesi hata verebilir
        ThreadPool.QueueUserWorkItem(delegate { RunSync(preferPull, pushIfMissing, flJson, alJson, auJson); });
    }

    static void RunSync(bool preferPull, bool pushIfMissing, string flJson, string alJson, string auJson)
    {
        try
        {
            ServicePointManager.SecurityProtocol = (SecurityProtocolType)3072;   // TLS 1.2
            bool offline;
            string tok = EnsureIdToken(out offline);
            if (string.IsNullOrEmpty(tok))
            {
                lock (Gate) { status = "error"; errorCode = offline ? "net" : "auth"; stateChanged = true; }
                return;
            }
            string curUid;
            DateTime localSynced;
            lock (Gate) { curUid = uid; localSynced = lastSyncUtc; }

            if (preferPull)
            {
                DateTime cloudUpdated;
                Dictionary<string, object> fObj, aObj, uObj;
                int pullRes = PullDocument(tok, curUid, out cloudUpdated, out fObj, out aObj, out uObj);
                if (pullRes == 1)
                {
                    if (localSynced == DateTime.MinValue || cloudUpdated > localSynced.AddSeconds(2))
                    {
                        lock (Gate)
                        {
                            pulledFlowers = fObj; pulledAlive = aObj; pulledAura = uObj;
                            pendingApply = true; dirty = false; pushDue = DateTime.MaxValue;
                            lastSyncUtc = cloudUpdated == DateTime.MinValue ? DateTime.UtcNow : cloudUpdated;
                            status = "synced"; errorCode = ""; stateChanged = true;
                        }
                        SaveAccount();
                        return;
                    }
                    if (!pushIfMissing)
                    {
                        lock (Gate) { status = "synced"; errorCode = ""; stateChanged = true; }
                        return;
                    }
                }
                else if (pullRes < 0)
                {
                    lock (Gate) { status = "error"; errorCode = pullRes == -2 ? "auth" : "net"; stateChanged = true; }
                    return;
                }
                else if (!pushIfMissing)
                {
                    lock (Gate) { status = "synced"; errorCode = ""; stateChanged = true; }
                    return;
                }
            }

            DateTime nowUtc = DateTime.UtcNow;
            int pushRes = PushDocument(tok, curUid, nowUtc, flJson, alJson, auJson);
            if (pushRes == 1)
            {
                lock (Gate) { lastSyncUtc = nowUtc; status = "synced"; errorCode = ""; stateChanged = true; }
                SaveAccount();
                Log.Write("Ayarlar buluta kaydedildi");
            }
            else
            {
                lock (Gate) { status = "error"; errorCode = pushRes == -2 ? "auth" : "net"; stateChanged = true; }
            }
        }
        catch (Exception ex)
        {
            Log.Write("Bulut eşitleme hatası: " + ex.Message);
            lock (Gate) { status = "error"; errorCode = "net"; stateChanged = true; }
        }
        finally
        {
            bool failed;
            lock (Gate)
            {
                busy = false;
                // Gönderilemeyen değişiklik unutulmaz: ağ gelince yeniden denenir
                failed = pushIfMissing && status == "error" && !string.IsNullOrEmpty(uid);
                retryPull = failed && preferPull;
                if (failed) { dirty = true; pushDue = DateTime.UtcNow.AddSeconds(errorCode == "net" ? 60 : 1800); }
            }
            if (failed) SaveAccount();
        }
    }

    static string EnsureIdToken(out bool offline)
    {
        offline = false;
        string rt;
        lock (Gate)
        {
            if (!string.IsNullOrEmpty(idToken) && DateTime.UtcNow < idExpiry) return idToken;
            rt = refreshToken;
        }
        if (string.IsNullOrEmpty(rt)) return null;
        string body = "grant_type=refresh_token&refresh_token=" + Uri.EscapeDataString(rt);
        int code;
        string resp = HttpRequestStatus("POST", "https://securetoken.googleapis.com/v1/token?key=" + ApiKey, "application/x-www-form-urlencoded", null, body, out code);
        offline = code == 0 || code >= 500;
        if (string.IsNullOrEmpty(resp)) return null;
        var o = Json.Parse(resp) as Dictionary<string, object>;
        if (o == null || !o.ContainsKey("id_token")) return null;
        string nextTok = o["id_token"] as string;
        string nextRt = o.ContainsKey("refresh_token") ? o["refresh_token"] as string : null;
        int expSec = 3000;
        if (o.ContainsKey("expires_in")) int.TryParse(Convert.ToString(o["expires_in"]), out expSec);
        lock (Gate)
        {
            idToken = nextTok ?? "";
            if (!string.IsNullOrEmpty(nextRt)) refreshToken = nextRt;
            idExpiry = DateTime.UtcNow.AddSeconds(Math.Max(60, expSec - 120));
        }
        if (!string.IsNullOrEmpty(nextRt)) SaveAccount();
        return nextTok;
    }

    static string DocUrl(string curUid)
    {
        return "https://firestore.googleapis.com/v1/projects/" + ProjectId + "/databases/" + DatabaseId + "/documents/userSettings/" + Uri.EscapeDataString(curUid);
    }

    // 1 = bulundu, 0 = yok (404), -1 = ağ hatası, -2 = yetki hatası
    static int PullDocument(string tok, string curUid, out DateTime updatedUtc, out Dictionary<string, object> fObj, out Dictionary<string, object> aObj, out Dictionary<string, object> uObj)
    {
        updatedUtc = DateTime.MinValue; fObj = aObj = uObj = null;
        int code;
        string resp = HttpRequestStatus("GET", DocUrl(curUid), null, tok, null, out code);
        if (code == 404) return 0;
        if (code == 401 || code == 403) return -2;
        if (code < 200 || code >= 300 || string.IsNullOrEmpty(resp)) return -1;
        var root = Json.Parse(resp) as Dictionary<string, object>;
        var fields = root != null && root.ContainsKey("fields") ? root["fields"] as Dictionary<string, object> : null;
        if (fields == null) return 0;
        string fStr = FsStr(fields, "flowersJson"), aStr = FsStr(fields, "aliveJson"), uStr = FsStr(fields, "auraJson"), ts = FsTs(fields, "updatedAt");
        if (!string.IsNullOrEmpty(ts)) DateTime.TryParse(ts, CultureInfo.InvariantCulture, DateTimeStyles.AdjustToUniversal, out updatedUtc);
        if (!string.IsNullOrEmpty(fStr)) fObj = Json.Parse(fStr) as Dictionary<string, object>;
        if (!string.IsNullOrEmpty(aStr)) aObj = Json.Parse(aStr) as Dictionary<string, object>;
        if (!string.IsNullOrEmpty(uStr)) uObj = Json.Parse(uStr) as Dictionary<string, object>;
        return 1;
    }

    static int PushDocument(string tok, string curUid, DateTime nowUtc, string flJson, string alJson, string auJson)
    {
        string dev = Environment.MachineName ?? "Windows PC";
        if (dev.Length > 100) dev = dev.Substring(0, 100);
        var fields = Json.Obj(
            "ownerId", Json.Obj("stringValue", curUid),
            "schemaVersion", Json.Obj("integerValue", "1"),
            "updatedAt", Json.Obj("timestampValue", nowUtc.ToString("yyyy-MM-dd'T'HH:mm:ss.fff'Z'", CultureInfo.InvariantCulture)),
            "flowersJson", Json.Obj("stringValue", flJson),
            "aliveJson", Json.Obj("stringValue", alJson),
            "auraJson", Json.Obj("stringValue", auJson),
            "deviceName", Json.Obj("stringValue", dev));
        string payload = Json.Stringify(Json.Obj("fields", fields));
        int code;
        HttpRequestStatus("PATCH", DocUrl(curUid), "application/json; charset=utf-8", tok, payload, out code);
        if (code == 401 || code == 403) return -2;
        return code >= 200 && code < 300 ? 1 : -1;
    }

    static string FsStr(Dictionary<string, object> fields, string key)
    {
        object v;
        if (!fields.TryGetValue(key, out v)) return "";
        var d = v as Dictionary<string, object>;
        return d != null && d.ContainsKey("stringValue") ? d["stringValue"] as string ?? "" : "";
    }

    static string FsTs(Dictionary<string, object> fields, string key)
    {
        object v;
        if (!fields.TryGetValue(key, out v)) return "";
        var d = v as Dictionary<string, object>;
        return d != null && d.ContainsKey("timestampValue") ? d["timestampValue"] as string ?? "" : "";
    }

    static string HttpRequestStatus(string method, string url, string contentType, string bearer, string body, out int statusCode)
    {
        statusCode = 0;
        try
        {
            var req = (HttpWebRequest)WebRequest.Create(url);
            req.Method = method;
            req.Timeout = 15000;
            req.ReadWriteTimeout = 15000;
            req.UserAgent = "Flowers";
            if (!string.IsNullOrEmpty(bearer)) req.Headers["Authorization"] = "Bearer " + bearer;
            if (!string.IsNullOrEmpty(contentType)) req.ContentType = contentType;
            if (body != null)
            {
                byte[] bytes = Encoding.UTF8.GetBytes(body);
                req.ContentLength = bytes.Length;
                using (Stream st = req.GetRequestStream()) st.Write(bytes, 0, bytes.Length);
            }
            using (var resp = (HttpWebResponse)req.GetResponse())
            {
                statusCode = (int)resp.StatusCode;
                using (var sr = new StreamReader(resp.GetResponseStream(), Encoding.UTF8)) return sr.ReadToEnd();
            }
        }
        catch (WebException ex)
        {
            var resp = ex.Response as HttpWebResponse;
            if (resp != null)
            {
                statusCode = (int)resp.StatusCode;
                try { using (var sr = new StreamReader(resp.GetResponseStream(), Encoding.UTF8)) return sr.ReadToEnd(); }
                catch { }
            }
            return null;
        }
    }

    static int FreePort()
    {
        var l = new TcpListener(IPAddress.Loopback, 0);
        l.Start();
        int p = ((IPEndPoint)l.LocalEndpoint).Port;
        l.Stop();
        return p;
    }

    static string RandomNonce()
    {
        var b = new byte[16];
        using (var rng = new RNGCryptoServiceProvider()) rng.GetBytes(b);
        return BitConverter.ToString(b).Replace("-", "").ToLowerInvariant();
    }

    static Dictionary<string, string> ParseForm(string body)
    {
        var d = new Dictionary<string, string>();
        if (string.IsNullOrEmpty(body)) return d;
        foreach (string part in body.Split('&'))
        {
            int eq = part.IndexOf('=');
            if (eq <= 0) continue;
            string k = Uri.UnescapeDataString(part.Substring(0, eq).Replace('+', ' '));
            string v = Uri.UnescapeDataString(part.Substring(eq + 1).Replace('+', ' '));
            d[k] = v;
        }
        return d;
    }

    static string Get(Dictionary<string, string> d, string k)
    {
        string v;
        return d.TryGetValue(k, out v) ? v : "";
    }

    static void WriteCallbackHtml(HttpListenerResponse res, bool ok, bool tr)
    {
        string title = ok ? (tr ? "Giriş tamamlandı" : "Signed in") : (tr ? "Giriş tamamlanamadı" : "Sign-in failed");
        string desc = ok
            ? (tr ? "Bu sekmeyi kapatıp Flowers uygulamasına dönebilirsin." : "You can close this tab and return to Flowers.")
            : (tr ? "Lütfen Flowers ayarlarından tekrar dene." : "Please try again from Flowers settings.");
        string html = "<!doctype html><html><head><meta charset='utf-8'><title>Flowers</title>"
            + "<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:linear-gradient(155deg,#0a1424,#13253e);color:#f3f7ff;font:15px/1.5 'Segoe UI',system-ui,sans-serif;}"
            + ".box{padding:28px 32px;border-radius:20px;background:rgba(24,42,66,.75);border:1px solid rgba(255,255,255,.16);text-align:center;max-width:380px;box-shadow:0 20px 50px rgba(0,0,0,.45);}"
            + "h1{margin:0 0 8px;font-size:20px;color:" + (ok ? "#6ec6ff" : "#ff8a8a") + ";}p{margin:0;color:#9eb4cf;}</style></head>"
            + "<body><div class='box'><h1>" + (ok ? "✓ " : "✕ ") + title + "</h1><p>" + desc + "</p></div></body></html>";
        byte[] bytes = Encoding.UTF8.GetBytes(html);
        res.StatusCode = ok ? 200 : 400;
        res.ContentType = "text/html; charset=utf-8";
        res.ContentLength64 = bytes.Length;
        using (Stream st = res.OutputStream) st.Write(bytes, 0, bytes.Length);
    }
}
