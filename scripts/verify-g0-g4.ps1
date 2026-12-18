# G0-G4 smoke check: kiem tra DB seed + API sau khi chay he thong.
#Usage: powershell -File scripts/verify-g0-g4.ps1
$ErrorActionPreference = 'Stop'

$tenant = 'a4ceaf50-97d3-48b6-9da9-5b1f1a4581b0'
$psql = 'C:\Program Files\PostgreSQL\17\bin\psql.exe'
if ([string]::IsNullOrWhiteSpace($env:PGPASSWORD)) {
  $env:PGPASSWORD = 'vdbus_secret_password_change_in_prod'
}

function Invoke-Sql([string]$sql) {
  $tmp = Join-Path $env:TEMP ('vdbus-smoke-' + [guid]::NewGuid().ToString('N') + '.sql')
  [IO.File]::WriteAllText($tmp, $sql + "`n", (New-Object Text.UTF8Encoding($false)))
  try {
    & $psql -h localhost -p 5432 -U vdbus_admin -d vdbus_logistics -P pager=off -t -A -f $tmp
  } finally {
    Remove-Item $tmp -Force -ErrorAction SilentlyContinue
  }
}

Write-Host '== Fleet seed counts =='
$fleetSql = 'SELECT ''AssetDocuments'', count(*) FROM "AssetDocuments" UNION ALL SELECT ''TrailerUnits'', count(*) FROM "TrailerUnits" UNION ALL SELECT ''TireRecords'', count(*) FROM "TireRecords" UNION ALL SELECT ''SpareParts'', count(*) FROM "SpareParts" UNION ALL SELECT ''VehicleChecklists'', count(*) FROM "VehicleChecklists" UNION ALL SELECT ''ChecklistItems'', count(*) FROM "ChecklistItems" UNION ALL SELECT ''AssetDepreciations'', count(*) FROM "AssetDepreciations" UNION ALL SELECT ''LeasedVehicles'', count(*) FROM "LeasedVehicles" UNION ALL SELECT ''VehicleAvailabilitySchedules'', count(*) FROM "VehicleAvailabilitySchedules"'
Invoke-Sql $fleetSql

Write-Host '== Tenant admin =='
Invoke-Sql 'SELECT "Email", "TenantId"::text FROM "Users" WHERE "Email"=''admin@vdbus.vn'''

Write-Host '== Public track samples masking (driver/phone/phai biet mask) =='
$sample = Invoke-RestMethod -Uri 'http://localhost:5000/api/v1/orders/track/samples' -TimeoutSec 10
$sample | Select-Object -First 2 orderCode, driverMasked, driverPhoneMasked, vehiclePlateMasked | Format-Table -AutoSize

Write-Host 'Smoke check completed.'
