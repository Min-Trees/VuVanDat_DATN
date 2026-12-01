namespace VDBus.Domain.Enums;

/// <summary>Muc do canh bao an toan.</summary>
public enum AlertSeverity
{
    Info = 1,
    Warning = 2,
    Critical = 3,
    Emergency = 4
}

/// <summary>Trang thai canh bao.</summary>
public enum AlertStatus
{
    Active = 1,
    Acknowledged = 2,
    Resolved = 3,
    Dismissed = 4
}

/// <summary>Nguon phat sinh canh bao.</summary>
public enum AlertSource
{
    IoTSensor = 1,
    GPS = 2,
    HOS = 3,
    Geofence = 4,
    DriverApp = 5,
    VETC = 6,
    System = 7
}

/// <summary>Loai vi pham hanh vi lai xe.</summary>
public enum DrivingBehaviorType
{
    Speeding = 1,
    HarshBraking = 2,
    HarshAcceleration = 3,
    SharpTurn = 4,
    LaneDeparture = 5,
    Idling = 6,
    Fatigue = 7
}

/// <summary>Trang thai tai nan.</summary>
public enum AccidentStatus
{
    Reported = 1,
    Investigating = 2,
    LiabilityDetermined = 3,
    Compensating = 4,
    Closed = 5
}

/// <summary>Loai bao hiem.</summary>
public enum InsuranceType
{
    Vehicle = 1,
    Cargo = 2,
    Liability = 3,
    Accident = 4
}

/// <summary>Trang thai quy trinh xu ly su co.</summary>
public enum IncidentWorkflowStatus
{
    Open = 1,
    Assigned = 2,
    InProgress = 3,
    WaitingCustomer = 4,
    Resolved = 5,
    Closed = 6
}

/// <summary>Trang thai SOS.</summary>
public enum SosStatus
{
    Triggered = 1,
    Acknowledged = 2,
    Resolved = 3,
    FalseAlarm = 4
}

/// <summary>Loai rui ro.</summary>
public enum RiskLevel
{
    Low = 1,
    Medium = 2,
    High = 3,
    Critical = 4
}

/// <summary>Loai doi tac van tai.</summary>
public enum PartnerType
{
    Carrier = 1,
    OwnerDriver = 2,
    Broker = 3,
    Warehouse = 4,
    Insurance = 5,
    Service = 6
}

/// <summary>Trang thai hop dong doi tac.</summary>
public enum PartnerContractStatus
{
    Draft = 1,
    Active = 2,
    Expired = 3,
    Terminated = 4
}

/// <summary>Trang thai don thue van chuyen.</summary>
public enum SubcontractStatus
{
    Requested = 1,
    Accepted = 2,
    InProgress = 3,
    Completed = 4,
    Cancelled = 5
}

/// <summary>Trang thai cong no.</summary>
public enum PayableStatus
{
    Unpaid = 1,
    PartiallyPaid = 2,
    Paid = 3,
    Overdue = 4,
    Disputed = 5
}

/// <summary>Trang thai danh gia doi tac.</summary>
public enum PartnerRatingStatus
{
    Draft = 1,
    Submitted = 2,
    Approved = 3
}
