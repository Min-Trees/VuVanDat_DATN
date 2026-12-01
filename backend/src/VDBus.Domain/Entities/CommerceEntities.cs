using System;
using VDBus.Domain.Common;
using VDBus.Domain.Enums;

namespace VDBus.Domain.Entities;

/// <summary>Khach hang tiem nang (CRM).</summary>
public class Lead : BaseEntity, ITenantEntity
{
    public Guid TenantId { get; set; }
    public string CompanyName { get; set; } = string.Empty;
    public string ContactName { get; set; } = string.Empty;
    public string PhoneNumber { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string TaxCode { get; set; } = string.Empty;
    public string Address { get; set; } = string.Empty;

    /// <summary>Nguon lead: Website, Referral, Exhibition, ColdCall...</summary>
    public string Source { get; set; } = string.Empty;

    public LeadStatus Status { get; set; } = LeadStatus.New;
    public LeadPriority Priority { get; set; } = LeadPriority.Medium;

    /// <summary>San luong hang thang (dung cho chiet khau tiered).</summary>
    public decimal MonthlyVolumeTon { get; set; }

    /// <summary>Gia tri uoc mo khach hang (VND).</summary>
    public decimal EstimatedValueVnd { get; set; }

    public Guid? ConvertedCustomerId { get; set; }

    /// <summary>Ten nguoi phu trach.</summary>
    public string OwnerUserId { get; set; } = string.Empty;

    public string Notes { get; set; } = string.Empty;
    public DateTime? LastContactedAtUtc { get; set; }
    public DateTime? NextFollowUpAtUtc { get; set; }
    public bool IsActive { get; set; } = true;
}

/// <summary>Lich su tu van / cham soc khach hang.</summary>
public class LeadActivity : BaseEntity, ITenantEntity
{
    public Guid TenantId { get; set; }
    public Guid LeadId { get; set; }
    public string ActivityType { get; set; } = string.Empty; // Call, Meeting, Email, Visit
    public string Title { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public string Outcome { get; set; } = string.Empty;
    public string PerformedByUserId { get; set; } = string.Empty;
    public DateTime PerformedAtUtc { get; set; } = DateTime.UtcNow;
    public DateTime? NextFollowUpAtUtc { get; set; }
}

/// <summary>Yeu cau van chuyen tu khach hang.</summary>
public class TransportRequest : BaseEntity, ITenantEntity
{
    public Guid TenantId { get; set; }
    public string RequestCode { get; set; } = string.Empty;
    public Guid CustomerId { get; set; }
    public string CustomerName { get; set; } = string.Empty;

    public string PickupAddress { get; set; } = string.Empty;
    public double PickupLatitude { get; set; }
    public double PickupLongitude { get; set; }
    public string DeliveryAddress { get; set; } = string.Empty;
    public double DeliveryLatitude { get; set; }
    public double DeliveryLongitude { get; set; }

    public DateTime RequiredPickupAtUtc { get; set; }
    public DateTime? RequiredDeliveryAtUtc { get; set; }

    public decimal WeightKg { get; set; }
    public decimal VolumeCbm { get; set; }
    public string CargoType { get; set; } = string.Empty;
    public string RequiredVehicleType { get; set; } = string.Empty;
    public bool RequiresRefrigeration { get; set; }
    public bool RequiresInsurance { get; set; }
    public bool RequiresCod { get; set; }
    public decimal CodAmountVnd { get; set; }

    public TransportRequestStatus Status { get; set; } = TransportRequestStatus.Draft;
    public Guid? ConvertedOrderId { get; set; }
    public Guid? QuotationId { get; set; }

    public string Notes { get; set; } = string.Empty;
    public string ContactPerson { get; set; } = string.Empty;
    public string ContactPhone { get; set; } = string.Empty;
    public string CreatedByUserId { get; set; } = string.Empty;
}

/// <summary>Bao gia van chuyen.</summary>
public class Quotation : BaseEntity, ITenantEntity
{
    public Guid TenantId { get; set; }
    public string QuotationCode { get; set; } = string.Empty;
    public Guid CustomerId { get; set; }
    public string CustomerName { get; set; } = string.Empty;
    public Guid? TransportRequestId { get; set; }

