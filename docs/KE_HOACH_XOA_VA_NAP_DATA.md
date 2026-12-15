# KẾ HOẠCH: XÓA SẠCH DATA + NẠP LẠI TỪ NGUỒN ONLINE + KIỂM TRA REALTIME GPS + NÂNG CẤP BẢN ĐỒ

> Trạng thái: **ĐÃ THỰC HIỆN xong các bước 1-5, 7. Bước self-host Valhalla để dành (xem 4.2).**
> Ngày lập: 2026-12-15 · Cập nhật: 2026-12-15 10:05
> Phạm vi xóa đã xác nhận và đã thực hiện: **toàn bộ 104 bảng public**, kể cả `Users`, `Tenants`.
> Backup: `backups/vdbus_logistics_pre_reset_20261215.dump` (277 KB).

## KẾT QUẢ THỰC HIỆN (2026-12-15)
- Backup + TRUNCATE 104 bảng (`scripts/reset-all-data.sql`) → verify tất cả bảng `count(*)=0` (`scripts/verify-empty.sql`).
- Chạy `scripts/seed-master-data.sql` → 1 tenant, 7 users, 10 drivers, 10 xe, 5 khách, 4 orders, 3 trips.
- Nạp nguồn mở (`scripts/fetch_osm_coordinates.py`, `retry_osm_coordinates.py`, `import_online_data.py`):
  - 11 geofence có tọa độ thật (bến xe Hải Phòng từ cổng dữ liệu mở + OSM Nominatim, KCN Hòa Khánh, Dung Quất, Thọ Quang).
  - 60 telemetry mẫu dọc các tuyến giữa địa điểm thật, `IsSimulated=true` (không có API key quanlyxe.vn).
  - 1 `IntegrationConfigs` ghi rõ nguồn + license.
  - Tổng cuối: 17 geofences, 62 telemetry, 10 vehicles, 7 users, 10 drivers, 4 orders, 3 trips.
- Sửa realtime: `TelematicsService.GetLatestFleetLocationsAsync` lọc theo `TenantId` + bỏ N+1 bằng `GroupBy`; backend build OK.
- Sửa routing: `route_service.dart` tách `RouteProvider`, mặc định **Valhalla truck** (`https://valhalla1.openstreetmap.de`), fallback OSRM rồi offline; thêm `TruckProfile` (cao 2.15m, rộng 2.35m, dài 7.4m, 8.5 tấn, 2 trục) và `valhalla/docker-compose.yml` để tự host khi có PBF.
- Verify thực tế: `adb emu geo fix 108.21 16.09` → DB ghi `16.0900, 108.2100`, `IsSimulated=false`, `SpeedKmh=0`; admin hiển thị đúng **Dữ liệu GPS thực**, tọa độ khớp, tốc độ 0 km/h. Ảnh: `docs/images/bctn/5.09-admin-realtime-sau-reset.png`, `5.10-dan-duong-valhalla.png`.
- Test: `dotnet build` OK, `flutter analyze` sạch, `flutter test test/trip_offer_and_navigation_test.dart` 3/3 pass.
- Ghi chú: header FleetMap vẫn hiện "Dữ liệu mô phỏng" vì một số xe có telemetry import `IsSimulated=true` — đây là hành vi đúng, không phải lỗi.

---

## 0. HIỆN TRẠNG KHẢO SÁT (đã kiểm tra thực tế)

| Hạng mục | Kết quả |
|---|---|
| PostgreSQL | Đang chạy `localhost:5432`, DB `vdbus_logistics`, user `vdbus_admin` |
| Số bảng public | 104 bảng |
| Dữ liệu có sẵn | `TelemetryRecords` 321, `AuditLogs` 770, `Users` 8, `Vehicles` 10, `Tenants` 2 |
| Bảng nghiệp vụ | `Orders`, `Trips`, `Drivers`, `Customers`, `DeliveryStops`, `Invoices`, `FuelRecords`, `Geofences` hiện rỗng (do seed script chưa chạy hoặc chạy chưa đầy đủ) |
| Backend / Web / Shipper | Hiện đang TẮT (cổng 5000/3000 không phản hồi) |
| Seed script có sẵn | `scripts/seed-master-data.sql` — đã có users, tenants, 10 xe thật (Hino 500, Hyundai HD320, Isuzu FVR, Thaco Auman, Daewoo Novus...), khách hàng VN, subscription plans, trips/orders... |
| Docker | Docker Desktop không chạy (không dùng được container) |

---

## 1. XÓA SẠCH DỮ LIỆU (sau khi duyệt)

