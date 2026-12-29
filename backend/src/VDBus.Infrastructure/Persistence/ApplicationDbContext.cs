using Microsoft.EntityFrameworkCore;
using VDBus.Application.Common.Interfaces;
using VDBus.Domain.Common;
using VDBus.Domain.Entities;
using VDBus.Infrastructure.Persistence.Interceptors;

namespace VDBus.Infrastructure.Persistence;

public class ApplicationDbContext : DbContext, IApplicationDbContext
{
    private readonly ICurrentTenantService _currentTenantService;

    public ApplicationDbContext(
        DbContextOptions<ApplicationDbContext> options,
        ICurrentTenantService currentTenantService)
        : base(options)
    {
        _currentTenantService = currentTenantService;
    }

    public DbSet<Tenant> Tenants => Set<Tenant>();
    public DbSet<User> Users => Set<User>();
    public DbSet<AuditLog> AuditLogs => Set<AuditLog>();
    public DbSet<RegulationRule> RegulationRules => Set<RegulationRule>();

    // Logistics Core Entities
    public DbSet<Customer> Customers => Set<Customer>();
    public DbSet<CustomerContactHistory> CustomerContactHistories => Set<CustomerContactHistory>();
    public DbSet<CustomerCreditReview> CustomerCreditReviews => Set<CustomerCreditReview>();
    public DbSet<Vehicle> Vehicles => Set<Vehicle>();
    public DbSet<Driver> Drivers => Set<Driver>();
    public DbSet<DriverContract> DriverContracts => Set<DriverContract>();
    public DbSet<DriverDocument> DriverDocuments => Set<DriverDocument>();
    public DbSet<DriverLeaveRequest> DriverLeaveRequests => Set<DriverLeaveRequest>();
    public DbSet<ShiftSwapRequest> ShiftSwapRequests => Set<ShiftSwapRequest>();
    public DbSet<AttendancePeriod> AttendancePeriods => Set<AttendancePeriod>();
    public DbSet<Order> Orders => Set<Order>();
    public DbSet<OrderItem> OrderItems => Set<OrderItem>();
    public DbSet<Trip> Trips => Set<Trip>();
    public DbSet<Stop> Stops => Set<Stop>();
    public DbSet<PodRecord> PodRecords => Set<PodRecord>();
    public DbSet<Invoice> Invoices => Set<Invoice>();

    // Phase 2 Entities
    public DbSet<Device> Devices => Set<Device>();
    public DbSet<TelemetryRecord> TelemetryRecords => Set<TelemetryRecord>();
    public DbSet<Geofence> Geofences => Set<Geofence>();
    public DbSet<DetentionRecord> DetentionRecords => Set<DetentionRecord>();
    public DbSet<TollTransaction> TollTransactions => Set<TollTransaction>();
    public DbSet<RouteStopPlan> RouteStopPlans => Set<RouteStopPlan>();
    public DbSet<AxleLoadCalculation> AxleLoadCalculations => Set<AxleLoadCalculation>();

    // Phase 3 Entities
    public DbSet<FuelRecord> FuelRecords => Set<FuelRecord>();
    public DbSet<MaintenanceOrder> MaintenanceOrders => Set<MaintenanceOrder>();
    public DbSet<VehicleDocument> VehicleDocuments => Set<VehicleDocument>();
    public DbSet<SubscriptionPlan> SubscriptionPlans => Set<SubscriptionPlan>();
    public DbSet<TenantMeteringRecord> TenantMeteringRecords => Set<TenantMeteringRecord>();

    // Phase 4 - Kinh doanh & Quang ly dich vu (CRM, bao gia, hop dong)
    public DbSet<Lead> Leads => Set<Lead>();
    public DbSet<LeadActivity> LeadActivities => Set<LeadActivity>();
    public DbSet<TransportRequest> TransportRequests => Set<TransportRequest>();
    public DbSet<Quotation> Quotations => Set<Quotation>();
    public DbSet<TransportContract> TransportContracts => Set<TransportContract>();
    public DbSet<ContractAmendment> ContractAmendments => Set<ContractAmendment>();
    public DbSet<ServicePrice> ServicePrices => Set<ServicePrice>();
    public DbSet<Surcharge> Surcharges => Set<Surcharge>();
    public DbSet<DiscountPolicy> DiscountPolicies => Set<DiscountPolicy>();
    public DbSet<ServiceLevelAgreement> ServiceLevelAgreements => Set<ServiceLevelAgreement>();
    public DbSet<SlaPerformanceMetric> SlaPerformanceMetrics => Set<SlaPerformanceMetric>();

    // Phase 4 - Van hanh chuyen (ke hoach, toi uu, ghep don, da chang)
    public DbSet<TransportPlan> TransportPlans => Set<TransportPlan>();
    public DbSet<RouteOptimization> RouteOptimizations => Set<RouteOptimization>();
    public DbSet<DeliveryStop> DeliveryStops => Set<DeliveryStop>();
    public DbSet<ConsolidationGroup> ConsolidationGroups => Set<ConsolidationGroup>();
    public DbSet<ConsolidationItem> ConsolidationItems => Set<ConsolidationItem>();
    public DbSet<TripHistory> TripHistories => Set<TripHistory>();
    public DbSet<BackhaulOpportunity> BackhaulOpportunities => Set<BackhaulOpportunity>();
    public DbSet<MultiLegShipment> MultiLegShipments => Set<MultiLegShipment>();
    public DbSet<MultiLegShipmentLeg> MultiLegShipmentLegs => Set<MultiLegShipmentLeg>();

    // Phase 4 - Giao nhan & hang hoa
    public DbSet<Waybill> Waybills => Set<Waybill>();
    public DbSet<DeliveryNote> DeliveryNotes => Set<DeliveryNote>();
    public DbSet<ElectronicSignature> ElectronicSignatures => Set<ElectronicSignature>();
    public DbSet<PackageCode> PackageCodes => Set<PackageCode>();
    public DbSet<PackageItem> PackageItems => Set<PackageItem>();
    public DbSet<ReturnGoods> ReturnGoods => Set<ReturnGoods>();
    public DbSet<CargoIncident> CargoIncidents => Set<CargoIncident>();
    public DbSet<CodTransaction> CodTransactions => Set<CodTransaction>();
    public DbSet<TransitWarehouse> TransitWarehouses => Set<TransitWarehouse>();
    public DbSet<WarehouseTransaction> WarehouseTransactions => Set<WarehouseTransaction>();

    // Phase 4 - Doi xe & tai san nang cao
    public DbSet<AssetDocument> AssetDocuments => Set<AssetDocument>();
    public DbSet<TrailerUnit> TrailerUnits => Set<TrailerUnit>();
    public DbSet<TireRecord> TireRecords => Set<TireRecord>();
    public DbSet<SparePart> SpareParts => Set<SparePart>();
    public DbSet<VehicleChecklist> VehicleChecklists => Set<VehicleChecklist>();
    public DbSet<ChecklistItem> ChecklistItems => Set<ChecklistItem>();
    public DbSet<AssetDepreciation> AssetDepreciations => Set<AssetDepreciation>();
    public DbSet<LeasedVehicle> LeasedVehicles => Set<LeasedVehicle>();
    public DbSet<VehicleAvailabilitySchedule> VehicleAvailabilitySchedules => Set<VehicleAvailabilitySchedule>();

    // Phase 4 - Tai xe & nhan su van tai
    public DbSet<DriverShift> DriverShifts => Set<DriverShift>();
    public DbSet<DriverAttendance> DriverAttendances => Set<DriverAttendance>();
    public DbSet<DriverPayroll> DriverPayrolls => Set<DriverPayroll>();
    public DbSet<DriverAdvance> DriverAdvances => Set<DriverAdvance>();
    public DbSet<DriverKpi> DriverKpis => Set<DriverKpi>();
    public DbSet<DriverViolation> DriverViolations => Set<DriverViolation>();
    public DbSet<DriverRanking> DriverRankings => Set<DriverRanking>();

    // Phase 4 - An toan & su co
    public DbSet<SafetyAlert> SafetyAlerts => Set<SafetyAlert>();
    public DbSet<DrivingBehaviorEvent> DrivingBehaviorEvents => Set<DrivingBehaviorEvent>();
    public DbSet<AccidentReport> AccidentReports => Set<AccidentReport>();
    public DbSet<InsurancePolicy> InsurancePolicies => Set<InsurancePolicy>();
    public DbSet<SosRequest> SosRequests => Set<SosRequest>();
    public DbSet<TripRiskAssessment> TripRiskAssessments => Set<TripRiskAssessment>();
    public DbSet<IncidentWorkflow> IncidentWorkflows => Set<IncidentWorkflow>();
    public DbSet<IncidentWorkflowLog> IncidentWorkflowLogs => Set<IncidentWorkflowLog>();

    // Phase 4 - Nha cung cap & doi tac
    public DbSet<TransportPartner> TransportPartners => Set<TransportPartner>();
    public DbSet<PartnerContract> PartnerContracts => Set<PartnerContract>();
    public DbSet<SubcontractOrder> SubcontractOrders => Set<SubcontractOrder>();
    public DbSet<PartnerCapability> PartnerCapabilities => Set<PartnerCapability>();
    public DbSet<PartnerReconciliation> PartnerReconciliations => Set<PartnerReconciliation>();
    public DbSet<PartnerPayable> PartnerPayables => Set<PartnerPayable>();
    public DbSet<PartnerEvaluation> PartnerEvaluations => Set<PartnerEvaluation>();