    public decimal DistanceKm { get; set; }
    public decimal WeightKg { get; set; }
    public decimal VolumeCbm { get; set; }
    public string VehicleType { get; set; } = string.Empty;
    public string CargoType { get; set; } = string.Empty;

    /// <summary>Tien hang hoa.</summary>
    public decimal FreightAmountVnd { get; set; }
    /// <summary>Tien phu phi.</summary>
    public decimal SurchargeAmountVnd { get; set; }
    /// <summary>Tien chiet khau.</summary>
    public decimal DiscountAmountVnd { get; set; }
    public decimal TaxPercent { get; set; } = 10m;
    public decimal TaxAmountVnd { get; set; }
    public decimal TotalAmountVnd { get; set; }

    public QuotationStatus Status { get; set; } = QuotationStatus.Draft;
    public DateTime? ValidUntilUtc { get; set; }
    public Guid? ApprovalId { get; set; }

    public string Notes { get; set; } = string.Empty;
    public string CreatedByUserId { get; set; } = string.Empty;
}

/// <summary>Hop dong van chuyen voi khach hang.</summary>
public class TransportContract : BaseEntity, ITenantEntity
{
    public Guid TenantId { get; set; }
    public string ContractCode { get; set; } = string.Empty;
    public Guid CustomerId { get; set; }
    public string CustomerName { get; set; } = string.Empty;

    public ContractType Type { get; set; } = ContractType.PerKm;
    public ContractStatus Status { get; set; } = ContractStatus.Draft;

    public DateTime EffectiveFromUtc { get; set; }
    public DateTime EffectiveToUtc { get; set; }

    public decimal RateAmountVnd { get; set; }
    public string RateUnit { get; set; } = string.Empty; // km, chuyen, tan, thang
    public decimal DiscountPercent { get; set; }
    public decimal CreditLimitVnd { get; set; }
    public int PaymentTermDays { get; set; } = 30;

    /// <summary>So luong phu luc.</summary>
    public int AmendmentCount { get; set; }

