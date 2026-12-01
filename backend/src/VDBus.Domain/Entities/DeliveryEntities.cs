using System;
using VDBus.Domain.Common;
using VDBus.Domain.Enums;

namespace VDBus.Domain.Entities;

/// <summary>Van don (waybill) - thong tin nguoi gui/nguoi nhan.</summary>
public class Waybill : BaseEntity, ITenantEntity
{
    public Guid TenantId { get; set; }
    public string WaybillCode { get; set; } = string.Empty;
    public Guid? OrderId { get; set; }
    public Guid? TripId { get; set; }

    public string SenderName { get; set; } = string.Empty;
    public string SenderPhone { get; set; } = string.Empty;
    public string SenderAddress { get; set; } = string.Empty;
    public string SenderTaxCode { get; set; } = string.Empty;

    public string RecipientName { get; set; } = string.Empty;
    public string RecipientPhone { get; set; } = string.Empty;
    public string RecipientAddress { get; set; } = string.Empty;

    public string OriginProvince { get; set; } = string.Empty;
    public string DestinationProvince { get; set; } = string.Empty;
    public decimal DistanceKm { get; set; }

    public decimal TotalWeightKg { get; set; }
    public decimal TotalVolumeCbm { get; set; }
    public int PackageCount { get; set; }
    public string CargoType { get; set; } = string.Empty;

    public WaybillStatus Status { get; set; } = WaybillStatus.Created;
    public DateTime? IssuedAtUtc { get; set; }
    public DateTime? DeliveredAtUtc { get; set; }

    public decimal FreightAmountVnd { get; set; }
    public decimal CodAmountVnd { get; set; }
    public string Notes { get; set; } = string.Empty;
}

/// <summary>Phieu giao nhan hang hoa (delivery note).</summary>
public class DeliveryNote : BaseEntity, ITenantEntity
{
    public Guid TenantId { get; set; }
    public string NoteCode { get; set; } = string.Empty;
    public Guid? WaybillId { get; set; }
    public Guid? OrderId { get; set; }
    public Guid? TripId { get; set; }

    public DeliveryNoteStatus Status { get; set; } = DeliveryNoteStatus.Draft;

    public int PackageCount { get; set; }
    public decimal TotalWeightKg { get; set; }
    public int DamagedPackageCount { get; set; }
    public int MissingPackageCount { get; set; }

    public string ReceiverName { get; set; } = string.Empty;
    public string ReceiverPhone { get; set; } = string.Empty;
    public string ReceiverIdNumber { get; set; } = string.Empty;
    public DateTime? SignedAtUtc { get; set; }
    public string SignatureHash { get; set; } = string.Empty;

    public string Notes { get; set; } = string.Empty;
    public string DiscrepancyReason { get; set; } = string.Empty;
}

/// <summary>Chu ky dien tu tren van don.</summary>
public class ElectronicSignature : BaseEntity, ITenantEntity
{
    public Guid TenantId { get; set; }
    public Guid? PodRecordId { get; set; }
    public Guid? DeliveryNoteId { get; set; }

    public string SignerName { get; set; } = string.Empty;
    public string SignerRole { get; set; } = string.Empty; // Sender, Recipient, Driver
    public string SignerIdNumber { get; set; } = string.Empty;

    public string SignatureData { get; set; } = string.Empty; // Base64
    public string HashSha256 { get; set; } = string.Empty;
    public SignatureStatus Status { get; set; } = SignatureStatus.Captured;

    public double Latitude { get; set; }
    public double Longitude { get; set; }
    public DateTime SignedAtUtc { get; set; } = DateTime.UtcNow;
    public DateTime? VerifiedAtUtc { get; set; }
    public string VerifiedByUserId { get; set; } = string.Empty;
    public string CertificateNumber { get; set; } = string.Empty;
}

/// <summary>Ma QR / barcode tren kien hang.</summary>
public class PackageCode : BaseEntity, ITenantEntity
{
    public Guid TenantId { get; set; }
    public Guid? WaybillId { get; set; }
    public Guid? OrderId { get; set; }
    public Guid? PackageId { get; set; }

    public string CodeValue { get; set; } = string.Empty;
    public string CodeType { get; set; } = "QR"; // QR, Barcode
    public string BarcodeFormat { get; set; } = string.Empty;

    public bool IsScanned { get; set; }
    public DateTime? ScannedAtUtc { get; set; }
    public string ScannedByUserId { get; set; } = string.Empty;
    public string ScanLocation { get; set; } = string.Empty;
}

/// <summary>Kien hang (package).</summary>
public class PackageItem : BaseEntity, ITenantEntity
{
    public Guid TenantId { get; set; }
    public Guid? WaybillId { get; set; }
    public Guid? OrderId { get; set; }

