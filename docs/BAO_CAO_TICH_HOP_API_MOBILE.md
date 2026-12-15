# BÁO CÁO TRẠNG THÁI TÍCH HỢP API — VDBus Mobile Driver App

**Ngày:** 07/12/2026  
**Phạm vi:** Ứng dụng Flutter Driver App (`mobile/`) + Web Admin (`web/admin/`)  
**Trạng thái build:** `flutter analyze` ✅ 0 lỗi · `flutter test` ✅ 17/17 pass · `npm run typecheck` ✅ 0 lỗi

---

## 1. Tổng kết nhanh

| Hạng mục | Trạng thái |
|---|---|
| Mobile — màn hình đã nối API thật | 8/8 màn hình |
| Mobile — offline queue (hàng đợi) | ✅ 8 action type |
| Mobile — endpoint còn hardcode | ⚠️ 3 nhóm (xem §3) |
| Web Admin — trang đã nối API thật | Đã nối ở phiên trước, typecheck sạch |
| Backend — endpoint Driver chưa có mobile consumer | ⚠️ 6 nhóm (xem §4) |

**Ưu tiên cao nhất:** Pre-trip Inspection (checklist) — hiện **100% hardcode**, backend đã có đủ 6 endpoint cho vai trò `Driver`.

---

## 2. Đã hoàn thành trong phiên làm việc này

### 2.1 `mobile/lib/services/api_service.dart`

| # | Hạng mục | Chi tiết |
|---|---|---|
| ✅ | Parse `stops` từ `GET /trips/driver/active` | Thêm `_parseStops()` — đọc `stopOrder`, `stopType`, `address`, `contactPerson`, `contactPhone`, `scheduledArrivalUtc`, `status`, `latitude`, `longitude` |
| ✅ | 5 method checklist mới | `getVehicleChecklists()`, `getChecklistItems()`, `createChecklist()`, `updateChecklistItem()`, `completeChecklist()` |
| ✅ | **Sửa bug** `getTollTransactions()` | Backend lọc theo `licensePlate` (string), code cũ truyền `vehicleId` (GUID) → luôn rỗng. Đã thêm `getVehicleLicensePlate()` |
| ✅ | **Sửa bug** `DocumentType` mapping | Code cũ dùng `Insurance`/`Registration`/`OperatingLicense` — không tồn tại trong enum backend. Đã sửa sang `CivilLiabilityInsurance`/`PhysicalDamageInsurance`/`TransportBadge`/`VehicleRegistration` |
| ✅ | **Sửa bug** resolve xe khi login | `LoginResponse.User` **không** chứa `assignedVehicleId`. Đã thêm `resolveDriverVehicle()` gọi `GET /drivers/{id}` → cache `vehicleId` + `licensePlate` |
| ✅ | Cache biển số | Thêm key `vdbus_driver_vehicle_plate`, clear khi logout |

### 2.2 `mobile/lib/screens/truck_navigation_screen.dart`

- Thêm model `NavWaypoint` (title, address, contactName, contactPhone, `LatLng position`).
- Constructor nhận `waypoints`; getter `_currentTarget` / `_currentWaypoint` ưu tiên dữ liệu thật, fallback tuyến mô phỏng.
- Header bản đồ, tên kho, địa chỉ, liên hệ đều đọc từ waypoint thật.

### 2.3 `mobile/lib/screens/driver_main_screen.dart`

- `_fetchActiveTrip()` giờ parse đầy đủ `stops` + `vehicle.licensePlate` (thay vì `apiData['vehiclePlate']` không tồn tại).
- `_openTruckNavigation()` map stops có GPS → `NavWaypoint[]` và truyền xuống màn hình điều hướng.

### 2.4 `mobile/lib/core/sync/sync_queue.dart`

- Thêm 2 action type: `COMPLETE_CHECKLIST`, `UPDATE_CHECKLIST_ITEM`.
- Thêm 2 nhánh dispatch gọi `PUT /fleet/checklists/{id}/complete` và `PUT /fleet/checklists/{id}/items/{itemId}`.

