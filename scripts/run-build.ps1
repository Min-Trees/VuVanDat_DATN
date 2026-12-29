# =============================================================================
# VDBUS - RUN QUICK (DB + SEED + BACKEND + WEB ADMIN + AUTO MOBILE + DUMP & PUSH)
# =============================================================================
# Luong chay nhanh 1 lenh (khong can Android Studio):
#   1. Kiem tra / khoi dong PostgreSQL (:5432)
#   2. Nap seed database (pg_restore tu file dump co san, hoac cac file seed SQL)
#   3. Build & chay Backend API (:5000) + SignalR /hubs/telematics
#   4. Build & chay Web Admin (:3010)
#   5. Tu dong tim thiet bi Android / khoi dong AVD, cai APK, adb reverse,
#      mo app tai xe va bat mo phong (du lieu realtime len Web Admin)
#   6. Dump lai database (bao gom telemetry realtime) -> commit & push len git
#
# Cach dung:
#   powershell -ExecutionPolicy Bypass -File scripts\run-build.ps1
#   powershell -ExecutionPolicy Bypass -File scripts\run-build.ps1 -SkipBuild
#   powershell -ExecutionPolicy Bypass -File scripts\run-build.ps1 -NoMobile
#   powershell -ExecutionPolicy Bypass -File scripts\run-build.ps1 -NoPush
#   powershell -ExecutionPolicy Bypass -File scripts\run-build.ps1 -SeedSql
# =============================================================================

[CmdletBinding()]
param(
    [int]$Port = 3010,
    [int]$ApiPort = 5000,
    [string]$DbPassword = 'vdbus_secret_password_change_in_prod',
    [string]$DbName = 'vdbus_logistics',
    [string]$DbUser = 'vdbus_admin',
    [string]$PgBin = 'C:\Program Files\PostgreSQL\17\bin',
    [string]$AndroidSdk,       # tu dong do neu bo trong
    [string]$FlutterSdk,       # tu dong do neu bo trong
    [string]$AdbDevice,        # serial cu the; bo trong = chon thiet bi dau tien
    [string]$AvdName = 'Pixel_5',
    [switch]$SkipBuild,
    [switch]$SkipSeed,
    [switch]$SeedSql,   # dung cac file scripts\seed-*.sql thay vi pg_restore
    [switch]$NoMobile,  # bo qua buoc cai/app mobile
    [switch]$NoPush,    # chi tao dump + commit local, khong push
    [string]$CommitMessage = 'chore(seed): update seeded database dump'
)

$ErrorActionPreference = 'Stop'
$Root = Split-Path -Parent $PSScriptRoot
$Logs = Join-Path $Root 'logs'
$Backups = Join-Path $Root 'backups'
if (-not (Test-Path $Logs)) { New-Item -ItemType Directory -Path $Logs -Force | Out-Null }
if (-not (Test-Path $Backups)) { New-Item -ItemType Directory -Path $Backups -Force | Out-Null }

function Test-Port([int]$p) {
    $c = New-Object Net.Sockets.TcpClient
    try { $c.Connect('127.0.0.1', $p); $c.Close(); return $true } catch { return $false }
}
function Write-Step($msg) { Write-Host "`n=== $msg ===" -ForegroundColor Cyan }
function Write-Ok($msg)   { Write-Host "[OK] $msg" -ForegroundColor Green }
function Write-Warn($msg) { Write-Host "[WARN] $msg" -ForegroundColor Yellow }

# Doc secret local (Groq / DB) neu co
$localEnv = Join-Path $Root 'infra\.env.local'
if (Test-Path $localEnv) {
    foreach ($line in Get-Content $localEnv) {
        if ($line -match '^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$') {
            [Environment]::SetEnvironmentVariable($Matches[1], $Matches[2], 'Process')
        }
    }
}

