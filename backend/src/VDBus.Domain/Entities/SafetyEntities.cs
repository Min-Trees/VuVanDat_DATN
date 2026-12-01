using System;
using VDBus.Domain.Common;
using VDBus.Domain.Enums;

namespace VDBus.Domain.Entities;

/// <summary>Canh bao an toan tu tong hop cac thiet bi.</summary>
public class SafetyAlert : BaseEntity, ITenantEntity
{
    public Guid TenantId { get; set; }
    public string AlertCode { get; set; } = string.Empty;
    public AlertSeverity Severity { get; set; } = AlertSeverity.Warning;
    public AlertStatus Status { get; set; } = AlertStatus.Active;
    public AlertSource Source { get; set; } = AlertSource.IoTSensor;

    public Guid? VehicleId { get; set; }
    public string LicensePlate { get; set; } = string.Empty;
    public Guid? TripId { get; set; }
    public Guid? DriverId { get; set; }
    public string DriverName { get; set; } = string.Empty;

    public string Category { get; set; } = string.Empty; // Temperature, Tire, HOS, Geofence, Speed
    public string Title { get; set; } = string.Empty;
    public string Message { get; set; } = string.Empty;

    public double Value { get; set; }
    public double Threshold { get; set; }
    public string Unit { get; set; } = string.Empty;

    public double Latitude { get; set; }
    public double Longitude { get; set; }
    public DateTime OccurredAtUtc { get; set; } = DateTime.UtcNow;
    public DateTime? AcknowledgedAtUtc { get; set; }
    public string AcknowledgedByUserId { get; set; } = string.Empty;
    public DateTime? ResolvedAtUtc { get; set; }
    public string ResolutionNote { get; set; } = string.Empty;
    public bool RequiresDispatch { get; set; }
}

/// <summary>Vi pham hanh vi lai xe phat hien qua IoT.</summary>
public class DrivingBehaviorEvent : BaseEntity, ITenantEntity
{
    public Guid TenantId { get; set; }
    public Guid VehicleId { get; set; }
    public string LicensePlate { get; set; } = string.Empty;
    public Guid? TripId { get; set; }
    public Guid? DriverId { get; set; }

    public DrivingBehaviorType Type { get; set; } = DrivingBehaviorType.Speeding;
    public double Value { get; set; }
    public double Threshold { get; set; }
    public string Unit { get; set; } = string.Empty;
    public double Latitude { get; set; }
    public double Longitude { get; set; }
    public DateTime OccurredAtUtc { get; set; } = DateTime.UtcNow;
    public int SpeedKph { get; set; }
    public decimal FineAmountVnd { get; set; }
    public string Notes { get; set; } = string.Empty;
}

/// <summary>Ho so tai nan.</summary>
public class AccidentReport : BaseEntity, ITenantEntity
{
    public Guid TenantId { get; set; }
    public string AccidentCode { get; set; } = string.Empty;
    public Guid? VehicleId { get; set; }
    public string LicensePlate { get; set; } = string.Empty;
    public Guid? TripId { get; set; }
    public Guid? DriverId { get; set; }
    public string DriverName { get; set; } = string.Empty;

    public AccidentStatus Status { get; set; } = AccidentStatus.Reported;
    public DateTime OccurredAtUtc { get; set; }
    public double Latitude { get; set; }
    public double Longitude { get; set; }
    public string Address { get; set; } = string.Empty;

    public int InjuredCount { get; set; }
    public decimal VehicleDamageAmountVnd { get; set; }
    public decimal CargoDamageAmountVnd { get; set; }
    public decimal ThirdPartyDamageAmountVnd { get; set; }
    public decimal TotalDamageAmountVnd { get; set; }

    public string PoliceReportNumber { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public string PhotoUrls { get; set; } = string.Empty;
    public string HandlerUserId { get; set; } = string.Empty;
    public string ResolutionNote { get; set; } = string.Empty;
    public DateTime? ClosedAtUtc { get; set; }
}

/// <summary>Hop dong bao hiem.</summary>
public class InsurancePolicy : BaseEntity, ITenantEntity
{
    public Guid TenantId { get; set; }
    public string PolicyNumber { get; set; } = string.Empty;
    public InsuranceType Type { get; set; } = InsuranceType.Vehicle;

