namespace VDBus.Domain.Enums;

/// <summary>Loai tai lieu phuong tien.</summary>
public enum AssetDocumentType
{
    Registration = 1,
    Inspection = 2,
    Insurance = 3,
    RoadTax = 4,
    Permit = 5,
    RegistrationCertificate = 6
}

/// <summary>Trang thai checklist phuong tien.</summary>
public enum ChecklistStatus
{
    NotStarted = 1,
    InProgress = 2,
    Passed = 3,
    Failed = 4
}

/// <summary>Trang thai loai xe (thue).</summary>
public enum LeasedVehicleStatus
{
    Active = 1,
    Idle = 2,
    Maintenance = 3,
    Retired = 4
}

/// <summary>Trang thai lich kha dung cua phuong tien.</summary>
public enum VehicleAvailability
{
    Running = 1,
    Idle = 2,
    Maintenance = 3,
    Loading = 4,
    Unloading = 5
}

/// <summary>Trang thai hop dong thue xe.</summary>
public enum LeaseContractStatus
{
    Draft = 1,
    Active = 2,
    Expired = 3,
    Terminated = 4
}

/// <summary>Trang thai phu tung.</summary>
public enum SparePartStatus
{
    InStock = 1,
    LowStock = 2,
    OutOfStock = 3,
    Ordered = 4
}

/// <summary>Trang thai chiet khau.</summary>
public enum DiscountStatus
{
    Draft = 1,
    Active = 2,
    Expired = 3,
    Cancelled = 4
}

/// <summary>Trang thai cham cong.</summary>
public enum AttendanceStatus
{
    Present = 1,
    Absent = 2,
    Late = 3,
    Leave = 4,
    Rest = 5
}

/// <summary>Trang thai quyet toan luong.</summary>
public enum PayrollStatus
{
    Draft = 1,
    Submitted = 2,
    Approved = 3,
    Paid = 4
}

/// <summary>Trang thai tam ung.</summary>
public enum AdvanceStatus
{
    Requested = 1,
    Approved = 2,
    Disbursed = 3,
    Settled = 4,
    Rejected = 5
}

/// <summary>Trang thai vi pham.</summary>
public enum ViolationStatus
{
    Open = 1,
    Acknowledged = 2,
    Resolved = 3,
    Appealed = 4
}

/// <summary>Loai vi pham.</summary>
public enum ViolationType
{
    Speeding = 1,
    RedLight = 2,
    WrongDirection = 3,
    Seatbelt = 4,
    PhoneUse = 5,
    HOSViolation = 6,
    LoadViolation = 7,
    Alcohol = 8,
    Other = 9
}
