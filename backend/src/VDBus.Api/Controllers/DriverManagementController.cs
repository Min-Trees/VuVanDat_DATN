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
/// Tai xe & nhan su van tai: lich lam viec, cham cong, luong thuong, tam ung,
/// KPI, vi pham va xep hang.
/// </summary>
[ApiController]
[Route("api/v1/driver-management")]
[Authorize]
public class DriverManagementController : ControllerBase
{
    private readonly IApplicationDbContext _context;

    public DriverManagementController(IApplicationDbContext context)
    {
        _context = context;
    }

    // ======================= Lich lam viec =======================

    [HttpGet("shifts")]
    public async Task<ActionResult<IReadOnlyList<DriverShift>>> GetShifts(Guid? driverId, CancellationToken ct)
    {
        var query = _context.DriverShifts.AsNoTracking().AsQueryable();
        if (driverId.HasValue) query = query.Where(s => s.DriverId == driverId.Value);
        var list = await query.OrderByDescending(s => s.ShiftStartUtc).ToListAsync(ct);
        return Ok(list);
    }

    [HttpPost("shifts")]
    [Authorize(Roles = "Admin,Dispatcher,FleetManager")]
    public async Task<ActionResult<DriverShift>> CreateShift([FromBody] DriverShift shift, CancellationToken ct)
    {
        var driver = await _context.Drivers.AsNoTracking().FirstOrDefaultAsync(d => d.Id == shift.DriverId, ct);
        if (driver != null) shift.DriverName = driver.FullName;
        shift.PlannedHours = (decimal)(shift.ShiftEndUtc - shift.ShiftStartUtc).TotalHours;
        _context.DriverShifts.Add(shift);
        await _context.SaveChangesAsync(ct);
        return Ok(shift);
    }

    [HttpPut("shifts/{id}/status")]
    [Authorize(Roles = "Admin,Dispatcher,FleetManager")]
    public async Task<ActionResult<DriverShift>> UpdateShiftStatus(Guid id, [FromBody] string status, CancellationToken ct)
    {
        var shift = await _context.DriverShifts.FirstOrDefaultAsync(s => s.Id == id, ct);
        if (shift == null) return NotFound("Không tìm thấy ca làm việc.");
        shift.Status = status;
        if (status == "Completed")
            shift.ActualHours = (decimal)(DateTime.UtcNow - shift.ShiftStartUtc).TotalHours;
        await _context.SaveChangesAsync(ct);
        return Ok(shift);
    }

    // ======================= Cham cong =======================

    [HttpGet("attendance")]
    public async Task<ActionResult<IReadOnlyList<DriverAttendance>>> GetAttendance(Guid? driverId, CancellationToken ct)
    {
        var query = _context.DriverAttendances.AsNoTracking().AsQueryable();
        if (driverId.HasValue) query = query.Where(a => a.DriverId == driverId.Value);
        var list = await query.OrderByDescending(a => a.WorkDate).ToListAsync(ct);
        return Ok(list);
    }

    [HttpPost("attendance")]
    [Authorize(Roles = "Admin,Dispatcher,FleetManager,Driver")]
    public async Task<ActionResult<DriverAttendance>> RecordAttendance([FromBody] DriverAttendance attendance, CancellationToken ct)
    {
        var driver = await _context.Drivers.AsNoTracking().FirstOrDefaultAsync(d => d.Id == attendance.DriverId, ct);
        if (driver != null) attendance.DriverName = driver.FullName;
        _context.DriverAttendances.Add(attendance);
        await _context.SaveChangesAsync(ct);
        return Ok(attendance);
    }

    [HttpPost("attendance/check-in")]
    [Authorize(Roles = "Admin,Dispatcher,FleetManager,Driver")]
    public async Task<ActionResult<DriverAttendance>> CheckIn([FromBody] Guid driverId, CancellationToken ct)
    {
        var driver = await _context.Drivers.AsNoTracking().FirstOrDefaultAsync(d => d.Id == driverId, ct);
        if (driver == null) return NotFound("Không tìm thấy tài xế.");

        var attendance = new DriverAttendance
        {
            DriverId = driverId,
            DriverName = driver.FullName,
            WorkDate = DateTime.UtcNow.Date,
            Status = AttendanceStatus.Present,
            CheckInAtUtc = DateTime.UtcNow,
        };
        _context.DriverAttendances.Add(attendance);
        await _context.SaveChangesAsync(ct);
        return Ok(attendance);
    }

