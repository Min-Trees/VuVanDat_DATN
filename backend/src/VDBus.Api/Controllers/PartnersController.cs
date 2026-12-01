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
/// Nha cung cap & doi tac van tai: ho so doi tac, hop dong, don thue,
/// nang luc ho tro, doi soat, cong no va danh gia.
/// </summary>
[ApiController]
[Route("api/v1/partners")]
[Authorize]
public class PartnersController : ControllerBase
{
    private readonly IApplicationDbContext _context;

    public PartnersController(IApplicationDbContext context)
    {
        _context = context;
    }

    // ======================= Ho so doi tac =======================

    [HttpGet("partners")]
    public async Task<ActionResult<IReadOnlyList<TransportPartner>>> GetPartners(CancellationToken ct)
    {
        var list = await _context.TransportPartners
            .AsNoTracking()
            .OrderBy(p => p.Name)
            .ToListAsync(ct);
        return Ok(list);
    }

    [HttpPost("partners")]
    [Authorize(Roles = "Admin,Dispatcher,Accountant")]
    public async Task<ActionResult<TransportPartner>> CreatePartner([FromBody] TransportPartner partner, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(partner.PartnerCode))
            partner.PartnerCode = $"DT-{Guid.NewGuid().ToString("N")[..8].ToUpperInvariant()}";
        _context.TransportPartners.Add(partner);
        await _context.SaveChangesAsync(ct);
        return Ok(partner);
    }

    [HttpPut("partners/{id}")]
    [Authorize(Roles = "Admin,Dispatcher,Accountant")]
    public async Task<ActionResult<TransportPartner>> UpdatePartner(Guid id, [FromBody] TransportPartner update, CancellationToken ct)
    {
        var partner = await _context.TransportPartners.FirstOrDefaultAsync(p => p.Id == id, ct);
        if (partner == null) return NotFound("Không tìm thấy đối tác.");
        partner.Name = update.Name;
        partner.TaxCode = update.TaxCode;
        partner.Address = update.Address;
        partner.ContactName = update.ContactName;
        partner.ContactPhone = update.ContactPhone;
        partner.Email = update.Email;
        partner.CreditLimitVnd = update.CreditLimitVnd;
        partner.PaymentTermDays = update.PaymentTermDays;
        partner.IsActive = update.IsActive;
        partner.UpdatedAtUtc = DateTime.UtcNow;
        await _context.SaveChangesAsync(ct);
        return Ok(partner);
    }

    // ======================= Hop dong doi tac =======================

    [HttpGet("contracts")]
    public async Task<ActionResult<IReadOnlyList<PartnerContract>>> GetContracts(CancellationToken ct)
    {
        var list = await _context.PartnerContracts
            .AsNoTracking()
            .OrderByDescending(c => c.CreatedAtUtc)
            .ToListAsync(ct);
        return Ok(list);
    }

    [HttpPost("contracts")]
    [Authorize(Roles = "Admin,Dispatcher,Accountant")]
    public async Task<ActionResult<PartnerContract>> CreateContract([FromBody] PartnerContract contract, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(contract.ContractCode))
            contract.ContractCode = $"HDDT-{DateTime.UtcNow:yyyyMMdd}-{Guid.NewGuid().ToString("N")[..6]}";
        _context.PartnerContracts.Add(contract);
        await _context.SaveChangesAsync(ct);
        return Ok(contract);
    }

    // ======================= Don thue van chuyen =======================

    [HttpGet("subcontracts")]
    public async Task<ActionResult<IReadOnlyList<SubcontractOrder>>> GetSubcontracts(CancellationToken ct)
    {
        var list = await _context.SubcontractOrders
            .AsNoTracking()
            .OrderByDescending(s => s.CreatedAtUtc)
            .ToListAsync(ct);
        return Ok(list);
    }

    [HttpPost("subcontracts")]
    [Authorize(Roles = "Admin,Dispatcher,Accountant")]
    public async Task<ActionResult<SubcontractOrder>> CreateSubcontract([FromBody] SubcontractOrder subcontract, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(subcontract.SubcontractCode))
            subcontract.SubcontractCode = $"DT-{DateTime.UtcNow:yyyyMMdd}-{Guid.NewGuid().ToString("N")[..6]}";
        subcontract.Status = SubcontractStatus.Requested;
        subcontract.RequestedAtUtc = DateTime.UtcNow;
        _context.SubcontractOrders.Add(subcontract);
        await _context.SaveChangesAsync(ct);
        return Ok(subcontract);
    }

    [HttpPut("subcontracts/{id}/status")]
    [Authorize(Roles = "Admin,Dispatcher,Accountant")]
    public async Task<ActionResult<SubcontractOrder>> UpdateSubcontractStatus(Guid id, [FromBody] SubcontractStatus status, CancellationToken ct)
    {
        var subcontract = await _context.SubcontractOrders.FirstOrDefaultAsync(s => s.Id == id, ct);
        if (subcontract == null) return NotFound("Không tìm thấy đơn thuê.");
        subcontract.Status = status;
        if (status == SubcontractStatus.Accepted) subcontract.AcceptedAtUtc = DateTime.UtcNow;
        if (status == SubcontractStatus.Completed) subcontract.CompletedAtUtc = DateTime.UtcNow;
        await _context.SaveChangesAsync(ct);
        return Ok(subcontract);
    }

    // ======================= Nang luc ho tro =======================

    [HttpGet("capabilities")]
    public async Task<ActionResult<IReadOnlyList<PartnerCapability>>> GetCapabilities(Guid? partnerId, CancellationToken ct)
    {
        var query = _context.PartnerCapabilities.AsNoTracking().AsQueryable();
        if (partnerId.HasValue) query = query.Where(c => c.PartnerId == partnerId.Value);
        var list = await query.ToListAsync(ct);
        return Ok(list);
    }

    [HttpPost("capabilities")]
    [Authorize(Roles = "Admin,Dispatcher")]
    public async Task<ActionResult<PartnerCapability>> CreateCapability([FromBody] PartnerCapability capability, CancellationToken ct)
    {
        _context.PartnerCapabilities.Add(capability);
        await _context.SaveChangesAsync(ct);
        return Ok(capability);
    }

    // ======================= Doi soat =======================

    [HttpGet("reconciliations")]
    public async Task<ActionResult<IReadOnlyList<PartnerReconciliation>>> GetReconciliations(CancellationToken ct)
    {
        var list = await _context.PartnerReconciliations
            .AsNoTracking()
            .OrderByDescending(r => r.PeriodEndUtc)
            .ToListAsync(ct);
        return Ok(list);
    }

    /// <summary>Tao phieu doi soat tu cac don thue trong ky.</summary>
    [HttpPost("reconciliations")]
    [Authorize(Roles = "Admin,Accountant")]
    public async Task<ActionResult<PartnerReconciliation>> CreateReconciliation([FromBody] PartnerReconciliation input, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(input.ReconciliationCode))
            input.ReconciliationCode = $"DS-{DateTime.UtcNow:yyyyMMdd}-{Guid.NewGuid().ToString("N")[..6]}";

        var subcontracts = await _context.SubcontractOrders
            .AsNoTracking()
            .Where(s => s.PartnerId == input.PartnerId
                && s.Status == SubcontractStatus.Completed
                && s.CompletedAtUtc >= input.PeriodStartUtc
                && s.CompletedAtUtc <= input.PeriodEndUtc)
            .ToListAsync(ct);

        input.SubcontractCount = subcontracts.Count;
        input.TotalDistanceKm = subcontracts.Sum(s => s.DistanceKm);
        input.FreightAmountVnd = subcontracts.Sum(s => s.ActualAmountVnd);
        input.FuelSurchargeVnd = input.FreightAmountVnd * 0.1m;
        input.TotalAmountVnd = input.FreightAmountVnd + input.FuelSurchargeVnd - input.DeductionAmountVnd;
        input.OutstandingAmountVnd = input.TotalAmountVnd - input.PaidAmountVnd;

        _context.PartnerReconciliations.Add(input);
        await _context.SaveChangesAsync(ct);
        return Ok(input);
    }

    // ======================= Cong no phai tra =======================

    [HttpGet("payables")]
    public async Task<ActionResult<IReadOnlyList<PartnerPayable>>> GetPayables(Guid? partnerId, CancellationToken ct)
    {
        var query = _context.PartnerPayables.AsNoTracking().AsQueryable();
        if (partnerId.HasValue) query = query.Where(p => p.PartnerId == partnerId.Value);
        var list = await query.OrderBy(p => p.DueDateUtc).ToListAsync(ct);
        return Ok(list);
    }

    [HttpPost("payables")]
    [Authorize(Roles = "Admin,Accountant")]
    public async Task<ActionResult<PartnerPayable>> CreatePayable([FromBody] PartnerPayable payable, CancellationToken ct)
    {
        payable.OutstandingAmountVnd = payable.AmountVnd - payable.PaidAmountVnd;
        payable.Status = payable.OutstandingAmountVnd <= 0
            ? PayableStatus.Paid
            : payable.OutstandingAmountVnd < payable.AmountVnd
                ? PayableStatus.PartiallyPaid
                : PayableStatus.Unpaid;
        _context.PartnerPayables.Add(payable);
        await _context.SaveChangesAsync(ct);
        return Ok(payable);
    }

    [HttpPost("payables/{id}/pay")]
    [Authorize(Roles = "Admin,Accountant")]
    public async Task<ActionResult<PartnerPayable>> PayPayable(Guid id, [FromBody] decimal amount, CancellationToken ct)
    {
        var payable = await _context.PartnerPayables.FirstOrDefaultAsync(p => p.Id == id, ct);
        if (payable == null) return NotFound("Không tìm thấy công nợ.");
        payable.PaidAmountVnd += amount;
        payable.OutstandingAmountVnd = payable.AmountVnd - payable.PaidAmountVnd;
        payable.Status = payable.OutstandingAmountVnd <= 0
            ? PayableStatus.Paid
            : PayableStatus.PartiallyPaid;
        payable.PaidAtUtc = DateTime.UtcNow;
        await _context.SaveChangesAsync(ct);
        return Ok(payable);
    }

    // ======================= Danh gia doi tac =======================

    [HttpGet("evaluations")]
    public async Task<ActionResult<IReadOnlyList<PartnerEvaluation>>> GetEvaluations(CancellationToken ct)
    {
        var list = await _context.PartnerEvaluations
            .AsNoTracking()
            .OrderByDescending(e => e.PeriodEndUtc)
            .ToListAsync(ct);
        return Ok(list);
    }

    /// <summary>Danh gia doi tac dua tren SLA va su co.</summary>
    [HttpPost("evaluations")]
    [Authorize(Roles = "Admin,Dispatcher,Accountant")]
    public async Task<ActionResult<PartnerEvaluation>> EvaluatePartner([FromBody] PartnerEvaluation input, CancellationToken ct)
    {
        var subcontracts = await _context.SubcontractOrders
            .AsNoTracking()
            .Where(s => s.PartnerId == input.PartnerId
                && s.RequestedAtUtc >= input.PeriodStartUtc
                && s.RequestedAtUtc <= input.PeriodEndUtc)
            .ToListAsync(ct);

        var incidents = await _context.CargoIncidents
            .AsNoTracking()
            .Where(i => i.TripId != null && i.OccurredAtUtc >= input.PeriodStartUtc
                && i.OccurredAtUtc <= input.PeriodEndUtc)
            .ToListAsync(ct);

        input.TotalSubcontracts = subcontracts.Count;
        input.OnTimeSubcontracts = subcontracts.Count(s => s.Status == SubcontractStatus.Completed);
        input.LateSubcontracts = subcontracts.Count(s => s.Status == SubcontractStatus.InProgress);
        input.IncidentCount = incidents.Count;
        input.OnTimeRatePercent = input.TotalSubcontracts > 0
            ? (decimal)input.OnTimeSubcontracts / input.TotalSubcontracts * 100m
            : 0;
        input.SlaScore = input.OnTimeRatePercent;
        input.QualityScore = Math.Max(0, 100m - input.IncidentCount * 10m);
        input.PriceCompetitivenessScore = 80m;
        input.OverallScore = input.SlaScore * 0.5m + input.QualityScore * 0.3m + input.PriceCompetitivenessScore * 0.2m;
        input.Grade = input.OverallScore >= 90 ? "A" : input.OverallScore >= 75 ? "B" : input.OverallScore >= 60 ? "C" : "D";
        input.Status = PartnerRatingStatus.Submitted;

        _context.PartnerEvaluations.Add(input);
        await _context.SaveChangesAsync(ct);
        return Ok(input);
    }
}