    public Guid? ApprovalId { get; set; }
    public string SignedByName { get; set; } = string.Empty;
    public DateTime? SignedAtUtc { get; set; }
    public string Notes { get; set; } = string.Empty;
}

/// <summary>Phu luc hop dong.</summary>
public class ContractAmendment : BaseEntity, ITenantEntity
{
    public Guid TenantId { get; set; }
    public Guid ContractId { get; set; }
    public int AmendmentNumber { get; set; }
    public string Title { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public decimal NewRateAmountVnd { get; set; }
    public DateTime EffectiveFromUtc { get; set; }
    public DateTime? EffectiveToUtc { get; set; }
    public string ApprovedByUserId { get; set; } = string.Empty;
}

/// <summary>Bang gia dich vu theo khach hang / tuyến / loai hang.</summary>
public class ServicePrice : BaseEntity, ITenantEntity
{
    public Guid TenantId { get; set; }
    public string PriceCode { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;

    /// <summary>Neu co, gia rieng cho khach hang nay.</summary>
    public Guid? CustomerId { get; set; }
    public string CustomerName { get; set; } = string.Empty;

    /// <summary>Neu co, gia rieng cho tuyến nay.</summary>
    public string RouteCode { get; set; } = string.Empty;
    public string RouteName { get; set; } = string.Empty;
    public string FromProvince { get; set; } = string.Empty;
    public string ToProvince { get; set; } = string.Empty;

    public string VehicleType { get; set; } = string.Empty;
    public string CargoType { get; set; } = string.Empty;

    public decimal BaseAmountVnd { get; set; }
    public decimal PerKmAmountVnd { get; set; }
    public decimal PerKgAmountVnd { get; set; }
    public decimal PerTripAmountVnd { get; set; }
    public decimal MinChargeAmountVnd { get; set; }

    public bool IsActive { get; set; } = true;
    public DateTime? EffectiveFromUtc { get; set; }
    public DateTime? EffectiveToUtc { get; set; }
}

/// <summary>Phu phi van chuyen.</summary>
public class Surcharge : BaseEntity, ITenantEntity
{
    public Guid TenantId { get; set; }
    public string SurchargeCode { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public SurchargeType Type { get; set; } = SurchargeType.Other;

    /// <summary>Don vi tinh: theo gio, theo tan, theo chuyen, theo km.</summary>
    public string Unit { get; set; } = string.Empty;
    public decimal RateAmountVnd { get; set; }

    /// <summary>So gio cho phep mien phi.</summary>
    public decimal FreeThreshold { get; set; }

    public SurchargeStatus Status { get; set; } = SurchargeStatus.Pending;
    public Guid? TripId { get; set; }
    public Guid? OrderId { get; set; }
    public Guid? CustomerId { get; set; }
    public DateTime? OccurredAtUtc { get; set; }
    public decimal Quantity { get; set; }
    public decimal AmountVnd { get; set; }
    public string Reason { get; set; } = string.Empty;
    public Guid? ApprovalId { get; set; }
}

/// <summary>Chinh sach chiet khau.</summary>
public class DiscountPolicy : BaseEntity, ITenantEntity
{
    public Guid TenantId { get; set; }
    public string PolicyCode { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;

    public Guid? CustomerId { get; set; }
    public Guid? ContractId { get; set; }
    public DiscountType Type { get; set; } = DiscountType.Percentage;

    public decimal DiscountPercent { get; set; }
    public decimal DiscountAmountVnd { get; set; }

    /// <summary>San luong toi thieu de duoc chiet khau (cho Tiered).</summary>
    public decimal MinVolumeTon { get; set; }
    public decimal MaxVolumeTon { get; set; }

    public DiscountStatus Status { get; set; } = DiscountStatus.Active;
    public DateTime? EffectiveFromUtc { get; set; }
    public DateTime? EffectiveToUtc { get; set; }
    public string Notes { get; set; } = string.Empty;
}

/// <summary>Cam ket SLA voi khach hang.</summary>
public class ServiceLevelAgreement : BaseEntity, ITenantEntity
{
    public Guid TenantId { get; set; }
    public string SlaCode { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public Guid CustomerId { get; set; }
    public string CustomerName { get; set; } = string.Empty;

    /// <summary>Thoi gian giao hang cam ket (gio).</summary>
    public decimal DeliveryTimeCommitmentHours { get; set; }
    /// <summary>Ty le giao dung han cam ket (%).</summary>
    public decimal OnTimeDeliveryRatePercent { get; set; }
    /// <summary>Ty le hong hang toi da cam ket (%).</summary>
    public decimal DamageRateCommitmentPercent { get; set; }
    /// <summary>Thoi gian phan hoi kinh doanh (phut).</summary>
    public decimal ResponseTimeMinutes { get; set; }

    public SlaStatus Status { get; set; } = SlaStatus.Active;
    public DateTime EffectiveFromUtc { get; set; }
    public DateTime? EffectiveToUtc { get; set; }

    /// <summary>Tien phat vi vi pham SLA (VND).</summary>
    public decimal PenaltyAmountVnd { get; set; }
    public string Notes { get; set; } = string.Empty;
}

/// <summary>Chi so SLA hien tai cua khach hang.</summary>
public class SlaPerformanceMetric : BaseEntity, ITenantEntity
{
    public Guid TenantId { get; set; }
    public Guid SlaId { get; set; }
    public Guid CustomerId { get; set; }
    public DateTime PeriodStartUtc { get; set; }
    public DateTime PeriodEndUtc { get; set; }

    public int TotalOrders { get; set; }
    public int OnTimeOrders { get; set; }
    public int LateOrders { get; set; }
    public int DamagedOrders { get; set; }
    public decimal ActualOnTimeRatePercent { get; set; }
    public decimal ActualDamageRatePercent { get; set; }
    public decimal AverageResponseMinutes { get; set; }
    public decimal AverageDelayMinutes { get; set; }
    public decimal PenaltyAmountVnd { get; set; }
    public bool IsBreached { get; set; }
}
