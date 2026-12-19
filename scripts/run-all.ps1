# =============================================================================
# VDBUS LOGISTICS - SCRIPT CHAY NHANH HE THONG + SEED DATABASE
# =============================================================================
# Cach dung:
#   powershell -ExecutionPolicy Bypass -File scripts\run-all.ps1
#   powershell -ExecutionPolicy Bypass -File scripts\run-all.ps1 -Fresh   # xoa sach roi seed lai
#   powershell -ExecutionPolicy Bypass -File scripts\run-all.ps1 -NoSeed  # chi khoi dong dich vu
#
# Mac dinh: khoi dong PostgreSQL, Backend (5000), Web Admin (3000),
#           Web Shipper (3001), Emulator Pixel_5 + Flutter driver app,
#           va seed database (idempotent, co the chay lai nhieu lan).
# =============================================================================

[CmdletBinding()]
param(
    [switch]$Fresh,      # TRUNCATE toan bo bang truoc khi seed (mac dinh KHONG xoa)
    [switch]$NoSeed,     # Bo qua buoc seed database
    [switch]$NoMobile,   # Bo qua emulator + Flutter app
    [switch]$Restart,    # Stop process/service cu trước khi start lai
    [string]$DbPassword = 'vdbus_secret_password_change_in_prod',
    [string]$PostgresPassword = 'postgres'  # password postgres de tao role/DB lan dau
)

$ErrorActionPreference = 'Stop'
$Root = Split-Path -Parent $PSScriptRoot
$Logs = Join-Path $Root 'logs'
if (-not (Test-Path $Logs)) { New-Item -ItemType Directory -Path $Logs -Force | Out-Null }

# Doc secrets local (khong commit): infra\.env.local -> bien moi truong cho backend.
# Dung de truyen GROQ_API_KEY ma khong hard-code trong appsettings.
$localEnv = Join-Path $Root 'infra\.env.local'
if (Test-Path $localEnv) {
    foreach ($line in Get-Content $localEnv) {
        if ($line -match '^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$') {
            [Environment]::SetEnvironmentVariable($Matches[1], $Matches[2], 'Process')
        }
    }
    Write-Host '    [OK] Da nap infra\.env.local' -ForegroundColor Green
}
if (-not $env:ASPNETCORE_ENVIRONMENT) { $env:ASPNETCORE_ENVIRONMENT = 'Development' }

function Write-Step($msg) { Write-Host "`n==> $msg" -ForegroundColor Cyan }
function Write-Ok($msg)   { Write-Host "    [OK] $msg" -ForegroundColor Green }
function Write-Warn2($msg){ Write-Host "    [WARN] $msg" -ForegroundColor Yellow }

function Test-Port($port) {
    try { $c = New-Object Net.Sockets.TcpClient; $c.Connect('127.0.0.1', $port); $c.Close(); return $true }
    catch { return $false }
}

function Wait-Port($port, $timeoutSec, $label) {
    for ($i = 0; $i -lt $timeoutSec; $i++) {
        if (Test-Port $port) { Write-Ok "$label san sang (port $port, ${i}s)"; return $true }
        Start-Sleep -Seconds 1
    }
    Write-Warn2 "$label khong len sau $timeoutSec s (port $port)"
    return $false
}

# --- Tu dong tim SDK (de chay duoc tren may khac) ---
function Resolve-FlutterSdk {
    if ($env:FLUTTER_ROOT -and (Test-Path (Join-Path $env:FLUTTER_ROOT 'bin\cache\dart-sdk\bin\dart.exe'))) { return $env:FLUTTER_ROOT }
    $cmd = Get-Command flutter -ErrorAction SilentlyContinue
    if ($cmd) {
        $dir = $cmd.Source
        for ($i = 0; $i -lt 6 -and $dir; $i++) {
            if (Test-Path (Join-Path $dir 'bin\cache\dart-sdk\bin\dart.exe')) { return $dir }
            $dir = Split-Path -Parent $dir
        }
    }
    return $null
}
function Resolve-Adb {
    if ($env:ANDROID_HOME) { $p = Join-Path $env:ANDROID_HOME 'platform-tools\adb.exe'; if (Test-Path $p) { return $p } }
    $p = Join-Path $env:LOCALAPPDATA 'Android\Sdk\platform-tools\adb.exe'
    if (Test-Path $p) { return $p }
    $cmd = Get-Command adb.exe -ErrorAction SilentlyContinue
    if ($cmd) { return $cmd.Source }
    return $null
}
$FlutterSdk = Resolve-FlutterSdk
$AdbExe = Resolve-Adb

