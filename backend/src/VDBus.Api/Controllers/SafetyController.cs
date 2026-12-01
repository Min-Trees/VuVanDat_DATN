using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using VDBus.Application.Common.Interfaces;
using VDBus.Domain.Entities;
using VDBus.Domain.Enums;

namespace VDBus.Api.Controllers;

/// <summary>
/// An toan & su co: trung tam canh bao, giam sat hanh vi lai xe, tai nan,
/// bao hiem, SOS, danh gia rui ro va quy trinh xu ly su co.
/// </summary>
[ApiController]
[Route("api/v1/safety")]
[Authorize]
public class SafetyController : ControllerBase
{
    private readonly IApplicationDbContext _context;

    public SafetyController(IApplicationDbContext context)
    {
        _context = context;
    }

    // ======================= Trung tam canh bao =======================

    [HttpGet("alerts")]
    public async Task<ActionResult<IReadOnlyList<SafetyAlert>>> GetAlerts(AlertStatus? status, CancellationToken ct)
    {
        var query = _context.SafetyAlerts.AsNoTracking().AsQueryable();
        if (status.HasValue) query = query.Where(a => a.Status == status.Value);
        var list = await query.OrderByDescending(a => a.OccurredAtUtc).ToListAsync(ct);
        return Ok(list);
    }

