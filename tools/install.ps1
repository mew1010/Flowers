# Flowers'ı sıfırdan kurar ya da kaldırır; yönetici yetkisi gerekmez.
#   Flowers-Setup.exe ve Flowers-Kur.cmd bunu indirip çalıştırır; elle: powershell -ExecutionPolicy Bypass -File tools\install.ps1
#   -Uninstall  kaldırır (Ayarlar > Uygulamalar'daki "Kaldır" bunu çağırır)
# Kurulum: %LOCALAPPDATA%\Programs\Flowers (git kopyası, tepsideki "Güncelle" bunu çeker); git yoksa
# programa özel MinGit %LOCALAPPDATA%\Programs\Flowers-git içine iner (update.ps1 orada da arar).
param([switch]$Uninstall)
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'   # Windows PowerShell 5.1'de ilerleme çubuğu indirmeyi çok yavaşlatır
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$tr = (Get-UICulture).TwoLetterISOLanguageName -eq 'tr'
function Say($t, $e) { Write-Host $(if ($tr) { $t } else { $e }) }

$programs = Join-Path $env:LOCALAPPDATA 'Programs'
$dir = Join-Path $programs 'Flowers'
$gitDir = Join-Path $programs 'Flowers-git'
$exe = Join-Path $dir 'host\bin\Flowers.exe'
$data = Join-Path $env:LOCALAPPDATA 'Flowers'
$startMenu = Join-Path ([Environment]::GetFolderPath('Programs')) 'Flowers.lnk'
$startup = Join-Path ([Environment]::GetFolderPath('Startup')) 'Flowers.lnk'
$uninstallKey = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\Flowers'
$repo = 'https://github.com/mew1010/Flowers'
# Kullanıcı adında Türkçe harf olunca TEMP kısa (8.3) yol olur (C:\Users\ANL~1\...); bir kullanıcıda Windows PowerShell 5.1 o yolu bulamadı
$tmp = Join-Path ([Environment]::GetFolderPath('LocalApplicationData')) 'Temp'
if (-not [IO.Directory]::Exists($tmp)) { $tmp = $env:TEMP }

function New-Shortcut($path, $arguments) {
    $l = (New-Object -ComObject WScript.Shell).CreateShortcut($path)
    $l.TargetPath = $exe; $l.Arguments = $arguments; $l.WorkingDirectory = Split-Path $exe
    $l.IconLocation = "$exe,0"; $l.Description = 'Flowers'; $l.Save()
}
# --exit eski duvar kâğıdını geri getirir. Çıkış sinyali tüm kopyalarda ortaktır: elle kurulmuş başka bir kopya
# çalışıyorsa o da kapanır (yoksa tek örnek kilidi yeni kurulanı açtırmaz); zorla yalnız bu klasördeki kapatılır.
function Stop-Flowers {
    if (-not (Test-Path -LiteralPath $exe)) { return }
    & $exe --exit
    Get-Process Flowers -ErrorAction SilentlyContinue |
        ForEach-Object { if (-not $_.WaitForExit(15000) -and $_.Path -eq $exe) { $_ | Stop-Process -Force } }
}
function Invoke-Git {
    $ErrorActionPreference = 'Continue'   # git ilerlemeyi stderr'e yazar; hata sayılmasın
    & $script:git @args
    if ($LASTEXITCODE -ne 0) { throw "git $($args[0]): $LASTEXITCODE" }
}
function Test-WebView2 {
    foreach ($k in 'HKLM:\SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}',
                   'HKCU:\Software\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}') {
        $v = (Get-ItemProperty -Path $k -ErrorAction SilentlyContinue).pv
        if ($v -and $v -ne '0.0.0.0') { return $true }
    }
    return $false
}

