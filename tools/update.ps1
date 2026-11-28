# Flowers'ı GitHub'daki son sürüme getirir; program dosyaları değiştiyse yeniden derler.
#   powershell -ExecutionPolicy Bypass -File tools\update.ps1            güncelle ve programı aç
#   powershell -ExecutionPolicy Bypass -File tools\update.ps1 -Install   oturum açılışı ve masaüstü kısayollarını kur
#   -Logon   açılış kısayolu kullanır: pencere açmaz, kapalı programı kendiliğinden açmaz
#   -Silent  programın tepsi menüsündeki "Güncelle" kullanır: sonda bekleme ve soru yok
param([switch]$Logon, [switch]$Install, [switch]$Silent)
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$bin = Join-Path $root 'host\bin'
$exe = Join-Path $bin 'Flowers.exe'
$startup = [Environment]::GetFolderPath('Startup')

if ($Install) {
    $shell = New-Object -ComObject WScript.Shell
    foreach ($s in @(
            @{ Dir = $startup; Extra = ' -Logon'; Window = '-WindowStyle Hidden ' },
            @{ Dir = [Environment]::GetFolderPath('Desktop'); Extra = ''; Window = '' })) {
        $lnk = $shell.CreateShortcut((Join-Path $s.Dir 'Flowers güncelle.lnk'))
        $lnk.TargetPath = 'powershell.exe'
        $lnk.Arguments = "-NoProfile -ExecutionPolicy Bypass $($s.Window)-File `"$PSCommandPath`"$($s.Extra)"
        $lnk.WorkingDirectory = $root
        $lnk.IconLocation = Join-Path $root 'host\Flowers.ico'
        if ($s.Window) { $lnk.WindowStyle = 7 }   # açılışta konsol görünmeden, küçültülmüş başlasın
        $lnk.Save()
    }
    Write-Host 'Kısayollar kuruldu.'
    return
}

$logDir = Join-Path $env:LOCALAPPDATA 'Flowers'
New-Item -ItemType Directory -Force $logDir | Out-Null
function Write-Step($text) {
    Write-Host $text
    Add-Content -LiteralPath (Join-Path $logDir 'update.log') -Encoding utf8 -Value "$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss') $text"
}
# yalnız bu klasördeki kopya
function Get-Flowers { Get-Process Flowers -ErrorAction SilentlyContinue | Where-Object { $_.Path -eq $exe } }
function Start-Flowers {
    if ($Logon) { Start-Process $exe -ArgumentList '--autostart' -WorkingDirectory $bin }
    else { Start-Process $exe -WorkingDirectory $bin }   # zaten açıksa ayar penceresini gösterir
}

try {
    Set-Location -LiteralPath $root
    if ($Logon) {
        $env:GIT_TERMINAL_PROMPT = '0'
        $env:GCM_INTERACTIVE = 'never'
        # Programın kendi açılış kısayolu varsa önce onun açılmasını bekle; yoksa ikisi yarışır.
        $runValue = Get-ItemProperty 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Run' -Name Flowers -ErrorAction SilentlyContinue
        if ($runValue -or (Test-Path -LiteralPath (Join-Path $startup 'Flowers.lnk'))) {
            for ($i = 0; $i -lt 60 -and -not (Get-Flowers); $i++) { Start-Sleep -Seconds 1 }
            Start-Sleep -Seconds 5
        }
    }

    $before = git rev-parse HEAD
    $tries = if ($Logon) { 6 } else { 1 }   # açılışta ağ geç gelebilir
    $env:LC_ALL = 'C'   # git iletileri İngilizce kalsın: aşağıdaki neden eşleştirmesi buna bakar
    for ($i = 1; $i -le $tries; $i++) {
        # git hata satırlarını stderr'e yazar; PowerShell 5.1 bunu 'Stop' ile istisnaya çevirmesin
        $ErrorActionPreference = 'Continue'
        $out = (git pull --ff-only origin main 2>&1 | ForEach-Object { "$_" }) -join ' '
        $code = $LASTEXITCODE
        $ErrorActionPreference = 'Stop'
        if ($code -eq 0) { break }
        if ($i -lt $tries) { Start-Sleep -Seconds 10 }
    }
    $env:LC_ALL = $null   # yeniden açılan programa geçmesin
    $pullFail = 0   # -Silent çıkış kodu, programdaki hata yazısını seçer: 2 yerel değişiklik, 3 indirilemedi
    if ($code -ne 0) {
        $pullFail = if ($out -match 'would be overwritten|Not possible to fast-forward|unmerged files|not concluded your merge') { 2 } else { 3 }
        Write-Step "Güncelleme alınamadı, eldeki sürümle devam: $($out.Trim())"
    }
    $changed = $before -ne (git rev-parse HEAD)

    # Çekilen değişiklik ya da daha önce yarım kalan derleme: kaynak exe'den yeniyse derle.
    $built = Get-Item -LiteralPath $exe -ErrorAction SilentlyContinue
    $sources = @(Get-ChildItem (Join-Path $root 'host\*') -File -Include *.cs, *.ps1, *.ico, *.manifest) +
        @(Get-Item (Join-Path $root 'tools\version.json'))
    $needBuild = -not $built -or [bool]($sources | Where-Object { $_.LastWriteTimeUtc -gt $built.LastWriteTimeUtc })

    $running = Get-Flowers
    try {
        if ($running -and ($changed -or $needBuild)) {
            & $exe --exit
            foreach ($p in $running) {
                if (-not $p.WaitForExit(15000)) { $p | Stop-Process -Force; $p.WaitForExit() }
            }
        }
        if ($needBuild) {
            Write-Step 'Program derleniyor...'
            $ErrorActionPreference = 'Continue'   # derleyici hataları da günlüğe düşsün
            powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $root 'host\build.ps1') 2>&1 |
                ForEach-Object { Write-Step "$_" }
            $code = $LASTEXITCODE
            $ErrorActionPreference = 'Stop'
            if ($code -ne 0) { throw 'Derleme başarısız.' }
        }
    }
    finally {
        if ((Test-Path -LiteralPath $exe) -and (-not $Logon -or ($running -and ($changed -or $needBuild)))) { Start-Flowers }
    }
    if ($changed) { Write-Step 'Güncellendi.' } elseif (-not $pullFail) { Write-Step 'Yeni sürüm yok.' }
    if (-not $Logon -and -not $Silent) { Start-Sleep -Seconds 3 }   # pencere kapanmadan sonuç okunsun
    if ($Silent) { exit $pullFail }
}
catch {
    Write-Step "HATA: $_"
    if (-not $Logon -and -not $Silent) { Read-Host 'Kapatmak için Enter' | Out-Null }
    exit 1
}
