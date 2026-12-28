param(
  [switch]$DryRun
)

$ErrorActionPreference = "Stop"
$repoRoot = Get-Location

if (-not (Test-Path -LiteralPath (Join-Path $repoRoot "src-tauri\Cargo.toml"))) {
  throw "Esegui questo script dalla radice del repo (es. C:\Dev\win-dynamic-island)."
}

$modeLabel = if ($DryRun) { "DRY-RUN (nessun file modificato)" } else { "APPLICAZIONE REALE" }
Write-Host "=== Rinomina binario win-dynamic-island.exe -> lembo.exe [$modeLabel] ===" -ForegroundColor Cyan

$utf8NoBom = New-Object System.Text.UTF8Encoding($false)
$changedCount = 0

function Update-FileRegex {
  param(
    [string]$RelPath,
    [array]$Rules
  )
  $fullPath = Join-Path $repoRoot $RelPath
  if (-not (Test-Path -LiteralPath $fullPath)) {
    Write-Host "  [SKIP] $RelPath (non presente)" -ForegroundColor DarkGray
    return
  }

  $raw = Get-Content -LiteralPath $fullPath -Raw -Encoding UTF8
  $updated = $raw
  $fileHits = 0

  foreach ($rule in $Rules) {
    $pattern = $rule.Pattern
    $replacement = $rule.Replacement
    $label = $rule.Label
    $regexMatches = [regex]::Matches($updated, $pattern, [System.Text.RegularExpressions.RegexOptions]::Multiline)
    if ($regexMatches.Count -gt 0) {
      $updated = [regex]::Replace($updated, $pattern, $replacement, [System.Text.RegularExpressions.RegexOptions]::Multiline)
      $fileHits += $regexMatches.Count
      Write-Host "  [HIT]  $RelPath :: $label ($($regexMatches.Count)x)" -ForegroundColor Green
    }
  }

  if ($fileHits -gt 0 -and $updated -ne $raw) {
    if (-not $DryRun) {
      [System.IO.File]::WriteAllText($fullPath, $updated, $utf8NoBom)
    }
    $script:changedCount++
  } elseif ($fileHits -eq 0) {
    Write-Host "  [OK]   $RelPath (nessuna occorrenza da aggiornare)" -ForegroundColor Gray
  }
}

# 1. src-tauri/Cargo.toml — rinomina solo [package].name in "lembo" (mantiene [lib].name = "win_dynamic_island_lib")
Update-FileRegex -RelPath "src-tauri\Cargo.toml" -Rules @(
  @{
    Label       = '[package] name -> "lembo"'
    Pattern     = '^(name\s*=\s*)"win-dynamic-island"(\s*)$'
    Replacement = '$1"lembo"$2'
  }
)

# 2. packaging/msix/AppxManifest.xml — Executable (Application + StartupTask)
Update-FileRegex -RelPath "packaging\msix\AppxManifest.xml" -Rules @(
  @{
    Label       = 'Executable -> lembo.exe'
    Pattern     = 'Executable="win-dynamic-island\.exe"'
    Replacement = 'Executable="lembo.exe"'
  }
)

# 3. packaging/msix/build-msix.ps1
Update-FileRegex -RelPath "packaging\msix\build-msix.ps1" -Rules @(
  @{
    Label       = 'win-dynamic-island.exe -> lembo.exe'
    Pattern     = 'win-dynamic-island\.exe'
    Replacement = 'lembo.exe'
  }
)

# 4. packaging/msix/README.md
Update-FileRegex -RelPath "packaging\msix\README.md" -Rules @(
  @{
    Label       = 'win-dynamic-island.exe -> lembo.exe'
    Pattern     = 'win-dynamic-island\.exe'
    Replacement = 'lembo.exe'
  }
)

# 5. .vscode/launch.json
Update-FileRegex -RelPath ".vscode\launch.json" -Rules @(
  @{
    Label       = 'program debug exe -> lembo.exe'
    Pattern     = 'win-dynamic-island\.exe'
    Replacement = 'lembo.exe'
  }
)

# 6. GitHub Actions workflows
Update-FileRegex -RelPath ".github\workflows\build-lembo.yml" -Rules @(
  @{
    Label       = 'artifact release exe -> lembo.exe'
    Pattern     = 'win-dynamic-island\.exe'
    Replacement = 'lembo.exe'
  }
)
Update-FileRegex -RelPath ".github\workflows\build-msix.yml" -Rules @(
  @{
    Label       = 'workflow exe -> lembo.exe'
    Pattern     = 'win-dynamic-island\.exe'
    Replacement = 'lembo.exe'
  }
)