### 1.1 Backup bắt buộc trước khi xóa
```powershell
$env:PGPASSWORD='vdbus_secret_password_change_in_prod'
& 'C:\Program Files\PostgreSQL\17\bin\pg_dump.exe' -h localhost -p 5432 `
  -U vdbus_admin -d vdbus_logistics -Fc `
  -f "D:\Job\VuVanDat\backups\vdbus_logistics_pre_reset_20261215.dump"
```

### 1.2 Xóa toàn bộ dữ liệu
Dùng `TRUNCATE ... CASCADE` cho tất cả bảng `public` (giữ nguyên schema, sequence reset bằng `RESTART IDENTITY`):
```sql
DO $$
DECLARE r RECORD;
BEGIN
  FOR r IN (SELECT tablename FROM pg_tables WHERE schemaname='public') LOOP
    EXECUTE 'TRUNCATE TABLE public."' || r.tablename || '" RESTART IDENTITY CASCADE';
  END LOOP;
END $$;
```
Sau đó kiểm tra lại: mọi `n_live_tup` = 0.

> **Lưu ý:** Sau bước này không còn tài khoản đăng nhập nào. Phải chạy ngay bước 2.1 (seed users/tenant) trước khi mở web/app, nếu không sẽ không đăng nhập được.

### 1.3 Khởi động lại dịch vụ
- Backend: `dotnet run --urls http://localhost:5000` (từ `backend/src/VDBus.Api`)
- Web admin `:3000`, shipper `:3001`
- Emulator `Pixel_5` + Flutter app

---

## 2. NẠP LẠI DỮ LIỆU TỪ NGUỒN ONLINE

### 2.1 Nền master data (chạy trước)
Chạy `scripts/seed-master-data.sql` để khôi phục: tenant, 8 users (admin/dispatcher/accountant/4 driver), 5 khách hàng, 10 xe, gói thuê bao, trips/orders mẫu. Đây là dữ liệu "thực tế VN" đã được chuẩn hóa sẵn trong repo.

### 2.2 Nguồn dữ liệu bổ sung trên mạng

| Nguồn | Dữ liệu lấy được | Cách dùng | Ghi chú |
|---|---|---|---|
| **quanlyxe.vn API** (`doc-api.quanlyxe.vn`) | Danh sách xe (biển số, VIN, hãng, năm SX, tải trọng, định mức nhiên liệu, tốc độ tối đa), GPS tức thời, lịch sử 3 ngày, báo cáo km/ngày (31 ngày), báo cáo hành trình, trạm thu phí, vi phạm tốc độ/phanh gấp | Map vào `Vehicles`, `TelemetryRecords`, `TollTransactions`, `DrivingBehaviorEvents` | **Cần API key** (`client-api.quanlyxe.vn/v3/tracking/...?apikey=`). Đây là nguồn sát nhất với yêu cầu "thông tin xe, chuyến đi". Cần bạn cung cấp key hoặc đăng ký dùng thử. |
| **TDC Transport Data Portal** (`portal.transport-data.org`, `ckan.transport-data.org`) | "Road And Railway Network Of Vietnam" (GeoJSON/CSV), GTFS Hà Nội, bus map | Map vào `Geofences`, tuyến đường, điểm dừng; phục vụ bản đồ & routing | Miễn phí, CC BY 4.0 |
| **OD Mekong Datahub** (`data.vietnam.opendevelopmentmekong.net`) | Thống kê phương tiện Giao thông VN theo tháng (2016-2021), từ Cục Đăng kiểm VN | Đối chiếu phân bố loại xe (tải trọng, đời xe) khi sinh thêm xe mẫu | CC BY-SA, chỉ số liệu tổng hợp, không phải xe lẻ |
| **Cổng dữ liệu mở Hải Phòng** (`data.haiphong.gov.vn`) | Luồng tuyến xe khách, bến xe, điểm đỗ, trung tâm đăng kiểm, tuyến quốc lộ (XLSX) | Bổ sung `Geofences` (bến, kho, trạm), `RegulationRules` | Miễn phí |
| **GSO / Tổng cục Thống kê** (qua TDC) | Số lượng phương tiện toàn quốc (cập nhật 31/01/2025) | Hiệu chỉnh tỷ lệ loại xe trong dữ liệu mẫu | CC BY 4.0 |
| **OSM Overpass / Nominatim** | Địa chỉ kho, bến, nhà máy, tọa độ thực | Chuẩn hóa tọa độ điểm lấy/giao hàng trong `Stops` | Miễn phí, tuân thủ policy |

