# Báo cáo đối chiếu tính năng chưa hoàn thành — VDBus (BCTN Vũ Văn Đạt)

Ngày kiểm tra: 07/12/2026
Phạm vi: Backend API (.NET 8), Web Admin (React), Web Shipper (React), Mobile Driver App (Flutter)

---

## Tổng quan

| Hệ thống | Trạng thái | Mức độ hoàn thiện |
|---|---|---|
| Backend API | 230+ endpoint, 58 test pass, 24 query filter multi-tenant | ~95% |
| Web Admin | 23/29 trang gọi API thật, 4 trang còn fallback mock | **~80%** |
| Web Shipper | Gọi API thật đầy đủ | ~95% |
| Mobile Driver App | 12 test pass, nhưng nhiều luồng offline chưa nối server | **~60%** |

**Phát hiện lớn nhất:** Backend đã sẵn sàng với hơn 230 endpoint cho 10 phân hệ nghiệp vụ, nhưng **6 trang Web Admin không hề gọi API** và **24 method trong `apiService.ts` chưa trang nào gọi tới**.

---

## P0 — Ảnh hưởng trực tiếp tính trung thực khi bảo vệ luận văn

### P0.1 · 6 trang Web Admin hoàn toàn không gọi API

`scripts/audit-admin-pages.py` → trang có **0 lệnh gọi API và 0 `useEffect`**:

```
DashboardPage          PnLPage                AxleLoadPage
ColdChainTpmsPage     FuelMaintenancePage     HosDetentionPage
```

Cả 6 trang hiển thị số liệu hardcode. Ví dụ `DashboardPage.tsx:86` — `const [data] = useState<ShipmentRow[]>(initialShipments);`.

Đáng chú ý: cả 6 trang này đều **có ảnh đã chụp trong luận văn** (Hình 5.12, 5.16, 5.17, 5.18, 5.22, 5.24) — ảnh hiện tại thể hiện số liệu giả, không khớp dữ liệu backend đã seed (Vinamilk, Hòa Phát…).

**Hệ quả:** 6/17 ảnh Web Admin trong luận văn hiện đang hiển thị số liệu không có nguồn từ server.

### P0.1b · 4 trang fetch thật nhưng im lặng fallback về dữ liệu giả

`CustomersPage`, `DriversPage`, `OrdersPage`, `VehiclesPage` — gọi `apiClient.get(...)` nhưng khi lỗi hoặc rỗng thì giữ nguyên `fallbackXxx` và **không báo lỗi cho người dùng**:

```ts
// VehiclesPage.tsx:132-144
const res = await apiClient.get<VehicleItem[]>('/vehicles');
if (Array.isArray(res.data) && res.data.length > 0) {
  setVehicles(res.data);
}
} catch {
  // Fallback          <- nuốt lỗi, không cảnh báo
}
```

Nếu API lỗi, người dùng vẫn thấy dữ liệu giả mà không biết. Backend **không có** endpoint `/dashboard/summary` — cần bổ sung cho DashboardPage.

### P0.2 · `SyncQueueService` mô phỏng mạng, không gọi server

`mobile/lib/core/sync/sync_queue.dart:118-121`:
```dart
// Simulate network roundtrip and backend processing
await Future.delayed(const Duration(milliseconds: 10));
item.status = SyncItemStatus.synced;
```

Hai luồng quan trọng đi qua đây:
- `fuel_entry_screen.dart:38` — ghi nhận nhiên liệu
- `cockpit_screen.dart:99` — **phát tín hiệu SOS khẩn cấp**

Cả hai đều **không bao giờ tới backend**. Queue cũng chỉ nằm trong RAM, mất khi app tắt. Đây là rủi ro nghiêm trọng về an toàn giao thông.

### P0.3 · `RealEInvoiceProvider` ném `NotImplementedException`

`backend/src/VDBus.Infrastructure/Providers/EInvoice/EInvoiceProviders.cs:63,68`. Backend trả lỗi 500 nếu cấu hình `Providers:EInvoice:UseMock=false`.

---

## P1 — Tính năng có trong thiết kế nhưng chưa nối vào

### P1.1 · RBAC không lọc menu — mọi user thấy hết 10 nhóm

`web/admin/src/auth/rbac.ts` viết đầy đủ 36 permission × 6 role, có `hasPermission()`, `hasAnyPermission()`. Nhưng `AppLayout.tsx:51+` dựng `navGroups` **không lọc theo quyền**. Hiện tại chỉ có `UsersPage` dùng `getRolePermissions`.

### P1.2 · 24 method API viết sẵn nhưng chưa trang nào gọi

`scripts/audit-unused-services.py` → ví dụ đáng chú ý:

| Service | Method chưa dùng |
|---|---|
| `ordersService` | `getOrder`, `createOrder`, `transition` |
| `podService` | `submit`, `verify` |
| `vehiclesService` | `getVehicles`, `updateVehicle` |
| `telematicsService` | `getFleetLiveLocations`, `getVehicleHistory` |
| `hosService` | `getFleetOverview`, `getDriverStatus` |
| `maintenanceService` | `getOrders`, `completeOrder` |
| `eInvoiceService` | `lookup`, `complianceNotice` |
| `meteringService` | `checkQuota` |

### P1.3 · `RealVetcProvider` / `RealTelematicsProvider` trả về rỗng

`VetcProviders.cs:62` trả list rỗng; `TelematicsProviders.cs:39` trả toạ độ `0,0`. Cần tích hợp VETC e-toll và MQTT/Redis thật.

### P1.4 · Màn hình đề xuất chuyến xe hardcode toàn bộ

`mobile/lib/screens/trip_offer_screen.dart` — cước `2.850.000 đ`, tải trọng `18.5 Tấn / 42 CBM`, địa chỉ, khoảng cách `3.2 km` đều là hằng số trong JSX. Không có API `GET /driver/trip-offers`.

