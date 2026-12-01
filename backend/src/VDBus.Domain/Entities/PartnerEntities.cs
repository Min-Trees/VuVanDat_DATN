using System;
using VDBus.Domain.Common;
using VDBus.Domain.Enums;

namespace VDBus.Domain.Entities;

/// <summary>Ho so doi tac van tai (nha xe, thue ngoai).</summary>
public class TransportPartner : BaseEntity, ITenantEntity
{
    public Guid TenantId { get; set; }
    public string PartnerCode { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public PartnerType Type { get; set; } = PartnerType.Carrier;

    public string TaxCode { get; set; } = string.Empty;
    public string Address { get; set; } = string.Empty;
    public string Province { get; set; } = string.Empty;
    public string ContactName { get; set; } = string.Empty;
    public string ContactPhone { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;

    public int VehicleCount { get; set; }
    public int DriverCount { get; set; }
    public decimal CreditLimitVnd { get; set; }
    public int PaymentTermDays { get; set; } = 30;
    public bool IsActive { get; set; } = true;
    public string Notes { get; set; } = string.Empty;
}

/// <summary>Hop dong voi doi tac.</summary>
public class PartnerContract : BaseEntity, ITenantEntity
{
    public Guid TenantId { get; set; }
    public string ContractCode { get; set; } = string.Empty;
    public Guid PartnerId { get; set; }
    public string PartnerName { get; set; } = string.Empty;

    public PartnerContractStatus Status { get; set; } = PartnerContractStatus.Active;
    public DateTime EffectiveFromUtc { get; set; }
    public DateTime EffectiveToUtc { get; set; }

    /// <summary>Bang gia thue (VND/km hoac VND/chuyen).</summary>
    public decimal RateAmountVnd { get; set; }
    public string RateUnit { get; set; } = string.Empty;
    public decimal MinimumCommitmentVnd { get; set; }
    public decimal FuelSurchargePercent { get; set; }
    public decimal TollsIncluded { get; set; }
    public string Notes { get; set; } = string.Empty;
}

/// <summary>Don thue van chuyen cho nha thau.</summary>
public class SubcontractOrder : BaseEntity, ITenantEntity
{
    public Guid TenantId { get; set; }
    public string SubcontractCode { get; set; } = string.Empty;
    public Guid PartnerId { get; set; }
    public string PartnerName { get; set; } = string.Empty;
    public Guid? OrderId { get; set; }
    public string OrderCode { get; set; } = string.Empty;
    public Guid? TripId { get; set; }

    public SubcontractStatus Status { get; set; } = SubcontractStatus.Requested;
    public string FromLocation { get; set; } = string.Empty;
    public string ToLocation { get; set; } = string.Empty;
    public decimal DistanceKm { get; set; }
    public decimal WeightKg { get; set; }
    public string VehicleType { get; set; } = string.Empty;

    public decimal QuotedAmountVnd { get; set; }
    public decimal ActualAmountVnd { get; set; }
    public DateTime? RequestedAtUtc { get; set; }
    public DateTime? AcceptedAtUtc { get; set; }
    public DateTime? CompletedAtUtc { get; set; }
    public string Notes { get; set; } = string.Empty;
}

/// <summary>Nang luc ho tro cua doi tac.</summary>
public class PartnerCapability : BaseEntity, ITenantEntity
{
    public Guid TenantId { get; set; }
    public Guid PartnerId { get; set; }
    public string PartnerName { get; set; } = string.Empty;

    public string VehicleType { get; set; } = string.Empty;
    public string Province { get; set; } = string.Empty;
    public string RouteCode { get; set; } = string.Empty;

    public int VehicleCount { get; set; }
    public decimal MaxPayloadKg { get; set; }
    public bool SupportsRefrigeration { get; set; }
    public bool SupportsOversize { get; set; }
    public bool SupportsHazmat { get; set; }
    public decimal PricePerKmVnd { get; set; }
    public string Notes { get; set; } = string.Empty;
}

/// <summary>Doi soat nha cung cap.</summary>
public class PartnerReconciliation : BaseEntity, ITenantEntity
{
    public Guid TenantId { get; set; }
    public string ReconciliationCode { get; set; } = string.Empty;
    public Guid PartnerId { get; set; }
    public string PartnerName { get; set; } = string.Empty;

    public DateTime PeriodStartUtc { get; set; }
    public DateTime PeriodEndUtc { get; set; }

    public int SubcontractCount { get; set; }
    public decimal TotalDistanceKm { get; set; }
    public decimal FreightAmountVnd { get; set; }
    public decimal FuelSurchargeVnd { get; set; }
    public decimal TollAmountVnd { get; set; }
    public decimal DeductionAmountVnd { get; set; }
    public decimal TotalAmountVnd { get; set; }
    public decimal PaidAmountVnd { get; set; }
    public decimal OutstandingAmountVnd { get; set; }

    public string Status { get; set; } = "Pending";
    public DateTime? ReconciledAtUtc { get; set; }
    public string Notes { get; set; } = string.Empty;
}

/// <summary>Cong no phai tra doi tac.</summary>
public class PartnerPayable : BaseEntity, ITenantEntity
{
    public Guid TenantId { get; set; }
    public Guid PartnerId { get; set; }
    public string PartnerName { get; set; } = string.Empty;
    public Guid? ReconciliationId { get; set; }
    public Guid? SubcontractId { get; set; }

    public decimal AmountVnd { get; set; }
    public decimal PaidAmountVnd { get; set; }
    public decimal OutstandingAmountVnd { get; set; }
    public PayableStatus Status { get; set; } = PayableStatus.Unpaid;
    public DateTime DueDateUtc { get; set; }
    public string PaymentReference { get; set; } = string.Empty;
    public DateTime? PaidAtUtc { get; set; }
    public string Notes { get; set; } = string.Empty;
}

/// <summary>Danh gia doi tac theo SLA.</summary>
public class PartnerEvaluation : BaseEntity, ITenantEntity
{
    public Guid TenantId { get; set; }
    public Guid PartnerId { get; set; }
    public string PartnerName { get; set; } = string.Empty;

    public DateTime PeriodStartUtc { get; set; }
    public DateTime PeriodEndUtc { get; set; }
    public PartnerRatingStatus Status { get; set; } = PartnerRatingStatus.Draft;

    public int TotalSubcontracts { get; set; }
    public int OnTimeSubcontracts { get; set; }
    public int LateSubcontracts { get; set; }
    public int IncidentCount { get; set; }

    public decimal OnTimeRatePercent { get; set; }
    public decimal SlaScore { get; set; }
    public decimal QualityScore { get; set; }
    public decimal PriceCompetitivenessScore { get; set; }
    public decimal OverallScore { get; set; }
    public string Grade { get; set; } = string.Empty;
    public string EvaluatedByUserId { get; set; } = string.Empty;
    public string Notes { get; set; } = string.Empty;
}