    // Phase 4 - Tai chinh van tai
    public DbSet<Receivable> Receivables => Set<Receivable>();
    public DbSet<AccountingPeriod> AccountingPeriods => Set<AccountingPeriod>();
    public DbSet<ChartOfAccount> ChartOfAccounts => Set<ChartOfAccount>();
    public DbSet<JournalEntry> JournalEntries => Set<JournalEntry>();
    public DbSet<JournalLine> JournalLines => Set<JournalLine>();
    public DbSet<CashVoucher> CashVouchers => Set<CashVoucher>();
    public DbSet<TripSettlement> TripSettlements => Set<TripSettlement>();
    public DbSet<CostNorm> CostNorms => Set<CostNorm>();
    public DbSet<OperatingBudget> OperatingBudgets => Set<OperatingBudget>();
    public DbSet<ProfitAnalysis> ProfitAnalyses => Set<ProfitAnalysis>();

    // Phase 4 - Quan tri he thong
    public DbSet<OrganizationUnit> OrganizationUnits => Set<OrganizationUnit>();
    public DbSet<ApprovalWorkflow> ApprovalWorkflows => Set<ApprovalWorkflow>();
    public DbSet<ApprovalRequest> ApprovalRequests => Set<ApprovalRequest>();
    public DbSet<CommonCatalog> CommonCatalogs => Set<CommonCatalog>();
    public DbSet<NotificationMessage> NotificationMessages => Set<NotificationMessage>();
    public DbSet<ApiKey> ApiKeys => Set<ApiKey>();
    public DbSet<WebhookEndpoint> WebhookEndpoints => Set<WebhookEndpoint>();
    public DbSet<IntegrationConfig> IntegrationConfigs => Set<IntegrationConfig>();
    public DbSet<BackupRecord> BackupRecords => Set<BackupRecord>();
    public DbSet<BusinessRule> BusinessRules => Set<BusinessRule>();
    public DbSet<DataScopeAssignment> DataScopeAssignments => Set<DataScopeAssignment>();
    public DbSet<AppSetting> AppSettings => Set<AppSetting>();

    // TransOps Step 4
    public DbSet<CustomerLocation> CustomerLocations => Set<CustomerLocation>();
    public DbSet<TransportRoute> TransportRoutes => Set<TransportRoute>();
    public DbSet<TariffTier> TariffTiers => Set<TariffTier>();
    public DbSet<TripExpense> TripExpenses => Set<TripExpense>();
    public DbSet<PaymentTransaction> PaymentTransactions => Set<PaymentTransaction>();
    public DbSet<RolePermissionEntry> RolePermissionEntries => Set<RolePermissionEntry>();
    public DbSet<DriverChatMessage> DriverChatMessages => Set<DriverChatMessage>();

    protected override void OnConfiguring(DbContextOptionsBuilder optionsBuilder)
    {
        optionsBuilder.AddInterceptors(new AuditLogInterceptor(_currentTenantService));
        base.OnConfiguring(optionsBuilder);
    }

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        // Tenant Configuration
        modelBuilder.Entity<Tenant>(b =>
        {
            b.HasKey(t => t.Id);
            b.Property(t => t.Name).IsRequired().HasMaxLength(200);
            b.Property(t => t.Code).IsRequired().HasMaxLength(50);
            b.HasIndex(t => t.Code).IsUnique();
        });

        // User Configuration
        modelBuilder.Entity<User>(b =>
        {
            b.HasKey(u => u.Id);
            b.Property(u => u.Email).IsRequired().HasMaxLength(150);
            b.Property(u => u.FullName).IsRequired().HasMaxLength(150);
            b.HasIndex(u => new { u.TenantId, u.Email }).IsUnique();
            b.HasQueryFilter(u => (!_currentTenantService.TenantId.HasValue || u.TenantId == _currentTenantService.TenantId.Value) && !u.IsDeleted);
        });

        // RegulationRule Configuration
        modelBuilder.Entity<RegulationRule>(b =>
        {
            b.HasKey(r => r.Id);
            b.Property(r => r.ProvinceCode).IsRequired().HasMaxLength(10);
            b.Property(r => r.RouteName).IsRequired().HasMaxLength(200);
            b.Property(r => r.MaxWeightTons).HasPrecision(18, 2);
            b.Property(r => r.EstimatedFineVnd).HasPrecision(18, 2);
            b.HasQueryFilter(r => (!_currentTenantService.TenantId.HasValue || r.TenantId == _currentTenantService.TenantId.Value) && !r.IsDeleted);
        });

        // AuditLog Configuration (Immutable)
        modelBuilder.Entity<AuditLog>(b =>
        {
            b.HasKey(a => a.Id);
            b.Property(a => a.EntityName).IsRequired().HasMaxLength(100);
            b.Property(a => a.Action).IsRequired().HasMaxLength(20);
            b.HasIndex(a => new { a.TenantId, a.ChangedAtUtc });
            b.HasQueryFilter(a => !_currentTenantService.TenantId.HasValue || a.TenantId == _currentTenantService.TenantId.Value);
        });

        // Customer Configuration
        modelBuilder.Entity<Customer>(b =>
        {
            b.HasKey(c => c.Id);
            b.Property(c => c.Name).IsRequired().HasMaxLength(200);
            b.Property(c => c.Code).IsRequired().HasMaxLength(50);
            b.Property(c => c.CreditLimitVnd).HasPrecision(18, 2);
            b.HasIndex(c => new { c.TenantId, c.Code }).IsUnique();
            b.HasQueryFilter(c => (!_currentTenantService.TenantId.HasValue || c.TenantId == _currentTenantService.TenantId.Value) && !c.IsDeleted);
            b.Property(c => c.CreditStatus).HasMaxLength(30);
        });

        modelBuilder.Entity<CustomerContactHistory>(b =>
        {
            b.HasKey(x => x.Id);
            b.Property(x => x.Channel).HasMaxLength(30);
            b.Property(x => x.Subject).HasMaxLength(300);
            b.HasIndex(x => new { x.TenantId, x.CustomerId });
            b.HasQueryFilter(x => (!_currentTenantService.TenantId.HasValue || x.TenantId == _currentTenantService.TenantId.Value) && !x.IsDeleted);
        });

        modelBuilder.Entity<CustomerCreditReview>(b =>
        {
            b.HasKey(x => x.Id);
            b.Property(x => x.ProposedLimitVnd).HasPrecision(18, 2);
            b.Property(x => x.Decision).HasMaxLength(30);
            b.HasIndex(x => new { x.TenantId, x.CustomerId });
            b.HasQueryFilter(x => (!_currentTenantService.TenantId.HasValue || x.TenantId == _currentTenantService.TenantId.Value) && !x.IsDeleted);
        });

        // Vehicle Configuration
        modelBuilder.Entity<Vehicle>(b =>
        {
            b.HasKey(v => v.Id);
            b.Property(v => v.LicensePlate).IsRequired().HasMaxLength(20);
            b.Property(v => v.MakeModel).HasMaxLength(100);
            b.Property(v => v.MaxPayloadKg).HasPrecision(18, 2);
            b.Property(v => v.CargoVolumeCbm).HasPrecision(18, 2);
            b.Property(v => v.FuelConsumptionLitrePer100Km).HasPrecision(18, 2);
            b.HasIndex(v => new { v.TenantId, v.LicensePlate }).IsUnique();
            b.HasQueryFilter(v => (!_currentTenantService.TenantId.HasValue || v.TenantId == _currentTenantService.TenantId.Value) && !v.IsDeleted);
        });

        // Driver Configuration
        modelBuilder.Entity<Driver>(b =>
        {
            b.HasKey(d => d.Id);
            b.Property(d => d.FullName).IsRequired().HasMaxLength(150);
            b.Property(d => d.PhoneNumber).IsRequired().HasMaxLength(20);
            b.Property(d => d.LicenseNumber).IsRequired().HasMaxLength(50);
            b.HasIndex(d => new { d.TenantId, d.PhoneNumber });
            b.HasQueryFilter(d => (!_currentTenantService.TenantId.HasValue || d.TenantId == _currentTenantService.TenantId.Value) && !d.IsDeleted);
        });

        // Order Configuration
        modelBuilder.Entity<Order>(b =>
        {
            b.HasKey(o => o.Id);
            b.Property(o => o.OrderCode).IsRequired().HasMaxLength(50);
            b.Property(o => o.PickupAddress).IsRequired().HasMaxLength(300);
            b.Property(o => o.DeliveryAddress).IsRequired().HasMaxLength(300);
            b.Property(o => o.TotalWeightKg).HasPrecision(18, 2);
            b.Property(o => o.TotalVolumeCbm).HasPrecision(18, 2);
            b.Property(o => o.FreightAmountVnd).HasPrecision(18, 2);
            b.Property(o => o.TrackingToken).IsRequired().HasMaxLength(100);
            b.HasIndex(o => new { o.TenantId, o.OrderCode }).IsUnique();
            b.HasIndex(o => o.TrackingToken).IsUnique();
            b.HasIndex(o => new { o.TenantId, o.Status });
            b.HasIndex(o => new { o.TenantId, o.CreatedAtUtc });
            b.HasIndex(o => new { o.TenantId, o.CustomerId });
            b.HasQueryFilter(o => (!_currentTenantService.TenantId.HasValue || o.TenantId == _currentTenantService.TenantId.Value) && !o.IsDeleted);

            b.HasOne(o => o.Customer)
                .WithMany(c => c.Orders)
                .HasForeignKey(o => o.CustomerId)
                .OnDelete(DeleteBehavior.Restrict);

            b.HasOne(o => o.Trip)
                .WithMany(t => t.Orders)
                .HasForeignKey(o => o.TripId)
                .OnDelete(DeleteBehavior.SetNull);
        });

