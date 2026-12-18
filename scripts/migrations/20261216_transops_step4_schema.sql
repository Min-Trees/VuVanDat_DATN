-- ============================================================================
-- TransOps Step 4 Idempotent Schema Migration (PostgreSQL)
-- Synchronized with VDBus.Domain entities + ApplicationDbContext + BaseEntity
-- ============================================================================

-- 1. Core Order extensions
ALTER TABLE "Orders" ADD COLUMN IF NOT EXISTS "CustomerReferenceCode" TEXT NULL;
ALTER TABLE "Orders" ADD COLUMN IF NOT EXISTS "ServiceType" TEXT NOT NULL DEFAULT 'FTL';
ALTER TABLE "Orders" ADD COLUMN IF NOT EXISTS "CargoType" TEXT NOT NULL DEFAULT 'General';
ALTER TABLE "Orders" ADD COLUMN IF NOT EXISTS "BranchId" UUID NULL;
ALTER TABLE "Orders" ADD COLUMN IF NOT EXISTS "ContractId" UUID NULL;
ALTER TABLE "Orders" ADD COLUMN IF NOT EXISTS "PackageCount" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "Orders" ADD COLUMN IF NOT EXISTS "DeclaredValueVnd" NUMERIC(18,2) NOT NULL DEFAULT 0;
ALTER TABLE "Orders" ADD COLUMN IF NOT EXISTS "InsuranceAmountVnd" NUMERIC(18,2) NOT NULL DEFAULT 0;
ALTER TABLE "Orders" ADD COLUMN IF NOT EXISTS "CodAmountVnd" NUMERIC(18,2) NOT NULL DEFAULT 0;
ALTER TABLE "Orders" ADD COLUMN IF NOT EXISTS "WaitingSurchargeVnd" NUMERIC(18,2) NOT NULL DEFAULT 0;
ALTER TABLE "Orders" ADD COLUMN IF NOT EXISTS "LoadingSurchargeVnd" NUMERIC(18,2) NOT NULL DEFAULT 0;
ALTER TABLE "Orders" ADD COLUMN IF NOT EXISTS "TollSurchargeVnd" NUMERIC(18,2) NOT NULL DEFAULT 0;
ALTER TABLE "Orders" ADD COLUMN IF NOT EXISTS "SpecialInstructions" TEXT NOT NULL DEFAULT '';

-- 2. Core Trip extensions
ALTER TABLE "Trips" ADD COLUMN IF NOT EXISTS "CoDriverId" UUID NULL;
ALTER TABLE "Trips" ADD COLUMN IF NOT EXISTS "TrailerId" UUID NULL;
ALTER TABLE "Trips" ADD COLUMN IF NOT EXISTS "BranchId" UUID NULL;
ALTER TABLE "Trips" ADD COLUMN IF NOT EXISTS "EtaUtc" TIMESTAMPTZ NULL;
ALTER TABLE "Trips" ADD COLUMN IF NOT EXISTS "ActualDistanceKm" NUMERIC(10,2) NOT NULL DEFAULT 0;
ALTER TABLE "Trips" ADD COLUMN IF NOT EXISTS "BudgetedCostVnd" NUMERIC(18,2) NOT NULL DEFAULT 0;
ALTER TABLE "Trips" ADD COLUMN IF NOT EXISTS "ActualCostVnd" NUMERIC(18,2) NOT NULL DEFAULT 0;
ALTER TABLE "Trips" ADD COLUMN IF NOT EXISTS "DelayReason" TEXT NULL;

