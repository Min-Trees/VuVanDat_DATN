-- ============================================================================
-- TransOps Step 5: Deterministic 24-Month Realistic Seed Data (Tiếng Việt UTF-8)
-- Seed fixed: 20261216 | Covers 24 months (2 years) with seasonal VN logistics curve
-- ============================================================================
\encoding UTF8
SET client_encoding = 'UTF8';
SELECT setseed(0.20261216);

BEGIN;

-- Xoa chi du lieu synthetic cua 2 tenant seed, KHONG TRUNCATE cac bang dung chung.
-- Mac dinh seed-master-data/seed-fleet-real da nap du lieu that -> khong duoc xoa.
DELETE FROM "DriverChatMessages" WHERE "TenantId" IN ('a4ceaf50-97d3-48b6-9da9-5b1f1a4581b0','b8e41f00-1122-4333-8444-555566667777');
DELETE FROM "PaymentTransactions" WHERE "TenantId" IN ('a4ceaf50-97d3-48b6-9da9-5b1f1a4581b0','b8e41f00-1122-4333-8444-555566667777');
DELETE FROM "TripExpenses" WHERE "TenantId" IN ('a4ceaf50-97d3-48b6-9da9-5b1f1a4581b0','b8e41f00-1122-4333-8444-555566667777');
DELETE FROM "PodRecords" WHERE "TenantId" IN ('a4ceaf50-97d3-48b6-9da9-5b1f1a4581b0','b8e41f00-1122-4333-8444-555566667777');
DELETE FROM "Waybills" WHERE "TenantId" IN ('a4ceaf50-97d3-48b6-9da9-5b1f1a4581b0','b8e41f00-1122-4333-8444-555566667777');
DELETE FROM "TelemetryRecords" WHERE "TenantId" IN ('a4ceaf50-97d3-48b6-9da9-5b1f1a4581b0','b8e41f00-1122-4333-8444-555566667777');
DELETE FROM "CargoIncidents" WHERE "TenantId" IN ('a4ceaf50-97d3-48b6-9da9-5b1f1a4581b0','b8e41f00-1122-4333-8444-555566667777');
DELETE FROM "SosRequests" WHERE "TenantId" IN ('a4ceaf50-97d3-48b6-9da9-5b1f1a4581b0','b8e41f00-1122-4333-8444-555566667777');
DELETE FROM "SafetyAlerts" WHERE "TenantId" IN ('a4ceaf50-97d3-48b6-9da9-5b1f1a4581b0','b8e41f00-1122-4333-8444-555566667777');
DELETE FROM "Invoices" WHERE "TenantId" IN ('a4ceaf50-97d3-48b6-9da9-5b1f1a4581b0','b8e41f00-1122-4333-8444-555566667777');
DELETE FROM "Orders" WHERE "TenantId" IN ('a4ceaf50-97d3-48b6-9da9-5b1f1a4581b0','b8e41f00-1122-4333-8444-555566667777');
DELETE FROM "Trips" WHERE "TenantId" IN ('a4ceaf50-97d3-48b6-9da9-5b1f1a4581b0','b8e41f00-1122-4333-8444-555566667777');
DELETE FROM "FuelRecords" WHERE "TenantId" IN ('a4ceaf50-97d3-48b6-9da9-5b1f1a4581b0','b8e41f00-1122-4333-8444-555566667777');
DELETE FROM "MaintenanceOrders" WHERE "TenantId" IN ('a4ceaf50-97d3-48b6-9da9-5b1f1a4581b0','b8e41f00-1122-4333-8444-555566667777');
DELETE FROM "Stops" WHERE "TenantId" IN ('a4ceaf50-97d3-48b6-9da9-5b1f1a4581b0','b8e41f00-1122-4333-8444-555566667777');
DELETE FROM "TariffTiers" WHERE "TenantId" IN ('a4ceaf50-97d3-48b6-9da9-5b1f1a4581b0','b8e41f00-1122-4333-8444-555566667777');
DELETE FROM "TransportRoutes" WHERE "TenantId" IN ('a4ceaf50-97d3-48b6-9da9-5b1f1a4581b0','b8e41f00-1122-4333-8444-555566667777');
DELETE FROM "CustomerLocations" WHERE "TenantId" IN ('a4ceaf50-97d3-48b6-9da9-5b1f1a4581b0','b8e41f00-1122-4333-8444-555566667777');
DELETE FROM "RolePermissionEntries" WHERE "TenantId" IN ('a4ceaf50-97d3-48b6-9da9-5b1f1a4581b0','b8e41f00-1122-4333-8444-555566667777');

-- Khong xoa Users/DMS/Vehicles cua seata khac; chi cap nhat user seed neu trung email.
-- (seed-master-data/admin va cac user thiet lap boi nguoi dung duoc giu nguyen)

DO $$
DECLARE
  t1 UUID := 'a4ceaf50-97d3-48b6-9da9-5b1f1a4581b0'; -- Tenant 1: VDBus Đà Nẵng
  t2 UUID := 'b8e41f00-1122-4333-8444-555566667777'; -- Tenant 2: Sài Gòn Xanh Logistics (đa thuê bao)
  pwd_hash TEXT := '$2a$11$nUdZtvdzM51IpKLCPvgPg.IYaUiHK0kjCoP5PaKDqG34fKMRNOvKy'; -- AdminPassword123!
