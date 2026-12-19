using System;
using VDBus.Domain.Common;

namespace VDBus.Domain.Entities;

/// <summary>Hop dong lao dong / phu luc cua tai xe.</summary>
public class DriverContract : BaseEntity, ITenantEntity
{
    public Guid TenantId { get; set; }
    public Guid DriverId { get; set; }
    public string ContractNumber { get; set; } = string.Empty;
    public string ContractType { get; set; } = "Permanent"; // Permanent | FixedTerm | Probation | PartTime
    public DateTime StartDateUtc { get; set; }
    public DateTime? EndDateUtc { get; set; }
    public decimal BaseSalaryVnd { get; set; }
    public string Position { get; set; } = "Driver";
    public string Status { get; set; } = "Active"; // Active | Expired | Terminated
    public string? Notes { get; set; }
}

/// <summary>Giay to/phep cua tai xe co han hieu (CCCD, GPLX, giay kham suc khoe...).</summary>
public class DriverDocument : BaseEntity, ITenantEntity
{
    public Guid TenantId { get; set; }
    public Guid DriverId { get; set; }
    public string DocumentType { get; set; } = string.Empty; // IdentityCard | License | Health | Training | Other
    public string DocumentNumber { get; set; } = string.Empty;
    public string IssuedBy { get; set; } = string.Empty;
    public DateTime? IssuedDateUtc { get; set; }
    public DateTime? ExpiryDateUtc { get; set; }
    public string? FileUrl { get; set; }
    public string Status { get; set; } = "Valid"; // Valid | Expiring | Expired
    public string? Notes { get; set; }
}

/// <summary>De nghi nghi phep / nghi bu.</summary>
public class DriverLeaveRequest : BaseEntity, ITenantEntity
{
    public Guid TenantId { get; set; }
    public Guid DriverId { get; set; }
    public string LeaveType { get; set; } = "Annual"; // Annual | Sick | Unpaid | Compensatory
    public DateTime StartDateUtc { get; set; }
    public DateTime EndDateUtc { get; set; }
    public int RequestedDays { get; set; }
    public string Reason { get; set; } = string.Empty;
    public string Status { get; set; } = "Pending"; // Pending | Approved | Rejected | Cancelled
    public string? ApprovedBy { get; set; }
    public DateTime? ApprovedAtUtc { get; set; }
    public string? RejectionReason { get; set; }
}

/// <summary>De nghi doi ca giua 2 tai xe.</summary>
public class ShiftSwapRequest : BaseEntity, ITenantEntity
{
    public Guid TenantId { get; set; }
    public Guid FromDriverId { get; set; }
    public Guid ToDriverId { get; set; }
    public Guid FromShiftId { get; set; }
    public Guid ToShiftId { get; set; }
    public string Reason { get; set; } = string.Empty;
    public string Status { get; set; } = "Pending"; // Pending | Approved | Rejected
    public string? ApprovedBy { get; set; }
    public DateTime? ApprovedAtUtc { get; set; }
}

/// <summary>Bang cham cong da duyet / khoa ky cong.</summary>
public class AttendancePeriod : BaseEntity, ITenantEntity
{
    public Guid TenantId { get; set; }
    public string PeriodCode { get; set; } = string.Empty; // yyyy-MM
    public bool IsLocked { get; set; }
    public DateTime? LockedAtUtc { get; set; }
    public string? LockedBy { get; set; }
}
