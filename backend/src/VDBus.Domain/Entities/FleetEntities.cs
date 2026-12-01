using System;
using VDBus.Domain.Common;
using VDBus.Domain.Enums;

namespace VDBus.Domain.Entities;

/// <summary>Ho so phuong tien (dang ky, bao hiem...).</summary>
public class AssetDocument : BaseEntity, ITenantEntity
{
    public Guid TenantId { get; set; }
    public Guid VehicleId { get; set; }
    public string LicensePlate { get; set; } = string.Empty;

    public AssetDocumentType Type { get; set; } = AssetDocumentType.Registration;
    public string DocumentNumber { get; set; } = string.Empty;
    public string Issuer { get; set; } = string.Empty;
    public DateTime IssuedDate { get; set; }
    public DateTime ExpiryDate { get; set; }

    public decimal PremiumAmountVnd { get; set; }
    public decimal CoverageAmountVnd { get; set; }
    public string Notes { get; set; } = string.Empty;
}

/// <summary>Quan ly ro-mooc.</summary>
public class TrailerUnit : BaseEntity, ITenantEntity
{
    public Guid TenantId { get; set; }
    public string LicensePlate { get; set; } = string.Empty;
    public string TrailerType { get; set; } = string.Empty;

    /// <summary>Phuong tien keo (tractor).</summary>
    public Guid? TractorVehicleId { get; set; }
    public string TractorLicensePlate { get; set; } = string.Empty;

    public decimal MaxPayloadKg { get; set; }
    public decimal CargoVolumeCbm { get; set; }
    public decimal LengthM { get; set; }
    public DateTime? CoupledAtUtc { get; set; }
    public DateTime? DecoupledAtUtc { get; set; }
    public bool IsActive { get; set; } = true;
    public string Notes { get; set; } = string.Empty;
}

/// <summary>Quan ly lop xe.</summary>
public class TireRecord : BaseEntity, ITenantEntity
{
    public Guid TenantId { get; set; }
    public Guid VehicleId { get; set; }
    public string LicensePlate { get; set; } = string.Empty;

    public string AxlePosition { get; set; } = string.Empty; // Front, Rear, Spare
    public string TireBrand { get; set; } = string.Empty;
    public string TireSize { get; set; } = string.Empty;
    public decimal TreadDepthMm { get; set; }
    public int ManufactureYear { get; set; }
    public int TotalKmDriven { get; set; }

    public DateTime? InstalledAtUtc { get; set; }
    public DateTime? LastRotationAtUtc { get; set; }
    public DateTime? NextRotationDueUtc { get; set; }
    public decimal MinTreadDepthMm { get; set; } = 1.6m;
    public bool NeedsReplacement { get; set; }
    public string Notes { get; set; } = string.Empty;
}

/// <summary>Phu tung (spare parts).</summary>
public class SparePart : BaseEntity, ITenantEntity
{
    public Guid TenantId { get; set; }
    public string PartCode { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string Category { get; set; } = string.Empty;
    public string Unit { get; set; } = string.Empty;

    public int QuantityInStock { get; set; }
    public int MinimumStockLevel { get; set; }
    public decimal UnitPriceVnd { get; set; }
    public string WarehouseLocation { get; set; } = string.Empty;
    public SparePartStatus Status { get; set; } = SparePartStatus.InStock;
    public string SupplierName { get; set; } = string.Empty;
    public string Notes { get; set; } = string.Empty;
}

/// <summary>Checklist phuong tien truoc/sau chuyen.</summary>
public class VehicleChecklist : BaseEntity, ITenantEntity
{
    public Guid TenantId { get; set; }
    public Guid VehicleId { get; set; }
    public string LicensePlate { get; set; } = string.Empty;
    public Guid? TripId { get; set; }
    public Guid? DriverId { get; set; }

    /// <summary>PreTrip hoac PostTrip.</summary>
    public string ChecklistType { get; set; } = "PreTrip";
    public ChecklistStatus Status { get; set; } = ChecklistStatus.NotStarted;

    public int TotalItems { get; set; }
    public int PassedItems { get; set; }
    public int FailedItems { get; set; }
    public decimal CompletionPercent { get; set; }

    public DateTime? StartedAtUtc { get; set; }
    public DateTime? CompletedAtUtc { get; set; }
    public string DriverSignatureHash { get; set; } = string.Empty;
    public string InspectorUserId { get; set; } = string.Empty;
    public string Notes { get; set; } = string.Empty;
}

/// <summary>Muc kiem tra checklist.</summary>
public class ChecklistItem : BaseEntity, ITenantEntity
{
    public Guid TenantId { get; set; }
    public Guid ChecklistId { get; set; }
    public string ItemCode { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string Category { get; set; } = string.Empty; // Documents, Tires, Lights, Brakes, Safety
    public bool IsPassed { get; set; }
    public string Note { get; set; } = string.Empty;
    public bool IsCritical { get; set; }
}

/// <summary>Quan ly tai san (khau hao, gia tri con lai).</summary>
public class AssetDepreciation : BaseEntity, ITenantEntity
{
    public Guid TenantId { get; set; }
    public Guid VehicleId { get; set; }
    public string LicensePlate { get; set; } = string.Empty;

    public decimal PurchasePriceVnd { get; set; }
    public decimal ResidualValueVnd { get; set; }
    public DateTime PurchaseDateUtc { get; set; }
    public int UsefulLifeMonths { get; set; }
    public string DepreciationMethod { get; set; } = "StraightLine";

    public decimal AccumulatedDepreciationVnd { get; set; }
    public decimal BookValueVnd { get; set; }
    public decimal AnnualDepreciationVnd { get; set; }
    public DateTime? LastCalculatedAtUtc { get; set; }
    public string Notes { get; set; } = string.Empty;
}

/// <summary>Hop dong thue xe.</summary>
public class LeasedVehicle : BaseEntity, ITenantEntity
{
    public Guid TenantId { get; set; }
    public Guid VehicleId { get; set; }
    public string LicensePlate { get; set; } = string.Empty;

    public string LessorName { get; set; } = string.Empty;
    public string LessorTaxCode { get; set; } = string.Empty;
    public LeaseContractStatus ContractStatus { get; set; } = LeaseContractStatus.Active;

    public DateTime ContractStartUtc { get; set; }
    public DateTime ContractEndUtc { get; set; }
    public decimal MonthlyFeeVnd { get; set; }
    public decimal DepositAmountVnd { get; set; }
    public decimal TotalContractValueVnd { get; set; }

    public LeasedVehicleStatus Status { get; set; } = LeasedVehicleStatus.Active;
    public string Notes { get; set; } = string.Empty;
}

/// <summary>Lich kha dung cua phuong tien.</summary>
public class VehicleAvailabilitySchedule : BaseEntity, ITenantEntity
{
    public Guid TenantId { get; set; }
    public Guid VehicleId { get; set; }
    public string LicensePlate { get; set; } = string.Empty;

    public VehicleAvailability Status { get; set; } = VehicleAvailability.Idle;
    public DateTime AvailableFromUtc { get; set; }
    public DateTime AvailableToUtc { get; set; }
    public Guid? TripId { get; set; }
    public Guid? DriverId { get; set; }
    public string Reason { get; set; } = string.Empty;
    public string Notes { get; set; } = string.Empty;
}