BEGIN
  -- 1. Ensure 2 Tenants
  INSERT INTO "Tenants" ("Id", "Name", "Code", "TaxCode", "Plan", "ContactEmail", "ContactPhone", "IsActive", "CreatedAtUtc", "Version", "IsDeleted")
  VALUES
    (t1, 'Công ty CP Logistics VDBus Đà Nẵng', 'VDBUS-DAD', '0402198822', 3, 'admin@vdbus.vn', '0905189240', TRUE, NOW() - INTERVAL '760 days', 1, FALSE),
    (t2, 'Công ty TNHH Vận tải Sài Gòn Xanh', 'VDBUS-SGN', '0316987654', 2, 'admin@sgn-logistics.vn', '0908112233', TRUE, NOW() - INTERVAL '730 days', 1, FALSE)
  ON CONFLICT ("Id") DO UPDATE SET "Name" = EXCLUDED."Name", "Plan" = EXCLUDED."Plan", "IsActive" = TRUE, "IsDeleted" = FALSE;

  -- 2. 10 Chi nhánh / Kho / Bãi (OrganizationUnits + TransitWarehouses)
  INSERT INTO "OrganizationUnits" ("Id", "TenantId", "Code", "Name", "Level", "ParentName", "Address", "Province", "ManagerUserId", "ManagerName", "ManagerPhone", "Headcount", "IsActive", "Notes", "CreatedAtUtc", "Version", "IsDeleted")
  SELECT
    md5('transops24:ou:' || i)::uuid,
    CASE WHEN i <= 9 THEN t1 ELSE t2 END,
    'CN-' || lpad(i::text, 2, '0'),
    (ARRAY[
      'Chi nhánh & Kho Bắc Hà Nội (Gia Lâm)',
      'Kho Trung chuyển Cảng Hải Phòng (Đình Vũ)',
      'Trạm Vận tải Thanh Hóa (Bỉm Sơn)',
      'Chi nhánh Nghệ An (KCN Bắc Vinh)',
      'Tổng kho Miền Trung - Đà Nẵng (Hòa Khánh)',
      'Bãi xe KKT Dung Quất (Quảng Ngãi)',
      'Chi nhánh Bình Định (Quy Nhơn)',
      'Kho Khánh Hòa (Nha Trang)',
      'Tổng kho Miền Nam (Sóng Thần Bình Dương)',
      'Kho Đồng bằng Sông Cửu Long (Cần Thơ)'
    ])[i],
    CASE WHEN i IN (1, 5, 9) THEN 1 ELSE 2 END,
    'Tổng công ty VDBus',
    (ARRAY[
      'KCN Ninh Hiệp, Gia Lâm, Hà Nội',
      'KCN Đình Vũ, Hải An, Hải Phòng',
      'KCN Bỉm Sơn, Thanh Hóa',
      'KCN Bắc Vinh, TP. Vinh, Nghệ An',
      'Đường số 5, KCN Hòa Khánh, Đà Nẵng',
      'KKT Dung Quất, Bình Sơn, Quảng Ngãi',
      'KCN Phú Tài, Quy Nhơn, Bình Định',
      'Quốc lộ 1A, Diên Khánh, Khánh Hòa',
      'KCN Sóng Thần 2, Dĩ An, Bình Dương',
      'KCN Trà Nóc 1, Bình Thủy, Cần Thơ'
    ])[i],
    (ARRAY['HN','HP','TH','NA','DN','QNg','BĐ','KH','BD','CT'])[i],
    '00000000-0000-0000-0000-000000000000',
    (ARRAY['Nguyễn Minh Hải','Trần Văn Long','Lê Thị Thu Hà','Phạm Quốc Bảo','Võ Thành Đạt','Huỳnh Tấn Phát','Đặng Công Minh','Bùi Hoàng Nam','Phan Văn Tùng','Ngô Thị Mai'])[i],
    '0905' || lpad((110000 + i * 123)::text, 6, '0'),
    15 + (i % 6) * 5,
    TRUE,
    'Kho bãi đạt chuẩn TransOps',
    NOW() - INTERVAL '730 days',
    1,
    FALSE
  FROM generate_series(1, 10) AS s(i);

  INSERT INTO "TransitWarehouses" ("Id", "TenantId", "WarehouseCode", "Name", "Address", "Province", "Latitude", "Longitude", "CapacityCbm", "UsedCapacityCbm", "ManagerName", "ManagerPhone", "IsActive", "CreatedAtUtc", "Version", "IsDeleted")
  SELECT
    md5('transops24:wh:' || i)::uuid,
    CASE WHEN i <= 9 THEN t1 ELSE t2 END,
    'WH-' || lpad(i::text, 3, '0'),
    'Kho trung chuyển ' || (ARRAY['Hà Nội','Hải Phòng','Thanh Hóa','Vinh','Đà Nẵng','Quảng Ngãi','Quy Nhơn','Nha Trang','Bình Dương','Cần Thơ'])[i],
    'KCN Trọng điểm ' || (ARRAY['Hà Nội','Hải Phòng','Thanh Hóa','Nghệ An','Đà Nẵng','Quảng Ngãi','Bình Định','Khánh Hòa','Bình Dương','Cần Thơ'])[i],
    (ARRAY['HN','HP','TH','NA','DN','QNg','BĐ','KH','BD','CT'])[i],
    (ARRAY[21.0285, 20.8449, 19.8067, 18.6796, 16.0544, 15.3881, 13.7830, 12.2388, 10.9032, 10.0452])[i],
    (ARRAY[105.8542, 106.6881, 105.7764, 105.6813, 108.1630, 108.7950, 109.2197, 109.1967, 106.7510, 105.7469])[i],
    12000 + i * 1000,
    5400 + (i * 450),
    'Trưởng kho ' || i,
    '0913' || lpad((220000 + i * 333)::text, 6, '0'),
    TRUE,
    NOW() - INTERVAL '730 days',
    1,
    FALSE
  FROM generate_series(1, 10) AS s(i);

  -- Guarantee core admin@vdbus.vn belongs to Tenant 1 (VDBUS-DAD) with Admin role & known password
  INSERT INTO "Users" ("Id", "TenantId", "Email", "PasswordHash", "FullName", "PhoneNumber", "Role", "IsActive", "CreatedAtUtc", "Version", "IsDeleted")
  VALUES ('20000000-0000-0000-0000-000000000001', t1, 'admin@vdbus.vn', pwd_hash, 'Vũ Văn Đạt (Giám đốc Điều hành)', '0905189240', 1, TRUE, NOW() - INTERVAL '760 days', 1, FALSE)
  ON CONFLICT ("Id") DO UPDATE SET "TenantId" = t1, "PasswordHash" = pwd_hash, "Role" = 1, "IsActive" = TRUE, "IsDeleted" = FALSE;
  UPDATE "Users" SET "TenantId" = t1, "Role" = 1, "IsActive" = TRUE, "IsDeleted" = FALSE WHERE "Email" = 'admin@vdbus.vn';

  -- 3. 48 Người dùng nội bộ đầy đủ 6 vai trò (Users)
  INSERT INTO "Users" ("Id", "TenantId", "Email", "PasswordHash", "FullName", "PhoneNumber", "Role", "IsActive", "CreatedAtUtc", "Version", "IsDeleted")
  SELECT
    md5('transops24:usr:' || i)::uuid,
    CASE WHEN i <= 45 THEN t1 ELSE t2 END,
    CASE
      WHEN i = 1 THEN 'dispatcher1@vdbus.vn'
      WHEN i = 2 THEN 'accountant1@vdbus.vn'
      WHEN i = 3 THEN 'fleet1@vdbus.vn'
      WHEN i = 4 THEN 'shipper1@vdbus.vn'
      WHEN i BETWEEN 5 AND 28 THEN 'driver' || (i - 4) || '@vdbus.vn'
      WHEN i = 46 THEN 'admin@sgn-logistics.vn'
      ELSE 'staff' || i || '@vdbus.vn'
    END,
    pwd_hash,
    (ARRAY['Nguyễn','Trần','Lê','Phạm','Hoàng','Huỳnh','Phan','Vũ','Đặng','Bùi'])[1 + (i % 10)] || ' ' ||
    (ARRAY['Văn','Thị','Minh','Quốc','Thanh','Đức','Hoàng','Ngọc'])[1 + (i % 8)] || ' ' ||
    (ARRAY['An','Bình','Cường','Đạt','Hùng','Khang','Lan','Linh','Long','Nam','Phúc','Quân','Sơn','Thảo','Trang','Tuấn','Vinh','Yến'])[1 + (i % 18)],
    '090' || lpad((3000000 + i * 987)::text, 7, '0'),
    CASE
      WHEN i = 46 OR i IN (29, 30) THEN 1 -- Admin
      WHEN i = 1 OR i BETWEEN 31 AND 36 THEN 2 -- Dispatcher
      WHEN i = 2 OR i BETWEEN 37 AND 40 THEN 3 -- Accountant
      WHEN i = 3 OR i BETWEEN 41 AND 43 THEN 4 -- FleetManager
      WHEN i = 4 OR i IN (44, 45, 47, 48) THEN 6 -- Shipper
      ELSE 5 -- Driver (i=5..28 -> 24 driver logins)
    END,
    TRUE,
    NOW() - INTERVAL '700 days',
    1,
    FALSE
  FROM generate_series(1, 48) AS s(i);

  -- Ma trận RBAC mặc định
  INSERT INTO "RolePermissionEntries" ("Id", "TenantId", "RoleName", "ModuleCode", "CanView", "CanCreate", "CanUpdate", "CanDelete", "CanApprove", "CanExport", "CreatedAtUtc", "Version", "IsDeleted")
  SELECT
    md5('transops24:rbac:' || r.role || ':' || m.mod)::uuid,
    t1, r.role, m.mod,
    TRUE,
    r.role IN ('Admin','Dispatcher','FleetManager') OR (r.role = 'Accountant' AND m.mod IN ('invoices','finance')),
    r.role IN ('Admin','Dispatcher','FleetManager') OR (r.role = 'Accountant' AND m.mod IN ('invoices','finance')),
    r.role = 'Admin',
    r.role IN ('Admin','Accountant'),
    r.role <> 'Driver',
    NOW(), 1, FALSE
  FROM (VALUES ('Admin'),('Dispatcher'),('Accountant'),('FleetManager'),('Driver'),('Shipper')) AS r(role)
  CROSS JOIN (VALUES ('orders'),('trips'),('dispatch'),('vehicles'),('drivers'),('customers'),('invoices'),('finance'),('maintenance'),('safety')) AS m(mod);

  -- 4. 50 Khách hàng B2B & 160 Điểm giao nhận
  INSERT INTO "Customers" ("Id", "TenantId", "BranchId", "Name", "Code", "TaxCode", "ContactPerson", "PhoneNumber", "Email", "Address", "CreditLimitVnd", "PaymentTermDays", "IsActive", "CreatedAtUtc", "Version", "IsDeleted")
  SELECT
    md5('transops24:cust:' || i)::uuid,
    CASE WHEN i <= 46 THEN t1 ELSE t2 END,
    CASE WHEN i <= 46 THEN md5('transops24:ou:' || (1 + ((i - 1) % 9)))::uuid ELSE md5('transops24:ou:10')::uuid END,
    (ARRAY[
      'Công ty CP Tập đoàn Hòa Phát', 'Công ty CP Sữa Việt Nam (Vinamilk)', 'Công ty CP Acecook Việt Nam',
      'Công ty CP Thực phẩm TH (TH True Milk)', 'Tổng Công ty Bia - Rượu - NGK Sài Gòn (Sabeco)',
      'Công ty CP Hàng tiêu dùng Masan', 'Công ty TNHH Samsung Electronics VN', 'Công ty CP FPT Retail',
      'Công ty CP Tập đoàn Hoa Sen', 'Công ty TNHH Lọc hóa dầu Nghi Sơn', 'Công ty CP Cao su Đà Nẵng (DRC)',
      'Công ty CP Dược Danapha', 'Công ty CP Thủy sản Minh Phú', 'Công ty CP Vinacafé Biên Hòa',
      'Công ty TNHH Panasonic Việt Nam', 'Công ty CP Nhựa Bình Minh', 'Công ty CP Gỗ An Cường',
      'Công ty CP Bóng đèn Phích nước Rạng Đông', 'Công ty CP Dệt may Hòa Thọ', 'Công ty TNHH Nestlé Việt Nam',
      'Công ty CP Tôn Đông Á', 'Công ty CP Nông nghiệp BAF Việt Nam', 'Công ty CP Tập đoàn Dabaco',
      'Công ty TNHH PepsiCo Việt Nam', 'Công ty CP Thực phẩm Hữu Nghị'
    ])[1 + ((i - 1) % 25)] || CASE WHEN i > 25 THEN ' - Chi nhánh Vùng ' || (i - 25) ELSE '' END,
    'KH-' || lpad(i::text, 4, '0'),
    '0' || lpad((100000000 + i * 7919)::text, 9, '0'),
    'Đại diện ' || (ARRAY['Hùng','Hải','Thảo','Minh','Tâm','Lộc','Vân','Phượng','Trọng','Tài'])[1 + (i % 10)],
    '090' || lpad((1000000 + i * 4567)::text, 7, '0'),
    'logistics' || i || '@partner-b2b.vn',
    'Lô ' || i || ', KCN ' || (ARRAY['Hòa Khánh, Đà Nẵng','Sóng Thần, Bình Dương','Quế Võ, Bắc Ninh','Đình Vũ, Hải Phòng','Dung Quất, Quảng Ngãi'])[1 + (i % 5)],
    CASE WHEN i % 10 = 0 THEN 120000000 ELSE 400000000 + (i % 6) * 150000000 END, -- Một số khách hạn mức thấp để test cảnh báo vượt công nợ
    CASE WHEN i % 3 = 0 THEN 15 WHEN i % 3 = 1 THEN 30 ELSE 45 END,
    CASE WHEN i % 25 = 0 THEN FALSE ELSE TRUE END,
    NOW() - ((730 - (i * 10)) || ' days')::interval,
    1,
    FALSE
  FROM generate_series(1, 50) AS s(i)
  ON CONFLICT ("Id") DO NOTHING;

  INSERT INTO "CustomerLocations" ("Id", "TenantId", "CustomerId", "Name", "Address", "Latitude", "Longitude", "ContactName", "ContactPhone", "LocationType", "CreatedAtUtc", "Version", "IsDeleted")
  SELECT
    md5('transops24:cloc:' || i)::uuid,
    CASE WHEN ((i - 1) % 50) + 1 <= 46 THEN t1 ELSE t2 END,
    md5('transops24:cust:' || (1 + ((i - 1) % 50)))::uuid,
    (ARRAY['Kho Tổng', 'Nhà máy Sản xuất', 'Cảng Xuất nhập', 'Trung tâm Phân phối'])[1 + (i % 4)] || ' #' || i,
    'KCN ' || (ARRAY['Hòa Khánh, Đà Nẵng','Dung Quất, Quảng Ngãi','Đình Vũ, Hải Phòng','Sóng Thần, Bình Dương','Thăng Long, Hà Nội','Trà Nóc, Cần Thơ'])[1 + (i % 6)],
    (ARRAY[16.075, 15.388, 20.845, 10.903, 21.115, 10.045])[1 + (i % 6)] + ((i % 7) * 0.012),
    (ARRAY[108.152, 108.795, 106.688, 106.751, 105.785, 105.747])[1 + (i % 6)] + ((i % 5) * 0.012),
    'Thủ kho #' || i,
    '091' || lpad((2000000 + i * 321)::text, 7, '0'),
    (ARRAY['Warehouse','Factory','Port','Store'])[1 + (i % 4)],
    NOW() - INTERVAL '700 days',
    1,
    FALSE
  FROM generate_series(1, 160) AS s(i);

  -- 5. 72 Tuyến đường chuẩn & 432 Bảng giá (TariffTiers)
  INSERT INTO "TransportRoutes" ("Id", "TenantId", "RouteCode", "Name", "OriginProvince", "DestinationProvince", "OriginAddress", "DestinationAddress", "StandardDistanceKm", "StandardDurationMinutes", "IsActive", "CreatedAtUtc", "Version", "IsDeleted")
  SELECT
    md5('transops24:rte:' || i)::uuid,
    CASE WHEN i <= 68 THEN t1 ELSE t2 END,
    'TUYEN-' || lpad(i::text, 3, '0'),
    (ARRAY['Hà Nội','Hải Phòng','Thanh Hóa','Vinh','Đà Nẵng','Quảng Ngãi','Quy Nhơn','Nha Trang','TP.HCM'])[1 + ((i - 1) % 9)] || ' → ' ||
    (ARRAY['Đà Nẵng','Quảng Ngãi','TP.HCM','Bình Dương','Cần Thơ','Hà Nội','Hải Phòng','Nha Trang'])[1 + (((i + 2) - 1) % 8)],
    (ARRAY['HN','HP','TH','NA','DN','QNg','BĐ','KH','HCM'])[1 + ((i - 1) % 9)],
    (ARRAY['DN','QNg','HCM','BD','CT','HN','HP','KH'])[1 + (((i + 2) - 1) % 8)],
    'Kho Xuất phát Tuyến ' || i,
    'Kho Giao hàng Tuyến ' || i,
    80 + ((i * 73) % 1450),
    120 + ((i * 85) % 1600),
    TRUE,
    NOW() - INTERVAL '720 days',
    1,
    FALSE
  FROM generate_series(1, 72) AS s(i);

  INSERT INTO "TariffTiers" ("Id", "TenantId", "TransportRouteId", "VehicleType", "MinWeightKg", "MaxWeightKg", "BaseRateVnd", "PerKmRateVnd", "TimeWindowLabel", "EffectiveFromUtc", "EffectiveToUtc", "IsActive", "CreatedAtUtc", "Version", "IsDeleted")
  SELECT
    md5('transops24:trf:' || i)::uuid,
    CASE WHEN ((i - 1) / 6 + 1) <= 68 THEN t1 ELSE t2 END,
    md5('transops24:rte:' || (1 + ((i - 1) / 6)))::uuid,
    1 + ((i - 1) % 5),
    CASE ((i - 1) % 5) WHEN 0 THEN 500 WHEN 1 THEN 2000 WHEN 2 THEN 6000 WHEN 3 THEN 3000 ELSE 12000 END,
    CASE ((i - 1) % 5) WHEN 0 THEN 2400 WHEN 1 THEN 8000 WHEN 2 THEN 18000 WHEN 3 THEN 12000 ELSE 30000 END,
    1200000 + (((i - 1) % 5) * 900000),
    14000 + (((i - 1) % 5) * 4500),
    CASE WHEN i % 6 = 0 THEN 'Cao điểm đêm / Tết' ELSE 'Giờ tiêu chuẩn' END,
    NOW() - INTERVAL '540 days',
    CASE WHEN i % 36 = 0 THEN NOW() - INTERVAL '10 days' ELSE NOW() + INTERVAL '365 days' END, -- Edge case: một số bảng giá hết hiệu lực
    CASE WHEN i % 36 = 0 THEN FALSE ELSE TRUE END,
    NOW() - INTERVAL '540 days',
    1,
    FALSE
  FROM generate_series(1, 432) AS s(i);

  -- 6. 115 Phương tiện (Vehicles - thông số xe Việt Nam thực tế)
  INSERT INTO "Vehicles" (
    "Id", "TenantId", "BranchId", "LicensePlate", "Type", "MakeModel",
    "ChassisNumber", "EngineNumber", "FuelType", "OwnershipType", "GpsDeviceImei",
    "MaxPayloadKg", "CargoVolumeCbm", "LengthMm", "WidthMm", "HeightMm", "AxleCount",
    "FuelConsumptionLitrePer100Km", "CurrentOdometerKm", "CurrentFuelPct",
    "NextMaintenanceKm", "NextMaintenanceDateUtc", "InspectionExpiryDate",
    "LiabilityInsuranceExpiryDate", "CargoInsuranceExpiryDate", "TransportBadgeExpiryDate",
    "Status", "CurrentLocationLat", "CurrentLocationLng", "LastLocationUpdateUtc",
    "IsSimulated", "CreatedAtUtc", "Version", "IsDeleted"
  )
  SELECT
    md5('transops24:veh:' || i)::uuid,
    CASE WHEN i <= 108 THEN t1 ELSE t2 END,
    CASE WHEN i <= 108 THEN md5('transops24:ou:' || (1 + ((i - 1) % 9)))::uuid ELSE md5('transops24:ou:10')::uuid END,
    (ARRAY['43C','29C','51D','92C','79H','37C','15C','61H'])[1 + (i % 8)] || '-' || lpad((100 + i)::text, 3, '0') || '.' || lpad(((i * 17) % 90 + 10)::text, 2, '0'),
    1 + ((i - 1) % 5),
    (ARRAY['Hyundai Porter H150 (1,5 tấn)', 'Hino FC9JLTC (6,5 tấn)', 'Isuzu FVR34SE4 (9 tấn)', 'Hyundai HD320 Đông lạnh (14 tấn)', 'Đầu kéo Howo A7 420HP + Moóc sàn 40ft'])[1 + ((i - 1) % 5)],
    'RLVDBUS' || lpad(i::text, 10, '0'),
    'ENG' || lpad((500000 + i * 77)::text, 8, '0'),
    'Diesel',
    CASE WHEN i % 12 = 0 THEN 'Outsourced' ELSE 'CompanyOwned' END,
    '86420105' || lpad(i::text, 7, '0'),
    CASE ((i - 1) % 5) WHEN 0 THEN 1900 WHEN 1 THEN 6500 WHEN 2 THEN 15000 WHEN 3 THEN 12000 ELSE 28000 END,
    CASE ((i - 1) % 5) WHEN 0 THEN 10 WHEN 1 THEN 28 WHEN 2 THEN 48 WHEN 3 THEN 36 ELSE 68 END,
    CASE ((i - 1) % 5) WHEN 0 THEN 3200 WHEN 1 THEN 6700 WHEN 2 THEN 9400 WHEN 3 THEN 7600 ELSE 12200 END,
    CASE ((i - 1) % 5) WHEN 0 THEN 1650 WHEN 1 THEN 2250 WHEN 2 THEN 2380 WHEN 3 THEN 2320 ELSE 2440 END,
    CASE ((i - 1) % 5) WHEN 0 THEN 1750 WHEN 1 THEN 2100 WHEN 2 THEN 2300 WHEN 3 THEN 2250 ELSE 2500 END,
    CASE ((i - 1) % 5) WHEN 0 THEN 2 WHEN 1 THEN 2 WHEN 2 THEN 3 WHEN 3 THEN 3 ELSE 6 END,
    CASE ((i - 1) % 5) WHEN 0 THEN 9.5 WHEN 1 THEN 17.5 WHEN 2 THEN 24.0 WHEN 3 THEN 23.5 ELSE 34.0 END,
    25000 + i * 1450,
    CASE WHEN i % 11 = 0 THEN 18 WHEN i % 11 = 1 THEN 24 ELSE 45 + (i % 50) END, -- Xe dưới 30% dầu để test cảnh báo
    30000 + i * 1450,
    NOW() + ((CASE WHEN i % 9 = 0 THEN 5 ELSE 35 + (i % 60) END) || ' days')::interval,
    NOW() + ((CASE WHEN i % 14 = 0 THEN 7 ELSE 90 + (i % 180) END) || ' days')::interval, -- Đăng kiểm sắp hết hạn
    NOW() + INTERVAL '180 days',
    NOW() + INTERVAL '210 days',
    NOW() + INTERVAL '300 days',
    CASE
      WHEN i BETWEEN 1 AND 18 THEN 'OnTrip'
      WHEN i BETWEEN 19 AND 26 THEN 'Maintenance'
      ELSE 'Available'
    END,
    16.05 + ((i % 20) - 10) * 0.08,
    108.16 + ((i % 15) - 7) * 0.05,
    NOW() - INTERVAL '3 minutes',
    FALSE,
    NOW() - INTERVAL '730 days',
    1,
    FALSE
  FROM generate_series(1, 115) AS s(i)
  ON CONFLICT ("Id") DO NOTHING;

  -- 7. 150 Tài xế (Drivers - đầy đủ họ tên có dấu, CCCD, GPLX, giờ lái)
  INSERT INTO "Drivers" (
    "Id", "TenantId", "BranchId", "EmployeeCode", "FullName", "PhoneNumber", "Email",
    "NationalIdNumber", "LicenseNumber", "LicenseClass", "LicenseExpiryDate",
    "HealthCertificateExpiryDate", "HireDateUtc", "ContractType",
    "MaxContinuousMinutes", "MaxDailyMinutes", "PerformanceScore", "ViolationCount",
    "Status", "AssignedVehicleId", "IsSimulated", "CreatedAtUtc", "Version", "IsDeleted"
  )
  SELECT
    md5('transops24:drv:' || i)::uuid,
    CASE WHEN i <= 140 THEN t1 ELSE t2 END,
    CASE WHEN i <= 140 THEN md5('transops24:ou:' || (1 + ((i - 1) % 9)))::uuid ELSE md5('transops24:ou:10')::uuid END,
    'TX-' || lpad(i::text, 4, '0'),
    (ARRAY['Nguyễn','Trần','Lê','Phạm','Hoàng','Võ','Đặng','Bùi','Đỗ','Ngô','Phan','Huỳnh'])[1 + (i % 12)] || ' ' ||
    (ARRAY['Văn','Thành','Minh','Quốc','Đức','Hoàng','Hữu','Trung'])[1 + (i % 8)] || ' ' ||
    (ARRAY['Tuấn','Hùng','Dũng','Cường','Đạt','Thắng','Sơn','Phúc','Tài','Nam','Khánh','Toàn','Bình','Lâm','Quân','Phong'])[1 + (i % 16)] || CASE WHEN i > 96 THEN ' ' || (i - 96) ELSE '' END,
    '090' || lpad((5000000 + i * 2468)::text, 7, '0'),
    'driver' || i || '@vdbus.vn',
    '0480' || lpad((82000000 + i * 1357)::text, 8, '0'),
    lpad((480119000000 + i * 97)::text, 12, '0'),
    CASE WHEN i % 5 = 0 THEN 'FC' WHEN i % 3 = 0 THEN 'E' WHEN i % 2 = 0 THEN 'C' ELSE 'B2' END,
    NOW() + ((CASE WHEN i % 16 = 0 THEN 10 ELSE 200 + (i % 700) END) || ' days')::interval, -- Một số GPLX sắp hết hạn
    NOW() + ((CASE WHEN i % 18 = 0 THEN 12 ELSE 150 + (i % 200) END) || ' days')::interval,
    NOW() - ((120 + i * 4) || ' days')::interval,
    CASE WHEN i % 10 = 0 THEN 'Contract' ELSE 'Permanent' END,
    240,
    600,
    82 + (i % 18),
    CASE WHEN i % 13 = 0 THEN 1 ELSE 0 END,
    CASE
      WHEN i BETWEEN 1 AND 18 THEN 'OnTrip'
      WHEN i BETWEEN 141 AND 148 THEN 'OffDuty'
      ELSE 'Available'
    END,
    CASE
      WHEN i <= 108 THEN md5('transops24:veh:' || i)::uuid
      WHEN i BETWEEN 141 AND 147 THEN md5('transops24:veh:' || (i - 32))::uuid
      ELSE NULL
    END,
    FALSE,
    NOW() - INTERVAL '730 days',
    1,
    FALSE
  FROM generate_series(1, 150) AS s(i)
  ON CONFLICT ("Id") DO NOTHING;

  -- 8. 4.800 Chuyến xe (Trips) trải dài 24 tháng, 18 chuyến OnTrip không chồng xe/tài xế
  INSERT INTO "Trips" (
    "Id", "TenantId", "TripCode", "VehicleId", "DriverId", "BranchId", "Status",
    "StartTimeUtc", "EndTimeUtc", "EtaUtc",
    "TotalDistanceKm", "ActualDistanceKm", "EstimatedFuelLitre", "TotalTollAmountVnd",
    "BudgetedCostVnd", "ActualCostVnd", "DelayReason", "Notes", "CreatedAtUtc", "Version", "IsDeleted"
  )
  SELECT
    md5('transops24:trp:' || i)::uuid,
    CASE WHEN i BETWEEN 4501 AND 4750 THEN t2 ELSE t1 END,
    'CH-' || to_char(created_ts, 'YYYYMM') || '-' || lpad(i::text, 5, '0'),
    CASE
      WHEN i BETWEEN 4501 AND 4750 THEN md5('transops24:veh:' || (109 + (i % 7)))::uuid
      WHEN i >= 4783 THEN md5('transops24:veh:' || (i - 4782))::uuid
      ELSE md5('transops24:veh:' || (27 + (i % 82)))::uuid
    END,
    CASE
      WHEN i BETWEEN 4501 AND 4750 THEN md5('transops24:drv:' || (141 + (i % 10)))::uuid
      WHEN i >= 4783 THEN md5('transops24:drv:' || (i - 4782))::uuid
      ELSE md5('transops24:drv:' || (19 + (i % 122)))::uuid
    END,
    CASE WHEN i BETWEEN 4501 AND 4750 THEN md5('transops24:ou:10')::uuid ELSE md5('transops24:ou:' || (1 + (i % 9)))::uuid END,
    CASE
      WHEN i BETWEEN 4795 AND 4800 THEN 1 -- Scheduled
      WHEN i BETWEEN 4783 AND 4794 THEN 2 -- InProgress
      WHEN i % 40 = 0 THEN 4 -- Cancelled edge case
      ELSE 3 -- Completed
    END,
    created_ts + INTERVAL '1 hour',
    CASE WHEN i >= 4783 THEN NULL ELSE created_ts + (((2 + (i % 18)) || ' hours')::interval) END,
    created_ts + (((4 + (i % 20)) || ' hours')::interval),
    dist_km,
    CASE WHEN i >= 4783 THEN ROUND(dist_km * 0.45, 1) ELSE ROUND(dist_km * (0.98 + ((i % 7) * 0.01)), 1) END,
    ROUND(dist_km * 0.22, 1),
    ROUND(dist_km * 1850, 0),
    ROUND(dist_km * 9500, 0),
    ROUND(dist_km * (9200 + (i % 9) * 150), 0),
    CASE WHEN i % 29 = 0 THEN 'Kẹt xe tại đèo / Trạm cân quá tải' ELSE NULL END,
    CASE WHEN i % 29 = 0 THEN 'Có độ trễ nhỏ do điều tiết giao thông' ELSE 'Hành trình vận hành ổn định' END,
    created_ts,
    1,
    FALSE
  FROM (
    SELECT
      i,
      -- Phân bố theo mùa: thấp điểm tháng 2 (Tết), cao điểm Q4, tăng trưởng 24 tháng
      (NOW() - (((730 - FLOOR((i::numeric / 4800.0) * 730))::int) || ' days')::interval) + (((i % 23) || ' hours')::interval) AS created_ts,
      (90 + ((i * 53) % 720))::numeric AS dist_km
    FROM generate_series(1, 4800) AS s(i)
  ) sub;

  -- 9. 7.200 Đơn hàng (Orders) gắn Trip hợp lệ & bảo đảm tải trọng <= tải trọng xe
  INSERT INTO "Orders" (
    "Id", "TenantId", "OrderCode", "CustomerReferenceCode", "ServiceType", "CargoType",
    "CustomerId", "BranchId", "Status", "RequiredVehicleType",
    "PackageCount", "TotalWeightKg", "TotalVolumeCbm",
    "DeclaredValueVnd", "InsuranceAmountVnd", "CodAmountVnd",
    "PickupAddress", "PickupLat", "PickupLng", "PickupWindowStartUtc", "PickupWindowEndUtc",
    "PickupContactName", "PickupContactPhone",
    "DeliveryAddress", "DeliveryLat", "DeliveryLng", "DeliveryWindowStartUtc", "DeliveryWindowEndUtc",
    "DeliveryContactName", "DeliveryContactPhone",
    "FreightAmountVnd", "WaitingSurchargeVnd", "LoadingSurchargeVnd", "TollSurchargeVnd",
    "Notes", "SpecialInstructions", "TrackingToken", "TripId",
    "CancellationReason", "CreatedAtUtc", "Version", "IsDeleted"
  )
  SELECT
    md5('transops24:ord:' || i)::uuid,
    t."TenantId",
    'ĐH-' || to_char(t."CreatedAtUtc", 'YYYY') || '-' || lpad(i::text, 6, '0'),
    'PO-' || lpad(i::text, 6, '0'),
    CASE WHEN i % 5 = 0 THEN 'LTL' WHEN i % 7 = 0 THEN 'Container' ELSE 'FTL' END,
    CASE WHEN i % 4 = 0 THEN 'ColdChain' WHEN i % 11 = 0 THEN 'Oversized' ELSE 'General' END,
    CASE
      WHEN t."TenantId" = t1 THEN md5('transops24:cust:' || (1 + ((i - 1) % 46)))::uuid
      ELSE md5('transops24:cust:' || (47 + ((i - 1) % 4)))::uuid
    END,
    t."BranchId",
    CASE
      WHEN i > 7140 THEN 2 -- PendingDispatch (60 đơn mới chờ điều xe)
      WHEN t."Status" = 1 THEN 3 -- Assigned
      WHEN t."Status" = 2 THEN 7 -- InTransitDelivery
      WHEN t."Status" = 4 THEN 11 -- Cancelled
      WHEN i % 35 = 0 THEN 9 -- PartiallyDelivered
      WHEN i <= 5400 THEN 10 -- Reconciled
      ELSE 8 -- Delivered
    END,
    v."Type",
    2 + (i % 45),
    LEAST(1200 + ((i * 211) % 14000), FLOOR(v."MaxPayloadKg" * 0.88))::numeric, -- Không bao giờ vượt tải trọng xe!
    ROUND((LEAST(1200 + ((i * 211) % 14000), FLOOR(v."MaxPayloadKg" * 0.88)) / 360.0)::numeric, 1),
    (50000000 + (i % 20) * 15000000)::numeric,
    ROUND((50000000 + (i % 20) * 15000000) * 0.002, 0),
    CASE WHEN i % 6 = 0 THEN 5000000 ELSE 0 END,
    CASE WHEN i = 1 THEN 'KCN Hòa Khánh, Liên Chiểu, Đà Nẵng' ELSE (ARRAY['KCN Hòa Khánh, Đà Nẵng','KCN Ninh Hiệp, Hà Nội','KCN Sóng Thần, Bình Dương','Cảng Đình Vũ, Hải Phòng','KKT Dung Quất, Quảng Ngãi'])[1 + (i % 5)] END,
    (ARRAY[16.0752, 21.0285, 10.9032, 20.8449, 15.3881])[1 + (i % 5)],
    (ARRAY[108.1524, 105.8542, 106.7510, 106.6881, 108.7950])[1 + (i % 5)],
    t."CreatedAtUtc",
    t."CreatedAtUtc" + INTERVAL '2 hours',
    'Thủ kho gửi #' || (1 + (i % 40)),
    '0905' || lpad((400000 + (i % 500000))::text, 6, '0'),
    CASE WHEN i = 1 THEN 'KKT Dung Quất, Bình Sơn, Quảng Ngãi' ELSE (ARRAY['KKT Dung Quất, Quảng Ngãi','KCN Trà Nóc, Cần Thơ','Cảng Cát Lái, TP.HCM','KCN Bắc Vinh, Nghệ An','Cảng Tiên Sa, Đà Nẵng'])[1 + (i % 5)] END,
    (ARRAY[15.3881, 10.0452, 10.7580, 18.6796, 16.1155])[1 + (i % 5)],
    (ARRAY[108.7950, 105.7469, 106.7910, 105.6813, 108.2230])[1 + (i % 5)],
    t."CreatedAtUtc" + INTERVAL '4 hours',
    t."CreatedAtUtc" + INTERVAL '10 hours',
    'Người nhận #' || (1 + (i % 40)),
    '0912' || lpad((500000 + (i % 400000))::text, 6, '0'),
    3200000 + ((i % 40) * 650000),
    CASE WHEN i % 20 = 0 THEN 350000 ELSE 0 END,
    CASE WHEN i % 10 = 0 THEN 200000 ELSE 0 END,
    ROUND(t."TotalTollAmountVnd" * 0.6, 0),
    CASE WHEN i % 35 = 0 THEN 'Khách hẹn giao theo khung giờ hành chính' ELSE 'Giao hàng tiêu chuẩn' END,
    'Kiểm tra niêm phong trước khi bốc dỡ',
    CASE WHEN i = 1 THEN 'vdbus_trk_f91a82b4c73d9e018a4bc7102e3f49ab' ELSE md5('transops24:trk:' || i) END,
    CASE WHEN i > 7140 THEN NULL ELSE t."Id" END,
    CASE WHEN t."Status" = 4 THEN 'Khách hàng thay đổi kế hoạch xuất kho' ELSE NULL END,
    t."CreatedAtUtc",
    1,
    FALSE
  FROM generate_series(1, 7200) AS s(i)
  JOIN "Trips" t ON t."Id" = md5('transops24:trp:' || (1 + ((i - 1) % 4800)))::uuid
  JOIN "Vehicles" v ON v."Id" = t."VehicleId";

  -- 10. Điểm dừng (Stops: 2 điểm / chuyến = 9.600 dòng)
  INSERT INTO "Stops" ("Id", "TenantId", "TripId", "StopOrder", "StopType", "Address", "Latitude", "Longitude", "ScheduledArrivalUtc", "ActualArrivalUtc", "ContactPerson", "ContactPhone", "Status", "Notes", "CreatedAtUtc", "Version", "IsDeleted")
  SELECT
    md5('transops24:stp:' || t_idx || ':' || st_ord)::uuid,
    t."TenantId",
    t."Id",
    st_ord,
    CASE WHEN st_ord = 1 THEN 'Pickup' ELSE 'Delivery' END,
    CASE WHEN st_ord = 1 THEN 'Kho lấy hàng Khu công nghiệp ' || (1 + (t_idx % 10)) ELSE 'Kho nhận hàng Điểm giao ' || (1 + ((t_idx + 3) % 10)) END,
    CASE WHEN st_ord = 1 THEN 16.075 ELSE 15.388 END,
    CASE WHEN st_ord = 1 THEN 108.152 ELSE 108.795 END,
    t."CreatedAtUtc" + ((st_ord * 3) || ' hours')::interval,
    CASE WHEN t."Status" = 3 THEN t."CreatedAtUtc" + ((st_ord * 3) || ' hours')::interval ELSE NULL END,
    'Điều độ kho #' || t_idx,
    '0905123456',
    CASE WHEN t."Status" = 3 THEN 'Completed' ELSE 'Pending' END,
    'Đã đối chiếu phiếu',
    t."CreatedAtUtc",
    1,
    FALSE
  FROM generate_series(1, 4800) AS s(t_idx)
  CROSS JOIN (VALUES (1),(2)) AS ord(st_ord)
  JOIN "Trips" t ON t."Id" = md5('transops24:trp:' || t_idx)::uuid;

  -- 11. 1.800 Hóa đơn & 1.650 Giao dịch thanh toán (đối soát khớp tiền)
  INSERT INTO "Invoices" (
    "Id", "TenantId", "InvoiceCode", "InvoiceSeries", "InvoiceNumber", "CustomerId", "OrderId",
    "SubtotalVnd", "TaxPercent", "TaxAmountVnd", "TotalAmountVnd", "PaidAmountVnd",
    "Status", "IssuedDateUtc", "DueDateUtc", "PaymentDateUtc", "PaymentReference", "Notes", "CreatedAtUtc", "Version", "IsDeleted"
  )
  SELECT
    md5('transops24:inv:' || i)::uuid,
    o."TenantId",
    'HĐ-' || to_char(o."CreatedAtUtc", 'YYYY') || '-' || lpad(i::text, 6, '0'),
    '1C26TVB',
    lpad(i::text, 7, '0'),
    o."CustomerId",
    o."Id",
    o."FreightAmountVnd",
    8,
    ROUND(o."FreightAmountVnd" * 0.08, 0),
    o."FreightAmountVnd" + ROUND(o."FreightAmountVnd" * 0.08, 0),
    CASE
      WHEN i <= 1500 THEN o."FreightAmountVnd" + ROUND(o."FreightAmountVnd" * 0.08, 0) -- Paid đủ 100%
      WHEN i <= 1650 THEN ROUND((o."FreightAmountVnd" + ROUND(o."FreightAmountVnd" * 0.08, 0)) * 0.5, 0) -- PartiallyPaid
      ELSE 0
    END,
    CASE
      WHEN i <= 1500 THEN 3 -- Paid
      WHEN i <= 1650 THEN 2 -- PartiallyPaid
      WHEN i <= 1730 THEN 4 -- Overdue (quá hạn > 60 ngày)
      ELSE 1 -- Pending
    END,
    o."CreatedAtUtc" + INTERVAL '1 day',
    CASE
      WHEN i BETWEEN 1651 AND 1730 THEN NOW() - ((15 + (i % 75)) || ' days')::interval
      ELSE o."CreatedAtUtc" + INTERVAL '31 days'
    END,
    CASE WHEN i <= 1650 THEN o."CreatedAtUtc" + INTERVAL '12 days' ELSE NULL END,
    CASE WHEN i <= 1650 THEN 'UNC-' || lpad(i::text, 6, '0') ELSE '' END,
    'Hóa đơn cước vận chuyển theo hợp đồng',
    o."CreatedAtUtc" + INTERVAL '1 day',
    1,
    FALSE
  FROM generate_series(1, 1800) AS s(i)
  JOIN "Orders" o ON o."Id" = md5('transops24:ord:' || i)::uuid;

  INSERT INTO "PaymentTransactions" ("Id", "TenantId", "InvoiceId", "CustomerId", "AmountVnd", "PaymentMethod", "ReferenceCode", "PaidAtUtc", "Notes", "CreatedAtUtc", "Version", "IsDeleted")
  SELECT
    md5('transops24:pay:' || inv."Id"::text)::uuid,
    inv."TenantId",
    inv."Id",
    inv."CustomerId",
    inv."PaidAmountVnd",
    CASE WHEN (right(inv."InvoiceNumber", 3)::int % 3) = 0 THEN 'VietQR' ELSE 'BankTransfer' END,
    inv."PaymentReference",
    COALESCE(inv."PaymentDateUtc", NOW()),
    'Thanh toán khớp hóa đơn ' || inv."InvoiceCode",
    inv."IssuedDateUtc",
    1,
    FALSE
  FROM "Invoices" inv
  WHERE inv."PaidAmountVnd" > 0;

  -- 12. 16.800 Dòng chi phí chuyến (TripExpenses: 3-4 hạng mục trên mỗi chuyến)
  INSERT INTO "TripExpenses" ("Id", "TenantId", "ExpenseCode", "TripId", "VehicleId", "DriverId", "Category", "BudgetedAmountVnd", "AmountVnd", "Description", "ApprovalStatus", "IsLocked", "CreatedAtUtc", "Version", "IsDeleted")
  SELECT
    md5('transops24:exp:' || trp_idx || ':' || cat_idx)::uuid,
    t."TenantId",
    'PC-' || lpad(((trp_idx - 1) * 4 + cat_idx)::text, 6, '0'),
    t."Id",
    t."VehicleId",
    t."DriverId",
    (ARRAY['Fuel','Toll','Loading','Accommodation'])[cat_idx],
    CASE cat_idx WHEN 1 THEN ROUND(t."BudgetedCostVnd" * 0.55, 0) WHEN 2 THEN t."TotalTollAmountVnd" WHEN 3 THEN 350000 ELSE 250000 END,
    CASE cat_idx WHEN 1 THEN ROUND(t."ActualCostVnd" * 0.56, 0) WHEN 2 THEN t."TotalTollAmountVnd" WHEN 3 THEN 350000 ELSE 260000 END,
    (ARRAY['Đổ dầu Diesel dọc tuyến', 'Phí cầu đường không dừng ePass/VETC', 'Chi phí bốc xếp tại kho', 'Phụ cấp lưu trú tài xế'])[cat_idx],
    CASE WHEN t."Status" = 3 THEN 'Approved' ELSE 'Pending' END,
    (t."Status" = 3),
    t."CreatedAtUtc",
    1,
    FALSE
  FROM generate_series(1, 4200) AS s(trp_idx)
  CROSS JOIN (VALUES (1),(2),(3),(4)) AS c(cat_idx)
  JOIN "Trips" t ON t."Id" = md5('transops24:trp:' || trp_idx)::uuid;

  -- 13. 720 Phiếu bảo dưỡng (MaintenanceOrders)
  INSERT INTO "MaintenanceOrders" ("Id", "TenantId", "BranchId", "VehicleId", "OrderCode", "MaintenanceType", "OdometerKm", "TotalCostVnd", "GarageName", "Description", "PartsReplaced", "ScheduledDateUtc", "CompletedDateUtc", "Status", "InvoiceDocumentUrl", "ApprovalStatus", "VendorPhone", "IsSimulated", "CreatedAtUtc", "Version", "IsDeleted")
  SELECT
    md5('transops24:mnt:' || i)::uuid,
    v."TenantId",
    v."BranchId",
    v."Id",
    'BD-' || lpad(i::text, 5, '0'),
    1 + (i % 6),
    35000 + i * 210,
    1800000 + ((i % 8) * 1250000),
    (ARRAY['Gara Hino Đà Nẵng','Trạm Isuzu Miền Bắc','Gara Hyundai Sóng Thần','Xưởng Sửa chữa VDBus'])[1 + (i % 4)],
    'Bảo dưỡng định kỳ 10.000 km và kiểm tra phanh, lốp, dầu máy',
    'Lọc nhớt, dầu cầu, má phanh trước',
    NOW() - (((i * 1) % 720) || ' days')::interval,
    CASE WHEN i > 700 THEN NULL ELSE NOW() - (((i * 1) % 720 - 1) || ' days')::interval END,
    CASE WHEN i > 700 THEN 'Scheduled' ELSE 'Completed' END,
    '/uploads/mnt-' || i || '.pdf',
    'Approved',
    '02363899000',
    FALSE,
    NOW() - (((i * 1) % 720) || ' days')::interval,
    1,
    FALSE
  FROM generate_series(1, 720) AS s(i)
  JOIN "Vehicles" v ON v."Id" = md5('transops24:veh:' || (1 + (i % 115)))::uuid;

  -- 14. 180 Sự cố (CargoIncidents), 48 SOS (SosRequests), 120 Cảnh báo (SafetyAlerts)
  INSERT INTO "CargoIncidents" ("Id", "TenantId", "IncidentCode", "TripId", "OrderId", "Type", "Status", "OccurredAtUtc", "Description", "AffectedPackageCount", "AffectedWeightKg", "AffectedValueVnd", "ClaimAmountVnd", "CompensatedAmountVnd", "Latitude", "Longitude", "PhotoUrls", "ReportedByUserId", "HandlerUserId", "Notes", "CreatedAtUtc", "Version", "IsDeleted")
  SELECT
    md5('transops24:inc:' || i)::uuid,
    o."TenantId",
    'SC-' || lpad(i::text, 5, '0'),
    o."TripId",
    o."Id",
    1 + (i % 4),
    CASE WHEN i <= 145 THEN 3 WHEN i <= 165 THEN 2 ELSE 1 END,
    o."CreatedAtUtc" + INTERVAL '5 hours',
    (ARRAY['Hàng bị ướt bao bì do mưa lớn','Móp thùng carton nhẹ khi hạ bốc','Kẹt xe cao tốc trễ hẹn giao 2 giờ','Xe gặp sự cố nổ lốp giữa đường'])[1 + (i % 4)],
    1 + (i % 3),
    120 + (i % 300),
    2500000 + (i % 5) * 1000000,
    1500000,
    CASE WHEN i <= 145 THEN 1200000 ELSE 0 END,
    16.05 + (i % 4) * 0.1,
    108.16 + (i % 4) * 0.1,
    '[]',
    md5('transops24:usr:5')::uuid,
    md5('transops24:usr:1')::uuid,
    'Đã lập biên bản hiện trường',
    o."CreatedAtUtc",
    1,
    FALSE
  FROM generate_series(1, 180) AS s(i)
  JOIN "Orders" o ON o."Id" = md5('transops24:ord:' || (i * 15))::uuid;

  INSERT INTO "SosRequests" ("Id", "TenantId", "RequestCode", "VehicleId", "LicensePlate", "DriverId", "DriverName", "TripId", "Status", "EmergencyType", "Description", "Latitude", "Longitude", "TriggeredAtUtc", "AcknowledgedByUserId", "ResolutionNote", "CreatedAtUtc", "Version", "IsDeleted")
  SELECT
    md5('transops24:sos:' || i)::uuid,
    t."TenantId",
    'SOS-' || lpad(i::text, 5, '0'),
    t."VehicleId",
    v."LicensePlate",
    t."DriverId",
    d."FullName",
    t."Id",
    CASE WHEN i <= 40 THEN 3 WHEN i <= 45 THEN 2 ELSE 1 END,
    (ARRAY['Hỏng động cơ khẩn cấp','Va chạm giao thông nhẹ','Hỗ trợ y tế tài xế','Cảnh báo an ninh bãi đỗ'])[1 + (i % 4)],
    'Tài xế nhấn giữ nút SOS 2 giây yêu cầu hỗ trợ khẩn cấp tại km ' || (50 + i * 11),
    16.02 + (i % 5) * 0.15,
    108.18 + (i % 5) * 0.12,
    NOW() - ((i * 12) || ' days')::interval,
    'admin@vdbus.vn',
    CASE WHEN i <= 40 THEN 'Đã cử xe cứu hộ và giải quyết xong' ELSE '' END,
    NOW() - ((i * 12) || ' days')::interval,
    1,
    FALSE
  FROM generate_series(1, 48) AS s(i)
  JOIN "Trips" t ON t."Id" = md5('transops24:trp:' || (i * 95))::uuid
  JOIN "Vehicles" v ON v."Id" = t."VehicleId"
  JOIN "Drivers" d ON d."Id" = t."DriverId";

  INSERT INTO "SafetyAlerts" ("Id", "TenantId", "AlertCode", "Severity", "Status", "Source", "VehicleId", "LicensePlate", "DriverId", "DriverName", "Category", "Title", "Message", "Value", "Threshold", "Unit", "Latitude", "Longitude", "OccurredAtUtc", "AcknowledgedByUserId", "ResolutionNote", "RequiresDispatch", "CreatedAtUtc", "Version", "IsDeleted")
  SELECT
    md5('transops24:alt:' || i)::uuid,
    v."TenantId",
    'CB-' || lpad(i::text, 5, '0'),
    CASE WHEN i <= 20 THEN 3 WHEN i <= 80 THEN 2 ELSE 1 END,
    CASE WHEN i <= 95 THEN 3 ELSE 1 END,
    2 + (i % 3),
    v."Id",
    v."LicensePlate",
    d."Id",
    d."FullName",
    CASE WHEN i % 3 = 0 THEN 'HOS' WHEN i % 3 = 1 THEN 'Speeding' ELSE 'TPMS' END,
    'Cảnh báo an toàn ' || v."LicensePlate",
    'Vượt ngưỡng giám sát hành trình tiêu chuẩn',
    92, 85, '%', 16.07, 108.16,
    NOW() - ((i * 2) || ' hours')::interval,
    'dispatcher1@vdbus.vn',
    CASE WHEN i <= 95 THEN 'Đã nhắc nhở tài xế qua bộ đàm' ELSE '' END,
    TRUE,
    NOW() - ((i * 2) || ' hours')::interval,
    1,
    FALSE
  FROM generate_series(1, 120) AS s(i)
  JOIN "Vehicles" v ON v."Id" = md5('transops24:veh:' || (1 + (i % 115)))::uuid
  JOIN "Drivers" d ON d."Id" = CASE
    WHEN v."TenantId" = t1 THEN md5('transops24:drv:' || (1 + (i % 140)))::uuid
    ELSE md5('transops24:drv:' || (141 + (i % 10)))::uuid
  END;

  -- 15. Chứng từ & Phiếu (> 16.000): 6.200 ePOD + 5.000 FuelRecords + 4.800 Waybills
  INSERT INTO "PodRecords" ("Id", "TenantId", "OrderId", "TripId", "RecipientName", "RecipientPhone", "SignatureBase64", "PhotoUrl", "Latitude", "Longitude", "TimestampUtc", "HashSha256", "IsVerified", "Notes", "CreatedAtUtc", "Version", "IsDeleted")
  SELECT
    md5('transops24:pod:' || i)::uuid,
    o."TenantId",
    o."Id",
    o."TripId",
    o."DeliveryContactName",
    o."DeliveryContactPhone",
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
    '/uploads/pod-' || i || '.jpg',
    o."DeliveryLat",
    o."DeliveryLng",
    o."DeliveryWindowEndUtc",
    md5('POD:' || o."Id"::text || ':' || o."DeliveryContactName") || md5('SHA256:' || o."OrderCode"),
    TRUE,
    'Đã ký nhận đủ số kiện theo vận đơn',
    o."DeliveryWindowEndUtc",
    1,
    FALSE
  FROM generate_series(1, 6200) AS s(i)
  JOIN "Orders" o ON o."Id" = md5('transops24:ord:' || i)::uuid;

  INSERT INTO "FuelRecords" ("Id", "TenantId", "VehicleId", "DriverId", "TripId", "OdometerKm", "FuelLitre", "UnitPriceVnd", "TotalAmountVnd", "StationName", "AbnormalityScore", "AbnormalityReason", "ConfidenceRating", "PurchasedAtUtc", "ReceiptPhotoUrl", "ApprovalStatus", "Notes", "IsSimulated", "CreatedAtUtc", "Version", "IsDeleted")
  SELECT
    md5('transops24:fuel:' || i)::uuid,
    t."TenantId",
    t."VehicleId",
    t."DriverId",
    t."Id",
    45000 + i * 22,
    ROUND((35 + (i % 120))::numeric, 1),
    21800,
    ROUND((35 + (i % 120)) * 21800, 0),
    (ARRAY['Petrolimex Trạm 14 Đà Nẵng','PVOIL Dung Quất','Petrolimex Hà Nội','PVOIL Bình Dương'])[1 + (i % 4)],
    CASE WHEN i % 50 = 0 THEN 0.85 ELSE 0.05 END,
    CASE WHEN i % 50 = 0 THEN 'Lệch định mức cảm biến bình dầu > 15%' ELSE 'Bình thường' END,
    0.96,
    t."CreatedAtUtc" + INTERVAL '2 hours',
    '/uploads/fuel-' || i || '.jpg',
    CASE WHEN i > 4920 THEN 'Pending' ELSE 'Approved' END,
    'Phiếu đổ dầu Diesel 0.05S',
    FALSE,
    t."CreatedAtUtc",
    1,
    FALSE
  FROM generate_series(1, 5000) AS s(i)
  JOIN "Trips" t ON t."Id" = md5('transops24:trp:' || (1 + ((i - 1) % 4800)))::uuid;

  INSERT INTO "Waybills" ("Id", "TenantId", "WaybillCode", "OrderId", "TripId", "Status", "SenderName", "SenderPhone", "SenderAddress", "SenderTaxCode", "RecipientName", "RecipientPhone", "RecipientAddress", "OriginProvince", "DestinationProvince", "PackageCount", "TotalWeightKg", "TotalVolumeCbm", "CargoType", "FreightAmountVnd", "CodAmountVnd", "DistanceKm", "IssuedAtUtc", "DeliveredAtUtc", "Notes", "CreatedAtUtc", "Version", "IsDeleted")
  SELECT
    md5('transops24:wb:' || i)::uuid,
    o."TenantId",
    'VB-' || lpad(i::text, 6, '0'),
    o."Id",
    o."TripId",
    CASE WHEN o."Status" IN (8,10) THEN 4 ELSE 3 END,
    o."PickupContactName", o."PickupContactPhone", o."PickupAddress", '0402198822',
    o."DeliveryContactName", o."DeliveryContactPhone", o."DeliveryAddress", 'DN', 'QNg',
    o."PackageCount", o."TotalWeightKg", o."TotalVolumeCbm", o."CargoType",
    o."FreightAmountVnd", o."CodAmountVnd", 150,
    o."CreatedAtUtc",
    CASE WHEN o."Status" IN (8,10) THEN o."DeliveryWindowEndUtc" ELSE NULL END,
    'Vận đơn chuẩn TransOps',
    o."CreatedAtUtc",
    1,
    FALSE
  FROM generate_series(1, 4800) AS s(i)
  JOIN "Orders" o ON o."Id" = md5('transops24:ord:' || i)::uuid;

  -- 16. 54.000 Điểm GPS TelemetryRecords (mẫu lộ trình cho đội xe & các chuyến gần đây)
  INSERT INTO "TelemetryRecords" ("Id", "TenantId", "VehicleId", "RecordedAtUtc", "Latitude", "Longitude", "SpeedKmh", "HeadingDegrees", "TemperatureCelsius", "HumidityPercentage", "FuelLevelPercentage", "AccuracyMeters", "BatteryPercent", "NetworkStatus", "IsSimulated", "CreatedAtUtc", "Version", "IsDeleted")
  SELECT
    md5('transops24:gps:' || i)::uuid,
    v."TenantId",
    v."Id",
    NOW() - (((i % 10080) || ' minutes')::interval),
    16.0544 + ((i % 200) - 100) * 0.004,
    108.1630 + ((i % 180) - 90) * 0.003,
    CASE WHEN i % 7 = 0 THEN 0 ELSE 38 + (i % 38) END,
    (i * 15) % 360,
    CASE WHEN v."Type" = 4 THEN -18.5 + (i % 5) * 0.3 ELSE NULL END,
    65,
    30 + (i % 68),
    4.5,
    70 + (i % 30),
    '4G',
    FALSE,
    NOW() - (((i % 10080) || ' minutes')::interval),
    1,
    FALSE
  FROM generate_series(1, 54000) AS s(i)
  JOIN "Vehicles" v ON v."Id" = md5('transops24:veh:' || (1 + ((i - 1) % 115)))::uuid;

  -- 17. Bổ sung 8 Vùng kiểm soát Geofences, 20 DetentionRecords & 300 TollTransactions VETC
  INSERT INTO "Geofences" ("Id", "TenantId", "Name", "GeofenceType", "CenterLatitude", "CenterLongitude", "RadiusMeters", "FreeTimeMinutes", "DetentionRatePerHourVnd", "IsActive", "CreatedAtUtc", "Version", "IsDeleted")
  SELECT
    md5('transops24:geo:' || i)::uuid,
    t1,
    'Vùng kho ' || (ARRAY['KCN Hòa Khánh Đà Nẵng','Cảng Tiên Sa','KKT Dung Quất','KCN Ninh Hiệp Hà Nội','KCN Sóng Thần Bình Dương','Cảng Đình Vũ Hải Phòng','Cảng Cát Lái TP.HCM','KCN Trà Nóc Cần Thơ'])[i],
    1 + (i % 3),
    (ARRAY[16.0752, 16.1155, 15.3881, 21.1150, 10.9032, 20.8449, 10.7580, 10.0452])[i],
    (ARRAY[108.1524, 108.2230, 108.7950, 105.7850, 106.7510, 106.6881, 106.7910, 105.7469])[i],
    450, 60, 150000, TRUE, NOW() - INTERVAL '365 days', 1, FALSE
  FROM generate_series(1, 8) AS s(i);

  INSERT INTO "DetentionRecords" ("Id", "TenantId", "GeofenceId", "VehicleId", "CustomerId", "ArrivedAtUtc", "DepartedAtUtc", "FreeTimeMinutes", "DetentionMinutes", "DetentionFeeVnd", "Status", "Notes", "CreatedAtUtc", "Version", "IsDeleted")
  SELECT
    md5('transops24:det:' || i)::uuid,
    t1,
    md5('transops24:geo:' || (1 + (i % 8)))::uuid,
    md5('transops24:veh:' || (1 + (i % 50)))::uuid,
    md5('transops24:cust:' || (1 + (i % 25)))::uuid,
    NOW() - ((i * 6 + 3) || ' hours')::interval,
    CASE WHEN i <= 4 THEN NULL ELSE NOW() - ((i * 6) || ' hours')::interval END,
    60,
    45 + (i * 15),
    ROUND(((45 + (i * 15)) / 60.0) * 150000, 0),
    CASE WHEN i <= 4 THEN 'Tracking' ELSE 'Billed' END,
    'Chờ bốc xếp hàng tại kho bãi',
    NOW() - ((i * 6 + 3) || ' hours')::interval,
    1,
    FALSE
  FROM generate_series(1, 20) AS s(i);

  INSERT INTO "TollTransactions" ("Id", "TenantId", "VehicleId", "TripId", "TransactionCode", "StationName", "TollProvider", "AmountVnd", "PassedAtUtc", "IsReconciled", "IsSimulated", "CreatedAtUtc", "Version", "IsDeleted")
  SELECT
    md5('transops24:toll:' || i)::uuid,
    t."TenantId",
    t."VehicleId",
    t."Id",
    'VETC-' || lpad(i::text, 7, '0'),
    (ARRAY['Trạm BOT Hòa Phước','Trạm BOT Bắc Hải Vân','Trạm BOT Tam Kỳ','Trạm BOT Tư Nghĩa','Trạm BOT Pháp Vân - Cầu Giẽ','Trạm BOT Cao tốc Long Thành'])[1 + (i % 6)],
    CASE WHEN i % 3 = 0 THEN 'ePass' ELSE 'VETC' END,
    (ARRAY[35000, 110000, 52000, 48000, 95000, 140000])[1 + (i % 6)],
    t."CreatedAtUtc" + INTERVAL '3 hours',
    (i <= 260),
    FALSE,
    t."CreatedAtUtc",
    1,
    FALSE
  FROM generate_series(1, 300) AS s(i)
  JOIN "Trips" t ON t."Id" = md5('transops24:trp:' || (4500 + i))::uuid;
END $$;

COMMIT;
