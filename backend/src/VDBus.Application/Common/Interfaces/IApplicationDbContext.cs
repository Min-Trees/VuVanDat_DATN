using System.Threading;
using System.Threading.Tasks;
using Microsoft.EntityFrameworkCore;
using VDBus.Domain.Entities;

namespace VDBus.Application.Common.Interfaces;

public interface IApplicationDbContext
{
    DbSet<Tenant> Tenants { get; }
    DbSet<User> Users { get; }
    DbSet<AuditLog> AuditLogs { get; }
    DbSet<RegulationRule> RegulationRules { get; }

    // Logistics Core Entities
    DbSet<Customer> Customers { get; }
    DbSet<CustomerContactHistory> CustomerContactHistories { get; }
    DbSet<CustomerCreditReview> CustomerCreditReviews { get; }
    DbSet<Vehicle> Vehicles { get; }
    DbSet<Driver> Drivers { get; }
    DbSet<DriverContract> DriverContracts { get; }
    DbSet<DriverDocument> DriverDocuments { get; }
    DbSet<DriverLeaveRequest> DriverLeaveRequests { get; }
    DbSet<ShiftSwapRequest> ShiftSwapRequests { get; }
    DbSet<AttendancePeriod> AttendancePeriods { get; }
    DbSet<Order> Orders { get; }
    DbSet<OrderItem> OrderItems { get; }
    DbSet<Trip> Trips { get; }
    DbSet<Stop> Stops { get; }
    DbSet<PodRecord> PodRecords { get; }
    DbSet<Invoice> Invoices { get; }

    // Phase 2 Telematics, Geofence, Tolls & Routing
    DbSet<Device> Devices { get; }
    DbSet<TelemetryRecord> TelemetryRecords { get; }
    DbSet<Geofence> Geofences { get; }
    DbSet<DetentionRecord> DetentionRecords { get; }
    DbSet<TollTransaction> TollTransactions { get; }
    DbSet<RouteStopPlan> RouteStopPlans { get; }
    DbSet<AxleLoadCalculation> AxleLoadCalculations { get; }

    // Phase 3 Financial, Maintenance, Fuel & Subscription
    DbSet<FuelRecord> FuelRecords { get; }
    DbSet<MaintenanceOrder> MaintenanceOrders { get; }
    DbSet<VehicleDocument> VehicleDocuments { get; }
    DbSet<SubscriptionPlan> SubscriptionPlans { get; }
    DbSet<TenantMeteringRecord> TenantMeteringRecords { get; }

    // Phase 4 - Kinh doanh & Quang ly dich vu
    DbSet<Lead> Leads { get; }
    DbSet<LeadActivity> LeadActivities { get; }
    DbSet<TransportRequest> TransportRequests { get; }
    DbSet<Quotation> Quotations { get; }
    DbSet<TransportContract> TransportContracts { get; }
    DbSet<ContractAmendment> ContractAmendments { get; }
    DbSet<ServicePrice> ServicePrices { get; }
    DbSet<Surcharge> Surcharges { get; }
    DbSet<DiscountPolicy> DiscountPolicies { get; }
    DbSet<ServiceLevelAgreement> ServiceLevelAgreements { get; }
    DbSet<SlaPerformanceMetric> SlaPerformanceMetrics { get; }

    // Phase 4 - Van hanh chuyen
    DbSet<TransportPlan> TransportPlans { get; }
    DbSet<RouteOptimization> RouteOptimizations { get; }
    DbSet<DeliveryStop> DeliveryStops { get; }
    DbSet<ConsolidationGroup> ConsolidationGroups { get; }
    DbSet<ConsolidationItem> ConsolidationItems { get; }
    DbSet<TripHistory> TripHistories { get; }
    DbSet<BackhaulOpportunity> BackhaulOpportunities { get; }
    DbSet<MultiLegShipment> MultiLegShipments { get; }
    DbSet<MultiLegShipmentLeg> MultiLegShipmentLegs { get; }

    // Phase 4 - Giao nhan & hang hoa
    DbSet<Waybill> Waybills { get; }
    DbSet<DeliveryNote> DeliveryNotes { get; }
    DbSet<ElectronicSignature> ElectronicSignatures { get; }
    DbSet<PackageCode> PackageCodes { get; }
    DbSet<PackageItem> PackageItems { get; }
    DbSet<ReturnGoods> ReturnGoods { get; }
    DbSet<CargoIncident> CargoIncidents { get; }
    DbSet<CodTransaction> CodTransactions { get; }
    DbSet<TransitWarehouse> TransitWarehouses { get; }
    DbSet<WarehouseTransaction> WarehouseTransactions { get; }

