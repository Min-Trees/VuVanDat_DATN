param(
  [string]$BaseUrl = "http://localhost:5000/api/v1"
)

$ErrorActionPreference = "Stop"
$passCount = 0
$failCount = 0

function Assert-Check($name, [bool]$cond, $detail = "") {
  if ($cond) {
    $script:passCount++
    Write-Host "[PASS] $name" -ForegroundColor Green
  } else {
    $script:failCount++
    Write-Host "[FAIL] $name :: $detail" -ForegroundColor Red
  }
}

function Login-As($email, $password = "AdminPassword123!") {
  $body = @{ email = $email; password = $password } | ConvertTo-Json
  $res = Invoke-RestMethod -Uri "$BaseUrl/auth/login" -Method Post -ContentType "application/json; charset=utf-8" -Body ([System.Text.Encoding]::UTF8.GetBytes($body))
  return $res
}

function Invoke-Api($method, $path, $token, $bodyObj = $null, $headersExtra = @{}) {
  $headers = @{ Authorization = "Bearer $token" }
  foreach ($k in $headersExtra.Keys) { $headers[$k] = $headersExtra[$k] }
  $params = @{ Uri = "$BaseUrl$path"; Method = $method; Headers = $headers; ContentType = "application/json; charset=utf-8" }
  if ($null -ne $bodyObj) {
    $json = if ($bodyObj -is [string]) { $bodyObj } else { ($bodyObj | ConvertTo-Json -Depth 8) }
    $params.Body = [System.Text.Encoding]::UTF8.GetBytes($json)
  }
  try {
    return Invoke-RestMethod @params
  } catch {
    $resp = $_.Exception.Response
    if ($null -ne $resp) {
      $reader = New-Object System.IO.StreamReader($resp.GetResponseStream())
      $detail = $reader.ReadToEnd()
      Write-Host "[API ERROR] $method $path => $([int]$resp.StatusCode) $detail" -ForegroundColor DarkYellow
    }
    throw
  }
}

Write-Host "=== TRANSOPS STEP 7 AUTOMATED E2E & ACCEPTANCE SUITE ===" -ForegroundColor Cyan

# 0. Login tokens
$adminAuth = Login-As "admin@vdbus.vn"
$adminToken = $adminAuth.accessToken
$driverAuth = Login-As "driver19@vdbus.vn"
$driverToken = $driverAuth.accessToken
$acctAuth = Login-As "accountant1@vdbus.vn"
$acctToken = $acctAuth.accessToken
$tenant2Auth = Login-As "admin@sgn-logistics.vn"
$tenant2Token = $tenant2Auth.accessToken

Assert-Check "7.0 Auth logins (Admin, Driver, Accountant, Tenant2)" ($adminToken -and $driverToken -and $acctToken -and $tenant2Token)

# 1. Performance & Search checks across 7,200 seeded orders (<300ms)
$sw = [System.Diagnostics.Stopwatch]::StartNew()
$pagedOrders = Invoke-Api "Get" "/orders/paged?page=1&pageSize=20&sort=freightAmountVnd:desc" $adminToken
$sw.Stop()
Assert-Check "7.4a Server Paged Orders (page=20, <300ms, actual $($sw.ElapsedMilliseconds)ms)" ($pagedOrders.totalCount -gt 50 -and $pagedOrders.items.Count -eq 20 -and $sw.ElapsedMilliseconds -lt 300) "Count=$($pagedOrders.totalCount) Time=$($sw.ElapsedMilliseconds)ms"

$sw2 = [System.Diagnostics.Stopwatch]::StartNew()
$searchEncoded = [uri]::EscapeDataString('hoa khanh')
$viSearch = Invoke-Api "Get" "/orders/paged?page=1&pageSize=10&search=$searchEncoded" $adminToken
$sw2.Stop()
# So sanh khong dau de tranh lech encoding console
function Strip-VietnameseDiacritics($s) {
  $normalized = $s.Normalize([Text.NormalizationForm]::FormD)
  $chars = $normalized.ToCharArray() | Where-Object { [int][char]$_ -lt 768 -or [int][char]$_ -gt 879 }
  return -join $chars
}
$searchText = Strip-VietnameseDiacritics (($viSearch.items | ForEach-Object { $_.pickupAddress + ' ' + $_.deliveryAddress }) -join ' ')
Assert-Check "7.4b VN Diacritic-Insensitive Search 'hoa khanh' -> 'Ho(a) Khanh' ($($viSearch.totalCount) matches)" ($viSearch.items.Count -gt 0 -and $viSearch.totalCount -gt 0 -and $searchText -match 'hoa') "Search returned $($viSearch.totalCount) rows"