-- 3. Core Vehicle extensions
ALTER TABLE "Vehicles" ADD COLUMN IF NOT EXISTS "BranchId" UUID NULL;
ALTER TABLE "Vehicles" ADD COLUMN IF NOT EXISTS "ChassisNumber" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Vehicles" ADD COLUMN IF NOT EXISTS "EngineNumber" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Vehicles" ADD COLUMN IF NOT EXISTS "FuelType" TEXT NOT NULL DEFAULT 'Diesel';
ALTER TABLE "Vehicles" ADD COLUMN IF NOT EXISTS "OwnershipType" TEXT NOT NULL DEFAULT 'CompanyOwned';
ALTER TABLE "Vehicles" ADD COLUMN IF NOT EXISTS "GpsDeviceImei" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Vehicles" ADD COLUMN IF NOT EXISTS "CurrentOdometerKm" NUMERIC(12,2) NOT NULL DEFAULT 0;
ALTER TABLE "Vehicles" ADD COLUMN IF NOT EXISTS "CurrentFuelPct" NUMERIC(5,2) NOT NULL DEFAULT 75;
ALTER TABLE "Vehicles" ADD COLUMN IF NOT EXISTS "NextMaintenanceKm" NUMERIC(12,2) NOT NULL DEFAULT 10000;
ALTER TABLE "Vehicles" ADD COLUMN IF NOT EXISTS "NextMaintenanceDateUtc" TIMESTAMPTZ NULL;
ALTER TABLE "Vehicles" ADD COLUMN IF NOT EXISTS "InspectionExpiryDate" TIMESTAMPTZ NULL;
ALTER TABLE "Vehicles" ADD COLUMN IF NOT EXISTS "LiabilityInsuranceExpiryDate" TIMESTAMPTZ NULL;
ALTER TABLE "Vehicles" ADD COLUMN IF NOT EXISTS "CargoInsuranceExpiryDate" TIMESTAMPTZ NULL;
ALTER TABLE "Vehicles" ADD COLUMN IF NOT EXISTS "TransportBadgeExpiryDate" TIMESTAMPTZ NULL;

-- 4. Core Driver extensions
ALTER TABLE "Drivers" ADD COLUMN IF NOT EXISTS "BranchId" UUID NULL;
ALTER TABLE "Drivers" ADD COLUMN IF NOT EXISTS "EmployeeCode" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Drivers" ADD COLUMN IF NOT EXISTS "NationalIdNumber" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Drivers" ADD COLUMN IF NOT EXISTS "HealthCertificateExpiryDate" TIMESTAMPTZ NULL;
ALTER TABLE "Drivers" ADD COLUMN IF NOT EXISTS "HireDateUtc" TIMESTAMPTZ NULL;
ALTER TABLE "Drivers" ADD COLUMN IF NOT EXISTS "ContractType" TEXT NOT NULL DEFAULT 'Permanent';
ALTER TABLE "Drivers" ADD COLUMN IF NOT EXISTS "MaxContinuousMinutes" INTEGER NOT NULL DEFAULT 240;
ALTER TABLE "Drivers" ADD COLUMN IF NOT EXISTS "MaxDailyMinutes" INTEGER NOT NULL DEFAULT 600;
ALTER TABLE "Drivers" ADD COLUMN IF NOT EXISTS "PerformanceScore" NUMERIC(5,2) NOT NULL DEFAULT 95;
ALTER TABLE "Drivers" ADD COLUMN IF NOT EXISTS "ViolationCount" INTEGER NOT NULL DEFAULT 0;

-- 5. Core Customer / Invoice / Fuel / Maintenance / Telemetry extensions
ALTER TABLE "Customers" ADD COLUMN IF NOT EXISTS "BranchId" UUID NULL;
ALTER TABLE "Customers" ADD COLUMN IF NOT EXISTS "SalesOwnerId" UUID NULL;

ALTER TABLE "Invoices" ADD COLUMN IF NOT EXISTS "InvoiceSeries" TEXT NOT NULL DEFAULT '1C26TVB';
ALTER TABLE "Invoices" ADD COLUMN IF NOT EXISTS "InvoiceNumber" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Invoices" ADD COLUMN IF NOT EXISTS "EInvoiceLookupCode" TEXT NULL;
ALTER TABLE "Invoices" ADD COLUMN IF NOT EXISTS "PaidAmountVnd" NUMERIC(18,2) NOT NULL DEFAULT 0;

