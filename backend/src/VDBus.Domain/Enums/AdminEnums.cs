namespace VDBus.Domain.Enums;

/// <summary>Cap do to chuc trong co cau to chuc.</summary>
public enum OrgUnitLevel
{
    Company = 1,
    Branch = 2,
    Department = 3,
    Team = 4
}

/// <summary>Trang thai quy trinh phe duyet.</summary>
public enum WorkflowStatus
{
    Draft = 1,
    Submitted = 2,
    InReview = 3,
    Approved = 4,
    Rejected = 5,
    Cancelled = 6
}

/// <summary>Nhom danh muc dung chung.</summary>
public enum CommonCatalogType
{
    Route = 1,
    Region = 2,
    VehicleType = 3,
    CargoType = 4,
    Unit = 5,
    Reason = 6,
    Province = 7,
    Service = 8
}

/// <summary>Kenh gui thong bao.</summary>
public enum NotificationChannel
{
    Email = 1,
    Sms = 2,
    Zalo = 3,
    InApp = 4,
    Push = 5,
    Webhook = 6
}

/// <summary>Trang thai thong bao.</summary>
public enum NotificationStatus
{
    Queued = 1,
    Sending = 2,
    Sent = 3,
    Failed = 4,
    Read = 5
}

/// <summary>Loai tich hop.</summary>
public enum IntegrationType
{
    GPS = 1,
    IoT = 2,
    VETC = 3,
    ERP = 4,
    Accounting = 5,
    Customs = 6,
    Warehouse = 7,
    Custom = 8
}

/// <summary>Trang thai tich hop.</summary>
public enum IntegrationStatus
{
    Active = 1,
    Inactive = 2,
    Error = 3,
    Pending = 4
}

/// <summary>Loai sao luu.</summary>
public enum BackupType
{
    Full = 1,
    Incremental = 2,
    Differential = 3
}

/// <summary>Trang thai sao luu.</summary>
public enum BackupStatus
{
    InProgress = 1,
    Completed = 2,
    Failed = 3,
    Expired = 4
}

/// <summary>Loai quy tac cau hinh doanh nghiep.</summary>
public enum BusinessRuleType
{
    Dispatch = 1,
    Pricing = 2,
    HOS = 3,
    Maintenance = 4,
    Telematics = 5,
    Finance = 6
}

/// <summary>Trang thai muc duoi cung cap (scope).</summary>
public enum ScopeLevel
{
    Platform = 1,
    Tenant = 2,
    Branch = 3,
    Department = 4,
    User = 5
}
