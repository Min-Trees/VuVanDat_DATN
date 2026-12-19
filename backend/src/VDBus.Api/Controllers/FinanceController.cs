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
/// Tai chinh van tai: cong no phai thu, phieu thu chi, quyet toan chuyen xe,
/// dinh muc chi phi, ngan sach van hanh va phan tich loi nhuan.
/// </summary>
[ApiController]
[Route("api/v1/finance")]
[Authorize]
public class FinanceController : ControllerBase
{
    private readonly IApplicationDbContext _context;

    public FinanceController(IApplicationDbContext context)
    {
        _context = context;
    }

    // ======================= Cong no phai thu =======================

    [HttpGet("receivables")]
    public async Task<ActionResult<IReadOnlyList<Receivable>>> GetReceivables(PayableStatus? status, CancellationToken ct)
    {
        var query = _context.Receivables.AsNoTracking().AsQueryable();
        if (status.HasValue) query = query.Where(r => r.Status == status.Value);
        var list = await query.OrderBy(r => r.DueDateUtc).ToListAsync(ct);
        return Ok(list);
    }

    [HttpPost("receivables")]
    [Authorize(Roles = "Admin,Accountant")]
    public async Task<ActionResult<Receivable>> CreateReceivable([FromBody] Receivable receivable, CancellationToken ct)
    {
        receivable.OutstandingAmountVnd = receivable.AmountVnd - receivable.PaidAmountVnd;
        receivable.Status = receivable.OutstandingAmountVnd <= 0
            ? PayableStatus.Paid
            : receivable.OutstandingAmountVnd < receivable.AmountVnd
                ? PayableStatus.PartiallyPaid
                : PayableStatus.Unpaid;
        _context.Receivables.Add(receivable);
        await _context.SaveChangesAsync(ct);
        return Ok(receivable);
    }

    [HttpPost("receivables/{id}/pay")]
    [Authorize(Roles = "Admin,Accountant")]
    public async Task<ActionResult<Receivable>> PayReceivable(Guid id, [FromBody] decimal amount, CancellationToken ct)
    {
        var receivable = await _context.Receivables.FirstOrDefaultAsync(r => r.Id == id, ct);
        if (receivable == null) return NotFound("Không tìm thấy công nợ phải thu.");
        receivable.PaidAmountVnd += amount;
        receivable.OutstandingAmountVnd = receivable.AmountVnd - receivable.PaidAmountVnd;
        receivable.Status = receivable.OutstandingAmountVnd <= 0
            ? PayableStatus.Paid
            : PayableStatus.PartiallyPaid;
        if (receivable.Status == PayableStatus.Paid) receivable.OverdueDays = 0;
        await _context.SaveChangesAsync(ct);
        return Ok(receivable);
    }

    // ======================= Phieu thu / chi =======================

    [HttpGet("vouchers")]
    public async Task<ActionResult<IReadOnlyList<CashVoucher>>> GetVouchers(TransactionType? type, CancellationToken ct)
    {
        var query = _context.CashVouchers.AsNoTracking().AsQueryable();
        if (type.HasValue) query = query.Where(v => v.Type == type.Value);
        var list = await query.OrderByDescending(v => v.VoucherDateUtc).ToListAsync(ct);
        return Ok(list);
    }

