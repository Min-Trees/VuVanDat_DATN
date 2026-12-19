using System;
using VDBus.Domain.Common;
using VDBus.Domain.Enums;

namespace VDBus.Domain.Entities;

/// <summary>Ky ke toan (thang) - khi da khoa khong cho ghi chung tu moi.</summary>
public class AccountingPeriod : BaseEntity, ITenantEntity
{
    public Guid TenantId { get; set; }
    public string PeriodCode { get; set; } = string.Empty; // yyyy-MM
    public DateTime StartDateUtc { get; set; }
    public DateTime EndDateUtc { get; set; }
    public bool IsClosed { get; set; }
    public DateTime? ClosedAtUtc { get; set; }
    public string? ClosedBy { get; set; }
    public string Notes { get; set; } = string.Empty;
}

/// <summary>Cong no phai thu tu khach hang.</summary>
public class Receivable : BaseEntity, ITenantEntity
{
    public Guid TenantId { get; set; }
    public Guid CustomerId { get; set; }
    public string CustomerName { get; set; } = string.Empty;
    public Guid? InvoiceId { get; set; }
    public string InvoiceCode { get; set; } = string.Empty;

    public decimal AmountVnd { get; set; }
    public decimal PaidAmountVnd { get; set; }
    public decimal OutstandingAmountVnd { get; set; }
    public PayableStatus Status { get; set; } = PayableStatus.Unpaid;

    public DateTime DueDateUtc { get; set; }
    public int OverdueDays { get; set; }
    public decimal InterestAmountVnd { get; set; }
    public string Notes { get; set; } = string.Empty;
}

/// <summary>Phi eu thu / chi.</summary>
public class CashVoucher : BaseEntity, ITenantEntity
{
    public Guid TenantId { get; set; }
    public string VoucherCode { get; set; } = string.Empty;
    public TransactionType Type { get; set; } = TransactionType.Receipt;
    public VoucherStatus Status { get; set; } = VoucherStatus.Draft;

    public Guid? CustomerId { get; set; }
    public string CustomerName { get; set; } = string.Empty;
    public Guid? PartnerId { get; set; }
    public string PartnerName { get; set; } = string.Empty;

    public decimal AmountVnd { get; set; }
    public string PaymentMethod { get; set; } = string.Empty; // Cash, Transfer, VietQR, Card
    public string ReferenceNumber { get; set; } = string.Empty;
    public DateTime VoucherDateUtc { get; set; } = DateTime.UtcNow;

    public string Description { get; set; } = string.Empty;
    public string CreatedByUserId { get; set; } = string.Empty;
    public DateTime? PostedAtUtc { get; set; }
    public string Notes { get; set; } = string.Empty;
}

/// <summary>Quyet toan chuyen xe.</summary>
public class TripSettlement : BaseEntity, ITenantEntity
{
    public Guid TenantId { get; set; }
    public string SettlementCode { get; set; } = string.Empty;
    public Guid TripId { get; set; }
    public string TripCode { get; set; } = string.Empty;
    public Guid? VehicleId { get; set; }
    public Guid? DriverId { get; set; }
    public string DriverName { get; set; } = string.Empty;

    public TripSettlementStatus Status { get; set; } = TripSettlementStatus.Draft;

    public decimal RevenueVnd { get; set; }
    public decimal FuelCostVnd { get; set; }
    public decimal TollCostVnd { get; set; }
    public decimal LoadingCostVnd { get; set; }
    public decimal WaitingCostVnd { get; set; }
    public decimal SubcontractCostVnd { get; set; }
    public decimal DriverLaborCostVnd { get; set; }
    public decimal MaintenanceCostVnd { get; set; }
    public decimal OtherCostVnd { get; set; }

    public decimal TotalCostVnd { get; set; }
    public decimal GrossProfitVnd { get; set; }
    public decimal GrossMarginPercent { get; set; }

    public Guid? ApprovalId { get; set; }
    public DateTime? SettledAtUtc { get; set; }
    public string Notes { get; set; } = string.Empty;
}

/// <summary>Dinh muc chi phi.</summary>
public class CostNorm : BaseEntity, ITenantEntity
{
    public Guid TenantId { get; set; }
    public string NormCode { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public CostNormType Type { get; set; } = CostNormType.PerKm;

    public string VehicleType { get; set; } = string.Empty;
    public string RouteCode { get; set; } = string.Empty;
    public string CargoType { get; set; } = string.Empty;
    public string FromProvince { get; set; } = string.Empty;
    public string ToProvince { get; set; } = string.Empty;

    public decimal AmountVnd { get; set; }
    public decimal FuelLitrePer100Km { get; set; }
    public decimal FuelPriceVnd { get; set; }
    public decimal TollAmountVnd { get; set; }
    public decimal LoadingAmountVnd { get; set; }
    public decimal DriverLaborAmountVnd { get; set; }

    public bool IsActive { get; set; } = true;
    public DateTime? EffectiveFromUtc { get; set; }
    public DateTime? EffectiveToUtc { get; set; }
    public string Notes { get; set; } = string.Empty;
}

/// <summary>Ngan sach van hanh.</summary>
public class OperatingBudget : BaseEntity, ITenantEntity
{
    public Guid TenantId { get; set; }
    public string BudgetCode { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public BudgetStatus Status { get; set; } = BudgetStatus.Draft;

    public DateTime PeriodStartUtc { get; set; }
    public DateTime PeriodEndUtc { get; set; }
    public string CostCategory { get; set; } = string.Empty;

    public decimal PlannedAmountVnd { get; set; }
    public decimal ActualAmountVnd { get; set; }
    public decimal CommittedAmountVnd { get; set; }
    public decimal VarianceAmountVnd { get; set; }
    public decimal VariancePercent { get; set; }

    public Guid? ApprovalId { get; set; }
    public string Notes { get; set; } = string.Empty;
}

/// <summary>Phan tich loi nhuan theo nhieu chieu.</summary>
public class ProfitAnalysis : BaseEntity, ITenantEntity
{
    public Guid TenantId { get; set; }
    public ProfitAnalysisDimension Dimension { get; set; } = ProfitAnalysisDimension.Trip;

    public string DimensionKey { get; set; } = string.Empty;
    public string DimensionName { get; set; } = string.Empty;

    public DateTime PeriodStartUtc { get; set; }
    public DateTime PeriodEndUtc { get; set; }

    public int TripCount { get; set; }
    public decimal TotalDistanceKm { get; set; }
    public decimal RevenueVnd { get; set; }
    public decimal TotalCostVnd { get; set; }
    public decimal GrossProfitVnd { get; set; }
    public decimal GrossMarginPercent { get; set; }
    public decimal RevenuePerTripVnd { get; set; }
    public decimal CostPerKmVnd { get; set; }
}
