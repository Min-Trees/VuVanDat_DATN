param()

$adb = "C:\Users\npmin\AppData\Local\Android\Sdk\platform-tools\adb.exe"

# 1. Kiem tra xem Backend API co dang chay khong
$p5000 = Test-NetConnection -ComputerName localhost -Port 5000 -WarningAction SilentlyContinue
if (-not $p5000.TcpTestSucceeded) {
    Write-Host "[1/3] Khoi dong Backend API (.NET 8) tren port 5000..." -ForegroundColor Cyan
    Start-Process "D:\Job\VuVanDat\scripts\start-backend.bat"
} else {
    Write-Host "[1/3] Backend API da san sang tren port 5000." -ForegroundColor Green
}

# 2. Kiem tra xem Web Admin co dang chay khong
$p3000 = Test-NetConnection -ComputerName localhost -Port 3000 -WarningAction SilentlyContinue
if (-not $p3000.TcpTestSucceeded) {
    Write-Host "[2/3] Khoi dong Web Admin (React Vite) tren port 3000..." -ForegroundColor Cyan
    Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd 'D:\Job\VuVanDat\web\admin'; npm run dev"
} else {
    Write-Host "[2/3] Web Admin da san sang tren port 3000." -ForegroundColor Green
}

# 3. Kiem tra May ao Android
Write-Host "[3/3] Kiem tra May ao Android Pixel 5..." -ForegroundColor Cyan
$maxWait = 60
$waited = 0
$deviceOnline = $false
$targetDeviceId = ""

while ($waited -lt $maxWait) {
    $devOutput = & $adb devices 2>&1
    if ($devOutput -match "(emulator-\d+)\s+device") {
        $deviceOnline = $true
        $targetDeviceId = $Matches[1]
        Write-Host "[OK] May ao Android $targetDeviceId da online va san sang!" -ForegroundColor Green
        break
    } elseif ($devOutput -match "(emulator-\d+)\s+offline") {
        Write-Host "  May ao dang boot (offline)... Cho 3 giay..." -ForegroundColor Yellow
    } else {
        # Neu chua co tien trinh qemu/emulator thi bat
        $qemu = Get-Process -Name "qemu*", "emulator*" -ErrorAction SilentlyContinue
        if (-not $qemu) {
            Write-Host "  Khoi dong tien trinh emulator Pixel_5..." -ForegroundColor Yellow
            Start-Process "C:\Users\npmin\AppData\Local\Android\Sdk\emulator\emulator.exe" -ArgumentList "-avd", "Pixel_5"
        }
        Write-Host "  Dang cho may ao xuat hien tren ADB..." -ForegroundColor Yellow
    }
    Start-Sleep -Seconds 3
    $waited += 3
}

if ($deviceOnline) {
    Write-Host "Thiet lap ADB Reverse Port 5000 cho may ao $targetDeviceId..." -ForegroundColor Cyan
    & $adb -s $targetDeviceId reverse tcp:5000 tcp:5000
    Write-Host "[OK] Hoan tat adb reverse tcp:5000." -ForegroundColor Green

    # Kiem tra xem app mobile da chay chua, neu chua thi chay
    Write-Host "Khoi chay Flutter Driver App tren $targetDeviceId..." -ForegroundColor Cyan
    Start-Process "D:\Job\VuVanDat\scripts\start-mobile-android.bat"
} else {
    Write-Host "[CANH BAO] May ao Android chua boot kip sau $maxWait giay. Vui long kiem tra cua so Emulator!" -ForegroundColor Magenta
}

# 4. Kiem tra lai Port 5000 va 3000
Start-Sleep -Seconds 3
$p5000Final = Test-NetConnection -ComputerName localhost -Port 5000 -WarningAction SilentlyContinue
$p3000Final = Test-NetConnection -ComputerName localhost -Port 3000 -WarningAction SilentlyContinue

Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host "           TRANG THAI CAC DICH VU DANG CHAY               " -ForegroundColor Cyan
Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host ("1. Backend API (Port 5000):   " + $(if ($p5000Final.TcpTestSucceeded) { "[ONLINE] http://localhost:5000/swagger" } else { "[WAITING]" })) -ForegroundColor $(if ($p5000Final.TcpTestSucceeded) { "Green" } else { "Yellow" })
Write-Host ("2. Web Admin (Port 3000):     " + $(if ($p3000Final.TcpTestSucceeded) { "[ONLINE] http://localhost:3000" } else { "[WAITING]" })) -ForegroundColor $(if ($p3000Final.TcpTestSucceeded) { "Green" } else { "Yellow" })
Write-Host ("3. Android Emulator (Pixel 5):" + $(if ($deviceOnline) { "[RUNNING] App dang duoc build & deploy len $targetDeviceId" } else { "[PENDING]" })) -ForegroundColor $(if ($deviceOnline) { "Green" } else { "Yellow" })
Write-Host "==========================================================" -ForegroundColor Cyan

# Mo trinh duyet Web Admin
if ($p3000Final.TcpTestSucceeded) {
    Start-Process "http://localhost:3000"
}
