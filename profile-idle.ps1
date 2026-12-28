param(
  [ValidateSet("idle", "ultra", "media-paused", "media-playing", "media-live", "settings")]
  [string]$Scenario = "idle",
  [int]$SampleSec = 30
)
$ErrorActionPreference = "Continue"

Write-Host "=== SCENARIO: $Scenario (${SampleSec}s) ===" -ForegroundColor Cyan
$logicalCores = [Environment]::ProcessorCount
$gpuInfo = @(Get-CimInstance Win32_VideoController |
  Select-Object Name, CurrentHorizontalResolution, CurrentVerticalResolution, CurrentRefreshRate)
$gpuInfo | Format-Table -AutoSize
$hzTag = ($gpuInfo | ForEach-Object { "$($_.CurrentRefreshRate)Hz" }) -join "+"

$rootProcs = @(Get-Process -Name "win-dynamic-island" -ErrorAction SilentlyContinue)
if ($rootProcs.Count -eq 0) {
  Write-Host "ERRORE: win-dynamic-island.exe non in esecuzione." -ForegroundColor Red
  exit 1
}

$allWmi = @(Get-CimInstance Win32_Process | Select-Object ProcessId, ParentProcessId, Name, CommandLine)
$byPid = @{}
foreach ($w in $allWmi) { $byPid[[int]$w.ProcessId] = $w }

$targetIds = [System.Collections.Generic.HashSet[int]]::new()
$queue = [System.Collections.Generic.Queue[int]]::new()
foreach ($rp in $rootProcs) {
  if ($targetIds.Add([int]$rp.Id)) { $queue.Enqueue([int]$rp.Id) }
}
while ($queue.Count -gt 0) {
  $cur = $queue.Dequeue()
  foreach ($w in $allWmi) {
    if ([int]$w.ParentProcessId -eq $cur -and $targetIds.Add([int]$w.ProcessId)) {
      $queue.Enqueue([int]$w.ProcessId)
    }
  }
}

function Get-WdiRole([int]$ProcId, [string]$ProcName, [hashtable]$Map) {
  if ($ProcName -eq "win-dynamic-island") { return "RustHost" }
  $cmd = if ($Map.ContainsKey($ProcId)) { [string]$Map[$ProcId].CommandLine } else { "" }
  if ($cmd -match '--type=gpu-process') { return "WV2:GPU" }
  if ($cmd -match '--type=renderer')    { return "WV2:Renderer" }
  if ($cmd -match '--type=utility')     { return "WV2:Utility" }
  if ($cmd -match '--type=crashpad')    { return "WV2:Crashpad" }
  if ($ProcName -like "msedgewebview2*") { return "WV2:Browser" }
  return $ProcName
}

$startSnap = @{}
foreach ($id in $targetIds) {
  $pr = Get-Process -Id $id -ErrorAction SilentlyContinue
  if ($pr) {
    $startSnap[$id] = @{
      Cpu  = $pr.TotalProcessorTime.TotalSeconds
      Role = Get-WdiRole -ProcId $id -ProcName $pr.ProcessName -Map $byPid
    }
  }
}

$sw = [System.Diagnostics.Stopwatch]::StartNew()
$gpuTotals = @{}
$okGpuTicks = 0
$gpuIntervalSec = 5
while ($sw.Elapsed.TotalSeconds -lt $SampleSec) {
  $left = $SampleSec - $sw.Elapsed.TotalSeconds
  if ($left -le 0) { break }
  Start-Sleep -Seconds ([Math]::Min($gpuIntervalSec, [Math]::Ceiling($left)))
  try {
    $engines = Get-CimInstance -ClassName Win32_PerfFormattedData_GPUPerformanceCounters_GPUEngine -ErrorAction Stop
    $okGpuTicks++
    foreach ($e in $engines) {
      if ($e.Name -match 'pid_(\d+)_' -and $targetIds.Contains([int]$Matches[1])) {
        $p = [int]$Matches[1]
        $v = [double]$e.UtilizationPercentage
        if ($v -gt 0) {
          if (-not $gpuTotals.ContainsKey($p)) { $gpuTotals[$p] = 0.0 }
          $gpuTotals[$p] += $v
        }
      }
    }
  } catch { }
}
$sw.Stop()
$elapsedSec = [Math]::Max(0.1, $sw.Elapsed.TotalSeconds)

