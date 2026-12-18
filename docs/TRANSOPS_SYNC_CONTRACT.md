# Hợp đồng Dữ liệu & Đồng bộ Hai Chiều TransOps (Admin SaaS ⇄ Backend ⇄ App Tài xế)

## 1. Máy trạng thái thống nhất (OrderStatus & TripStatus)

Tất cả 3 phía (Backend `.NET 8`, Web Admin React, Mobile Flutter) sử dụng chung một bộ enum từ `VDBus.Domain.Enums`:

| Giá trị | Tên (`OrderStatus`) | Nhãn Tiếng Việt | Quyền chuyển đổi |
|---:|---|---|---|
| 1 | `Draft` | Nháp | Admin, Dispatcher, Shipper |
| 2 | `PendingDispatch` | Chờ điều xe | Admin, Dispatcher, Shipper, Driver (khi từ chối nhận lệnh) |
| 3 | `Assigned` | Đã gán xe | Admin, Dispatcher |
| 4 | `DriverAccepted` | Tài xế đã nhận lệnh | Driver, Admin |
| 5 | `InTransitToPickup` | Đang đến điểm lấy | Driver, Admin |
| 6 | `LoadingCargo` | Đang bốc hàng | Driver, Admin |
| 7 | `InTransitDelivery` | Đang vận chuyển | Driver, Dispatcher, Admin |
| 8 | `Delivered` | Đã giao hàng (có ePOD) | Driver, Admin |
| 9 | `PartiallyDelivered` | Giao hàng một phần | Driver, Dispatcher, Admin |
| 10 | `Reconciled` | Đã đối soát | Admin, Accountant |
| 11 | `Cancelled` | Đã hủy (bắt buộc lý do) | Admin, Dispatcher |

## 2. Endpoint Đồng bộ Hai chiều & Ngoại tuyến

- **SignalR Hub**: `/hubs/telematics` (`JoinTenantFleet`, `TrackVehicle` khóa theo `tenant_{tenantId}_vehicle_{plate}`, sự kiện `ReceiveTelemetryUpdate`, `ReceiveVehicleTelemetry`).
- **Delta Sync Polling (Fallback ngoại tuyến)**: `GET /api/v1/transops/sync/delta?updatedSince=<ISO-UTC>&tripId=<Guid>` trả về `activeTrip`, `stops`, `openSos`, `recentMessages`, `recentExpenses`.
- **Phản hồi lệnh điều xe (Driver)**: `POST /api/v1/dispatch/driver-offer/{orderId}/respond` (`{ accepted: bool, reason?: string }`).
- **Cập nhật trạng thái chuyến / điểm dừng**: `POST /api/v1/trips/{tripId}/advance-status` (hỗ trợ `If-Match: <version>` khóa lạc quan, trả `409 Conflict` khi đụng độ) và `PUT /api/v1/operations/stops/{id}/arrival`.
- **Telemetry GPS thời gian thực**: `POST /api/v1/telematics/ingest` gồm `latitude`, `longitude`, `speedKmh`, `headingDegrees`, `accuracyMeters`, `batteryPercent`, `networkStatus`, `recordedAtUtc`.
- **Khẩn cấp SOS**: Mobile giữ 2 giây gửi `POST /api/v1/safety/sos` (fallback vào `SyncQueue` ngoại tuyến). Admin tiếp nhận/xử lý qua `PUT /api/v1/safety/sos/{id}/acknowledge` và `PUT /api/v1/safety/sos/{id}/resolve`.
- **Phiếu chi & Chứng từ**: `POST /api/v1/transops/trip-expenses`, duyệt & khóa qua `POST /api/v1/transops/trip-expenses/{id}/approve`, tải ảnh Base64 qua `POST /api/v1/transops/upload`, ePOD `POST /api/v1/pod/submit` kèm SHA-256 hash.
- **Chat Điều phối ⇄ Tài xế**: `GET` / `POST /api/v1/transops/chat/{tripId}`.
- **Tìm kiếm & Phân trang Server**: `GET /api/v1/{orders|trips|vehicles|drivers|customers|invoices|regulations}/paged` (không phân biệt dấu Tiếng Việt, multi-sort `?sort=col1:asc,col2:desc`, pageSize `10/20/50/100`), và Global Search `GET /api/v1/search?q=...`.
