using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.EntityFrameworkCore;
using VDBus.Application.Common.Interfaces;
using VDBus.Application.DTOs.Hr;
using VDBus.Domain.Entities;
using VDBus.Domain.Enums;

namespace VDBus.Application.Services;

public interface IHrService
{
    Task<HrDashboardDto> GetDashboardAsync(CancellationToken ct = default);
    Task<IReadOnlyList<DriverDocumentDto>> GetExpiringDocumentsAsync(int withinDays = 30, CancellationToken ct = default);
    Task<DriverContractDto> CreateContractAsync(DriverContractSaveDto request, CancellationToken ct = default);
    Task<DriverDocumentDto> AddDocumentAsync(DriverDocumentSaveDto request, CancellationToken ct = default);
    Task<LeaveRequestDto> CreateLeaveAsync(LeaveRequestSaveDto request, CancellationToken ct = default);
    Task<LeaveRequestDto?> DecideLeaveAsync(Guid id, string decision, string approver, CancellationToken ct = default);
    Task<ShiftSwapDto> CreateSwapAsync(ShiftSwapSaveDto request, CancellationToken ct = default);
    Task<ShiftSwapDto?> DecideSwapAsync(Guid id, string decision, string approver, CancellationToken ct = default);
    Task<PayrollApproveResultDto?> ApprovePayrollAsync(Guid payrollId, string approver, CancellationToken ct = default);
    Task<DriverViolationDto> CreateViolationAsync(DriverViolationSaveDto request, CancellationToken ct = default);
    Task<IReadOnlyList<DriverContractDto>> GetContractsAsync(Guid? driverId, CancellationToken ct = default);
    Task<IReadOnlyList<DriverDocumentDto>> GetDocumentsAsync(Guid? driverId, CancellationToken ct = default);
    Task<IReadOnlyList<LeaveRequestDto>> GetLeavesAsync(Guid? driverId, string? status, CancellationToken ct = default);
    Task<IReadOnlyList<ShiftSwapDto>> GetSwapsAsync(CancellationToken ct = default);
}

public class HrService : IHrService
{
    private readonly IApplicationDbContext _context;
    private readonly ICurrentTenantService _tenant;

    public HrService(IApplicationDbContext context, ICurrentTenantService tenant)
    {
        _context = context;
        _tenant = tenant;
    }

    public async Task<HrDashboardDto> GetDashboardAsync(CancellationToken ct = default)
    {
        var today = DateTime.UtcNow.Date;
        var docs = await _context.DriverDocuments.AsNoTracking().ToListAsync(ct);
        return new HrDashboardDto
        {
            TotalDrivers = await _context.Drivers.CountAsync(d => !d.IsDeleted, ct),
            ExpiringDocuments = docs.Count(d => d.ExpiryDateUtc.HasValue && d.ExpiryDateUtc >= today && d.ExpiryDateUtc <= today.AddDays(30)),
            ExpiredDocuments = docs.Count(d => d.ExpiryDateUtc.HasValue && d.ExpiryDateUtc < today),
            PendingLeaves = await _context.DriverLeaveRequests.CountAsync(l => l.Status == "Pending", ct),
            PendingSwaps = await _context.ShiftSwapRequests.CountAsync(s => s.Status == "Pending", ct),
            DraftPayrolls = await _context.DriverPayrolls.CountAsync(p => p.Status == PayrollStatus.Draft, ct),
            OpenViolations = await _context.DriverViolations.CountAsync(v => v.Status == ViolationStatus.Open, ct)
        };
    }

