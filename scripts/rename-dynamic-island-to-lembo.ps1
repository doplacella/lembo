param(
  [switch]$DryRun
)

$ErrorActionPreference = "Stop"
$repoRoot = (Get-Location).Path

if (-not (Test-Path -LiteralPath (Join-Path $repoRoot "src-tauri\Cargo.toml"))) {
  throw "Esegui questo script dalla radice del repo (es. C:\Dev\win-dynamic-island)."
}

$lemboPath = Join-Path $repoRoot "src\components\Lembo.tsx"
$oldDiPath = Join-Path $repoRoot "src\components\DynamicIsland.tsx"
$appPath = Join-Path $repoRoot "src\App.tsx"

if (-not (Test-Path -LiteralPath $lemboPath -PathType Leaf)) {
  throw "src\components\Lembo.tsx non trovato: estrai prima lembo-patch-0.78-refactor-a1-lembo-widgets.zip in C:\Dev."
}

if (-not (Test-Path -LiteralPath $appPath -PathType Leaf)) {
  throw "src\App.tsx non trovato."
}

$appRaw = Get-Content -LiteralPath $appPath -Raw -Encoding UTF8
$oldImport = 'import { DynamicIsland } from "./components/DynamicIsland";'
$newImport = 'import { Lembo } from "./components/Lembo";'
$oldJsx = '<DynamicIsland effectiveTheme={effectiveTheme} />'
$newJsx = '<Lembo effectiveTheme={effectiveTheme} />'

$needAppUpdate = $false
$nextApp = $appRaw

if ($nextApp.Contains($oldImport)) {
  $nextApp = $nextApp.Replace($oldImport, $newImport)
  $needAppUpdate = $true
} elseif (-not $nextApp.Contains($newImport)) {
  Write-Host "  [WARN] Pattern import DynamicIsland non trovato in src\App.tsx (controlla manualmente)." -ForegroundColor Yellow
}

if ($nextApp.Contains($oldJsx)) {
  $nextApp = $nextApp.Replace($oldJsx, $newJsx)
  $needAppUpdate = $true
} elseif (-not $nextApp.Contains($newJsx)) {
  Write-Host "  [WARN] Pattern JSX <DynamicIsland ... /> non trovato in src\App.tsx (controlla manualmente)." -ForegroundColor Yellow
}

if ($needAppUpdate) {
  if ($DryRun) {
    Write-Host "  [DRY] Aggiornerebbe src\App.tsx (DynamicIsland -> Lembo)." -ForegroundColor Cyan
  } else {
    $utf8NoBom = New-Object System.Text.UTF8Encoding($false)
    [System.IO.File]::WriteAllText($appPath, $nextApp, $utf8NoBom)
    Write-Host "  [OK ] Aggiornato src\App.tsx (import + JSX -> Lembo)." -ForegroundColor Green
  }
} else {
  Write-Host "  [OK ] src\App.tsx gia' allineato a Lembo." -ForegroundColor Green
}

if (Test-Path -LiteralPath $oldDiPath -PathType Leaf) {
  if ($DryRun) {
    Write-Host "  [DRY] Rimuoverebbe src\components\DynamicIsland.tsx." -ForegroundColor Cyan
  } else {
    $isTracked = $false
    if (Get-Command git -ErrorAction SilentlyContinue) {
      git ls-files --error-unmatch "src/components/DynamicIsland.tsx" 2>$null | Out-Null
      if ($LASTEXITCODE -eq 0) { $isTracked = $true }
    }
    if ($isTracked) {
      git rm -f "src/components/DynamicIsland.tsx" | Out-Null
      Write-Host "  [OK ] Rimosso con git rm src\components\DynamicIsland.tsx." -ForegroundColor Green
    } else {
      Remove-Item -LiteralPath $oldDiPath -Force
      Write-Host "  [OK ] Rimosso src\components\DynamicIsland.tsx." -ForegroundColor Green
    }
  }
} else {
  Write-Host "  [OK ] src\components\DynamicIsland.tsx gia' rimosso." -ForegroundColor Green
}

$strays = @()
foreach ($sub in @("src", "tests")) {
  $dir = Join-Path $repoRoot $sub
  if (Test-Path -LiteralPath $dir) {
    $files = Get-ChildItem -LiteralPath $dir -Recurse -File
    foreach ($f in $files) {
      $hits = Select-String -LiteralPath $f.FullName -Pattern "DynamicIsland" -ErrorAction SilentlyContinue |
        Where-Object { $_.Line -notmatch "WinDynamicIsland|Downloads[\\/]+DynamicIsland" }
      foreach ($h in $hits) {
        $rel = $f.FullName.Substring($repoRoot.Length + 1)
        $strays += "${rel}:$($h.LineNumber): $($h.Line.Trim())"
      }
    }
  }
}

if ($strays.Count -eq 0) {
  Write-Host "  [OK ] Zero riferimenti residui a DynamicIsland in src\ e tests\." -ForegroundColor Green
} else {
  Write-Host "  [WARN] Riferimenti residui trovati:" -ForegroundColor Yellow
  $strays | ForEach-Object { Write-Host "         $_" -ForegroundColor DarkYellow }
}
