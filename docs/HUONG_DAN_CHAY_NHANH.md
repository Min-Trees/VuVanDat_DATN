# Hướng dẫn chạy nhanh hệ thống VDBus trên máy khác

Script `scripts/run-all.ps1` khởi động **toàn bộ hệ thống** (PostgreSQL, Backend API, Web Admin, Web Shipper, Android emulator + app Flutter) và **seed database** chỉ bằng 1 lệnh.

---

## 1. Cài đặt prerequisites (làm 1 lần)

| Thành phần | Phiên bản / Ghi chú |
|---|---|
| **PostgreSQL** | 17 (service `postgresql-x64-17`) |
| **.NET SDK** | 8.0 |
| **Node.js** | 18+ (có `npm`) |
| **Flutter SDK** | 3.35+ (đã cấu hình Android) |
| **Android SDK** | có `platform-tools/adb.exe` và AVD (mặc định `Pixel_5`) |
| **Git** | để clone repo |

Sau khi cài:

- Đặt biến môi trường `FLUTTER_ROOT` = thư mục gốc Flutter SDK (thư mục chứa `bin\flutter.bat`), ví dụ `D:\Application\flutter_windows_3.35.5-stable\flutter`.
- Đặt `ANDROID_HOME` = thư mục Android SDK (thư mục chứa `platform-tools`, `emulator`), ví dụ `C:\Users\<bạn>\AppData\Local\Android\Sdk`.
- Script **tự dò** Flutter/ADB qua các biến này hoặc PATH, nên không cần sửa code.
- Nếu dùng AVD tên khác `Pixel_5`, đổi tên trong dòng `Start-Background $emulatorExe '-avd Pixel_5' ...` của script.

---

## 2. Clone & cấu hình database

```powershell
git clone https://github.com/Min-Trees/VuVanDat_DATN.git
cd VuVanDat_DATN

# Cài dependency JS (monorepo)
npm install

# Tạo role + database (chạy bằng user postgres)
$env:PGPASSWORD = '<password postgres của bạn>'
psql -U postgres -f scripts\setup-local-db.sql
```

`scripts/setup-local-db.sql` tạo database `vdbus_logistics` và role `vdbus_admin` với mật khẩu `vdbus_secret_password_change_in_prod` — khớp với `backend/src/VDBus.Api/appsettings.json`.

> **Quan trọng:** nếu bạn đổi mật khẩu DB, phải sửa cả `appsettings.json` và truyền tham số `-DbPassword` cho script (xem bên dưới).

---

## 3. Chạy hệ thống (1 lệnh)

```powershell
powershell -ExecutionPolicy Bypass -File scripts\run-all.ps1
```

Lệnh trên tự động:

1. Khởi động service PostgreSQL nếu chưa chạy.
2. Seed database: `seed-master-data.sql` → `seed-incidents.sql` → `seed-business-real.sql`.
3. Backend API tại **http://localhost:5000**.
4. Web Admin tại **http://localhost:3000**, Web Shipper tại **http://localhost:3001**.
5. Khởi động AVD `Pixel_5` nếu chưa có, rồi cài/chạy app Flutter driver.

Logs được ghi trong thư mục `logs\` (`backend.out.log`, `web-admin.out.log`, `web-shipper.out.log`, `flutter.out.log`, ...).

---

## 4. Các tùy chọn hữu ích

| Lệnh | Mục đích |
|---|---|
| `... -Fresh` | **Xóa sạch toàn bộ 104 bảng** rồi seed lại từ đầu (dùng khi muốn reset demo) |
| `... -NoSeed` | Chỉ khởi động dịch vụ, không đụng vào dữ liệu |
| `... -NoMobile` | Bỏ qua emulator + Flutter (chạy web/API) |
| `... -Restart` | Dừng process backend cũ trước khi start lại |
| `... -DbPassword 'mat_khau_khac'` | Dùng mật khẩu DB khác |

Ví dụ reset demo hoàn chỉnh:

```powershell
powershell -ExecutionPolicy Bypass -File scripts\run-all.ps1 -Fresh
```

---

## 5. Kiểm tra sau khi chạy

```powershell
# Port service
Test-NetConnection localhost -Port 5000
Test-NetConnection localhost -Port 3000
Test-NetConnection localhost -Port 3001

# Đếm bảng có dữ liệu (psql)
psql -h localhost -U vdbus_admin -d vdbus_logistics -c "SELECT count(*) FROM pg_stat_user_tables WHERE n_live_tup > 0"
# Kết quả mong đợi: 99-104 (104 nếu chạy thêm generate_empty_seed.py + seed-all-empty-auto.sql)
```

Tài khoản demo (password chung `AdminPassword123!`):

- `admin@vdbus.vn` — Admin
- `dieupk@vdbus.vn` — Dispatcher
- `ketoan@vdbus.vn` — Accountant
- `driver.tuan@vdbus.vn`, `driver.hoang@vdbus.vn` — Driver

---

## 6. Xử lý sự cố thường gặp

| Triệu chứng | Cách xử lý |
|---|---|
| Web không lên đúng port | Xóa `node_modules\.vite`, chạy lại script; script truyền `--config` tường minh |
| `Không tìm thấy Flutter SDK` | Đặt `FLUTTER_ROOT` hoặc thêm `flutter` vào PATH |
| `Không tìm thấy adb/emulator` | Đặt `ANDROID_HOME`, cài Android SDK Platform-Tools + Emulator |
| Seed báo lỗi khi chạy lại | Dùng `-Fresh` để reset sạch rồi seed lại |
| App mobile không gọi được API | Kiểm tra `mobile/lib/services/api_service.dart` — baseUrl dùng `10.0.2.2:5000` cho emulator; đảm bảo backend đang LISTEN ở 5000 |