ALTER TABLE "FuelRecords" ADD COLUMN IF NOT EXISTS "ApprovalStatus" TEXT NOT NULL DEFAULT 'Pending';
ALTER TABLE "FuelRecords" ADD COLUMN IF NOT EXISTS "ApprovedBy" TEXT NULL;
ALTER TABLE "FuelRecords" ADD COLUMN IF NOT EXISTS "ApprovedAtUtc" TIMESTAMPTZ NULL;

ALTER TABLE "MaintenanceOrders" ADD COLUMN IF NOT EXISTS "BranchId" UUID NULL;
ALTER TABLE "MaintenanceOrders" ADD COLUMN IF NOT EXISTS "ApprovalStatus" TEXT NOT NULL DEFAULT 'Approved';
ALTER TABLE "MaintenanceOrders" ADD COLUMN IF NOT EXISTS "VendorPhone" TEXT NOT NULL DEFAULT '';

ALTER TABLE "TelemetryRecords" ADD COLUMN IF NOT EXISTS "AccuracyMeters" DOUBLE PRECISION NULL;
ALTER TABLE "TelemetryRecords" ADD COLUMN IF NOT EXISTS "BatteryPercent" INTEGER NULL;
ALTER TABLE "TelemetryRecords" ADD COLUMN IF NOT EXISTS "NetworkStatus" TEXT NULL;

-- 6. New TransOps Domain Tables
CREATE TABLE IF NOT EXISTS "CustomerLocations" (
  "Id" UUID PRIMARY KEY,
  "TenantId" UUID NOT NULL,
  "CustomerId" UUID NOT NULL,
  "Name" TEXT NOT NULL DEFAULT '',
  "Address" TEXT NOT NULL DEFAULT '',
  "Latitude" DOUBLE PRECISION NOT NULL DEFAULT 0,
  "Longitude" DOUBLE PRECISION NOT NULL DEFAULT 0,
  "ContactName" TEXT NOT NULL DEFAULT '',
  "ContactPhone" TEXT NOT NULL DEFAULT '',
  "LocationType" TEXT NOT NULL DEFAULT 'Warehouse',
  "CreatedAtUtc" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "CreatedBy" TEXT NULL,
  "UpdatedAtUtc" TIMESTAMPTZ NULL,
  "UpdatedBy" TEXT NULL,
  "Version" INTEGER NOT NULL DEFAULT 1,
  "IsDeleted" BOOLEAN NOT NULL DEFAULT FALSE,
  "DeletedAtUtc" TIMESTAMPTZ NULL,
  "DeletedBy" TEXT NULL
);

-- 7. Ensure BaseEntity columns (Version, IsDeleted, CreatedBy, UpdatedBy, DeletedAtUtc, DeletedBy) exist on all legacy tables
DO $$
DECLARE
  r RECORD;
BEGIN
  FOR r IN
    SELECT DISTINCT table_name
    FROM information_schema.columns
    WHERE table_schema = 'public' AND column_name = 'CreatedAtUtc'
  LOOP
    EXECUTE format('ALTER TABLE %I ADD COLUMN IF NOT EXISTS "CreatedBy" TEXT NULL', r.table_name);
    EXECUTE format('ALTER TABLE %I ADD COLUMN IF NOT EXISTS "UpdatedBy" TEXT NULL', r.table_name);
    EXECUTE format('ALTER TABLE %I ADD COLUMN IF NOT EXISTS "Version" INTEGER NOT NULL DEFAULT 1', r.table_name);
    EXECUTE format('ALTER TABLE %I ADD COLUMN IF NOT EXISTS "IsDeleted" BOOLEAN NOT NULL DEFAULT FALSE', r.table_name);
    EXECUTE format('ALTER TABLE %I ADD COLUMN IF NOT EXISTS "DeletedAtUtc" TIMESTAMPTZ NULL', r.table_name);
    EXECUTE format('ALTER TABLE %I ADD COLUMN IF NOT EXISTS "DeletedBy" TEXT NULL', r.table_name);
  END LOOP;
END $$;