    [HttpPost("attendance/check-out")]
    [Authorize(Roles = "Admin,Dispatcher,FleetManager,Driver")]
    public async Task<ActionResult<DriverAttendance>> CheckOut([FromBody] Guid attendanceId, CancellationToken ct)
    {
        var attendance = await _context.DriverAttendances.FirstOrDefaultAsync(a => a.Id == attendanceId, ct);
        if (attendance == null) return NotFound("Không tìm thấy bản ghi chấm công.");
        attendance.CheckOutAtUtc = DateTime.UtcNow;
        if (attendance.CheckInAtUtc.HasValue)
        {
            var minutes = (DateTime.UtcNow - attendance.CheckInAtUtc.Value).TotalMinutes;
            attendance.WorkedMinutes = (decimal)minutes;
            attendance.WorkedHours = (decimal)minutes / 60m;
        }
        await _context.SaveChangesAsync(ct);
        return Ok(attendance);
    }

    // ======================= Luong & thuong =======================

    [HttpGet("payrolls")]
    public async Task<ActionResult<IReadOnlyList<DriverPayroll>>> GetPayrolls(Guid? driverId, CancellationToken ct)
    {
        var query = _context.DriverPayrolls.AsNoTracking().AsQueryable();
        if (driverId.HasValue) query = query.Where(p => p.DriverId == driverId.Value);
        var list = await query.OrderByDescending(p => p.PeriodEndUtc).ToListAsync(ct);
        return Ok(list);
    }

    /// <summary>Tinh luong cho mot tai xe trong ky.</summary>
    [HttpPost("payrolls/calculate")]
    [Authorize(Roles = "Admin,Accountant")]
    public async Task<ActionResult<DriverPayroll>> CalculatePayroll([FromBody] DriverPayroll input, CancellationToken ct)
    {
        var driver = await _context.Drivers.AsNoTracking().FirstOrDefaultAsync(d => d.Id == input.DriverId, ct);
        if (driver == null) return NotFound("Không tìm thấy tài xế.");
        input.DriverName = driver.FullName;

        var trips = await _context.Trips
            .AsNoTracking()
            .Where(t => t.DriverId == input.DriverId
                && t.StartTimeUtc >= input.PeriodStartUtc
                && t.StartTimeUtc <= input.PeriodEndUtc)
            .ToListAsync(ct);

        input.TripCount = trips.Count;
        input.TotalDistanceKm = trips.Sum(t => t.TotalDistanceKm);
        var tripIds = trips.Select(t => (Guid?)t.Id).ToList();
        var tripOrders = tripIds.Count == 0
            ? new List<Order>()
            : await _context.Orders
                .AsNoTracking()
                .Where(o => o.TripId.HasValue && tripIds.Contains(o.TripId))
                .ToListAsync(ct);
        input.TotalRevenueVnd = tripOrders.Sum(o => o.FreightAmountVnd);
        input.PerTripBonusVnd = trips.Count * 80000m;
        input.PerKmBonusVnd = input.TotalDistanceKm * 1200m;
        input.RevenueBonusVnd = input.TotalRevenueVnd * 0.02m;
        input.GrossPayVnd = input.BaseSalaryVnd + input.PerTripBonusVnd + input.PerKmBonusVnd
            + input.RevenueBonusVnd + input.SafetyBonusVnd + input.FuelBonusVnd + input.OvertimeAmountVnd;
        input.NetPayVnd = input.GrossPayVnd - input.DeductionAmountVnd - input.AdvanceDeductionVnd;

        input.Status = PayrollStatus.Draft;
        input.CreatedAtUtc = DateTime.UtcNow;
        _context.DriverPayrolls.Add(input);
        await _context.SaveChangesAsync(ct);
        return Ok(input);
    }

    [HttpPut("payrolls/{id}/status")]
    [Authorize(Roles = "Admin,Accountant")]
    public async Task<ActionResult<DriverPayroll>> UpdatePayrollStatus(Guid id, [FromBody] PayrollStatus status, CancellationToken ct)
    {
        var payroll = await _context.DriverPayrolls.FirstOrDefaultAsync(p => p.Id == id, ct);
        if (payroll == null) return NotFound("Không tìm thấy bảng lương.");
        payroll.Status = status;
        await _context.SaveChangesAsync(ct);
        return Ok(payroll);
    }

    // ======================= Tam ung =======================

    [HttpGet("advances")]
    public async Task<ActionResult<IReadOnlyList<DriverAdvance>>> GetAdvances(Guid? driverId, CancellationToken ct)
    {
        var query = _context.DriverAdvances.AsNoTracking().AsQueryable();
        if (driverId.HasValue) query = query.Where(a => a.DriverId == driverId.Value);
        var list = await query.OrderByDescending(a => a.CreatedAtUtc).ToListAsync(ct);
        return Ok(list);
    }

