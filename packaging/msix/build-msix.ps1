param(
  [string]$IdentityName = "",
  [string]$Publisher = "",
  [string]$PublisherDisplayName = "",
  [string]$Version = "",
  [switch]$Build,
  [switch]$SelfSignTest,
  [switch]$AllowPlaceholders
)

$ErrorActionPreference = "Stop"

$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$repoRoot = (Resolve-Path (Join-Path $scriptDir "..\..")).Path
$manifestTpl = Join-Path $scriptDir "AppxManifest.xml"
$priConfig = Join-Path $scriptDir "priconfig.xml"
$assetsDir = Join-Path $scriptDir "Assets"

function Find-SdkTool {
  param([string]$ExeName)
  $cmd = Get-Command $ExeName -ErrorAction SilentlyContinue
  if ($cmd) { return $cmd.Source }

  $roots = @(
    "${env:ProgramFiles(x86)}\Windows Kits\10\bin",
    "${env:ProgramFiles}\Windows Kits\10\bin"
  )
  $hits = @()
  foreach ($r in $roots) {
    if ($r -and (Test-Path -LiteralPath $r)) {
      $found = Get-ChildItem -LiteralPath $r -Filter $ExeName -Recurse -ErrorAction SilentlyContinue |
        Where-Object { $_.Directory.Name -eq "x64" }
      if ($found) { $hits += $found }
    }
  }
  if ($hits.Count -eq 0) { return $null }

  $best = $hits | Sort-Object -Descending -Property {
    $verText = $_.Directory.Parent.Name
    $parsed = $null
    if ([version]::TryParse($verText, [ref]$parsed)) { $parsed } else { [version]"0.0.0.0" }
  } | Select-Object -First 1

  return $best.FullName
}

$makeAppx = Find-SdkTool "makeappx.exe"
if (-not $makeAppx) {
  throw "makeappx.exe non trovato. Installa Windows 10/11 SDK (UWP / Desktop packaging tools)."
}
$makePri = Find-SdkTool "makepri.exe"
$signTool = Find-SdkTool "signtool.exe"

# 1. Risolvi versione a 4 cifre (A.B.C.0 per Microsoft Store)
$confPath = Join-Path $repoRoot "src-tauri\tauri.conf.json"
if (-not $Version) {
  if (Test-Path -LiteralPath $confPath) {
    $conf = Get-Content -LiteralPath $confPath -Raw -Encoding UTF8 | ConvertFrom-Json
    $Version = [string]$conf.version
  } else {
    throw "Specifica -Version (es. 0.77.2.0): tauri.conf.json non trovato."
  }
}
$verParts = $Version.Trim().TrimStart("v").Split(".")
if ($verParts.Count -eq 3) {
  $msixVersion = "$($verParts[0]).$($verParts[1]).$($verParts[2]).0"
} elseif ($verParts.Count -eq 4) {
  $msixVersion = $verParts -join "."
} else {
  throw "Formato versione non valido ($Version). Usa A.B.C oppure A.B.C.0."
}
if (-not $msixVersion.EndsWith(".0") -and -not $SelfSignTest) {
  Write-Host "ATTENZIONE: Per il Microsoft Store la quarta cifra della Version dovrebbe essere 0 (attuale: $msixVersion)." -ForegroundColor Yellow
}

# 2. Compila Tauri release senza installer (opzionale)
if ($Build) {
  Write-Host ">> Build Tauri release (--no-bundle) in $repoRoot..." -ForegroundColor Cyan
  Push-Location $repoRoot
  try {
    $global:LASTEXITCODE = 0
    npm run tauri build -- --no-bundle
    if ($LASTEXITCODE -ne 0) {
      throw "npm run tauri build -- --no-bundle fallito (exit $LASTEXITCODE)."
    }
  } finally {
    Pop-Location
  }
}

