#!/bin/bash
# PR'dan önce geçmesi gereken denetimler. Ubuntu'da çalışır: bulut oturumu, CI ve temiz klon.
# Claude Code'un Stop hook'u (.claude/hooks/on-stop.sh) ve GitHub'daki Check iş akışı bunu çağırır.
# Windows derlemesi (host/build.ps1) ve kurucu denemesi burada yok; onlar CI'da Windows'ta koşar.
cd "$(dirname "$0")/.." || exit 1

# mono yoksa kur (yalnız gerektiğinde)
pkgs="mono-mcs mono-runtime libmono-system-drawing4.0-cil libmono-system-windows-forms4.0-cil libmono-system-web-extensions4.0-cil libmono-microsoft-csharp4.0-cil"
missing=""
for p in $pkgs; do dpkg -s "$p" >/dev/null 2>&1 || missing="$missing $p"; done
if [ -n "$missing" ]; then
  echo "== mono kuruluyor:$missing"
  SUDO=""; [ "$(id -u)" = 0 ] || SUDO="sudo"
  { $SUDO apt-get update -qq && $SUDO apt-get install -y -qq $missing; } >/dev/null 2>&1 || echo "mono kurulamadı"
fi

out=$(mktemp -d)
failed=()
run() {
  local name="$1"; shift
  echo "== $name"
  if ! "$@"; then failed+=("$name"); fi
}

run "check.mjs (i18n, temalar, sürüm, C# 5 sözdizimi)" node tools/check.mjs
run "C# 5 derleme denetimi" mcs -langversion:5 -nowarn:649,169,414 -r:System.Windows.Forms.dll -r:System.Drawing.dll \
  -r:System.Web.Extensions.dll -r:Microsoft.CSharp.dll -target:winexe -out:"$out/flowers-check.exe" tools/webview2-stub.cs host/*.cs
run "BrainTest derleme" mcs -r:System.Drawing.dll host/Brain.cs host/Desktop.cs host/Native.cs host/Reminders.cs tests/BrainTest.cs -out:"$out/brain-test.exe"
[ -f "$out/brain-test.exe" ] && run "BrainTest" mono "$out/brain-test.exe"
run "AuraTest derleme" mcs host/AuraFx.cs tests/AuraTest.cs -out:"$out/aura-test.exe"
[ -f "$out/aura-test.exe" ] && run "AuraTest" mono "$out/aura-test.exe"

rm -rf "$out"
echo
if [ ${#failed[@]} -gt 0 ]; then
  echo "BAŞARISIZ (${#failed[@]}):"
  printf ' - %s\n' "${failed[@]}"
  exit 1
fi
echo "Tüm denetimler geçti."