CREATE TABLE IF NOT EXISTS "TransportRoutes" (
  "Id" UUID PRIMARY KEY,
  "TenantId" UUID NOT NULL,
  "RouteCode" TEXT NOT NULL,
  "Name" TEXT NOT NULL,
  "OriginProvince" TEXT NOT NULL DEFAULT '',
  "DestinationProvince" TEXT NOT NULL DEFAULT '',
  "OriginAddress" TEXT NOT NULL DEFAULT '',
  "DestinationAddress" TEXT NOT NULL DEFAULT '',
  "StandardDistanceKm" NUMERIC(10,2) NOT NULL DEFAULT 0,
  "StandardDurationMinutes" INTEGER NOT NULL DEFAULT 0,
  "IsActive" BOOLEAN NOT NULL DEFAULT TRUE,
  "CreatedAtUtc" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "CreatedBy" TEXT NULL,
  "UpdatedAtUtc" TIMESTAMPTZ NULL,
  "UpdatedBy" TEXT NULL,
  "Version" INTEGER NOT NULL DEFAULT 1,
  "IsDeleted" BOOLEAN NOT NULL DEFAULT FALSE,
  "DeletedAtUtc" TIMESTAMPTZ NULL,
  "DeletedBy" TEXT NULL
);

-- 7. Ensure BaseEntity columns (Version, IsDeleted, CreatedBy, UpdatedBy, DeletedAtUtc, DeletedBy) exist on all legacy tables
DO $$
DECLARE
  r RECORD;
BEGIN
  FOR r IN
    SELECT DISTINCT table_name
    FROM information_schema.columns
    WHERE table_schema = 'public' AND column_name = 'CreatedAtUtc'
  LOOP
    EXECUTE format('ALTER TABLE %I ADD COLUMN IF NOT EXISTS "CreatedBy" TEXT NULL', r.table_name);
    EXECUTE format('ALTER TABLE %I ADD COLUMN IF NOT EXISTS "UpdatedBy" TEXT NULL', r.table_name);
    EXECUTE format('ALTER TABLE %I ADD COLUMN IF NOT EXISTS "Version" INTEGER NOT NULL DEFAULT 1', r.table_name);
    EXECUTE format('ALTER TABLE %I ADD COLUMN IF NOT EXISTS "IsDeleted" BOOLEAN NOT NULL DEFAULT FALSE', r.table_name);
    EXECUTE format('ALTER TABLE %I ADD COLUMN IF NOT EXISTS "DeletedAtUtc" TIMESTAMPTZ NULL', r.table_name);
    EXECUTE format('ALTER TABLE %I ADD COLUMN IF NOT EXISTS "DeletedBy" TEXT NULL', r.table_name);
  END LOOP;
END $$;

CREATE TABLE IF NOT EXISTS "TariffTiers" (
  "Id" UUID PRIMARY KEY,
  "TenantId" UUID NOT NULL,
  "TransportRouteId" UUID NOT NULL,
  "VehicleType" INTEGER NOT NULL DEFAULT 2,
  "MinWeightKg" NUMERIC(10,2) NOT NULL DEFAULT 0,
  "MaxWeightKg" NUMERIC(10,2) NOT NULL DEFAULT 0,
  "BaseRateVnd" NUMERIC(18,2) NOT NULL DEFAULT 0,
  "PerKmRateVnd" NUMERIC(18,2) NOT NULL DEFAULT 0,
  "TimeWindowLabel" TEXT NOT NULL DEFAULT 'Cả ngày',
  "EffectiveFromUtc" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "EffectiveToUtc" TIMESTAMPTZ NULL,
  "IsActive" BOOLEAN NOT NULL DEFAULT TRUE,
  "CreatedAtUtc" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "CreatedBy" TEXT NULL,
  "UpdatedAtUtc" TIMESTAMPTZ NULL,
  "UpdatedBy" TEXT NULL,
  "Version" INTEGER NOT NULL DEFAULT 1,
  "IsDeleted" BOOLEAN NOT NULL DEFAULT FALSE,
  "DeletedAtUtc" TIMESTAMPTZ NULL,
  "DeletedBy" TEXT NULL
);

