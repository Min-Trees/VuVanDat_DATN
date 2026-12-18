using System;
using VDBus.Domain.Common;
using VDBus.Domain.Enums;

namespace VDBus.Domain.Entities;

public class CustomerLocation : BaseEntity, ITenantEntity
{
    public Guid TenantId { get; set; }
    public Guid CustomerId { get; set; }
    public string Name { get; set; } = string.Empty;
    public string Address { get; set; } = string.Empty;
    public double Latitude { get; set; }
    public double Longitude { get; set; }
    public string ContactName { get; set; } = string.Empty;
    public string ContactPhone { get; set; } = string.Empty;
    public string LocationType { get; set; } = "Warehouse"; // Warehouse, Store, Port, Factory
}

public class TransportRoute : BaseEntity, ITenantEntity
{
    public Guid TenantId { get; set; }
    public string RouteCode { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string OriginProvince { get; set; } = string.Empty;
    public string DestinationProvince { get; set; } = string.Empty;
    public string OriginAddress { get; set; } = string.Empty;
    public string DestinationAddress { get; set; } = string.Empty;
    public decimal StandardDistanceKm { get; set; }
    public int StandardDurationMinutes { get; set; }
    public bool IsActive { get; set; } = true;
}

public class TariffTier : BaseEntity, ITenantEntity
{
    public Guid TenantId { get; set; }
    public Guid TransportRouteId { get; set; }
    public VehicleType VehicleType { get; set; } = VehicleType.MediumTruck;
    public decimal MinWeightKg { get; set; }
    public decimal MaxWeightKg { get; set; }
    public decimal BaseRateVnd { get; set; }
    public decimal PerKmRateVnd { get; set; }
    public string TimeWindowLabel { get; set; } = "Cả ngày";
    public DateTime EffectiveFromUtc { get; set; } = DateTime.UtcNow.AddMonths(-6);
    public DateTime? EffectiveToUtc { get; set; }
    public bool IsActive { get; set; } = true;
}

public class TripExpense : BaseEntity, ITenantEntity
{
    public Guid TenantId { get; set; }
    public string ExpenseCode { get; set; } = string.Empty;
    public Guid TripId { get; set; }
    public Guid? VehicleId { get; set; }
    public Guid? DriverId { get; set; }
    public string Category { get; set; } = "Fuel"; // Fuel, Toll, Loading, Accommodation, Penalty, Repair
    public decimal BudgetedAmountVnd { get; set; }
    public decimal AmountVnd { get; set; }
    public string? ReceiptUrl { get; set; }
    public string Description { get; set; } = string.Empty;
    public string ApprovalStatus { get; set; } = "Pending"; // Pending, Approved, Rejected
    public string? ApprovedBy { get; set; }
    public DateTime? ApprovedAtUtc { get; set; }
    public bool IsLocked { get; set; }
}

public class PaymentTransaction : BaseEntity, ITenantEntity
{
    public Guid TenantId { get; set; }
    public Guid InvoiceId { get; set; }
    public Guid CustomerId { get; set; }
    public decimal AmountVnd { get; set; }
    public string PaymentMethod { get; set; } = "BankTransfer"; // BankTransfer, VietQR, Cash
    public string ReferenceCode { get; set; } = string.Empty;
    public DateTime PaidAtUtc { get; set; } = DateTime.UtcNow;
    public string Notes { get; set; } = string.Empty;
}

public class RolePermissionEntry : BaseEntity, ITenantEntity
{
    public Guid TenantId { get; set; }
    public string RoleName { get; set; } = string.Empty;
    public string ModuleCode { get; set; } = string.Empty;
    public bool CanView { get; set; }
    public bool CanCreate { get; set; }
    public bool CanUpdate { get; set; }
    public bool CanDelete { get; set; }
    public bool CanApprove { get; set; }
    public bool CanExport { get; set; }
}

public class DriverChatMessage : BaseEntity, ITenantEntity
{
    public Guid TenantId { get; set; }
    public Guid TripId { get; set; }
    public string SenderUserId { get; set; } = string.Empty;
    public string SenderName { get; set; } = string.Empty;
    public string SenderRole { get; set; } = "Driver";
    public string Message { get; set; } = string.Empty;
    public string? AttachmentUrl { get; set; }
    public DateTime SentAtUtc { get; set; } = DateTime.UtcNow;
    public bool IsRead { get; set; }
}
