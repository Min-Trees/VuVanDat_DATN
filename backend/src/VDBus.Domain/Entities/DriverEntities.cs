using System;
using VDBus.Domain.Common;
using VDBus.Domain.Enums;

namespace VDBus.Domain.Entities;

/// <summary>Ca lam viec cua tai xe.</summary>
public class DriverShift : BaseEntity, ITenantEntity
{
    public Guid TenantId { get; set; }
    public Guid DriverId { get; set; }
    public string DriverName { get; set; } = string.Empty;

    public DateTime ShiftStartUtc { get; set; }
    public DateTime ShiftEndUtc { get; set; }
    public string ShiftType { get; set; } = "Morning"; // Morning, Afternoon, Night, Split
    public string Status { get; set; } = "Scheduled"; // Scheduled, Working, Completed, Leave

    public Guid? VehicleId { get; set; }
    public string VehicleLicensePlate { get; set; } = string.Empty;
    public decimal PlannedHours { get; set; }
    public decimal ActualHours { get; set; }
    public string Notes { get; set; } = string.Empty;
}

/// <summary>Cham cong theo ca hoac chuyen.</summary>
public class DriverAttendance : BaseEntity, ITenantEntity
{
    public Guid TenantId { get; set; }
    public Guid DriverId { get; set; }
    public string DriverName { get; set; } = string.Empty;
    public Guid? ShiftId { get; set; }
    public Guid? TripId { get; set; }

    public DateTime WorkDate { get; set; }
    public AttendanceStatus Status { get; set; } = AttendanceStatus.Present;
    public DateTime? CheckInAtUtc { get; set; }
    public DateTime? CheckOutAtUtc { get; set; }

    public decimal WorkedHours { get; set; }
    public decimal WorkedMinutes { get; set; }
    public decimal DrivenKm { get; set; }
    public int TripCount { get; set; }
    public decimal OvertimeMinutes { get; set; }
    public string Notes { get; set; } = string.Empty;
}

/// <summary>Luong & thuong cua tai xe.</summary>
public class DriverPayroll : BaseEntity, ITenantEntity
{
    public Guid TenantId { get; set; }
    public Guid DriverId { get; set; }
    public string DriverName { get; set; } = string.Empty;

    public DateTime PeriodStartUtc { get; set; }
    public DateTime PeriodEndUtc { get; set; }
    public PayrollStatus Status { get; set; } = PayrollStatus.Draft;

    public int TripCount { get; set; }
    public decimal TotalDistanceKm { get; set; }
    public decimal TotalRevenueVnd { get; set; }
    public decimal BaseSalaryVnd { get; set; }
    public decimal PerTripBonusVnd { get; set; }
    public decimal PerKmBonusVnd { get; set; }
    public decimal RevenueBonusVnd { get; set; }
    public decimal SafetyBonusVnd { get; set; }
    public decimal FuelBonusVnd { get; set; }
    public decimal OvertimeAmountVnd { get; set; }
    public decimal DeductionAmountVnd { get; set; }

    public decimal GrossPayVnd { get; set; }
    public decimal NetPayVnd { get; set; }
    public decimal AdvanceDeductionVnd { get; set; }
    public Guid? ApprovalId { get; set; }
    public string Notes { get; set; } = string.Empty;
}

/// <summary>Tam ung cho tai xe.</summary>
public class DriverAdvance : BaseEntity, ITenantEntity
{
    public Guid TenantId { get; set; }
    public Guid DriverId { get; set; }
    public string DriverName { get; set; } = string.Empty;

    public decimal AmountVnd { get; set; }
    public AdvanceStatus Status { get; set; } = AdvanceStatus.Requested;
    public string Purpose { get; set; } = string.Empty;

    public DateTime? RequestedAtUtc { get; set; }
    public DateTime? ApprovedAtUtc { get; set; }
    public DateTime? DisbursedAtUtc { get; set; }
    public DateTime? SettledAtUtc { get; set; }

    public decimal SettledAmountVnd { get; set; }
    public Guid? TripId { get; set; }
    public Guid? PayrollId { get; set; }
    public string ApprovedByUserId { get; set; } = string.Empty;
    public string Notes { get; set; } = string.Empty;
}

/// <summary>KPI tai xe.</summary>
public class DriverKpi : BaseEntity, ITenantEntity
{
    public Guid TenantId { get; set; }
    public Guid DriverId { get; set; }
    public string DriverName { get; set; } = string.Empty;

    public DateTime PeriodStartUtc { get; set; }
    public DateTime PeriodEndUtc { get; set; }

    public decimal OnTimeRatePercent { get; set; }
    public decimal SafetyScore { get; set; }
    public decimal FuelEfficiencyScore { get; set; }
    public decimal CustomerRatingScore { get; set; }
    public decimal ComplianceScore { get; set; }
    public decimal OverallScore { get; set; }

    public int TotalTrips { get; set; }
    public int OnTimeTrips { get; set; }
    public int ViolationCount { get; set; }
    public int AccidentCount { get; set; }
    public decimal TotalKm { get; set; }
    public decimal ActualFuelLitre { get; set; }
    public decimal AverageSpeedKph { get; set; }

    /// <summary>Xep hang: A, B, C, D.</summary>
    public string Rank { get; set; } = string.Empty;
    public decimal IncentiveAmountVnd { get; set; }
    public string Notes { get; set; } = string.Empty;
}

/// <summary>Vi pham cua tai xe.</summary>
public class DriverViolation : BaseEntity, ITenantEntity
{
    public Guid TenantId { get; set; }
    public Guid DriverId { get; set; }
    public string DriverName { get; set; } = string.Empty;
    public Guid? VehicleId { get; set; }
    public Guid? TripId { get; set; }

    public ViolationType Type { get; set; } = ViolationType.Speeding;
    public ViolationStatus Status { get; set; } = ViolationStatus.Open;
    public DateTime OccurredAtUtc { get; set; }
    public double Latitude { get; set; }
    public double Longitude { get; set; }

    public decimal FineAmountVnd { get; set; }
    public decimal DeductionAmountVnd { get; set; }
    public int Points { get; set; }
    public string Description { get; set; } = string.Empty;
    public string Notes { get; set; } = string.Empty;
}

/// <summary>Xep hang tai xe theo ky.</summary>
public class DriverRanking : BaseEntity, ITenantEntity
{
    public Guid TenantId { get; set; }
    public Guid DriverId { get; set; }
    public string DriverName { get; set; } = string.Empty;

    public DateTime PeriodStartUtc { get; set; }
    public DateTime PeriodEndUtc { get; set; }
    public int RankPosition { get; set; }
    public decimal TotalScore { get; set; }
    public decimal PreviousRankPosition { get; set; }
    public decimal OnTimeRatePercent { get; set; }
    public decimal SafetyScore { get; set; }
    public decimal CustomerRatingScore { get; set; }
    public int TotalTrips { get; set; }
    public string RewardDescription { get; set; } = string.Empty;
}