    public async Task<IReadOnlyList<DriverDocumentDto>> GetExpiringDocumentsAsync(int withinDays = 30, CancellationToken ct = default)
    {
        var cutoff = DateTime.UtcNow.Date.AddDays(withinDays);
        var docs = await _context.DriverDocuments.AsNoTracking()
            .Where(d => d.ExpiryDateUtc.HasValue && d.ExpiryDateUtc <= cutoff && !d.IsDeleted)
            .OrderBy(d => d.ExpiryDateUtc).ToListAsync(ct);
        return docs.Select(d => new DriverDocumentDto
        {
            Id = d.Id, DriverId = d.DriverId, DocumentType = d.DocumentType,
            DocumentNumber = d.DocumentNumber, ExpiryDateUtc = d.ExpiryDateUtc,
            Status = d.ExpiryDateUtc < DateTime.UtcNow.Date ? "Expired" : "Expiring",
            DaysToExpiry = d.ExpiryDateUtc.HasValue ? (int)(d.ExpiryDateUtc.Value.Date - DateTime.UtcNow.Date).TotalDays : 9999
        }).ToList();
    }

    public async Task<DriverContractDto> CreateContractAsync(DriverContractSaveDto request, CancellationToken ct = default)
    {
        var driver = await _context.Drivers.FirstOrDefaultAsync(d => d.Id == request.DriverId, ct)
            ?? throw new KeyNotFoundException($"Không tìm thấy tài xế {request.DriverId}.");
        if (request.EndDateUtc.HasValue && request.EndDateUtc <= request.StartDateUtc)
            throw new ArgumentException("Ngày kết thúc hợp đồng phải sau ngày bắt đầu.");

        var entity = new DriverContract
        {
            Id = Guid.NewGuid(), TenantId = driver.TenantId, DriverId = request.DriverId,
            ContractNumber = request.ContractNumber.Trim(), ContractType = request.ContractType,
            StartDateUtc = request.StartDateUtc, EndDateUtc = request.EndDateUtc,
            BaseSalaryVnd = request.BaseSalaryVnd
        };
        _context.DriverContracts.Add(entity);
        await _context.SaveChangesAsync(ct);
        return new DriverContractDto
        {
            Id = entity.Id, DriverId = entity.DriverId, ContractNumber = entity.ContractNumber,
            ContractType = entity.ContractType, StartDateUtc = entity.StartDateUtc,
            EndDateUtc = entity.EndDateUtc, BaseSalaryVnd = entity.BaseSalaryVnd, Status = entity.Status
        };
    }

    public async Task<DriverDocumentDto> AddDocumentAsync(DriverDocumentSaveDto request, CancellationToken ct = default)
    {
        var driver = await _context.Drivers.FirstOrDefaultAsync(d => d.Id == request.DriverId, ct)
            ?? throw new KeyNotFoundException($"Không tìm thấy tài xế {request.DriverId}.");
        var entity = new DriverDocument
        {
            Id = Guid.NewGuid(), TenantId = driver.TenantId, DriverId = request.DriverId,
            DocumentType = request.DocumentType.Trim(), DocumentNumber = request.DocumentNumber.Trim(),
            IssuedBy = request.IssuedBy, IssuedDateUtc = request.IssuedDateUtc,
            ExpiryDateUtc = request.ExpiryDateUtc, FileUrl = request.FileUrl, Notes = request.Notes,
            Status = request.ExpiryDateUtc.HasValue && request.ExpiryDateUtc < DateTime.UtcNow.Date ? "Expired" : "Valid"
        };
        _context.DriverDocuments.Add(entity);
        await _context.SaveChangesAsync(ct);
        return new DriverDocumentDto
        {
            Id = entity.Id, DriverId = entity.DriverId, DocumentType = entity.DocumentType,
            DocumentNumber = entity.DocumentNumber, ExpiryDateUtc = entity.ExpiryDateUtc, Status = entity.Status
        };
    }

