-- Bo sung du lieu cho cac module CRM / Ke toan / Nhan su nang cap.
-- Idempotent theo tenant canonical.
BEGIN;
SET client_encoding = 'UTF8';

-- Dam bao admin dang o tenant chuan de API/UI thay du lieu da seed.
UPDATE "Users" SET "TenantId" = 'a4ceaf50-97d3-48b6-9da9-5b1f1a4581b0'
WHERE "Email" = 'admin@vdbus.vn';

UPDATE "Customers" SET "CreditStatus" = 'Normal'
WHERE "TenantId" = 'a4ceaf50-97d3-48b6-9da9-5b1f1a4581b0'
  AND ("CreditStatus" IS NULL OR "CreditStatus" = '');

DO $$
DECLARE
  v_tenant uuid := 'a4ceaf50-97d3-48b6-9da9-5b1f1a4581b0';
  v_user text := 'accountant1@vdbus.vn';
  v_now timestamptz := now();
  r record;
BEGIN
  -- Xoa du lieu cu cua chinh cac bang nay (khong dong den bang khac)
  DELETE FROM "JournalLines" WHERE "TenantId" = v_tenant;
  DELETE FROM "JournalEntries" WHERE "TenantId" = v_tenant;
  DELETE FROM "AccountingPeriods" WHERE "TenantId" = v_tenant;
  DELETE FROM "ChartOfAccounts" WHERE "TenantId" = v_tenant;
  DELETE FROM "CustomerContactHistories" WHERE "TenantId" = v_tenant;
  DELETE FROM "CustomerCreditReviews" WHERE "TenantId" = v_tenant;
  DELETE FROM "DriverContracts" WHERE "TenantId" = v_tenant;
  DELETE FROM "DriverDocuments" WHERE "TenantId" = v_tenant;
  DELETE FROM "DriverLeaveRequests" WHERE "TenantId" = v_tenant;
  DELETE FROM "ShiftSwapRequests" WHERE "TenantId" = v_tenant;
  DELETE FROM "AttendancePeriods" WHERE "TenantId" = v_tenant;
  DELETE FROM "ShiftSwapRequests" WHERE "TenantId" = v_tenant;
  DELETE FROM "DriverShifts" WHERE "TenantId" = v_tenant AND "VehicleId" IS NULL AND "VehicleLicensePlate" = '';

  -- 1. Ky ke toan 24 thang gan nhat
  INSERT INTO "AccountingPeriods"
    ("Id","CreatedAtUtc","TenantId","PeriodCode","StartDateUtc","EndDateUtc","IsClosed","ClosedAtUtc","ClosedBy","Notes","Version","IsDeleted")
  SELECT gen_random_uuid(), v_now, v_tenant, to_char(d, 'YYYY-MM'), d, (d + interval '1 month' - interval '1 day'),
         (d < date_trunc('month', v_now)),
         CASE WHEN d < date_trunc('month', v_now) THEN d + interval '1 month' - interval '1 day' ELSE NULL END,
         CASE WHEN d < date_trunc('month', v_now) THEN v_user ELSE NULL END,
         CASE WHEN d < date_trunc('month', v_now) THEN 'Da khoa cuoi thang' ELSE 'Dang mo' END, 1, false
  FROM generate_series(date_trunc('month', v_now) - interval '23 months', date_trunc('month', v_now), interval '1 month') AS g(d);

  -- 2. Danh muc tai khoan
  INSERT INTO "ChartOfAccounts"
    ("Id","CreatedAtUtc","TenantId","AccountCode","AccountName","AccountType","ParentCode","IsActive","Version","IsDeleted")
  VALUES
    (gen_random_uuid(), v_now, v_tenant, '1111', 'Tiền mặt', 'Asset', NULL, true, 1, false),
    (gen_random_uuid(), v_now, v_tenant, '1121', 'Tiền gửi ngân hàng', 'Asset', NULL, true, 1, false),
    (gen_random_uuid(), v_now, v_tenant, '131', 'Phải thu khách hàng', 'Asset', NULL, true, 1, false),
    (gen_random_uuid(), v_now, v_tenant, '331', 'Phải trả người bán', 'Liability', NULL, true, 1, false),
    (gen_random_uuid(), v_now, v_tenant, '511', 'Doanh thu bán hàng & dịch vụ', 'Revenue', NULL, true, 1, false),
    (gen_random_uuid(), v_now, v_tenant, '521', 'Chi phí bán hàng', 'Expense', NULL, true, 1, false),
    (gen_random_uuid(), v_now, v_tenant, '641', 'Chi phí quản lý doanh nghiệp', 'Expense', NULL, true, 1, false),
    (gen_random_uuid(), v_now, v_tenant, '3331', 'Thuế GTGT đầu ra', 'Liability', NULL, true, 1, false),
    (gen_random_uuid(), v_now, v_tenant, '334', 'Phải trả người lao động', 'Liability', NULL, true, 1, false),
    (gen_random_uuid(), v_now, v_tenant, '241', 'Tài sản cố định', 'Asset', NULL, true, 1, false);

  -- 3. Nhat ky chung tu (mo ky hien tai, moi ky 8 but toan)
  INSERT INTO "JournalEntries"
    ("Id","CreatedAtUtc","TenantId","JournalNumber","PeriodCode","PostingDateUtc","Description","SourceType","SourceId","Status","CreatedByUserId","Version","IsDeleted")
  SELECT gen_random_uuid(), v_now, v_tenant,
         'PT-' || replace(p."PeriodCode", '-', '') || '-' || lpad(k::text, 4, '0'),
         p."PeriodCode", p."StartDateUtc" + ((k - 1) || ' days')::interval,
         (ARRAY['Thu cước vận chuyển','Chi nhiên liệu xe','Chi lương tài xế','Chi phí BOT đường bộ','Thu thanh toán hóa đơn','Chi bảo dưỡng xe','Chi thuê ngoài','Kết chuyển doanh thu'])[k],
         CASE WHEN k % 2 = 0 THEN 'Voucher' ELSE 'Invoice' END, NULL, 'Posted', v_user, 1, false
  FROM "AccountingPeriods" p
  CROSS JOIN generate_series(1, 8) AS s(k)
  WHERE p."TenantId" = v_tenant AND NOT p."IsClosed";

  -- 4. Dong but toan kep (moi entry 2 dong, tong no = tong co)
  INSERT INTO "JournalLines"
    ("Id","CreatedAtUtc","TenantId","JournalEntryId","AccountCode","AccountName","DebitAmountVnd","CreditAmountVnd","Description","CustomerId","PartnerId","Version","IsDeleted")
  SELECT gen_random_uuid(), v_now, v_tenant, j."Id",
         CASE WHEN k = 1 THEN '1121' ELSE '511' END,
         CASE WHEN k = 1 THEN 'Tiền gửi ngân hàng' ELSE 'Doanh thu bán hàng & dịch vụ' END,
         CASE WHEN k = 1 THEN 5000000 + (row_number() OVER (ORDER BY j."Id")) * 125000 ELSE 0 END,
         CASE WHEN k = 2 THEN 5000000 + (row_number() OVER (ORDER BY j."Id")) * 125000 ELSE 0 END,
         CASE WHEN k = 1 THEN 'Nợ ' || j."Description" ELSE 'Có ' || j."Description" END,
         NULL, NULL, 1, false
  FROM "JournalEntries" j CROSS JOIN generate_series(1, 2) AS s(k)
  WHERE j."TenantId" = v_tenant;

  -- 5. Lich su lien he khach hang (3 lien he / khach, 30 khach dau)
  INSERT INTO "CustomerContactHistories"
    ("Id","CreatedAtUtc","TenantId","CustomerId","ContactName","ContactTitle","PhoneNumber","Email","Channel","Subject","Content","ContactedAtUtc","FollowUpAtUtc","IsCompleted","CompletedAtUtc","CompletedBy","Outcome","CreatedByUserId","Version","IsDeleted")
  SELECT gen_random_uuid(), v_now, v_tenant, c."Id", c."ContactPerson", 'Kế toán/Kinh doanh', c."PhoneNumber", c."Email",
         (ARRAY['Phone','Email','Meeting','Zalo'])[k],
         (ARRAY['Chốt bảng giá cước','Nhắc thanh toán hóa đơn','Khảo sát nhu cầu vận chuyển'])[k],
         'Đã trao đổi nội dung với khách hàng, thống nhất phương án xử lý.',
         v_now - ((k * 9) || ' days')::interval,
         CASE WHEN k = 2 THEN v_now + interval '3 days' ELSE NULL END,
         (k <> 2),
         CASE WHEN k <> 2 THEN v_now - ((k * 9) || ' days')::interval + interval '1 day' ELSE NULL END,
         CASE WHEN k <> 2 THEN v_user ELSE NULL END,
         CASE WHEN k <> 2 THEN 'Đã xử lý' ELSE '' END, v_user, 1, false
  FROM (SELECT "Id", "ContactPerson", "PhoneNumber", "Email" FROM "Customers"
        WHERE "TenantId" = v_tenant AND NOT "IsDeleted" ORDER BY "CreatedAtUtc") c
  CROSS JOIN generate_series(1, 3) AS s(k);

  -- 6. Phieu xet duyet han muc (1/khach, 20 khach dau)
  INSERT INTO "CustomerCreditReviews"
    ("Id","CreatedAtUtc","TenantId","CustomerId","RequestedAmountVnd","CurrentLimitVnd","ProposedLimitVnd","PaymentTermDays","Decision","ReviewerName","ApprovedBy","Reason","Notes","ReviewedAtUtc","Version","IsDeleted")
  SELECT gen_random_uuid(), v_now, v_tenant, c."Id",
         c."CreditLimitVnd" * 2, c."CreditLimitVnd", c."CreditLimitVnd" * (1 + (k % 3) * 0.25), 30 + k,
         CASE WHEN k % 4 = 0 THEN 'Pending' ELSE 'Approved' END,
         'Kế toán VDBus', CASE WHEN k % 4 = 0 THEN '' ELSE v_user END,
         'Khách hàng có lịch sử thanh toán ổn định', 'Đề xuất tăng hạn mức phục vụ mùa cao điểm',
         v_now - ((k * 11) || ' days')::interval, 1, false
  FROM (SELECT "Id", "CreditLimitVnd" FROM "Customers"
        WHERE "TenantId" = v_tenant AND NOT "IsDeleted" ORDER BY "CreatedAtUtc") c
  CROSS JOIN generate_series(1, 1) AS s(k);

  -- 7. Hop dong lao dong (1/tai xe, 40 tai xe dau)
  INSERT INTO "DriverContracts"
    ("Id","CreatedAtUtc","TenantId","DriverId","ContractNumber","ContractType","StartDateUtc","EndDateUtc","BaseSalaryVnd","Position","Status","Notes","Version","IsDeleted")
  SELECT gen_random_uuid(), v_now, v_tenant, d."Id",
         'HDLD-2026-' || lpad(k::text, 5, '0'),
         CASE WHEN k % 5 = 0 THEN 'FixedTerm' ELSE 'Permanent' END,
         COALESCE(d."HireDateUtc", v_now - interval '1 year'), CASE WHEN k % 5 = 0 THEN COALESCE(d."HireDateUtc", v_now - interval '1 year') + interval '12 months' ELSE NULL END,
         8500000 + (k % 6) * 750000, 'Driver', 'Active', 'Hợp đồng lao động chính thức', 1, false
  FROM (SELECT "Id", "HireDateUtc" FROM "Drivers"
        WHERE "TenantId" = v_tenant AND NOT "IsDeleted" ORDER BY "CreatedAtUtc") d
  CROSS JOIN generate_series(1, 1) AS s(k);
  -- cap so hop dong khong trung
  UPDATE "DriverContracts" c SET "ContractNumber" = 'HDLD-2026-' || lpad(n::text, 5, '0')
  FROM (SELECT "Id", row_number() OVER (ORDER BY "CreatedAtUtc") n FROM "DriverContracts" WHERE "TenantId" = v_tenant) x
  WHERE c."Id" = x."Id";

  -- 8. Giay to tai xe (4 loai/tai xe, 60 tai xe dau)
  INSERT INTO "DriverDocuments"
    ("Id","CreatedAtUtc","TenantId","DriverId","DocumentType","DocumentNumber","IssuedBy","IssuedDateUtc","ExpiryDateUtc","FileUrl","Status","Notes","Version","IsDeleted")
  SELECT gen_random_uuid(), v_now, v_tenant, d."Id",
         (ARRAY['IdentityCard','License','Health','Training'])[k],
         (ARRAY['CCCD','GPLX','SK','ATGT'])[k] || '-2026-' || substring(lpad(d."Id"::text, 6, '0'), 1, 6),
         (ARRAY['Cục trưởng Công an','Sở Giao thông','Bệnh viện Đa khoa','Trung tâm tập huấn'])[k],
         v_now - interval '2 years',
         v_now + ((k - 2) * 45 || ' days')::interval,
         NULL,
         CASE WHEN k = 2 THEN 'Expiring' ELSE 'Valid' END,
         'Giấy tờ tài xế định kỳ', 1, false
  FROM (SELECT "Id" FROM "Drivers" WHERE "TenantId" = v_tenant AND NOT "IsDeleted" ORDER BY "CreatedAtUtc") d
  CROSS JOIN generate_series(1, 4) AS s(k);

  -- 9. Nghi phep (2/tai xe, 30 tai xe dau)
  INSERT INTO "DriverLeaveRequests"
    ("Id","CreatedAtUtc","TenantId","DriverId","LeaveType","StartDateUtc","EndDateUtc","RequestedDays","Reason","Status","ApprovedBy","ApprovedAtUtc","Version","IsDeleted")
  SELECT gen_random_uuid(), v_now, v_tenant, d."Id",
         CASE WHEN k = 1 THEN 'Annual' ELSE 'Sick' END,
         v_now + ((k * 13) || ' days')::interval,
         v_now + ((k * 13 + 2) || ' days')::interval,
         3, CASE WHEN k = 1 THEN 'Nghỉ phép năm' ELSE 'Khám sức khỏe định kỳ' END,
         CASE WHEN k = 1 THEN 'Approved' ELSE 'Pending' END,
         CASE WHEN k = 1 THEN v_user ELSE NULL END,
         CASE WHEN k = 1 THEN v_now - interval '2 days' ELSE NULL END, 1, false
  FROM (SELECT "Id" FROM "Drivers" WHERE "TenantId" = v_tenant AND NOT "IsDeleted" ORDER BY "CreatedAtUtc") d
  CROSS JOIN generate_series(1, 2) AS s(k);

  -- 10. Tao ca lam viec mau va yeu cau doi ca
  INSERT INTO "DriverShifts"
    ("Id","CreatedAtUtc","TenantId","DriverId","DriverName","ShiftStartUtc","ShiftEndUtc","ShiftType","Status","VehicleId","VehicleLicensePlate","Notes","Version","IsDeleted")
  SELECT gen_random_uuid(), v_now, v_tenant, d."Id", d."FullName",
         v_now + ((k * 2 - 2) || ' days')::interval + interval '7 hours',
         v_now + ((k * 2 - 2) || ' days')::interval + interval '15 hours',
         CASE WHEN k % 2 = 0 THEN 'Afternoon' ELSE 'Morning' END, 'Scheduled', NULL, '', '', 1, false
  FROM (SELECT "Id", COALESCE("FullName", 'Tài xế') AS "FullName" FROM "Drivers" WHERE "TenantId" = v_tenant AND NOT "IsDeleted" ORDER BY "CreatedAtUtc" LIMIT 20) d
  CROSS JOIN generate_series(1, 2) AS s(k);

  INSERT INTO "ShiftSwapRequests"
    ("Id","CreatedAtUtc","TenantId","FromDriverId","ToDriverId","FromShiftId","ToShiftId","Reason","Status","ApprovedBy","ApprovedAtUtc","Version","IsDeleted")
  SELECT gen_random_uuid(), v_now, v_tenant, s1."DriverId", s2."DriverId", s1."Id", s2."Id",
         'Đổi ca do lịch cá nhân', CASE WHEN s1.n % 3 = 0 THEN 'Pending' ELSE 'Approved' END,
         CASE WHEN s1.n % 3 = 0 THEN NULL ELSE v_user END,
         CASE WHEN s1.n % 3 = 0 THEN NULL ELSE v_now - interval '1 day' END, 1, false
  FROM (
    SELECT "Id", "DriverId", row_number() OVER (ORDER BY "DriverId", "ShiftStartUtc") n
    FROM "DriverShifts"
    WHERE "TenantId" = v_tenant AND NOT "IsDeleted" AND "CreatedAtUtc" >= v_now - interval '1 minute'
  ) s1
  JOIN (
    SELECT "Id", "DriverId", row_number() OVER (ORDER BY "DriverId", "ShiftStartUtc") n
    FROM "DriverShifts"
    WHERE "TenantId" = v_tenant AND NOT "IsDeleted" AND "CreatedAtUtc" >= v_now - interval '1 minute'
  ) s2 ON s2.n = s1.n + 20 AND s2."DriverId" <> s1."DriverId"
  CROSS JOIN generate_series(1, 1) AS s(k)
  WHERE s1.n % 2 = 1 AND s1.n <= 20;

  -- 11. Ky cham cong da khoa thang truoc
  INSERT INTO "AttendancePeriods"
    ("Id","CreatedAtUtc","TenantId","PeriodCode","IsLocked","LockedAtUtc","LockedBy","Version","IsDeleted")
  SELECT gen_random_uuid(), v_now, v_tenant, p."PeriodCode", true, p."ClosedAtUtc", v_user, 1, false
  FROM "AccountingPeriods" p WHERE p."TenantId" = v_tenant AND p."IsClosed" ORDER BY p."PeriodCode" DESC LIMIT 3;
END $$;
COMMIT;