    [HttpPost("vouchers")]
    [Authorize(Roles = "Admin,Accountant")]
    public async Task<ActionResult<CashVoucher>> CreateVoucher([FromBody] CashVoucher voucher, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(voucher.VoucherCode))
            voucher.VoucherCode = (voucher.Type == TransactionType.Receipt ? "PT" : "PC")
                + $"-{DateTime.UtcNow:yyyyMMdd}-{Guid.NewGuid().ToString("N")[..6]}";
        voucher.Status = VoucherStatus.Draft;
        _context.CashVouchers.Add(voucher);
        await _context.SaveChangesAsync(ct);
        return Ok(voucher);
    }

    [HttpPut("vouchers/{id}/post")]
    [Authorize(Roles = "Admin,Accountant")]
    public async Task<ActionResult<CashVoucher>> PostVoucher(Guid id, CancellationToken ct)
    {
        var voucher = await _context.CashVouchers.FirstOrDefaultAsync(v => v.Id == id, ct);
        if (voucher == null) return NotFound("Không tìm thấy phiếu.");
        voucher.Status = VoucherStatus.Posted;
        voucher.PostedAtUtc = DateTime.UtcNow;
        await _context.SaveChangesAsync(ct);
        return Ok(voucher);
    }

    // ======================= Quyet toan chuyen xe =======================

    [HttpGet("settlements")]
    public async Task<ActionResult<IReadOnlyList<TripSettlement>>> GetSettlements(CancellationToken ct)
    {
        var list = await _context.TripSettlements
            .AsNoTracking()
            .OrderByDescending(s => s.CreatedAtUtc)
            .ToListAsync(ct);
        return Ok(list);
    }

    /// <summary>Quyet toan chuyen: tong hop doanh thu va chi phi.</summary>
    [HttpPost("settlements")]
    [Authorize(Roles = "Admin,Accountant")]
    public async Task<ActionResult<TripSettlement>> SettleTrip([FromBody] TripSettlement input, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(input.SettlementCode))
            input.SettlementCode = $"QT-{DateTime.UtcNow:yyyyMMdd}-{Guid.NewGuid().ToString("N")[..6]}";

        var trip = await _context.Trips.AsNoTracking().FirstOrDefaultAsync(t => t.Id == input.TripId, ct);
        if (trip == null) return NotFound("Không tìm thấy chuyến xe.");
        input.TripCode = trip.TripCode;

        // Doanh thu tu don hang + phu phi
        var orders = await _context.Orders
            .AsNoTracking()
            .Where(o => o.TripId == input.TripId)
            .ToListAsync(ct);
        input.RevenueVnd = orders.Sum(o => o.FreightAmountVnd);

        var surcharges = await _context.Surcharges
            .AsNoTracking()
            .Where(s => s.TripId == input.TripId && s.Status == SurchargeStatus.Billed)
            .ToListAsync(ct);
        input.WaitingCostVnd = surcharges.Where(s => s.Type == SurchargeType.Waiting).Sum(s => s.AmountVnd);
        input.LoadingCostVnd = surcharges.Where(s => s.Type == SurchargeType.Loading || s.Type == SurchargeType.Unloading).Sum(s => s.AmountVnd);
        input.TollCostVnd = surcharges.Where(s => s.Type == SurchargeType.Toll).Sum(s => s.AmountVnd);

        // Chi phi tu bang gia dinh muc
        var vehicleType = trip.Vehicle != null ? trip.Vehicle.Type.ToString() : string.Empty;
        var costNorm = await _context.CostNorms
            .AsNoTracking()
            .Where(c => c.IsActive && (c.VehicleType == "" || c.VehicleType == vehicleType))
            .FirstOrDefaultAsync(ct);
        if (costNorm != null)
        {
            input.FuelCostVnd = trip.TotalDistanceKm / 100m * costNorm.FuelLitrePer100Km * costNorm.FuelPriceVnd;
            if (input.TollCostVnd == 0) input.TollCostVnd = costNorm.TollAmountVnd;
            if (input.LoadingCostVnd == 0) input.LoadingCostVnd = costNorm.LoadingAmountVnd;
            input.DriverLaborCostVnd = costNorm.DriverLaborAmountVnd;
        }

        input.TotalCostVnd = input.FuelCostVnd + input.TollCostVnd + input.LoadingCostVnd
            + input.WaitingCostVnd + input.SubcontractCostVnd + input.DriverLaborCostVnd
            + input.MaintenanceCostVnd + input.OtherCostVnd;
        input.GrossProfitVnd = input.RevenueVnd - input.TotalCostVnd;
        input.GrossMarginPercent = input.RevenueVnd > 0
            ? input.GrossProfitVnd / input.RevenueVnd * 100m
            : 0;
        input.Status = TripSettlementStatus.Draft;

        _context.TripSettlements.Add(input);
        await _context.SaveChangesAsync(ct);
        return Ok(input);
    }

    [HttpPut("settlements/{id}/status")]
    [Authorize(Roles = "Admin,Accountant")]
    public async Task<ActionResult<TripSettlement>> UpdateSettlementStatus(Guid id, [FromBody] TripSettlementStatus status, CancellationToken ct)
    {
        var settlement = await _context.TripSettlements.FirstOrDefaultAsync(s => s.Id == id, ct);
        if (settlement == null) return NotFound("Không tìm thấy phiếu quyết toán.");
        settlement.Status = status;
        if (status == TripSettlementStatus.Paid) settlement.SettledAtUtc = DateTime.UtcNow;
        await _context.SaveChangesAsync(ct);
        return Ok(settlement);
    }

    // ======================= Dinh muc chi phi =======================

    [HttpGet("cost-norms")]
    public async Task<ActionResult<IReadOnlyList<CostNorm>>> GetCostNorms(CancellationToken ct)
    {
        var list = await _context.CostNorms
            .AsNoTracking()
            .OrderBy(c => c.Name)
            .ToListAsync(ct);
        return Ok(list);
    }

    [HttpPost("cost-norms")]
    [Authorize(Roles = "Admin,Accountant")]
    public async Task<ActionResult<CostNorm>> CreateCostNorm([FromBody] CostNorm norm, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(norm.NormCode))
            norm.NormCode = $"DM-{Guid.NewGuid().ToString("N")[..8].ToUpperInvariant()}";
        _context.CostNorms.Add(norm);
        await _context.SaveChangesAsync(ct);
        return Ok(norm);
    }

    // ======================= Ngan sach van hanh =======================

    [HttpGet("budgets")]
    public async Task<ActionResult<IReadOnlyList<OperatingBudget>>> GetBudgets(CancellationToken ct)
    {
        var list = await _context.OperatingBudgets
            .AsNoTracking()
            .OrderByDescending(b => b.PeriodStartUtc)
            .ToListAsync(ct);
        return Ok(list);
    }

    [HttpPost("budgets")]
    [Authorize(Roles = "Admin,Accountant")]
    public async Task<ActionResult<OperatingBudget>> CreateBudget([FromBody] OperatingBudget budget, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(budget.BudgetCode))
            budget.BudgetCode = $"NS-{DateTime.UtcNow:yyyyMMdd}-{Guid.NewGuid().ToString("N")[..6]}";
        budget.Status = BudgetStatus.Draft;
        _context.OperatingBudgets.Add(budget);
        await _context.SaveChangesAsync(ct);
        return Ok(budget);
    }

    [HttpPost("budgets/{id}/actual")]
    [Authorize(Roles = "Admin,Accountant")]
    public async Task<ActionResult<OperatingBudget>> UpdateActualAmount(Guid id, [FromBody] decimal actualAmount, CancellationToken ct)
    {
        var budget = await _context.OperatingBudgets.FirstOrDefaultAsync(b => b.Id == id, ct);
        if (budget == null) return NotFound("Không tìm thấy ngân sách.");
        budget.ActualAmountVnd = actualAmount;
        budget.VarianceAmountVnd = budget.PlannedAmountVnd - actualAmount;
        budget.VariancePercent = budget.PlannedAmountVnd > 0
            ? budget.VarianceAmountVnd / budget.PlannedAmountVnd * 100m
            : 0;
        await _context.SaveChangesAsync(ct);
        return Ok(budget);
    }

    // ======================= Phan tich loi nhuan =======================

    /// <summary>Phan tich loi nhuan theo nhieu chieu (xe, chuyen, khach hang).</summary>
    [HttpGet("profit-analysis")]
    public async Task<ActionResult<IReadOnlyList<ProfitAnalysis>>> GetProfitAnalysis(
        [FromQuery] ProfitAnalysisDimension dimension = ProfitAnalysisDimension.Trip,
        [FromQuery] DateTime? from = null,
        [FromQuery] DateTime? to = null,
        CancellationToken ct = default)
    {
        var start = from ?? DateTime.UtcNow.AddMonths(-1);
        var end = to ?? DateTime.UtcNow;

        var settlements = await _context.TripSettlements
            .AsNoTracking()
            .Where(s => s.CreatedAtUtc >= start && s.CreatedAtUtc <= end)
            .ToListAsync(ct);

        var results = new List<ProfitAnalysis>();

        if (dimension == ProfitAnalysisDimension.Trip)
        {
            foreach (var s in settlements)
            {
                results.Add(new ProfitAnalysis
                {
                    Dimension = dimension,
                    DimensionKey = s.TripId.ToString(),
                    DimensionName = s.TripCode,
                    PeriodStartUtc = start,
                    PeriodEndUtc = end,
                    TripCount = 1,
                    RevenueVnd = s.RevenueVnd,
                    TotalCostVnd = s.TotalCostVnd,
                    GrossProfitVnd = s.GrossProfitVnd,
                    GrossMarginPercent = s.GrossMarginPercent,
                    RevenuePerTripVnd = s.RevenueVnd,
                });
            }
        }
        else if (dimension == ProfitAnalysisDimension.Vehicle)
        {
            foreach (var group in settlements.GroupBy(s => s.VehicleId))
            {
                results.Add(new ProfitAnalysis
                {
                    Dimension = dimension,
                    DimensionKey = group.Key?.ToString() ?? "N/A",
                    DimensionName = group.Key?.ToString() ?? "N/A",
                    PeriodStartUtc = start,
                    PeriodEndUtc = end,
                    TripCount = group.Count(),
                    TotalDistanceKm = _context.Trips.AsNoTracking().Where(t => group.Select(s => s.TripId).Contains(t.Id)).Sum(t => t.ActualDistanceKm),
                    RevenueVnd = group.Sum(g => g.RevenueVnd),
                    TotalCostVnd = group.Sum(g => g.TotalCostVnd),
                    GrossProfitVnd = group.Sum(g => g.GrossProfitVnd),
                    GrossMarginPercent = group.Sum(g => g.RevenueVnd) > 0
                        ? group.Sum(g => g.GrossProfitVnd) / group.Sum(g => g.RevenueVnd) * 100m
                        : 0,
                    RevenuePerTripVnd = group.Count() > 0 ? group.Sum(g => g.RevenueVnd) / group.Count() : 0,
                });
            }
        }
        else if (dimension == ProfitAnalysisDimension.Customer)
        {
            // Lay doanh thu/chi phi that tu quyet toan chuyen -> trip -> don hang -> khach hang.
            var tripIds = settlements.Select(s => s.TripId).ToList();
            var orderMap = await _context.Orders.AsNoTracking()
                .Where(o => o.TripId.HasValue && tripIds.Contains(o.TripId.Value))
                .Select(o => new { TripId = o.TripId!.Value, o.CustomerId, CustomerName = o.Customer != null ? o.Customer.Name : "" })
                .ToListAsync(ct);
            var map = orderMap.GroupBy(o => o.TripId).ToDictionary(g => g.Key, g => g.First());
            var settled = settlements.Where(s => map.ContainsKey(s.TripId)).ToList();
            foreach (var group in settled.GroupBy(s => map[s.TripId].CustomerId))
            {
                var revenue = group.Sum(s => s.RevenueVnd);
                var cost = group.Sum(s => s.TotalCostVnd);
                results.Add(new ProfitAnalysis
                {
                    Dimension = dimension,
                    DimensionKey = group.Key.ToString(),
                    DimensionName = map[group.First().TripId].CustomerName,
                    PeriodStartUtc = start,
                    PeriodEndUtc = end,
                    TripCount = group.Count(),
                    RevenueVnd = revenue,
                    TotalCostVnd = cost,
                    GrossProfitVnd = revenue - cost,
                    GrossMarginPercent = revenue > 0 ? (revenue - cost) / revenue * 100m : 0,
                    RevenuePerTripVnd = group.Count() > 0 ? revenue / group.Count() : 0,
                });
            }
        }
        else
        {
            var revenue = settlements.Sum(s => s.RevenueVnd);
            var cost = settlements.Sum(s => s.TotalCostVnd);
            results.Add(new ProfitAnalysis
            {
                Dimension = dimension,
                DimensionKey = "ALL",
                DimensionName = "Tổng hợp",
                PeriodStartUtc = start,
                PeriodEndUtc = end,
                TripCount = settlements.Count,
                RevenueVnd = revenue,
                TotalCostVnd = cost,
                GrossProfitVnd = revenue - cost,
                GrossMarginPercent = revenue > 0 ? (revenue - cost) / revenue * 100m : 0,
                RevenuePerTripVnd = settlements.Count > 0 ? revenue / settlements.Count : 0,
            });
        }

        return Ok(results);
    }
}
