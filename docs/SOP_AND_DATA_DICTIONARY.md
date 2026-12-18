# SOP vận hành & Từ điển dữ liệu VDBus

Tài liệu bổ sung cho [`ARCHITECTURE.md`](ARCHITECTURE.md) và [`TRANSOPS_SYNC_CONTRACT.md`](TRANSOPS_SYNC_CONTRACT.md).
Mọi bảng nghiệp vụ đều có `TenantId`, `IsDeleted`, `CreatedAtUtc`, `UpdatedAtUtc`, `Version` (xử lý bởi EF global query filter + interceptor).

## 1. SOP: vòng đời đơn hàng → giao nhận → thanh toán

| Bước | Người làm | Hệ thống / API | Điều kiện chuyển |
|---|---|---|---|
| 1. Tạo đơn | Shipper/Dispatcher | `POST /api/v1/orders` | Có khách hàng hợp lệ, cửa sổ lấy/giao, trọng tải > 0 |
| 2. Điều xe | Dispatcher | `POST /api/v1/orders/{id}/transition` → `Assigned` | Xe rảnh, phù hợp `RequiredVehicleType` |
| 3. Nhận chuyến | Tài xế | transition → `DriverAccepted` | Tài xế đăng nhập bằng tài khoản thật (không có bypass offline) |
| 4. Đến lấy hàng | Tài xế | → `InTransitToPickup` → `LoadingCargo` | GPS realtime được ingest (`POST /api/v1/telematics/ingest`) |
| 5. Vận chuyển | Tài xế | → `InTransitDelivery` | Có lộ trình Valhalla/OSRM và ETA |
| 6. Giao hàng | Tài xế | `POST /api/v1/delivery/pod` (ePOD: chữ ký + ảnh thật nếu có) | → `Delivered` hoặc `PartiallyDelivered` (bắt buộc lý do) |
| 7. Đối soát | Kế toán | Webhook VietQR `POST /api/v1/payments/vietqr/webhook` | Nội dung chứa `HD-...` hoặc `ĐH-...`, đủ số tiền, HMAC-SHA256 hợp lệ → `Reconciled`, cập nhật Receivable + CashVoucher |

Chuyển trạng thái được kiểm soát bởi `OrderStateMachine` (domain) + role guard (`Admin`, `Dispatcher`, `Driver`, `Accountant`).
Hủy đơn bắt buộc `reason`. Từ chối chuyến (`Assigned → PendingDispatch`) gỡ `TripId` và lưu `RejectionReason`.

## 2. SOP: đội xe & tài sản

- **Hồ sơ xe / giấy tờ** (`AssetDocuments`): đăng ký, kiểm định, bảo hiểm, thuế đường bộ. Cảnh báo khi `ExpiryDate` trong 30 ngày tới.
- **Lốp** (`TireRecords`): theo dõi `TreadDepthMm`, thay khi < `MinTreadDepthMm` (1.6mm).
- **Phụ tùng** (`SpareParts`): nhập/xuất kho qua điều chỉnh số lượng; `Status` tự chuyển `LowStock`/`OutOfStock` theo `MinimumStockLevel`.
- **Checklist** (`VehicleChecklists` + `ChecklistItems`): 6 hạng mục, `IsCritical=true` cho giấy tờ/phanh/dây chằng; `FailedItems>0` → `ChecklistStatus.Failed`, không được xuất bãi.
- **Khấu hao** (`AssetDepreciations`): `StraightLine`, `BookValue = PurchasePrice - AccumulatedDepreciation`, thời gian hữu dụng 96 tháng.
- **Lịch sẵn sàng** (`VehicleAvailabilitySchedules`): `Running`, `Idle`, `Maintenance`, `Loading`, `Unloading`; cập nhật từ điều vận và telematics.

## 3. SOP: an toàn & telematics

- Nguồn telemetry duy nhất: `ApiService.ingestTelemetry` (throttle 5s, `deviceId` ổn định, ghi đè bằng GPS thật, `isSimulated=false` khi có tọa độ thật).
- SignalR `/hubs/telematics`: client phải có JWT claim `tenant_id`; `JoinTenantFleet` chỉ cho join đúng tenant; `TrackVehicle` join group `tenant_{id}_vehicle_{plate}`.
- Offline: `SyncQueueService` lưu tối đa 500 item, retry tối đa 3 lần, tự flush khi `connectivity_plus` báo có mạng.
- SOS / sự cố: gửi qua queue, có GPS, `type`, `description`; ảnh bằng chứng chỉ là URL do người dùng/upload cung cấp (không sinh URL giả).

## 4. Từ điển dữ liệu (chính)

| Entity | Ý nghĩa | Trạng thái chính |
|---|---|---|
| `Order` | Đơn vận chuyển B2B | `Draft → PendingDispatch → Assigned → DriverAccepted → InTransitToPickup → LoadingCargo → InTransitDelivery → Delivered/PartiallyDelivered → Reconciled`, `Cancelled` |
| `Trip` | Chuyến xe gắn xe/tài xế | `Scheduled`, `Dispatched`, `InProgress`, `Completed`, `Cancelled` |
| `Invoice` | Hóa đơn cước | `Pending`, `Paid`, `Overdue`, `Cancelled` |
| `Receivable` | Công nợ phải thu | `Unpaid`, `PartiallyPaid`, `Paid`, `Overdue`, `Disputed` |
| `CashVoucher` | Phiếu thu/chi | `Draft`, `Posted`, `Cancelled` |
| `VehicleChecklist` | Biên bản kiểm tra xe | `NotStarted`, `InProgress`, `Passed`, `Failed` |
| `LeasedVehicle` | Xe thuê | `ContractStatus`: `Draft/Active/Expired/Terminated`; `Status`: `Active/Idle/Maintenance/Retired` |
| `SparePart` | Phụ tùng tồn kho | `InStock`, `LowStock`, `OutOfStock`, `Ordered` |
| `Incident` | Sự cố/SOS | `Active`, `InProgress`, `Resolved` |
| `SafetyAlert` | Cảnh báo an toàn/HOS/TPMS | `Active`, `Acknowledged`, `Resolved` |

## 5. Kiểm tra sau deploy (smoke)

1. Đăng nhập admin `admin@vdbus.vn` → tenant `a4ceaf50-97d3-48b6-9da9-5b1f1a4581b0`.
2. `GET /api/v1/fleet/assets` và 8 tab fleet → count > 0 sau `scripts/seed-fleet-real.sql`.
3. `GET /api/v1/orders/track/samples` → driver/phone/biển số đã mask.
4. Driver app đăng nhập thật → GPS ingest → admin FleetMap marker cập nhật trong ≤ 10s.
5. Webhook VietQR với nội dung `ĐH-...` → invoice `Paid`, `Receivable.PaidAmountVnd` tăng, có 1 `CashVoucher` mới; gửi lại cùng `TransactionId` → `IsAlreadyProcessed=true`.
