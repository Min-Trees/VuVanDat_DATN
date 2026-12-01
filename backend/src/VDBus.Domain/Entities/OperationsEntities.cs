using System;
using VDBus.Domain.Common;
using VDBus.Domain.Enums;

namespace VDBus.Domain.Entities;

/// <summary>Ke hoach van tai theo ky (ngay/tuan/thang).</summary>
public class TransportPlan : BaseEntity, ITenantEntity
{
    public Guid TenantId { get; set; }
    public string PlanCode { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;

    public DateTime PeriodStartUtc { get; set; }
    public DateTime PeriodEndUtc { get; set; }
    /// <summary>Ky: Daily, Weekly, Monthly.</summary>
    public string PeriodType { get; set; } = "Weekly";

    public TransportPlanStatus Status { get; set; } = TransportPlanStatus.Draft;

    public int PlannedTripCount { get; set; }
    public int ActualTripCount { get; set; }
    public decimal PlannedDistanceKm { get; set; }
    public decimal ActualDistanceKm { get; set; }
    public decimal PlannedRevenueVnd { get; set; }
    public decimal PlannedCostVnd { get; set; }

    public string Notes { get; set; } = string.Empty;
    public string CreatedByUserId { get; set; } = string.Empty;
}

/// <summary>Bien toan tu toi uu tuyến duong.</summary>
public class RouteOptimization : BaseEntity, ITenantEntity
{
    public Guid TenantId { get; set; }
    public string OptimizationCode { get; set; } = string.Empty;
    public Guid? TripId { get; set; }
    public RouteOptimizationObjective Objective { get; set; } = RouteOptimizationObjective.Balanced;

    public decimal OriginalDistanceKm { get; set; }
    public decimal OptimizedDistanceKm { get; set; }
    public decimal SavedDistanceKm { get; set; }
    public decimal OriginalDurationMinutes { get; set; }
    public decimal OptimizedDurationMinutes { get; set; }
    public decimal SavedDurationMinutes { get; set; }
    public decimal OriginalCostVnd { get; set; }
    public decimal OptimizedCostVnd { get; set; }
    public decimal SavedCostVnd { get; set; }

    public int StopsReordered { get; set; }
    public string AlgorithmUsed { get; set; } = string.Empty;
    public string Notes { get; set; } = string.Empty;
}

/// <summary>Diem giao nhan trong hanh trinh.</summary>
public class DeliveryStop : BaseEntity, ITenantEntity
{
    public Guid TenantId { get; set; }
    public Guid TripId { get; set; }
    public Guid? OrderId { get; set; }
    public string StopCode { get; set; } = string.Empty;

    public StopType Type { get; set; } = StopType.Delivery;
    public int SequenceOrder { get; set; }

    public string Address { get; set; } = string.Empty;
    public double Latitude { get; set; }
    public double Longitude { get; set; }

    public string ContactName { get; set; } = string.Empty;
    public string ContactPhone { get; set; } = string.Empty;

    public DateTime? PlannedArrivalUtc { get; set; }
    public DateTime? ActualArrivalUtc { get; set; }
    public DateTime? PlannedDepartureUtc { get; set; }
    public DateTime? ActualDepartureUtc { get; set; }

    /// <summary>Thoi gian cho (phut) thuc te.</summary>
    public decimal WaitingMinutes { get; set; }

    /// <summary>ETA ban dau va ETA cap nhat.</summary>
    public DateTime? EstimatedArrivalUtc { get; set; }
    public decimal ConfidencePercent { get; set; }