---

## 3. PHẦN CẦN TIẾP TỤC — MOBILE (ưu tiên)

### 🔴 P0 — Pre-trip Inspection: đang hardcode 100%

**File:** `mobile/lib/screens/driver_main_screen.dart` — `_showPreTripInspectionDialog()` (dòng ~449) và `_buildChecklistRow()` (dòng ~514)

**Hiện trạng:** 5 dòng checklist ghi cứng:
```
_ buildChecklistRow(Icons.tire_repair, 'Áp suất lốp xe (TPMS 6 bánh)', '110 - 118 PSI (Đạt chuẩn)'),
_buildChecklistRow(Icons.local_gas_station, 'Dầu Diesel...', 'Còn 82% bình (Đạt chuẩn)'),
_buildChecklistRow(Icons.settings, 'Hệ thống phanh khí nén & ABS', 'Đồng hồ áp 8.5 bar (An toàn)'),
_buildChecklistRow(Icons.ac_unit, 'Hệ thống máy lạnh thùng đông', '-18.4°C (Sẵn sàng)'),
_buildChecklistRow(Icons.description_outlined, 'Giấy tờ xe...', 'Đăng kiểm còn hạn đến 10/11/2026'),
```
Nút "XÁC NHẬN XE ĐỦ ĐIỀU KIỆN XUẤT BẾN" chỉ set `_preTripInspected = true`, **không gọi API nào**.

**Backend đã có sẵn (role `Driver` được phép):**
| Endpoint | Method | Mô tả |
|---|---|---|
| `/api/v1/fleet/checklists?vehicleId=` | GET | Lấy checklist PreTrip của xe |
| `/api/v1/fleet/checklists/{id}/items` | GET | Lấy các mục kiểm tra |
| `/api/v1/fleet/checklists` | POST | Tạo checklist mới |
| `/api/v1/fleet/checklists/{id}/items` | POST | Thêm mục kiểm tra |
| `/api/v1/fleet/checklists/{id}/items/{itemId}` | PUT | Ghi pass/fail (`bool isPassed`) |
| `/api/v1/fleet/checklists/{id}/complete` | PUT | Hoàn tất (`driverSignatureHash`) |

**Việc cần làm:**
1. Tạo màn hình riêng `mobile/lib/screens/pre_trip_checklist_screen.dart`.
2. Gọi `ApiService.getVehicleChecklists()` → `getChecklistItems()` → render list item có switch **Đạt / Không đạt**.
3. Gọi `ApiService.updateChecklistItem()` khi bấm switch.
4. Nút xác nhận → `ApiService.completeChecklist()`, fallback `SyncQueueService().enqueue(SyncAction.completeChecklist)`.
5. Hiển thị `completionPercent` / `passedItems` / `failedItems` từ response.
6. Cho phép chụp chữ ký tài xế (dùng `SignaturePad.exportBase64()` → `sha256` → `driverSignatureHash`).

> **Lưu ý:** `ApiService` và `SyncQueue` cho checklist **đã viết xong** trong phiên này — chỉ còn phần UI.

### 🟡 P1 — Báo cáo sự cố trong màn hình điều hướng: đang giả lập

**File:** `mobile/lib/screens/truck_navigation_screen.dart` — `_showReportSuccess()` (dòng ~159)

**Hiện trạng:** 3 action (kẹt hầm / nổ lốp / mất nguồn máy lạnh) chỉ hiện snackbar giả:
```
'Đã gửi thông báo kẹt hầm tới Bàn điều độ TMS.'
```

**Backend:** `POST /api/v1/delivery/incidents` — role `Driver` OK. Entity `CargoIncident`:
`IncidentCode`, `OrderId`, `WaybillId`, `TripId`, `Type` (enum `Damage/Loss/Delay/WrongDelivery/Accident/Other`), `Description`, `OccurredAtUtc`, `Latitude`, `Longitude`, `PhotoUrls`, `ReportedByUserId`.

