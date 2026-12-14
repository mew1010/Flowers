# Flowers'ı GitHub'daki son sürüme getirir; program dosyaları değiştiyse yeniden derler.
#   powershell -ExecutionPolicy Bypass -File tools\update.ps1            güncelle ve programı aç
#   -Silent  programın tepsi menüsündeki "Güncelle" kullanır: sonda bekleme ve soru yok
param([switch]$Silent)
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$bin = Join-Path $root 'host\bin'
$exe = Join-Path $bin 'Flowers.exe'
# install.ps1, sistemde git yoksa programa özel MinGit kurar
$minGit = Join-Path $env:LOCALAPPDATA 'Programs\Flowers-git\cmd'
if (-not (Get-Command git -ErrorAction SilentlyContinue) -and (Test-Path -LiteralPath $minGit)) { $env:Path = "$minGit;$env:Path" }

$logDir = Join-Path $env:LOCALAPPDATA 'Flowers'
New-Item -ItemType Directory -Force $logDir | Out-Null
function Write-Step($text) {
    Write-Host $text
    Add-Content -LiteralPath (Join-Path $logDir 'update.log') -Encoding utf8 -Value "$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss') $text"
}
# yalnız bu klasördeki kopya
function Get-Flowers { Get-Process Flowers -ErrorAction SilentlyContinue | Where-Object { $_.Path -eq $exe } }
function Start-Flowers { Start-Process $exe -WorkingDirectory $bin }   # zaten açıksa ayar penceresini gösterir

try {
    Set-Location -LiteralPath $root
    $before = git rev-parse HEAD
    $env:LC_ALL = 'C'   # git iletileri İngilizce kalsın: aşağıdaki neden eşleştirmesi ve programdaki yüzde buna bakar
    # git stderr'i doğrudan dosyaya yazar ("Receiving objects:  45%"); program yüzdeyi git çalışırken buradan okur
    $gitErr = Join-Path $logDir 'update-progress.txt'
    $p = Start-Process git -ArgumentList 'pull', '--ff-only', '--progress', 'origin', 'main' -WorkingDirectory $root -NoNewWindow -PassThru `
        -RedirectStandardError $gitErr -RedirectStandardOutput (Join-Path $logDir 'update-git.txt')
    $null = $p.Handle   # Windows PowerShell 5.1: çıkış kodu ancak tutamaç alınmışsa okunur
    $p.WaitForExit()
    $code = $p.ExitCode
    $out = ((Get-Content -LiteralPath $gitErr -Encoding UTF8) -split "`r" | Where-Object { $_.Trim() -and $_ -notmatch '\d+%' }) -join ' '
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
            if ($code -ne 0) {
                # Eski program yeni sayfalarla açılmasın: çekilen sürüm geri alınır (--keep yerel değişikliklere dokunmaz)
                if ($changed) {
                    git reset -q --keep $before
                    if ($LASTEXITCODE -eq 0) { Write-Step "Derlenemeyen sürüm geri alındı ($before)." } else { Write-Step 'Derlenemeyen sürüm geri alınamadı.' }
                }
                throw 'Derleme başarısız.'
            }
        }
    }
    finally {
        if (Test-Path -LiteralPath $exe) { Start-Flowers }
    }
    $uninstallKey = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\Flowers'   # install.ps1 kurduysa: Uygulamalar listesindeki sürüm
    if ($changed -and (Test-Path $uninstallKey)) {
        Set-ItemProperty -Path $uninstallKey -Name DisplayVersion -Value (Get-Content -LiteralPath (Join-Path $root 'tools\version.json') -Raw | ConvertFrom-Json).version -ErrorAction SilentlyContinue
    }
    if ($changed) { Write-Step 'Güncellendi.' } elseif (-not $pullFail) { Write-Step 'Yeni sürüm yok.' }
    if (-not $Silent) { Start-Sleep -Seconds 3 }   # pencere kapanmadan sonuç okunsun
    if ($Silent) { exit $pullFail }
}
catch {
    Write-Step "HATA: $_"
    if (-not $Silent) { Read-Host 'Kapatmak için Enter' | Out-Null }
    exit 1
}