try {
    Set-Location -LiteralPath $env:SystemRoot   # kaldırırken silinecek klasörde durulmasın; her makinede kısa ASCII yol
    if ($Uninstall) {
        Say 'Flowers kaldırılıyor...' 'Uninstalling Flowers...'
        Stop-Flowers
        Remove-Item -LiteralPath $startMenu, $startup -Force -ErrorAction SilentlyContinue
        Remove-ItemProperty -Path 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Run' -Name Flowers -ErrorAction SilentlyContinue
        Remove-Item -LiteralPath $uninstallKey -Recurse -Force -ErrorAction SilentlyContinue
        Remove-Item -LiteralPath $dir, $gitDir, (Join-Path $data 'videos') -Recurse -Force -ErrorAction SilentlyContinue
        if (Test-Path -LiteralPath $dir) { throw $(if ($tr) { "$dir silinemedi" } else { "Could not delete $dir" }) }
        Say "Kaldırıldı. Ayarlar yeniden kurulunca kullanılsın diye $data içinde duruyor; istersen silebilirsin." `
            "Uninstalled. Settings stay in $data for a later reinstall; you can delete that folder."
        Start-Sleep -Seconds 4
        exit 0
    }

    Say 'Flowers kuruluyor...' 'Installing Flowers...'
    if (-not [Environment]::Is64BitOperatingSystem) { throw $(if ($tr) { 'Flowers 64 bit Windows 10/11 ister.' } else { 'Flowers needs 64-bit Windows 10/11.' }) }

    if (-not (Test-WebView2)) {
        Say 'Microsoft Edge WebView2 kuruluyor...' 'Installing Microsoft Edge WebView2...'
        $setup = Join-Path $tmp 'MicrosoftEdgeWebview2Setup.exe'
        Invoke-WebRequest 'https://go.microsoft.com/fwlink/p/?LinkId=2124703' -OutFile $setup -UseBasicParsing
        Start-Process -FilePath $setup -ArgumentList '/silent', '/install' -Wait
        Remove-Item -LiteralPath $setup -Force -ErrorAction SilentlyContinue
        if (-not (Test-WebView2)) { throw $(if ($tr) { 'WebView2 kurulamadı.' } else { 'WebView2 could not be installed.' }) }
    }

    $cmd = Get-Command git -ErrorAction SilentlyContinue
    $git = Join-Path $gitDir 'cmd\git.exe'
    if ($cmd) { $git = $cmd.Source }
    elseif (-not (Test-Path -LiteralPath $git)) {
        Say 'Git indiriliyor (güncellemeler için)...' 'Downloading Git (for updates)...'
        try {
            $rel = Invoke-RestMethod 'https://api.github.com/repos/git-for-windows/git/releases/latest' -Headers @{ 'User-Agent' = 'Flowers-installer' }
            $asset = $rel.assets | Where-Object { $_.name -match '^MinGit-[\d.]+-64-bit\.zip$' } | Select-Object -First 1
        } catch { $asset = $null }
        if (-not $asset) {
            # API sınırı (IP başına saatte 60) dolduysa: son sürümün etiketi yönlendirmeden okunur, ad ondan kurulur
            # shortcut: bu yolda SHA256 denetlenmez (yalnız github.com TLS'i), API varken denetlenir
            $req = [Net.HttpWebRequest]::Create('https://github.com/git-for-windows/git/releases/latest')
            $req.AllowAutoRedirect = $false; $req.UserAgent = 'Flowers-installer'
            $res = $req.GetResponse(); $tag = ($res.Headers['Location'] -split '/')[-1]; $res.Close()
            if ($tag -notmatch '^v(\d+\.\d+\.\d+)\.windows\.(\d+)$') { throw "MinGit: $tag" }
            $name = 'MinGit-' + $Matches[1] + $(if ($Matches[2] -ne '1') { '.' + $Matches[2] }) + '-64-bit.zip'
            $asset = @{ name = $name; browser_download_url = "https://github.com/git-for-windows/git/releases/download/$tag/$name"; digest = $null }
        }
        $zip = Join-Path $tmp $asset.name
        Invoke-WebRequest $asset.browser_download_url -OutFile $zip -UseBasicParsing
        if ($asset.digest -and $asset.digest -ne ('sha256:' + (Get-FileHash -LiteralPath $zip -Algorithm SHA256).Hash.ToLower())) { throw 'MinGit SHA256 mismatch' }
        Expand-Archive -LiteralPath $zip -DestinationPath $gitDir -Force
        Remove-Item -LiteralPath $zip -Force
    }

    if (Test-Path -LiteralPath (Join-Path $dir '.git')) {
        Say 'Önceki kurulum güncelleniyor...' 'Updating the existing install...'
        Stop-Flowers
        try { Invoke-Git -C $dir pull --ff-only origin main } catch { Say 'Güncelleme alınamadı, eldeki sürüm kuruluyor.' 'Could not update; installing the current copy.' }
    }
    else {
        if (Test-Path -LiteralPath $dir) { throw $(if ($tr) { "$dir zaten var ama Flowers kopyası değil; taşıyıp yeniden deneyin." } else { "$dir exists but is not a Flowers copy; move it and retry." }) }
        Say 'Flowers indiriliyor...' 'Downloading Flowers...'
        Invoke-Git clone --depth 1 $repo $dir
    }

    Say 'Derleniyor...' 'Building...'
    & (Join-Path $dir 'host\build.ps1')

    New-Shortcut $startMenu ''
    New-Shortcut $startup '--autostart'
    New-Item -ItemType Directory -Force $data | Out-Null
    # programın "otomatik başlatma çalışmadı" uyarısı bu oturumda yanlış çıkmasın (AutoStartCheck)
    [IO.File]::WriteAllText((Join-Path $data 'autostart.enabled'), [DateTime]::UtcNow.Ticks.ToString())

    $version = (Get-Content -LiteralPath (Join-Path $dir 'tools\version.json') -Raw | ConvertFrom-Json).version
    New-Item -Path $uninstallKey -Force | Out-Null
    $values = @{ DisplayName = 'Flowers'; DisplayVersion = $version; Publisher = 'mew1010'; DisplayIcon = $exe
        InstallLocation = $dir; URLInfoAbout = $repo
        UninstallString = "powershell.exe -NoProfile -ExecutionPolicy Bypass -File `"$dir\tools\install.ps1`" -Uninstall" }
    foreach ($k in $values.Keys) { Set-ItemProperty -Path $uninstallKey -Name $k -Value $values[$k] }
    foreach ($k in 'NoModify', 'NoRepair') { Set-ItemProperty -Path $uninstallKey -Name $k -Value 1 -Type DWord }

    Stop-Flowers   # başka klasörden çalışan eski bir kopya varsa kapanır, yeni kurulan açılır
    Start-Process $exe -WorkingDirectory (Split-Path $exe)
    Say "Flowers $version kuruldu ve açılıyor. Başlat menüsünde de var; Windows ile birlikte açılır (tepsi menüsünden kapatılabilir)." `
        "Flowers $version is installed and starting. It is in the Start menu and starts with Windows (turn off in the tray menu)."
    if (-not [Console]::IsOutputRedirected) { Start-Sleep -Seconds 4 }   # pencere kapanmadan okunsun; Flowers-Setup.exe kendisi gösterir
}
catch {
    Say "HATA: $_" "ERROR: $_"
    # Flowers-Setup.exe ve CI çıktıyı okur; Enter beklenmez
    if (-not [Console]::IsOutputRedirected) { Read-Host $(if ($tr) { 'Kapatmak için Enter' } else { 'Press Enter to close' }) | Out-Null }
    exit 1
}