    // Phase 4 - Doi xe & tai san
    DbSet<AssetDocument> AssetDocuments { get; }
    DbSet<TrailerUnit> TrailerUnits { get; }
    DbSet<TireRecord> TireRecords { get; }
    DbSet<SparePart> SpareParts { get; }
    DbSet<VehicleChecklist> VehicleChecklists { get; }
    DbSet<ChecklistItem> ChecklistItems { get; }
    DbSet<AssetDepreciation> AssetDepreciations { get; }
    DbSet<LeasedVehicle> LeasedVehicles { get; }
    DbSet<VehicleAvailabilitySchedule> VehicleAvailabilitySchedules { get; }

    // Phase 4 - Tai xe & nhan su
    DbSet<DriverShift> DriverShifts { get; }
    DbSet<DriverAttendance> DriverAttendances { get; }
    DbSet<DriverPayroll> DriverPayrolls { get; }
    DbSet<DriverAdvance> DriverAdvances { get; }
    DbSet<DriverKpi> DriverKpis { get; }
    DbSet<DriverViolation> DriverViolations { get; }
    DbSet<DriverRanking> DriverRankings { get; }

    // Phase 4 - An toan & su co
    DbSet<SafetyAlert> SafetyAlerts { get; }
    DbSet<DrivingBehaviorEvent> DrivingBehaviorEvents { get; }
    DbSet<AccidentReport> AccidentReports { get; }
    DbSet<InsurancePolicy> InsurancePolicies { get; }
    DbSet<SosRequest> SosRequests { get; }
    DbSet<TripRiskAssessment> TripRiskAssessments { get; }
    DbSet<IncidentWorkflow> IncidentWorkflows { get; }
    DbSet<IncidentWorkflowLog> IncidentWorkflowLogs { get; }

    // Phase 4 - Nha cung cap & doi tac
    DbSet<TransportPartner> TransportPartners { get; }
    DbSet<PartnerContract> PartnerContracts { get; }
    DbSet<SubcontractOrder> SubcontractOrders { get; }
    DbSet<PartnerCapability> PartnerCapabilities { get; }
    DbSet<PartnerReconciliation> PartnerReconciliations { get; }
    DbSet<PartnerPayable> PartnerPayables { get; }
    DbSet<PartnerEvaluation> PartnerEvaluations { get; }

    // Phase 4 - Tai chinh van tai
    DbSet<Receivable> Receivables { get; }
    DbSet<AccountingPeriod> AccountingPeriods { get; }
    DbSet<ChartOfAccount> ChartOfAccounts { get; }
    DbSet<JournalEntry> JournalEntries { get; }
    DbSet<JournalLine> JournalLines { get; }
    DbSet<CashVoucher> CashVouchers { get; }
    DbSet<TripSettlement> TripSettlements { get; }
    DbSet<CostNorm> CostNorms { get; }
    DbSet<OperatingBudget> OperatingBudgets { get; }
    DbSet<ProfitAnalysis> ProfitAnalyses { get; }

    // Phase 4 - Quan tri he thong
    DbSet<OrganizationUnit> OrganizationUnits { get; }
    DbSet<ApprovalWorkflow> ApprovalWorkflows { get; }
    DbSet<ApprovalRequest> ApprovalRequests { get; }
    DbSet<CommonCatalog> CommonCatalogs { get; }
    DbSet<NotificationMessage> NotificationMessages { get; }
    DbSet<ApiKey> ApiKeys { get; }
    DbSet<WebhookEndpoint> WebhookEndpoints { get; }
    DbSet<IntegrationConfig> IntegrationConfigs { get; }
    DbSet<BackupRecord> BackupRecords { get; }
    DbSet<BusinessRule> BusinessRules { get; }
    DbSet<DataScopeAssignment> DataScopeAssignments { get; }
    DbSet<AppSetting> AppSettings { get; }

    // TransOps Step 4 - Chuan du lieu nghiep vu van tai
    DbSet<CustomerLocation> CustomerLocations { get; }
    DbSet<TransportRoute> TransportRoutes { get; }
    DbSet<TariffTier> TariffTiers { get; }
    DbSet<TripExpense> TripExpenses { get; }
    DbSet<PaymentTransaction> PaymentTransactions { get; }
    DbSet<RolePermissionEntry> RolePermissionEntries { get; }
    DbSet<DriverChatMessage> DriverChatMessages { get; }

    Task<int> SaveChangesAsync(CancellationToken cancellationToken = default);
}