# Tim PostgreSQL tools (tu do moi phien ban cai dat, khong phu thuoc PATH)
$psqlInPath = (Get-Command psql.exe -ErrorAction SilentlyContinue).Source
$pgBinsList = New-Object System.Collections.Generic.List[string]
if ($PgBin -and (Test-Path $PgBin)) { $pgBinsList.Add($PgBin) }
if ($psqlInPath) { $pgBinsList.Add((Split-Path -Parent $psqlInPath)) }
Get-ChildItem 'C:\Program Files\PostgreSQL' -Directory -ErrorAction SilentlyContinue |
    Sort-Object Name -Descending | ForEach-Object {
        $b = Join-Path $_.FullName 'bin'
        if (Test-Path (Join-Path $b 'psql.exe')) { $pgBinsList.Add($b) }
    }
$pgBins = @($pgBinsList | Select-Object -Unique)

function Find-PgTool([string]$name) {
    $cmd = Get-Command $name -ErrorAction SilentlyContinue
    if ($cmd) { return $cmd.Source }
    foreach ($b in $pgBins) {
        $p = [IO.Path]::Combine($b, $name)
        if (Test-Path -LiteralPath $p) { return $p }
    }
    return $null
}
$psql = Find-PgTool 'psql.exe'
$pgDump = Find-PgTool 'pg_dump.exe'
$pgRestore = Find-PgTool 'pg_restore.exe'
if (-not $psql) { throw 'Khong tim thay psql.exe (cai PostgreSQL hoac truyen -PgBin)' }
$env:PGPASSWORD = $DbPassword
$dbArgs = @('-h', 'localhost', '-p', '5432', '-U', $DbUser, '-d', $DbName)

# Tim Node/npm va dam bao node_modules duoc cai dat (co the chay tu may khac)
function Resolve-NodeTool([string]$name) {
    $local = Join-Path $Root "node_modules\.bin\$name.cmd"
    if (Test-Path $local) { return $local }
    $cmd = Get-Command $name -ErrorAction SilentlyContinue
    if ($cmd) { return $cmd.Source }
    foreach ($candidate in @('C:\Program Files\nodejs', "$env:LOCALAPPDATA\Programs\nodejs")) {
        $p = Join-Path $candidate "$name.cmd"
        if (Test-Path $p) { return $p }
    }
    return $null
}
$env:Path = ( @('C:\Program Files\nodejs', "$env:LOCALAPPDATA\Programs\nodejs", (Join-Path $Root 'node_modules\.bin')) +
    ($env:Path -split ';' | Where-Object { $_ }) ) -join ';'
$npmCmd = Resolve-NodeTool 'npm.cmd'

# Tim Android SDK / Flutter SDK / adb (tu do tren may khac, khong can Android Studio)
function Resolve-AndroidSdk {
    if ($AndroidSdk -and (Test-Path (Join-Path $AndroidSdk 'platform-tools\adb.exe'))) { return $AndroidSdk }
    $candidates = @(
        $env:ANDROID_HOME, $env:ANDROID_SDK_ROOT,
        (Join-Path $env:LOCALAPPDATA 'Android\Sdk'),
        (Join-Path $env:USERPROFILE 'Android\Sdk'),
        'C:\Android\Sdk', 'C:\Android\android-sdk', 'D:\Android\Sdk'
    )
    foreach ($c in $candidates) {
        if ($c -and (Test-Path (Join-Path $c 'platform-tools\adb.exe'))) { return $c }
    }
    return $null
}
function Resolve-FlutterSdk {
    if ($FlutterSdk -and (Test-Path (Join-Path $FlutterSdk 'bin\flutter.bat'))) { return $FlutterSdk }
    if ($env:FLUTTER_ROOT -and (Test-Path (Join-Path $env:FLUTTER_ROOT 'bin\flutter.bat'))) { return $env:FLUTTER_ROOT }
    $cmd = Get-Command flutter.bat -ErrorAction SilentlyContinue
    if ($cmd) {
        $dir = Split-Path -Parent $cmd.Source
        while ($dir) {
            if (Test-Path (Join-Path $dir 'bin\flutter.bat')) { return $dir }
            $parent = Split-Path -Parent $dir
            if ($parent -eq $dir) { break }
            $dir = $parent
        }
    }
    foreach ($c in @('C:\flutter', 'C:\src\flutter', 'D:\flutter', 'D:\Application\flutter_windows_3.35.5-stable')) {
        if (Test-Path (Join-Path $c 'bin\flutter.bat')) { return $c }
    }
    return $null
}
$script:SdkRoot = Resolve-AndroidSdk
$script:AdbExe = if ($script:SdkRoot) { Join-Path $script:SdkRoot 'platform-tools\adb.exe' } else { $null }
$script:FlutterSdk = Resolve-FlutterSdk
if ($script:SdkRoot) { Write-Ok "Android SDK: $($script:SdkRoot)" }
if ($script:FlutterSdk) { Write-Ok "Flutter SDK: $($script:FlutterSdk)" }