        // OrderItem Configuration
        modelBuilder.Entity<OrderItem>(b =>
        {
            b.HasKey(i => i.Id);
            b.Property(i => i.ItemName).IsRequired().HasMaxLength(150);
            b.Property(i => i.Quantity).HasPrecision(18, 2);
            b.Property(i => i.WeightKg).HasPrecision(18, 2);
            b.Property(i => i.VolumeCbm).HasPrecision(18, 2);
            b.HasQueryFilter(i => (!_currentTenantService.TenantId.HasValue || i.TenantId == _currentTenantService.TenantId.Value) && !i.IsDeleted);

            b.HasOne(i => i.Order)
                .WithMany(o => o.Items)
                .HasForeignKey(i => i.OrderId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        // Trip Configuration
        modelBuilder.Entity<Trip>(b =>
        {
            b.HasKey(t => t.Id);
            b.Property(t => t.TripCode).IsRequired().HasMaxLength(50);
            b.Property(t => t.TotalDistanceKm).HasPrecision(18, 2);
            b.Property(t => t.EstimatedFuelLitre).HasPrecision(18, 2);
            b.Property(t => t.TotalTollAmountVnd).HasPrecision(18, 2);
            b.HasIndex(t => new { t.TenantId, t.TripCode }).IsUnique();
            b.HasIndex(t => new { t.TenantId, t.Status });
            b.HasIndex(t => new { t.TenantId, t.DriverId });
            b.HasIndex(t => new { t.TenantId, t.VehicleId });
            b.HasQueryFilter(t => (!_currentTenantService.TenantId.HasValue || t.TenantId == _currentTenantService.TenantId.Value) && !t.IsDeleted);

            b.HasOne(t => t.Vehicle)
                .WithMany(v => v.Trips)
                .HasForeignKey(t => t.VehicleId)
                .OnDelete(DeleteBehavior.Restrict);

            b.HasOne(t => t.Driver)
                .WithMany(d => d.Trips)
                .HasForeignKey(t => t.DriverId)
                .OnDelete(DeleteBehavior.Restrict);
        });

        // Stop Configuration
        modelBuilder.Entity<Stop>(b =>
        {
            b.HasKey(s => s.Id);
            b.Property(s => s.Address).IsRequired().HasMaxLength(300);
            b.HasQueryFilter(s => (!_currentTenantService.TenantId.HasValue || s.TenantId == _currentTenantService.TenantId.Value) && !s.IsDeleted);

            b.HasOne(s => s.Trip)
                .WithMany(t => t.Stops)
                .HasForeignKey(s => s.TripId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        // PodRecord Configuration
        modelBuilder.Entity<PodRecord>(b =>
        {
            b.HasKey(p => p.Id);
            b.Property(p => p.RecipientName).IsRequired().HasMaxLength(150);
            b.Property(p => p.HashSha256).IsRequired().HasMaxLength(100);
            b.HasIndex(p => new { p.TenantId, p.OrderId }).IsUnique();
            b.HasQueryFilter(p => (!_currentTenantService.TenantId.HasValue || p.TenantId == _currentTenantService.TenantId.Value) && !p.IsDeleted);

            b.HasOne(p => p.Order)
                .WithOne(o => o.PodRecord)
                .HasForeignKey<PodRecord>(p => p.OrderId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        // Invoice Configuration
        modelBuilder.Entity<Invoice>(b =>
        {
            b.HasKey(inv => inv.Id);
            b.Property(inv => inv.InvoiceCode).IsRequired().HasMaxLength(50);
            b.Property(inv => inv.SubtotalVnd).HasPrecision(18, 2);
            b.Property(inv => inv.TaxPercent).HasPrecision(18, 2);
            b.Property(inv => inv.TaxAmountVnd).HasPrecision(18, 2);
            b.Property(inv => inv.TotalAmountVnd).HasPrecision(18, 2);
            b.HasIndex(inv => new { inv.TenantId, inv.InvoiceCode }).IsUnique();
            b.HasIndex(inv => new { inv.TenantId, inv.Status, inv.IssuedDateUtc });
            b.HasQueryFilter(inv => (!_currentTenantService.TenantId.HasValue || inv.TenantId == _currentTenantService.TenantId.Value) && !inv.IsDeleted);

            b.HasOne(inv => inv.Customer)
                .WithMany(c => c.Invoices)
                .HasForeignKey(inv => inv.CustomerId)
                .OnDelete(DeleteBehavior.Restrict);
        });

        // Phase 2 Entity Configurations with Tenant Isolation
        modelBuilder.Entity<Device>(b =>
        {
            b.HasKey(d => d.Id);
            b.Property(d => d.SerialNumber).IsRequired().HasMaxLength(100);
            b.HasIndex(d => new { d.TenantId, d.SerialNumber }).IsUnique();
            b.HasQueryFilter(d => (!_currentTenantService.TenantId.HasValue || d.TenantId == _currentTenantService.TenantId.Value) && !d.IsDeleted);
        });

        modelBuilder.Entity<TelemetryRecord>(b =>
        {
            b.HasKey(t => t.Id);
            b.Property(t => t.TripDistanceKm).HasPrecision(12, 4);
            b.HasIndex(t => new { t.TenantId, t.VehicleId, t.RecordedAtUtc });
            b.HasQueryFilter(t => (!_currentTenantService.TenantId.HasValue || t.TenantId == _currentTenantService.TenantId.Value) && !t.IsDeleted);
        });

        modelBuilder.Entity<Geofence>(b =>
        {
            b.HasKey(g => g.Id);
            b.Property(g => g.Name).IsRequired().HasMaxLength(200);
            b.Property(g => g.DetentionRatePerHourVnd).HasPrecision(18, 2);
            b.HasIndex(g => new { g.TenantId, g.Name });
            b.HasQueryFilter(g => (!_currentTenantService.TenantId.HasValue || g.TenantId == _currentTenantService.TenantId.Value) && !g.IsDeleted);
        });

        modelBuilder.Entity<DetentionRecord>(b =>
        {
            b.HasKey(dr => dr.Id);
            b.Property(dr => dr.DetentionFeeVnd).HasPrecision(18, 2);
            b.HasIndex(dr => new { dr.TenantId, dr.GeofenceId, dr.VehicleId });
            b.HasQueryFilter(dr => (!_currentTenantService.TenantId.HasValue || dr.TenantId == _currentTenantService.TenantId.Value) && !dr.IsDeleted);
        });

        modelBuilder.Entity<TollTransaction>(b =>
        {
            b.HasKey(tt => tt.Id);
            b.Property(tt => tt.TransactionCode).IsRequired().HasMaxLength(100);
            b.Property(tt => tt.StationName).IsRequired().HasMaxLength(200);
            b.Property(tt => tt.AmountVnd).HasPrecision(18, 2);
            b.HasIndex(tt => new { tt.TenantId, tt.TransactionCode }).IsUnique();
            b.HasQueryFilter(tt => (!_currentTenantService.TenantId.HasValue || tt.TenantId == _currentTenantService.TenantId.Value) && !tt.IsDeleted);
        });

        modelBuilder.Entity<RouteStopPlan>(b =>
        {
            b.HasKey(rsp => rsp.Id);
            b.Property(rsp => rsp.DistanceKmFromPrevious).HasPrecision(18, 2);
            b.Property(rsp => rsp.EstimatedFuelLitre).HasPrecision(18, 2);
            b.HasIndex(rsp => new { rsp.TenantId, rsp.TripId, rsp.SequenceOrder });
            b.HasQueryFilter(rsp => (!_currentTenantService.TenantId.HasValue || rsp.TenantId == _currentTenantService.TenantId.Value) && !rsp.IsDeleted);
        });

        modelBuilder.Entity<AxleLoadCalculation>(b =>
        {
            b.HasKey(alc => alc.Id);
            b.Property(alc => alc.TotalCargoWeightKg).HasPrecision(18, 2);
            b.Property(alc => alc.FrontAxleLoadKg).HasPrecision(18, 2);
            b.Property(alc => alc.RearAxleLoadKg).HasPrecision(18, 2);
            b.Property(alc => alc.FrontAxleLimitKg).HasPrecision(18, 2);
            b.Property(alc => alc.RearAxleLimitKg).HasPrecision(18, 2);
            b.Property(alc => alc.MarginOfErrorPercentage).HasPrecision(5, 2);
            b.HasIndex(alc => new { alc.TenantId, alc.VehicleId });
            b.HasQueryFilter(alc => (!_currentTenantService.TenantId.HasValue || alc.TenantId == _currentTenantService.TenantId.Value) && !alc.IsDeleted);
        });

        // Phase 3 Entity Configurations with Tenant Isolation
        modelBuilder.Entity<FuelRecord>(b =>
        {
            b.HasKey(fr => fr.Id);
            b.Property(fr => fr.OdometerKm).HasPrecision(18, 2);
            b.Property(fr => fr.FuelLitre).HasPrecision(18, 2);
            b.Property(fr => fr.UnitPriceVnd).HasPrecision(18, 2);
            b.Property(fr => fr.TotalAmountVnd).HasPrecision(18, 2);
            b.Property(fr => fr.StationName).HasMaxLength(200);
            b.HasIndex(fr => new { fr.TenantId, fr.VehicleId, fr.PurchasedAtUtc });
            b.HasQueryFilter(fr => (!_currentTenantService.TenantId.HasValue || fr.TenantId == _currentTenantService.TenantId.Value) && !fr.IsDeleted);
        });

        modelBuilder.Entity<MaintenanceOrder>(b =>
        {
            b.HasKey(mo => mo.Id);
            b.Property(mo => mo.OrderCode).IsRequired().HasMaxLength(50);
            b.Property(mo => mo.OdometerKm).HasPrecision(18, 2);
            b.Property(mo => mo.TotalCostVnd).HasPrecision(18, 2);
            b.Property(mo => mo.GarageName).HasMaxLength(200);
            b.HasIndex(mo => new { mo.TenantId, mo.OrderCode }).IsUnique();
            b.HasQueryFilter(mo => (!_currentTenantService.TenantId.HasValue || mo.TenantId == _currentTenantService.TenantId.Value) && !mo.IsDeleted);
        });

        modelBuilder.Entity<VehicleDocument>(b =>
        {
            b.HasKey(vd => vd.Id);
            b.Property(vd => vd.DocumentNumber).IsRequired().HasMaxLength(100);
            b.Property(vd => vd.Issuer).HasMaxLength(200);
            b.HasIndex(vd => new { vd.TenantId, vd.VehicleId, vd.DocumentType });
            b.HasQueryFilter(vd => (!_currentTenantService.TenantId.HasValue || vd.TenantId == _currentTenantService.TenantId.Value) && !vd.IsDeleted);
        });

        modelBuilder.Entity<SubscriptionPlan>(b =>
        {
            b.HasKey(sp => sp.Id);
            b.Property(sp => sp.Name).IsRequired().HasMaxLength(100);
            b.Property(sp => sp.MonthlyPriceVnd).HasPrecision(18, 2);
        });

        modelBuilder.Entity<TenantMeteringRecord>(b =>
        {
            b.HasKey(tmr => tmr.Id);
            b.Property(tmr => tmr.StorageUsedMb).HasPrecision(18, 2);
            b.HasIndex(tmr => new { tmr.TenantId, tmr.MeteredAtUtc });
            b.HasQueryFilter(tmr => (!_currentTenantService.TenantId.HasValue || tmr.TenantId == _currentTenantService.TenantId.Value) && !tmr.IsDeleted);
        });

        // ================================================================
        // PHASE 4 - KINH DOANH & QUANG LY DICH VU
        // ================================================================
        ConfigureCommerceEntities(modelBuilder);
        ConfigureOperationsEntities(modelBuilder);
        ConfigureDeliveryEntities(modelBuilder);
        ConfigureFleetEntities(modelBuilder);
        ConfigureDriverEntities(modelBuilder);
        ConfigureSafetyEntities(modelBuilder);
        ConfigurePartnerEntities(modelBuilder);
        ConfigureFinanceEntities(modelBuilder);
        ConfigureAdminEntities(modelBuilder);

        // Configure BaseEntity concurrency & soft-delete defaults globally
        foreach (var entityType in modelBuilder.Model.GetEntityTypes())
        {
            if (typeof(BaseEntity).IsAssignableFrom(entityType.ClrType))
            {
                var versionProp = entityType.FindProperty(nameof(BaseEntity.Version));
                if (versionProp != null)
                {
                    versionProp.IsConcurrencyToken = true;
                    versionProp.SetDefaultValue(1);
                }
            }
        }
    }

    // Helper: tao query filter tu dong cho moi entity ITenantEntity (bao gom loc xoa mem)
    private void ApplyTenantFilter<TEntity>(Microsoft.EntityFrameworkCore.Metadata.Builders.EntityTypeBuilder<TEntity> b)
        where TEntity : BaseEntity, ITenantEntity
    {
        b.HasQueryFilter(e => (!_currentTenantService.TenantId.HasValue || e.TenantId == _currentTenantService.TenantId.Value) && !e.IsDeleted);
    }

    private void ConfigureCommerceEntities(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<Lead>(b =>
        {
            b.HasKey(l => l.Id);
            b.Property(l => l.CompanyName).IsRequired().HasMaxLength(200);
            b.Property(l => l.EstimatedValueVnd).HasPrecision(18, 2);
            b.Property(l => l.MonthlyVolumeTon).HasPrecision(18, 2);
            b.HasIndex(l => new { l.TenantId, l.Status });
            ApplyTenantFilter(b);
        });

        modelBuilder.Entity<LeadActivity>(b =>
        {
            b.HasKey(a => a.Id);
            b.Property(a => a.Title).IsRequired().HasMaxLength(200);
            b.HasIndex(a => new { a.TenantId, a.LeadId });
            ApplyTenantFilter(b);
        });

        modelBuilder.Entity<TransportRequest>(b =>
        {
            b.HasKey(r => r.Id);
            b.Property(r => r.RequestCode).IsRequired().HasMaxLength(50);
            b.Property(r => r.WeightKg).HasPrecision(18, 2);
            b.Property(r => r.VolumeCbm).HasPrecision(18, 2);
            b.Property(r => r.CodAmountVnd).HasPrecision(18, 2);
            b.HasIndex(r => new { r.TenantId, r.RequestCode }).IsUnique();
            ApplyTenantFilter(b);
        });

        modelBuilder.Entity<Quotation>(b =>
        {
            b.HasKey(q => q.Id);
            b.Property(q => q.QuotationCode).IsRequired().HasMaxLength(50);
            b.Property(q => q.FreightAmountVnd).HasPrecision(18, 2);
            b.Property(q => q.SurchargeAmountVnd).HasPrecision(18, 2);
            b.Property(q => q.DiscountAmountVnd).HasPrecision(18, 2);
            b.Property(q => q.TaxPercent).HasPrecision(5, 2);
            b.Property(q => q.TaxAmountVnd).HasPrecision(18, 2);
            b.Property(q => q.TotalAmountVnd).HasPrecision(18, 2);
            b.Property(q => q.DistanceKm).HasPrecision(18, 2);
            b.Property(q => q.WeightKg).HasPrecision(18, 2);
            b.Property(q => q.VolumeCbm).HasPrecision(18, 2);
            b.HasIndex(q => new { q.TenantId, q.QuotationCode }).IsUnique();
            ApplyTenantFilter(b);
        });

        modelBuilder.Entity<TransportContract>(b =>
        {
            b.HasKey(c => c.Id);
            b.Property(c => c.ContractCode).IsRequired().HasMaxLength(50);
            b.Property(c => c.RateAmountVnd).HasPrecision(18, 2);
            b.Property(c => c.DiscountPercent).HasPrecision(5, 2);
            b.Property(c => c.CreditLimitVnd).HasPrecision(18, 2);
            b.HasIndex(c => new { c.TenantId, c.ContractCode }).IsUnique();
            ApplyTenantFilter(b);
        });

        modelBuilder.Entity<ContractAmendment>(b =>
        {
            b.HasKey(a => a.Id);
            b.Property(a => a.Title).IsRequired().HasMaxLength(200);
            b.Property(a => a.NewRateAmountVnd).HasPrecision(18, 2);
            b.HasIndex(a => new { a.TenantId, a.ContractId });
            ApplyTenantFilter(b);
        });

        modelBuilder.Entity<ServicePrice>(b =>
        {
            b.HasKey(p => p.Id);
            b.Property(p => p.PriceCode).IsRequired().HasMaxLength(50);
            b.Property(p => p.Name).IsRequired().HasMaxLength(200);
            b.Property(p => p.BaseAmountVnd).HasPrecision(18, 2);
            b.Property(p => p.PerKmAmountVnd).HasPrecision(18, 2);
            b.Property(p => p.PerKgAmountVnd).HasPrecision(18, 2);
            b.Property(p => p.PerTripAmountVnd).HasPrecision(18, 2);
            b.Property(p => p.MinChargeAmountVnd).HasPrecision(18, 2);
            b.HasIndex(p => new { p.TenantId, p.PriceCode });
            ApplyTenantFilter(b);
        });

        modelBuilder.Entity<Surcharge>(b =>
        {
            b.HasKey(s => s.Id);
            b.Property(s => s.SurchargeCode).IsRequired().HasMaxLength(50);
            b.Property(s => s.Name).IsRequired().HasMaxLength(200);
            b.Property(s => s.RateAmountVnd).HasPrecision(18, 2);
            b.Property(s => s.FreeThreshold).HasPrecision(18, 2);
            b.Property(s => s.AmountVnd).HasPrecision(18, 2);
            b.Property(s => s.Quantity).HasPrecision(18, 2);
            b.HasIndex(s => new { s.TenantId, s.Status });
            ApplyTenantFilter(b);
        });

        modelBuilder.Entity<DiscountPolicy>(b =>
        {
            b.HasKey(d => d.Id);
            b.Property(d => d.PolicyCode).IsRequired().HasMaxLength(50);
            b.Property(d => d.Name).IsRequired().HasMaxLength(200);
            b.Property(d => d.DiscountPercent).HasPrecision(5, 2);
            b.Property(d => d.DiscountAmountVnd).HasPrecision(18, 2);
            b.Property(d => d.MinVolumeTon).HasPrecision(18, 2);
            b.Property(d => d.MaxVolumeTon).HasPrecision(18, 2);
            b.HasIndex(d => new { d.TenantId, d.PolicyCode });
            ApplyTenantFilter(b);
        });

        modelBuilder.Entity<ServiceLevelAgreement>(b =>
        {
            b.HasKey(s => s.Id);
            b.Property(s => s.SlaCode).IsRequired().HasMaxLength(50);
            b.Property(s => s.Name).IsRequired().HasMaxLength(200);
            b.Property(s => s.DeliveryTimeCommitmentHours).HasPrecision(18, 2);
            b.Property(s => s.OnTimeDeliveryRatePercent).HasPrecision(5, 2);
            b.Property(s => s.DamageRateCommitmentPercent).HasPrecision(5, 2);
            b.Property(s => s.ResponseTimeMinutes).HasPrecision(18, 2);
            b.Property(s => s.PenaltyAmountVnd).HasPrecision(18, 2);
            b.HasIndex(s => new { s.TenantId, s.SlaCode });
            ApplyTenantFilter(b);
        });

        modelBuilder.Entity<SlaPerformanceMetric>(b =>
        {
            b.HasKey(m => m.Id);
            b.Property(m => m.ActualOnTimeRatePercent).HasPrecision(5, 2);
            b.Property(m => m.ActualDamageRatePercent).HasPrecision(5, 2);
            b.Property(m => m.AverageResponseMinutes).HasPrecision(18, 2);
            b.Property(m => m.AverageDelayMinutes).HasPrecision(18, 2);
            b.Property(m => m.PenaltyAmountVnd).HasPrecision(18, 2);
            b.HasIndex(m => new { m.TenantId, m.SlaId });
            ApplyTenantFilter(b);
        });
    }

    private void ConfigureOperationsEntities(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<TransportPlan>(b =>
        {
            b.HasKey(p => p.Id);
            b.Property(p => p.PlanCode).IsRequired().HasMaxLength(50);
            b.Property(p => p.Name).IsRequired().HasMaxLength(200);
            b.Property(p => p.PlannedDistanceKm).HasPrecision(18, 2);
            b.Property(p => p.ActualDistanceKm).HasPrecision(18, 2);
            b.Property(p => p.PlannedRevenueVnd).HasPrecision(18, 2);
            b.Property(p => p.PlannedCostVnd).HasPrecision(18, 2);
            b.HasIndex(p => new { p.TenantId, p.PlanCode }).IsUnique();
            ApplyTenantFilter(b);
        });

        modelBuilder.Entity<RouteOptimization>(b =>
        {
            b.HasKey(o => o.Id);
            b.Property(o => o.OptimizationCode).IsRequired().HasMaxLength(50);
            b.Property(o => o.OriginalDistanceKm).HasPrecision(18, 2);
            b.Property(o => o.OptimizedDistanceKm).HasPrecision(18, 2);
            b.Property(o => o.SavedDistanceKm).HasPrecision(18, 2);
            b.Property(o => o.OriginalDurationMinutes).HasPrecision(18, 2);
            b.Property(o => o.OptimizedDurationMinutes).HasPrecision(18, 2);
            b.Property(o => o.SavedDurationMinutes).HasPrecision(18, 2);
            b.Property(o => o.OriginalCostVnd).HasPrecision(18, 2);
            b.Property(o => o.OptimizedCostVnd).HasPrecision(18, 2);
            b.Property(o => o.SavedCostVnd).HasPrecision(18, 2);
            b.HasIndex(o => new { o.TenantId, o.TripId });
            ApplyTenantFilter(b);
        });

        modelBuilder.Entity<DeliveryStop>(b =>
        {
            b.HasKey(s => s.Id);
            b.Property(s => s.StopCode).IsRequired().HasMaxLength(50);
            b.Property(s => s.WaitingMinutes).HasPrecision(18, 2);
            b.Property(s => s.ConfidencePercent).HasPrecision(5, 2);
            b.HasIndex(s => new { s.TenantId, s.TripId, s.SequenceOrder });
            ApplyTenantFilter(b);
        });

        modelBuilder.Entity<ConsolidationGroup>(b =>
        {
            b.HasKey(g => g.Id);
            b.Property(g => g.GroupCode).IsRequired().HasMaxLength(50);
            b.Property(g => g.TotalWeightKg).HasPrecision(18, 2);
            b.Property(g => g.TotalVolumeCbm).HasPrecision(18, 2);
            b.Property(g => g.TotalDistanceKm).HasPrecision(18, 2);
            b.Property(g => g.CapacityUtilizationPercent).HasPrecision(5, 2);
            b.HasIndex(g => new { g.TenantId, g.GroupCode });
            ApplyTenantFilter(b);
        });

        modelBuilder.Entity<ConsolidationItem>(b =>
        {
            b.HasKey(i => i.Id);
            b.Property(i => i.WeightKg).HasPrecision(18, 2);
            b.Property(i => i.VolumeCbm).HasPrecision(18, 2);
            b.HasIndex(i => new { i.TenantId, i.GroupId });
            ApplyTenantFilter(b);
        });

        modelBuilder.Entity<TripHistory>(b =>
        {
            b.HasKey(h => h.Id);
            b.Property(h => h.DistanceSinceLastKm).HasPrecision(18, 2);
            b.Property(h => h.FuelUsedLitre).HasPrecision(18, 2);
            b.HasIndex(h => new { h.TenantId, h.TripId, h.OccurredAtUtc });
            ApplyTenantFilter(b);
        });

        modelBuilder.Entity<BackhaulOpportunity>(b =>
        {
            b.HasKey(o => o.Id);
            b.Property(o => o.DistanceKm).HasPrecision(18, 2);
            b.Property(o => o.EstimatedRevenueVnd).HasPrecision(18, 2);
            b.Property(o => o.EmptyDistanceKm).HasPrecision(18, 2);
            b.Property(o => o.EmptyCostVnd).HasPrecision(18, 2);
            b.Property(o => o.MatchScore).HasPrecision(5, 2);
            b.HasIndex(o => new { o.TenantId, o.Status });
            ApplyTenantFilter(b);
        });

        modelBuilder.Entity<MultiLegShipment>(b =>
        {
            b.HasKey(s => s.Id);
            b.Property(s => s.ShipmentCode).IsRequired().HasMaxLength(50);
            b.Property(s => s.TotalWeightKg).HasPrecision(18, 2);
            b.Property(s => s.TotalDistanceKm).HasPrecision(18, 2);
            b.HasIndex(s => new { s.TenantId, s.ShipmentCode }).IsUnique();
            ApplyTenantFilter(b);
        });

        modelBuilder.Entity<MultiLegShipmentLeg>(b =>
        {
            b.HasKey(l => l.Id);
            b.Property(l => l.DistanceKm).HasPrecision(18, 2);
            b.HasIndex(l => new { l.TenantId, l.ShipmentId, l.LegIndex });
            ApplyTenantFilter(b);
        });
    }

    private void ConfigureDeliveryEntities(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<Waybill>(b =>
        {
            b.HasKey(w => w.Id);
            b.Property(w => w.WaybillCode).IsRequired().HasMaxLength(50);
            b.Property(w => w.TotalWeightKg).HasPrecision(18, 2);
            b.Property(w => w.TotalVolumeCbm).HasPrecision(18, 2);
            b.Property(w => w.DistanceKm).HasPrecision(18, 2);
            b.Property(w => w.FreightAmountVnd).HasPrecision(18, 2);
            b.Property(w => w.CodAmountVnd).HasPrecision(18, 2);
            b.HasIndex(w => new { w.TenantId, w.WaybillCode }).IsUnique();
            ApplyTenantFilter(b);
        });

        modelBuilder.Entity<DeliveryNote>(b =>
        {
            b.HasKey(n => n.Id);
            b.Property(n => n.NoteCode).IsRequired().HasMaxLength(50);
            b.Property(n => n.TotalWeightKg).HasPrecision(18, 2);
            b.HasIndex(n => new { n.TenantId, n.NoteCode });
            ApplyTenantFilter(b);
        });

        modelBuilder.Entity<ElectronicSignature>(b =>
        {
            b.HasKey(s => s.Id);
            b.Property(s => s.HashSha256).HasMaxLength(100);
            b.HasIndex(s => new { s.TenantId, s.SignerName });
            ApplyTenantFilter(b);
        });

        modelBuilder.Entity<PackageCode>(b =>
        {
            b.HasKey(c => c.Id);
            b.Property(c => c.CodeValue).IsRequired().HasMaxLength(100);
            b.HasIndex(c => new { c.TenantId, c.CodeValue }).IsUnique();
            ApplyTenantFilter(b);
        });

        modelBuilder.Entity<PackageItem>(b =>
        {
            b.HasKey(p => p.Id);
            b.Property(p => p.WeightKg).HasPrecision(18, 2);
            b.Property(p => p.VolumeCbm).HasPrecision(18, 2);
            b.Property(p => p.LengthCm).HasPrecision(18, 2);
            b.Property(p => p.WidthCm).HasPrecision(18, 2);
            b.Property(p => p.HeightCm).HasPrecision(18, 2);
            b.HasIndex(p => new { p.TenantId, p.WaybillId });
            ApplyTenantFilter(b);
        });

        modelBuilder.Entity<ReturnGoods>(b =>
        {
            b.HasKey(r => r.Id);
            b.Property(r => r.ReturnCode).IsRequired().HasMaxLength(50);
            b.Property(r => r.WeightKg).HasPrecision(18, 2);
            b.Property(r => r.RefundAmountVnd).HasPrecision(18, 2);
            b.HasIndex(r => new { r.TenantId, r.ReturnCode });
            ApplyTenantFilter(b);
        });

        modelBuilder.Entity<CargoIncident>(b =>
        {
            b.HasKey(i => i.Id);
            b.Property(i => i.IncidentCode).IsRequired().HasMaxLength(50);
            b.Property(i => i.AffectedWeightKg).HasPrecision(18, 2);
            b.Property(i => i.AffectedValueVnd).HasPrecision(18, 2);
            b.Property(i => i.ClaimAmountVnd).HasPrecision(18, 2);
            b.Property(i => i.CompensatedAmountVnd).HasPrecision(18, 2);
            b.HasIndex(i => new { i.TenantId, i.Status });
            ApplyTenantFilter(b);
        });

        modelBuilder.Entity<CodTransaction>(b =>
        {
            b.HasKey(t => t.Id);
            b.Property(t => t.TransactionCode).IsRequired().HasMaxLength(50);
            b.Property(t => t.AmountVnd).HasPrecision(18, 2);
            b.Property(t => t.FeeAmountVnd).HasPrecision(18, 2);
            b.HasIndex(t => new { t.TenantId, t.TransactionCode }).IsUnique();
            ApplyTenantFilter(b);
        });

        modelBuilder.Entity<TransitWarehouse>(b =>
        {
            b.HasKey(w => w.Id);
            b.Property(w => w.WarehouseCode).IsRequired().HasMaxLength(50);
            b.Property(w => w.Name).IsRequired().HasMaxLength(200);
            b.Property(w => w.CapacityCbm).HasPrecision(18, 2);
            b.Property(w => w.UsedCapacityCbm).HasPrecision(18, 2);
            b.HasIndex(w => new { w.TenantId, w.WarehouseCode }).IsUnique();
            ApplyTenantFilter(b);
        });

        modelBuilder.Entity<WarehouseTransaction>(b =>
        {
            b.HasKey(t => t.Id);
            b.Property(t => t.WeightKg).HasPrecision(18, 2);
            b.Property(t => t.VolumeCbm).HasPrecision(18, 2);
            b.HasIndex(t => new { t.TenantId, t.WarehouseId });
            ApplyTenantFilter(b);
        });
    }

    private void ConfigureFleetEntities(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<AssetDocument>(b =>
        {
            b.HasKey(d => d.Id);
            b.Property(d => d.DocumentNumber).IsRequired().HasMaxLength(100);
            b.Property(d => d.PremiumAmountVnd).HasPrecision(18, 2);
            b.Property(d => d.CoverageAmountVnd).HasPrecision(18, 2);
            b.HasIndex(d => new { d.TenantId, d.VehicleId, d.ExpiryDate });
            ApplyTenantFilter(b);
        });

        modelBuilder.Entity<TrailerUnit>(b =>
        {
            b.HasKey(t => t.Id);
            b.Property(t => t.LicensePlate).IsRequired().HasMaxLength(20);
            b.Property(t => t.MaxPayloadKg).HasPrecision(18, 2);
            b.Property(t => t.CargoVolumeCbm).HasPrecision(18, 2);
            b.Property(t => t.LengthM).HasPrecision(18, 2);
            b.HasIndex(t => new { t.TenantId, t.LicensePlate }).IsUnique();
            ApplyTenantFilter(b);
        });

        modelBuilder.Entity<TireRecord>(b =>
        {
            b.HasKey(t => t.Id);
            b.Property(t => t.TreadDepthMm).HasPrecision(18, 2);
            b.Property(t => t.MinTreadDepthMm).HasPrecision(18, 2);
            b.HasIndex(t => new { t.TenantId, t.VehicleId });
            ApplyTenantFilter(b);
        });

        modelBuilder.Entity<SparePart>(b =>
        {
            b.HasKey(p => p.Id);
            b.Property(p => p.PartCode).IsRequired().HasMaxLength(50);
            b.Property(p => p.Name).IsRequired().HasMaxLength(200);
            b.Property(p => p.UnitPriceVnd).HasPrecision(18, 2);
            b.HasIndex(p => new { p.TenantId, p.PartCode }).IsUnique();
            ApplyTenantFilter(b);
        });

        modelBuilder.Entity<VehicleChecklist>(b =>
        {
            b.HasKey(c => c.Id);
            b.Property(c => c.CompletionPercent).HasPrecision(5, 2);
            b.HasIndex(c => new { c.TenantId, c.VehicleId });
            ApplyTenantFilter(b);
        });

        modelBuilder.Entity<ChecklistItem>(b =>
        {
            b.HasKey(i => i.Id);
            b.Property(i => i.Title).IsRequired().HasMaxLength(200);
            b.HasIndex(i => new { i.TenantId, i.ChecklistId });
            ApplyTenantFilter(b);
        });

        modelBuilder.Entity<AssetDepreciation>(b =>
        {
            b.HasKey(a => a.Id);
            b.Property(a => a.PurchasePriceVnd).HasPrecision(18, 2);
            b.Property(a => a.ResidualValueVnd).HasPrecision(18, 2);
            b.Property(a => a.AccumulatedDepreciationVnd).HasPrecision(18, 2);
            b.Property(a => a.BookValueVnd).HasPrecision(18, 2);
            b.Property(a => a.AnnualDepreciationVnd).HasPrecision(18, 2);
            b.HasIndex(a => new { a.TenantId, a.VehicleId });
            ApplyTenantFilter(b);
        });

        modelBuilder.Entity<LeasedVehicle>(b =>
        {
            b.HasKey(l => l.Id);
            b.Property(l => l.MonthlyFeeVnd).HasPrecision(18, 2);
            b.Property(l => l.DepositAmountVnd).HasPrecision(18, 2);
            b.Property(l => l.TotalContractValueVnd).HasPrecision(18, 2);
            b.HasIndex(l => new { l.TenantId, l.VehicleId });
            ApplyTenantFilter(b);
        });

        modelBuilder.Entity<VehicleAvailabilitySchedule>(b =>
        {
            b.HasKey(s => s.Id);
            b.HasIndex(s => new { s.TenantId, s.VehicleId });
            ApplyTenantFilter(b);
        });
    }

    private void ConfigureDriverEntities(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<DriverShift>(b =>
        {
            b.HasKey(s => s.Id);
            b.Property(s => s.PlannedHours).HasPrecision(18, 2);
            b.Property(s => s.ActualHours).HasPrecision(18, 2);
            b.HasIndex(s => new { s.TenantId, s.DriverId, s.ShiftStartUtc });
            ApplyTenantFilter(b);
        });

        modelBuilder.Entity<DriverAttendance>(b =>
        {
            b.HasKey(a => a.Id);
            b.Property(a => a.WorkedHours).HasPrecision(18, 2);
            b.Property(a => a.WorkedMinutes).HasPrecision(18, 2);
            b.Property(a => a.DrivenKm).HasPrecision(18, 2);
            b.Property(a => a.OvertimeMinutes).HasPrecision(18, 2);
            b.HasIndex(a => new { a.TenantId, a.DriverId, a.WorkDate });
            ApplyTenantFilter(b);
        });

        modelBuilder.Entity<DriverPayroll>(b =>
        {
            b.HasKey(p => p.Id);
            b.Property(p => p.TotalDistanceKm).HasPrecision(18, 2);
            b.Property(p => p.TotalRevenueVnd).HasPrecision(18, 2);
            b.Property(p => p.BaseSalaryVnd).HasPrecision(18, 2);
            b.Property(p => p.PerTripBonusVnd).HasPrecision(18, 2);
            b.Property(p => p.PerKmBonusVnd).HasPrecision(18, 2);
            b.Property(p => p.RevenueBonusVnd).HasPrecision(18, 2);
            b.Property(p => p.SafetyBonusVnd).HasPrecision(18, 2);
            b.Property(p => p.FuelBonusVnd).HasPrecision(18, 2);
            b.Property(p => p.OvertimeAmountVnd).HasPrecision(18, 2);
            b.Property(p => p.DeductionAmountVnd).HasPrecision(18, 2);
            b.Property(p => p.GrossPayVnd).HasPrecision(18, 2);
            b.Property(p => p.NetPayVnd).HasPrecision(18, 2);
            b.Property(p => p.AdvanceDeductionVnd).HasPrecision(18, 2);
            b.HasIndex(p => new { p.TenantId, p.DriverId });
            ApplyTenantFilter(b);
        });

        modelBuilder.Entity<DriverAdvance>(b =>
        {
            b.HasKey(a => a.Id);
            b.Property(a => a.AmountVnd).HasPrecision(18, 2);
            b.Property(a => a.SettledAmountVnd).HasPrecision(18, 2);
            b.HasIndex(a => new { a.TenantId, a.DriverId, a.Status });
            ApplyTenantFilter(b);
        });

        modelBuilder.Entity<DriverKpi>(b =>
        {
            b.HasKey(k => k.Id);
            b.Property(k => k.OnTimeRatePercent).HasPrecision(5, 2);
            b.Property(k => k.SafetyScore).HasPrecision(5, 2);
            b.Property(k => k.FuelEfficiencyScore).HasPrecision(5, 2);
            b.Property(k => k.CustomerRatingScore).HasPrecision(5, 2);
            b.Property(k => k.ComplianceScore).HasPrecision(5, 2);
            b.Property(k => k.OverallScore).HasPrecision(5, 2);
            b.Property(k => k.TotalKm).HasPrecision(18, 2);
            b.Property(k => k.ActualFuelLitre).HasPrecision(18, 2);
            b.Property(k => k.AverageSpeedKph).HasPrecision(18, 2);
            b.Property(k => k.IncentiveAmountVnd).HasPrecision(18, 2);
            b.HasIndex(k => new { k.TenantId, k.DriverId });
            ApplyTenantFilter(b);
        });

        modelBuilder.Entity<DriverViolation>(b =>
        {
            b.HasKey(v => v.Id);
            b.Property(v => v.FineAmountVnd).HasPrecision(18, 2);
            b.Property(v => v.DeductionAmountVnd).HasPrecision(18, 2);
            b.HasIndex(v => new { v.TenantId, v.DriverId, v.Status });
            ApplyTenantFilter(b);
        });

        modelBuilder.Entity<DriverRanking>(b =>
        {
            b.HasKey(r => r.Id);
            b.Property(r => r.TotalScore).HasPrecision(5, 2);
            b.Property(r => r.PreviousRankPosition).HasPrecision(18, 2);
            b.Property(r => r.OnTimeRatePercent).HasPrecision(5, 2);
            b.Property(r => r.SafetyScore).HasPrecision(5, 2);
            b.Property(r => r.CustomerRatingScore).HasPrecision(5, 2);
            b.HasIndex(r => new { r.TenantId, r.DriverId });
            ApplyTenantFilter(b);
        });
    }

    private void ConfigureSafetyEntities(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<SafetyAlert>(b =>
        {
            b.HasKey(a => a.Id);
            b.Property(a => a.AlertCode).IsRequired().HasMaxLength(50);
            b.Property(a => a.Value).HasPrecision(18, 4);
            b.Property(a => a.Threshold).HasPrecision(18, 4);
            b.HasIndex(a => new { a.TenantId, a.Status, a.Severity });
            ApplyTenantFilter(b);
        });

        modelBuilder.Entity<DrivingBehaviorEvent>(b =>
        {
            b.HasKey(e => e.Id);
            b.Property(e => e.Value).HasPrecision(18, 4);
            b.Property(e => e.Threshold).HasPrecision(18, 4);
            b.Property(e => e.FineAmountVnd).HasPrecision(18, 2);
            b.HasIndex(e => new { e.TenantId, e.VehicleId, e.OccurredAtUtc });
            ApplyTenantFilter(b);
        });

        modelBuilder.Entity<AccidentReport>(b =>
        {
            b.HasKey(r => r.Id);
            b.Property(r => r.AccidentCode).IsRequired().HasMaxLength(50);
            b.Property(r => r.VehicleDamageAmountVnd).HasPrecision(18, 2);
            b.Property(r => r.CargoDamageAmountVnd).HasPrecision(18, 2);
            b.Property(r => r.ThirdPartyDamageAmountVnd).HasPrecision(18, 2);
            b.Property(r => r.TotalDamageAmountVnd).HasPrecision(18, 2);
            b.HasIndex(r => new { r.TenantId, r.Status });
            ApplyTenantFilter(b);
        });

        modelBuilder.Entity<InsurancePolicy>(b =>
        {
            b.HasKey(p => p.Id);
            b.Property(p => p.PolicyNumber).IsRequired().HasMaxLength(100);
            b.Property(p => p.PremiumAmountVnd).HasPrecision(18, 2);
            b.Property(p => p.CoverageAmountVnd).HasPrecision(18, 2);
            b.Property(p => p.DeductibleAmountVnd).HasPrecision(18, 2);
            b.HasIndex(p => new { p.TenantId, p.PolicyNumber }).IsUnique();
            ApplyTenantFilter(b);
        });

        modelBuilder.Entity<SosRequest>(b =>
        {
            b.HasKey(r => r.Id);
            b.Property(r => r.RequestCode).IsRequired().HasMaxLength(50);
            b.HasIndex(r => new { r.TenantId, r.Status });
            ApplyTenantFilter(b);
        });

        modelBuilder.Entity<TripRiskAssessment>(b =>
        {
            b.HasKey(a => a.Id);
            b.Property(a => a.Score).HasPrecision(5, 2);
            b.Property(a => a.WeatherRiskScore).HasPrecision(5, 2);
            b.Property(a => a.RouteRiskScore).HasPrecision(5, 2);
            b.Property(a => a.DriverRiskScore).HasPrecision(5, 2);
            b.Property(a => a.CargoRiskScore).HasPrecision(5, 2);
            b.Property(a => a.TrafficRiskScore).HasPrecision(5, 2);
            b.HasIndex(a => new { a.TenantId, a.TripId });
            ApplyTenantFilter(b);
        });

        modelBuilder.Entity<IncidentWorkflow>(b =>
        {
            b.HasKey(w => w.Id);
            b.Property(w => w.WorkflowCode).IsRequired().HasMaxLength(50);
            b.Property(w => w.EscalationLevel).HasPrecision(18, 2);
            b.HasIndex(w => new { w.TenantId, w.Status });
            ApplyTenantFilter(b);
        });

        modelBuilder.Entity<IncidentWorkflowLog>(b =>
        {
            b.HasKey(l => l.Id);
            b.HasIndex(l => new { l.TenantId, l.WorkflowId });
            ApplyTenantFilter(b);
        });
    }

    private void ConfigurePartnerEntities(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<TransportPartner>(b =>
        {
            b.HasKey(p => p.Id);
            b.Property(p => p.PartnerCode).IsRequired().HasMaxLength(50);
            b.Property(p => p.Name).IsRequired().HasMaxLength(200);
            b.Property(p => p.CreditLimitVnd).HasPrecision(18, 2);
            b.HasIndex(p => new { p.TenantId, p.PartnerCode }).IsUnique();
            ApplyTenantFilter(b);
        });

        modelBuilder.Entity<PartnerContract>(b =>
        {
            b.HasKey(c => c.Id);
            b.Property(c => c.ContractCode).IsRequired().HasMaxLength(50);
            b.Property(c => c.RateAmountVnd).HasPrecision(18, 2);
            b.Property(c => c.MinimumCommitmentVnd).HasPrecision(18, 2);
            b.Property(c => c.FuelSurchargePercent).HasPrecision(5, 2);
            b.HasIndex(c => new { c.TenantId, c.ContractCode }).IsUnique();
            ApplyTenantFilter(b);
        });

        modelBuilder.Entity<SubcontractOrder>(b =>
        {
            b.HasKey(s => s.Id);
            b.Property(s => s.SubcontractCode).IsRequired().HasMaxLength(50);
            b.Property(s => s.DistanceKm).HasPrecision(18, 2);
            b.Property(s => s.WeightKg).HasPrecision(18, 2);
            b.Property(s => s.QuotedAmountVnd).HasPrecision(18, 2);
            b.Property(s => s.ActualAmountVnd).HasPrecision(18, 2);
            b.HasIndex(s => new { s.TenantId, s.SubcontractCode }).IsUnique();
            ApplyTenantFilter(b);
        });

        modelBuilder.Entity<PartnerCapability>(b =>
        {
            b.HasKey(c => c.Id);
            b.Property(c => c.MaxPayloadKg).HasPrecision(18, 2);
            b.Property(c => c.PricePerKmVnd).HasPrecision(18, 2);
            b.HasIndex(c => new { c.TenantId, c.PartnerId });
            ApplyTenantFilter(b);
        });

        modelBuilder.Entity<PartnerReconciliation>(b =>
        {
            b.HasKey(r => r.Id);
            b.Property(r => r.ReconciliationCode).IsRequired().HasMaxLength(50);
            b.Property(r => r.TotalDistanceKm).HasPrecision(18, 2);
            b.Property(r => r.FreightAmountVnd).HasPrecision(18, 2);
            b.Property(r => r.FuelSurchargeVnd).HasPrecision(18, 2);
            b.Property(r => r.TollAmountVnd).HasPrecision(18, 2);
            b.Property(r => r.DeductionAmountVnd).HasPrecision(18, 2);
            b.Property(r => r.TotalAmountVnd).HasPrecision(18, 2);
            b.Property(r => r.PaidAmountVnd).HasPrecision(18, 2);
            b.Property(r => r.OutstandingAmountVnd).HasPrecision(18, 2);
            b.HasIndex(r => new { r.TenantId, r.ReconciliationCode });
            ApplyTenantFilter(b);
        });

        modelBuilder.Entity<PartnerPayable>(b =>
        {
            b.HasKey(p => p.Id);
            b.Property(p => p.AmountVnd).HasPrecision(18, 2);
            b.Property(p => p.PaidAmountVnd).HasPrecision(18, 2);
            b.Property(p => p.OutstandingAmountVnd).HasPrecision(18, 2);
            b.HasIndex(p => new { p.TenantId, p.PartnerId, p.Status });
            ApplyTenantFilter(b);
        });

        modelBuilder.Entity<PartnerEvaluation>(b =>
        {
            b.HasKey(e => e.Id);
            b.Property(e => e.OnTimeRatePercent).HasPrecision(5, 2);
            b.Property(e => e.SlaScore).HasPrecision(5, 2);
            b.Property(e => e.QualityScore).HasPrecision(5, 2);
            b.Property(e => e.PriceCompetitivenessScore).HasPrecision(5, 2);
            b.Property(e => e.OverallScore).HasPrecision(5, 2);
            b.HasIndex(e => new { e.TenantId, e.PartnerId });
            ApplyTenantFilter(b);
        });
    }

    private void ConfigureFinanceEntities(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<Receivable>(b =>
        {
            b.HasKey(r => r.Id);
            b.Property(r => r.AmountVnd).HasPrecision(18, 2);
            b.Property(r => r.PaidAmountVnd).HasPrecision(18, 2);
            b.Property(r => r.OutstandingAmountVnd).HasPrecision(18, 2);
            b.Property(r => r.InterestAmountVnd).HasPrecision(18, 2);
            b.HasIndex(r => new { r.TenantId, r.Status, r.DueDateUtc });
            ApplyTenantFilter(b);
        });

        modelBuilder.Entity<CashVoucher>(b =>
        {
            b.HasKey(v => v.Id);
            b.Property(v => v.VoucherCode).IsRequired().HasMaxLength(50);
            b.Property(v => v.AmountVnd).HasPrecision(18, 2);
            b.HasIndex(v => new { v.TenantId, v.VoucherCode }).IsUnique();
            ApplyTenantFilter(b);
        });

        modelBuilder.Entity<TripSettlement>(b =>
        {
            b.HasKey(s => s.Id);
            b.Property(s => s.SettlementCode).IsRequired().HasMaxLength(50);
            b.Property(s => s.RevenueVnd).HasPrecision(18, 2);
            b.Property(s => s.FuelCostVnd).HasPrecision(18, 2);
            b.Property(s => s.TollCostVnd).HasPrecision(18, 2);
            b.Property(s => s.LoadingCostVnd).HasPrecision(18, 2);
            b.Property(s => s.WaitingCostVnd).HasPrecision(18, 2);
            b.Property(s => s.SubcontractCostVnd).HasPrecision(18, 2);
            b.Property(s => s.DriverLaborCostVnd).HasPrecision(18, 2);
            b.Property(s => s.MaintenanceCostVnd).HasPrecision(18, 2);
            b.Property(s => s.OtherCostVnd).HasPrecision(18, 2);
            b.Property(s => s.TotalCostVnd).HasPrecision(18, 2);
            b.Property(s => s.GrossProfitVnd).HasPrecision(18, 2);
            b.Property(s => s.GrossMarginPercent).HasPrecision(5, 2);
            b.HasIndex(s => new { s.TenantId, s.TripId }).IsUnique();
            ApplyTenantFilter(b);
        });

        modelBuilder.Entity<CostNorm>(b =>
        {
            b.HasKey(c => c.Id);
            b.Property(c => c.NormCode).IsRequired().HasMaxLength(50);
            b.Property(c => c.Name).IsRequired().HasMaxLength(200);
            b.Property(c => c.AmountVnd).HasPrecision(18, 2);
            b.Property(c => c.FuelLitrePer100Km).HasPrecision(18, 4);
            b.Property(c => c.FuelPriceVnd).HasPrecision(18, 2);
            b.Property(c => c.TollAmountVnd).HasPrecision(18, 2);
            b.Property(c => c.LoadingAmountVnd).HasPrecision(18, 2);
            b.Property(c => c.DriverLaborAmountVnd).HasPrecision(18, 2);
            b.HasIndex(c => new { c.TenantId, c.NormCode });
            ApplyTenantFilter(b);
        });

        modelBuilder.Entity<OperatingBudget>(b =>
        {
            b.HasKey(bd => bd.Id);
            b.Property(bd => bd.BudgetCode).IsRequired().HasMaxLength(50);
            b.Property(bd => bd.Name).IsRequired().HasMaxLength(200);
            b.Property(bd => bd.PlannedAmountVnd).HasPrecision(18, 2);
            b.Property(bd => bd.ActualAmountVnd).HasPrecision(18, 2);
            b.Property(bd => bd.CommittedAmountVnd).HasPrecision(18, 2);
            b.Property(bd => bd.VarianceAmountVnd).HasPrecision(18, 2);
            b.Property(bd => bd.VariancePercent).HasPrecision(5, 2);
            b.HasIndex(bd => new { bd.TenantId, bd.BudgetCode });
            ApplyTenantFilter(b);
        });

        modelBuilder.Entity<ProfitAnalysis>(b =>
        {
            b.HasKey(p => p.Id);
            b.Property(p => p.TotalDistanceKm).HasPrecision(18, 2);
            b.Property(p => p.RevenueVnd).HasPrecision(18, 2);
            b.Property(p => p.TotalCostVnd).HasPrecision(18, 2);
            b.Property(p => p.GrossProfitVnd).HasPrecision(18, 2);
            b.Property(p => p.GrossMarginPercent).HasPrecision(5, 2);
            b.Property(p => p.RevenuePerTripVnd).HasPrecision(18, 2);
            b.Property(p => p.CostPerKmVnd).HasPrecision(18, 2);
            b.HasIndex(p => new { p.TenantId, p.Dimension, p.DimensionKey });
            ApplyTenantFilter(b);
        });
    }

    private void ConfigureAdminEntities(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<OrganizationUnit>(b =>
        {
            b.HasKey(o => o.Id);
            b.Property(o => o.Code).IsRequired().HasMaxLength(50);
            b.Property(o => o.Name).IsRequired().HasMaxLength(200);
            b.HasIndex(o => new { o.TenantId, o.Code }).IsUnique();
            ApplyTenantFilter(b);
        });

        modelBuilder.Entity<ApprovalWorkflow>(b =>
        {
            b.HasKey(w => w.Id);
            b.Property(w => w.WorkflowCode).IsRequired().HasMaxLength(50);
            b.Property(w => w.Name).IsRequired().HasMaxLength(200);
            b.Property(w => w.AmountThresholdVnd).HasPrecision(18, 2);
            b.HasIndex(w => new { w.TenantId, w.WorkflowCode }).IsUnique();
            ApplyTenantFilter(b);
        });

        modelBuilder.Entity<ApprovalRequest>(b =>
        {
            b.HasKey(r => r.Id);
            b.Property(r => r.RequestCode).IsRequired().HasMaxLength(50);
            b.Property(r => r.AmountVnd).HasPrecision(18, 2);
            b.HasIndex(r => new { r.TenantId, r.Status });
            ApplyTenantFilter(b);
        });

        modelBuilder.Entity<CommonCatalog>(b =>
        {
            b.HasKey(c => c.Id);
            b.Property(c => c.Code).IsRequired().HasMaxLength(100);
            b.Property(c => c.Name).IsRequired().HasMaxLength(200);
            b.Property(c => c.SortOrder).HasPrecision(18, 2);
            b.HasIndex(c => new { c.TenantId, c.Type, c.Code }).IsUnique();
            ApplyTenantFilter(b);
        });

        modelBuilder.Entity<NotificationMessage>(b =>
        {
            b.HasKey(n => n.Id);
            b.Property(n => n.Title).IsRequired().HasMaxLength(300);
            b.HasIndex(n => new { n.TenantId, n.Status });
            ApplyTenantFilter(b);
        });

        modelBuilder.Entity<ApiKey>(b =>
        {
            b.HasKey(k => k.Id);
            b.Property(k => k.KeyName).IsRequired().HasMaxLength(100);
            b.Property(k => k.KeyValue).IsRequired().HasMaxLength(200);
            b.Property(k => k.KeyPrefix).IsRequired().HasMaxLength(20);
            b.HasIndex(k => new { k.TenantId, k.KeyPrefix });
            ApplyTenantFilter(b);
        });

        modelBuilder.Entity<WebhookEndpoint>(b =>
        {
            b.HasKey(w => w.Id);
            b.Property(w => w.Name).IsRequired().HasMaxLength(100);
            b.Property(w => w.Url).IsRequired().HasMaxLength(500);
            b.HasIndex(w => new { w.TenantId, w.Name });
            ApplyTenantFilter(b);
        });

        modelBuilder.Entity<IntegrationConfig>(b =>
        {
            b.HasKey(i => i.Id);
            b.Property(i => i.Name).IsRequired().HasMaxLength(100);
            b.HasIndex(i => new { i.TenantId, i.Name }).IsUnique();
            ApplyTenantFilter(b);
        });

        modelBuilder.Entity<BackupRecord>(b =>
        {
            b.HasKey(b => b.Id);
            b.Property(b => b.BackupCode).IsRequired().HasMaxLength(50);
            b.HasIndex(b => new { b.TenantId, b.BackupCode }).IsUnique();
            ApplyTenantFilter(b);
        });

        modelBuilder.Entity<BusinessRule>(b =>
        {
            b.HasKey(r => r.Id);
            b.Property(r => r.RuleCode).IsRequired().HasMaxLength(50);
            b.Property(r => r.Name).IsRequired().HasMaxLength(200);
            b.Property(r => r.ThresholdValue).HasPrecision(18, 4);
            b.HasIndex(r => new { r.TenantId, r.RuleCode }).IsUnique();
            ApplyTenantFilter(b);
        });

        modelBuilder.Entity<DataScopeAssignment>(b =>
        {
            b.HasKey(s => s.Id);
            b.HasIndex(s => new { s.TenantId, s.UserId });
            ApplyTenantFilter(b);
        });

        modelBuilder.Entity<CustomerLocation>(b =>
        {
            b.HasKey(x => x.Id);
            b.HasIndex(x => new { x.TenantId, x.CustomerId });
            ApplyTenantFilter(b);
        });

        modelBuilder.Entity<TransportRoute>(b =>
        {
            b.HasKey(x => x.Id);
            b.HasIndex(x => new { x.TenantId, x.RouteCode }).IsUnique();
            b.Property(x => x.StandardDistanceKm).HasPrecision(10, 2);
            ApplyTenantFilter(b);
        });

        modelBuilder.Entity<TariffTier>(b =>
        {
            b.HasKey(x => x.Id);
            b.HasIndex(x => new { x.TenantId, x.TransportRouteId });
            b.Property(x => x.MinWeightKg).HasPrecision(10, 2);
            b.Property(x => x.MaxWeightKg).HasPrecision(10, 2);
            b.Property(x => x.BaseRateVnd).HasPrecision(18, 2);
            b.Property(x => x.PerKmRateVnd).HasPrecision(18, 2);
            ApplyTenantFilter(b);
        });

        modelBuilder.Entity<TripExpense>(b =>
        {
            b.HasKey(x => x.Id);
            b.HasIndex(x => new { x.TenantId, x.TripId });
            b.Property(x => x.BudgetedAmountVnd).HasPrecision(18, 2);
            b.Property(x => x.AmountVnd).HasPrecision(18, 2);
            ApplyTenantFilter(b);
        });

        modelBuilder.Entity<PaymentTransaction>(b =>
        {
            b.HasKey(x => x.Id);
            b.HasIndex(x => new { x.TenantId, x.InvoiceId });
            b.Property(x => x.AmountVnd).HasPrecision(18, 2);
            ApplyTenantFilter(b);
        });

        modelBuilder.Entity<RolePermissionEntry>(b =>
        {
            b.HasKey(x => x.Id);
            b.HasIndex(x => new { x.TenantId, x.RoleName, x.ModuleCode }).IsUnique();
            ApplyTenantFilter(b);
        });

        modelBuilder.Entity<DriverChatMessage>(b =>
        {
            b.HasKey(x => x.Id);
            b.HasIndex(x => new { x.TenantId, x.TripId, x.SentAtUtc });
            ApplyTenantFilter(b);
        });
    }
}
