param(
  [switch]$CheckUrls
)

$ErrorActionPreference = "Stop"
$repoRoot = Get-Location

if (-not (Test-Path -LiteralPath (Join-Path $repoRoot "src-tauri\Cargo.toml"))) {
  throw "Esegui questo script dalla radice del repo (es. C:\Dev\win-dynamic-island)."
}

function Write-Status {
  param([string]$Tag, [string]$Msg, [string]$Color = "Gray")
  Write-Host ("  [{0,-4}] {1}" -f $Tag, $Msg) -ForegroundColor $Color
}

Write-Host "=== Audit step residui - Lembo (read-only) ===" -ForegroundColor Cyan

# 1. Build frontend & lazy-load vendor-hls
Write-Host ""
Write-Host "1) Bundle frontend & lazy-load hls.js" -ForegroundColor White
$distIndex = Join-Path $repoRoot "dist\index.html"
if (Test-Path -LiteralPath $distIndex -PathType Leaf) {
  $hlsPreload = Select-String -LiteralPath $distIndex -Pattern "vendor-hls" -ErrorAction SilentlyContinue
  if ($hlsPreload) {
    Write-Status "WARN" "dist\index.html contiene ancora riferimenti a vendor-hls!" "Yellow"
  } else {
    Write-Status "OK" "dist\index.html NON precarica vendor-hls (lazy-load confermato)." "Green"
  }
} else {
  Write-Status "INFO" "dist\index.html non trovato (esegui npm run build per verificare)." "DarkGray"
}

$staticHls = @()
$srcDir = Join-Path $repoRoot "src"
if (Test-Path -LiteralPath $srcDir) {
  $srcFiles = Get-ChildItem -LiteralPath $srcDir -Recurse -File | Where-Object { @(".ts", ".tsx") -contains $_.Extension.ToLowerInvariant() }
  foreach ($f in $srcFiles) {
    $hits = Select-String -LiteralPath $f.FullName -Pattern '^\s*import\s+(?!type\b).*from\s+["'']hls\.js["'']' -ErrorAction SilentlyContinue
    foreach ($h in $hits) {
      $rel = $f.FullName.Substring($repoRoot.Path.Length + 1)
      $staticHls += "${rel}:$($h.LineNumber)"
    }
  }
}
if ($staticHls.Count -eq 0) {
  Write-Status "OK" "Nessun import runtime statico di hls.js in src\." "Green"
} else {
  Write-Status "WARN" "Import statici hls.js trovati: $($staticHls -join ', ')" "Yellow"
}

# 2. Cargo.lock & versioni
Write-Host ""
Write-Host "2) Lockfile Rust & versioni 0.77.4" -ForegroundColor White
$cargoLock = Join-Path $repoRoot "src-tauri\Cargo.lock"
if (Test-Path -LiteralPath $cargoLock -PathType Leaf) {
  $lockRaw = Get-Content -LiteralPath $cargoLock -Raw -Encoding UTF8
  if ($lockRaw -match 'name\s*=\s*"lembo"\r?\nversion\s*=\s*"0\.77\.4"') {
    Write-Status "OK" "src-tauri\Cargo.lock allineato a lembo 0.77.4." "Green"
  } else {
    Write-Status "WARN" "src-tauri\Cargo.lock non mostra lembo 0.77.4 (esegui cargo check)." "Yellow"
  }
} else {
  Write-Status "WARN" "src-tauri\Cargo.lock mancante." "Yellow"
}

# 3. File orfani / script one-shot
Write-Host ""
Write-Host "3) File orfani e script one-shot" -ForegroundColor White
$orphans = @(
  @{ Path = "src\hooks\useSettingsTileReorder.ts"; Note = "hook rimosso (rimovibile con git rm)" },
  @{ Path = "scripts\rename-exe-to-lembo.ps1"; Note = "helper rinomina exe one-shot (opzionale rimuoverlo)" }
)
foreach ($item in $orphans) {
  $full = Join-Path $repoRoot $item.Path
  if (Test-Path -LiteralPath $full) {
    Write-Status "WARN" "$($item.Path) ancora presente - $($item.Note)" "Yellow"
  } else {
    Write-Status "OK" "$($item.Path) assente." "Green"
  }
}

# 4. Migrazione GitHub Pages docs/screenshots -> docs/media
Write-Host ""
Write-Host "4) GitHub Pages (docs\media vs docs\screenshots)" -ForegroundColor White
$oldShots = Join-Path $repoRoot "docs\screenshots"
$newMedia = Join-Path $repoRoot "docs\media"
if (Test-Path -LiteralPath $oldShots) {
  Write-Status "WARN" "docs\screenshots\ esiste ancora (esegui git mv Laptop.png + git rm -r docs/screenshots)." "Yellow"
} else {
  Write-Status "OK" "docs\screenshots\ rimossa." "Green"
}
if (Test-Path -LiteralPath $newMedia) {
  $jpgCount = @(Get-ChildItem -LiteralPath $newMedia -File -Filter "*.jpg" -ErrorAction SilentlyContinue).Count
  $hasLaptop = Test-Path -LiteralPath (Join-Path $newMedia "Laptop.png") -PathType Leaf
  Write-Status "INFO" "docs\media\ contiene $jpgCount file .jpg (attesi: 13)." "Cyan"
  if ($hasLaptop) {
    Write-Status "OK" "docs\media\Laptop.png presente." "Green"
  } else {
    Write-Status "WARN" "docs\media\Laptop.png mancante!" "Yellow"
  }
} else {
  Write-Status "WARN" "docs\media\ non ancora creata (estrai lembo-docs-media-site-v2.zip)." "Yellow"
}