### 2.3 Quy trình nạp
1. Viết script `scripts/import_online_data.py` (Python + `psycopg2`) với cờ `--dry-run` để xem trước bản ghi sẽ insert.
2. Chuẩn hóa: mã màu biển số VN (43C/43H/92C...), kiểu xe, đơn vị tọa độ WGS84, múi giờ UTC+7, `isSimulated = false` cho dữ liệu từ API GPS thật.
3. Insert theo thứ tự khóa ngoại: Tenants → Users → Customers → Vehicles → Orders → Trips → Stops → Telemetry → Invoices.
4. Kiểm tra tổng bản ghi & sample query sau mỗi bước.
5. Nếu có API key quanlyxe: ưu tiên dùng dữ liệu xe/GPS thật, đánh dấu nguồn trong `IntegrationConfigs`.

### 2.4 Dữ liệu kỳ vọng sau nạp
- 10-30 xe (có VIN, hãng, tải trọng, định mức nhiên liệu thực)
- 8-10 users, 5 khách hàng
- 5-20 orders, 3-10 trips với stops có tọa độ thật
- 100-500 telemetry records (từ lịch sử GPS hoặc mô phỏng có nhãn rõ ràng)
- Geofences: kho Đà Nẵng, KCN Hòa Khánh, Dung Quất, bến xe/điểm đỗ
- Invoices/fuel/toll/báo cáo P&L tương ứng

---

## 3. KIỂM TRA LẠI REALTIME GPS TÀI XẾ → ADMIN

### 3.1 Luồng hiện tại (đã đọc code)
```
mobile LocationService (geolocator)
  → DriverMainScreen / TruckNavigationScreen
  → POST /api/v1/telematics/ingest  (isSimulated: false)
  → TelematicsService.IngestTelemetryAsync
       ├─ lưu TelemetryRecords
       ├─ update Vehicles.CurrentLocationLat/Lng
       ├─ xử lý geofence
       └─ SignalR BroadcastTelemetryAsync → group "tenant_{tenantId}"
  → Admin FleetMapPage: SignalR ReceiveTelemetryUpdate + polling /fleet-live (30s)
```

### 3.2 Phát hiện cần sửa
1. **`GetLatestFleetLocationsAsync` không lọc tenant** (`TelematicsService.cs:107`) — admin tenant A thấy cả xe tenant B. Cần thêm `.Where(v => v.TenantId == currentTenantId)` và tối ưu N+1 query (dùng group join thay vì lặng `FirstOrDefault`).
2. **Mobile ingest phụ thuộc driver cứng** (`driver.tuan@vdbus.vn`, xe `e1000000-...-0001`) — sau khi xóa + seed lại thì ID xe/user thay đổi. Cần đọc từ session đăng nhập thật thay vì hardcode.
3. **Speed fallback 48 km/h** đã sửa ở `truck_navigation_screen.dart` (luôn dùng GPS speed, kể cả 0).
4. **Badge "Dữ liệu mô phỏng"** đã sửa ở `FleetMapPage.tsx` → hiện "Dữ liệu GPS thực" khi `isSimulated === false`.
5. **Emulator GPS** là mock qua `adb emu geo fix` — để test "GPS thật" cần dùng API key quanlyxe hoặc thiết bị thật; nếu không, phải ghi rõ nhãn là dữ liệu giả lập trong UI.

### 3.3 Kịch bản test sau nạp liệu
- [ ] Đăng nhập admin, mở FleetMap, xác nhận badge **Dữ liệu GPS thực**, tọa độ khớp vị trí emulator.
- [ ] Di chuyển emulator (`adb emu geo fix ...`), verify marker di chuyển trong ≤2s qua SignalR (xem log `BroadcastTelemetryAsync`).
- [ ] Tắt SignalR (offline) → polling `/fleet-live` vẫn cập nhật.
- [ ] Đổi tenant đăng nhập → chỉ thấy xe của tenant đó (sau khi sửa 3.2.1).
- [ ] Kiểm tra `TelemetryRecords` tăng bản ghi mới, `IsSimulated = false`, `SpeedKmh` = 0 khi xe đứng yên.

---

## 4. NÂNG CẤP API BẢN ĐỒ DẪN ĐƯỜNG

### 4.1 So sánh (nguồn: geospatialrouting.com, osm-monitor.com, docs.graphhopper.com, 12/2026)