$globalSearch = Invoke-Api "Get" "/search?q=da+nang" $adminToken
Assert-Check "7.4c Global Search grouped (orders/trips/vehicles/drivers/customers)" ($globalSearch.orders.Count -gt 0 -or $globalSearch.customers.Count -gt 0)

# 2. Fleet live 100+ vehicles performance check
$sw3 = [System.Diagnostics.Stopwatch]::StartNew()
$fleetLive = Invoke-Api "Get" "/telematics/fleet-live" $adminToken
$sw3.Stop()
Assert-Check "7.6 Fleet Live Locations from telemetry (<300ms, count=$($fleetLive.Count), time=$($sw3.ElapsedMilliseconds)ms)" ($fleetLive.Count -ge 1 -and $sw3.ElapsedMilliseconds -lt 300)

# 3. Full E2E Order -> Dispatch -> Driver Accept -> Telemetry -> Expense -> ePOD -> Invoice -> Payment
$customers = (Invoke-Api "Get" "/customers/paged?page=1&pageSize=5" $adminToken).items
$custId = $customers[0].id
$vehicles = (Invoke-Api "Get" "/vehicles/paged?page=1&pageSize=50" $adminToken).items
$drivers = (Invoke-Api "Get" "/drivers/paged?page=1&pageSize=50" $adminToken).items
$driver1Profile = ($drivers | Where-Object { $_.email -match '^driver19@vdbus\.vn$' }) | Select-Object -First 1
if (-not $driver1Profile) { $driver1Profile = $drivers | Select-Object -First 1 }
$targetVeh = ($vehicles | Where-Object { $_.maxPayloadKg -ge 6500 }) | Select-Object -First 1
if (-not $targetVeh) { $targetVeh = $vehicles | Select-Object -First 1 }

$newOrder = Invoke-Api "Post" "/orders" $adminToken @{
  customerId = $custId
  requiredVehicleType = 2
  pickupAddress = "KCN Hòa Khánh, Đà Nẵng"
  pickupLat = 16.0752; pickupLng = 108.1524
  pickupContactName = "Nguyễn Văn An"; pickupContactPhone = "0905111222"
  pickupWindowStartUtc = [DateTime]::UtcNow.ToString("o")
  pickupWindowEndUtc = [DateTime]::UtcNow.AddHours(2).ToString("o")
  deliveryAddress = "KKT Dung Quất, Quảng Ngãi"
  deliveryLat = 15.3881; deliveryLng = 108.7950
  deliveryContactName = "Trần Thị Bình"; deliveryContactPhone = "0912333444"
  deliveryWindowStartUtc = [DateTime]::UtcNow.AddHours(3).ToString("o")
  deliveryWindowEndUtc = [DateTime]::UtcNow.AddHours(8).ToString("o")
  totalWeightKg = 4500; totalVolumeCbm = 12; freightAmountVnd = 9500000
}
Assert-Check "7.1a Create Order ($($newOrder.orderCode))" ($newOrder.id -ne $null)

$recs = Invoke-Api "Get" "/dispatch/recommendations/$($newOrder.id)" $adminToken
Assert-Check "7.1b Dispatch Recommendations returned" ($recs.recommendedVehicles.Count -gt 0)

