$ErrorActionPreference = "Stop"

$repoRoot = Get-Location
$wfPath = Join-Path $repoRoot ".github\workflows\build-lembo.yml"
$npmLock = Join-Path $repoRoot "package-lock.json"

if (-not (Test-Path $wfPath)) {
  throw "File non trovato: $wfPath (esegui lo script dalla radice C:\Dev\win-dynamic-island)."
}
if (-not (Test-Path $npmLock)) {
  Write-Warning "package-lock.json non trovato nella radice: actions/setup-node con cache: 'npm' fallirà se il lockfile manca nel repo."
}

$raw = Get-Content -LiteralPath $wfPath -Raw -Encoding UTF8
$eol = if ($raw.Contains("`r`n")) { "`r`n" } else { "`n" }
$lines = $raw -split "\r?\n"

$setupIdx = -1
for ($i = 0; $i -lt $lines.Count; $i++) {
  if ($lines[$i] -match "^\s*-\s*name:\s*Setup Node\.js\s*$") {
    $setupIdx = $i
    break
  }
}
if ($setupIdx -lt 0) {
  throw "Step 'Setup Node.js' non trovato in $wfPath."
}

$blockEnd = $lines.Count
for ($i = $setupIdx + 1; $i -lt $lines.Count; $i++) {
  if ($lines[$i] -match "^\s*-\s*name:") {
    $blockEnd = $i
    break
  }
}

$block = $lines[$setupIdx..($blockEnd - 1)]
if ($block -match '^\s*cache:\s*[''"]?npm[''"]?\s*$') {
  Write-Host "cache: 'npm' è già presente nello step Setup Node.js di $wfPath. Nessuna modifica necessaria." -ForegroundColor Yellow
  exit 0
}

$nodeVerIdx = -1
for ($i = $setupIdx + 1; $i -lt $blockEnd; $i++) {
  if ($lines[$i] -match "^(\s+)node-version:\s*.+$") {
    $nodeVerIdx = $i
    $indent = $Matches[1]
    break
  }
}
if ($nodeVerIdx -lt 0) {
  throw "Chiave 'node-version:' non trovata dentro 'Setup Node.js' in $wfPath."
}

$insert = @(
  "$($indent)cache: 'npm'",
  "$($indent)cache-dependency-path: '**/package-lock.json'"
)

$updated = New-Object System.Collections.Generic.List[string]
for ($i = 0; $i -lt $lines.Count; $i++) {
  $updated.Add($lines[$i])
  if ($i -eq $nodeVerIdx) {
    foreach ($ins in $insert) {
      $updated.Add($ins)
    }
  }
}

$outText = ($updated -join $eol)
[System.IO.File]::WriteAllText($wfPath, $outText, (New-Object System.Text.UTF8Encoding($false)))

Write-Host "Aggiornato $wfPath (tag actions/setup-node preservato per actions.lock):" -ForegroundColor Green
$updated[$setupIdx..([Math]::Min($blockEnd + 1, $updated.Count - 1))] | ForEach-Object { Write-Host "  $_" }
Write-Host ""
Write-Host "Controlla con: git diff .github/workflows/build-lembo.yml" -ForegroundColor Cyan
