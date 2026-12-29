# =============================================================================
# VDBUS - RUN BUILD (WEB ADMIN)
# =============================================================================
# Mục đích: chuẩn bị đầy đủ hạ tầng dữ liệu, build va chay Web Admin (:3010).
# Không tu dong mo Android emulator / app mobile (se chay tren Android Studio).
# Dung de dam bao luon co: DB -> Backend API -> SignalR -> Web Admin san sang
# truoc khi tai xe mo app va day du lieu GPS len.
#
# Cach dung:
#   powershell -ExecutionPolicy Bypass -File scripts\run-build.ps1
#   powershell -ExecutionPolicy Bypass -File scripts\run-build.ps1 -Port 3010
# =============================================================================

[CmdletBinding()]
param(
    [int]$Port = 3010,
    [int]$ApiPort = 5000,
    [string]$DbPassword = 'vdbus_secret_password_change_in_prod',
    [switch]$SkipBuild
)

$ErrorActionPreference = 'Stop'
$Root = Split-Path -Parent $PSScriptRoot
$Logs = Join-Path $Root 'logs'
if (-not (Test-Path $Logs)) { New-Item -ItemType Directory -Path $Logs -Force | Out-Null }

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

# ------------------------------------------------------------------ 1. DB
Write-Step '1/4 Kiem tra PostgreSQL (:5432)'
$pgSvc = Get-Service -Name 'postgresql-x64-*' -ErrorAction SilentlyContinue | Select-Object -First 1
if (-not $pgSvc) { throw 'Khong tim thay dich vu PostgreSQL.' }
if ($pgSvc.Status -ne 'Running') { Start-Service $pgSvc.Name; Write-Ok "Da bat $($pgSvc.Name)" }
else { Write-Ok "PostgreSQL dang chay ($($pgSvc.Name))" }

$psqlCandidates = @(
    (Get-Command psql.exe -ErrorAction SilentlyContinue).Source,
    'C:\Program Files\PostgreSQL\17\bin\psql.exe'
)
$psql = $psqlCandidates | Where-Object { $_ -and (Test-Path $_) } | Select-Object -First 1
if (-not $psql) { throw 'Khong tim thay psql.exe' }
$env:PGPASSWORD = $DbPassword
$tables = & $psql -h localhost -U vdbus_admin -d vdbus_logistics -At `
    -c "SELECT count(*) FROM information_schema.tables WHERE table_schema='public'" 2>&1
if ($LASTEXITCODE -ne 0 -or [int]$tables -lt 50) {
    Write-Warn 'Schema chua san sang - se duoc backend tao tu dong luc khoi dong.'
} else {
    Write-Ok "Schema san sang ($tables bang)"
}

# ------------------------------------------------------------------ 2. BACKEND
Write-Step "2/4 Dam bao Backend API (:${ApiPort}) + SignalR /hubs/telematics
           (build & chay truc tiep VDBus.Api.dll de luon dung code moi nhat)"
# Don cac instance cu (dotnet run / VDBus.Api.exe) de tranh chay song song 2 ban code cu/moi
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

# Kiem tra luong du lieu (co the co san khong can seed lai)
$loginOk = $false
try {
    $body = @{ email = 'admin@vdbus.vn'; password = 'AdminPassword123!' } | ConvertTo-Json
    $auth = Invoke-RestMethod -Method Post -Uri "http://localhost:$ApiPort/api/v1/auth/login" `
        -ContentType 'application/json' -Body $body -TimeoutSec 15
    $loginOk = [bool]$auth.accessToken
} catch {}
if ($loginOk) {
    $live = Invoke-RestMethod -Uri "http://localhost:$ApiPort/api/v1/telematics/fleet-live" `
        -Headers @{ Authorization = "Bearer $($auth.accessToken)" } -TimeoutSec 20
    Write-Ok "Du lieu fleet-live san sang ($($live.Count) xe)"
} else {
    Write-Warn 'Chua dang nhap duoc API - kiem tra seed/backend log.'
}

# ------------------------------------------------------------------ 3. BUILD WEB ADMIN
Write-Step "3/4 Build Web Admin"
if (-not $SkipBuild) {
    Push-Location (Join-Path $Root 'web\admin')
    try {
        npm run build
        if ($LASTEXITCODE -ne 0) { throw 'Build Web Admin that bai.' }
        Write-Ok 'Build Web Admin thanh cong'
    } finally { Pop-Location }
} else { Write-Warn 'Bo qua buoc build theo tham so -SkipBuild' }

# ------------------------------------------------------------------ 4. RUN WEB ADMIN
Write-Step "4/4 Chay Web Admin tai http://localhost:$Port"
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

Write-Host "`n[VDBUS] RUN BUILD HOAN TAT. Mo Android Studio va chay app tai xe - du lieu se dong bo ve http://localhost:$Port" -ForegroundColor Green
