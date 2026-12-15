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

## 2. Clone & cài dependency

```powershell
git clone https://github.com/Min-Trees/VuVanDat_DATN.git
cd VuVanDat_DATN
npm install
```

**Không cần chạy `psql` thủ công.** Script `run-all.ps1` tự:
- dò `psql.exe` trong PATH và `C:\Program Files\PostgreSQL\{17,16,15}\bin`,
- kiểm tra database `vdbus_logistics`; nếu chưa có thì tự chạy `scripts/setup-local-db.sql` bằng user `postgres` để tạo role `vdbus_admin` + DB.

> Nếu password user `postgres` của bạn không phải `postgres`, truyền `-PostgresPassword 'mat_khau_cua_ban'`.
> Nếu bạn đổi password DB, sửa `appsettings.json` và truyền `-DbPassword 'mat_khau_moi'`.

>`setup-local-db.sql` tạo role `vdbus_admin` với mật khẩu `vdbus_secret_password_change_in_prod` — khớp với `backend/src/VDBus.Api/appsettings.json`

---

## 3. Chạy hệ thống (1 lệnh)

```powershell
powershell -ExecutionPolicy Bypass -File scripts\run-all.ps1
```

Lệnh trên tự động:

1. Khởi động service PostgreSQL, dò `psql.exe`, tạo DB nếu chưa có.
2. **Khởi động Backend trước** để `SchemaBootstrapper` tạo 104 bảng, và đợi schema sẵn sàng.
3. Seed database: `seed-master-data.sql` → `seed-incidents.sql` → `seed-business-real.sql`.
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
| `... -PostgresPassword 'mat_khau'` | Password user `postgres` để tự tạo role/DB lần đầu |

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

# Đếm bảng có dữ liệu (dùng đường dẫn đầy đủ vì psql không có trong PATH)
& 'C:\Program Files\PostgreSQL\17\bin\psql.exe' -h localhost -U vdbus_admin -d vdbus_logistics -c "SELECT count(*) FROM pg_stat_user_tables WHERE n_live_tup > 0"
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
| `relation "ChecklistItems" does not exist` | Đã sửa trong script: backend khởi động và tạo schema **trước** khi seed. Nếu vẫn gặp, chạy `-Restart` để backend bootstrap lại. |
| `psql : not recognized` | Bình thường — `psql` không nằm trong PATH. Dùng đường dẫn đầy đủ `C:\Program Files\PostgreSQL\17\bin\psql.exe`, hoặc để script tự dò (khuyến nghị). |
| `Không tìm thấy psql.exe` | Cài PostgreSQL 17/16/15 theo đường dẫn mặc định, hoặc thêm thư mục `bin` vào PATH |
| `Setup DB that bai` | Truyền đúng `-PostgresPassword`, hoặc chạy tay: `& 'C:\Program Files\PostgreSQL\17\bin\psql.exe' -U postgres -f scripts\setup-local-db.sql` |
| App mobile không gọi được API | Kiểm tra `mobile/lib/services/api_service.dart` — baseUrl dùng `10.0.2.2:5000` cho emulator; đảm bảo backend đang LISTEN ở 5000 |
