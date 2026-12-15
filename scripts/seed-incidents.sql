-- Bổ sung dữ liệu cho các bảng sự cố / vận hành còn trống.
-- Dùng driver, xe, trip, order có sẵn từ seed-master-data.sql.
-- Tọa độ lấy từ các địa điểm thật đã import (Đà Nẵng / Quảng Ngãi / Hải Phòng).
DO $$
DECLARE
  v_tenant uuid := 'a4ceaf50-97d3-48b6-9da9-5b1f1a4581b0';
  v_trip uuid := 'b1000000-0000-0000-0000-000000000001';
  v_order uuid := '0a000000-0000-0000-0000-000000000001';
  v_driver1 uuid := 'd1000000-0000-0000-0000-000000000001';
  v_driver2 uuid := 'd1000000-0000-0000-0000-000000000002';
  v_veh1 uuid := 'e1000000-0000-0000-0000-000000000001';
  v_veh3 uuid := 'e1000000-0000-0000-0000-000000000003';
  v_dispatcher text := '20000000-0000-0000-0000-000000000002';
  v_now timestamptz := now();
BEGIN
  -- 1. Sự cố hàng hóa (CargoIncidents)
  INSERT INTO "CargoIncidents"
    ("Id","CreatedAtUtc","TenantId","IncidentCode","OrderId","TripId","Type","Status",
     "Description","AffectedWeightKg","AffectedPackageCount","AffectedValueVnd","ClaimAmountVnd",
     "CompensatedAmountVnd","OccurredAtUtc","Latitude","Longitude","PhotoUrls",
     "ReportedByUserId","HandlerUserId","Notes")
  VALUES
    (gen_random_uuid(), v_now, v_tenant, 'SC-20261214-001', v_order, v_trip, 1, 2,
     'Rơi vỡ 6 thùng sữa khi dỡ hàng tại KCN Hòa Khánh', 120, 6, 24000000, 18000000,
     0, v_now - interval '18 hours', 16.0829, 108.1346,
     'https://vdbus.vn/evidence/incident-20261214-001.jpg', v_driver1::text, v_dispatcher,
     'Đã lập biên bản với khách hàng, chờ đối soát bồi thường.'),
    (gen_random_uuid(), v_now, v_tenant, 'SC-20261215-002', v_order, v_trip, 3, 1,
     'Chậm 47 phút do ùn tắc tại trạm thu phí Dung Quất', 0, 0, 0, 0,
     0, v_now - interval '5 hours', 15.3566, 108.7261, '',
     v_driver2::text, '', 'Đã báo điều độ, cập nhật ETA cho khách hàng.'),
    (gen_random_uuid(), v_now, v_tenant, 'SC-20261215-003', NULL, v_trip, 6, 1,
     'Mất niêm phong thùng container lúc kiểm tra tại bến', 0, 1, 0, 0,
     0, v_now - interval '2 hours', 16.09, 108.21,
     'https://vdbus.vn/evidence/incident-20261215-003.jpg', v_driver1::text, '',
     'Yêu cầu kiểm tra camera bãi.');

  -- 2. Cảnh báo an toàn (SafetyAlerts)
  INSERT INTO "SafetyAlerts"
    ("Id","CreatedAtUtc","TenantId","AlertCode","Category","Title","Message","Severity",
     "Source","Status","OccurredAtUtc","Latitude","Longitude","LicensePlate","DriverName","DriverId","VehicleId","TripId",
     "Threshold","Value","Unit","RequiresDispatch","AcknowledgedByUserId","ResolutionNote")
  VALUES
    (gen_random_uuid(), v_now, v_tenant, 'SA-20261215-001', 'Speeding',
     'Vượt tốc độ trên QL1A', 'Xe 43C-189.24 chạy 78 km/h, vượt ngưỡng 70 km/h', 3, 1, 1,
     v_now - interval '1 day', 16.0712, 108.1650, '43C-189.24', 'Nguyễn Văn Tuấn', v_driver1, v_veh1, v_trip,
     70, 78, 'km/h', true, v_dispatcher, 'Đã nhắc nhở tài xế qua điện thoại.'),
    (gen_random_uuid(), v_now, v_tenant, 'SA-20261215-002', 'ColdChain',
     'Nhiệt độ thùng lạnh vượt ngưỡng', 'Thùng đông lạnh -13.2°C, cao hơn ngưỡng -18°C', 4, 2, 1,
     v_now - interval '5 hours', 16.0829, 108.1346, '43C-225.19', 'Lê Đình Bảo', v_driver2, v_veh3, v_trip,
     -18, -13.2, 'C', true, '', 'Đã yêu cầu kiểm tra dàn lạnh.'),
    (gen_random_uuid(), v_now, v_tenant, 'SA-20261215-003', 'Fatigue',
     'Lái xe liên tục quá 4 giờ', 'Tài xế Nguyễn Văn Tuấn đã lái 4h20, cần nghỉ ngơi', 2, 1, 1,
     v_now - interval '2 hours', 15.3566, 108.7261, '43C-189.24', 'Nguyễn Văn Tuấn', v_driver1, v_veh1, v_trip,
     240, 260, 'phút', false, '', 'Đã lên lịch nghỉ 30 phút tại trạm.');

  -- 3. Tai nạn (AccidentReports)
  INSERT INTO "AccidentReports"
    ("Id","CreatedAtUtc","TenantId","AccidentCode","Address","Description","DriverId","DriverName",
     "LicensePlate","VehicleId","TripId","OccurredAtUtc","Latitude","Longitude","InjuredCount",
     "VehicleDamageAmountVnd","CargoDamageAmountVnd","ThirdPartyDamageAmountVnd","TotalDamageAmountVnd",
     "PhotoUrls","PoliceReportNumber","Status","HandlerUserId","ResolutionNote")
  VALUES
    (gen_random_uuid(), v_now, v_tenant, 'TN-20261210-001',
     'QL1A, km 1020, Phú Bình, Thái Nguyên',
     'Va chạm nhẹ với xe máy khi chuyển làn, không có thương vong', v_driver2, 'Trần Văn Hoàng',
     '43H-012.88', (SELECT "Id" FROM "Vehicles" WHERE "LicensePlate"='43H-012.88' LIMIT 1), v_trip,
     v_now - interval '5 days', 16.10, 108.20, 0, 3500000, 0, 1200000, 4700000,
     'https://vdbus.vn/evidence/accident-20261210-001.jpg', 'Bien ban 447/2026/CSGT', 3,
     v_dispatcher, 'Đã giải quyết bảo hiểm, xe trở lại khai thác.');

  -- 4. Yêu cầu hỗ trợ khẩn cấp (SosRequests)
  INSERT INTO "SosRequests"
    ("Id","CreatedAtUtc","TenantId","DriverId","VehicleId","TripId","Latitude","Longitude",
     "Description","DriverName","LicensePlate","EmergencyType","RequestCode","ResolutionNote",
     "Status","TriggeredAtUtc","AcknowledgedByUserId")
  VALUES
    (gen_random_uuid(), v_now, v_tenant, v_driver1, v_veh1, v_trip, 15.3566, 108.7261,
     'Hết nhiên liệu trên QL24, cách trạm 3 km', 'Nguyễn Văn Tuấn', '43C-189.24', 'FuelOut',
     'SOS-20261215-001', '', 1, v_now, v_dispatcher);

  -- 5. Vi phạm tài xế (DriverViolations)
  INSERT INTO "DriverViolations"
    ("Id","CreatedAtUtc","TenantId","DriverId","DriverName","VehicleId","TripId","Type","Status",
     "Description","OccurredAtUtc","Latitude","Longitude","Points","FineAmountVnd","DeductionAmountVnd","Notes")
  VALUES
    (gen_random_uuid(), v_now, v_tenant, v_driver1, 'Nguyễn Văn Tuấn', v_veh1, v_trip, 1, 1,
     'Vượt tốc độ 78/70 km/h trên QL1A', v_now - interval '1 day', 16.0712, 108.1650,
     5, 800000, 200000, 'Trừ điểm theo quy chế nội bộ.'),
    (gen_random_uuid(), v_now, v_tenant, v_driver2, 'Trần Văn Hoàng', v_veh3, v_trip, 2, 2,
     'Không ghi biên bản bàn giao nhiệt độ thùng lạnh', v_now - interval '2 days', 16.0829, 108.1346,
     3, 300000, 100000, 'Đã nhắc nhở, yêu cầu bổ sung biên bản.');

  -- 6. Hành vi lái xe (DrivingBehaviorEvents)
  INSERT INTO "DrivingBehaviorEvents"
    ("Id","CreatedAtUtc","TenantId","DriverId","VehicleId","TripId","Type","OccurredAtUtc",
     "Latitude","Longitude","LicensePlate","SpeedKph","Threshold","Value","Unit","FineAmountVnd","Notes")
  VALUES
    (gen_random_uuid(), v_now, v_tenant, v_driver1, v_veh1, v_trip, 1, v_now - interval '1 day',
     16.0712, 108.1650, '43C-189.24', 78, 70, 78, 'km/h', 800000, 'Quá tốc.'),
    (gen_random_uuid(), v_now, v_tenant, v_driver1, v_veh1, v_trip, 2, v_now - interval '1 day',
     16.0740, 108.1700, '43C-189.24', 30, 3.5, 4.2, 'm/s2', 500000, 'Phanh gấp.'),
    (gen_random_uuid(), v_now, v_tenant, v_driver2, v_veh3, v_trip, 3, v_now - interval '2 days',
     16.0829, 108.1346, '43C-225.19', 0, 240, 265, 'phút', 300000, 'Lái liên tục quá 4h.');

  -- 7. Quy trình sự cố (IncidentWorkflows) - kiểm tra cột trước nếu lỗi
  -- 8. Tin nhắn thông báo (NotificationMessages)
  INSERT INTO "NotificationMessages"
    ("Id","CreatedAtUtc","TenantId","Title","Body","Category","Channel","Priority",
     "ErrorMessage","Notes","RecipientAddress","RecipientUserId","ReferenceId","ReferenceType","Status")
  VALUES
    (gen_random_uuid(), v_now, v_tenant, 'Cảnh báo nhiệt độ thùng lạnh',
     'Xe 43C-225.19 nhiệt độ -13.2°C, vượt ngưỡng -18°C', 'SafetyAlert', 1, 1,
     '', '', '', v_dispatcher, 'SA-20261215-002', 'SafetyAlert', 1),
    (gen_random_uuid(), v_now, v_tenant, 'SOS từ tài xế',
     'Tài xế Nguyễn Văn Tuấn yêu cầu hỗ trợ trên QL24', 'SosRequest', 1, 1,
     '', '', '', v_dispatcher, 'SOS-20261215-001', 'SosRequest', 1),
    (gen_random_uuid(), v_now, v_tenant, 'Sự cố hàng hóa',
     'Rơi vỡ 6 thùng sữa tại KCN Hòa Khánh, đang chờ đối soát', 'CargoIncident', 1, 2,
     '', '', '', v_dispatcher, 'SC-20261214-001', 'CargoIncident', 1);

  -- 9. Lốp (TireRecords)
  -- 10. Ca làm việc (DriverShifts)
  -- 11. Quyết toán chuyến (TripSettlements)
  -- 12. Phân tích lợi nhuận (ProfitAnalyses)
END $$;