function Start-Background($filePath, $argsText, $workDir, $logName) {
    $out = Join-Path $Logs "$logName.out.log"
    $err = Join-Path $Logs "$logName.err.log"
    $exe = $filePath
    if ($filePath -eq 'npm') {
        $exe = (Get-Command node.exe -ErrorAction SilentlyContinue).Source
        if (-not $exe) { $exe = 'C:\Program Files\nodejs\node.exe' }
        $viteJs = Join-Path $Root 'node_modules\vite\bin\vite.js'
        # argsText da la mang: [port, configPath]
        $arguments = @($viteJs, '--host', '--port', $argsText[0], '--config', $argsText[1])
    } elseif ($filePath -eq 'flutter') {
        if (-not $FlutterSdk) { throw 'Khong tim thay Flutter SDK (dat FLUTTER_ROOT hoac them flutter vao PATH)' }
        $exe = Join-Path $FlutterSdk 'bin\cache\dart-sdk\bin\dart.exe'
        $tool = Join-Path $FlutterSdk 'packages\flutter_tools\bin\flutter_tools.dart'
        $arguments = @($tool, 'run', '-d', 'emulator-5554', '--no-hot')
    } else { $arguments = @($argsText) }
    $p = Start-Process -FilePath $exe -ArgumentList $arguments `
        -WorkingDirectory $workDir -WindowStyle Hidden `
        -RedirectStandardOutput $out -RedirectStandardError $err -PassThru
    Write-Ok "$logName started (PID $($p.Id))"
    return $p
}

# ------------------------------------------------------------------ 1. DB
Write-Step '1/6 Khoi dong PostgreSQL'
$pgSvc = Get-Service -Name 'postgresql-x64-*' -ErrorAction SilentlyContinue | Select-Object -First 1
if (-not $pgSvc) { throw 'Khong tim thay service PostgreSQL' }
if ($pgSvc.Status -ne 'Running') { Start-Service $pgSvc.Name; Write-Ok "Started $($pgSvc.Name)" }
else { Write-Ok "PostgreSQL da chay ($($pgSvc.Name))" }
Wait-Port 5432 20 'PostgreSQL' | Out-Null

# Tu dong tim psql.exe (khong can PATH)
$script:psqlExe = @(
    (Get-Command psql.exe -ErrorAction SilentlyContinue).Source,
    'C:\Program Files\PostgreSQL\17\bin\psql.exe',
    'C:\Program Files\PostgreSQL\16\bin\psql.exe',
    'C:\Program Files\PostgreSQL\15\bin\psql.exe'
) | Where-Object { $_ -and (Test-Path $_) } | Select-Object -First 1
if (-not $script:psqlExe) { throw 'Khong tim thay psql.exe' }
Write-Ok "psql: $script:psqlExe"

