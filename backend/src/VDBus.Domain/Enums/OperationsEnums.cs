namespace VDBus.Domain.Enums;

/// <summary>Trang thai ke hoach van tai.</summary>
public enum TransportPlanStatus
{
    Draft = 1,
    Published = 2,
    InProgress = 3,
    Completed = 4,
    Archived = 5
}

/// <summary>Cap do toi uu tuyến duong.</summary>
public enum RouteOptimizationObjective
{
    ShortestDistance = 1,
    FastestTime = 2,
    LowestCost = 3,
    Balanced = 4
}

/// <summary>Loai diem giao nhan.</summary>
public enum StopType
{
    Pickup = 1,
    Delivery = 2,
    Transit = 3,
    Return = 4,
    Break = 5
}

/// <summary>Trang thai yeu cau ghep don.</summary>
public enum ConsolidationStatus
{
    Draft = 1,
    Confirmed = 2,
    Dispatched = 3,
    Cancelled = 4
}

/// <summary>Trang thai hanh trinh cho chuyen.</summary>
public enum TripHistoryStatus
{
    Scheduled = 1,
    Loading = 2,
    InTransit = 3,
    Waiting = 4,
    Unloading = 5,
    Delivered = 6,
    Returned = 7,
    Cancelled = 8
}

/// <summary>Loai phu phi van chuyen.</summary>
public enum SurchargeType
{
    Waiting = 1,
    Loading = 2,
    Unloading = 3,
    Toll = 4,
    Fuel = 5,
    Overtime = 6,
    OutOfArea = 7,
    Other = 8
}

/// <summary>Trang thai hanh trinh vận da chang.</summary>
public enum MultiLegStatus
{
    Pending = 1,
    Assigned = 2,
    InProgress = 3,
    Completed = 4,
    Cancelled = 5
}