-- 7. Ensure BaseEntity columns (Version, IsDeleted, CreatedBy, UpdatedBy, DeletedAtUtc, DeletedBy) exist on all legacy tables
DO $$
DECLARE
  r RECORD;
BEGIN
  FOR r IN
    SELECT DISTINCT table_name
    FROM information_schema.columns
    WHERE table_schema = 'public' AND column_name = 'CreatedAtUtc'
  LOOP
    EXECUTE format('ALTER TABLE %I ADD COLUMN IF NOT EXISTS "CreatedBy" TEXT NULL', r.table_name);
    EXECUTE format('ALTER TABLE %I ADD COLUMN IF NOT EXISTS "UpdatedBy" TEXT NULL', r.table_name);
    EXECUTE format('ALTER TABLE %I ADD COLUMN IF NOT EXISTS "Version" INTEGER NOT NULL DEFAULT 1', r.table_name);
    EXECUTE format('ALTER TABLE %I ADD COLUMN IF NOT EXISTS "IsDeleted" BOOLEAN NOT NULL DEFAULT FALSE', r.table_name);
    EXECUTE format('ALTER TABLE %I ADD COLUMN IF NOT EXISTS "DeletedAtUtc" TIMESTAMPTZ NULL', r.table_name);
    EXECUTE format('ALTER TABLE %I ADD COLUMN IF NOT EXISTS "DeletedBy" TEXT NULL', r.table_name);
  END LOOP;
END $$;

CREATE TABLE IF NOT EXISTS "TripExpenses" (
  "Id" UUID PRIMARY KEY,
  "TenantId" UUID NOT NULL,
  "ExpenseCode" TEXT NOT NULL,
  "TripId" UUID NOT NULL,
  "VehicleId" UUID NULL,
  "DriverId" UUID NULL,
  "Category" TEXT NOT NULL DEFAULT 'Fuel',
  "BudgetedAmountVnd" NUMERIC(18,2) NOT NULL DEFAULT 0,
  "AmountVnd" NUMERIC(18,2) NOT NULL DEFAULT 0,
  "ReceiptUrl" TEXT NULL,
  "Description" TEXT NOT NULL DEFAULT '',
  "ApprovalStatus" TEXT NOT NULL DEFAULT 'Pending',
  "ApprovedBy" TEXT NULL,
  "ApprovedAtUtc" TIMESTAMPTZ NULL,
  "IsLocked" BOOLEAN NOT NULL DEFAULT FALSE,
  "CreatedAtUtc" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "CreatedBy" TEXT NULL,
  "UpdatedAtUtc" TIMESTAMPTZ NULL,
  "UpdatedBy" TEXT NULL,
  "Version" INTEGER NOT NULL DEFAULT 1,
  "IsDeleted" BOOLEAN NOT NULL DEFAULT FALSE,
  "DeletedAtUtc" TIMESTAMPTZ NULL,
  "DeletedBy" TEXT NULL
);

-- 7. Ensure BaseEntity columns (Version, IsDeleted, CreatedBy, UpdatedBy, DeletedAtUtc, DeletedBy) exist on all legacy tables
DO $$
DECLARE
  r RECORD;
BEGIN
  FOR r IN
    SELECT DISTINCT table_name
    FROM information_schema.columns
    WHERE table_schema = 'public' AND column_name = 'CreatedAtUtc'
  LOOP
    EXECUTE format('ALTER TABLE %I ADD COLUMN IF NOT EXISTS "CreatedBy" TEXT NULL', r.table_name);
    EXECUTE format('ALTER TABLE %I ADD COLUMN IF NOT EXISTS "UpdatedBy" TEXT NULL', r.table_name);
    EXECUTE format('ALTER TABLE %I ADD COLUMN IF NOT EXISTS "Version" INTEGER NOT NULL DEFAULT 1', r.table_name);
    EXECUTE format('ALTER TABLE %I ADD COLUMN IF NOT EXISTS "IsDeleted" BOOLEAN NOT NULL DEFAULT FALSE', r.table_name);
    EXECUTE format('ALTER TABLE %I ADD COLUMN IF NOT EXISTS "DeletedAtUtc" TIMESTAMPTZ NULL', r.table_name);
    EXECUTE format('ALTER TABLE %I ADD COLUMN IF NOT EXISTS "DeletedBy" TEXT NULL', r.table_name);
  END LOOP;