$rows = @()
$totCpuSec = 0.0; $totWs = 0.0; $totPriv = 0.0; $totHandles = 0; $totThreads = 0; $totGpu = 0.0
foreach ($id in $targetIds) {
  $pr = Get-Process -Id $id -ErrorAction SilentlyContinue
  if (-not $pr -or -not $startSnap.ContainsKey($id)) { continue }
  $dCpu = [Math]::Max(0.0, $pr.TotalProcessorTime.TotalSeconds - $startSnap[$id].Cpu)
  $ws = $pr.WorkingSet64 / 1MB
  $priv = $pr.PrivateMemorySize64 / 1MB
  $gpuAvg = if ($okGpuTicks -gt 0 -and $gpuTotals.ContainsKey($id)) { $gpuTotals[$id] / $okGpuTicks } else { 0.0 }
  $totCpuSec += $dCpu; $totWs += $ws; $totPriv += $priv
  $totHandles += $pr.HandleCount; $totThreads += $pr.Threads.Count; $totGpu += $gpuAvg
  $rows += [pscustomobject]@{
    PID     = $id
    Role    = $startSnap[$id].Role
    Cpu1C   = [Math]::Round(($dCpu / $elapsedSec) * 100, 2)
    GpuPct  = [Math]::Round($gpuAvg, 2)
    WsMB    = [Math]::Round($ws, 1)
    PrivMB  = [Math]::Round($priv, 1)
    Threads = $pr.Threads.Count
    Handles = $pr.HandleCount
  }
}

$rows | Sort-Object WsMB -Descending | Format-Table -AutoSize
$summary = [pscustomobject]@{
  Timestamp  = (Get-Date).ToString("yyyy-MM-dd HH:mm:ss")
  Scenario   = $Scenario
  RefreshHz  = $hzTag
  ElapsedSec = [Math]::Round($elapsedSec, 1)
  Cores      = $logicalCores
  ProcCount  = $rows.Count
  CpuTotPct  = [Math]::Round(($totCpuSec / ($elapsedSec * $logicalCores)) * 100, 2)
  Cpu1CPct   = [Math]::Round(($totCpuSec / $elapsedSec) * 100, 2)
  GpuTotPct  = if ($okGpuTicks -gt 0) { [Math]::Round($totGpu, 2) } else { "n/a" }
  WsTotMB    = [Math]::Round($totWs, 1)
  PrivTotMB  = [Math]::Round($totPriv, 1)
  Threads    = $totThreads
  Handles    = $totHandles
}
$summary | Format-List

$csv = Join-Path $env:USERPROFILE "Desktop\wdi-idle-profile.csv"
$summary | Export-Csv -Path $csv -Append -NoTypeInformation

$detailsCsv = Join-Path $env:USERPROFILE "Desktop\wdi-idle-profile-details.csv"
$detailRows = $rows | ForEach-Object {
  [pscustomobject]@{
    Timestamp = $summary.Timestamp
    Scenario  = $Scenario
    RefreshHz = $hzTag
    PID       = $_.PID
    Role      = $_.Role
    Cpu1C     = $_.Cpu1C
    GpuPct    = $_.GpuPct
    WsMB      = $_.WsMB
    PrivMB    = $_.PrivMB
    Threads   = $_.Threads
    Handles   = $_.Handles
  }
}
$detailRows | Export-Csv -Path $detailsCsv -Append -NoTypeInformation

Write-Host "Salvato in: $csv (campioni GPU validi: $okGpuTicks)" -ForegroundColor Green
Write-Host "Dettaglio per ruolo: $detailsCsv" -ForegroundColor Gray