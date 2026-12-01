namespace VDBus.Domain.Enums;

/// <summary>Loai giao dich tai chinh.</summary>
public enum TransactionType
{
    Receipt = 1,
    Payment = 2,
    Advance = 3,
    Settlement = 4,
    Adjustment = 5,
    Refund = 6
}

/// <summary>Trang thai phieu thu/chi.</summary>
public enum VoucherStatus
{
    Draft = 1,
    Posted = 2,
    Cancelled = 3
}

/// <summary>Loai quyet toan chuyen xe.</summary>
public enum TripSettlementStatus
{
    Draft = 1,
    Submitted = 2,
    Approved = 3,
    Paid = 4
}

/// <summary>Loai dinh muc chi phi.</summary>
public enum CostNormType
{
    PerKm = 1,
    PerTrip = 2,
    PerVehicleType = 3,
    PerRoute = 4,
    PerCargoType = 5
}

/// <summary>Trang thai ngan sach.</summary>
public enum BudgetStatus
{
    Draft = 1,
    Approved = 2,
    Active = 3,
    Closed = 4
}

/// <summary>Loai bao cao loi nhuan.</summary>
public enum ProfitAnalysisDimension
{
    Vehicle = 1,
    Trip = 2,
    Route = 3,
    Customer = 4,
    Product = 5
}

/// <summary>Trang thai hanh trinh don hang (ERP-style).</summary>
public enum OrderProgressStatus
{
    Draft = 1,
    Confirmed = 2,
    Assigned = 3,
    PickedUp = 4,
    InTransit = 5,
    Delivered = 6,
    Cancelled = 7,
    Returned = 8
}

/// <summary>Loai toi uu trong ghep don.</summary>
public enum ConsolidationStrategy
{
    ByRoute = 1,
    ByVehicleCapacity = 2,
    ByTimeWindow = 3,
    ByCustomer = 4,
    ByRegion = 5
}
