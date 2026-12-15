-- Thay dữ liệu auto-placeholders bằng dữ liệu nghiệp vụ thực cho 5 module.
-- Liên kết đúng Customer/Driver/Vehicle/Order/Trip có sẵn trong DB.
BEGIN;
DELETE FROM "Quotations"; DELETE FROM "TransportRequests"; DELETE FROM "LeadActivities";
DELETE FROM "Leads"; DELETE FROM "ContractAmendments"; DELETE FROM "TransportContracts";
DELETE FROM "Waybills"; DELETE FROM "DeliveryNotes"; DELETE FROM "ElectronicSignatures";
DELETE FROM "PackageCodes"; DELETE FROM "PackageItems"; DELETE FROM "ReturnGoods";
DELETE FROM "CodTransactions"; DELETE FROM "TransitWarehouses"; DELETE FROM "WarehouseTransactions";
DELETE FROM "DriverShifts"; DELETE FROM "DriverAttendances"; DELETE FROM "DriverPayrolls";
DELETE FROM "DriverAdvances"; DELETE FROM "DriverKpis"; DELETE FROM "DriverViolations";
DELETE FROM "DriverRankings";
DELETE FROM "PartnerContracts"; DELETE FROM "PartnerCapabilities"; DELETE FROM "SubcontractOrders";
DELETE FROM "PartnerReconciliations"; DELETE FROM "PartnerPayables"; DELETE FROM "PartnerEvaluations";
DELETE FROM "TransportPartners";
DELETE FROM "Receivables"; DELETE FROM "CashVouchers"; DELETE FROM "TripSettlements";
DELETE FROM "CostNorms"; DELETE FROM "OperatingBudgets"; DELETE FROM "ProfitAnalyses";
DELETE FROM "Invoices";

DO $$
DECLARE
 v_tenant uuid := 'a4ceaf50-97d3-48b6-9da9-5b1f1a4581b0';
 v_now timestamptz := now();
 v_c1 uuid := 'c1000000-0000-0000-0000-000000000001'; -- Vinamilk
 v_c2 uuid := 'c1000000-0000-0000-0000-000000000002'; -- Hoa Phat
 v_c3 uuid := 'c1000000-0000-0000-0000-000000000003'; -- Viet Dong
 v_c4 uuid := 'c1000000-0000-0000-0000-000000000004'; -- Heineken
 v_c5 uuid := 'c1000000-0000-0000-0000-000000000005'; -- Danifoods
 v_o1 uuid := '0a000000-0000-0000-0000-000000000001';
 v_o2 uuid := '0a000000-0000-0000-0000-000000000002';
 v_o3 uuid := '0a000000-0000-0000-0000-000000000003';
 v_o4 uuid := '0a000000-0000-0000-0000-000000000004';
 v_d1 uuid := 'd1000000-0000-0000-0000-000000000001';
 v_d2 uuid := 'd1000000-0000-0000-0000-000000000002';
 v_d3 uuid := 'd1000000-0000-0000-0000-000000000003';
 v_v1 uuid := 'e1000000-0000-0000-0000-000000000001';
 v_v2 uuid := 'e1000000-0000-0000-0000-000000000002';
 v_trip uuid := 'b1000000-0000-0000-0000-000000000001';
 v_user text := '20000000-0000-0000-0000-000000000002';
