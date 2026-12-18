-- ============================================================================
-- TransOps Step 5: Automated Seed Count & Referential/Business Integrity Check
-- ============================================================================
\encoding UTF8
SET client_encoding = 'UTF8';

DO $$
DECLARE
  v_branches BIGINT;
  v_users BIGINT;
  v_customers BIGINT;
  v_cust_locs BIGINT;
  v_routes BIGINT;
  v_tariffs BIGINT;
  v_vehicles BIGINT;
  v_drivers BIGINT;
  v_orders BIGINT;
  v_trips BIGINT;
  v_invoices BIGINT;
  v_expenses BIGINT;
  v_maint BIGINT;
  v_incidents BIGINT;
  v_sos BIGINT;
  v_docs BIGINT;
  v_gps BIGINT;
  v_overweight BIGINT;
  v_double_veh BIGINT;
  v_double_drv BIGINT;
  v_invoice_mismatch BIGINT;
  v_negative_money BIGINT;
  v_cross_tenant BIGINT;
BEGIN
  SELECT COUNT(*) INTO v_branches FROM "OrganizationUnits" WHERE NOT "IsDeleted";
  SELECT COUNT(*) INTO v_users FROM "Users" WHERE NOT "IsDeleted";
  SELECT COUNT(*) INTO v_customers FROM "Customers" WHERE NOT "IsDeleted";
  SELECT COUNT(*) INTO v_cust_locs FROM "CustomerLocations" WHERE NOT "IsDeleted";
  SELECT COUNT(*) INTO v_routes FROM "TransportRoutes" WHERE NOT "IsDeleted";
  SELECT COUNT(*) INTO v_tariffs FROM "TariffTiers" WHERE NOT "IsDeleted";
  SELECT COUNT(*) INTO v_vehicles FROM "Vehicles" WHERE NOT "IsDeleted";
  SELECT COUNT(*) INTO v_drivers FROM "Drivers" WHERE NOT "IsDeleted";
  SELECT COUNT(*) INTO v_orders FROM "Orders" WHERE NOT "IsDeleted";
  SELECT COUNT(*) INTO v_trips FROM "Trips" WHERE NOT "IsDeleted";
  SELECT COUNT(*) INTO v_invoices FROM "Invoices" WHERE NOT "IsDeleted";
  SELECT COUNT(*) INTO v_expenses FROM "TripExpenses" WHERE NOT "IsDeleted";
  SELECT COUNT(*) INTO v_maint FROM "MaintenanceOrders" WHERE NOT "IsDeleted";
  SELECT COUNT(*) INTO v_incidents FROM "CargoIncidents" WHERE NOT "IsDeleted";
  SELECT COUNT(*) INTO v_sos FROM "SosRequests" WHERE NOT "IsDeleted";
  SELECT (SELECT COUNT(*) FROM "PodRecords") + (SELECT COUNT(*) FROM "FuelRecords") + (SELECT COUNT(*) FROM "Waybills") INTO v_docs;
  SELECT COUNT(*) INTO v_gps FROM "TelemetryRecords";

  RAISE NOTICE '=== BAO CAO SO LUONG DU LIEU TRANSOPS 24 THANG ===';
  RAISE NOTICE 'Chi nhanh/kho (OrganizationUnits): % (yeu cau >= 8)', v_branches;
  RAISE NOTICE 'Nguoi dung noi bo (Users):        % (yeu cau >= 40)', v_users;
  RAISE NOTICE 'Khach hang (Customers):            % (yeu cau >= 40)', v_customers;
  RAISE NOTICE 'Diem giao nhan (CustomerLocations):% (yeu cau >= 150)', v_cust_locs;
  RAISE NOTICE 'Tuyen duong (TransportRoutes):     % (yeu cau >= 60)', v_routes;
  RAISE NOTICE 'Dong bang gia (TariffTiers):       % (yeu cau >= 400)', v_tariffs;
  RAISE NOTICE 'Phuong tien (Vehicles):            % (yeu cau >= 100)', v_vehicles;
  RAISE NOTICE 'Tai xe (Drivers):                  % (yeu cau >= 130)', v_drivers;
  RAISE NOTICE 'Don hang (Orders):                 % (yeu cau >= 6000)', v_orders;
  RAISE NOTICE 'Chuyen xe (Trips):                 % (yeu cau >= 4000)', v_trips;
  RAISE NOTICE 'Hoa don (Invoices):                % (yeu cau >= 1500)', v_invoices;
  RAISE NOTICE 'Chi phi chuyen (TripExpenses):     % (yeu cau >= 15000)', v_expenses;
  RAISE NOTICE 'Phieu bao duong (Maintenance):     % (yeu cau >= 600)', v_maint;
  RAISE NOTICE 'Su co (CargoIncidents):            % (yeu cau >= 150)', v_incidents;
  RAISE NOTICE 'Su kien SOS (SosRequests):         % (yeu cau >= 30)', v_sos;
  RAISE NOTICE 'Chung tu/phieu (POD+Fuel+Waybill): % (yeu cau >= 15000)', v_docs;
  RAISE NOTICE 'Diem GPS (TelemetryRecords):       % (yeu cau >= 50000)', v_gps;

  -- Check minimum counts
  IF v_branches < 8 OR v_users < 40 OR v_customers < 40 OR v_cust_locs < 150 OR v_routes < 60 OR v_tariffs < 400
     OR v_vehicles < 100 OR v_drivers < 130 OR v_orders < 6000 OR v_trips < 4000 OR v_invoices < 1500
     OR v_expenses < 15000 OR v_maint < 600 OR v_incidents < 150 OR v_sos < 30 OR v_docs < 15000 OR v_gps < 50000 THEN
    RAISE EXCEPTION 'FAIL: Mot hoac nhieu bang chua dat nguong toi thieu theo Step 5!';
  END IF;

  -- Business invariant 1: No order exceeds its assigned vehicle payload
  SELECT COUNT(*) INTO v_overweight
  FROM "Orders" o
  JOIN "Trips" t ON t."Id" = o."TripId"
  JOIN "Vehicles" v ON v."Id" = t."VehicleId"
  WHERE o."TotalWeightKg" > v."MaxPayloadKg";

  -- Business invariant 2: No active/scheduled vehicle double-booking
  SELECT COUNT(*) INTO v_double_veh
  FROM (SELECT "VehicleId" FROM "Trips" WHERE "Status" IN (1, 2) GROUP BY "VehicleId" HAVING COUNT(*) > 1) dv;

  -- Business invariant 3: No active/scheduled driver double-booking
  SELECT COUNT(*) INTO v_double_drv
  FROM (SELECT "DriverId" FROM "Trips" WHERE "Status" IN (1, 2) GROUP BY "DriverId" HAVING COUNT(*) > 1) dd;

  -- Business invariant 4: PaymentTransactions sum matches Invoices PaidAmountVnd
  SELECT CASE WHEN ABS(
    COALESCE((SELECT SUM("AmountVnd") FROM "PaymentTransactions" WHERE NOT "IsDeleted"), 0) -
    COALESCE((SELECT SUM("PaidAmountVnd") FROM "Invoices" WHERE NOT "IsDeleted"), 0)
  ) > 1 THEN 1 ELSE 0 END INTO v_invoice_mismatch;

  -- Business invariant 5: No negative monetary values
  SELECT COUNT(*) INTO v_negative_money
  FROM "Invoices" WHERE "TotalAmountVnd" < 0 OR "PaidAmountVnd" < 0;

  -- Business invariant 6: Zero cross-tenant foreign-key references
  SELECT (
    (SELECT COUNT(*) FROM "Orders" o JOIN "Customers" c ON c."Id" = o."CustomerId" WHERE o."TenantId" <> c."TenantId") +
    (SELECT COUNT(*) FROM "Orders" o JOIN "Trips" t ON t."Id" = o."TripId" WHERE o."TenantId" <> t."TenantId") +
    (SELECT COUNT(*) FROM "Trips" t JOIN "Vehicles" v ON v."Id" = t."VehicleId" WHERE t."TenantId" <> v."TenantId") +
    (SELECT COUNT(*) FROM "Trips" t JOIN "Drivers" d ON d."Id" = t."DriverId" WHERE t."TenantId" <> d."TenantId") +
    (SELECT COUNT(*) FROM "Invoices" i JOIN "Customers" c ON c."Id" = i."CustomerId" WHERE i."TenantId" <> c."TenantId")
  ) INTO v_cross_tenant;

  RAISE NOTICE '=== KIEM TRA TOAN VEN NGHIEP VU ===';
  RAISE NOTICE 'Don vuot tai trong xe: % | Xe chay chong gio: % | Tai xe chay chong gio: % | Lech cong no: % | Tien am: % | Ro ri lien Tenant: %',
    v_overweight, v_double_veh, v_double_drv, v_invoice_mismatch, v_negative_money, v_cross_tenant;

  IF v_overweight > 0 OR v_double_veh > 0 OR v_double_drv > 0 OR v_invoice_mismatch > 0 OR v_negative_money > 0 OR v_cross_tenant > 0 THEN
    RAISE EXCEPTION 'FAIL: Vi pham rang buoc toan ven nghiep vu!';
  END IF;

  RAISE NOTICE 'PASS: Tat ca 17 nguong so luong va 5 rang buoc toan ven deu dat 100%%!';
END $$;