    public string PackageCode { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public int Quantity { get; set; } = 1;
    public decimal WeightKg { get; set; }
    public decimal LengthCm { get; set; }
    public decimal WidthCm { get; set; }
    public decimal HeightCm { get; set; }
    public decimal VolumeCbm { get; set; }

    public PackageStatus Status { get; set; } = PackageStatus.Pending;
    public string Notes { get; set; } = string.Empty;
}

/// <summary>Hang hoan (tra hang / giao lai).</summary>
public class ReturnGoods : BaseEntity, ITenantEntity
{
    public Guid TenantId { get; set; }
    public string ReturnCode { get; set; } = string.Empty;
    public Guid? OrderId { get; set; }
    public Guid? WaybillId { get; set; }

    public ReturnStatus Status { get; set; } = ReturnStatus.Requested;
    public string Reason { get; set; } = string.Empty;
    public string ReasonCode { get; set; } = string.Empty;

    public decimal WeightKg { get; set; }
    public int PackageCount { get; set; }
    public decimal RefundAmountVnd { get; set; }

    public DateTime? RequestedAtUtc { get; set; }
    public DateTime? ApprovedAtUtc { get; set; }
    public DateTime? ReceivedAtUtc { get; set; }
    public string ApprovedByUserId { get; set; } = string.Empty;
    public string Notes { get; set; } = string.Empty;
}

/// <summary>Su co hang hoa (hu hong, that lac).</summary>
public class CargoIncident : BaseEntity, ITenantEntity
{
    public Guid TenantId { get; set; }
    public string IncidentCode { get; set; } = string.Empty;
    public Guid? OrderId { get; set; }
    public Guid? WaybillId { get; set; }
    public Guid? TripId { get; set; }

    public IncidentType Type { get; set; } = IncidentType.Damage;
    public IncidentStatus Status { get; set; } = IncidentStatus.Open;

    public string Description { get; set; } = string.Empty;
    public decimal AffectedWeightKg { get; set; }
    public int AffectedPackageCount { get; set; }
    public decimal AffectedValueVnd { get; set; }
    public decimal ClaimAmountVnd { get; set; }
    public decimal CompensatedAmountVnd { get; set; }

    public DateTime OccurredAtUtc { get; set; } = DateTime.UtcNow;
    public DateTime? ResolvedAtUtc { get; set; }
    public double Latitude { get; set; }
    public double Longitude { get; set; }

    public string PhotoUrls { get; set; } = string.Empty;
    public string ReportedByUserId { get; set; } = string.Empty;
    public string HandlerUserId { get; set; } = string.Empty;
    public string Notes { get; set; } = string.Empty;
}

/// <summary>Quan ly COD (thu ho).</summary>
public class CodTransaction : BaseEntity, ITenantEntity
{
    public Guid TenantId { get; set; }
    public string TransactionCode { get; set; } = string.Empty;
    public Guid? OrderId { get; set; }
    public Guid? WaybillId { get; set; }
    public Guid? TripId { get; set; }
    public Guid? DriverId { get; set; }

    public decimal AmountVnd { get; set; }
    public decimal FeeAmountVnd { get; set; }
    public CodStatus Status { get; set; } = CodStatus.Pending;

    public DateTime? CollectedAtUtc { get; set; }
    public DateTime? HandedOverAtUtc { get; set; }
    public DateTime? ReconciledAtUtc { get; set; }
    public string HandoverReceiptNumber { get; set; } = string.Empty;
    public string Notes { get; set; } = string.Empty;
}

/// <summary>Kho trung chuyen.</summary>
public class TransitWarehouse : BaseEntity, ITenantEntity
{
    public Guid TenantId { get; set; }
    public string WarehouseCode { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string Address { get; set; } = string.Empty;
    public string Province { get; set; } = string.Empty;
    public double Latitude { get; set; }
    public double Longitude { get; set; }

    public decimal CapacityCbm { get; set; }
    public decimal UsedCapacityCbm { get; set; }
    public bool IsActive { get; set; } = true;
    public string ManagerName { get; set; } = string.Empty;
    public string ManagerPhone { get; set; } = string.Empty;
}

/// <summary>Bien ban nhap xuat kho trung chuyen.</summary>
public class WarehouseTransaction : BaseEntity, ITenantEntity
{
    public Guid TenantId { get; set; }
    public Guid WarehouseId { get; set; }
    public Guid? OrderId { get; set; }
    public Guid? TripId { get; set; }

    public WarehouseStatus Type { get; set; } = WarehouseStatus.In;
    public int PackageCount { get; set; }
    public decimal WeightKg { get; set; }
    public decimal VolumeCbm { get; set; }
    public DateTime OccurredAtUtc { get; set; } = DateTime.UtcNow;
    public string PerformedByUserId { get; set; } = string.Empty;
    public string Notes { get; set; } = string.Empty;
}