END $$;

CREATE TABLE IF NOT EXISTS "PaymentTransactions" (
  "Id" UUID PRIMARY KEY,
  "TenantId" UUID NOT NULL,
  "InvoiceId" UUID NOT NULL,
  "CustomerId" UUID NOT NULL,
  "AmountVnd" NUMERIC(18,2) NOT NULL DEFAULT 0,
  "PaymentMethod" TEXT NOT NULL DEFAULT 'BankTransfer',
  "ReferenceCode" TEXT NOT NULL DEFAULT '',
  "PaidAtUtc" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "Notes" TEXT NOT NULL DEFAULT '',
  "CreatedAtUtc" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "CreatedBy" TEXT NULL,
  "UpdatedAtUtc" TIMESTAMPTZ NULL,
  "UpdatedBy" TEXT NULL,
  "Version" INTEGER NOT NULL DEFAULT 1,
  "IsDeleted" BOOLEAN NOT NULL DEFAULT FALSE,
  "DeletedAtUtc" TIMESTAMPTZ NULL,
  "DeletedBy" TEXT NULL
);

-- 7. Ensure BaseEntity columns (Version, IsDeleted, CreatedBy, UpdatedBy, DeletedAtUtc, DeletedBy) exist on all legacy tables
DO $$
DECLARE
  r RECORD;
BEGIN
  FOR r IN
    SELECT DISTINCT table_name
    FROM information_schema.columns
    WHERE table_schema = 'public' AND column_name = 'CreatedAtUtc'
  LOOP
    EXECUTE format('ALTER TABLE %I ADD COLUMN IF NOT EXISTS "CreatedBy" TEXT NULL', r.table_name);
    EXECUTE format('ALTER TABLE %I ADD COLUMN IF NOT EXISTS "UpdatedBy" TEXT NULL', r.table_name);
    EXECUTE format('ALTER TABLE %I ADD COLUMN IF NOT EXISTS "Version" INTEGER NOT NULL DEFAULT 1', r.table_name);
    EXECUTE format('ALTER TABLE %I ADD COLUMN IF NOT EXISTS "IsDeleted" BOOLEAN NOT NULL DEFAULT FALSE', r.table_name);
    EXECUTE format('ALTER TABLE %I ADD COLUMN IF NOT EXISTS "DeletedAtUtc" TIMESTAMPTZ NULL', r.table_name);
    EXECUTE format('ALTER TABLE %I ADD COLUMN IF NOT EXISTS "DeletedBy" TEXT NULL', r.table_name);
  END LOOP;
END $$;

CREATE TABLE IF NOT EXISTS "RolePermissionEntries" (
  "Id" UUID PRIMARY KEY,
  "TenantId" UUID NOT NULL,
  "RoleName" TEXT NOT NULL,
  "ModuleCode" TEXT NOT NULL,
  "CanView" BOOLEAN NOT NULL DEFAULT FALSE,
  "CanCreate" BOOLEAN NOT NULL DEFAULT FALSE,
  "CanUpdate" BOOLEAN NOT NULL DEFAULT FALSE,
  "CanDelete" BOOLEAN NOT NULL DEFAULT FALSE,
  "CanApprove" BOOLEAN NOT NULL DEFAULT FALSE,
  "CanExport" BOOLEAN NOT NULL DEFAULT FALSE,
  "CreatedAtUtc" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "CreatedBy" TEXT NULL,
  "UpdatedAtUtc" TIMESTAMPTZ NULL,
  "UpdatedBy" TEXT NULL,
  "Version" INTEGER NOT NULL DEFAULT 1,
  "IsDeleted" BOOLEAN NOT NULL DEFAULT FALSE,
  "DeletedAtUtc" TIMESTAMPTZ NULL,
  "DeletedBy" TEXT NULL
);