| API | Ưu điểm xe tải | Nhược điểm | Khuyến nghị |
|---|---|---|---|
| **OSRM public** (hiện dùng) | Miễn phí, không cần key, dễ tích hợp | Profile xe hơi, không tính chiều cao/tải trọng/cấm giờ; demo server ~1 req/s, phi thương mại; không traffic | Giữ làm fallback |
| **Valhalla** (self-host / Stadia Maps) | `costing_options.truck`: chiều cao, rộng, dài, tải trọng, số trục, hazmat **theo từng request**; có isochrone, map matching; MIT | Tự host tốn RAM 16-32GB (planet) / 2-4GB (khu vực); demo public không cho production | **Khuyên dùng** cho xe tải VDBus |
| **GraphHopper** | Profile `truck` có sẵn (3.7m cao, 2.6m rộng, 26t, 3 trục), custom_model; hosted có VRP | Free tier 500 credit/ngày, **không dùng truck profile** ở gói free; Basic €49/tháng | Phương án 2 nếu cần tối ưu tuyến nhiều điểm |
| **Mapbox Directions** | 100k requests/tháng, UI đẹp | Không phải routing xe tải chuyên biệt; traffic tính tiền | Không ưu tiên |
| **Geoapify** | 3k credit/ngày free **dùng thương mại**, có geocoding + routing | Truck-specific yếu hơn Valhalla | Dự phòng geocoding |

### 4.2 Đề xuất triển khai
1. **Ngắn hạn (không chi phí):** Giữ OSRM làm fallback, thêm lớp `RouteProvider` trong `mobile/lib/services/route_service.dart` với cấu hình provider qua `AppSettings` (`osrm | valhalla | graphhopper`). Thêm retry + cache (đã có).
2. **Trung hạn (khuyến nghị):** Self-host **Valhalla** bằng Docker cho khu vực Việt Nam (PBF Vietnam ~100MB, RAM 2-4GB), dùng `costing=truck` với thông số lấy từ `Vehicles` (height/width/length/axleCount/maxPayloadKg). Gọi `/route?json={"locations":...,"costing":"truck","costing_options":{"truck":{"height":2.15,"width":2.35,"length":7.4,"weight":8.5,"axle_count":2}}}`.
   - Lợi ích: đường đi đúng cho xe tải (tránh cầu thấp, đường cấm tải), ETA tin cậy hơn, vẫn dùng OSM miễn phí.
3. **Dài hạn:** GraphHopper VRP hoặc Valhalla `optimized_route` cho bài toán giao nhiều điểm; cân nhắc Stadia Maps (~$20/tháng) nếu không muốn tự host.

### 4.3 Việc cần làm trong code
- `mobile/lib/services/route_service.dart`: tách interface `RouteProvider`, implement `OsrmProvider`, `ValhallaProvider`; đọc provider từ env/config; giữ `RouteResult` hiện tại để không đụng UI.
- `TruckNavigationScreen`: truyền thông số xe vào `getRoute()` (đã có `_vehicleSpeed`, cần thêm `vehicleProfile` từ trip/vehicle).
- Backend: thêm endpoint proxy `/api/v1/routing/route` để che API key và cache route (Redis đã có trong config).

---

## 5. THỨ TỰ THỰC HIỆN SAU KHI DUYỆT

| Bước | Việc | Thời gian ước tính |
|---|---|---|
| 1 | Backup DB (`pg_dump`) | 1 phút |
| 2 | TRUNCATE 104 bảng + verify | 2 phút |
| 3 | Chạy `seed-master-data.sql` (users/tenant/xe/khách/trips) | 2 phút |
| 4 | Chạy `import_online_data.py --dry-run` → đối soát → chạy thật | 30-60 phút (tùy API key) |
| 5 | Sửa 3.2.1 (tenant filter) + 3.2.2 (mobile session) | 30 phút |
| 6 | Khởi động services, chạy kịch bản test 3.3, chụp ảnh | 20 phút |
| 7 | Thêm `RouteProvider` abstraction + (tuỳ chọn) self-host Valhalla | 2-4 giờ |

---

## 6. CẦN BẠN CUNG CẤP / QUYẾT ĐỊNH

1. **API key quanlyxe.vn** (nếu muốn dữ liệu xe/GPS thật) — nếu không có, dùng nguồn mở + seed script và ghi nhãn mô phỏng rõ ràng.
2. Chọn provider bản đồ: **(a)** giữ OSRM + thêm Valhalla self-host (khuyên dùng), **(b)** GraphHopper hosted (~€49/tháng), **(c)** giữ nguyên OSRM.
3. Xác nhận đã đọc kế hoạch → tôi mới tiến hành xóa (hiện **chưa xóa gì**).
