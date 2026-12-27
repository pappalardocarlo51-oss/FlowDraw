param(
  [Parameter(Mandatory=$true)]
  [string]$Version,
  [string]$Notes = "Aggiornamento FlowDraw"
)

$ErrorActionPreference = 'Stop'
$ver = $Version.TrimStart('v')
if ($ver -notmatch '^\d+\.\d+\.\d+$') {
  throw "Usa un formato versione valido, es: .\pubblica.ps1 1.1.0"
}

Write-Host "==> 1. Aggiorno versione a v$ver..."
(Get-Content 'settings.js' -Raw) -replace "const APP_VERSION = '[^']+';", "const APP_VERSION = '$ver';" | Set-Content 'settings.js' -NoNewline
(Get-Content 'flowdraw-rs\Cargo.toml' -Raw) -replace '(?m)^version = "[^"]+"', "version = `"$ver`"" | Set-Content 'flowdraw-rs\Cargo.toml' -NoNewline

Write-Host "==> 2. Controllo sintassi JS..."
foreach ($f in @('app.js','collab.js','settings.js','codegen.js','simulator.js','checker.js','examples.js')) {
  node --check $f
  if ($LASTEXITCODE -ne 0) { throw "Errore sintassi in $f" }
}

Write-Host "==> 3. Compilo FlowDraw.exe standalone (MSVC statico)..."
Push-Location flowdraw-rs
$env:RUSTFLAGS = '-C target-feature=+crt-static'
cargo build --release --target x86_64-pc-windows-msvc
$code = $LASTEXITCODE
Pop-Location
if ($code -ne 0) { throw "Compilazione fallita" }

$builtExe = 'flowdraw-rs\target\x86_64-pc-windows-msvc\release\FlowDraw.exe'
try { Copy-Item -Force $builtExe 'FlowDraw.exe' -ErrorAction Stop } catch {}
$kb = [math]::Round((Get-Item $builtExe).Length / 1KB, 1)
Write-Host "    FlowDraw.exe pronto ($kb KB)"

Write-Host "==> 4. Commit & Push su GitHub..."
git add -A
git commit -m "Release v$ver"
git push origin main

Write-Host "==> 5. Pubblico Release v$ver su GitHub (solo FlowDraw.exe)..."
gh release create "v$ver" "$builtExe#FlowDraw.exe" --title "FlowDraw v$ver" --notes "$Notes"

Write-Host "Fatto! Release v$ver pubblicata."