    public string Status { get; set; } = "Pending";
    public string Notes { get; set; } = string.Empty;
}

/// <summary>Chuyen (chung) van chuyen gom nhieu don hang.</summary>
public class ConsolidationGroup : BaseEntity, ITenantEntity
{
    public Guid TenantId { get; set; }
    public string GroupCode { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;

    public Guid? TripId { get; set; }
    public Guid? VehicleId { get; set; }
    public Guid? DriverId { get; set; }

    public ConsolidationStrategy Strategy { get; set; } = ConsolidationStrategy.ByRoute;
    public ConsolidationStatus Status { get; set; } = ConsolidationStatus.Draft;

    public int OrderCount { get; set; }
    public decimal TotalWeightKg { get; set; }
    public decimal TotalVolumeCbm { get; set; }
    public decimal TotalDistanceKm { get; set; }
    public decimal CapacityUtilizationPercent { get; set; }

    public DateTime? PlannedDepartureUtc { get; set; }
    public string Notes { get; set; } = string.Empty;
}

/// <summary>Dong gop don hang vao nhom ghep.</summary>
public class ConsolidationItem : BaseEntity, ITenantEntity
{
    public Guid TenantId { get; set; }
    public Guid GroupId { get; set; }
    public Guid OrderId { get; set; }
    public string OrderCode { get; set; } = string.Empty;
    public decimal WeightKg { get; set; }
    public decimal VolumeCbm { get; set; }
    public int StopSequence { get; set; }
    public string Notes { get; set; } = string.Empty;
}

/// <summary>Lich su hanh trinh chuyen (nhat ky van hanh).</summary>
public class TripHistory : BaseEntity, ITenantEntity
{
    public Guid TenantId { get; set; }
    public Guid TripId { get; set; }
    public TripHistoryStatus Status { get; set; } = TripHistoryStatus.Scheduled;

    public DateTime OccurredAtUtc { get; set; } = DateTime.UtcNow;
    public double Latitude { get; set; }
    public double Longitude { get; set; }
    public int OdometerKm { get; set; }
    public int SpeedKph { get; set; }

    public string Description { get; set; } = string.Empty;
    public string PerformedByUserId { get; set; } = string.Empty;
    public decimal DistanceSinceLastKm { get; set; }
    public decimal FuelUsedLitre { get; set; }
}

/// <summary>Tai lieu xac nhan chiều về (hang nguoc).</summary>
public class BackhaulOpportunity : BaseEntity, ITenantEntity
{
    public Guid TenantId { get; set; }
    public Guid? VehicleId { get; set; }
    public string LicensePlate { get; set; } = string.Empty;

    public string OriginProvince { get; set; } = string.Empty;
    public string DestinationProvince { get; set; } = string.Empty;
    public decimal DistanceKm { get; set; }
    public DateTime AvailableFromUtc { get; set; }
    public DateTime AvailableToUtc { get; set; }

    public decimal EstimatedRevenueVnd { get; set; }
    public decimal EmptyDistanceKm { get; set; }
    public decimal EmptyCostVnd { get; set; }

    public string Status { get; set; } = "Open";
    public Guid? MatchedOrderId { get; set; }
    public decimal MatchScore { get; set; }
    public string Notes { get; set; } = string.Empty;
}

/// <summary>Vận tải đa chặng: mot don qua nhieu phuong tien.</summary>
public class MultiLegShipment : BaseEntity, ITenantEntity
{
    public Guid TenantId { get; set; }
    public string ShipmentCode { get; set; } = string.Empty;
    public Guid OrderId { get; set; }
    public string OrderCode { get; set; } = string.Empty;

    public int LegCount { get; set; }
    public int CurrentLegIndex { get; set; }
    public MultiLegStatus Status { get; set; } = MultiLegStatus.Pending;

    public string CargoDescription { get; set; } = string.Empty;
    public decimal TotalWeightKg { get; set; }
    public decimal TotalDistanceKm { get; set; }
    public DateTime? StartedAtUtc { get; set; }
    public DateTime? CompletedAtUtc { get; set; }
    public string Notes { get; set; } = string.Empty;
}

/// <summary>Chuyen cua don hanh da chuyen.</summary>
public class MultiLegShipmentLeg : BaseEntity, ITenantEntity
{
    public Guid TenantId { get; set; }
    public Guid ShipmentId { get; set; }
    public int LegIndex { get; set; }

    public Guid? TripId { get; set; }
    public Guid? VehicleId { get; set; }
    public Guid? DriverId { get; set; }

    public string FromLocation { get; set; } = string.Empty;
    public string ToLocation { get; set; } = string.Empty;
    public decimal DistanceKm { get; set; }
    public DateTime? DepartedAtUtc { get; set; }
    public DateTime? ArrivedAtUtc { get; set; }
    public MultiLegStatus Status { get; set; } = MultiLegStatus.Pending;
}
