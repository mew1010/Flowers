@echo off
rem Flowers kurucusu: kurulum betigini GitHub'dan indirip calistirir (yonetici yetkisi gerekmez).
set "PS1=%LOCALAPPDATA%\Temp\flowers-install.ps1"
powershell -NoProfile -ExecutionPolicy Bypass -Command "[Net.ServicePointManager]::SecurityProtocol = 'Tls12'; $ProgressPreference = 'SilentlyContinue'; Invoke-WebRequest 'https://raw.githubusercontent.com/mew1010/Flowers/main/tools/install.ps1' -OutFile $env:LOCALAPPDATA\Temp\flowers-install.ps1 -UseBasicParsing"
if errorlevel 1 (
  echo Flowers indirilemedi, internet baglantisini kontrol edin. / Download failed, check your internet connection.
  pause
  exit /b 1
)
powershell -NoProfile -ExecutionPolicy Bypass -File "%PS1%"
del "%PS1%" 2>nul