    public async Task<LeaveRequestDto> CreateLeaveAsync(LeaveRequestSaveDto request, CancellationToken ct = default)
    {
        var driver = await _context.Drivers.FirstOrDefaultAsync(d => d.Id == request.DriverId, ct)
            ?? throw new KeyNotFoundException($"Không tìm thấy tài xế {request.DriverId}.");
        if (request.EndDateUtc < request.StartDateUtc)
            throw new ArgumentException("Ngày kết thúc nghỉ phép phải sau ngày bắt đầu.");
        var overlap = await _context.DriverLeaveRequests.AnyAsync(l =>
            l.DriverId == request.DriverId && l.Status == "Approved" &&
            l.StartDateUtc <= request.EndDateUtc && l.EndDateUtc >= request.StartDateUtc, ct);
        if (overlap) throw new InvalidOperationException("Đã có phép được duyệt trùng khoảng thời gian này.");

        var entity = new DriverLeaveRequest
        {
            Id = Guid.NewGuid(), TenantId = driver.TenantId, DriverId = request.DriverId,
            LeaveType = request.LeaveType, StartDateUtc = request.StartDateUtc,
            EndDateUtc = request.EndDateUtc,
            RequestedDays = Math.Max(1, (int)(request.EndDateUtc.Date - request.StartDateUtc.Date).TotalDays + 1),
            Reason = request.Reason
        };
        _context.DriverLeaveRequests.Add(entity);
        await _context.SaveChangesAsync(ct);
        return Map(entity);
    }

    public async Task<LeaveRequestDto?> DecideLeaveAsync(Guid id, string decision, string approver, CancellationToken ct = default)
    {
        if (decision != "Approved" && decision != "Rejected") throw new ArgumentException("Quyết định chỉ nhận Approved/Rejected.");
        var entity = await _context.DriverLeaveRequests.FirstOrDefaultAsync(l => l.Id == id, ct);
        if (entity == null) return null;
        entity.Status = decision;
        entity.ApprovedBy = approver;
        entity.ApprovedAtUtc = DateTime.UtcNow;
        await _context.SaveChangesAsync(ct);
        return Map(entity);
    }

    public async Task<ShiftSwapDto> CreateSwapAsync(ShiftSwapSaveDto request, CancellationToken ct = default)
    {
        var from = await _context.DriverShifts.FirstOrDefaultAsync(s => s.Id == request.FromShiftId, ct)
            ?? throw new KeyNotFoundException("Không tìm thấy ca chuyển đi.");
        var to = await _context.DriverShifts.FirstOrDefaultAsync(s => s.Id == request.ToShiftId, ct)
            ?? throw new KeyNotFoundException("Không tìm thấy ca nhận.");
        if (from.DriverId == to.DriverId) throw new ArgumentException("Không thể đổi ca cho cùng một tài xế.");

        var entity = new ShiftSwapRequest
        {
            Id = Guid.NewGuid(), TenantId = from.TenantId,
            FromDriverId = from.DriverId, ToDriverId = to.DriverId,
            FromShiftId = from.Id, ToShiftId = to.Id, Reason = request.Reason
        };
        _context.ShiftSwapRequests.Add(entity);
        await _context.SaveChangesAsync(ct);
        return Map(entity);
    }

    public async Task<ShiftSwapDto?> DecideSwapAsync(Guid id, string decision, string approver, CancellationToken ct = default)
    {
        if (decision != "Approved" && decision != "Rejected") throw new ArgumentException("Quyết định chỉ nhận Approved/Rejected.");
        var entity = await _context.ShiftSwapRequests.FirstOrDefaultAsync(s => s.Id == id, ct);
        if (entity == null) return null;
        entity.Status = decision;
        entity.ApprovedBy = approver;
        entity.ApprovedAtUtc = DateTime.UtcNow;

        if (decision == "Approved")
        {
            var from = await _context.DriverShifts.FindAsync(entity.FromShiftId);
            var to = await _context.DriverShifts.FindAsync(entity.ToShiftId);
            if (from != null && to != null)
            {
                (from.DriverId, to.DriverId) = (to.DriverId, from.DriverId);
                (from.DriverName, to.DriverName) = (to.DriverName, from.DriverName);
            }
        }
        await _context.SaveChangesAsync(ct);
        return Map(entity);
    }