# Kiem tra DB ton tai; neu chua thi tu dong chay setup-local-db.sql bang user postgres
$env:PGPASSWORD = $DbPassword
$dbCheck = & $script:psqlExe -h localhost -p 5432 -U vdbus_admin -d vdbus_logistics -At -c 'SELECT 1' 2>&1
if ($LASTEXITCODE -ne 0) {
    Write-Warn2 'Chua co database/role - dang tu dong setup bang user postgres...'
    $env:PGPASSWORD = $PostgresPassword
    $setupSql = Join-Path $PSScriptRoot 'setup-local-db.sql'
    & $script:psqlExe -h localhost -p 5432 -U postgres -v ON_ERROR_STOP=1 -f $setupSql 2>&1 | Out-Null
    if ($LASTEXITCODE -ne 0) { throw "Setup DB that bai. Thu lai: psql -U postgres -f scripts\setup-local-db.sql" }
    Write-Ok 'Da tao role vdbus_admin + database vdbus_logistics'
    $env:PGPASSWORD = $DbPassword
}

# ------------------------------------------------------------------ 2. BACKEND (truoc seed de tao schema)
Write-Step '2/6 Khoi dong Backend API (port 5000) - tao schema DB'
if ($Restart -and (Test-Port 5000)) {
    Get-NetTCPConnection -LocalPort 5000 -State Listen -ErrorAction SilentlyContinue |
        ForEach-Object { Stop-Process -Id $_.OwningProcess -Force -ErrorAction SilentlyContinue }
    Start-Sleep -Seconds 2
}
if (-not (Test-Port 5000)) {
    Start-Background 'dotnet' 'run --no-launch-profile --urls http://localhost:5000' `
        (Join-Path $Root 'backend\src\VDBus.Api') 'backend'
    Wait-Port 5000 120 'Backend API' | Out-Null
} else { Write-Ok 'Backend da chay san' }

# Doi schema duoc tao boi SchemaBootstrapper (truy van bang ChecklistItems)
$schemaReady = $false
for ($i = 0; $i -lt 120; $i++) {
    $env:PGPASSWORD = $DbPassword
    $chk = & $script:psqlExe -h localhost -p 5432 -U vdbus_admin -d vdbus_logistics -At `
        -c "SELECT count(*) FROM information_schema.tables WHERE table_schema='public' AND table_name='ChecklistItems'" 2>&1
    if ([int]$chk -ge 1) { $schemaReady = $true; Write-Ok "Schema san sang (${i}s)"; break }
    Start-Sleep -Seconds 1
}
if (-not $schemaReady) { throw 'Schema khong duoc tao sau 120s - kiem tra logs\backend.err.log' }

# ------------------------------------------------------------------ 2. SEED
if (-not $NoSeed) {
    Write-Step '3/6 Seed database'
    $psql = $script:psqlExe

    $env:PGPASSWORD = $DbPassword
    $dbArgs = @('-h','localhost','-p','5432','-U','vdbus_admin','-d','vdbus_logistics')

    if ($Fresh) {
        Write-Warn2 'Fresh: dang xoa toan bo du lieu (TRUNCATE 104 bang)...'
        & $psql @dbArgs -v ON_ERROR_STOP=1 -f (Join-Path $PSScriptRoot 'reset-all-data.sql') 2>&1 | Out-Null
        if ($LASTEXITCODE -ne 0) { throw 'TRUNCATE that bai' }
        Write-Ok 'Da xoa sach du lieu'
    }

    # Thu tu seed: master -> incidents -> business-real (deu idempotent).
    $seedFiles = @('seed-master-data.sql', 'seed-incidents.sql', 'seed-business-real.sql')
    foreach ($f in $seedFiles) {
        $path = Join-Path $PSScriptRoot $f
        if (-not (Test-Path $path)) { Write-Warn2 "Thieu $f - bo qua"; continue }
        Write-Host "    -> $f" -ForegroundColor White
        $result = & $psql @dbArgs -v ON_ERROR_STOP=1 -f $path 2>&1
        if ($LASTEXITCODE -ne 0) {
            Write-Warn2 "$f loi: $($result | Select-Object -Last 3)"
            if (-not $Fresh) { Write-Warn2 'van tiep tuc (du lieu cu van dung)' }
            else { throw "Seed that bai: $f" }
        } else { Write-Ok "$f thanh cong" }
    }

    # Sau seed: sua mojibake (UTF-8 doc nhu Latin-1/CP1252 tu cac script cu), idempotent.
    $fixMojibake = Join-Path $PSScriptRoot 'fix-mojibake.sql'
    if (Test-Path $fixMojibake) {
        & $psql @dbArgs -v ON_ERROR_STOP=1 -f $fixMojibake 2>&1 | Out-Null
        Write-Ok 'Da kiem tra/sua mojibake du lieu'
    }

    $counts = & $psql @dbArgs -At -c 'SELECT count(*) FROM pg_stat_user_tables WHERE n_live_tup > 0' 2>&1
    Write-Ok "Bang co du lieu: $counts / 104"
}