# Chon file dump seed moi nhat
function Get-LatestSeedDump {
    Get-ChildItem -Path $Backups -Filter '*.dump' -File |
        Where-Object { $_.Name -like '*seed*' -or $_.Name -like '*vdbus_logistics*' } |
        Sort-Object LastWriteTime -Descending | Select-Object -First 1
}

# ------------------------------------------------------------------ 1. DB
Write-Step '1/6 Kiem tra PostgreSQL (:5432)'
$pgSvc = Get-Service -Name 'postgresql-x64-*' -ErrorAction SilentlyContinue | Select-Object -First 1
if (-not $pgSvc) { throw 'Khong tim thay dich vu PostgreSQL.' }
if ($pgSvc.Status -ne 'Running') { Start-Service $pgSvc.Name; Write-Ok "Da bat $($pgSvc.Name)" }
else { Write-Ok "PostgreSQL dang chay ($($pgSvc.Name))" }

$dbOk = & $psql @dbArgs -At -c 'SELECT 1' 2>&1
if ($LASTEXITCODE -ne 0) {
    Write-Warn "Chua co DB/role $DbName - dang chay scripts\setup-local-db.sql..."
    $env:PGPASSWORD = 'postgres'
    & $psql -h localhost -p 5432 -U postgres -v ON_ERROR_STOP=1 `
        -f (Join-Path $PSScriptRoot 'setup-local-db.sql') 2>&1 | Out-Null
    if ($LASTEXITCODE -ne 0) { throw 'Setup DB that bai.' }
    $env:PGPASSWORD = $DbPassword
}
$tables = & $psql @dbArgs -At -c "SELECT count(*) FROM information_schema.tables WHERE table_schema='public'" 2>&1
Write-Ok "Schema san sang ($tables bang)"

# ------------------------------------------------------------------ 2. SEED
if (-not $SkipSeed) {
    Write-Step '2/6 Nap seed database'
    $seedDump = Get-LatestSeedDump
    if (-not $SeedSql -and $pgRestore -and $seedDump) {
        Write-Host "    -> Khoi phuc tu $($seedDump.Name) (pg_restore --clean --if-exists)" -ForegroundColor White
        $prevEap = $ErrorActionPreference
        $ErrorActionPreference = 'Continue'
        try {
            $restoreResult = & $pgRestore @dbArgs --clean --if-exists --no-owner --no-privileges $seedDump.FullName 2>&1
            $restoreErrors = @($restoreResult | Where-Object { $_ -is [string] -and $_ -match 'error:|FATAL' })
            if ($LASTEXITCODE -ne 0 -or $restoreErrors.Count -gt 0) {
                $restoreErrors | Select-Object -First 10 | Write-Warn
                Write-Warn 'pg_restore co loi - tiep tuc de backend kiem tra schema'
            } else { Write-Ok "Da nap seed tu $($seedDump.Name)" }
        } finally { $ErrorActionPreference = $prevEap }
    } else {
        $seedOrder = @(
            'seed-master-data.sql', 'seed-incidents.sql', 'seed-business-real.sql',
            'seed-fleet-real.sql', 'seed-gaps.sql', 'seed-business-upgrade.sql'
        )
        foreach ($f in $seedOrder) {
            $path = Join-Path $PSScriptRoot $f
            if (-not (Test-Path $path)) { continue }
            Write-Host "    -> $f" -ForegroundColor White
            & $psql @dbArgs -v ON_ERROR_STOP=1 -f $path 2>&1 | Out-Null
            if ($LASTEXITCODE -ne 0) { Write-Warn "$f co loi - bo qua (idempotent)" }
        }
        $fixMojibake = Join-Path $PSScriptRoot 'fix-mojibake.sql'
        if (Test-Path $fixMojibake) { & $psql @dbArgs -v ON_ERROR_STOP=1 -f $fixMojibake 2>&1 | Out-Null }
        Write-Ok 'Da nap seed tu cac file SQL'
    }
} else { Write-Warn 'Bo qua buoc seed (-SkipSeed)' }

# ------------------------------------------------------------------ 3. BACKEND
Write-Step "3/6 Dam bao Backend API (:${ApiPort}) + SignalR /hubs/telematics"
Get-CimInstance Win32_Process | Where-Object {
    ($_.Name -eq 'dotnet.exe' -and $_.CommandLine -like '*VDBus.Api*' -and $_.CommandLine -like '*--urls*') -or
    ($_.Name -eq 'VDBus.Api.exe')
} | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
Start-Sleep -Seconds 2

$apiDir = Join-Path $Root 'backend\src\VDBus.Api'
Push-Location $apiDir
try {
    dotnet build --no-restore -v q
    if ($LASTEXITCODE -ne 0) { throw 'Build Backend that bai.' }
} finally { Pop-Location }
Write-Ok 'Build Backend thanh cong'

$apiDll = Join-Path $apiDir 'bin\Debug\net8.0\VDBus.Api.dll'
Start-Process -FilePath 'dotnet' `
    -ArgumentList @($apiDll, '--urls', "http://localhost:$ApiPort") `
    -WorkingDirectory $apiDir `
    -WindowStyle Hidden `
    -RedirectStandardOutput (Join-Path $Logs 'backend.out.log') `
    -RedirectStandardError (Join-Path $Logs 'backend.err.log') | Out-Null
$ready = $false
for ($i = 0; $i -lt 60; $i++) {
    if (Test-Port $ApiPort) { $ready = $true; break }
    Start-Sleep -Seconds 2
}
if (-not $ready) { throw "Backend khong khoi dong duoc trong 120s. Xem logs\backend.err.log" }
Write-Ok "Backend API san sang tai http://localhost:$ApiPort"

try {
    $body = @{ email = 'admin@vdbus.vn'; password = 'AdminPassword123!' } | ConvertTo-Json
    $auth = Invoke-RestMethod -Method Post -Uri "http://localhost:$ApiPort/api/v1/auth/login" `
        -ContentType 'application/json' -Body $body -TimeoutSec 15
    $live = Invoke-RestMethod -Uri "http://localhost:$ApiPort/api/v1/telematics/fleet-live" `
        -Headers @{ Authorization = "Bearer $($auth.accessToken)" } -TimeoutSec 20
    Write-Ok "Du lieu fleet-live san sang ($($live.Count) xe)"
} catch { Write-Warn 'Chua dang nhap duoc API - kiem tra logs\backend.err.log' }

# ------------------------------------------------------------------ 4. WEB ADMIN
Write-Step "4/6 Build & chay Web Admin tai http://localhost:$Port"
if (-not $SkipBuild) {
    $tscLocal = Join-Path $Root 'node_modules\.bin\tsc.cmd'
    $viteLocal = Join-Path $Root 'node_modules\vite\bin\vite.js'
    if (-not (Test-Path $tscLocal) -or -not (Test-Path $viteLocal)) {
        if (-not $npmCmd) { throw 'Khong tim thay npm.exe - cai Node.js LTS truoc khi chay script.' }
        Write-Warn 'Chua co node_modules - dang chay npm install...'
        Push-Location $Root
        try {
            & $npmCmd install --no-audit --no-fund
            if ($LASTEXITCODE -ne 0) { throw 'npm install that bai.' }
        } finally { Pop-Location }
    }
    $env:Path = (Join-Path $Root 'node_modules\.bin') + ';' + $env:Path
    Push-Location (Join-Path $Root 'web\admin')
    try {
        $buildCmd = if ($npmCmd) { $npmCmd } else { 'npm' }
        & $buildCmd run build
        if ($LASTEXITCODE -ne 0) { throw 'Build Web Admin that bai.' }
        Write-Ok 'Build Web Admin thanh cong'
    } finally { Pop-Location }
} else { Write-Warn 'Bo qua buoc build theo tham so -SkipBuild' }

$existing = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1
if ($existing) {
    Write-Ok "Web Admin da chay san tai port $Port"
} else {
    $vite = Join-Path $Root 'node_modules\vite\bin\vite.js'
    $node = (Get-Command node.exe -ErrorAction SilentlyContinue).Source
    if (-not $node) { $node = 'C:\Program Files\nodejs\node.exe' }
    Start-Process -FilePath $node `
        -ArgumentList @($vite, '--host', '--port', "$Port", '--config', (Join-Path $Root 'web\admin\vite.config.ts')) `
        -WorkingDirectory (Join-Path $Root 'web\admin') `
        -WindowStyle Hidden `
        -RedirectStandardOutput (Join-Path $Logs 'admin.out.log') `
        -RedirectStandardError (Join-Path $Logs 'admin.err.log') | Out-Null
    $ready = $false
    for ($i = 0; $i -lt 30; $i++) {
        if (Test-Port $Port) { $ready = $true; break }
        Start-Sleep -Seconds 1
    }
    if (-not $ready) { throw "Web Admin khong len tai port $Port. Xem logs\admin.err.log" }
    Write-Ok "Web Admin da san sang: http://localhost:$Port"
}

# ------------------------------------------------------------------ 5. MOBILE (khong can Android Studio)
Write-Step '5/6 Tu dong chay app tai xe (khong can Android Studio)'
if ($NoMobile) {
    Write-Warn 'Bo qua buoc mobile (-NoMobile)'
} elseif (-not $script:AdbExe) {
    Write-Warn 'Khong tim thay Android SDK / adb.exe - bo qua mobile (truyen -AndroidSdk neu can)'
} else {
    $adb = $script:AdbExe
    $pkg = 'vn.vdbus.driver.vdbus_driver'
    $activity = "$pkg/.MainActivity"
    $localApk = Join-Path $Root 'mobile\build\app\outputs\flutter-apk\app-debug.apk'
    $legacyApk = Join-Path $Root 'mobile\build\app\outputs\apk\debug\app-debug.apk'
    if (-not (Test-Path $localApk)) { $localApk = $legacyApk }

    function Invoke-Adb([string[]]$adbArgs) {
        $prevEap = $ErrorActionPreference
        $ErrorActionPreference = 'Continue'
        try { return & $adb @adbArgs 2>&1 } finally { $ErrorActionPreference = $prevEap }
    }
    function Invoke-AdbSerial([string]$serial, [string[]]$adbArgs) {
        return Invoke-Adb (@('-s', $serial) + $adbArgs)
    }
    function Get-AdbDevices {
        $out = Invoke-Adb @('devices')
        @($out | Where-Object { $_ -is [string] -and $_ -match '^(\S+)\s+device(\s|$)' } |
            ForEach-Object { ($_ -split '\s+')[0] })
    }

    $devices = @(Get-AdbDevices)
    if ($AdbDevice -and $devices -notcontains $AdbDevice) { $devices = @() }
    elseif ($AdbDevice) { $devices = @($AdbDevice) }

    if ($devices.Count -eq 0) {
        $emulatorExe = Join-Path $script:SdkRoot 'emulator\emulator.exe'
        if (-not (Test-Path $emulatorExe)) {
            Write-Warn 'Chua co thiet bi nao va khong tim thay emulator.exe - bo qua mobile'
        } else {
            $avds = @( & $emulatorExe -list-avds 2>&1 | Where-Object { $_ -and $_ -notmatch 'INFO|WARNING' } )
            $avd = if ($avds -contains $AvdName) { $AvdName } elseif ($avds.Count -gt 0) { $avds[0] } else { $null }
            if (-not $avd) { Write-Warn 'Khong co AVD nao - bo qua mobile'; $avds | Write-Warn }
            else {
                Write-Host "    -> Khoi dong AVD $avd..." -ForegroundColor White
                Start-Process -FilePath $emulatorExe `
                    -ArgumentList @('-avd', $avd, '-no-snapshot-load', '-no-boot-anim') `
                    -WorkingDirectory (Split-Path $emulatorExe) -WindowStyle Hidden | Out-Null
                for ($i = 0; $i -lt 90; $i++) {
                    Start-Sleep -Seconds 2
                    $devices = Get-AdbDevices
                    if ($devices.Count -gt 0) { Write-Ok "Emulator $avd san sang sau $($i*2)s"; break }
                }
            }
        }
    } else {
        Write-Ok ("Tim thay thiet bi: " + ($devices -join ', '))
    }

    if ($devices.Count -gt 0) {
        $serial = if ($AdbDevice) { [string]$AdbDevice } else { [string]@($devices)[0] }

        if (-not (Test-Path $localApk) -and $script:FlutterSdk) {
            Write-Host '    -> Chua co APK, dang flutter build apk --debug...' -ForegroundColor White
            Push-Location (Join-Path $Root 'mobile')
            try { & (Join-Path $script:FlutterSdk 'bin\flutter.bat') build apk --debug 2>&1 | Out-Null }
            finally { Pop-Location }
        }

        if (Test-Path $localApk) {
            Write-Ok "APK: $localApk ($([Math]::Round((Get-Item $localApk).Length / 1MB, 1)) MB)"
            $installOut = Invoke-AdbSerial $serial @('install', '-r', $localApk)
            if ($LASTEXITCODE -eq 0) { Write-Ok "Da cai $pkg len $serial" }
            else { Write-Warn "adb install co loi: $($installOut | Select-Object -Last 3)" }
        } else {
            Write-Warn 'Khong tim thay APK debug va khong co Flutter SDK - dung app da cai san neu co'
        }

        Invoke-AdbSerial $serial @('shell', 'pm', 'grant', $pkg, 'android.permission.ACCESS_FINE_LOCATION') | Out-Null
        Invoke-AdbSerial $serial @('shell', 'pm', 'grant', $pkg, 'android.permission.ACCESS_COARSE_LOCATION') | Out-Null
        $reverseOut = Invoke-AdbSerial $serial @('reverse', 'tcp:5000', 'tcp:5000')
        Write-Ok "adb reverse tcp:5000 tcp:5000 -> $($reverseOut -join ' ')"

        Invoke-AdbSerial $serial @('shell', 'am', 'force-stop', $pkg) | Out-Null
        Invoke-AdbSerial $serial @('shell', 'am', 'start', '-n', $activity) | Out-Null
        Write-Host '    -> Dang cho app khoi dong va bat mo phong...' -ForegroundColor White
        Start-Sleep -Seconds 18

        # Tim nut "Mo phong chay xe" trong UI hierarchy de bam chinh xac
        Invoke-AdbSerial $serial @('shell', 'uiautomator', 'dump', '/sdcard/vdbus_ui.xml') | Out-Null
        $xmlPath = Join-Path $Logs 'mobile-ui.xml'
        Invoke-AdbSerial $serial @('pull', '/sdcard/vdbus_ui.xml', $xmlPath) | Out-Null
        $btn = $null
        if (Test-Path $xmlPath) {
            $content = Get-Content -Raw -Encoding UTF8 $xmlPath
            $m = [regex]::Match($content, 'content-desc="[^"]*ch[^"]*y[^"]*xe[^"]*"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"')
            if (-not $m.Success) {
                $m = [regex]::Match($content, 'content-desc="[^"]*"[^>]*clickable="true"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"')
            }
            if ($m.Success) {
                $btn = @([int](([int]$m.Groups[1].Value + [int]$m.Groups[3].Value) / 2),
                         [int](([int]$m.Groups[2].Value + [int]$m.Groups[4].Value) / 2))
            }
        }
        if ($btn) {
            Invoke-AdbSerial $serial @('shell', 'input', 'tap', "$($btn[0])", "$($btn[1])") | Out-Null
            Write-Ok "Da bat mo phong chay xe tren $serial (tap $($btn[0]),$($btn[1]))"
        } else {
            Write-Warn 'Khong tim thay nut mo phong tren UI - bam nut tren man hinh de bat'
        }
    }
}

# ------------------------------------------------------------------ 6. DUMP + PUSH
Write-Step '6/6 Dump seed database -> commit & push git'
if (-not $pgDump) { Write-Warn 'Khong tim thay pg_dump.exe - bo qua dump/push' }
else {
    $stamp = Get-Date -Format 'yyyyMMdd_HHmmss'
    $dumpPath = Join-Path $Backups "vdbus_logistics_seed_$stamp.dump"
    & $pgDump @dbArgs -Fc -Z 6 -f $dumpPath 2>&1 | Out-Null
    if ($LASTEXITCODE -ne 0 -or -not (Test-Path $dumpPath)) { throw 'pg_dump that bai.' }
    Write-Ok "Da dump: $dumpPath ($([Math]::Round((Get-Item $dumpPath).Length / 1MB, 2)) MB)"

    Push-Location $Root
    try {
        # Giu toi da 3 ban seed gan nhat, KHONG xoa file da track trong git
        $tracked = @(git ls-files -- 'backups/*.dump')
        Get-ChildItem $Backups -Filter 'vdbus_logistics_seed_*.dump' -File |
            Sort-Object LastWriteTime -Descending | Select-Object -Skip 3 |
            ForEach-Object {
                $relOld = $_.FullName.Substring($Root.Length + 1).Replace('\', '/')
                if ($tracked -notcontains $relOld) { Remove-Item $_.FullName -Force }
            }

        $rel = $dumpPath.Substring($Root.Length + 1).Replace('\', '/')
        $prevEap = $ErrorActionPreference
        $ErrorActionPreference = 'Continue'
        try {
            git add -- $rel 2>&1 | Out-Null
            $staged = git diff --cached --name-only -- $rel
            if ($staged) {
                git commit -m "$CommitMessage" 2>&1 | Out-Null
                Write-Ok "Da commit $rel"
                if (-not $NoPush) {
                    $pushOut = git push origin HEAD 2>&1
                    if ($LASTEXITCODE -ne 0) {
                        Write-Warn ($pushOut | Where-Object { $_ -is [string] -and $_ -match 'error|rejected|failed|timed out|could not' } | Select-Object -First 3)
                        throw 'git push that bai.'
                    }
                    Write-Ok 'Da push len origin'
                } else { Write-Warn 'Bo qua push (-NoPush)' }
            } else { Write-Ok 'Khong co thay doi seed de commit' }
        } finally { $ErrorActionPreference = $prevEap }
    } finally { Pop-Location }
}

Write-Host "`n[VDBUS] RUN QUICK HOAN TAT. App tai xe da chay va dong bo ve http://localhost:$Port" -ForegroundColor Green
