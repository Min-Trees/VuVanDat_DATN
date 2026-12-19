using System;
using System.Collections.Generic;
using System.ComponentModel.DataAnnotations;

namespace VDBus.Application.DTOs.Hr;

public class DriverContractDto
{
    public Guid Id { get; set; }
    public Guid DriverId { get; set; }
    public string ContractNumber { get; set; } = string.Empty;
    public string ContractType { get; set; } = string.Empty;
    public DateTime StartDateUtc { get; set; }
    public DateTime? EndDateUtc { get; set; }
    public decimal BaseSalaryVnd { get; set; }
    public string Status { get; set; } = string.Empty;
}

public class DriverContractSaveDto
{
    [Required] public Guid DriverId { get; set; }
    [Required, StringLength(50)] public string ContractNumber { get; set; } = string.Empty;
    [StringLength(30)] public string ContractType { get; set; } = "Permanent";
    public DateTime StartDateUtc { get; set; }
    public DateTime? EndDateUtc { get; set; }
    [Range(0, 1000000000)] public decimal BaseSalaryVnd { get; set; }
}

public class DriverDocumentDto
{
    public Guid Id { get; set; }
    public Guid DriverId { get; set; }
    public string DocumentType { get; set; } = string.Empty;
    public string DocumentNumber { get; set; } = string.Empty;
    public DateTime? ExpiryDateUtc { get; set; }
    public string Status { get; set; } = string.Empty;
    public int DaysToExpiry { get; set; }
}

public class DriverDocumentSaveDto
{
    [Required] public Guid DriverId { get; set; }
    [Required, StringLength(40)] public string DocumentType { get; set; } = string.Empty;
    [StringLength(100)] public string DocumentNumber { get; set; } = string.Empty;
    [StringLength(200)] public string IssuedBy { get; set; } = string.Empty;
    public DateTime? IssuedDateUtc { get; set; }
    public DateTime? ExpiryDateUtc { get; set; }
    [StringLength(500)] public string? FileUrl { get; set; }
    [StringLength(500)] public string? Notes { get; set; }
}

public class LeaveRequestDto
{
    public Guid Id { get; set; }
    public Guid DriverId { get; set; }
    public string LeaveType { get; set; } = string.Empty;
    public DateTime StartDateUtc { get; set; }
    public DateTime EndDateUtc { get; set; }
    public int RequestedDays { get; set; }
    public string Reason { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
    public string? ApprovedBy { get; set; }
    public string? RejectionReason { get; set; }
}

public class LeaveRequestSaveDto
{
    [Required] public Guid DriverId { get; set; }
    [StringLength(30)] public string LeaveType { get; set; } = "Annual";
    public DateTime StartDateUtc { get; set; }
    public DateTime EndDateUtc { get; set; }
    [StringLength(500)] public string Reason { get; set; } = string.Empty;
}

public class ShiftSwapDto
{
    public Guid Id { get; set; }
    public Guid FromDriverId { get; set; }
    public Guid ToDriverId { get; set; }
    public Guid FromShiftId { get; set; }
    public Guid ToShiftId { get; set; }
    public string Reason { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
}

public class ShiftSwapSaveDto
{
    [Required] public Guid FromShiftId { get; set; }
    [Required] public Guid ToShiftId { get; set; }
    [StringLength(500)] public string Reason { get; set; } = string.Empty;
}

public class PayrollApproveResultDto
{
    public Guid PayrollId { get; set; }
    public decimal NetPayVnd { get; set; }
    public decimal AdvanceDeductionVnd { get; set; }
    public int AdvancesSettled { get; set; }
    public string Status { get; set; } = string.Empty;
}

public class HrDashboardDto
{
    public int TotalDrivers { get; set; }
    public int ExpiringDocuments { get; set; }
    public int ExpiredDocuments { get; set; }
    public int PendingLeaves { get; set; }
    public int PendingSwaps { get; set; }
    public int DraftPayrolls { get; set; }
    public int OpenViolations { get; set; }
}