    public Guid? VehicleId { get; set; }
    public string LicensePlate { get; set; } = string.Empty;
    public Guid? CustomerId { get; set; }
    public string CustomerName { get; set; } = string.Empty;

    public string InsurerName { get; set; } = string.Empty;
    public DateTime EffectiveFromUtc { get; set; }
    public DateTime EffectiveToUtc { get; set; }

    public decimal PremiumAmountVnd { get; set; }
    public decimal CoverageAmountVnd { get; set; }
    public decimal DeductibleAmountVnd { get; set; }
    public string CoverageDetails { get; set; } = string.Empty;
    public bool IsActive { get; set; } = true;
    public string Notes { get; set; } = string.Empty;
}

/// <summary>Yeu cau SOS khan cap.</summary>
public class SosRequest : BaseEntity, ITenantEntity
{
    public Guid TenantId { get; set; }
    public string RequestCode { get; set; } = string.Empty;
    public Guid? VehicleId { get; set; }
    public string LicensePlate { get; set; } = string.Empty;
    public Guid? DriverId { get; set; }
    public string DriverName { get; set; } = string.Empty;
    public Guid? TripId { get; set; }

    public SosStatus Status { get; set; } = SosStatus.Triggered;
    public DateTime TriggeredAtUtc { get; set; } = DateTime.UtcNow;
    public DateTime? AcknowledgedAtUtc { get; set; }
    public DateTime? ResolvedAtUtc { get; set; }

    public double Latitude { get; set; }
    public double Longitude { get; set; }
    public string EmergencyType { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public string AcknowledgedByUserId { get; set; } = string.Empty;
    public string ResolutionNote { get; set; } = string.Empty;
}

/// <summary>Danh gia rui ro theo chuyen.</summary>
public class TripRiskAssessment : BaseEntity, ITenantEntity
{
    public Guid TenantId { get; set; }
    public Guid TripId { get; set; }
    public string TripCode { get; set; } = string.Empty;
    public Guid? VehicleId { get; set; }
    public Guid? DriverId { get; set; }

    public RiskLevel Level { get; set; } = RiskLevel.Low;
    public decimal Score { get; set; }

    public decimal WeatherRiskScore { get; set; }
    public decimal RouteRiskScore { get; set; }
    public decimal DriverRiskScore { get; set; }
    public decimal CargoRiskScore { get; set; }
    public decimal TrafficRiskScore { get; set; }

    public string RecommendedActions { get; set; } = string.Empty;
    public string Notes { get; set; } = string.Empty;
    public DateTime AssessedAtUtc { get; set; } = DateTime.UtcNow;
}

/// <summary>Quy trinh xu ly su co.</summary>
public class IncidentWorkflow : BaseEntity, ITenantEntity
{
    public Guid TenantId { get; set; }
    public string WorkflowCode { get; set; } = string.Empty;
    public Guid? IncidentId { get; set; }
    public Guid? TripId { get; set; }
    public Guid? VehicleId { get; set; }

    public IncidentWorkflowStatus Status { get; set; } = IncidentWorkflowStatus.Open;
    public string Category { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;

    public string AssignedToUserId { get; set; } = string.Empty;
    public string AssignedToTeam { get; set; } = string.Empty;
    public DateTime? AssignedAtUtc { get; set; }
    public DateTime? ResolvedAtUtc { get; set; }
    public DateTime? ClosedAtUtc { get; set; }

    public int Priority { get; set; }
    public decimal EscalationLevel { get; set; }
    public string ResolutionNote { get; set; } = string.Empty;
    public string Notes { get; set; } = string.Empty;
}

/// <summary>Nhat ky xu ly su co.</summary>
public class IncidentWorkflowLog : BaseEntity, ITenantEntity
{
    public Guid TenantId { get; set; }
    public Guid WorkflowId { get; set; }
    public DateTime OccurredAtUtc { get; set; } = DateTime.UtcNow;
    public string Action { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public string PerformedByUserId { get; set; } = string.Empty;
    public IncidentWorkflowStatus StatusAfter { get; set; }
}