BEGIN
  -- ========== KINH DOANH ==========
  INSERT INTO "Leads" ("Id","CreatedAtUtc","TenantId","CompanyName","ContactName","PhoneNumber","Email","Address","TaxCode","Source","Status","Priority","MonthlyVolumeTon","EstimatedValueVnd","IsActive","Notes","OwnerUserId")
  VALUES
   (gen_random_uuid(), v_now, v_tenant, 'Công ty CP Sữa TH True Milk', 'Nguyễn Minh Hải', '0905123456', 'hai.th@vnmilk.vn', 'Nghệ An', '2910123456', 'Triển lãm Logistics 2026', 2, 1, 450, 8500000000, true, 'Đang làm việc, yêu cầu xe lạnh 10 tấn chạy Hà Nội - Đà Nẵng', v_user),
   (gen_random_uuid(), v_now, v_tenant, 'Công ty TNHH Foxconn Bắc Ninh', 'Trần Đức Thắng', '0914333222', 'thang.tran@foxconn.com', 'Bắc Ninh', '2350123456', 'Referral từ khách hàng hiện hữu', 1, 1, 800, 15000000000, true, 'Cần báo giá hợp đồng 12 tháng, hàng điện tử', v_user),
   (gen_random_uuid(), v_now, v_tenant, 'Siêu thị Go! Đà Nẵng', 'Lê Thị Lan', '0935333111', 'lan.le@bigc.vn', 'Đà Nẵng', '4800123456', 'Website', 3, 2, 120, 2200000000, true, 'Đã chuyển thành khách hàng', v_user);

  INSERT INTO "LeadActivities" ("Id","CreatedAtUtc","TenantId","LeadId","ActivityType","Description","Title","PerformedAtUtc","PerformedByUserId","Outcome")
  SELECT gen_random_uuid(), v_now, v_tenant, l."Id", 'Call', 'Khách hàng quan tâm giá cước và thời gian giao hàng', 'Gọi điện trao đổi yêu cầu vận chuyển', v_now - interval '2 days', v_user, 'Hẹn gửi báo giá trong 2 ngày'
  FROM "Leads" l WHERE l."CompanyName" LIKE 'Công ty CP Sữa%';

  INSERT INTO "TransportRequests" ("Id","CreatedAtUtc","TenantId","RequestCode","CustomerId","CustomerName","ContactPerson","ContactPhone","PickupAddress","PickupLatitude","PickupLongitude","DeliveryAddress","DeliveryLatitude","DeliveryLongitude","CargoType","WeightKg","VolumeCbm","RequiredVehicleType","RequiredPickupAtUtc","RequiredDeliveryAtUtc","RequiresRefrigeration","RequiresInsurance","RequiresCod","CodAmountVnd","Status","Notes","CreatedByUserId")
  VALUES
   (gen_random_uuid(), v_now, v_tenant, 'YC-20261215-001', v_c5, 'Thủy sản Đà Nẵng (Danifoods)', 'Nguyễn Văn Hải', '0905111222', 'KCN Hòa Khánh, Đà Nẵng', 16.0829, 108.1346, 'Chợ đầu mối Thủ Đức, TP.HCM', 10.8220, 106.7580, 'Hải sản đông lạnh', 8000, 45, 'Xe tải lạnh 8 tấn', v_now + interval '1 day', v_now + interval '3 days', true, true, false, 0, 1, 'Yêu cầu nhiệt độ -18°C trong suốt hành trình', v_user),
   (gen_random_uuid(), v_now, v_tenant, 'YC-20261215-002', v_c2, 'Tập đoàn Thép Hòa Phát Dung Quất', 'Trần Văn Dũng', '0914333444', 'KCN Dung Quất, Quảng Ngãi', 15.3566, 108.7261, 'KCN Hòa Khánh, Đà Nẵng', 16.0829, 108.1346, 'Thép cuộn', 18000, 12, 'Xe tải 20 tấn', v_now + interval '2 days', v_now + interval '4 days', false, true, false, 0, 1, 'Cần xe có dây chằng chuyên dụng', v_user),
   (gen_random_uuid(), v_now, v_tenant, 'YC-20261214-003', v_c4, 'Công ty Bia Heineken Quảng Nam', 'Đặng Thị Lan', '0935333555', 'KCN Điện Nam, Quảng Nam', 15.7000, 108.2000, 'Đà Nẵng', 16.0700, 108.2000, 'Bia chai', 15000, 30, 'Xe tải 15 tấn', v_now - interval '1 day', v_now, false, false, false, 0, 3, 'Đã báo giá và điều xe', v_user);

  INSERT INTO "Quotations" ("Id","CreatedAtUtc","TenantId","QuotationCode","CustomerId","CustomerName","CargoType","WeightKg","VolumeCbm","DistanceKm","VehicleType","FreightAmountVnd","SurchargeAmountVnd","DiscountAmountVnd","TaxPercent","TaxAmountVnd","TotalAmountVnd","Status","Notes","ValidUntilUtc","CreatedByUserId")
  VALUES
   (gen_random_uuid(), v_now, v_tenant, 'BG-20261215-001', v_c5, 'Thủy sản Đà Nẵng (Danifoods)', 'Hải sản đông lạnh', 8000, 45, 960, 'Xe tải lạnh 8 tấn', 28500000, 3000000, 500000, 8, 2560000, 33560000, 1, 'Đã bao gồm phụ phí lạnh và phí cầu đường', v_now + interval '7 days', v_user),
   (gen_random_uuid(), v_now, v_tenant, 'BG-20261215-002', v_c2, 'Tập đoàn Thép Hòa Phát Dung Quất', 'Thép cuộn', 18000, 12, 135, 'Xe tải 20 tấn', 12500000, 1500000, 0, 8, 1120000, 15120000, 2, 'Khách hàng đã phê duyệt', v_now + interval '10 days', v_user),
   (gen_random_uuid(), v_now, v_tenant, 'BG-20261214-003', v_c4, 'Công ty Bia Heineken Quảng Nam', 'Bia chai', 15000, 30, 65, 'Xe tải 15 tấn', 9800000, 800000, 300000, 8, 840000, 11240000, 3, 'Báo giá đã hết hạn', v_now - interval '2 days', v_user);

  INSERT INTO "TransportContracts" ("Id","CreatedAtUtc","TenantId","ContractCode","CustomerId","CustomerName","Type","RateAmountVnd","RateUnit","PaymentTermDays","CreditLimitVnd","DiscountPercent","EffectiveFromUtc","EffectiveToUtc","SignedAtUtc","SignedByName","Status","Notes","AmendmentCount")
  VALUES
   (gen_random_uuid(), v_now, v_tenant, 'HD-2026-001', v_c1, 'Vinamilk Chi nhánh Đà Nẵng', 1, 12500000, 'chuyến', 30, 500000000, 5, v_now - interval '60 days', v_now + interval '305 days', v_now - interval '60 days', 'Nguyễn Thị Hồng', 1, 'Hợp đồng vận chuyển sữa thường xuyên, thanh toán tháng', 0),
   (gen_random_uuid(), v_now, v_tenant, 'HD-2026-002', v_c2, 'Tập đoàn Thép Hòa Phát Dung Quất', 1, 18500000, 'chuyến', 45, 800000000, 3, v_now - interval '30 days', v_now + interval '335 days', v_now - interval '30 days', 'Trần Văn Dũng', 1, 'Hợp đồng vận chuyển thép cuộn, thanh toán 45 ngày', 1);

  INSERT INTO "ContractAmendments" ("Id","CreatedAtUtc","TenantId","ContractId","AmendmentNumber","Title","Description","EffectiveFromUtc","NewRateAmountVnd","ApprovedByUserId")
  SELECT gen_random_uuid(), v_now, v_tenant, c."Id", 1, 'Phụ lục điều chỉnh giá cước', 'Điều chỉnh giá cước tăng 8% do giá nhiên liệu', v_now - interval '15 days', 19980000, v_user
  FROM "TransportContracts" c WHERE c."ContractCode"='HD-2026-002';

  -- ========== GIAO NHẬN HÀNG HÓA ==========
  INSERT INTO "Waybills" ("Id","CreatedAtUtc","TenantId","WaybillCode","OrderId","TripId","SenderName","SenderPhone","SenderAddress","SenderTaxCode","RecipientName","RecipientPhone","RecipientAddress","OriginProvince","DestinationProvince","CargoType","PackageCount","TotalWeightKg","TotalVolumeCbm","DistanceKm","FreightAmountVnd","CodAmountVnd","Status","IssuedAtUtc","Notes")
  VALUES
   (gen_random_uuid(), v_now, v_tenant, 'VN-20261215-001', v_o1, v_trip, 'Vinamilk Đà Nẵng', '19001234', 'KCN Hòa Khánh, Đà Nẵng', '4800123456', 'Siêu thị Co.opmart Quảng Ngãi', '0905111000', 'Số 12 Trần Hưng Đạo, Quảng Ngãi', 'Đà Nẵng', 'Quảng Ngãi', 'Sữa và sản phẩm sữa', 120, 6500, 32, 135, 12500000, 0, 2, v_now - interval '1 day', 'Giao trong khung 08:00-11:00'),
   (gen_random_uuid(), v_now, v_tenant, 'VN-20261215-002', v_o2, v_trip, 'Danifoods', '19005678', 'KCN Hòa Khánh, Đà Nẵng', '4800999999', 'Nhà hàng Á Đông, TP.HCM', '0909333444', 'Quận 7, TP.HCM', 'Đà Nẵng', 'TP. Hồ Chí Minh', 'Hải sản đông lạnh', 85, 7200, 40, 960, 28500000, 0, 1, v_now, 'Yêu cầu duy trì -18°C, có nhiệt kế giám sát'),
   (gen_random_uuid(), v_now, v_tenant, 'VN-20261214-003', v_o4, NULL, 'Heineken Quảng Nam', '19008888', 'KCN Điện Nam, Quảng Nam', '4800777777', 'Siêu thị Lotte Đà Nẵng', '0905444333', 'Đà Nẵng', 'Quảng Nam', 'Đà Nẵng', 'Bia chai', 200, 12000, 28, 65, 9800000, 0, 4, v_now - interval '2 days', 'Đã giao và có chữ ký ePOD');

  INSERT INTO "DeliveryNotes" ("Id","CreatedAtUtc","TenantId","NoteCode","OrderId","WaybillId","TripId","ReceiverName","ReceiverPhone","ReceiverIdNumber","PackageCount","TotalWeightKg","DamagedPackageCount","MissingPackageCount","DiscrepancyReason","SignatureHash","SignedAtUtc","Status","Notes")
  SELECT gen_random_uuid(), v_now, v_tenant, 'PXK-001', w."OrderId", w."Id", w."TripId", w."RecipientName", w."RecipientPhone", '0909333444', w."PackageCount", w."TotalWeightKg", 0, 0, 'Không có chênh lệch', 'sha256:e3b0c44298fc1c149afbf4c8996fb924', v_now - interval '1 day', 3, 'Đã giao đủ số lượng, nguyên tem niêm phong'
  FROM "Waybills" w WHERE w."WaybillCode"='VN-20261214-003';

  INSERT INTO "CodTransactions" ("Id","CreatedAtUtc","TenantId","TransactionCode","OrderId","WaybillId","TripId","DriverId","AmountVnd","FeeAmountVnd","Status","HandoverReceiptNumber","Notes")
  SELECT gen_random_uuid(), v_now, v_tenant, 'COD-20261215-001', w."OrderId", w."Id", w."TripId", v_d1, 18500000, 185000, 1, 'BB-COD-001', 'Thu hộ tại điểm giao, nộp kế toán trong ngày'
  FROM "Waybills" w WHERE w."WaybillCode"='VN-20261215-001';

  INSERT INTO "TransitWarehouses" ("Id","CreatedAtUtc","TenantId","WarehouseCode","Name","Address","Province","Latitude","Longitude","CapacityCbm","UsedCapacityCbm","ManagerName","ManagerPhone","IsActive")
  VALUES
   (gen_random_uuid(), v_now, v_tenant, 'KHO-001', 'Kho trung chuyển Đà Nẵng', 'KCN Hòa Khánh, Liên Chiểu', 'Đà Nẵng', 16.0829, 108.1346, 2500, 1600, 'Trần Văn Khoa', '0905111999', true),
   (gen_random_uuid(), v_now, v_tenant, 'KHO-002', 'Kho trung chuyển Dung Quất', 'KCN Dung Quất, Bình Sơn', 'Quảng Ngãi', 15.3566, 108.7261, 1500, 900, 'Nguyễn Văn Mẫn', '0914111333', true);

  INSERT INTO "WarehouseTransactions" ("Id","CreatedAtUtc","TenantId","WarehouseId","OrderId","TripId","Type","OccurredAtUtc","WeightKg","VolumeCbm","PackageCount","PerformedByUserId","Notes")
  SELECT gen_random_uuid(), v_now, v_tenant, wh."Id", w."OrderId", w."TripId", 1, v_now - interval '6 hours', w."TotalWeightKg", w."TotalVolumeCbm", w."PackageCount", v_user, 'Nhập kho chờ điều xe'
  FROM "TransitWarehouses" wh CROSS JOIN "Waybills" w
  WHERE wh."WarehouseCode"='KHO-001' AND w."WaybillCode"='VN-20261215-002';

  -- ========== TÀI XẾ / NHÂN SỰ ==========
  INSERT INTO "DriverShifts" ("Id","CreatedAtUtc","TenantId","DriverId","DriverName","VehicleId","VehicleLicensePlate","ShiftStartUtc","ShiftEndUtc","ShiftType","PlannedHours","ActualHours","Status","Notes")
  VALUES
   (gen_random_uuid(), v_now, v_tenant, v_d1, 'Nguyễn Văn Tuấn', v_v1, '43C-189.24', v_now - interval '1 day', v_now - interval '1 day' + interval '10 hours', 'Ca ngày', 10, 9.5, 'Hoàn thành', 'Chạy tuyến Đà Nẵng - Quảng Ngãi, về đúng giờ'),
   (gen_random_uuid(), v_now, v_tenant, v_d2, 'Trần Văn Hoàng', v_v2, '43C-225.19', v_now, v_now + interval '12 hours', 'Ca đêm', 12, 0, 'Đang làm', 'Chạy chuyến hàng lạnh đi TP.HCM'),
   (gen_random_uuid(), v_now, v_tenant, v_d3, 'Lê Đình Bảo', v_v1, '43C-189.24', v_now - interval '2 days', v_now - interval '2 days' + interval '8 hours', 'Ca ngày', 8, 8, 'Hoàn thành', 'Chạy nội thành Đà Nẵng');

  INSERT INTO "DriverAttendances" ("Id","CreatedAtUtc","TenantId","DriverId","DriverName","WorkDate","CheckInAtUtc","CheckOutAtUtc","WorkedHours","WorkedMinutes","DrivenKm","TripCount","Status","Notes")
  VALUES
   (gen_random_uuid(), v_now, v_tenant, v_d1, 'Nguyễn Văn Tuấn', v_now - interval '1 day', v_now - interval '1 day' + interval '1 hour', v_now - interval '1 day' + interval '11 hours', 10, 600, 245, 2, 1, 'Đi làm đúng giờ'),
   (gen_random_uuid(), v_now, v_tenant, v_d2, 'Trần Văn Hoàng', v_now, v_now + interval '1 hour', NULL, 0, 0, 0, 0, 2, 'Đã check-in, đang chạy ca đêm'),
   (gen_random_uuid(), v_now, v_tenant, v_d3, 'Lê Đình Bảo', v_now - interval '2 days', v_now - interval '2 days' + interval '1 hour', v_now - interval '2 days' + interval '9 hours', 8, 480, 180, 1, 1, 'Đi làm đúng giờ');

  INSERT INTO "DriverPayrolls" ("Id","CreatedAtUtc","TenantId","DriverId","DriverName","PeriodStartUtc","PeriodEndUtc","BaseSalaryVnd","PerTripBonusVnd","PerKmBonusVnd","FuelBonusVnd","SafetyBonusVnd","RevenueBonusVnd","OvertimeAmountVnd","GrossPayVnd","AdvanceDeductionVnd","DeductionAmountVnd","NetPayVnd","TripCount","TotalDistanceKm","TotalRevenueVnd","Status","Notes")
  VALUES
   (gen_random_uuid(), v_now, v_tenant, v_d1, 'Nguyễn Văn Tuấn', v_now - interval '30 days', v_now, 15000000, 1800000, 1200000, 900000, 1000000, 750000, 600000, 21700000, 3000000, 200000, 18500000, 18, 2450, 185000000, 2, 'Đã thanh toán tháng 11/2026'),
   (gen_random_uuid(), v_now, v_tenant, v_d2, 'Trần Văn Hoàng', v_now - interval '30 days', v_now, 15000000, 1500000, 1350000, 850000, 500000, 600000, 450000, 20400000, 2500000, 400000, 17500000, 15, 2700, 168000000, 2, 'Đã thanh toán tháng 11/2026'),
   (gen_random_uuid(), v_now, v_tenant, v_d3, 'Lê Đình Bảo', v_now - interval '30 days', v_now, 14000000, 1200000, 800000, 700000, 1000000, 500000, 300000, 18300000, 2000000, 0, 16300000, 12, 1800, 142000000, 1, 'Chờ phê duyệt');

  INSERT INTO "DriverAdvances" ("Id","CreatedAtUtc","TenantId","DriverId","DriverName","AmountVnd","Purpose","RequestedAtUtc","ApprovedAtUtc","ApprovedByUserId","DisbursedAtUtc","SettledAmountVnd","Status","Notes")
  VALUES
   (gen_random_uuid(), v_now, v_tenant, v_d1, 'Nguyễn Văn Tuấn', 3000000, 'Ứng lương trước chuyến dài', v_now - interval '10 days', v_now - interval '9 days', v_user, v_now - interval '9 days', 3000000, 3, 'Đã khấu trừ vào bảng lương'),
   (gen_random_uuid(), v_now, v_tenant, v_d2, 'Trần Văn Hoàng', 2500000, 'Ứng tiền nhiên liệu', v_now - interval '5 days', v_now - interval '4 days', v_user, v_now - interval '4 days', 0, 2, 'Chưa khấu trừ');

  INSERT INTO "DriverKpis" ("Id","CreatedAtUtc","TenantId","DriverId","DriverName","PeriodStartUtc","PeriodEndUtc","TotalTrips","OnTimeTrips","OnTimeRatePercent","TotalKm","AverageSpeedKph","ActualFuelLitre","FuelEfficiencyScore","SafetyScore","ComplianceScore","CustomerRatingScore","ViolationCount","AccidentCount","IncentiveAmountVnd","OverallScore","Rank","Notes")
  VALUES
   (gen_random_uuid(), v_now, v_tenant, v_d1, 'Nguyễn Văn Tuấn', v_now - interval '30 days', v_now, 18, 17, 94.4, 2450, 62.5, 385, 92, 88, 95, 4.8, 1, 0, 2500000, 92.5, 'A', 'Đúng giờ cao, có 1 lần vượt tốc nhẹ'),
   (gen_random_uuid(), v_now, v_tenant, v_d2, 'Trần Văn Hoàng', v_now - interval '30 days', v_now, 15, 14, 93.3, 2700, 64.0, 420, 89, 85, 92, 4.6, 2, 0, 1800000, 88.0, 'B', 'Cần cải thiện kỷ luật ghi biên bản'),
   (gen_random_uuid(), v_now, v_tenant, v_d3, 'Lê Đình Bảo', v_now - interval '30 days', v_now, 12, 12, 100, 1800, 55.0, 260, 95, 96, 98, 4.9, 0, 0, 3000000, 96.5, 'A+', 'Hiệu suất tốt nhất tháng');

  INSERT INTO "DriverRankings" ("Id","CreatedAtUtc","TenantId","DriverId","DriverName","PeriodStartUtc","PeriodEndUtc","RankPosition","PreviousRankPosition","TotalScore","TotalTrips","OnTimeRatePercent","SafetyScore","CustomerRatingScore","RewardDescription")
  SELECT gen_random_uuid(), v_now, v_tenant, k."DriverId", k."DriverName", k."PeriodStartUtc", k."PeriodEndUtc",
         (SELECT count(*)+1 FROM "DriverKpis" k2 WHERE k2."OverallScore" > k."OverallScore"),
         (SELECT count(*)+1 FROM "DriverKpis" k2 WHERE k2."OverallScore" > k."OverallScore"),
         k."OverallScore", k."TotalTrips", k."OnTimeRatePercent", k."SafetyScore", k."CustomerRatingScore",
         'Thưởng '||k."IncentiveAmountVnd"||' VNĐ'
  FROM "DriverKpis" k;

  -- ========== ĐỐI TÁC VẬN TẢI ==========
  INSERT INTO "TransportPartners" ("Id","CreatedAtUtc","TenantId","PartnerCode","Name","Type","TaxCode","Address","Province","ContactName","ContactPhone","Email","CreditLimitVnd","PaymentTermDays","VehicleCount","DriverCount","IsActive","Notes")
  VALUES
   (gen_random_uuid(), v_now, v_tenant, 'DT-001', 'Công ty TNHH Vận tải Sài Gòn - Đà Nẵng', 1, '4800123456', '123 Nguyễn Hoàng, Đà Nẵng', 'Đà Nẵng', 'Trần Minh Tâm', '0905111222', 'tam@sgdn.vn', 800000000, 30, 25, 32, true, 'Đối tác tuyến Bắc - Nam, có 25 xe'),
   (gen_random_uuid(), v_now, v_tenant, 'DT-002', 'Hợp tác xã Vận tải Quảng Ngãi', 2, '3400123456', 'KCN Dung Quất, Quảng Ngãi', 'Quảng Ngãi', 'Nguyễn Văn Mẫn', '0914111333', 'htxqng@gmail.com', 400000000, 15, 12, 15, true, 'Chuyên hàng nặng và thép'),
   (gen_random_uuid(), v_now, v_tenant, 'DT-003', 'Công ty CP Container Việt Nam - VOSCO', 1, '4800999999', 'TP. Hồ Chí Minh', 'TP. Hồ Chí Minh', 'Lê Đình Khôi', '0909888777', 'khoi@vosco.vn', 1500000000, 45, 60, 70, true, 'Đối tác container và hàng xuất khẩu');

  INSERT INTO "PartnerContracts" ("Id","CreatedAtUtc","TenantId","PartnerId","PartnerName","ContractCode","RateAmountVnd","RateUnit","FuelSurchargePercent","TollsIncluded","MinimumCommitmentVnd","EffectiveFromUtc","EffectiveToUtc","Status","Notes")
  SELECT gen_random_uuid(), v_now, v_tenant, p."Id", p."Name", 'HDDT-'||substring(p."PartnerCode" from 4), 18000000, 'chuyến', 5, 1, 500000000, v_now - interval '90 days', v_now + interval '275 days', 1, 'Hợp đồng hợp tác vận chuyển, cước đã bao gồm phí cầu đường'
  FROM "TransportPartners" p;

  INSERT INTO "SubcontractOrders" ("Id","CreatedAtUtc","TenantId","PartnerId","PartnerName","OrderId","OrderCode","TripId","SubcontractCode","QuotedAmountVnd","ActualAmountVnd","DistanceKm","FromLocation","ToLocation","WeightKg","VehicleType","Status","Notes")
  SELECT gen_random_uuid(), v_now, v_tenant, p."Id", p."Name", v_o3, 'DH-20261206-4012', v_trip, 'THUE-'||substring(p."PartnerCode" from 4), 15500000, 15500000, 135, 'Dung Quất, Quảng Ngãi', 'Đà Nẵng', 18000, 'Xe tải 20 tấn', 2, 'Đã giao cho đối tác thực hiện'
  FROM "TransportPartners" p WHERE p."PartnerCode"='DT-002';

  INSERT INTO "PartnerReconciliations" ("Id","CreatedAtUtc","TenantId","PartnerId","PartnerName","ReconciliationCode","PeriodStartUtc","PeriodEndUtc","FreightAmountVnd","FuelSurchargeVnd","TollAmountVnd","TotalAmountVnd","PaidAmountVnd","OutstandingAmountVnd","SubcontractCount","TotalDistanceKm","Status","ReconciledAtUtc","Notes")
  SELECT gen_random_uuid(), v_now, v_tenant, p."Id", p."Name", 'DOISOAT-001', v_now - interval '30 days', v_now, 96000000, 4800000, 2100000, 10290000, 5000000, 5290000, 8, 1080, 'DaDoiSoat', v_now - interval '2 days', 'Đã đối soát xác nhận hai bên'
  FROM "TransportPartners" p WHERE p."PartnerCode"='DT-001';

  INSERT INTO "PartnerPayables" ("Id","CreatedAtUtc","TenantId","PartnerId","PartnerName","AmountVnd","PaidAmountVnd","OutstandingAmountVnd","DueDateUtc","PaymentReference","Status","Notes")
  SELECT gen_random_uuid(), v_now, v_tenant, p."Id", p."Name", 96000000, 48000000, 48000000, v_now + interval '20 days', 'CK-TUAN-'||substring(p."PartnerCode" from 4), 1, 'Phải trả đối tác cho 8 chuyến trong tháng'
  FROM "TransportPartners" p WHERE p."PartnerCode" IN ('DT-001','DT-002');

  INSERT INTO "PartnerEvaluations" ("Id","CreatedAtUtc","TenantId","PartnerId","PartnerName","PeriodStartUtc","PeriodEndUtc","OnTimeRatePercent","QualityScore","PriceCompetitivenessScore","SlaScore","OverallScore","Grade","TotalSubcontracts","OnTimeSubcontracts","LateSubcontracts","IncidentCount","Status","EvaluatedByUserId","Notes")
  SELECT gen_random_uuid(), v_now, v_tenant, p."Id", p."Name", v_now - interval '30 days', v_now, 94, 88, 85, 90, 89, 'B', 12, 11, 1, 0, 1, v_user, 'Đánh giá định kỳ hàng tháng'
  FROM "TransportPartners" p;

  INSERT INTO "PartnerCapabilities" ("Id","CreatedAtUtc","TenantId","PartnerId","PartnerName","RouteCode","Province","VehicleType","VehicleCount","MaxPayloadKg","PricePerKmVnd","SupportsRefrigeration","SupportsHazmat","SupportsOversize","Notes")
  SELECT gen_random_uuid(), v_now, v_tenant, p."Id", p."Name", 'DN-QNG', 'Đà Nẵng', 'Xe tải 20 tấn', 12, 20000, 18000, false, false, false, 'Sẵn sàng nhận chuyến tuyến Đà Nẵng - Quảng Ngãi'
  FROM "TransportPartners" p WHERE p."PartnerCode" IN ('DT-001','DT-002');

  -- ========== TÀI CHÍNH / KHÁCH HÀNG ==========
  INSERT INTO "Invoices" ("Id","TenantId","InvoiceCode","CustomerId","OrderId","SubtotalVnd","TaxPercent","TaxAmountVnd","TotalAmountVnd","Status","IssuedDateUtc","DueDateUtc","PaymentReference","Notes","CreatedAtUtc")
  VALUES
   (gen_random_uuid(), v_tenant, 'INV-202612-001', v_c1, v_o1, 12500000, 8, 1000000, 13500000, 2, v_now - interval '20 days', v_now + interval '10 days', 'CT-KH-001', 'Hóa đơn vận chuyển sữa tháng 12', v_now - interval '20 days'),
   (gen_random_uuid(), v_tenant, 'INV-202612-002', v_c2, v_o3, 18500000, 8, 1480000, 19980000, 1, v_now - interval '5 days', v_now + interval '25 days', 'CT-KH-002', 'Hóa đơn vận chuyển thép cuộn', v_now - interval '5 days'),
   (gen_random_uuid(), v_tenant, 'INV-202612-003', v_c4, v_o4, 9800000, 8, 784000, 10584000, 3, v_now - interval '35 days', v_now - interval '5 days', 'PT-001', 'Đã thanh toán đầy đủ', v_now - interval '35 days');

  INSERT INTO "Receivables" ("Id","CreatedAtUtc","TenantId","CustomerId","CustomerName","InvoiceId","InvoiceCode","AmountVnd","PaidAmountVnd","OutstandingAmountVnd","DueDateUtc","OverdueDays","Status","Notes")
  SELECT gen_random_uuid(), v_now, v_tenant, i."CustomerId", c."Name", i."Id", i."InvoiceCode", i."TotalAmountVnd",
         CASE WHEN i."Status"=3 THEN i."TotalAmountVnd" ELSE 0 END,
         CASE WHEN i."Status"=3 THEN 0 ELSE i."TotalAmountVnd" END,
         i."DueDateUtc", GREATEST(0, EXTRACT(day FROM (v_now - i."DueDateUtc"))::int), CASE WHEN i."Status"=3 THEN 3 ELSE 1 END, 'Đối soát hóa đơn định kỳ'
  FROM "Invoices" i JOIN "Customers" c ON c."Id"=i."CustomerId";

  INSERT INTO "CashVouchers" ("Id","CreatedAtUtc","TenantId","VoucherCode","Type","AmountVnd","CustomerId","CustomerName","PartnerName","PaymentMethod","Description","ReferenceNumber","VoucherDateUtc","PostedAtUtc","CreatedByUserId","Status","Notes")
  SELECT gen_random_uuid(), v_now, v_tenant, 'PT-001', 1, 10584000, i."CustomerId", c."Name", '', 'Chuyển khoản', 'Thu tiền hóa đơn INV-202612-003', i."InvoiceCode", v_now - interval '5 days', v_now - interval '5 days', v_user, 3, 'Đã thu đủ vào tài khoản'
  FROM "Invoices" i JOIN "Customers" c ON c."Id"=i."CustomerId" WHERE i."InvoiceCode"='INV-202612-003';

  INSERT INTO "TripSettlements" ("Id","CreatedAtUtc","TenantId","SettlementCode","TripId","TripCode","DriverId","DriverName","RevenueVnd","FuelCostVnd","TollCostVnd","DriverLaborCostVnd","LoadingCostVnd","MaintenanceCostVnd","OtherCostVnd","SubcontractCostVnd","TotalCostVnd","GrossProfitVnd","GrossMarginPercent","SettledAtUtc","Status","Notes")
  VALUES
   (gen_random_uuid(), v_now, v_tenant, 'QT-20261215-001', v_trip, 'CH-20261215-001', v_d1, 'Nguyễn Văn Tuấn', 18500000, 4200000, 850000, 3200000, 450000, 300000, 200000, 0, 9200000, 9300000, 50.3, v_now - interval '1 day', 2, 'Đã quyết toán chuyến Đà Nẵng - Quảng Ngãi'),
   (gen_random_uuid(), v_now, v_tenant, 'QT-20261215-002', (SELECT "Id" FROM "Trips" OFFSET 1 LIMIT 1), 'CH-20261215-002', v_d2, 'Trần Văn Hoàng', 28500000, 8500000, 2100000, 4500000, 800000, 500000, 300000, 15500000, 31800000, -3300000, -11.6, NULL, 1, 'Chờ đối soát chi phí nhiên liệu và đối tác');

  INSERT INTO "CostNorms" ("Id","CreatedAtUtc","TenantId","NormCode","RouteCode","Name","Type","FromProvince","ToProvince","VehicleType","CargoType","FuelLitrePer100Km","FuelPriceVnd","TollAmountVnd","DriverLaborAmountVnd","LoadingAmountVnd","AmountVnd","EffectiveFromUtc","IsActive","Notes")
  VALUES
   (gen_random_uuid(), v_now, v_tenant, 'DN-QNG', 'DN-QNG', 'Đà Nẵng - Quảng Ngãi', 1, 'Đà Nẵng', 'Quảng Ngãi', 'Xe tải 15 tấn', 'Hàng khô', 31, 24500, 850000, 3200000, 450000, 5050000, v_now - interval '60 days', true, 'Định mức xe tải 15 tấn'),
   (gen_random_uuid(), v_now, v_tenant, 'DN-HCM', 'DN-HCM', 'Đà Nẵng - TP.HCM', 1, 'Đà Nẵng', 'TP. Hồ Chí Minh', 'Xe tải lạnh 8 tấn', 'Hải sản đông lạnh', 30, 24500, 8500000, 9500000, 800000, 20250000, v_now - interval '60 days', true, 'Định mức xe tải lạnh 8 tấn');

  INSERT INTO "OperatingBudgets" ("Id","CreatedAtUtc","TenantId","BudgetCode","Name","CostCategory","PeriodStartUtc","PeriodEndUtc","PlannedAmountVnd","CommittedAmountVnd","ActualAmountVnd","VarianceAmountVnd","VariancePercent","Status","Notes")
  VALUES
   (gen_random_uuid(), v_now, v_tenant, 'NS-2026-12-NL', 'Ngân sách nhiên liệu tháng 12', 'NhienLieu', v_now - interval '14 days', v_now + interval '17 days', 450000000, 300000000, 280000000, 170000000, 37.8, 1, 'Ngân sách nhiên liệu tháng 12/2026'),
   (gen_random_uuid(), v_now, v_tenant, 'NS-2026-12-LD', 'Ngân sách lương tài xế tháng 12', 'NhanLuc', v_now - interval '14 days', v_now + interval '17 days', 320000000, 200000000, 195000000, 125000000, 39.1, 1, 'Ngân sách lương tháng 12/2026');

  INSERT INTO "ProfitAnalyses" ("Id","CreatedAtUtc","TenantId","Dimension","DimensionKey","DimensionName","PeriodStartUtc","PeriodEndUtc","RevenueVnd","TotalCostVnd","GrossProfitVnd","GrossMarginPercent","TripCount","TotalDistanceKm","RevenuePerTripVnd","CostPerKmVnd")
  VALUES
   (gen_random_uuid(), v_now, v_tenant, 1, 'DN-QNG', 'Tuyến Đà Nẵng - Quảng Ngãi', v_now - interval '30 days', v_now, 850000000, 625000000, 225000000, 26.5, 68, 9180, 12500000, 68100),
   (gen_random_uuid(), v_now, v_tenant, 2, v_c2::text, 'Tập đoàn Thép Hòa Phát Dung Quất', v_now - interval '30 days', v_now, 320000000, 225000000, 95000000, 29.7, 18, 2430, 17777778, 92593);
END $$;
COMMIT;
