-- Bo sung du lieu cho cac bang con trong/thieu sau G0-G4.
-- Idempotent: chi xoa theo tenant canonical truoc khi nap lai.
BEGIN;
SET client_encoding = 'UTF8';

DO $$
DECLARE
  v_tenant uuid := 'a4ceaf50-97d3-48b6-9da9-5b1f1a4581b0';
  v_now timestamptz := now();
  v_user text := '20000000-0000-0000-0000-000000000002';
  r record;
BEGIN
  DELETE FROM "DriverViolations" WHERE "TenantId" = v_tenant;
  DELETE FROM "ElectronicSignatures" WHERE "TenantId" = v_tenant;
  DELETE FROM "PackageCodes" WHERE "TenantId" = v_tenant;
  DELETE FROM "PackageItems" WHERE "TenantId" = v_tenant;
  DELETE FROM "ReturnGoods" WHERE "TenantId" = v_tenant;
  DELETE FROM "DeliveryNotes" WHERE "TenantId" = v_tenant;
  DELETE FROM "CodTransactions" WHERE "TenantId" = v_tenant;
  DELETE FROM "RouteStopPlans" WHERE "TenantId" = v_tenant;
  DELETE FROM "Receivables" WHERE "TenantId" = v_tenant;
  DELETE FROM "CashVouchers" WHERE "TenantId" = v_tenant;

  -- 1. Vi pham tai xe (30, lien ket driver/trip that)
  INSERT INTO "DriverViolations"
    ("Id","CreatedAtUtc","TenantId","DeductionAmountVnd","Description","DriverId","DriverName",
     "FineAmountVnd","Latitude","Longitude","Notes","OccurredAtUtc","Points","Status","TripId","Type","VehicleId","Version","IsDeleted")
  SELECT gen_random_uuid(), v_now, v_tenant,
         (ARRAY[0,200000,500000,1000000])[1 + (i % 4)],
         (ARRAY['Chạy quá tốc độ 15 km/h','Không mặc đồng phục','Đỗ xe sai quy định','Quá giờ lái HOS','Không kiểm tra lốp trước chuyến'])[1 + (i % 5)],
         d."Id", d."FullName",
         (ARRAY[0,300000,750000])[1 + (i % 3)],
         16.05 + (i % 10) * 0.02, 108.18 + (i % 10) * 0.02,
         'Biên bản vi phạm được lập tại hiện trường',
         v_now - ((i * 11) || ' days')::interval,
         (ARRAY[0,2,5,8])[1 + (i % 4)],
         CASE WHEN i % 7 = 0 THEN 1 ELSE 3 END,
         t."Id", 1 + (i % 5), v."Id", 1, false
  FROM generate_series(1, 30) AS s(i)
  JOIN "Drivers" d ON d."Id" = md5('transops24:drv:' || (1 + (i % 140)))::uuid
  JOIN "Trips" t ON t."Id" = md5('transops24:trp:' || (i * 95))::uuid
  JOIN "Vehicles" v ON v."Id" = t."VehicleId";

  -- 2. Chu ky so hoa (20, gan POD that)
  INSERT INTO "ElectronicSignatures"
    ("Id","CreatedAtUtc","TenantId","CertificateNumber","PodRecordId","HashSha256","Latitude","Longitude",
     "SignatureData","SignedAtUtc","SignerIdNumber","SignerName","SignerRole","Status","VerifiedAtUtc","VerifiedByUserId","Version","IsDeleted")
  SELECT gen_random_uuid(), v_now, v_tenant,
         'CERT-2026-' || lpad(i::text, 5, '0'),
         p."Id", 'sha256:' || md5('sig:' || i || ':' || p."Id"::text),
         16.06 + (i % 5) * 0.01, 108.20 + (i % 5) * 0.01,
         'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFAAH/q842iQAAAABJRU5ErkJggg==',
         p."TimestampUtc", '0' || (100000000 + i),
         (ARRAY['Nguyễn Văn Hải','Trần Thị Lan','Lê Minh Dũng','Phạm Quốc Cường'])[1 + (i % 4)],
         'Người nhận hàng', 2, p."TimestampUtc" + interval '2 minutes', v_user, 1, false
  FROM generate_series(1, 20) AS s(i)
  JOIN "PodRecords" p ON p."Id" = (SELECT "Id" FROM "PodRecords" WHERE "TenantId" = v_tenant ORDER BY "CreatedAtUtc" OFFSET i - 1 LIMIT 1);

  -- 3. Ma kien hang + chi tiet kien (24)
  INSERT INTO "PackageCodes"
    ("Id","CreatedAtUtc","TenantId","BarcodeFormat","CodeType","CodeValue","IsScanned","OrderId","PackageId",
     "ScanLocation","ScannedAtUtc","ScannedByUserId","WaybillId","Version","IsDeleted")
  SELECT gen_random_uuid(), v_now, v_tenant, 'CODE128', 'Package',
         'PK-2026-' || lpad(i::text, 6, '0'), (i % 3 <> 0), o."Id", NULL,
         CASE WHEN i % 3 <> 0 THEN 'Kho Đà Nẵng' ELSE '' END,
         CASE WHEN i % 3 <> 0 THEN v_now - ((i % 20) || ' hours')::interval ELSE NULL END,
         CASE WHEN i % 3 <> 0 THEN v_user ELSE '' END,
         w."Id", 1, false
  FROM generate_series(1, 24) AS s(i)
  JOIN "Waybills" w ON w."Id" = (SELECT "Id" FROM "Waybills" WHERE "TenantId" = v_tenant ORDER BY "CreatedAtUtc" DESC OFFSET i - 1 LIMIT 1)
  JOIN "Orders" o ON o."Id" = w."OrderId";

  INSERT INTO "PackageItems"
    ("Id","CreatedAtUtc","TenantId","Description","HeightCm","LengthCm","Notes","OrderId","PackageCode",
     "Quantity","Status","VolumeCbm","WaybillId","WeightKg","WidthCm","Version","IsDeleted")
  SELECT gen_random_uuid(), v_now, v_tenant,
         (ARRAY['Thùng hàng điện tử','Kiện thực phẩm đông lạnh','Thùng sữa','Kiện thép cuộn','Hàng tiêu dùng'])[1 + (i % 5)],
         40 + i, 60 + i, 'Đóng gói nguyên vẹn', o."Id", 'PK-2026-' || lpad(i::text, 6, '0'),
         1 + (i % 4), 1, round(((40 + i) * (60 + i) * 40) / 1000000000.0, 3),
         w."Id", 20 + i * 2.5, 40 + i, 1, false
  FROM generate_series(1, 24) AS s(i)
  JOIN "Waybills" w ON w."Id" = (SELECT "Id" FROM "Waybills" WHERE "TenantId" = v_tenant ORDER BY "CreatedAtUtc" DESC OFFSET i - 1 LIMIT 1)
  JOIN "Orders" o ON o."Id" = w."OrderId";

  -- 4. Tra hang (12)
  INSERT INTO "ReturnGoods"
    ("Id","CreatedAtUtc","TenantId","ApprovedAtUtc","ApprovedByUserId","Notes","OrderId","PackageCount",
     "Reason","ReasonCode","ReceivedAtUtc","RefundAmountVnd","RequestedAtUtc","ReturnCode","Status","WaybillId","WeightKg","Version","IsDeleted")
  SELECT gen_random_uuid(), v_now, v_tenant,
         CASE WHEN i % 4 <> 0 THEN v_now - ((i * 3) || ' days')::interval ELSE NULL END,
         CASE WHEN i % 4 <> 0 THEN v_user ELSE '' END,
         'Hàng trả về do khách hàng từ chối nhận',
         o."Id", 1 + (i % 3),
         (ARRAY['Sai mã hàng','Hàng bị hư trong vận chuyển','Khách hủy đơn sau khi giao'])[1 + (i % 3)],
         (ARRAY['WRONG_ITEM','DAMAGED','CANCELLED'])[1 + (i % 3)],
         CASE WHEN i % 4 <> 0 THEN v_now - ((i * 3) || ' days')::interval + interval '1 day' ELSE NULL END,
         CASE WHEN i % 4 <> 0 THEN 500000 * (i % 5) ELSE 0 END,
         v_now - ((i * 4) || ' days')::interval, 'TRA-2026-' || lpad(i::text, 5, '0'),
         CASE WHEN i % 4 = 0 THEN 1 ELSE 3 END,
         w."Id", 20 + i * 3, 1, false
  FROM generate_series(1, 12) AS s(i)
  JOIN "Waybills" w ON w."Id" = (SELECT "Id" FROM "Waybills" WHERE "TenantId" = v_tenant ORDER BY "CreatedAtUtc" DESC OFFSET i - 1 LIMIT 1)
  JOIN "Orders" o ON o."Id" = w."OrderId";

  -- 5. Bien ban giao nhan (30)
  INSERT INTO "DeliveryNotes"
    ("Id","CreatedAtUtc","TenantId","DamagedPackageCount","DiscrepancyReason","MissingPackageCount","NoteCode",
     "Notes","OrderId","PackageCount","ReceiverIdNumber","ReceiverName","ReceiverPhone","SignatureHash",
     "SignedAtUtc","Status","TotalWeightKg","TripId","WaybillId","Version","IsDeleted")
  SELECT gen_random_uuid(), v_now, v_tenant,
         CASE WHEN i % 9 = 0 THEN 1 ELSE 0 END,
         CASE WHEN i % 9 = 0 THEN 'Kiện hàng bị rách bao bì' ELSE '' END,
         CASE WHEN i % 11 = 0 THEN 1 ELSE 0 END,
         'BB-2026-' || lpad(i::text, 5, '0'),
         'Đã đối chiếu số lượng,重量 và tem niêm phong',
         o."Id", 2 + (i % 4), '0' || (100000000 + i),
         (ARRAY['Nguyễn Văn Hải','Trần Thị Lan','Lê Minh Dũng','Võ Hoàng Thắng'])[1 + (i % 4)],
         '090' || lpad((1000000 + i * 4567)::text, 7, '0'),
         'sha256:' || md5('dn:' || i),
         o."DeliveryWindowStartUtc", CASE WHEN i % 11 = 0 THEN 2 ELSE 3 END,
         o."TotalWeightKg", t."Id", w."Id", 1, false
  FROM generate_series(1, 30) AS s(i)
  JOIN "Orders" o ON o."Id" = (SELECT "Id" FROM "Orders" WHERE "TenantId" = v_tenant ORDER BY "CreatedAtUtc" DESC OFFSET i - 1 LIMIT 1)
  JOIN "Trips" t ON t."Id" = COALESCE(o."TripId", (SELECT "Id" FROM "Trips" WHERE "TenantId" = v_tenant ORDER BY "CreatedAtUtc" DESC OFFSET i - 1 LIMIT 1))
  JOIN "Waybills" w ON w."Id" = (SELECT "Id" FROM "Waybills" WHERE "TenantId" = v_tenant ORDER BY "CreatedAtUtc" DESC OFFSET i - 1 LIMIT 1);

  -- 6. COD (18)
  INSERT INTO "CodTransactions"
    ("Id","CreatedAtUtc","TenantId","AmountVnd","CollectedAtUtc","DriverId","FeeAmountVnd","HandedOverAtUtc",
     "HandoverReceiptNumber","Notes","OrderId","ReconciledAtUtc","Status","TransactionCode","TripId","WaybillId","Version","IsDeleted")
  SELECT gen_random_uuid(), v_now, v_tenant,
         2500000 + i * 175000,
         o."DeliveryWindowStartUtc", d."Id", 25000 + (i % 5) * 5000,
         CASE WHEN i % 3 <> 0 THEN v_now - ((i % 15) || ' days')::interval ELSE NULL END,
         CASE WHEN i % 3 <> 0 THEN 'BD-2026-' || lpad(i::text, 5, '0') ELSE '' END,
         'Thu hộ tiền hàng, giao nộp kế toán trong ngày',
         o."Id",
         CASE WHEN i % 3 <> 0 THEN v_now - ((i % 15) || ' days')::interval + interval '3 hours' ELSE NULL END,
         CASE WHEN i % 3 = 0 THEN 1 ELSE 3 END,
         'COD-2026-' || lpad(i::text, 5, '0'),
         t."Id", w."Id", 1, false
  FROM generate_series(1, 18) AS s(i)
  JOIN "Waybills" w ON w."Id" = (SELECT "Id" FROM "Waybills" WHERE "TenantId" = v_tenant ORDER BY "CreatedAtUtc" DESC OFFSET i - 1 LIMIT 1)
  JOIN "Orders" o ON o."Id" = w."OrderId"
  JOIN "Trips" t ON t."Id" = (SELECT "Id" FROM "Trips" WHERE "TenantId" = v_tenant AND "DriverId" IS NOT NULL ORDER BY "CreatedAtUtc" DESC OFFSET i - 1 LIMIT 1)
  JOIN "Drivers" d ON d."Id" = t."DriverId";

  -- 7. Ke hoach dung xe / lich dung (50)
  INSERT INTO "RouteStopPlans"
    ("Id","TenantId","TripId","SequenceOrder","StopType","Address","Latitude","Longitude",
     "WindowStartUtc","WindowEndUtc","EstimatedArrivalUtc","DistanceKmFromPrevious","EstimatedFuelLitre",
     "IsViableWithRegulations","RegulationNote","CreatedAtUtc","Version","IsDeleted")
  SELECT gen_random_uuid(), v_tenant, t."Id", k,
         CASE WHEN k = 1 THEN 'Pickup' WHEN k = 4 THEN 'Delivery' ELSE 'Transit' END,
         (ARRAY['KCN Hòa Khánh, Đà Nẵng','Quốc lộ 1A, Quảng Ngãi','Trạm dừng nghỉ Dung Quất','KCN Điện Nam, Quảng Nam','Đà Nẵng'])[k],
         15.7 + k * 0.12, 108.1 + k * 0.14,
         t."StartTimeUtc" + ((k - 1) * 3 || ' hours')::interval,
         t."StartTimeUtc" + (k * 3 || ' hours')::interval,
         t."StartTimeUtc" + ((k - 1) * 3 || ' hours')::interval + interval '15 minutes',
         35 + k * 42, 12 + k * 8, true, 'Phù hợp quy định thời gian lái HOS',
         v_now, 1, false
  FROM generate_series(1, 10) AS s(i)
  JOIN "Trips" t ON t."Id" = (SELECT "Id" FROM "Trips" WHERE "TenantId" = v_tenant ORDER BY "CreatedAtUtc" DESC OFFSET i - 1 LIMIT 1)
  CROSS JOIN generate_series(1, 5) AS p(k);

  -- 8. Cong no phai thu (40, mot so da thanh toan mot phan)
  INSERT INTO "Receivables"
    ("Id","CreatedAtUtc","TenantId","AmountVnd","CustomerId","CustomerName","DueDateUtc","InterestAmountVnd",
     "InvoiceCode","InvoiceId","Notes","OutstandingAmountVnd","OverdueDays","PaidAmountVnd","Status","Version","IsDeleted")
  SELECT gen_random_uuid(), v_now, v_tenant, inv."TotalAmountVnd", inv."CustomerId", c."Name",
         inv."DueDateUtc" + interval '30 days',
         CASE WHEN i % 6 = 0 THEN inv."TotalAmountVnd" * 0.015 ELSE 0 END,
         inv."InvoiceCode", inv."Id",
         'Công nợ phát sinh từ hóa đơn cước vận chuyển',
         CASE WHEN i % 4 = 0 THEN inv."TotalAmountVnd" * 0.4 ELSE inv."TotalAmountVnd" END,
         CASE WHEN i % 6 = 0 THEN 12 ELSE 0 END,
         CASE WHEN i % 4 = 0 THEN inv."TotalAmountVnd" * 0.6 ELSE 0 END,
         CASE WHEN i % 4 = 0 THEN 2 WHEN i % 6 = 0 THEN 4 ELSE 1 END, 1, false
  FROM generate_series(1, 40) AS s(i)
  JOIN "Invoices" inv ON inv."Id" = (SELECT "Id" FROM "Invoices" WHERE "TenantId" = v_tenant ORDER BY "CreatedAtUtc" DESC OFFSET i - 1 LIMIT 1)
  JOIN "Customers" c ON c."Id" = inv."CustomerId";

  -- 9. Phieu thu/chi (30)
  INSERT INTO "CashVouchers"
    ("Id","CreatedAtUtc","TenantId","AmountVnd","CreatedByUserId","CustomerId","CustomerName","PartnerName","Description","Notes",
     "PaymentMethod","PostedAtUtc","ReferenceNumber","Status","Type","VoucherCode","VoucherDateUtc","Version","IsDeleted")
  SELECT gen_random_uuid(), v_now, v_tenant,
         1500000 + i * 95000, v_user, inv."CustomerId", c."Name", '',
         CASE WHEN i % 3 = 0 THEN 'Chi tiền nhiên liệu & phí đường bộ' ELSE 'Thu tiền cước vận chuyển' END,
         'Đã đối soát với hóa đơn ' || inv."InvoiceCode",
         CASE WHEN i % 3 = 0 THEN 'Transfer' ELSE 'VietQR' END,
         CASE WHEN i % 5 <> 0 THEN inv."CreatedAtUtc" + interval '2 days' ELSE NULL END,
         'PTC-2026-' || lpad(i::text, 5, '0'),
         CASE WHEN i % 5 = 0 THEN 1 ELSE 2 END,
         CASE WHEN i % 3 = 0 THEN 2 ELSE 1 END,
         CASE WHEN i % 3 = 0 THEN 'PC-2026-' || lpad(i::text, 5, '0') ELSE 'PT-2026-' || lpad(i::text, 5, '0') END,
         inv."CreatedAtUtc" + interval '1 day', 1, false
  FROM generate_series(1, 30) AS s(i)
  JOIN "Invoices" inv ON inv."Id" = (SELECT "Id" FROM "Invoices" WHERE "TenantId" = v_tenant ORDER BY "CreatedAtUtc" DESC OFFSET i - 1 LIMIT 1)
  JOIN "Customers" c ON c."Id" = inv."CustomerId";
END $$;COMMIT;