### P1.5 · `trip_offer_screen` không có phản hồi về server

`onAccept`/`onReject` chỉ đóng dialog, không `POST` nhận/từ chối chuyến.

### P1.6 · Mobile không có dark theme dù đã viết token

`mobile/lib/core/theme/theme.dart:204` định nghĩa `VDBusTheme.darkTheme`, nhưng `rg "darkTheme|themeMode"` toàn `mobile/lib` chỉ ra **1 kết quả** — không nơi nào kích hoạt. `main.dart` chỉ dùng `lightTheme`.

### P1.7 · Mobile không lấy GPS thật

Không có `geolocator` / `position` / `connectivity_plus`. `driver_osm_map.dart` nhận `currentPosition` là hằng số `LatLng(16.0712, 108.1754)`.

### P1.8 · Không có upload ảnh thật cho ePOD

`api_service.dart:103` `submitPod` yêu cầu `photoUrl` — nhưng không có endpoint upload file nào trong toàn bộ 230+ route. Mobile không gửi ảnh kien hàng lên server.

---

## P2 — Chưa có / thiếu phần

| # | Hạng mục | Trạng thái |
|---|---|---|
| P2.1 | Endpoint tổng hợp Dashboard (`/dashboard/summary`) | Chưa có |
| P2.2 | `GET /subscriptions/plans`, `/subscriptions/usage` | 404 — dù `Metering/plans`, `Metering/usage` đã có |
| P2.3 | `GET /admin/roles` | 404 — thiếu bảng/quyền ở backend |
| P2.4 | Test cho Web Shipper | 0 test file (Web Admin có 8) |
| P2.5 | Test mobile cho `ApiService`, `SyncQueue`, `GpsFilter` | `GpsFilter` có trong `cockpit_screen_test.dart`; `ApiService`/`SyncQueue` chưa có |
| P2.6 | `DriverOffer`, `DriverRejection` entity | Chưa có trong schema |
| P2.7 | Tài liệu API (swagger đã có nhưng chưa xuất file tĩnh) | Chưa xuất |
| P2.8 | Responsive breakpoint cho trang Admin | Chỉ có token/mixin, chưa áp dụng rộng |

---

## Đã hoàn thành tốt (không cần làm)

- ✅ Multi-tenant: 24 `HasQueryFilter` + test `MultiTenantIsolationTests`, `LogisticsMultiTenantIsolationTests`
- ✅ SignalR: Hub `TelematicsHub` + group theo tenant/vehicle, client trong `FleetMapPage` dùng `withAutomaticReconnect()`
- ✅ Web Shipper: tra cứu thật qua `/Orders/track/{token}`, hiển thị ePOD hash + chứng nhận chuỗi lạnh
- ✅ RBAC module: 36 permission × 6 role (chỉ thiếu bước áp vào menu)
- ✅ i18n: 1160 key đủ Vi/En, parity 1:1
- ✅ Multi-currency, form `UseMock` bật/tắt được cho 3 provider
- ✅ 58 test backend + 15 test admin + 12 test mobile đều pass
- ✅ Design token: 82 token hợp lệ, lint enterprise sạch

---

## Đề xuất thứ tự thực hiện

1. **P0.1** — Nối API cho 6 trang Admin chưa gọi (`DashboardPage`, `PnLPage`, `AxleLoadPage`, `ColdChainTpmsPage`, `FuelMaintenancePage`, `HosDetentionPage`); bổ sung endpoint `/dashboard/summary` cho Dashboard; sửa 4 trang nuốt lỗi fallback
2. **P0.2** — Cho `SyncQueueService` gọi HTTP thật + lưu queue vào `shared_preferences`
3. **P0.3 + P1.3** — Hoàn thiện 3 provider thật hoặc ghi rõ giới hạn trong luận văn
4. **P1.1** — Lọc menu theo `hasPermission()`
5. **P1.4/P1.5/P1.8** — Trip offer API + upload ảnh ePOD
6. **P1.6/P1.7** — Dark theme + GPS thật cho mobile

---

## Ghi chú cho phần bảo vệ luận văn

Các hạng mục P0/P1 nên được xử lý trước khi nộp. Đặc biệt:

- Nếu giữ nguyên mock data, cần ghi rõ trong Chương 4/5 rằng "dữ liệu mô phỏng phục vụ demo" — tránh khẳng định "hệ thống kết nối trực tiếp cơ sở dữ liệu" trong khi thực tế chưa.
- `RealEInvoiceProvider` và `SyncQueueService` hiện **trông** đã hoàn thiện nhưng thực tế chưa — đây là rủi ro cao nhất nếu giảng viên kiểm tra sâu.
- 6 ảnh trong luận văn (Hình 5.12, 5.16, 5.17, 5.18, 5.22, 5.24) cần **chụp lại** sau khi nối API thật, nếu muốn khớp dữ liệu. Có thể chạy lại `node scripts/capture-admin-screenshots.mjs` rồi `powershell -File scripts/insert-screenshots-to-doc.ps1`.

---

## Phụ lục — Script kiểm tra (đã thêm vào repo)

| Script | Công dụng |
|---|---|
| `scripts/audit-admin-pages.py` | Phân loại trang Admin: gọi API thật / có fallback mock / không gọi API |
| `scripts/audit-unused-services.py` | Liệt kê method trong `apiService.ts` chưa trang nào gọi |
| `scripts/check-api-health.py` | Smoke-test hàng loạt endpoint, phân loại 404 / 500 / không phản hồi |

Cách chạy lại:
```bash
python scripts/audit-admin-pages.py
python scripts/audit-unused-services.py
python scripts/check-api-health.py     # cần backend chạy tại :5000
```

