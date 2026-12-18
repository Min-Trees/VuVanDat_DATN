using System;
using System.Collections.Generic;
using VDBus.Domain.Common;

namespace VDBus.Domain.Entities;

public class Driver : BaseEntity, ITenantEntity
{
    public Guid TenantId { get; set; }
    public Guid? BranchId { get; set; }
    public string EmployeeCode { get; set; } = string.Empty; // Mã nhân sự TX-0001
    public string FullName { get; set; } = string.Empty;
    public string PhoneNumber { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string NationalIdNumber { get; set; } = string.Empty; // Số CCCD
    public string LicenseNumber { get; set; } = string.Empty; // Số GPLX
    public string LicenseClass { get; set; } = "C"; // B2, C, D, E, FC
    public DateTime LicenseExpiryDate { get; set; }
    public DateTime? HealthCertificateExpiryDate { get; set; }
    public DateTime? HireDateUtc { get; set; }
    public string ContractType { get; set; } = "Permanent"; // Permanent, Contract
    public int MaxContinuousMinutes { get; set; } = 240;
    public int MaxDailyMinutes { get; set; } = 600;
    public decimal PerformanceScore { get; set; } = 95m;
    public int ViolationCount { get; set; }
    public string Status { get; set; } = "Available"; // Available, OnTrip, OffDuty, Inactive
    public Guid? AssignedVehicleId { get; set; }
    public bool IsSimulated { get; set; } = false;

    // Navigation
    public Vehicle? AssignedVehicle { get; set; }
    public ICollection<Trip> Trips { get; set; } = new List<Trip>();
}