**Việc cần làm:**
1. Thêm `ApiService.reportIncident({...})` → `POST /delivery/incidents`.
2. Thêm `SyncAction.reportIncident` + nhánh dispatch (offline fallback).
3. Map 3 loại sự cố UI → enum `Delay` (kẹt hầm) / `Accident` (nổ lốp) / `Other` (mất nguồn máy lạnh).
4. Gửi GPS hiện tại (`_vehiclePosition`) + `tripId`/`orderId` đang có.
5. Cho upload ảnh hiện trường (`photoUrls`).

### 🟡 P1 — Điểm dừng chưa cập nhật trạng thái về backend

**File:** `mobile/lib/screens/driver_main_screen.dart` — `_advanceTripStep()`

**Hiện trạng:** Chỉ gọi `POST /trips/{id}/advance-status` cho chuyến. Các **điểm dừng** (`stops`) không được cập nhật trạng thái.

**Backend:** `PUT /api/v1/operations/stops/{id}/arrival` — role `Driver` OK.

**Việc cần làm:**
1. Thêm `ApiService.arrivedAtStop(stopId)` → `PUT /operations/stops/{id}/arrival`.
2. Gọi khi chuyển bước sang `atPickup` / `atDelivery`.
3. Truyền `stopId` (thêm field vào `TripStop` — hiện chưa có `id`).

### 🟢 P2 — Các màn hình đã nối đầy đủ (không cần làm thêm)

| Màn hình | Endpoints đã dùng |
|---|---|
| `login_screen.dart` | `POST /auth/login` + `GET /drivers/{id}` (resolve xe) |
| `trip_offer_screen.dart` | `GET /orders`, `POST /dispatch/assign`, `POST /trips/respond-offer` |
| `cockpit_screen.dart` | `POST /telematics/ingest`, `POST /safety/sos` |
| `fuel_entry_screen.dart` | `POST /fuel` |
| `epod_screen.dart` | `POST /pod/submit`, `GET /pod/verify/{orderId}` |
| `document_wallet_screen.dart` | `GET /maintenance/documents`, `GET /drivers/{id}` |
| `driver_main_screen.dart` | `GET /trips/driver/active`, `POST /trips/{id}/advance-status`, `GET /hos/driver/{id}`, `GET /telematics/vehicle/{id}/history`, `GET /tolls` |

---

## 4. PHẦN CẦN TIẾP TỤC — BACKEND ENDPOINT CHƯA CÓ MOBILE CONSUMER

Các endpoint sau cho phép vai trò `Driver` nhưng mobile chưa dùng. Cân nhắc bổ sung nếu phù hợp nghiệp vụ:

| # | Endpoint | Method | Ý nghĩa | Mức độ |
|---|---|---|---|---|
| 1 | `/api/v1/driver-management/attendance/check-in` | POST | Check-in đầu ca (body = `driverId`) | 🟡 Nên có |
| 2 | `/api/v1/driver-management/attendance/check-out` | POST | Check-out cuối ca (body = `attendanceId`) | 🟡 Nên có |
| 3 | `/api/v1/delivery/package-codes/scan` | POST | Quét mã hàng (body: `CodeValue`, `ScannedByUserId`, `ScanLocation`) | 🟡 Nên có |
| 4 | `/api/v1/delivery/waybills/{id}/status` | PUT | Cập nhật trạng thái vận đơn | 🟢 Tùy |
| 5 | `/api/v1/delivery/delivery-notes` | POST | Tạo phiếu giao | 🟢 Tùy |
| 6 | `/api/v1/delivery/signatures` | POST | Lưu chữ ký | 🟢 Tùy |
| 7 | `/api/v1/operations/trip-history` | POST | Lịch sử chuyến của tài xế | 🟢 Tùy |
| 8 | `/api/v1/geofences/detention-records` | GET | Lệnh dừng xe (giờ đi quá hạn) — cần map cảnh báo trong cockpit | 🟡 Nên có |
| 9 | `/api/v1/copilot/query` | POST | Trợ lý AI hỏi đáp | 🟢 Tùy |
| 10 | `/api/v1/regulations` | GET | Quy định vận hành (tải lên offline để hiện khi vi phạm) | 🟢 Tùy |