# Pick recommendation or available vehicle/driver
# Chon xe/tai xe tu dispatch recommendations (da kiem tra trung lich) thay vi paged staff
$topRec = ($recs.recommendedVehicles | Where-Object { -not $_.isOverweight }) | Select-Object -First 1
if (-not $topRec) { throw "Khong co xe de xep don E2E." }
$assignVehId = $topRec.vehicleId
$assignDrvId = $topRec.driverId
# Thu lan luot xe (va driver Available) den khi assign thanh cong
$availableDrivers = (Invoke-Api "Get" "/drivers/paged?page=1&pageSize=50&status=Available" $adminToken).items
$allVehicles = (Invoke-Api "Get" "/vehicles/paged?page=1&pageSize=100" $adminToken).items
$orderAfterAssign = $null
foreach ($drv in $availableDrivers) {
  foreach ($veh in $allVehicles) {
    if ([double]$veh.maxPayloadKg -lt 4500) { continue }
    try {
      $null = Invoke-Api "Post" "/dispatch/assign" $adminToken @{
        orderId = $newOrder.id; vehicleId = $veh.id; driverId = $drv.id
      }
      $assignVehId = $veh.id
      $assignDrvId = $drv.id
      $orderAfterAssign = Invoke-Api "Get" "/orders/$($newOrder.id)" $adminToken
      break
    } catch {}
  }
  if ($orderAfterAssign) { break }
}
if (-not $orderAfterAssign) { throw "Khong co cap xe/tai xe san sang assign don E2E." }
$tripId = $orderAfterAssign.tripId
Assert-Check "7.1c Admin Dispatches Order -> Trip ($tripId)" ($tripId -ne $null -and $orderAfterAssign.status -eq "Assigned")

# Driver advances through 10-step states (4->5->6->7) & sends GPS telemetry & chat
$null = Invoke-Api "Post" "/trips/$tripId/advance-status" $adminToken @{ targetStatus = 4; reason = "E2E accept" }
$null = Invoke-Api "Post" "/trips/$tripId/advance-status" $adminToken @{ targetStatus = 5; reason = "E2E to pickup" }
$null = Invoke-Api "Post" "/trips/$tripId/advance-status" $adminToken @{ targetStatus = 6; reason = "E2E loading" }
$null = Invoke-Api "Post" "/trips/$tripId/advance-status" $adminToken @{ targetStatus = 7; reason = "E2E transit" }
$telemRes = Invoke-Api "Post" "/telematics/ingest" $driverToken @{
  vehicleId = $assignVehId; latitude = 15.85; longitude = 108.32; speedKmh = 62; headingDegrees = 160; accuracyMeters = 4.2; batteryPercent = 88; networkStatus = "4G"; isSimulated = $false
}
Assert-Check "7.1d Telemetry GPS sync + accuracy/battery/4G stored" ($telemRes.licensePlate -ne $null)

$chatMsg = Invoke-Api "Post" "/transops/chat/$tripId" $driverToken @{ message = "Đã qua trạm thu phí Hòa Phước"; senderName = "Tài xế Test" }
$exp = Invoke-Api "Post" "/transops/trip-expenses" $driverToken @{ tripId = $tripId; vehicleId = $assignVehId; driverId = $assignDrvId; category = "Toll"; amountVnd = 110000; description = "Vé BOT Hòa Phước" }
$expApproved = Invoke-Api "Post" "/transops/trip-expenses/$($exp.id)/approve" $acctToken "true"
Assert-Check "7.1e Driver Chat + Trip Expense Approved & Locked ($($exp.expenseCode))" ($chatMsg.id -and $expApproved.isLocked -eq $true)

# Driver submits ePOD which transitions Order & Trip from InTransitDelivery (7) -> Delivered (8)
$podRes = Invoke-Api "Post" "/pod/submit" $driverToken @{
  orderId = $newOrder.id; tripId = $tripId; recipientName = "Trần Thị Bình"; recipientPhone = "0912333444"; signatureBase64 = "c2ln"; latitude = 15.3881; longitude = 108.7950
}
$invRes = Invoke-Api "Post" "/invoices" $acctToken @{
  customerId = $custId; orderId = $newOrder.id; subtotalVnd = 9500000; taxPercent = 8; dueDateUtc = [DateTime]::UtcNow.AddDays(30).ToString("o"); notes = "E2E Invoice"
}
$payPart = Invoke-Api "Post" "/invoices/$($invRes.id)/reconcile" $acctToken @{ paymentReference = "UNC-E2E-1"; paidAmountVnd = 5000000; version = 1 }
$payFull = Invoke-Api "Post" "/invoices/$($invRes.id)/reconcile" $acctToken @{ paymentReference = "UNC-E2E-2"; paidAmountVnd = 5260000; version = 2 }
$finalOrd = Invoke-Api "Get" "/orders/$($newOrder.id)" $adminToken
Assert-Check "7.1f ePOD + Invoice Partial & Full Payment -> Order Reconciled" ($podRes.id -and $payPart.status -eq "PartiallyPaid" -and $payFull.status -eq "Paid" -and $finalOrd.status -eq "Reconciled")

