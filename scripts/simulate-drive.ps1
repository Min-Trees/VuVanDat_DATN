param(
  [int]$DurationSeconds = 600,
  [int]$StepMs = 3000,
  [double]$KmPerHour = 25
)

$adb = 'C:\Users\npmin\AppData\Local\Android\Sdk\platform-tools\adb.exe'
if (-not (Test-Path $adb)) { $adb = 'adb' }

# Khoang cach giua 2 diem: speed(m/s) * thoi gian(s), do sang do kinh do,
# 1 do kinh do ~ 111km tai 16 do latitude.
$metersPerStep = ($KmPerHour / 3.6) * ($StepMs / 1000.0)
$lonStep = $metersPerStep / 111000.0
$lat0 = 16.1076
$lon0 = 108.3120
$deadline = (Get-Date).AddSeconds($DurationSeconds)

Write-Host "[VDBUS] Gia lap xe 43C-189.24 di chuyen ${KmPerHour} km/h trong ${DurationSeconds}s"
$dir = 1
$lon = $lon0
while ((Get-Date) -lt $deadline) {
  $lon += $lonStep * $dir
  if ($lon -gt 108.3300) { $dir = -1 }
  if ($lon -lt 108.3120) { $dir = 1 }
  & $adb -s emulator-5554 emu geo fix $lon $lat0 | Out-Null
  Start-Sleep -Milliseconds $StepMs
}
Write-Host '[VDBUS] Da xong'