---

## 5. PHẦN CẦN TIẾP TỤC — WEB ADMIN

Phiên trước đã nối: `AxleLoadPage`, `ColdChainTpmsPage`, `FuelMaintenancePage`, `DashboardPage`, `HosDetentionPage`, `PnLPage`.

**Cần làm:**
1. Chạy `npm run build` (chưa chạy `build`, chỉ chạy `typecheck`) — xác nhận production bundle.
2. Rà soát các trang còn lại trong `web/admin/src/pages/` xem còn trang nào chỉ dùng dữ liệu tĩnh.
3. Kiểm tra `HosDetentionPage` — nếu chưa gọi `GET /geofences/detention-records` thì nối (liên quan mục #8 ở §4).

---

## 6. KIỂM THỮ & CHẤT LƯỢNG

**Đã chạy & đạt:**
```
mobile:  flutter analyze   → No issues found!
mobile:  flutter test      → All tests passed! (17/17)
web/admin: npm run typecheck → 0 errors
```

**Test file hiện có (`mobile/test/`):**
| File | Phủ |
|---|---|
| `cockpit_screen_test.dart` | GpsFilter + cockpit widget |
| `document_wallet_test.dart` | Ví giấy tờ + nhập nhiên liệu |
| `driver_main_screen_test.dart` | Header, trip card, pre-trip, tab |
| `trip_offer_and_navigation_test.dart` | Turn-by-turn navigation |
| `widget_test.dart` | Luồng chuyển bước chuyến |
| `offline_sync_test.dart` | Hàng đợi offline |

**Test cần bổ sung khi làm P0/P1:**
- `pre_trip_checklist_test.dart` — mock `GET /fleet/checklists` + `GET /fleet/checklists/{id}/items`, assert switch pass/fail gọi `PUT .../items/{itemId}`.
- `incident_report_test.dart` — mock `POST /delivery/incidents`.
- Bổ sung case `getTollTransactions()` với `licensePlate` đúng (regression cho bug vừa sửa).

---

## 7. ĐỀ XUẤT THỨ TỰ THỰC HIỆN

| Bước | Nội dung | Ước lượng |
|---|---|---|
| 1 | Pre-trip Inspection screen (UI + API + offline) | Lớn |
| 2 | Báo cáo sự cố (`/delivery/incidents`) | Vừa |
| 3 | Cập nhật trạng thái điểm dừng (`/operations/stops/{id}/arrival`) | Nhỏ |
| 4 | Check-in / Check-out ca làm | Nhỏ |
| 5 | Quét mã hàng (`/delivery/package-codes/scan`) | Vừa |
| 6 | Cảnh báo lệnh dừng xe trong cockpit | Vừa |
| 7 | `npm run build` web admin + rà soát trang tĩnh còn lại | Vừa |
| 8 | Bổ sung unit test cho các luồng mới | Vừa |

---

## 8. GHI CHÚ KỸ THUẬT

**Về `flutter_map`:** log test có cảnh báo OSM Tile Usage Policy — nên cân nhắc dùng tile server riêng cho production.

**Về `ApiService.baseUrl`:**
```dart
if (kIsWeb) return 'http://localhost:5000/api/v1';
if (Platform.isAndroid) return 'http://10.0.2.2:5000/api/v1';
return 'http://localhost:5000/api/v1';
```
→ Thiết bị Android thật sẽ **không** gọi được backend. Cần cấu hình qua `--dart-define=API_BASE_URL=...`.

**Về enum JSON:** .NET serializes enum dạng **string** theo mặc định (`"CivilLiabilityInsurance"`) — mobile đang map đúng theo string. Nếu backend đổi sang numeric, cần cập nhật `_documentTypeLabel` và mapping `IncidentType`.

**Về `SyncQueue`:** mỗi action gửi kèm header `Idempotency-Key` (SHA-256 32 ký tự) — backend cần hỗ trợ header này để retry không tạo trùng bản ghi.