$exePath = Join-Path $repoRoot "src-tauri\target\release\win-dynamic-island.exe"
if (-not (Test-Path -LiteralPath $exePath -PathType Leaf)) {
  throw "Eseguibile release non trovato: $exePath. Esegui prima 'npm run tauri build -- --no-bundle' oppure rilancia con -Build."
}

# 3. Prepara AppxManifest.xml valorizzato e verifica assenza segnaposto
$manifestRaw = Get-Content -LiteralPath $manifestTpl -Raw -Encoding UTF8
[xml]$manifestXml = $manifestRaw
$ns = New-Object System.Xml.XmlNamespaceManager($manifestXml.NameTable)
$ns.AddNamespace("f", "http://schemas.microsoft.com/appx/manifest/foundation/windows10")

$idNode = $manifestXml.SelectSingleNode("/f:Package/f:Identity", $ns)
$pubDisplayNode = $manifestXml.SelectSingleNode("/f:Package/f:Properties/f:PublisherDisplayName", $ns)

if ($IdentityName) { $idNode.SetAttribute("Name", $IdentityName.Trim()) }
if ($Publisher) { $idNode.SetAttribute("Publisher", $Publisher.Trim()) }
if ($PublisherDisplayName) { $pubDisplayNode.InnerText = $PublisherDisplayName.Trim() }
$idNode.SetAttribute("Version", $msixVersion)

$curName = $idNode.GetAttribute("Name")
$curPub = $idNode.GetAttribute("Publisher")
$curPubDisplay = $pubDisplayNode.InnerText

if (-not $AllowPlaceholders) {
  if ($curName -match "PLACEHOLDER" -or $curPub -match "PLACEHOLDER" -or $curPubDisplay -match "PLACEHOLDER") {
    throw "Segnaposto non sostituiti in AppxManifest.xml! Passa -IdentityName, -Publisher e -PublisherDisplayName presi da Partner Center -> Product identity (oppure usa -AllowPlaceholders solo per dry-run locale)."
  }
}

# 4. Prepara cartella di staging pulita
$distDir = Join-Path $scriptDir "out"
$stageDir = Join-Path $env:TEMP "lembo-msix-staging"
if (Test-Path -LiteralPath $stageDir) { Remove-Item -LiteralPath $stageDir -Recurse -Force }
New-Item -ItemType Directory -Path $stageDir -Force | Out-Null
New-Item -ItemType Directory -Path $distDir -Force | Out-Null

Copy-Item -LiteralPath $assetsDir -Destination (Join-Path $stageDir "Assets") -Recurse -Force

# Salva AppxManifest.xml in UTF-8 senza BOM
$stagedManifest = Join-Path $stageDir "AppxManifest.xml"
$xmlSettings = New-Object System.Xml.XmlWriterSettings
$xmlSettings.Indent = $true
$xmlSettings.Encoding = [System.Text.UTF8Encoding]::new($false)
$writer = [System.Xml.XmlWriter]::Create($stagedManifest, $xmlSettings)
$manifestXml.Save($writer)
$writer.Close()

# 5. Genera resources.pri PRIMA di copiare .exe/.dll (cosi indicizza solo Assets/)
if ($makePri -and (Test-Path -LiteralPath $priConfig)) {
  Write-Host ">> Generazione resources.pri con MakePri.exe..." -ForegroundColor Cyan
  $global:LASTEXITCODE = 0
  & $makePri new /pr $stageDir /cf $priConfig /mn $stagedManifest /of (Join-Path $stageDir "resources.pri") /o
  if ($LASTEXITCODE -ne 0) {
    Write-Host "ATTENZIONE: MakePri.exe ha restituito codice $LASTEXITCODE; procedo senza resources.pri aggiornato." -ForegroundColor Yellow
  }
} else {
  Write-Host "ATTENZIONE: MakePri.exe non trovato; salto generazione resources.pri (le scale DPI e altform-unplated richiedono MakePri)." -ForegroundColor Yellow
}