# 7. profile-idle.ps1 (process name + messaggio errore)
Update-FileRegex -RelPath "profile-idle.ps1" -Rules @(
  @{
    Label       = 'Get-Process -Name "lembo"'
    Pattern     = '(Get-Process\s+-Name\s+)"win-dynamic-island"'
    Replacement = '$1"lembo"'
  },
  @{
    Label       = 'ProcName eq "lembo"'
    Pattern     = '(\$ProcName\s+-eq\s+)"win-dynamic-island"'
    Replacement = '$1"lembo"'
  },
  @{
    Label       = 'testo errore -> lembo.exe'
    Pattern     = 'win-dynamic-island\.exe'
    Replacement = 'lembo.exe'
  }
)

# 8. src-tauri/src/lib.rs (solo commento doc)
Update-FileRegex -RelPath "src-tauri\src\lib.rs" -Rules @(
  @{
    Label       = 'commento doc -> lembo.exe'
    Pattern     = 'win-dynamic-island\.exe'
    Replacement = 'lembo.exe'
  }
)

# 9. Scansione residui in tutto il repo (compatibile PowerShell 5.1 e 7)
Write-Host ""
Write-Host "=== Scansione residui 'win-dynamic-island.exe' o Get-Process ===" -ForegroundColor Cyan
$scanDirs = @("src", "src-tauri\src", "packaging", ".github", ".vscode", "scripts")
$scanExts = @(".rs", ".ts", ".tsx", ".js", ".mjs", ".json", ".xml", ".yml", ".yaml", ".ps1", ".md")
$residual = @()
foreach ($d in $scanDirs) {
  $dp = Join-Path $repoRoot $d
  if (-not (Test-Path -LiteralPath $dp)) { continue }
  $files = Get-ChildItem -LiteralPath $dp -Recurse -File | Where-Object { $scanExts -contains $_.Extension.ToLowerInvariant() }
  foreach ($f in $files) {
    if ($f.Name -eq "rename-exe-to-lembo.ps1") { continue }
    $hits = Select-String -LiteralPath $f.FullName -Pattern 'win-dynamic-island\.exe|Get-Process.*"win-dynamic-island"' -ErrorAction SilentlyContinue
    foreach ($h in $hits) {
      $rel = $f.FullName.Substring($repoRoot.Path.Length + 1)
      $residual += "  ${rel}:$($h.LineNumber): $($h.Line.Trim())"
    }
  }
}

# Controlla anche root *.ps1
Get-ChildItem -LiteralPath $repoRoot -File -Filter "*.ps1" | ForEach-Object {
  $hits = Select-String -LiteralPath $_.FullName -Pattern 'win-dynamic-island\.exe|Get-Process.*"win-dynamic-island"' -ErrorAction SilentlyContinue
  foreach ($h in $hits) {
    $residual += "  $($_.Name):$($h.LineNumber): $($h.Line.Trim())"
  }
}

if ($residual.Count -eq 0) {
  Write-Host "  Nessun riferimento residuo trovato." -ForegroundColor Green
} else {
  if ($DryRun) {
    Write-Host "  Riferimenti che verranno aggiornati (o da controllare):" -ForegroundColor Yellow
  } else {
    Write-Host "  ATTENZIONE: riferimenti residui trovati:" -ForegroundColor Yellow
  }
  $residual | ForEach-Object { Write-Host $_ -ForegroundColor Yellow }
}

Write-Host ""
Write-Host "File toccati: $changedCount" -ForegroundColor Cyan
if ($DryRun) {
  Write-Host "Rilancia senza -DryRun per applicare le modifiche." -ForegroundColor Cyan
} else {
  Write-Host "Prossimi comandi consigliati:" -ForegroundColor Green
  Write-Host "  git diff"
  Write-Host "  cargo check --manifest-path src-tauri/Cargo.toml"
  Write-Host "  cargo test --manifest-path src-tauri/Cargo.toml --lib"
  Write-Host "  cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings"
  Write-Host "  npm run typecheck && npm test && npm run build"
  Write-Host "  # Verifica poi src-tauri/Cargo.lock aggiornato al pacchetto 'lembo' e il nome nel Mixer Volume Windows."
}
