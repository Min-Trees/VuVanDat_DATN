-- =============================================================================
-- VDBUS LOGISTICS PLATFORM - MASTER DATA SEED SCRIPT (UTF-8 TIẾNG VIỆT CÓ DẤU)
-- Dữ liệu thực tế chuẩn Doanh nghiệp TMS B2B Đa thuê bao (Việt Nam)
-- Thông số xe tải (Hino, Hyundai, Isuzu, Thaco, Daewoo, Kia, Dongfeng) & phí BOT VETC thực tế
-- =============================================================================

DO $$
DECLARE
    -- Luon dung tenant canonical VDBUS-DAD de khong lech voi cac seed khac
    -- (seed-business-real/incidents/all-empty-auto deu dung a4ceaf50...).
    v_tenant_id uuid := 'a4ceaf50-97d3-48b6-9da9-5b1f1a4581b0';
    v_now timestamptz := NOW();
    v_pwd text := '$2a$11$nUdZtvdzM51IpKLCPvgPg.IYaUiHK0kjCoP5PaKDqG34fKMRNOvKy'; -- Password: AdminPassword123!
BEGIN
    -- Dam bao tenant canonical ton tai (khong cho SELECT gan tenant khac vao)
    IF NOT EXISTS (SELECT 1 FROM "Tenants" WHERE "Id" = v_tenant_id) THEN
        INSERT INTO "Tenants" ("Id", "Name", "Code", "TaxCode", "Plan", "IsActive", "ContactEmail", "ContactPhone", "CreatedAtUtc", "UpdatedAtUtc")
        VALUES
            (v_tenant_id, 'Công ty CP Logistics VDBus Đà Nẵng', 'VDBUS-DAD', '0402198822', 'Enterprise', true, 'contact@vdbus.vn', '0905189240', v_now, v_now);
    ELSE
        UPDATE "Tenants"
        SET "Name" = 'Công ty CP Logistics VDBus Đà Nẵng',
            "TaxCode" = '0402198822',
            "Plan" = 'Enterprise',
            "IsActive" = true,
            "ContactPhone" = '0905189240',
            "UpdatedAtUtc" = v_now
        WHERE "Id" = v_tenant_id;
    END IF;

    -- Dọn dẹp bản ghi seed cũ không dấu (nếu tồn tại từ phiên bản trước) để giao diện chỉ hiển thị Tiếng Việt có dấu đầy đủ
    DELETE FROM "ChecklistItems" WHERE "ChecklistId" IN (SELECT "Id" FROM "VehicleChecklists" WHERE "TripId" IN ('a1000000-0000-0000-0000-000000000001','a1000000-0000-0000-0000-000000000002','a1000000-0000-0000-0000-000000000003'));
    DELETE FROM "DetentionRecords" WHERE "TripId" IN ('a1000000-0000-0000-0000-000000000001','a1000000-0000-0000-0000-000000000002','a1000000-0000-0000-0000-000000000003');
    DELETE FROM "FuelRecords" WHERE "TripId" IN ('a1000000-0000-0000-0000-000000000001','a1000000-0000-0000-0000-000000000002','a1000000-0000-0000-0000-000000000003');
    DELETE FROM "TollTransactions" WHERE "Id" IN ('60000000-0000-0000-0000-000000000001','60000000-0000-0000-0000-000000000002') OR "TripId" IN ('a1000000-0000-0000-0000-000000000001','a1000000-0000-0000-0000-000000000002','a1000000-0000-0000-0000-000000000003');
    DELETE FROM "Invoices" WHERE "Id" = '40000000-0000-0000-0000-000000000001' OR "OrderId" IN ('b1000000-0000-0000-0000-000000000001','b1000000-0000-0000-0000-000000000002','b1000000-0000-0000-0000-000000000003','b1000000-0000-0000-0000-000000000004','b1000000-0000-0000-0000-000000000005');
    DELETE FROM "PackageCodes" WHERE "OrderId" IN ('b1000000-0000-0000-0000-000000000001','b1000000-0000-0000-0000-000000000002','b1000000-0000-0000-0000-000000000003','b1000000-0000-0000-0000-000000000004','b1000000-0000-0000-0000-000000000005');
    DELETE FROM "PodRecords" WHERE "TripId" IN ('a1000000-0000-0000-0000-000000000001','a1000000-0000-0000-0000-000000000002','a1000000-0000-0000-0000-000000000003') OR "OrderId" IN ('b1000000-0000-0000-0000-000000000001','b1000000-0000-0000-0000-000000000002','b1000000-0000-0000-0000-000000000003','b1000000-0000-0000-0000-000000000004','b1000000-0000-0000-0000-000000000005');
    DELETE FROM "OrderItems" WHERE "OrderId" IN ('b1000000-0000-0000-0000-000000000001','b1000000-0000-0000-0000-000000000002','b1000000-0000-0000-0000-000000000003','b1000000-0000-0000-0000-000000000004','b1000000-0000-0000-0000-000000000005');
    DELETE FROM "Stops" WHERE "TripId" IN ('a1000000-0000-0000-0000-000000000001','a1000000-0000-0000-0000-000000000002','a1000000-0000-0000-0000-000000000003');
    DELETE FROM "Orders" WHERE "Id" IN ('b1000000-0000-0000-0000-000000000001','b1000000-0000-0000-0000-000000000002','b1000000-0000-0000-0000-000000000003','b1000000-0000-0000-0000-000000000004','b1000000-0000-0000-0000-000000000005');
    DELETE FROM "Trips" WHERE "Id" IN ('a1000000-0000-0000-0000-000000000001','a1000000-0000-0000-0000-000000000002','a1000000-0000-0000-0000-000000000003');

    -- 2. GÓI THUÊ BAO (SUBSCRIPTION PLANS)
    INSERT INTO "SubscriptionPlans" ("Id", "Name", "Tier", "MonthlyPriceVnd", "MaxVehicles", "MaxOrdersPerMonth", "MaxIoTEventsPerDay", "MaxStorageMb", "IsActive", "FeatureSummary", "CreatedAtUtc", "UpdatedAtUtc")
    VALUES
        ('10000000-0000-0000-0000-000000000001', 'Gói Khởi Nghiệp (Starter)', 1, 3500000, 10, 200, 5000, 2048, true, 'Quản lý đội xe cơ bản, định vị GPS thời gian thực, ePOD di động', v_now, v_now),
        ('10000000-0000-0000-0000-000000000002', 'Gói Doanh Nghiệp (Professional)', 2, 8500000, 30, 1000, 25000, 10240, true, 'Bàn điều độ thông minh, cảm biến chuỗi lạnh, đối soát BOT VETC tự động, phân tích PnL', v_now, v_now),
        ('10000000-0000-0000-0000-000000000003', 'Gói Tập Đoàn (Enterprise)', 3, 18000000, 100, 5000, 100000, 51200, true, 'Tích hợp ERP, tối ưu hóa tuyến đường đa điểm, giám sát áp suất lốp TPMS, SLA 99.99%', v_now, v_now)
    ON CONFLICT ("Id") DO UPDATE SET
        "Name" = EXCLUDED."Name",
        "FeatureSummary" = EXCLUDED."FeatureSummary",
        "UpdatedAtUtc" = v_now;

    -- 3. NGƯỜI DÙNG (Roles: 1=Admin, 2=Dispatcher, 3=Accountant, 4=FleetManager, 5=Driver, 6=Shipper)
    INSERT INTO "Users" ("Id", "TenantId", "Email", "PasswordHash", "FullName", "PhoneNumber", "Role", "IsActive", "CreatedAtUtc", "UpdatedAtUtc")
    VALUES
        ('20000000-0000-0000-0000-000000000001', v_tenant_id, 'admin@vdbus.vn', v_pwd, 'Vũ Văn Đạt (Giám đốc Điều hành)', '0905189240', 1, true, v_now, v_now),
        ('20000000-0000-0000-0000-000000000002', v_tenant_id, 'dieupk@vdbus.vn', v_pwd, 'Nguyễn Quốc Điệp (Trưởng phòng Điều độ)', '0905999888', 2, true, v_now, v_now),
        ('20000000-0000-0000-0000-000000000003', v_tenant_id, 'ketoan@vdbus.vn', v_pwd, 'Trần Thị Thu Hằng (Kế toán Trưởng)', '0905777666', 3, true, v_now, v_now),
        ('20000000-0000-0000-0000-000000000004', v_tenant_id, 'driver.tuan@vdbus.vn', v_pwd, 'Nguyễn Văn Tuấn (Tài xế Hạng FC)', '0905112233', 5, true, v_now, v_now),
        ('20000000-0000-0000-0000-000000000005', v_tenant_id, 'driver.hoang@vdbus.vn', v_pwd, 'Trần Văn Hoàng (Tài xế Hạng C)', '0912445566', 5, true, v_now, v_now),
        ('20000000-0000-0000-0000-000000000006', v_tenant_id, 'driver.bao@vdbus.vn', v_pwd, 'Lê Đình Bảo (Tài xế Hạng C)', '0935778899', 5, true, v_now, v_now),
        ('20000000-0000-0000-0000-000000000007', v_tenant_id, 'driver.manh@vdbus.vn', v_pwd, 'Phạm Đức Mạnh (Tài xế Hạng C)', '0988665544', 5, true, v_now, v_now)
    ON CONFLICT ("Id") DO UPDATE SET
        "TenantId" = EXCLUDED."TenantId",
        "Role" = EXCLUDED."Role",
        "PasswordHash" = EXCLUDED."PasswordHash",
        "FullName" = EXCLUDED."FullName",
        "PhoneNumber" = EXCLUDED."PhoneNumber",
        "IsActive" = true,
        "UpdatedAtUtc" = v_now;

    -- Dam bao tai khoan demo luon nam trong tenant chuan (tranh seed khac gan sang tenant khac)
    UPDATE "Users" SET "TenantId" = v_tenant_id, "IsActive" = true
    WHERE "Email" IN ('admin@vdbus.vn', 'dieupk@vdbus.vn', 'ketoan@vdbus.vn',
                      'driver.tuan@vdbus.vn', 'driver.hoang@vdbus.vn');

    -- 4. KHÁCH HÀNG DOANH NGHIỆP B2B
    INSERT INTO "Customers" ("Id", "TenantId", "Name", "Code", "TaxCode", "ContactPerson", "PhoneNumber", "Email", "Address", "CreditLimitVnd", "PaymentTermDays", "IsActive", "CreatedAtUtc", "UpdatedAtUtc")
    VALUES
        ('c1000000-0000-0000-0000-000000000001', v_tenant_id, 'Vinamilk Chi nhánh Đà Nẵng', 'CUST-VINAMILK', '0300588569', 'Nguyễn Văn Hùng', '0905123456', 'hung.nv@vinamilk.vn', 'KCN Hòa Khánh, Liên Chiểu, Đà Nẵng', 500000000, 30, true, v_now, v_now),
        ('c1000000-0000-0000-0000-000000000002', v_tenant_id, 'Tập đoàn Thép Hòa Phát Dung Quất', 'CUST-HOAPHAT', '0102774390', 'Trần Đình Trọng', '0912345678', 'trong.td@hoaphat.vn', 'KKT Dung Quất, Bình Sơn, Quảng Ngãi', 1500000000, 45, true, v_now, v_now),
        ('c1000000-0000-0000-0000-000000000003', v_tenant_id, 'Dệt Kim Viễn Đông', 'CUST-VIENDONG', '0401889922', 'Lê Thị Mai', '0988776655', 'mai.lt@viendong.vn', 'KCN Điện Nam - Điện Ngọc, Quảng Nam', 300000000, 15, true, v_now, v_now),
        ('c1000000-0000-0000-0000-000000000004', v_tenant_id, 'Công ty Bia Heineken Quảng Nam', 'CUST-HEINEKEN', '0400102345', 'Phạm Quốc Bảo', '0935112233', 'bao.pq@heineken.vn', 'KCN Điện Nam, Điện Bàn, Quảng Nam', 800000000, 30, true, v_now, v_now),
        ('c1000000-0000-0000-0000-000000000005', v_tenant_id, 'Thủy sản Đà Nẵng (Danifoods)', 'CUST-DANIFOODS', '0400234567', 'Đoàn Thị Hoa', '0905998877', 'hoa.dt@danifoods.vn', 'KCN Thủy sản Thọ Quang, Sơn Trà, Đà Nẵng', 600000000, 20, true, v_now, v_now)
    ON CONFLICT ("TenantId", "Code") DO UPDATE SET
        "Name" = EXCLUDED."Name",
        "ContactPerson" = EXCLUDED."ContactPerson",
        "Address" = EXCLUDED."Address",
        "CreditLimitVnd" = EXCLUDED."CreditLimitVnd",
        "UpdatedAtUtc" = v_now;

    -- 5. ĐỘI XE (Thông số đăng kiểm & định mức thực tế tại Việt Nam)
    -- Type: 1=LightTruck (<2.5T), 2=MediumTruck (2.5-8T), 3=HeavyTruck (>8T), 4=Refrigerated, 5=Container
    INSERT INTO "Vehicles" ("Id", "TenantId", "LicensePlate", "Type", "MakeModel", "MaxPayloadKg", "CargoVolumeCbm", "LengthMm", "WidthMm", "HeightMm", "AxleCount", "FuelConsumptionLitrePer100Km", "Status", "CurrentLocationLat", "CurrentLocationLng", "LastLocationUpdateUtc", "IsSimulated", "CreatedAtUtc", "UpdatedAtUtc")
    VALUES
        ('e1000000-0000-0000-0000-000000000001', v_tenant_id, '43C-189.24', 2, 'Hino 500 FG8JJ7A Thùng kín (J08E-WE 260PS)', 8500, 37.4, 7400, 2350, 2150, 2, 19.5, 'OnTrip', 16.0745, 108.1630, v_now, false, v_now, v_now),
        ('e1000000-0000-0000-0000-000000000002', v_tenant_id, '43H-012.88', 3, 'Hyundai HD320 4 chân (D6CC 380PS)', 17900, 56.1, 9700, 2360, 2450, 4, 28.0, 'Available', 15.3421, 108.7845, v_now, false, v_now, v_now),
        ('e1000000-0000-0000-0000-000000000003', v_tenant_id, '43C-225.19', 4, 'Isuzu FVR 900 Thùng đông lạnh -20°C (6HK1 240PS)', 7500, 42.8, 8100, 2300, 2300, 2, 19.5, 'OnTrip', 16.1050, 108.2310, v_now, false, v_now, v_now),
        ('e1000000-0000-0000-0000-000000000004', v_tenant_id, '92C-156.40', 3, 'Thaco Auman C160 Thùng mui bạt (Cummins 170PS)', 9100, 37.4, 7400, 2350, 2150, 2, 15.5, 'Available', 15.9320, 108.2780, v_now, false, v_now, v_now),
        ('e1000000-0000-0000-0000-000000000005', v_tenant_id, '43C-311.90', 1, 'Isuzu QKR 270 Đầu vuông Thùng kín (Blue Power 120PS)', 2790, 14.5, 4380, 1870, 1770, 2, 9.0, 'Available', 16.0540, 108.2030, v_now, false, v_now, v_now),
        ('e1000000-0000-0000-0000-000000000006', v_tenant_id, '43H-099.12', 5, 'Đầu kéo Daewoo Novus CL4TF + Rơ-moóc 40ft', 32000, 77.1, 12200, 2440, 2590, 5, 33.0, 'Available', 16.1280, 108.2190, v_now, false, v_now, v_now),
        ('e1000000-0000-0000-0000-000000000007', v_tenant_id, '92C-201.88', 4, 'Hino 300 Series XZU730L Thùng lạnh', 4500, 22.2, 5650, 2020, 1950, 2, 14.5, 'Maintenance', 15.5670, 108.4780, v_now, false, v_now, v_now),
        ('e1000000-0000-0000-0000-000000000008', v_tenant_id, '43C-145.72', 2, 'Thaco Ollin 700B Thùng mui bạt (YZ4105ZLQ 123PS)', 6900, 26.3, 6200, 2100, 2020, 2, 14.5, 'Available', 16.0680, 108.1980, v_now, false, v_now, v_now),
        ('e1000000-0000-0000-0000-000000000009', v_tenant_id, '92H-045.67', 3, 'Dongfeng Hoàng Huy 4 chân Sàn phẳng (Cummins 315PS)', 17900, 48.2, 9500, 2360, 2150, 4, 27.5, 'Available', 15.8900, 108.3120, v_now, false, v_now, v_now),
        ('e1000000-0000-0000-0000-000000000010', v_tenant_id, '43C-556.78', 1, 'Thaco Kia K250 Thùng kín Đô thị (Hyundai D4CB 130PS)', 2490, 9.7, 3500, 1670, 1655, 2, 8.5, 'Available', 16.0600, 108.2100, v_now, false, v_now, v_now)
    ON CONFLICT ("TenantId", "LicensePlate") DO UPDATE SET
        "Type" = EXCLUDED."Type",
        "MakeModel" = EXCLUDED."MakeModel",
        "MaxPayloadKg" = EXCLUDED."MaxPayloadKg",
        "CargoVolumeCbm" = EXCLUDED."CargoVolumeCbm",
        "LengthMm" = EXCLUDED."LengthMm",
        "WidthMm" = EXCLUDED."WidthMm",
        "HeightMm" = EXCLUDED."HeightMm",
        "AxleCount" = EXCLUDED."AxleCount",
        "FuelConsumptionLitrePer100Km" = EXCLUDED."FuelConsumptionLitrePer100Km",
        "Status" = EXCLUDED."Status",
        "CurrentLocationLat" = EXCLUDED."CurrentLocationLat",
        "CurrentLocationLng" = EXCLUDED."CurrentLocationLng",
        "UpdatedAtUtc" = v_now;

    -- 6. TÀI XẾ
    INSERT INTO "Drivers" ("Id", "TenantId", "FullName", "PhoneNumber", "Email", "LicenseNumber", "LicenseClass", "LicenseExpiryDate", "Status", "AssignedVehicleId", "IsSimulated", "CreatedAtUtc", "UpdatedAtUtc")
    VALUES
        ('d1000000-0000-0000-0000-000000000001', v_tenant_id, 'Nguyễn Văn Tuấn', '0905112233', 'driver.tuan@vdbus.vn', '480192837465', 'FC', '2028-12-31 00:00:00+07', 'OnTrip', 'e1000000-0000-0000-0000-000000000001', false, v_now, v_now),
        ('d1000000-0000-0000-0000-000000000002', v_tenant_id, 'Trần Văn Hoàng', '0912445566', 'driver.hoang@vdbus.vn', '480283746519', 'C', '2027-08-15 00:00:00+07', 'Available', 'e1000000-0000-0000-0000-000000000002', false, v_now, v_now),
        ('d1000000-0000-0000-0000-000000000003', v_tenant_id, 'Lê Đình Bảo', '0935778899', 'driver.bao@vdbus.vn', '480394857261', 'C', '2029-05-20 00:00:00+07', 'OnTrip', 'e1000000-0000-0000-0000-000000000003', false, v_now, v_now),
        ('d1000000-0000-0000-0000-000000000004', v_tenant_id, 'Phạm Đức Mạnh', '0988665544', 'driver.manh@vdbus.vn', '480485960172', 'C', '2027-11-30 00:00:00+07', 'Available', 'e1000000-0000-0000-0000-000000000004', false, v_now, v_now),
        ('d1000000-0000-0000-0000-000000000005', v_tenant_id, 'Võ Thành Đạt', '0905223344', 'driver.dat@vdbus.vn', '480576849201', 'B2', '2030-01-10 00:00:00+07', 'Available', 'e1000000-0000-0000-0000-000000000005', false, v_now, v_now),
        ('d1000000-0000-0000-0000-000000000006', v_tenant_id, 'Hoàng Quốc Việt', '0912334455', 'driver.viet@vdbus.vn', '480687950312', 'FC', '2028-09-14 00:00:00+07', 'Available', 'e1000000-0000-0000-0000-000000000006', false, v_now, v_now),
        ('d1000000-0000-0000-0000-000000000007', v_tenant_id, 'Đặng Đình Chính', '0935445566', 'driver.chinh@vdbus.vn', '480798061423', 'C', '2027-04-18 00:00:00+07', 'Available', 'e1000000-0000-0000-0000-000000000007', false, v_now, v_now),
        ('d1000000-0000-0000-0000-000000000008', v_tenant_id, 'Bùi Xuân Trường', '0988113355', 'driver.truong@vdbus.vn', '480809172534', 'C', '2029-10-25 00:00:00+07', 'Available', 'e1000000-0000-0000-0000-000000000008', false, v_now, v_now),
        ('d1000000-0000-0000-0000-000000000009', v_tenant_id, 'Nguyễn Hữu Thắng', '0905667788', 'driver.thang@vdbus.vn', '480910283645', 'FC', '2028-03-30 00:00:00+07', 'Available', 'e1000000-0000-0000-0000-000000000009', false, v_now, v_now),
        ('d1000000-0000-0000-0000-000000000010', v_tenant_id, 'Phan Thanh Tùng', '0912889900', 'driver.tung@vdbus.vn', '481021394756', 'B2', '2030-07-22 00:00:00+07', 'Available', 'e1000000-0000-0000-0000-000000000010', false, v_now, v_now)
    ON CONFLICT ("Id") DO UPDATE SET
        "FullName" = EXCLUDED."FullName",
        "Status" = EXCLUDED."Status",
        "AssignedVehicleId" = EXCLUDED."AssignedVehicleId",
        "UpdatedAtUtc" = v_now;

    -- 7. HÀNG RÀO ĐỊA LÝ (GEOFENCES)
    -- GeofenceType: 0=Warehouse, 1=Port, 2=TollBooth, 3=RestStop
    INSERT INTO "Geofences" ("Id", "TenantId", "Name", "GeofenceType", "CustomerId", "CenterLatitude", "CenterLongitude", "RadiusMeters", "FreeTimeMinutes", "DetentionRatePerHourVnd", "IsActive", "CreatedAtUtc", "UpdatedAtUtc")
    VALUES
        ('6e000000-0000-0000-0000-000000000001', v_tenant_id, 'Kho Tổng Vinamilk Đà Nẵng (KCN Hòa Khánh)', 0, 'c1000000-0000-0000-0000-000000000001', 16.0752, 108.1524, 450, 60, 150000, true, v_now, v_now),
        ('6e000000-0000-0000-0000-000000000002', v_tenant_id, 'Cảng Thép Hòa Phát Dung Quất', 1, 'c1000000-0000-0000-0000-000000000002', 15.3456, 108.7920, 800, 120, 250000, true, v_now, v_now),
        ('6e000000-0000-0000-0000-000000000003', v_tenant_id, 'Nhà máy Bia Heineken Điện Bàn', 0, 'c1000000-0000-0000-0000-000000000004', 15.9124, 108.2815, 500, 90, 180000, true, v_now, v_now),
        ('6e000000-0000-0000-0000-000000000004', v_tenant_id, 'Trạm Thu phí BOT Điện Bàn (Km 943 QL1A)', 2, NULL, 15.8920, 108.2670, 250, 15, 0, true, v_now, v_now),
        ('6e000000-0000-0000-0000-000000000005', v_tenant_id, 'Trạm Thu phí Cao tốc Đà Nẵng - Quảng Ngãi (Tam Kỳ)', 2, NULL, 15.5680, 108.4690, 250, 15, 0, true, v_now, v_now),
        ('6e000000-0000-0000-0000-000000000006', v_tenant_id, 'Cảng Tiên Sa Đà Nẵng', 1, NULL, 16.1285, 108.2215, 1200, 180, 300000, true, v_now, v_now)
    ON CONFLICT ("Id") DO UPDATE SET
        "Name" = EXCLUDED."Name",
        "UpdatedAtUtc" = v_now;

    -- 8. QUY ĐỊNH CẤM TẢI & GIAO THÔNG ĐƯỜNG BỘ
    INSERT INTO "RegulationRules" ("Id", "TenantId", "ProvinceCode", "RouteName", "VehicleType", "StartTime", "EndTime", "MaxWeightTons", "EstimatedFineVnd", "SourceReference", "LegalNote", "IsActive", "CreatedAtUtc", "UpdatedAtUtc")
    VALUES
        ('ba000000-0000-0000-0000-000000000001', v_tenant_id, '43', 'Đường Nguyễn Tất Thành (Đoạn Cầu Thuận Phước - Nguyễn Sinh Sắc)', 'HeavyTruck', '06:00:00'::interval, '08:30:00'::interval, 2.5, 3500000, 'Quyết định 15/2023/QĐ-UBND Đà Nẵng', 'Cấm xe tải có tổng tải trọng trên 2,5 tấn lưu thông giờ cao điểm sáng', true, v_now, v_now),
        ('ba000000-0000-0000-0000-000000000002', v_tenant_id, '43', 'Đường Nguyễn Tất Thành (Đoạn Cầu Thuận Phước - Nguyễn Sinh Sắc)', 'HeavyTruck', '16:30:00'::interval, '19:00:00'::interval, 2.5, 3500000, 'Quyết định 15/2023/QĐ-UBND Đà Nẵng', 'Cấm xe tải có tổng tải trọng trên 2,5 tấn lưu thông giờ cao điểm chiều', true, v_now, v_now),
        ('ba000000-0000-0000-0000-000000000003', v_tenant_id, '43', 'Cầu Sông Hàn (TP. Đà Nẵng)', 'AllTrucks', '00:00:00'::interval, '23:59:59'::interval, 1.5, 5000000, 'Biển báo cầu giao thông số 01-SH', 'Cấm xe tải có tổng tải trọng trên 1,5 tấn lưu thông qua cầu 24/24', true, v_now, v_now),
        ('ba000000-0000-0000-0000-000000000004', v_tenant_id, '92', 'Quốc lộ 1A qua Thị xã Điện Bàn (Quảng Nam)', 'Container', '11:00:00'::interval, '13:00:00'::interval, 30.0, 4000000, 'Thông báo 88/TB-SGTVT Quảng Nam', 'Khuyến nghị giảm tốc dưới 50 km/h và hạn chế xe đầu kéo container giờ trưa', true, v_now, v_now)
    ON CONFLICT ("Id") DO UPDATE SET
        "RouteName" = EXCLUDED."RouteName",
        "SourceReference" = EXCLUDED."SourceReference",
        "LegalNote" = EXCLUDED."LegalNote",
        "UpdatedAtUtc" = v_now;

    -- 9. CHUYẾN XE (TRIPS) — TripStatus: 1=Scheduled, 2=InProgress, 3=Completed, 4=Cancelled
    INSERT INTO "Trips" ("Id", "TenantId", "TripCode", "VehicleId", "DriverId", "Status", "StartTimeUtc", "EndTimeUtc", "TotalDistanceKm", "EstimatedFuelLitre", "TotalTollAmountVnd", "Notes", "CreatedAtUtc", "UpdatedAtUtc")
    VALUES
        ('b1000000-0000-0000-0000-000000000001', v_tenant_id, 'CH-20261207-0881', 'e1000000-0000-0000-0000-000000000001', 'd1000000-0000-0000-0000-000000000001', 2, v_now - INTERVAL '3 hours', NULL, 138.5, 27.0, 180000, 'Chuyến hàng sữa tươi tiệt trùng Vinamilk Liên Chiểu đi Dung Quất', v_now, v_now),
        ('b1000000-0000-0000-0000-000000000002', v_tenant_id, 'CH-20261207-0945', 'e1000000-0000-0000-0000-000000000003', 'd1000000-0000-0000-0000-000000000003', 2, v_now - INTERVAL '1 hours', NULL, 48.2, 9.4, 50000, 'Chuyến thực phẩm đông lạnh Thủy sản Danifoods đi Siêu thị GO! Đà Nẵng', v_now, v_now),
        ('b1000000-0000-0000-0000-000000000003', v_tenant_id, 'CH-20261206-0120', 'e1000000-0000-0000-0000-000000000002', 'd1000000-0000-0000-0000-000000000002', 3, v_now - INTERVAL '28 hours', v_now - INTERVAL '16 hours', 245.0, 68.6, 520000, 'Chuyến thép cuộn Hòa Phát Dung Quất giao KCN Hòa Khánh Đà Nẵng - Đã hoàn tất', v_now - INTERVAL '28 hours', v_now - INTERVAL '16 hours')
    ON CONFLICT ("Id") DO UPDATE SET
        "TripCode" = EXCLUDED."TripCode",
        "VehicleId" = EXCLUDED."VehicleId",
        "DriverId" = EXCLUDED."DriverId",
        "Status" = EXCLUDED."Status",
        "EndTimeUtc" = EXCLUDED."EndTimeUtc",
        "EstimatedFuelLitre" = EXCLUDED."EstimatedFuelLitre",
        "TotalTollAmountVnd" = EXCLUDED."TotalTollAmountVnd",
        "Notes" = EXCLUDED."Notes",
        "UpdatedAtUtc" = v_now;

    -- 10. ĐIỂM DỪNG LỘ TRÌNH CHUYẾN XE (STOPS)
    INSERT INTO "Stops" ("Id", "TenantId", "TripId", "StopOrder", "StopType", "Address", "Latitude", "Longitude", "ScheduledArrivalUtc", "ActualArrivalUtc", "ActualDepartureUtc", "ContactPerson", "ContactPhone", "Status", "Notes", "CreatedAtUtc", "UpdatedAtUtc")
    VALUES
        ('5a000000-0000-0000-0000-000000000001', v_tenant_id, 'b1000000-0000-0000-0000-000000000001', 1, 'Pickup', 'Kho Tổng Vinamilk Hòa Khánh, Liên Chiểu, Đà Nẵng', 16.0752, 108.1524, v_now - INTERVAL '3 hours', v_now - INTERVAL '3 hours', v_now - INTERVAL '2 hours 15 mins', 'Nguyễn Văn Hùng (Thủ kho 1)', '0905123456', 'Completed', 'Bốc xếp 240 thùng sữa tươi & sữa đặc', v_now, v_now),
        ('5a000000-0000-0000-0000-000000000002', v_tenant_id, 'b1000000-0000-0000-0000-000000000001', 2, 'Delivery', 'Kho NPP Sữa Bình Sơn, KKT Dung Quất, Quảng Ngãi', 15.3456, 108.7920, v_now + INTERVAL '2 hours', NULL, NULL, 'Chị Lan (Thủ kho nhận)', '0912445588', 'Pending', 'Giao hàng và ký nhận ePOD điện tử', v_now, v_now),
        ('5a000000-0000-0000-0000-000000000003', v_tenant_id, 'b1000000-0000-0000-0000-000000000002', 1, 'Pickup', 'Kho Thủy sản Danifoods Thọ Quang, Sơn Trà, Đà Nẵng', 16.1050, 108.2310, v_now - INTERVAL '1 hours', v_now - INTERVAL '1 hours', v_now - INTERVAL '40 mins', 'Anh Hải (Điều độ kho lạnh)', '0905998877', 'Completed', 'Lấy 1,5 tấn cá basa fillet đông lạnh (-18°C)', v_now, v_now),
        ('5a000000-0000-0000-0000-000000000004', v_tenant_id, 'b1000000-0000-0000-0000-000000000002', 2, 'Delivery', 'Kho Lạnh Siêu thị GO! Đà Nẵng, 255 Hùng Vương, Thanh Khê', 16.0640, 108.2045, v_now + INTERVAL '45 mins', NULL, NULL, 'Anh Cường (Bộ phận nhận hàng)', '0988665511', 'Pending', 'Kiểm tra nhiệt độ thùng đạt chuẩn trước khi dỡ hàng', v_now, v_now)
    ON CONFLICT ("Id") DO UPDATE SET
        "Address" = EXCLUDED."Address",
        "ContactPerson" = EXCLUDED."ContactPerson",
        "Notes" = EXCLUDED."Notes",
        "UpdatedAtUtc" = v_now;

    -- 11. ĐƠN HÀNG B2B — OrderStatus: 1=Draft, 2=PendingDispatch, 3=Assigned, 4=DriverAccepted, 5=InTransitToPickup, 6=LoadingCargo, 7=InTransitDelivery, 8=Delivered
    UPDATE "Orders"
    SET "TrackingToken" = "TrackingToken" || '_legacy_' || LEFT("Id"::text, 8)
    WHERE "TrackingToken" IN (
        'vdbus_trk_f91a82b4c73d9e018a4bc7102e3f49ab',
        'vdbus_trk_78bc3410a92de4f76201bda829c4ef01',
        'vdbus_trk_hoaphat_steel_dungquat_2026',
        'vdbus_trk_heineken_dn_20261207'
    )
    AND "Id" NOT IN (
        '0a000000-0000-0000-0000-000000000001',
        '0a000000-0000-0000-0000-000000000002',
        '0a000000-0000-0000-0000-000000000003',
        '0a000000-0000-0000-0000-000000000004'
    );

    INSERT INTO "Orders" ("Id", "TenantId", "OrderCode", "CustomerId", "Status", "RequiredVehicleType", "TotalWeightKg", "TotalVolumeCbm", "PickupAddress", "PickupLat", "PickupLng", "PickupWindowStartUtc", "PickupWindowEndUtc", "PickupContactName", "PickupContactPhone", "DeliveryAddress", "DeliveryLat", "DeliveryLng", "DeliveryWindowStartUtc", "DeliveryWindowEndUtc", "DeliveryContactName", "DeliveryContactPhone", "FreightAmountVnd", "Notes", "TrackingToken", "TripId", "CreatedAtUtc", "UpdatedAtUtc")
    VALUES
        ('0a000000-0000-0000-0000-000000000001', v_tenant_id, 'DH-20261207-8192', 'c1000000-0000-0000-0000-000000000001', 7, 2, 7200, 32, 'KCN Hòa Khánh, Liên Chiểu, Đà Nẵng', 16.0752, 108.1524, v_now - INTERVAL '4 hours', v_now - INTERVAL '2 hours', 'Nguyễn Văn Hùng', '0905123456', 'KKT Dung Quất, Bình Sơn, Quảng Ngãi', 15.3456, 108.7920, v_now + INTERVAL '1 hours', v_now + INTERVAL '4 hours', 'Trần Đình Trọng', '0912345678', 8500000, 'Hàng dễ vỡ, bảo quản khô ráo, xếp tối đa 4 lớp pallet gỗ tiêu chuẩn', 'vdbus_trk_f91a82b4c73d9e018a4bc7102e3f49ab', 'b1000000-0000-0000-0000-000000000001', v_now, v_now),
        ('0a000000-0000-0000-0000-000000000002', v_tenant_id, 'DH-20261207-1102', 'c1000000-0000-0000-0000-000000000005', 7, 4, 1500, 8, 'KCN Thủy sản Thọ Quang, Sơn Trà, Đà Nẵng', 16.1050, 108.2310, v_now - INTERVAL '2 hours', v_now, 'Đoàn Thị Hoa', '0905998877', 'Kho Siêu thị GO! Đà Nẵng, Thanh Khê, Đà Nẵng', 16.0640, 108.2045, v_now + INTERVAL '30 mins', v_now + INTERVAL '2 hours', 'Lê Văn Phúc', '0935112244', 3200000, 'Nhiệt độ thùng lạnh bắt buộc giữ từ -20°C đến -16°C suốt hành trình', 'vdbus_trk_78bc3410a92de4f76201bda829c4ef01', 'b1000000-0000-0000-0000-000000000002', v_now, v_now),
        ('0a000000-0000-0000-0000-000000000003', v_tenant_id, 'DH-20261206-4012', 'c1000000-0000-0000-0000-000000000002', 8, 3, 17500, 22, 'Cảng Thép Hòa Phát Dung Quất, Quảng Ngãi', 15.3456, 108.7920, v_now - INTERVAL '30 hours', v_now - INTERVAL '26 hours', 'Trần Đình Trọng', '0912345678', 'Công trình KCN Hòa Khánh, Đà Nẵng', 16.0752, 108.1524, v_now - INTERVAL '18 hours', v_now - INTERVAL '15 hours', 'Kỹ sư Trương Nguyên Phúc', '0905778899', 18500000, 'Vận chuyển thép cuộn xây dựng, bắt buộc chằng buộc cáp xích 4 góc', 'vdbus_trk_hoaphat_steel_dungquat_2026', 'b1000000-0000-0000-0000-000000000003', v_now - INTERVAL '32 hours', v_now - INTERVAL '16 hours'),
        ('0a000000-0000-0000-0000-000000000004', v_tenant_id, 'DH-20261207-5501', 'c1000000-0000-0000-0000-000000000004', 2, 3, 8500, 36, 'KCN Điện Nam, Điện Bàn, Quảng Nam', 15.9320, 108.2780, v_now + INTERVAL '2 hours', v_now + INTERVAL '5 hours', 'Kho Bia Heineken Quảng Nam', '0935112233', 'Tổng đại lý Bia Đà Nẵng, 120 Cách Mạng Tháng 8, Cẩm Lệ', 16.0310, 108.2050, v_now + INTERVAL '6 hours', v_now + INTERVAL '10 hour', 'Đại lý Bia Cẩm Lệ', '0935444555', 5200000, 'Hàng thủy tinh dễ vỡ, che bạt kín chống nắng mưa', 'vdbus_trk_heineken_dn_20261207', NULL, v_now, v_now)
    ON CONFLICT ("Id") DO UPDATE SET
        "OrderCode" = EXCLUDED."OrderCode",
        "Status" = EXCLUDED."Status",
        "PickupAddress" = EXCLUDED."PickupAddress",
        "PickupContactName" = EXCLUDED."PickupContactName",
        "DeliveryAddress" = EXCLUDED."DeliveryAddress",
        "DeliveryContactName" = EXCLUDED."DeliveryContactName",
        "Notes" = EXCLUDED."Notes",
        "TrackingToken" = EXCLUDED."TrackingToken",
        "TripId" = EXCLUDED."TripId",
        "UpdatedAtUtc" = v_now;

    -- 12. CHI TIẾT HÀNG HÓA (ORDER ITEMS)
    INSERT INTO "OrderItems" ("Id", "TenantId", "OrderId", "ItemName", "Quantity", "Unit", "WeightKg", "VolumeCbm", "IsFragile", "Notes", "CreatedAtUtc", "UpdatedAtUtc")
    VALUES
        ('0b000000-0000-0000-0000-000000000001', v_tenant_id, '0a000000-0000-0000-0000-000000000001', 'Sữa tươi tiệt trùng Vinamilk 100% 1L (Thùng 12 hộp)', 120, 'Thùng', 3600, 16, true, 'Hàng chuẩn xuất kho', v_now, v_now),
        ('0b000000-0000-0000-0000-000000000002', v_tenant_id, '0a000000-0000-0000-0000-000000000001', 'Sữa đặc Có Đường Ông Thọ Hộp Thiếc 380g (Thùng 48 hộp)', 120, 'Thùng', 3600, 16, false, 'Đóng thùng carton tiêu chuẩn', v_now, v_now),
        ('0b000000-0000-0000-0000-000000000003', v_tenant_id, '0a000000-0000-0000-0000-000000000002', 'Cá Basa Fillet đông lạnh xuất khẩu Danifoods', 150, 'Thùng', 1500, 8, false, 'Nhiệt độ bảo quản -18°C', v_now, v_now),
        ('0b000000-0000-0000-0000-000000000004', v_tenant_id, '0a000000-0000-0000-0000-000000000003', 'Thép cuộn xây dựng Hòa Phát Phi 10 (Cuộn 1,25 tấn)', 14, 'Cuộn', 17500, 22, false, 'Thép mác CB300-T', v_now - INTERVAL '32 hours', v_now - INTERVAL '32 hours')
    ON CONFLICT ("Id") DO UPDATE SET
        "ItemName" = EXCLUDED."ItemName",
        "Notes" = EXCLUDED."Notes",
        "UpdatedAtUtc" = v_now;

    -- 13. CHỨNG TỪ ePOD (POD RECORDS)
    INSERT INTO "PodRecords" ("Id", "TenantId", "OrderId", "TripId", "RecipientName", "RecipientPhone", "SignatureBase64", "PhotoUrl", "Latitude", "Longitude", "TimestampUtc", "HashSha256", "IsVerified", "Notes", "CreatedAtUtc", "UpdatedAtUtc")
    VALUES
        ('0c000000-0000-0000-0000-000000000001', v_tenant_id, '0a000000-0000-0000-0000-000000000003', 'b1000000-0000-0000-0000-000000000003', 'Kỹ sư Trương Nguyên Phúc', '0905778899', 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="200" height="80"><path d="M10 50 Q 50 10, 100 50 T 190 40" stroke="%231E3A8A" stroke-width="3" fill="none"/></svg>', 'https://images.unsplash.com/photo-1586528116311-ad8dd3c8310d?auto=format&fit=crop&w=600&q=80', 16.0752, 108.1524, v_now - INTERVAL '16 hours', 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855', true, 'Giao nhận đủ 14 cuộn thép xây dựng Hòa Phát, không trầy xước, CO/CQ đầy đủ', v_now - INTERVAL '16 hours', v_now - INTERVAL '16 hours')
    ON CONFLICT ("TenantId", "OrderId") DO UPDATE SET
        "RecipientName" = EXCLUDED."RecipientName",
        "Notes" = EXCLUDED."Notes",
        "UpdatedAtUtc" = v_now;

    -- 14. HỒ SƠ GIẤY TỜ XE (VEHICLE DOCUMENTS)
    -- DocumentType: 0=VehicleRegistration, 1=InspectionCertificate, 2=CivilLiabilityInsurance, 3=PhysicalDamageInsurance, 4=TransportBadge
    INSERT INTO "VehicleDocuments" ("Id", "TenantId", "VehicleId", "DocumentType", "DocumentNumber", "Issuer", "IssuedDateUtc", "ExpiryDateUtc", "AlertBeforeDays", "IsAlertActive", "FileScanUrl", "Notes", "IsSimulated", "CreatedAtUtc", "UpdatedAtUtc")
    VALUES
        ('0d000000-0000-0000-0000-000000000001', v_tenant_id, 'e1000000-0000-0000-0000-000000000001', 0, 'ĐKX-43C18924', 'Phòng CSGT Công an TP. Đà Nẵng', v_now - INTERVAL '730 days', v_now + INTERVAL '1000 days', 30, false, '/docs/dkx-43c18924.pdf', 'Chứng nhận đăng ký xe ô tô tải Hino 500 FG8JJ7A', false, v_now, v_now),
        ('0d000000-0000-0000-0000-000000000002', v_tenant_id, 'e1000000-0000-0000-0000-000000000001', 1, 'KĐ-4301S-8924', 'Trung tâm Đăng kiểm 43-01S Đà Nẵng', v_now - INTERVAL '180 days', v_now + INTERVAL '25 days', 30, true, '/docs/dangkiem-43c18924.pdf', 'Sắp hết hạn đăng kiểm định kỳ trong vòng 25 ngày tới', false, v_now, v_now),
        ('0d000000-0000-0000-0000-000000000003', v_tenant_id, 'e1000000-0000-0000-0000-000000000001', 2, 'BH-BVI-992104', 'Tổng Công ty Bảo hiểm Bảo Việt', v_now - INTERVAL '200 days', v_now + INTERVAL '165 days', 15, false, '/docs/baohiem-43c18924.pdf', 'Bảo hiểm TNDS bắt buộc chủ xe cơ giới', false, v_now, v_now),
        ('0d000000-0000-0000-0000-000000000004', v_tenant_id, 'e1000000-0000-0000-0000-000000000001', 4, 'PH-XT-43C18924', 'Sở Giao thông Vận tải TP. Đà Nẵng', v_now - INTERVAL '300 days', v_now + INTERVAL '400 days', 30, false, '/docs/phuhieu-43c18924.pdf', 'Phù hiệu Xe Tải hoạt động kinh doanh vận tải', false, v_now, v_now),
        ('0d000000-0000-0000-0000-000000000005', v_tenant_id, 'e1000000-0000-0000-0000-000000000003', 1, 'KĐ-4302S-2251', 'Trung tâm Đăng kiểm 43-02S Đà Nẵng', v_now - INTERVAL '300 days', v_now + INTERVAL '65 days', 30, false, '/docs/dangkiem-43c22519.pdf', 'Kiểm định an toàn kỹ thuật thùng xe đông lạnh', false, v_now, v_now)
    ON CONFLICT ("Id") DO UPDATE SET
        "DocumentType" = EXCLUDED."DocumentType",
        "Issuer" = EXCLUDED."Issuer",
        "Notes" = EXCLUDED."Notes",
        "UpdatedAtUtc" = v_now;

    -- 15. THIẾT BỊ IoT & CẢM BIẾN (DEVICES)
    INSERT INTO "Devices" ("Id", "TenantId", "SerialNumber", "Name", "DeviceType", "VehicleId", "BatteryPercentage", "LastHeartbeatUtc", "IsActive", "FirmwareVersion", "IsSimulated", "CreatedAtUtc", "UpdatedAtUtc")
    VALUES
        ('0e000000-0000-0000-0000-000000000001', v_tenant_id, 'IOT-GPS-43C18924', 'Định vị GPS 4G Hino 500 (QCVN 31)', 0, 'e1000000-0000-0000-0000-000000000001', 98, v_now, true, 'v3.2.1-prod', false, v_now, v_now),
        ('0e000000-0000-0000-0000-000000000002', v_tenant_id, 'IOT-TEMP-43C22519', 'Cảm biến Nhiệt độ Thùng Lạnh BLE', 1, 'e1000000-0000-0000-0000-000000000003', 92, v_now, true, 'v2.0.8-prod', false, v_now, v_now),
        ('0e000000-0000-0000-0000-000000000003', v_tenant_id, 'IOT-TPMS-43H01288', 'Giám sát Áp suất Lốp TPMS 4 Trục', 2, 'e1000000-0000-0000-0000-000000000002', 88, v_now, true, 'v1.4.0-prod', false, v_now, v_now)
    ON CONFLICT ("Id") DO UPDATE SET
        "SerialNumber" = EXCLUDED."SerialNumber",
        "Name" = EXCLUDED."Name",
        "LastHeartbeatUtc" = v_now,
        "UpdatedAtUtc" = v_now;

    -- 16. DỮ LIỆU TELEMETRY MỚI NHẤT (GPS, Tốc độ, Nhiệt độ chuỗi lạnh, Áp suất lốp TPMS)
    INSERT INTO "TelemetryRecords" ("Id", "TenantId", "DeviceId", "VehicleId", "RecordedAtUtc", "Latitude", "Longitude", "SpeedKmh", "HeadingDegrees", "TemperatureCelsius", "HumidityPercentage", "FuelLevelPercentage", "TirePressuresJson", "IsDoorOpen", "IsSimulated", "CreatedAtUtc", "UpdatedAtUtc")
    VALUES
        ('7e000000-0000-0000-0000-000000000001', v_tenant_id, '0e000000-0000-0000-0000-000000000001', 'e1000000-0000-0000-0000-000000000001', v_now - INTERVAL '2 minutes', 16.0745, 108.1630, 56.5, 165.0, 24.5, 62.0, 78.0, '[{"position":"FL","pressurePsi":115,"temperatureCelsius":46},{"position":"FR","pressurePsi":116,"temperatureCelsius":47},{"position":"RL1","pressurePsi":118,"temperatureCelsius":51},{"position":"RL2","pressurePsi":117,"temperatureCelsius":50},{"position":"RR1","pressurePsi":118,"temperatureCelsius":52},{"position":"RR2","pressurePsi":117,"temperatureCelsius":51}]', false, false, v_now, v_now),
        ('7e000000-0000-0000-0000-000000000002', v_tenant_id, '0e000000-0000-0000-0000-000000000002', 'e1000000-0000-0000-0000-000000000003', v_now - INTERVAL '1 minute', 16.1050, 108.2310, 44.0, 210.0, -18.6, 84.0, 69.0, '[{"position":"FL","pressurePsi":114,"temperatureCelsius":42},{"position":"FR","pressurePsi":114,"temperatureCelsius":43},{"position":"RL1","pressurePsi":116,"temperatureCelsius":46},{"position":"RL2","pressurePsi":115,"temperatureCelsius":45},{"position":"RR1","pressurePsi":116,"temperatureCelsius":46},{"position":"RR2","pressurePsi":115,"temperatureCelsius":45}]', false, false, v_now, v_now)
    ON CONFLICT ("Id") DO UPDATE SET
        "RecordedAtUtc" = EXCLUDED."RecordedAtUtc",
        "TemperatureCelsius" = EXCLUDED."TemperatureCelsius",
        "TirePressuresJson" = EXCLUDED."TirePressuresJson",
        "UpdatedAtUtc" = v_now;

    -- 17. GIAO DỊCH THU PHÍ BOT VETC / ePASS (Biểu phí thực tế QL1A & Cao tốc ĐN-QN)
    INSERT INTO "TollTransactions" ("Id", "TenantId", "TransactionCode", "StationName", "TollProvider", "VehicleId", "TripId", "AmountVnd", "PassedAtUtc", "IsReconciled", "IsSimulated", "Notes", "CreatedAtUtc", "UpdatedAtUtc")
    VALUES
        ('0f000000-0000-0000-0000-000000000001', v_tenant_id, 'VETC-20261207-08912', 'Trạm Thu phí BOT Điện Bàn (Km 943 QL1A)', 'VETC', 'e1000000-0000-0000-0000-000000000001', 'b1000000-0000-0000-0000-000000000001', 50000, v_now - INTERVAL '2 hours 10 mins', true, false, 'Trừ tự động qua làn ETC (Xe tải nhóm 3: 4 - 10 tấn)', v_now, v_now),
        ('0f000000-0000-0000-0000-000000000002', v_tenant_id, 'EPASS-20261207-09415', 'Cao tốc Đà Nẵng - Quảng Ngãi (Túy Loan - Tam Kỳ)', 'ePass', 'e1000000-0000-0000-0000-000000000001', 'b1000000-0000-0000-0000-000000000001', 130000, v_now - INTERVAL '1 hours 15 mins', true, false, 'Giao dịch thu phí kín ETC thành công (Nhóm 3)', v_now, v_now),
        ('0f000000-0000-0000-0000-000000000003', v_tenant_id, 'VETC-20261206-07119', 'Trạm Thu phí Bắc Hải Vân (Hầm Hải Vân)', 'VETC', 'e1000000-0000-0000-0000-000000000002', 'b1000000-0000-0000-0000-000000000003', 480000, v_now - INTERVAL '24 hours', true, false, 'Đối soát khớp mã thẻ và biển số xe 43H-012.88 (Nhóm 5)', v_now - INTERVAL '24 hours', v_now - INTERVAL '24 hours')
    ON CONFLICT ("Id") DO UPDATE SET
        "TransactionCode" = EXCLUDED."TransactionCode",
        "StationName" = EXCLUDED."StationName",
        "AmountVnd" = EXCLUDED."AmountVnd",
        "Notes" = EXCLUDED."Notes",
        "UpdatedAtUtc" = v_now;

    -- 18. PHIẾU ĐỔ DẦU DIESEL (Giá Petrolimex vùng 2 thực tế)
    INSERT INTO "FuelRecords" ("Id", "TenantId", "VehicleId", "DriverId", "TripId", "OdometerKm", "FuelLitre", "UnitPriceVnd", "TotalAmountVnd", "StationName", "SensorLitreBeforeRefuel", "SensorLitreAfterRefuel", "AbnormalityScore", "AbnormalityReason", "ConfidenceRating", "PurchasedAtUtc", "ReceiptPhotoUrl", "Notes", "IsSimulated", "CreatedAtUtc", "UpdatedAtUtc")
    VALUES
        ('f1000000-0000-0000-0000-000000000001', v_tenant_id, 'e1000000-0000-0000-0000-000000000001', 'd1000000-0000-0000-0000-000000000001', 'b1000000-0000-0000-0000-000000000001', 142850, 65.5, 20850, 1365675, 'CHXD Petrolimex Số 12 Hòa Cầm (Đà Nẵng)', 35.0, 100.5, 0.02, 'Bình thường — sai lệch cảm biến mức dầu dưới 1,5%', 0.98, v_now - INTERVAL '2 hours 45 mins', 'https://images.unsplash.com/photo-1545454675-3531b543be5d?auto=format&fit=crop&w=600&q=80', 'Đổ dầu Diesel 0,05S trước giờ xuất phát', false, v_now, v_now),
        ('f1000000-0000-0000-0000-000000000002', v_tenant_id, 'e1000000-0000-0000-0000-000000000002', 'd1000000-0000-0000-0000-000000000002', 'b1000000-0000-0000-0000-000000000003', 285400, 120.0, 20850, 2502000, 'CHXD PVOIL KKT Dung Quất (Quảng Ngãi)', 50.0, 170.0, 0.01, 'Khớp hoàn toàn dữ liệu thẻ nhiên liệu', 0.99, v_now - INTERVAL '25 hours', 'https://images.unsplash.com/photo-1545454675-3531b543be5d?auto=format&fit=crop&w=600&q=80', 'Đổ đầy bình xe 4 chân sau khi nhận thép cuộn', false, v_now - INTERVAL '25 hours', v_now - INTERVAL '25 hours')
    ON CONFLICT ("Id") DO UPDATE SET
        "StationName" = EXCLUDED."StationName",
        "AbnormalityReason" = EXCLUDED."AbnormalityReason",
        "Notes" = EXCLUDED."Notes",
        "UpdatedAtUtc" = v_now;

    -- 19. BẢO DƯỠNG ĐỊNH KỲ (MAINTENANCE ORDERS)
    INSERT INTO "MaintenanceOrders" ("Id", "TenantId", "VehicleId", "OrderCode", "MaintenanceType", "OdometerKm", "TotalCostVnd", "GarageName", "Description", "PartsReplaced", "ScheduledDateUtc", "CompletedDateUtc", "Status", "InvoiceDocumentUrl", "IsSimulated", "CreatedAtUtc", "UpdatedAtUtc")
    VALUES
        ('3a000000-0000-0000-0000-000000000001', v_tenant_id, 'e1000000-0000-0000-0000-000000000007', 'BĐ-202612-001', 1, 96400, 4850000, 'Xưởng Dịch vụ Hino Đà Nẵng (Hòa Vang)', 'Bảo dưỡng định kỳ 100.000 km & kiểm tra hệ thống máy lạnh thùng', 'Dầu nhớt Hino 15W-40 (18L), Lọc nhớt, Lọc nhiên liệu, Gas lạnh R404A', v_now - INTERVAL '1 day', NULL, 'InProgress', '', false, v_now, v_now),
        ('3a000000-0000-0000-0000-000000000002', v_tenant_id, 'e1000000-0000-0000-0000-000000000001', 'BĐ-202611-018', 2, 140000, 3200000, 'Garage Ô tô Tải Miền Trung (Liên Chiểu)', 'Thay má phanh khí nén và bảo dưỡng cân chỉnh độ chụm 2 trục', 'Bộ má phanh trước/sau Hino 500, Mỡ chịu nhiệt cao áp', v_now - INTERVAL '12 days', v_now - INTERVAL '11 days', 'Completed', '/docs/hd-baoduong-43c18924.pdf', false, v_now - INTERVAL '12 days', v_now - INTERVAL '11 days')
    ON CONFLICT ("Id") DO UPDATE SET
        "GarageName" = EXCLUDED."GarageName",
        "Description" = EXCLUDED."Description",
        "PartsReplaced" = EXCLUDED."PartsReplaced",
        "UpdatedAtUtc" = v_now;

    -- 20. HÓA ĐƠN CƯỚC VẬN TẢI B2B (INVOICES) — Status: 1=Pending, 2=PartiallyPaid, 3=Paid, 4=Overdue
    INSERT INTO "Invoices" ("Id", "TenantId", "InvoiceCode", "CustomerId", "OrderId", "SubtotalVnd", "TaxPercent", "TaxAmountVnd", "TotalAmountVnd", "Status", "IssuedDateUtc", "DueDateUtc", "PaymentDateUtc", "PaymentReference", "Notes", "CreatedAtUtc", "UpdatedAtUtc")
    VALUES
        ('f2000000-0000-0000-0000-000000000001', v_tenant_id, 'HD-202612-0089', 'c1000000-0000-0000-0000-000000000002', '0a000000-0000-0000-0000-000000000003', 18500000, 8.0, 1480000, 19980000, 3, v_now - INTERVAL '15 hours', v_now + INTERVAL '30 days', v_now - INTERVAL '10 hours', 'UNC-VCB-88391024', 'Thanh toán cước vận chuyển thép cuộn Hòa Phát', v_now - INTERVAL '15 hours', v_now - INTERVAL '10 hours'),
        ('f2000000-0000-0000-0000-000000000002', v_tenant_id, 'HD-202612-0001', 'c1000000-0000-0000-0000-000000000001', '0a000000-0000-0000-0000-000000000001', 8500000, 8.0, 680000, 9180000, 1, v_now, v_now + INTERVAL '30 days', NULL, '', 'Hóa đơn tạm tính chuyến sữa Vinamilk (Đang vận chuyển)', v_now, v_now)
    ON CONFLICT ("Id") DO UPDATE SET
        "InvoiceCode" = EXCLUDED."InvoiceCode",
        "Notes" = EXCLUDED."Notes",
        "UpdatedAtUtc" = v_now;

    -- 21. CHECKLIST KIỂM TRA XE TRƯỚC CHUYẾN (PRE-TRIP) & HẠNG MỤC
    INSERT INTO "VehicleChecklists" ("Id", "TenantId", "VehicleId", "LicensePlate", "TripId", "DriverId", "ChecklistType", "Status", "TotalItems", "PassedItems", "FailedItems", "CompletionPercent", "StartedAtUtc", "CompletedAtUtc", "DriverSignatureHash", "InspectorUserId", "Notes", "CreatedAtUtc", "UpdatedAtUtc")
    VALUES
        ('4c000000-0000-0000-0000-000000000001', v_tenant_id, 'e1000000-0000-0000-0000-000000000001', '43C-189.24', 'b1000000-0000-0000-0000-000000000001', 'd1000000-0000-0000-0000-000000000001', 'PreTrip', 2, 5, 4, 1, 80.0, v_now - INTERVAL '3 hours', NULL, '', 'd1000000-0000-0000-0000-000000000001', 'Phiếu kiểm tra an toàn trước xuất bến Hino 500', v_now, v_now)
    ON CONFLICT ("Id") DO UPDATE SET
        "Notes" = EXCLUDED."Notes",
        "UpdatedAtUtc" = v_now;

    INSERT INTO "ChecklistItems" ("Id", "TenantId", "ChecklistId", "ItemCode", "Title", "Category", "IsPassed", "Note", "IsCritical", "CreatedAtUtc", "UpdatedAtUtc")
    VALUES
        ('4d000000-0000-0000-0000-000000000001', v_tenant_id, '4c000000-0000-0000-0000-000000000001', 'CK-TPMS', 'Áp suất lốp xe (TPMS 6 bánh)', 'Tires', true, '115 - 118 PSI đạt chuẩn an toàn', true, v_now, v_now),
        ('4d000000-0000-0000-0000-000000000002', v_tenant_id, '4c000000-0000-0000-0000-000000000001', 'CK-FUEL', 'Dầu Diesel và mức dầu bôi trơn', 'Safety', true, 'Bình nhiên liệu 78%, áp suất dầu bình thường', true, v_now, v_now),
        ('4d000000-0000-0000-0000-000000000003', v_tenant_id, '4c000000-0000-0000-0000-000000000001', 'CK-BRAKE', 'Hệ thống phanh khí nén & ABS', 'Brakes', true, 'Đồng hồ áp hơi 8,5 bar', true, v_now, v_now),
        ('4d000000-0000-0000-0000-000000000004', v_tenant_id, '4c000000-0000-0000-0000-000000000001', 'CK-LIGHTS', 'Hệ thống đèn chiếu sáng & còi cảnh báo', 'Lights', true, 'Đèn pha, xi-nhan, đèn lùi hoạt động tốt', false, v_now, v_now),
        ('4d000000-0000-0000-0000-000000000005', v_tenant_id, '4c000000-0000-0000-0000-000000000001', 'CK-DOCS', 'Giấy tờ xe, Đăng kiểm & Phù hiệu xe tải', 'Documents', false, 'Kiểm tra lại bản gốc phù hiệu trước khi rời bãi', true, v_now, v_now)
    ON CONFLICT ("Id") DO UPDATE SET
        "Title" = EXCLUDED."Title",
        "Note" = EXCLUDED."Note",
        "UpdatedAtUtc" = v_now;

    -- 22. MÃ KIỆN HÀNG QR / BARCODE (PACKAGE CODES)
    INSERT INTO "PackageCodes" ("Id", "TenantId", "OrderId", "CodeValue", "CodeType", "BarcodeFormat", "IsScanned", "ScannedByUserId", "ScanLocation", "CreatedAtUtc", "UpdatedAtUtc")
    VALUES
        ('5c000000-0000-0000-0000-000000000001', v_tenant_id, '0a000000-0000-0000-0000-000000000001', 'PKG-VNM-0001', 'QR', 'QR_CODE', false, '', '', v_now, v_now),
        ('5c000000-0000-0000-0000-000000000002', v_tenant_id, '0a000000-0000-0000-0000-000000000001', 'PKG-VNM-0002', 'Barcode', 'CODE128', false, '', '', v_now, v_now)
    ON CONFLICT ("Id") DO NOTHING;

    -- 23. NHẬT KÝ NEO XE BẾN BÃI (DETENTION RECORDS)
    INSERT INTO "DetentionRecords" ("Id", "TenantId", "GeofenceId", "VehicleId", "TripId", "CustomerId", "ArrivedAtUtc", "DepartedAtUtc", "FreeTimeMinutes", "DetentionMinutes", "DetentionFeeVnd", "Status", "Notes", "CreatedAtUtc", "UpdatedAtUtc")
    VALUES
        ('6d000000-0000-0000-0000-000000000001', v_tenant_id, '6e000000-0000-0000-0000-000000000001', 'e1000000-0000-0000-0000-000000000001', 'b1000000-0000-0000-0000-000000000001', 'c1000000-0000-0000-0000-000000000001', v_now - INTERVAL '3 hours 10 mins', v_now - INTERVAL '1 hour 50 mins', 60, 80, 50000, 'Tracking', 'Chờ xếp hàng pallet sữa Vinamilk quá 20 phút miễn phí', v_now, v_now)
    ON CONFLICT ("Id") DO UPDATE SET
        "Notes" = EXCLUDED."Notes",
        "UpdatedAtUtc" = v_now;

END $$;