    [HttpPost("advances")]
    [Authorize(Roles = "Admin,Dispatcher,Accountant,Driver")]
    public async Task<ActionResult<DriverAdvance>> CreateAdvance([FromBody] DriverAdvance advance, CancellationToken ct)
    {
        var driver = await _context.Drivers.AsNoTracking().FirstOrDefaultAsync(d => d.Id == advance.DriverId, ct);
        if (driver != null) advance.DriverName = driver.FullName;
        advance.Status = AdvanceStatus.Requested;
        advance.RequestedAtUtc = DateTime.UtcNow;
        _context.DriverAdvances.Add(advance);
        await _context.SaveChangesAsync(ct);
        return Ok(advance);
    }

    [HttpPut("advances/{id}/status")]
    [Authorize(Roles = "Admin,Accountant")]
    public async Task<ActionResult<DriverAdvance>> UpdateAdvanceStatus(Guid id, [FromBody] AdvanceStatus status, CancellationToken ct)
    {
        var advance = await _context.DriverAdvances.FirstOrDefaultAsync(a => a.Id == id, ct);
        if (advance == null) return NotFound("Không tìm thấy yêu cầu tạm ứng.");
        advance.Status = status;
        if (status == AdvanceStatus.Approved) advance.ApprovedAtUtc = DateTime.UtcNow;
        if (status == AdvanceStatus.Disbursed) advance.DisbursedAtUtc = DateTime.UtcNow;
        if (status == AdvanceStatus.Settled) advance.SettledAtUtc = DateTime.UtcNow;
        await _context.SaveChangesAsync(ct);
        return Ok(advance);
    }

    // ======================= KPI =======================

    [HttpGet("kpis")]
    public async Task<ActionResult<IReadOnlyList<DriverKpi>>> GetKpis(Guid? driverId, CancellationToken ct)
    {
        var query = _context.DriverKpis.AsNoTracking().AsQueryable();
        if (driverId.HasValue) query = query.Where(k => k.DriverId == driverId.Value);
        var list = await query.OrderByDescending(k => k.PeriodEndUtc).ToListAsync(ct);
        return Ok(list);
    }

    /// <summary>Tinh lai KPI tu hanh trinh, vi pham va telematics.</summary>
    [HttpPost("kpis/calculate")]
    [Authorize(Roles = "Admin,FleetManager")]
    public async Task<ActionResult<DriverKpi>> CalculateKpi([FromBody] DriverKpi input, CancellationToken ct)
    {
        var driver = await _context.Drivers.AsNoTracking().FirstOrDefaultAsync(d => d.Id == input.DriverId, ct);
        if (driver == null) return NotFound("Không tìm thấy tài xế.");
        input.DriverName = driver.FullName;

        var trips = await _context.Trips
            .AsNoTracking()
            .Where(t => t.DriverId == input.DriverId
                && t.StartTimeUtc >= input.PeriodStartUtc
                && t.StartTimeUtc <= input.PeriodEndUtc)
            .ToListAsync(ct);

        var violations = await _context.DriverViolations
            .AsNoTracking()
            .Where(v => v.DriverId == input.DriverId
                && v.OccurredAtUtc >= input.PeriodStartUtc
                && v.OccurredAtUtc <= input.PeriodEndUtc)
            .ToListAsync(ct);

        var behaviors = await _context.DrivingBehaviorEvents
            .AsNoTracking()
            .Where(e => e.DriverId == input.DriverId
                && e.OccurredAtUtc >= input.PeriodStartUtc
                && e.OccurredAtUtc <= input.PeriodEndUtc)
            .ToListAsync(ct);

        input.TotalTrips = trips.Count;
        input.OnTimeTrips = trips.Count(t => t.Status == TripStatus.Completed);
        input.OnTimeRatePercent = trips.Count > 0 ? (decimal)input.OnTimeTrips / trips.Count * 100m : 0;
        input.ViolationCount = violations.Count;
        input.AccidentCount = 0;
        input.TotalKm = trips.Sum(t => t.TotalDistanceKm);

        // an toan: moi vi pham tru -15 diem, toi thieu 0
        input.SafetyScore = Math.Max(0, 100m - violations.Count * 15m - behaviors.Count * 3m);
        // nhieu vien: doi voi 1.5% diem
        input.FuelEfficiencyScore = Math.Max(0, 100m - (input.TotalKm > 0 ? input.TotalKm / 1000m * 0.8m : 0));
        input.ComplianceScore = Math.Max(0, 100m - violations.Count * 20m);
        input.CustomerRatingScore = 85m;
        input.OverallScore = (input.OnTimeRatePercent * 0.3m
            + input.SafetyScore * 0.3m
            + input.FuelEfficiencyScore * 0.2m
            + input.CustomerRatingScore * 0.1m
            + input.ComplianceScore * 0.1m);
        input.Rank = input.OverallScore >= 90 ? "A" : input.OverallScore >= 75 ? "B" : input.OverallScore >= 60 ? "C" : "D";
        input.IncentiveAmountVnd = input.Rank switch
        {
            "A" => 2000000m,
            "B" => 1000000m,
            "C" => 500000m,
            _ => 0m
        };

        input.CreatedAtUtc = DateTime.UtcNow;
        _context.DriverKpis.Add(input);
        await _context.SaveChangesAsync(ct);
        return Ok(input);
    }