-- 7. Ensure BaseEntity columns (Version, IsDeleted, CreatedBy, UpdatedBy, DeletedAtUtc, DeletedBy) exist on all legacy tables
DO $$
DECLARE
  r RECORD;
BEGIN
  FOR r IN
    SELECT DISTINCT table_name
    FROM information_schema.columns
    WHERE table_schema = 'public' AND column_name = 'CreatedAtUtc'
  LOOP
    EXECUTE format('ALTER TABLE %I ADD COLUMN IF NOT EXISTS "CreatedBy" TEXT NULL', r.table_name);
    EXECUTE format('ALTER TABLE %I ADD COLUMN IF NOT EXISTS "UpdatedBy" TEXT NULL', r.table_name);
    EXECUTE format('ALTER TABLE %I ADD COLUMN IF NOT EXISTS "Version" INTEGER NOT NULL DEFAULT 1', r.table_name);
    EXECUTE format('ALTER TABLE %I ADD COLUMN IF NOT EXISTS "IsDeleted" BOOLEAN NOT NULL DEFAULT FALSE', r.table_name);
    EXECUTE format('ALTER TABLE %I ADD COLUMN IF NOT EXISTS "DeletedAtUtc" TIMESTAMPTZ NULL', r.table_name);
    EXECUTE format('ALTER TABLE %I ADD COLUMN IF NOT EXISTS "DeletedBy" TEXT NULL', r.table_name);
  END LOOP;
END $$;

CREATE TABLE IF NOT EXISTS "DriverChatMessages" (
  "Id" UUID PRIMARY KEY,
  "TenantId" UUID NOT NULL,
  "TripId" UUID NOT NULL,
  "SenderUserId" TEXT NOT NULL DEFAULT '',
  "SenderName" TEXT NOT NULL DEFAULT '',
  "SenderRole" TEXT NOT NULL DEFAULT 'Driver',
  "Message" TEXT NOT NULL DEFAULT '',
  "AttachmentUrl" TEXT NULL,
  "SentAtUtc" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "IsRead" BOOLEAN NOT NULL DEFAULT FALSE,
  "CreatedAtUtc" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "CreatedBy" TEXT NULL,
  "UpdatedAtUtc" TIMESTAMPTZ NULL,
  "UpdatedBy" TEXT NULL,
  "Version" INTEGER NOT NULL DEFAULT 1,
  "IsDeleted" BOOLEAN NOT NULL DEFAULT FALSE,
  "DeletedAtUtc" TIMESTAMPTZ NULL,
  "DeletedBy" TEXT NULL
);

-- 7. Ensure BaseEntity columns (Version, IsDeleted, CreatedBy, UpdatedBy, DeletedAtUtc, DeletedBy) exist on all legacy tables
DO $$
DECLARE
  r RECORD;
BEGIN
  FOR r IN
    SELECT DISTINCT table_name
    FROM information_schema.columns
    WHERE table_schema = 'public' AND column_name = 'CreatedAtUtc'
  LOOP
    EXECUTE format('ALTER TABLE %I ADD COLUMN IF NOT EXISTS "CreatedBy" TEXT NULL', r.table_name);
    EXECUTE format('ALTER TABLE %I ADD COLUMN IF NOT EXISTS "UpdatedBy" TEXT NULL', r.table_name);
    EXECUTE format('ALTER TABLE %I ADD COLUMN IF NOT EXISTS "Version" INTEGER NOT NULL DEFAULT 1', r.table_name);
    EXECUTE format('ALTER TABLE %I ADD COLUMN IF NOT EXISTS "IsDeleted" BOOLEAN NOT NULL DEFAULT FALSE', r.table_name);
    EXECUTE format('ALTER TABLE %I ADD COLUMN IF NOT EXISTS "DeletedAtUtc" TIMESTAMPTZ NULL', r.table_name);
    EXECUTE format('ALTER TABLE %I ADD COLUMN IF NOT EXISTS "DeletedBy" TEXT NULL', r.table_name);
  END LOOP;
END $$;
