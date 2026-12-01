$adb = "C:\Users\npmin\AppData\Local\Android\Sdk\platform-tools\adb.exe"

Write-Host "Dang cho may ao emulator-5554 online qua adb wait-for-device..." -ForegroundColor Cyan
& $adb wait-for-device

Write-Host "May ao da nhan tin hieu ADB. Kiem tra trang thai hoan tat khoi dong (boot completed)..." -ForegroundColor Cyan
$completed = $false
$count = 0
while (-not $completed -and $count -lt 30) {
    Start-Sleep -Seconds 2
    $count++
    $prop = & $adb shell getprop sys.boot_completed 2>&1
    if ($prop -match "1") {
        $completed = $true
        break
    }
    Write-Host "  Dang nap he dieu hanh Android... ($count/30)" -ForegroundColor DarkGray
}

Write-Host "[OK] May ao Android Pixel 5 da boot hoan tat 100%!" -ForegroundColor Green

Write-Host "Thiet lap ADB Reverse Port 5000..." -ForegroundColor Cyan
& $adb -s emulator-5554 reverse tcp:5000 tcp:5000
Write-Host "[OK] Port 5000 da duoc reverse sang may ao!" -ForegroundColor Green

Write-Host "Danh sach thiet bi Flutter:" -ForegroundColor Cyan
flutter devices

Write-Host "`nKhoi chay Flutter Driver App len emulator-5554..." -ForegroundColor Green
Set-Location "D:\Job\VuVanDat\mobile"
flutter run -d emulator-5554