# 5. Placeholder audit esplicito in src\components\plugins
Write-Host ""
Write-Host "5) Audit esplicito placeholder:opacity-80 nei widget" -ForegroundColor White
$pluginsDir = Join-Path $repoRoot "src\components\plugins"
$missingPlaceholderClass = @()
if (Test-Path -LiteralPath $pluginsDir) {
  $pFiles = Get-ChildItem -LiteralPath $pluginsDir -Recurse -File | Where-Object { $_.Extension.ToLowerInvariant() -eq ".tsx" }
  foreach ($f in $pFiles) {
    $lines = Get-Content -LiteralPath $f.FullName -Encoding UTF8
    for ($idx = 0; $idx -lt $lines.Count; $idx++) {
      if ($lines[$idx] -match '\bplaceholder=') {
        $ctxStart = [Math]::Max(0, $idx - 6)
        $ctxEnd = [Math]::Min($lines.Count - 1, $idx + 5)
        $window = ($lines[$ctxStart..$ctxEnd] -join " ")
        if ($window -notmatch 'placeholder:opacity-') {
          $rel = $f.FullName.Substring($repoRoot.Path.Length + 1)
          $missingPlaceholderClass += "${rel}:$($idx + 1)"
        }
      }
    }
  }
}
if ($missingPlaceholderClass.Count -eq 0) {
  Write-Status "OK" "Tutti i placeholder= nei widget hanno classe esplicita placeholder:opacity-*." "Green"
} else {
  Write-Status "INFO" "Input senza classe esplicita (gia' coperti dal CSS globale): $($missingPlaceholderClass -join ', ')" "Cyan"
}

# 6. Git status & tag/release GitHub legacy
Write-Host ""
Write-Host "6) Stato Git & tag/release legacy su GitHub" -ForegroundColor White
if (Get-Command git -ErrorAction SilentlyContinue) {
  $st = git status --short
  if ([string]::IsNullOrWhiteSpace(($st -join "`n"))) {
    Write-Status "OK" "Working tree Git pulito." "Green"
  } else {
    Write-Status "WARN" "Modifiche locali non committate:" "Yellow"
    $st | ForEach-Object { Write-Host "         $_" -ForegroundColor DarkYellow }
  }
  $legacyTags = git tag -l "v0.1.0-alpha" "v0.1.1-alpha" "v0.77.2"
  if ($legacyTags) {
    Write-Status "WARN" "Tag locali residui: $($legacyTags -join ', ')" "Yellow"
  } else {
    Write-Status "OK" "Nessuno dei tag legacy v0.1.0-alpha / v0.1.1-alpha / v0.77.2 presente in locale." "Green"
  }
}
if (Get-Command gh -ErrorAction SilentlyContinue) {
  try {
    $ghRel = gh release list -R doplacella/lembo --limit 10 2>$null
    if ($ghRel) {
      Write-Status "INFO" "Release GitHub rilevate su doplacella/lembo:" "Cyan"
      $ghRel | ForEach-Object { Write-Host "         $_" -ForegroundColor Gray }
    } else {
      Write-Status "OK" "Nessuna release pubblica residua su doplacella/lembo." "Green"
    }
  } catch {
    Write-Status "INFO" "gh release list non riuscito (verifica login gh auth status)." "DarkGray"
  }
} else {
  Write-Status "INFO" "GitHub CLI (gh) non installata: controlla manualmente release/tag su GitHub." "DarkGray"
}

# 7. Verifica opzionale HTTP 200 su GitHub Pages
if ($CheckUrls) {
  Write-Host ""
  Write-Host "7) Controllo HTTP GitHub Pages" -ForegroundColor White
  $urls = @(
    "https://doplacella.github.io/lembo/",
    "https://doplacella.github.io/lembo/PRIVACY",
    "https://doplacella.github.io/lembo/icon.svg",
    "https://doplacella.github.io/lembo/media/Laptop.png",
    "https://doplacella.github.io/lembo/media/01-dashboard.jpg"
  )
  foreach ($u in $urls) {
    try {
      $resp = Invoke-WebRequest -Uri $u -Method Head -TimeoutSec 10 -UseBasicParsing
      Write-Status "OK" "$($resp.StatusCode) -> $u" "Green"
    } catch {
      Write-Status "WARN" "Errore -> $u ($($_.Exception.Message))" "Yellow"
    }
  }
}

# 8. File suggeriti da zippare per i blocchi backlog 0.78+
Write-Host ""
Write-Host "8) Disponibilita' file per il backlog tecnico 0.78+" -ForegroundColor White
$backlogFiles = @(
  "src-tauri\src\tray.rs",
  "src-tauri\src\vibrancy.rs",
  "src\components\island\IslandExpandedPanel.tsx",
  "src\components\plugins\CalendarWidget.tsx",
  "src\components\plugins\SpotlightWidget.tsx",
  "src\components\plugins\NotesWidget.tsx",
  "src\components\plugins\WhatsAppWidget.tsx",
  "src\components\plugins\WeatherWidget.tsx"
)
foreach ($bf in $backlogFiles) {
  $exists = Test-Path -LiteralPath (Join-Path $repoRoot $bf) -PathType Leaf
  if ($exists) {
    Write-Status "INFO" "Presente: $bf" "Gray"
  } else {
    Write-Status "WARN" "Non trovato: $bf" "Yellow"
  }
}

Write-Host ""
Write-Host "Audit completato." -ForegroundColor Cyan
