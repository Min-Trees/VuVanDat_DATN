param(
    [int]$WaitTimeoutSec = 60
)

$adbPath = "C:\Users\npmin\AppData\Local\Android\Sdk\platform-tools\adb.exe"

Write-Host "=== KIEM TRA TRANG THAI HE THONG & MAY AO ANDROID ===" -ForegroundColor Cyan

# 1. Kiem tra Port 5000 (Backend API)
$conn5000 = Test-NetConnection -ComputerName localhost -Port 5000 -WarningAction SilentlyContinue
Write-Host "1. Backend API (Port 5000): " -NoNewline
if ($conn5000.TcpTestSucceeded) {
    Write-Host "[ONLINE] San sang tai http://localhost:5000/swagger" -ForegroundColor Green
} else {
    Write-Host "[WAITING] Dang khoi dong..." -ForegroundColor Yellow
}

# 2. Kiem tra Port 3000 (Web Admin)
$conn3000 = Test-NetConnection -ComputerName localhost -Port 3000 -WarningAction SilentlyContinue
Write-Host "2. Web Admin (Port 3000):   " -NoNewline
if ($conn3000.TcpTestSucceeded) {
    Write-Host "[ONLINE] San sang tai http://localhost:3000" -ForegroundColor Green
} else {
    Write-Host "[WAITING] Dang khoi dong..." -ForegroundColor Yellow
}

# 3. Kiem tra May ao Android (ADB)
Write-Host "3. Android Emulator (ADB):  " -NoNewline
$devices = & $adbPath devices 2>&1
$hasEmulator = $false
$emulatorId = ""

if ($devices -match "(emulator-\d+)\s+device") {
    $hasEmulator = $true
    $emulatorId = $Matches[1]
    Write-Host "[ONLINE] Phat hien thiet bi: $emulatorId" -ForegroundColor Green
} elseif ($devices -match "(emulator-\d+)\s+offline") {
    Write-Host "[BOOTING] May ao dang khoi dong (offline)..." -ForegroundColor Yellow
} else {
    Write-Host "[WAITING] Dang cho may ao xuat hien..." -ForegroundColor Yellow
}

# 4. Neu emulator da online, chay adb reverse va khoi dong app mobile
if ($hasEmulator) {
    Write-Host "`nThiet lap adb reverse tcp:5000..." -ForegroundColor Cyan
    & $adbPath -s $emulatorId reverse tcp:5000 tcp:5000
    Write-Host "[OK] Da ket noi Port 5000 tu May ao sang Host API." -ForegroundColor Green
    
    # Kiem tra xem app mobile da duoc khoi chay tren emulator chua
    $runningFlutter = Get-Process -Name "flutter*", "dart*" -ErrorAction SilentlyContinue
    Write-Host "Kiem tra tien trinh Flutter Mobile tren $emulatorId..." -ForegroundColor Cyan
    
    Write-Host "Khoi chay Flutter Driver App tren $emulatorId..." -ForegroundColor Green
    Start-Process powershell -ArgumentList "-NoExit", "-Command", "`$Host.UI.RawUI.WindowTitle = '[VDBUS MOBILE ANDROID]'; Set-Location 'D:\Job\VuVanDat\mobile'; flutter run -d $emulatorId"
}
