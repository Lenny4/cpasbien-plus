# Cpasbien+ for Chrome / Edge / Brave on Windows, with daily automatic updates.
#
# Install (PowerShell, no administrator rights needed):
#   powershell -ExecutionPolicy Bypass -c "irm https://raw.githubusercontent.com/Lenny4/cpasbien-plus/main/scripts/install-windows.ps1 | iex"
#
# What it does:
#   1. downloads the latest release into %LOCALAPPDATA%\cpasbien-plus\extension
#   2. creates a scheduled task "Cpasbien+ mise a jour" that runs this script once a day
#      (and at the next opportunity if the PC was off) to install new releases there.
#   Chrome reads that folder at every start: new versions apply when Chrome restarts.
#   You load the folder once in chrome://extensions (developer mode).
#
# Other modes (once installed):
#   powershell -ExecutionPolicy Bypass -File "$env:LOCALAPPDATA\cpasbien-plus\update.ps1" -Mode update
#   powershell -ExecutionPolicy Bypass -File "$env:LOCALAPPDATA\cpasbien-plus\update.ps1" -Mode uninstall
param(
  [ValidateSet("install", "update", "uninstall")]
  [string]$Mode = "install"
)

$ErrorActionPreference = "Stop"
$ProgressPreference = "SilentlyContinue" # much faster Invoke-WebRequest on Windows PowerShell 5
try { [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12 } catch {}

$Repo = "Lenny4/cpasbien-plus"
$ScriptUrl = "https://raw.githubusercontent.com/$Repo/main/scripts/install-windows.ps1"
$Root = if ($env:CPBX_HOME) { $env:CPBX_HOME } else { Join-Path $env:LOCALAPPDATA "cpasbien-plus" }
$ExtDir = Join-Path $Root "extension"
$UpdateScript = Join-Path $Root "update.ps1"
$LogFile = Join-Path $Root "update.log"
$TaskName = "Cpasbien+ mise a jour"

function Write-Log([string]$Message) {
  $line = "{0}  {1}" -f (Get-Date -Format "yyyy-MM-dd HH:mm:ss"), $Message
  Write-Host $Message
  if (Test-Path $Root) {
    Add-Content -Path $LogFile -Value $line -Encoding UTF8
    # keep the log small
    $lines = Get-Content $LogFile -Encoding UTF8
    if ($lines.Count -gt 200) { $lines | Select-Object -Last 100 | Set-Content $LogFile -Encoding UTF8 }
  }
}

function Get-InstalledVersion {
  $manifest = Join-Path $ExtDir "manifest.json"
  if (-not (Test-Path $manifest)) { return $null }
  try { return [version]((Get-Content $manifest -Raw -Encoding UTF8 | ConvertFrom-Json).version) } catch { return $null }
}

function Get-LatestRelease {
  $release = Invoke-RestMethod -Uri "https://api.github.com/repos/$Repo/releases/latest" -Headers @{ "User-Agent" = "cpasbien-plus-updater" }
  $asset = $release.assets | Where-Object { $_.name -like "cpasbien-plus-chrome-*.zip" } | Select-Object -First 1
  if (-not $asset) { throw "No Chrome zip in release $($release.tag_name)" }
  return [pscustomobject]@{
    Version = [version]($release.tag_name.TrimStart("v"))
    Url     = $asset.browser_download_url
  }
}

function Install-Release($Release) {
  $tmp = Join-Path ([IO.Path]::GetTempPath()) ("cpasbien-plus-" + [guid]::NewGuid())
  New-Item -ItemType Directory -Path $tmp | Out-Null
  try {
    $zip = Join-Path $tmp "ext.zip"
    $unz = Join-Path $tmp "ext"
    Invoke-WebRequest -Uri $Release.Url -OutFile $zip -UseBasicParsing -Headers @{ "User-Agent" = "cpasbien-plus-updater" }
    Expand-Archive -Path $zip -DestinationPath $unz -Force
    if (-not (Test-Path (Join-Path $unz "manifest.json"))) { throw "manifest.json missing from the downloaded zip" }
    # Replace the folder's content but keep the folder itself: Chrome knows the extension by this path.
    New-Item -ItemType Directory -Path $ExtDir -Force | Out-Null
    Get-ChildItem -Path $ExtDir -Force | Remove-Item -Recurse -Force
    Copy-Item -Path (Join-Path $unz "*") -Destination $ExtDir -Recurse -Force
  }
  finally {
    Remove-Item -Path $tmp -Recurse -Force -ErrorAction SilentlyContinue
  }
}

function Update-Extension {
  $installed = Get-InstalledVersion
  $latest = Get-LatestRelease
  if ($installed -and $installed -ge $latest.Version) {
    Write-Log "Cpasbien+ $installed est a jour."
    return $false
  }
  Install-Release $latest
  if ($installed) { Write-Log "Cpasbien+ mis a jour : $installed -> $($latest.Version) (actif au prochain redemarrage de Chrome)." }
  else { Write-Log "Cpasbien+ $($latest.Version) telecharge." }
  return $true
}

function Register-UpdateTask {
  $action = New-ScheduledTaskAction -Execute "powershell.exe" `
    -Argument "-NoProfile -NonInteractive -WindowStyle Hidden -ExecutionPolicy Bypass -File `"$UpdateScript`" -Mode update"
  $trigger = New-ScheduledTaskTrigger -Daily -At "12:00"
  $settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries `
    -ExecutionTimeLimit (New-TimeSpan -Minutes 10)
  Register-ScheduledTask -TaskName $TaskName -Action $action -Trigger $trigger -Settings $settings `
    -Description "Installe les nouvelles versions de l'extension Cpasbien+ (github.com/$Repo)." -Force | Out-Null
}

switch ($Mode) {
  "install" {
    New-Item -ItemType Directory -Path $Root -Force | Out-Null
    # Keep a copy of this script for the scheduled task (works with "irm | iex" too).
    Invoke-WebRequest -Uri $ScriptUrl -OutFile $UpdateScript -UseBasicParsing -Headers @{ "User-Agent" = "cpasbien-plus-updater" }
    Update-Extension | Out-Null
    $taskOk = $true
    try { Register-UpdateTask } catch { $taskOk = $false; Write-Log "Attention : tache planifiee non creee ($($_.Exception.Message)). Les mises a jour automatiques ne fonctionneront pas." }
    try { Set-Clipboard -Value $ExtDir } catch {}
    Write-Host ""
    Write-Host "Termine. Derniere etape, une seule fois :" -ForegroundColor Green
    Write-Host "  1. Ouvrez chrome://extensions (Edge : edge://extensions, Brave : brave://extensions)"
    Write-Host "  2. Activez le Mode developpeur"
    Write-Host "  3. Cliquez sur 'Charger l'extension non empaquetee' et choisissez ce dossier :"
    Write-Host "       $ExtDir" -ForegroundColor Yellow
    Write-Host "     (le chemin a ete copie dans le presse-papiers : collez-le dans la barre d'adresse de la fenetre)"
    if ($taskOk) { Write-Host "Les nouvelles versions seront installees automatiquement chaque jour, et prises en compte au redemarrage de Chrome." }
  }
  "update" {
    try { Update-Extension | Out-Null }
    catch { Write-Log "Echec de la mise a jour : $($_.Exception.Message)"; exit 1 }
  }
  "uninstall" {
    try { Unregister-ScheduledTask -TaskName $TaskName -Confirm:$false -ErrorAction Stop } catch {}
    Remove-Item -Path $Root -Recurse -Force -ErrorAction SilentlyContinue
    Write-Host "Tache planifiee et fichiers supprimes. Retirez aussi l'extension dans chrome://extensions."
  }
}