    public async Task<PayrollApproveResultDto?> ApprovePayrollAsync(Guid payrollId, string approver, CancellationToken ct = default)
    {
        var payroll = await _context.DriverPayrolls.FirstOrDefaultAsync(p => p.Id == payrollId, ct);
        if (payroll == null) return null;
        if (payroll.Status == PayrollStatus.Paid) throw new InvalidOperationException("Bảng lương đã thanh toán, không duyệt lại.");

        var advances = await _context.DriverAdvances
            .Where(a => a.DriverId == payroll.DriverId && a.Status == AdvanceStatus.Disbursed &&
                        a.SettledAmountVnd < a.AmountVnd && !a.IsDeleted).ToListAsync(ct);
        var remainingToDeduct = payroll.AdvanceDeductionVnd > 0 ? payroll.AdvanceDeductionVnd : decimal.MaxValue;
        int settled = 0;
        decimal deducted = 0;
        foreach (var advance in advances)
        {
            var remaining = advance.AmountVnd - advance.SettledAmountVnd;
            var take = Math.Min(remaining, remainingToDeduct);
            if (take <= 0) continue;
            advance.SettledAmountVnd += take;
            deducted += take;
            remainingToDeduct -= take;
            if (advance.SettledAmountVnd >= advance.AmountVnd)
            {
                advance.Status = AdvanceStatus.Settled;
                advance.SettledAtUtc = DateTime.UtcNow;
                advance.PayrollId = payroll.Id;
                settled++;
            }
        }
        payroll.AdvanceDeductionVnd = deducted;
        payroll.DeductionAmountVnd += deducted;
        payroll.NetPayVnd = payroll.GrossPayVnd - payroll.DeductionAmountVnd;
        payroll.Status = PayrollStatus.Approved;
        payroll.ApprovalId = Guid.NewGuid();
        payroll.Notes = (payroll.Notes + $" | Duyệt bởi {approver}").Trim(' ', '|');
        await _context.SaveChangesAsync(ct);

        return new PayrollApproveResultDto
        {
            PayrollId = payroll.Id, NetPayVnd = payroll.NetPayVnd,
            AdvanceDeductionVnd = deducted, AdvancesSettled = settled, Status = payroll.Status.ToString()
        };
    }

    public async Task<DriverViolationDto> CreateViolationAsync(DriverViolationSaveDto request, CancellationToken ct = default)
    {
        var driver = await _context.Drivers.FirstOrDefaultAsync(d => d.Id == request.DriverId, ct)
            ?? throw new KeyNotFoundException($"Không tìm thấy tài xế {request.DriverId}.");
        var entity = new DriverViolation
        {
            Id = Guid.NewGuid(), TenantId = driver.TenantId, DriverId = request.DriverId,
            DriverName = driver.FullName, Type = (ViolationType)request.Type, Description = request.Description,
            FineAmountVnd = request.FineAmountVnd, DeductionAmountVnd = request.DeductionAmountVnd,
            Points = request.Points, Status = ViolationStatus.Open, OccurredAtUtc = request.OccurredAtUtc ?? DateTime.UtcNow,
            Latitude = request.Latitude, Longitude = request.Longitude, Notes = request.Notes,
            TripId = request.TripId, VehicleId = request.VehicleId
        };
        _context.DriverViolations.Add(entity);
        driver.ViolationCount++;
        driver.PerformanceScore = Math.Max(0, driver.PerformanceScore - request.Points);
        await _context.SaveChangesAsync(ct);
        return new DriverViolationDto
        {
            Id = entity.Id, DriverId = entity.DriverId, Type = (int)entity.Type,
            Description = entity.Description, Points = entity.Points,
            FineAmountVnd = entity.FineAmountVnd, Status = (int)entity.Status
        };
    }

    public async Task<IReadOnlyList<DriverContractDto>> GetContractsAsync(Guid? driverId, CancellationToken ct = default)
    {
        var query = _context.DriverContracts.AsNoTracking().Where(c => !c.IsDeleted);
        if (driverId.HasValue) query = query.Where(c => c.DriverId == driverId.Value);
        return await query.OrderByDescending(c => c.StartDateUtc).Select(c => new DriverContractDto
        {
            Id = c.Id, DriverId = c.DriverId, ContractNumber = c.ContractNumber,
            ContractType = c.ContractType, StartDateUtc = c.StartDateUtc, EndDateUtc = c.EndDateUtc,
            BaseSalaryVnd = c.BaseSalaryVnd, Status = c.Status
        }).ToListAsync(ct);
    }