Copy-Item -LiteralPath $exePath -Destination (Join-Path $stageDir "win-dynamic-island.exe") -Force

# Copia eventuali DLL runtime affiancate (es. WebView2Loader.dll se presente)
$relDir = Split-Path -Parent $exePath
$dlls = Get-ChildItem -LiteralPath $relDir -Filter "*.dll" -File -ErrorAction SilentlyContinue
foreach ($dll in $dlls) {
  Copy-Item -LiteralPath $dll.FullName -Destination (Join-Path $stageDir $dll.Name) -Force
  Write-Host "  + DLL inclusa: $($dll.Name)"
}

# 6. Crea il pacchetto .msix non firmato (Microsoft Store lo firma gratuitamente!)
$outMsix = Join-Path $distDir "Lembo_$($msixVersion)_x64.msix"
if (Test-Path -LiteralPath $outMsix) { Remove-Item -LiteralPath $outMsix -Force }

Write-Host ">> Creazione pacchetto MSIX con MakeAppx.exe..." -ForegroundColor Cyan
$global:LASTEXITCODE = 0
& $makeAppx pack /d $stageDir /p $outMsix /o
if ($LASTEXITCODE -ne 0) {
  throw "MakeAppx.exe fallito (exit $LASTEXITCODE)."
}

# 7. Firma locale di TEST (SOLO per sideload sul proprio PC; NON caricare nello Store!)
if ($SelfSignTest) {
  if (-not $signTool) {
    throw "signtool.exe non trovato per -SelfSignTest."
  }
  Write-Host ">> Creazione/uso certificato autofirmato locale SOLO PER TEST ($curPub)..." -ForegroundColor Yellow
  $cert = Get-ChildItem Cert:\CurrentUser\My -CodeSigningCert |
    Where-Object { $_.Subject -eq $curPub -and $_.NotAfter -gt (Get-Date).AddDays(1) } |
    Select-Object -First 1

  if (-not $cert) {
    $cert = New-SelfSignedCertificate -Type Custom -Subject $curPub -KeyUsage DigitalSignature `
      -FriendlyName "Lembo Local MSIX Test" -CertStoreLocation "Cert:\CurrentUser\My" `
      -TextExtension @("2.5.29.37={text}1.3.6.1.5.5.7.3.3", "2.5.29.19={text}")
    Write-Host "  Certificato di test creato: Thumbprint=$($cert.Thumbprint)" -ForegroundColor Yellow
    Write-Host "  Per installare localmente in Windows (da PowerShell Admin, una sola volta):" -ForegroundColor Yellow
    Write-Host "  Export-Certificate -Cert Cert:\CurrentUser\My\$($cert.Thumbprint) -FilePath `"$distDir\LemboLocalTest.cer`"" -ForegroundColor Gray
    Write-Host "  Import-Certificate -FilePath `"$distDir\LemboLocalTest.cer`" -CertStoreLocation Cert:\LocalMachine\TrustedPeople" -ForegroundColor Gray
  }

  $global:LASTEXITCODE = 0
  & $signTool sign /fd SHA256 /sha1 $cert.Thumbprint /s My $outMsix
  if ($LASTEXITCODE -ne 0) {
    throw "Firma autofirmata di test fallita (exit $LASTEXITCODE)."
  }
  Write-Host ">> ATTENZIONE: questo MSIX autofirmato e' SOLO per test locale! Per Partner Center riesegui build-msix.ps1 SENZA -SelfSignTest." -ForegroundColor Yellow
}

$hash = (Get-FileHash -LiteralPath $outMsix -Algorithm SHA256).Hash
$sizeMB = [Math]::Round((Get-Item -LiteralPath $outMsix).Length / 1MB, 2)
Write-Host ""
Write-Host "Pacchetto MSIX pronto: $outMsix ($sizeMB MB)" -ForegroundColor Green
Write-Host "SHA-256: $hash" -ForegroundColor Green