    [HttpPost("alerts")]
    [Authorize(Roles = "Admin,Dispatcher,FleetManager")]
    public async Task<ActionResult<SafetyAlert>> CreateAlert([FromBody] SafetyAlert alert, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(alert.AlertCode))
            alert.AlertCode = $"AL-{DateTime.UtcNow:yyyyMMdd}-{Guid.NewGuid().ToString("N")[..6]}";
        alert.Status = AlertStatus.Active;
        _context.SafetyAlerts.Add(alert);
        await _context.SaveChangesAsync(ct);
        return Ok(alert);
    }

    [HttpPut("alerts/{id}/acknowledge")]
    [Authorize(Roles = "Admin,Dispatcher,FleetManager")]
    public async Task<ActionResult<SafetyAlert>> AcknowledgeAlert(Guid id, [FromBody] string userId, CancellationToken ct)
    {
        var alert = await _context.SafetyAlerts.FirstOrDefaultAsync(a => a.Id == id, ct);
        if (alert == null) return NotFound("Không tìm thấy cảnh báo.");
        alert.Status = AlertStatus.Acknowledged;
        alert.AcknowledgedAtUtc = DateTime.UtcNow;
        alert.AcknowledgedByUserId = userId;
        await _context.SaveChangesAsync(ct);
        return Ok(alert);
    }

    [HttpPut("alerts/{id}/resolve")]
    [Authorize(Roles = "Admin,Dispatcher,FleetManager")]
    public async Task<ActionResult<SafetyAlert>> ResolveAlert(Guid id, [FromBody] string resolutionNote, CancellationToken ct)
    {
        var alert = await _context.SafetyAlerts.FirstOrDefaultAsync(a => a.Id == id, ct);
        if (alert == null) return NotFound("Không tìm thấy cảnh báo.");
        alert.Status = AlertStatus.Resolved;
        alert.ResolvedAtUtc = DateTime.UtcNow;
        alert.ResolutionNote = resolutionNote;
        await _context.SaveChangesAsync(ct);
        return Ok(alert);
    }

    /// <summary>Tong hop canh bao theo muc do.</summary>
    [HttpGet("alerts/summary")]
    public async Task<ActionResult<object>> GetAlertSummary(CancellationToken ct)
    {
        var alerts = await _context.SafetyAlerts.AsNoTracking().ToListAsync(ct);
        return Ok(new
        {
            total = alerts.Count,
            active = alerts.Count(a => a.Status == AlertStatus.Active),
            acknowledged = alerts.Count(a => a.Status == AlertStatus.Acknowledged),
            resolved = alerts.Count(a => a.Status == AlertStatus.Resolved),
            info = alerts.Count(a => a.Severity == AlertSeverity.Info),
            warning = alerts.Count(a => a.Severity == AlertSeverity.Warning),
            critical = alerts.Count(a => a.Severity == AlertSeverity.Critical),
            emergency = alerts.Count(a => a.Severity == AlertSeverity.Emergency),
            byCategory = alerts.GroupBy(a => a.Category)
                .Select(g => new { category = g.Key, count = g.Count() })
                .ToList(),
        });
    }

    // ======================= Giam sat hanh vi lai xe =======================

    [HttpGet("driving-behaviors")]
    public async Task<ActionResult<IReadOnlyList<DrivingBehaviorEvent>>> GetBehaviors(Guid? vehicleId, CancellationToken ct)
    {
        var query = _context.DrivingBehaviorEvents.AsNoTracking().AsQueryable();
        if (vehicleId.HasValue) query = query.Where(e => e.VehicleId == vehicleId.Value);
        var list = await query.OrderByDescending(e => e.OccurredAtUtc).ToListAsync(ct);
        return Ok(list);
    }

    [HttpPost("driving-behaviors")]
    [Authorize(Roles = "Admin,FleetManager")]
    public async Task<ActionResult<DrivingBehaviorEvent>> CreateBehavior([FromBody] DrivingBehaviorEvent behavior, CancellationToken ct)
    {
        _context.DrivingBehaviorEvents.Add(behavior);
        await _context.SaveChangesAsync(ct);
        return Ok(behavior);
    }

    // ======================= Tai nan =======================

    [HttpGet("accidents")]
    public async Task<ActionResult<IReadOnlyList<AccidentReport>>> GetAccidents(CancellationToken ct)
    {
        var list = await _context.AccidentReports
            .AsNoTracking()
            .OrderByDescending(a => a.OccurredAtUtc)
            .ToListAsync(ct);
        return Ok(list);
    }

    [HttpPost("accidents")]
    [Authorize(Roles = "Admin,Dispatcher,FleetManager,Driver")]
    public async Task<ActionResult<AccidentReport>> ReportAccident([FromBody] AccidentReport report, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(report.AccidentCode))
            report.AccidentCode = $"TN-{DateTime.UtcNow:yyyyMMdd}-{Guid.NewGuid().ToString("N")[..6]}";
        report.Status = AccidentStatus.Reported;
        report.TotalDamageAmountVnd = report.VehicleDamageAmountVnd + report.CargoDamageAmountVnd + report.ThirdPartyDamageAmountVnd;
        _context.AccidentReports.Add(report);
        await _context.SaveChangesAsync(ct);
        return Ok(report);
    }

    [HttpPut("accidents/{id}/status")]
    [Authorize(Roles = "Admin,Dispatcher,FleetManager")]
    public async Task<ActionResult<AccidentReport>> UpdateAccidentStatus(Guid id, [FromBody] AccidentStatus status, CancellationToken ct)
    {
        var report = await _context.AccidentReports.FirstOrDefaultAsync(a => a.Id == id, ct);
        if (report == null) return NotFound("Không tìm thấy hồ sơ tai nạn.");
        report.Status = status;
        if (status == AccidentStatus.Closed) report.ClosedAtUtc = DateTime.UtcNow;
        await _context.SaveChangesAsync(ct);
        return Ok(report);
    }

    // ======================= Bao hiem =======================

    [HttpGet("insurance-policies")]
    public async Task<ActionResult<IReadOnlyList<InsurancePolicy>>> GetPolicies(CancellationToken ct)
    {
        var list = await _context.InsurancePolicies
            .AsNoTracking()
            .OrderBy(p => p.EffectiveToUtc)
            .ToListAsync(ct);
        return Ok(list);
    }

    [HttpPost("insurance-policies")]
    [Authorize(Roles = "Admin,Accountant,FleetManager")]
    public async Task<ActionResult<InsurancePolicy>> CreatePolicy([FromBody] InsurancePolicy policy, CancellationToken ct)
    {
        _context.InsurancePolicies.Add(policy);
        await _context.SaveChangesAsync(ct);
        return Ok(policy);
    }

    [HttpGet("insurance-policies/expiring")]
    public async Task<ActionResult<IReadOnlyList<InsurancePolicy>>> GetExpiringPolicies([FromQuery] int days = 30, CancellationToken ct = default)
    {
        var threshold = DateTime.UtcNow.AddDays(days);
        var list = await _context.InsurancePolicies
            .AsNoTracking()
            .Where(p => p.EffectiveToUtc <= threshold && p.IsActive)
            .ToListAsync(ct);
        return Ok(list);
    }

    // ======================= SOS =======================

    [HttpGet("sos")]
    public async Task<ActionResult<IReadOnlyList<SosRequest>>> GetSosRequests(CancellationToken ct)
    {
        var list = await _context.SosRequests
            .AsNoTracking()
            .OrderByDescending(s => s.TriggeredAtUtc)
            .ToListAsync(ct);
        return Ok(list);
    }

    [HttpPost("sos")]
    [Authorize(Roles = "Admin,Dispatcher,FleetManager,Driver")]
    public async Task<ActionResult<SosRequest>> TriggerSos([FromBody] SosRequest request, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(request.RequestCode))
            request.RequestCode = $"SOS-{DateTime.UtcNow:yyyyMMdd}-{Guid.NewGuid().ToString("N")[..6]}";
        request.Status = SosStatus.Triggered;
        request.TriggeredAtUtc = DateTime.UtcNow;
        _context.SosRequests.Add(request);
        await _context.SaveChangesAsync(ct);
        return Ok(request);
    }

    [HttpPut("sos/{id}/status")]
    [Authorize(Roles = "Admin,Dispatcher,FleetManager")]
    public async Task<ActionResult<SosRequest>> UpdateSosStatus(Guid id, [FromBody] SosStatus status, CancellationToken ct)
    {
        var request = await _context.SosRequests.FirstOrDefaultAsync(s => s.Id == id, ct);
        if (request == null) return NotFound("Không tìm thấy yêu cầu SOS.");
        request.Status = status;
        if (status == SosStatus.Acknowledged) request.AcknowledgedAtUtc = DateTime.UtcNow;
        if (status == SosStatus.Resolved) request.ResolvedAtUtc = DateTime.UtcNow;
        await _context.SaveChangesAsync(ct);
        return Ok(request);
    }

    // ======================= Danh gia rui ro =======================

    [HttpGet("risk-assessments")]
    public async Task<ActionResult<IReadOnlyList<TripRiskAssessment>>> GetRiskAssessments(CancellationToken ct)
    {
        var list = await _context.TripRiskAssessments
            .AsNoTracking()
            .OrderByDescending(r => r.AssessedAtUtc)
            .ToListAsync(ct);
        return Ok(list);
    }

    [HttpPost("risk-assessments")]
    [Authorize(Roles = "Admin,Dispatcher,FleetManager")]
    public async Task<ActionResult<TripRiskAssessment>> AssessRisk(Guid tripId, [FromBody] TripRiskAssessment input, CancellationToken ct)
    {
        var trip = await _context.Trips.AsNoTracking().FirstOrDefaultAsync(t => t.Id == tripId, ct);
        if (trip == null) return NotFound("Không tìm thấy chuyến xe.");
        input.TripId = tripId;
        input.TripCode = trip.TripCode;

        input.Score = input.WeatherRiskScore + input.RouteRiskScore + input.DriverRiskScore
            + input.CargoRiskScore + input.TrafficRiskScore;
        input.Level = input.Score switch
        {
            >= 400 => RiskLevel.Critical,
            >= 300 => RiskLevel.High,
            >= 200 => RiskLevel.Medium,
            _ => RiskLevel.Low
        };
        input.RecommendedActions = input.Level switch
        {
            RiskLevel.Critical => "Dừng chuyến, liên hệ CSKH và giám sát trực tiếp",
            RiskLevel.High => "Ưu tiên giám sát, kiểm tra lốp và tài xế trước xuất phát",
            RiskLevel.Medium => "Theo dõi bình thường, rà soát điểm giao nhận",
            _ => "Không cần hành động đặc biệt"
        };

        _context.TripRiskAssessments.Add(input);
        await _context.SaveChangesAsync(ct);
        return Ok(input);
    }

    // ======================= Quy trinh xu ly su co =======================

    [HttpGet("workflows")]
    public async Task<ActionResult<IReadOnlyList<IncidentWorkflow>>> GetWorkflows(IncidentWorkflowStatus? status, CancellationToken ct)
    {
        var query = _context.IncidentWorkflows.AsNoTracking().AsQueryable();
        if (status.HasValue) query = query.Where(w => w.Status == status.Value);
        var list = await query.OrderByDescending(w => w.CreatedAtUtc).ToListAsync(ct);
        return Ok(list);
    }

    [HttpPost("workflows")]
    [Authorize(Roles = "Admin,Dispatcher,FleetManager")]
    public async Task<ActionResult<IncidentWorkflow>> CreateWorkflow([FromBody] IncidentWorkflow workflow, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(workflow.WorkflowCode))
            workflow.WorkflowCode = $"QTX-{DateTime.UtcNow:yyyyMMdd}-{Guid.NewGuid().ToString("N")[..6]}";
        workflow.Status = IncidentWorkflowStatus.Open;
        _context.IncidentWorkflows.Add(workflow);
        await _context.SaveChangesAsync(ct);
        return Ok(workflow);
    }

    [HttpPut("workflows/{id}/assign")]
    [Authorize(Roles = "Admin,Dispatcher,FleetManager")]
    public async Task<ActionResult<IncidentWorkflow>> AssignWorkflow(Guid id, [FromBody] AssignWorkflowRequest request, CancellationToken ct)
    {
        var workflow = await _context.IncidentWorkflows.FirstOrDefaultAsync(w => w.Id == id, ct);
        if (workflow == null) return NotFound("Không tìm thấy quy trình.");
        workflow.AssignedToUserId = request.AssignedToUserId;
        workflow.AssignedToTeam = request.AssignedToTeam;
        workflow.AssignedAtUtc = DateTime.UtcNow;
        workflow.Status = IncidentWorkflowStatus.Assigned;
        await _context.SaveChangesAsync(ct);
        return Ok(workflow);
    }

    [HttpPut("workflows/{id}/status")]
    [Authorize(Roles = "Admin,Dispatcher,FleetManager")]
    public async Task<ActionResult<IncidentWorkflow>> UpdateWorkflowStatus(Guid id, [FromBody] WorkflowStatusRequest request, CancellationToken ct)
    {
        var workflow = await _context.IncidentWorkflows.FirstOrDefaultAsync(w => w.Id == id, ct);
        if (workflow == null) return NotFound("Không tìm thấy quy trình.");
        workflow.Status = request.Status;
        if (request.Status == IncidentWorkflowStatus.Resolved) workflow.ResolvedAtUtc = DateTime.UtcNow;
        if (request.Status == IncidentWorkflowStatus.Closed) workflow.ClosedAtUtc = DateTime.UtcNow;
        if (!string.IsNullOrWhiteSpace(request.Note)) workflow.ResolutionNote = request.Note;

        _context.IncidentWorkflowLogs.Add(new IncidentWorkflowLog
        {
            WorkflowId = id,
            Action = $"Status -> {request.Status}",
            Description = request.Note ?? string.Empty,
            PerformedByUserId = request.PerformedByUserId ?? string.Empty,
            StatusAfter = request.Status,
            OccurredAtUtc = DateTime.UtcNow,
        });

        await _context.SaveChangesAsync(ct);
        return Ok(workflow);
    }

    [HttpGet("workflows/{id}/logs")]
    public async Task<ActionResult<IReadOnlyList<IncidentWorkflowLog>>> GetWorkflowLogs(Guid id, CancellationToken ct)
    {
        var list = await _context.IncidentWorkflowLogs
            .AsNoTracking()
            .Where(l => l.WorkflowId == id)
            .OrderByDescending(l => l.OccurredAtUtc)
            .ToListAsync(ct);
        return Ok(list);
    }
}

public class AssignWorkflowRequest
{
    public string AssignedToUserId { get; set; } = string.Empty;
    public string AssignedToTeam { get; set; } = string.Empty;
}

public class WorkflowStatusRequest
{
    public IncidentWorkflowStatus Status { get; set; }
    public string Note { get; set; } = string.Empty;
    public string PerformedByUserId { get; set; } = string.Empty;
}