    public async Task<IReadOnlyList<DriverDocumentDto>> GetDocumentsAsync(Guid? driverId, CancellationToken ct = default)
    {
        var query = _context.DriverDocuments.AsNoTracking().Where(d => !d.IsDeleted);
        if (driverId.HasValue) query = query.Where(d => d.DriverId == driverId.Value);
        var docs = await query.OrderBy(d => d.ExpiryDateUtc).ToListAsync(ct);
        return docs.Select(d => new DriverDocumentDto
        {
            Id = d.Id, DriverId = d.DriverId, DocumentType = d.DocumentType,
            DocumentNumber = d.DocumentNumber, ExpiryDateUtc = d.ExpiryDateUtc, Status = d.Status,
            DaysToExpiry = d.ExpiryDateUtc.HasValue ? (int)(d.ExpiryDateUtc.Value.Date - DateTime.UtcNow.Date).TotalDays : 9999
        }).ToList();
    }

    public async Task<IReadOnlyList<LeaveRequestDto>> GetLeavesAsync(Guid? driverId, string? status, CancellationToken ct = default)
    {
        var query = _context.DriverLeaveRequests.AsNoTracking().Where(l => !l.IsDeleted);
        if (driverId.HasValue) query = query.Where(l => l.DriverId == driverId.Value);
        if (!string.IsNullOrWhiteSpace(status)) query = query.Where(l => l.Status == status);
        var items = await query.OrderByDescending(l => l.StartDateUtc).ToListAsync(ct);
        return items.Select(Map).ToList();
    }

    public async Task<IReadOnlyList<ShiftSwapDto>> GetSwapsAsync(CancellationToken ct = default)
    {
        return await _context.ShiftSwapRequests.AsNoTracking().Where(s => !s.IsDeleted)
            .OrderByDescending(s => s.CreatedAtUtc)
            .Select(s => new ShiftSwapDto
            {
                Id = s.Id, FromDriverId = s.FromDriverId, ToDriverId = s.ToDriverId,
                FromShiftId = s.FromShiftId, ToShiftId = s.ToShiftId, Reason = s.Reason, Status = s.Status
            }).ToListAsync(ct);
    }

    private static LeaveRequestDto Map(DriverLeaveRequest l) => new()
    {
        Id = l.Id, DriverId = l.DriverId, LeaveType = l.LeaveType, StartDateUtc = l.StartDateUtc,
        EndDateUtc = l.EndDateUtc, RequestedDays = l.RequestedDays, Reason = l.Reason,
        Status = l.Status, ApprovedBy = l.ApprovedBy, RejectionReason = l.RejectionReason
    };

    private static ShiftSwapDto Map(ShiftSwapRequest s) => new()
    {
        Id = s.Id, FromDriverId = s.FromDriverId, ToDriverId = s.ToDriverId,
        FromShiftId = s.FromShiftId, ToShiftId = s.ToShiftId, Reason = s.Reason, Status = s.Status
    };
}

public class DriverViolationSaveDto
{
    public Guid DriverId { get; set; }
    public int Type { get; set; }
    public string Description { get; set; } = string.Empty;
    public decimal FineAmountVnd { get; set; }
    public decimal DeductionAmountVnd { get; set; }
    public int Points { get; set; }
    public DateTime? OccurredAtUtc { get; set; }
    public double Latitude { get; set; }
    public double Longitude { get; set; }
    public string Notes { get; set; } = string.Empty;
    public Guid? TripId { get; set; }
    public Guid? VehicleId { get; set; }
}

public class DriverViolationDto
{
    public Guid Id { get; set; }
    public Guid DriverId { get; set; }
    public int Type { get; set; }
    public string Description { get; set; } = string.Empty;
    public int Points { get; set; }
    public decimal FineAmountVnd { get; set; }
    public int Status { get; set; }
}
