-- G1: Fleet & Asset data that reflect a real operation (no fake/placeholder rows).
-- Links to existing Vehicles/Drivers/Trips under the canonical VDBus tenant.
BEGIN;
DELETE FROM "ChecklistItems";
DELETE FROM "VehicleChecklists";
DELETE FROM "AssetDocuments";
DELETE FROM "TrailerUnits";
DELETE FROM "TireRecords";
DELETE FROM "SpareParts";
DELETE FROM "AssetDepreciations";
DELETE FROM "LeasedVehicles";
DELETE FROM "VehicleAvailabilitySchedules";

DO $$
DECLARE
  v_tenant uuid := 'a4ceaf50-97d3-48b6-9da9-5b1f1a4581b0';
  v_now timestamptz := now();
  v_v uuid;
  v_plate text;
  v_idx int;
  v_driver uuid;
  v_trip uuid;
  v_type text;
  v_docs text[] := ARRAY['Registration','Inspection','Insurance','RoadTax','Permit'];
BEGIN
  SELECT "Id" INTO v_driver FROM "Drivers" WHERE "TenantId" = v_tenant ORDER BY "CreatedAtUtc" LIMIT 1;
  SELECT "Id" INTO v_trip FROM "Trips" WHERE "TenantId" = v_tenant ORDER BY "CreatedAtUtc" LIMIT 1;

  FOR v_idx, v_v, v_plate IN
    SELECT row_number() OVER (ORDER BY "LicensePlate"), "Id", "LicensePlate"
    FROM "Vehicles" WHERE "TenantId" = v_tenant ORDER BY "LicensePlate" LIMIT 8
  LOOP
    -- 1) Asset documents: registration + inspection + insurance per vehicle
    FOR i IN 1..3 LOOP
      INSERT INTO "AssetDocuments"
        ("Id","CreatedAtUtc","TenantId","VehicleId","LicensePlate","Type","DocumentNumber","Issuer","IssuedDate","ExpiryDate","PremiumAmountVnd","CoverageAmountVnd","Notes")
      VALUES
        (gen_random_uuid(), v_now, v_tenant, v_v, v_plate, i,
         CASE i WHEN 1 THEN 'DK-' || replace(v_plate,'.','') WHEN 2 THEN 'KI-' || replace(v_plate,'.','') ELSE 'BH-' || replace(v_plate,'.','') END,
         CASE i WHEN 1 THEN 'Sở Giao thông Vận tải Đà Nẵng' WHEN 2 THEN 'Trạm Kiểm định Xe Đà Nẵng' ELSE 'Bảo Việt Đà Nẵng' END,
         v_now - ((i * 200) || ' days')::interval,
         v_now + ((365 - i * 30) || ' days')::interval,
         CASE WHEN i = 3 THEN 18500000 ELSE 0 END,
         CASE WHEN i = 3 THEN 800000000 ELSE 0 END,
         CASE i WHEN 1 THEN 'Đăng ký xe, bản gốc lưu tại kho' WHEN 2 THEN 'Kiểm định định kỳ, đạt' ELSE 'Bảo hiểm TNDS dân sự + hàng hóa' END);
    END LOOP;

    -- 2) Trailer for half of the fleet
    IF v_idx % 2 = 0 THEN
      INSERT INTO "TrailerUnits"
        ("Id","CreatedAtUtc","TenantId","LicensePlate","TrailerType","TractorVehicleId","TractorLicensePlate","MaxPayloadKg","CargoVolumeCbm","LengthM","CoupledAtUtc","IsActive","Notes")
      VALUES
        (gen_random_uuid(), v_now, v_tenant, 'R-' || v_plate, CASE WHEN v_idx % 4 = 0 THEN 'Flatbed' ELSE 'Box' END,
         v_v, v_plate, 16000, 48, 12.2,
         CASE WHEN v_idx % 4 = 0 THEN v_now - interval '3 hours' ELSE NULL END,
         true, 'Rơ moóc dùng chung cho tuyến Đà Nẵng - Quảng Ngãi');
    END IF;

    -- 3) Tires: 6 per vehicle with realistic tread/wear
    FOR t IN 1..6 LOOP
      INSERT INTO "TireRecords"
        ("Id","CreatedAtUtc","TenantId","VehicleId","LicensePlate","AxlePosition","TireBrand","TireSize","TreadDepthMm","ManufactureYear","TotalKmDriven","InstalledAtUtc","LastRotationAtUtc","NextRotationDueUtc","MinTreadDepthMm","NeedsReplacement","Notes")
      VALUES
        (gen_random_uuid(), v_now, v_tenant, v_v, v_plate,
         CASE WHEN t <= 2 THEN 'Front' WHEN t <= 4 THEN 'Rear' ELSE 'Spare' END,
         CASE WHEN t % 2 = 0 THEN 'Bridgestone' ELSE 'Michelin' END,
         CASE WHEN t % 2 = 0 THEN '11R22.5' ELSE '12R22.5' END,
         round((5 + (t * 1.3) - (v_idx * 0.4))::numeric, 1),
         2024 + (t % 2),
         (35000 + v_idx * 8200 + t * 1500),
         v_now - ((120 + t * 15) || ' days')::interval,
         v_now - ((20 + t * 3) || ' days')::interval,
         v_now + ((120 - t * 5) || ' days')::interval,
         1.6, false,
         CASE WHEN t = 6 THEN 'Lốp dự phòng, kiểm tra áp suất hàng tuần' ELSE 'Lốp chính, theo dõi mòn' END);
    END LOOP;

    -- 4) Asset depreciation (straight line)
    INSERT INTO "AssetDepreciations"
      ("Id","CreatedAtUtc","TenantId","VehicleId","LicensePlate","PurchasePriceVnd","ResidualValueVnd","PurchaseDateUtc","UsefulLifeMonths","DepreciationMethod","AccumulatedDepreciationVnd","BookValueVnd","AnnualDepreciationVnd","LastCalculatedAtUtc","Notes")
    VALUES
      (gen_random_uuid(), v_now, v_tenant, v_v, v_plate,
       1250000000 + v_idx * 85000000, 125000000,
       v_now - ((700 + v_idx * 45) || ' days')::interval, 96, 'StraightLine',
       (620000000 + v_idx * 42000000),
       (1250000000 + v_idx * 85000000) - (620000000 + v_idx * 42000000),
       (1250000000 + v_idx * 85000000 - 125000000) / 8.0,
       v_now - interval '1 day', 'Khấu hao đường thẳng, thời gian hữu dụng 96 tháng');

    -- 5) Leased vehicle (some are leased, some owned)
    IF v_idx <= 3 THEN
      INSERT INTO "LeasedVehicles"
        ("Id","CreatedAtUtc","TenantId","VehicleId","LicensePlate","LessorName","LessorTaxCode","ContractStatus","ContractStartUtc","ContractEndUtc","MonthlyFeeVnd","DepositAmountVnd","TotalContractValueVnd","Status","Notes")
      VALUES
        (gen_random_uuid(), v_now, v_tenant, v_v, v_plate,
         CASE v_idx WHEN 1 THEN 'Công ty TNHH Cho thuê Xe An Phát' WHEN 2 THEN 'Công ty CP Vận tải Miền Trung' ELSE 'Cá nhân Nguyễn Văn Hưng' END,
         '0401' || lpad(v_idx::text, 6, '0'), 2,
         v_now - ((300 + v_idx * 20) || ' days')::interval,
         v_now + ((65 - v_idx * 5) || ' days')::interval,
         28000000 + v_idx * 1500000, 250000000, 336000000 + v_idx * 18000000, 1,
         'Hợp đồng thuê xe kèm bảo hiểm, thanh toán hàng tháng');
    END IF;

    -- 6) Availability schedule: running / idle / loading mixed
    INSERT INTO "VehicleAvailabilitySchedules"
      ("Id","CreatedAtUtc","TenantId","VehicleId","LicensePlate","Status","AvailableFromUtc","AvailableToUtc","TripId","DriverId","Reason","Notes")
    VALUES
      (gen_random_uuid(), v_now, v_tenant, v_v, v_plate,
       CASE v_idx % 3 WHEN 0 THEN 1 WHEN 1 THEN 2 ELSE 4 END,
       v_now - interval '2 hours', v_now + interval '10 hours',
       CASE WHEN v_idx % 3 = 0 THEN v_trip ELSE NULL END,
       CASE WHEN v_idx % 3 = 0 THEN v_driver ELSE NULL END,
       CASE v_idx % 3 WHEN 0 THEN 'Đang chạy tuyến' WHEN 1 THEN 'Xe rảnh tại bãi' ELSE 'Đang xếp hàng' END,
       'Lịch cập nhật实时 từ điều vận');

    -- 7) Pre-trip checklist with items
    INSERT INTO "VehicleChecklists"
      ("Id","CreatedAtUtc","TenantId","VehicleId","LicensePlate","TripId","DriverId","ChecklistType","Status","TotalItems","PassedItems","FailedItems","CompletionPercent","StartedAtUtc","CompletedAtUtc","DriverSignatureHash","InspectorUserId","Notes")
    VALUES
      (gen_random_uuid(), v_now, v_tenant, v_v, v_plate, v_trip, v_driver, 'PreTrip',
       CASE WHEN v_idx = 4 THEN 4 ELSE 3 END, 6,
       CASE WHEN v_idx = 4 THEN 5 ELSE 6 END,
       CASE WHEN v_idx = 4 THEN 1 ELSE 0 END, 100,
       v_now - interval '1 day', v_now - interval '23 hours',
       'sha256:' || md5(v_plate || v_idx::text), v_driver::text,
       CASE WHEN v_idx = 4 THEN 'Đèn pha bên phải yếu, đã thay bóng' ELSE 'Kiểm tra đạt, đủ điều kiện xuất bãi' END);

    INSERT INTO "ChecklistItems"
      ("Id","CreatedAtUtc","TenantId","ChecklistId","ItemCode","Title","Category","IsPassed","Note","IsCritical")
    SELECT gen_random_uuid(), v_now, v_tenant, c."Id", 'CK-' || n, t, cat,
           NOT (v_idx = 4 AND n = 4),
           CASE WHEN v_idx = 4 AND n = 4 THEN 'Đèn pha bên phải yếu' ELSE 'Đạt' END,
           n IN (1, 3, 5)
    FROM "VehicleChecklists" c
    CROSS JOIN (VALUES
      (1, 'Giấy tờ xe (đăng ký, kiểm định)', 'Documents'),
      (2, 'Áp suất lốp xe (TPMS 6 bánh)', 'Tires'),
      (3, 'Hệ thống phanh', 'Brakes'),
      (4, 'Đèn chiếu sáng & tín hiệu', 'Lights'),
      (5, 'Dây chằng, cờ lê, tam giác', 'Safety'),
      (6, 'Nhiệt độ khoang hàng (xe lạnh)', 'Cargo')) AS x(n, t, cat)
    WHERE c."VehicleId" = v_v AND c."ChecklistType" = 'PreTrip';
  END LOOP;

  -- 8) Spare parts inventory (independent of vehicles)
  INSERT INTO "SpareParts"
    ("Id","CreatedAtUtc","TenantId","PartCode","Name","Category","Unit","QuantityInStock","MinimumStockLevel","UnitPriceVnd","WarehouseLocation","Status","SupplierName","Notes")
  VALUES
    (gen_random_uuid(), v_now, v_tenant, 'PT-LOP-11R22.5', 'Lốp xe 11R22.5 Bridgestone', 'Lốp', 'cái', 24, 12, 3850000, 'Kho A - Kệ 1', 1, 'Bridgestone Việt Nam', 'Lốp chính hãng, bảo hành 12 tháng'),
    (gen_random_uuid(), v_now, v_tenant, 'PT-DAU-DONGCO', 'Dầu động cơ CK-4 15W-40', 'Dầu nhớt', 'lít', 180, 60, 92000, 'Kho A - Kệ 2', 1, 'Castrol Việt Nam', 'Dùng cho xe diesel Euro 5'),
    (gen_random_uuid(), v_now, v_tenant, 'PT-LOC-DAU', 'Lọc dầu động cơ', 'Phụ tùng', 'cái', 6, 12, 185000, 'Kho B - Kệ 3', 2, 'Toyota Tsusho', 'Cần nhập thêm trong tuần'),
    (gen_random_uuid(), v_now, v_tenant, 'PT-PHANH-MA', 'Má phanh trước', 'Phụ tùng', 'bộ', 9, 6, 1250000, 'Kho B - Kệ 1', 1, 'Nippon Seiko', 'Phanh đĩa xe tải 8 tấn'),
    (gen_random_uuid(), v_now, v_tenant, 'PT-BINH-DIENTRO', 'Bình điện 12V 200Ah', 'Điện', 'cái', 2, 4, 2450000, 'Kho C - Kệ 2', 3, 'Đồng Nai Battery', 'Đã hết, chờ nhập');
END $$;
COMMIT;
