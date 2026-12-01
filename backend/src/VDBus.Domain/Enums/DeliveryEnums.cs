namespace VDBus.Domain.Enums;

/// <summary>Trang thai van don.</summary>
public enum WaybillStatus
{
    Created = 1,
    InTransit = 2,
    Delivered = 3,
    Returned = 4,
    Cancelled = 5
}

/// <summary>Trang thai phieu giao nhan.</summary>
public enum DeliveryNoteStatus
{
    Draft = 1,
    Confirmed = 2,
    Discrepancy = 3,
    Cancelled = 4
}

/// <summary>Trang thai chu ky dien tu.</summary>
public enum SignatureStatus
{
    Captured = 1,
    Verified = 2,
    Rejected = 3,
    Expired = 4
}

/// <summary>Trang thai kien hang.</summary>
public enum PackageStatus
{
    Pending = 1,
    Loaded = 2,
    InTransit = 3,
    Delivered = 4,
    Damaged = 5,
    Lost = 6,
    Returned = 7
}

/// <summary>Trang thai hang hoan.</summary>
public enum ReturnStatus
{
    Requested = 1,
    Approved = 2,
    InTransit = 3,
    Received = 4,
    Rejected = 5
}

/// <summary>Loai su co hang hoa.</summary>
public enum IncidentType
{
    Damage = 1,
    Loss = 2,
    Delay = 3,
    WrongDelivery = 4,
    Accident = 5,
    Other = 6
}

/// <summary>Trang thai xu ly su co.</summary>
public enum IncidentStatus
{
    Open = 1,
    Investigating = 2,
    Resolved = 3,
    Closed = 4,
    Rejected = 5
}

/// <summary>Trang thai COD.</summary>
public enum CodStatus
{
    Pending = 1,
    Collected = 2,
    HandedOver = 3,
    Reconciled = 4,
    Failed = 5
}

/// <summary>Trang thai kho trung chuyen.</summary>
public enum WarehouseStatus
{
    In = 1,
    Out = 2,
    Stored = 3,
    Transferred = 4
}