# ------------------------------------------------------------------ 4. WEB
Write-Step '4/6 Khoi dong Web Admin (3000) + Web Shipper (3001)'
foreach ($app in @(@{Port=3000; Dir='web\admin'; Name='web-admin'}, @{Port=3001; Dir='web\shipper'; Name='web-shipper'})) {
    if (Test-Port $app.Port) { Write-Ok "$($app.Name) da chay san"; continue }
    Start-Background 'npm' @($app.Port, (Join-Path $Root "$($app.Dir)\vite.config.ts")) `
        (Join-Path $Root $app.Dir) $app.Name
    Wait-Port $app.Port 45 $app.Name | Out-Null
}

# ------------------------------------------------------------------ 5. MOBILE
if (-not $NoMobile) {
    Write-Step '5/6 Khoi dong Emulator + Flutter driver app'
    $adb = $AdbExe
    $sdkRoot = if ($AdbExe) { Split-Path -Parent (Split-Path -Parent $AdbExe) } elseif ($env:ANDROID_HOME) { $env:ANDROID_HOME } else { Join-Path $env:LOCALAPPDATA 'Android\Sdk' }
    $emulatorExe = Join-Path $sdkRoot 'emulator\emulator.exe'
    # adb ghi "daemon not running" ra stderr -> $ErrorActionPreference=Stop se throw.
    # cmd /c + 2>n1 chặn stderr, chi lay stdout danh sach device.
    function Get-AdbDevices {
        if (-not $script:AdbExe) { return '' }
        try {
            $out = & cmd /c "`"$script:AdbExe`" devices 2>nul"
            return ($out -join "`n")
        } catch { return '' }
    }
    if ($adb -and (Get-AdbDevices | Select-String 'emulator-\d+\s+device')) {
        Write-Ok 'Emulator da chay (emulator-5554)'
    } elseif (Test-Path $emulatorExe) {
        Write-Host '    -> Khoi dong AVD Pixel_5...' -ForegroundColor White
        Start-Background $emulatorExe '-avd Pixel_5' (Split-Path $emulatorExe) 'emulator'
        for ($i = 0; $i -lt 90; $i++) {
            Start-Sleep -Seconds 2
            if (Get-AdbDevices | Select-String 'emulator-\d+\s+device') { Write-Ok "Emulator ready (${i}x2s)"; break }
        }
    } else { Write-Warn2 'Khong tim thay adb/emulator - bo qua mobile' }

    if (Test-Port 5000) {
        Start-Background 'flutter' 'run -d emulator-5554 --no-hot' `
            (Join-Path $Root 'mobile') 'flutter'
        Write-Ok 'Flutter app dang build/cai dat (xem logs\flutter.out.log)'
    } else { Write-Warn2 'Backend chua san sang - khong launch Flutter' }
}

Write-Host "`n=============================================================================" -ForegroundColor Green
Write-Host ' HE THONG DA KHOI DONG' -ForegroundColor Green
Write-Host '   Backend API : http://localhost:5000' -ForegroundColor White
Write-Host '   Web Admin   : http://localhost:3000' -ForegroundColor White
Write-Host '   Web Shipper : http://localhost:3001' -ForegroundColor White
Write-Host '   Logs        : logs\' -ForegroundColor White
Write-Host '=============================================================================' -ForegroundColor Green