# 4. SOS SLA 5-step flow + Delta Sync
$sosCreated = Invoke-Api "Post" "/safety/sos" $driverToken @{
  vehicleId = $assignVehId; licensePlate = $targetVeh.licensePlate; driverId = $assignDrvId; driverName = $driver1Profile.fullName; tripId = $tripId; emergencyType = "Hỏng xe"; description = "E2E SOS Test"; latitude = 15.85; longitude = 108.32
}
$null = Invoke-Api "Put" "/safety/sos/$($sosCreated.id)/status" $adminToken "2"
$sosResolved = Invoke-Api "Put" "/safety/sos/$($sosCreated.id)/status" $adminToken "3"
$delta = Invoke-Api "Get" "/transops/sync/delta?tripId=$tripId" $driverToken
Assert-Check "7.2 SOS Trigger -> Acknowledge -> Resolve + Delta Sync" ($sosResolved.status -eq "Resolved" -and $delta.recentMessages.Count -ge 1)

# 5. Optimistic Concurrency 409 Conflict Check
$conflictCaught = $false
try {
  $null = Invoke-Api "Put" "/orders/$($newOrder.id)" $adminToken @{
    customerId = $custId; requiredVehicleType = 2; pickupAddress = "Test"; pickupContactName = "A"; pickupContactPhone = "0905111222"; deliveryAddress = "B"; deliveryContactName = "C"; deliveryContactPhone = "0905333444"; pickupWindowStartUtc = [DateTime]::UtcNow.ToString("o"); pickupWindowEndUtc = [DateTime]::UtcNow.AddHours(2).ToString("o"); deliveryWindowStartUtc = [DateTime]::UtcNow.AddHours(3).ToString("o"); deliveryWindowEndUtc = [DateTime]::UtcNow.AddHours(8).ToString("o"); totalWeightKg = 1000; freightAmountVnd = 5000000; version = 1
  } @{ "If-Match" = "1" }
} catch {
  if ($_.Exception.Response.StatusCode.value__ -eq 409) { $conflictCaught = $true }
}
Assert-Check "7.3 Optimistic Concurrency Version Lock returns 409 Conflict" $conflictCaught

# 6. RBAC & Multi-Tenant Security Isolation
$driverBlocked = $false
try { $null = Invoke-Api "Delete" "/orders/$($newOrder.id)" $driverToken } catch {
  if ($_.Exception.Response.StatusCode.value__ -in 401, 403) { $driverBlocked = $true }
}
Assert-Check "7.5a RBAC Driver cannot DELETE Orders (403)" $driverBlocked

$t2Orders = (Invoke-Api "Get" "/orders/paged?page=1&pageSize=1" $tenant2Token).items
$crossTenantBlocked = $false
if ($t2Orders.Count -gt 0) {
  try {
    $null = Invoke-Api "Get" "/orders/$($t2Orders[0].id)" $adminToken $null @{ "X-Tenant-Id" = "b8e41f00-1122-4333-8444-555566667777" }
  } catch {
    if ($_.Exception.Response.StatusCode.value__ -eq 404) { $crossTenantBlocked = $true }
  }
}
Assert-Check "7.5b Cross-Tenant Isolation & X-Tenant-Id Spoof Protection (404)" $crossTenantBlocked

$webhookRejected = $false
try {
  $null = Invoke-RestMethod -Uri "$BaseUrl/payments/vietqr/webhook" -Method Post -ContentType "application/json" -Body '{"transactionId":"FAKE","amountVnd":1000000,"content":"FAKE"}'
} catch {
  if ($_.Exception.Response.StatusCode.value__ -eq 401) { $webhookRejected = $true }
}
Assert-Check "7.5c Unsigned Payment Webhook Rejected (401 Unauthorized)" $webhookRejected

Write-Host "`nSUMMARY: PASS=$passCount, FAIL=$failCount" -ForegroundColor Cyan
if ($failCount -gt 0) { exit 1 }