    // ======================= Vi pham =======================

    [HttpGet("violations")]
    public async Task<ActionResult<IReadOnlyList<DriverViolation>>> GetViolations(Guid? driverId, CancellationToken ct)
    {
        var query = _context.DriverViolations.AsNoTracking().AsQueryable();
        if (driverId.HasValue) query = query.Where(v => v.DriverId == driverId.Value);
        var list = await query.OrderByDescending(v => v.OccurredAtUtc).ToListAsync(ct);
        return Ok(list);
    }

    [HttpPost("violations")]
    [Authorize(Roles = "Admin,Dispatcher,FleetManager")]
    public async Task<ActionResult<DriverViolation>> CreateViolation([FromBody] DriverViolation violation, CancellationToken ct)
    {
        var driver = await _context.Drivers.AsNoTracking().FirstOrDefaultAsync(d => d.Id == violation.DriverId, ct);
        if (driver != null) violation.DriverName = driver.FullName;
        violation.Status = ViolationStatus.Open;
        _context.DriverViolations.Add(violation);
        await _context.SaveChangesAsync(ct);
        return Ok(violation);
    }

    [HttpPut("violations/{id}/status")]
    [Authorize(Roles = "Admin,Dispatcher,FleetManager")]
    public async Task<ActionResult<DriverViolation>> UpdateViolationStatus(Guid id, [FromBody] ViolationStatus status, CancellationToken ct)
    {
        var violation = await _context.DriverViolations.FirstOrDefaultAsync(v => v.Id == id, ct);
        if (violation == null) return NotFound("Không tìm thấy vi phạm.");
        violation.Status = status;
        await _context.SaveChangesAsync(ct);
        return Ok(violation);
    }

    // ======================= Xep hang =======================

    [HttpGet("rankings")]
    public async Task<ActionResult<IReadOnlyList<DriverRanking>>> GetRankings(CancellationToken ct)
    {
        var list = await _context.DriverRankings
            .AsNoTracking()
            .OrderBy(r => r.RankPosition)
            .ToListAsync(ct);
        return Ok(list);
    }

    /// <summary>Tinh lao bang xep hang tai xe theo KPI.</summary>
    [HttpPost("rankings/recalculate")]
    [Authorize(Roles = "Admin,FleetManager")]
    public async Task<ActionResult<IReadOnlyList<DriverRanking>>> RecalculateRankings([FromBody] DateTime periodStartUtc, CancellationToken ct)
    {
        var periodEnd = periodStartUtc.AddDays(30);
        var kpis = await _context.DriverKpis
            .AsNoTracking()
            .Where(k => k.PeriodStartUtc == periodStartUtc && k.PeriodEndUtc == periodEnd)
            .OrderByDescending(k => k.OverallScore)
            .ToListAsync(ct);

        var existing = await _context.DriverRankings
            .Where(r => r.PeriodStartUtc == periodStartUtc)
            .ToListAsync(ct);
        _context.DriverRankings.RemoveRange(existing);
        await _context.SaveChangesAsync(ct);

        var results = new List<DriverRanking>();
        var position = 1;
        foreach (var kpi in kpis)
        {
            var ranking = new DriverRanking
            {
                DriverId = kpi.DriverId,
                DriverName = kpi.DriverName,
                PeriodStartUtc = periodStartUtc,
                PeriodEndUtc = periodEnd,
                RankPosition = position++,
                TotalScore = kpi.OverallScore,
                PreviousRankPosition = position - 1,
                OnTimeRatePercent = kpi.OnTimeRatePercent,
                SafetyScore = kpi.SafetyScore,
                CustomerRatingScore = kpi.CustomerRatingScore,
                TotalTrips = kpi.TotalTrips,
                RewardDescription = kpi.Rank == "A" ? "Thuong top 3 thang" : kpi.Rank == "B" ? "Thuong khuyen nghi" : "",
                CreatedAtUtc = DateTime.UtcNow,
            };
            _context.DriverRankings.Add(ranking);
            results.Add(ranking);
        }

        await _context.SaveChangesAsync(ct);
        return Ok(results);
    }
}
