# Restart backend API voi schema bootstrap + seed du lieu tham chieu.
# Usage: powershell -ExecutionPolicy Bypass -File scripts/restart-backend.ps1

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$apiProj = Join-Path $root 'backend\src\VDBus.Api\VDBus.Api.csproj'
$log = Join-Path $root 'backend\backend.log'

Write-Host '[1/4] Dung tien trinh VDBus.Api cu...'
Get-Process -Name 'VDBus.Api' -ErrorAction SilentlyContinue | Stop-Process -Force
Start-Sleep -Seconds 3

Write-Host '[2/4] Build...'
Push-Location (Join-Path $root 'backend')
dotnet build $apiProj -v q --nologo
if ($LASTEXITCODE -ne 0) { Pop-Location; throw 'Build that bai.' }
Pop-Location

Write-Host '[3/4] Khoi dong API...'
Start-Process -FilePath 'cmd.exe' `
  -ArgumentList '/c', "dotnet run --project `"$apiProj`" --launch-profile http > `"$log`" 2>&1" `
  -WorkingDirectory $root -WindowStyle Hidden

Write-Host '[4/4] Cho API san sang...'
$ok = $false
for ($i = 0; $i -lt 40; $i++) {
  Start-Sleep -Seconds 2
  try {
    $r = Invoke-WebRequest -Uri 'http://localhost:5000/health' -UseBasicParsing -TimeoutSec 3
    if ($r.StatusCode -eq 200) { $ok = $true; break }
  } catch { }
}
if ($ok) { Write-Host 'API da san sang tren http://localhost:5000' -ForegroundColor Green }
else { Write-Host 'API chua san sang, kiem tra backend\backend.log' -ForegroundColor Yellow }

Select-String -Path $log -Pattern 'Seed:|Now listening' | ForEach-Object { $_.Line }
