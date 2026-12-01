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
/// CRM khach hang: lead, lich su tu van, yeu cau van chuyen, bao gia,
/// hop dong, bang gia, phu phi, chiet khau va SLA.
/// </summary>
[ApiController]
[Route("api/v1/commerce")]
[Authorize]
public class CommerceController : ControllerBase
{
    private readonly IApplicationDbContext _context;

    public CommerceController(IApplicationDbContext context)
    {
        _context = context;
    }

    // ======================= CRM - Lead =======================

    [HttpGet("leads")]
    public async Task<ActionResult<IReadOnlyList<Lead>>> GetLeads(CancellationToken ct)
    {
        var leads = await _context.Leads
            .AsNoTracking()
            .OrderByDescending(l => l.CreatedAtUtc)
            .ToListAsync(ct);
        return Ok(leads);
    }

    [HttpPost("leads")]
    [Authorize(Roles = "Admin,Dispatcher,Accountant")]
    public async Task<ActionResult<Lead>> CreateLead([FromBody] Lead lead, CancellationToken ct)
    {
        _context.Leads.Add(lead);
        await _context.SaveChangesAsync(ct);
        return CreatedAtAction(nameof(GetLeads), new { id = lead.Id }, lead);
    }

    [HttpPut("leads/{id}/status")]
    [Authorize(Roles = "Admin,Dispatcher,Accountant")]
    public async Task<ActionResult<Lead>> UpdateLeadStatus(Guid id, [FromBody] LeadStatus status, CancellationToken ct)
    {
        var lead = await _context.Leads.FirstOrDefaultAsync(l => l.Id == id, ct);
        if (lead == null) return NotFound("Không tìm thấy khách hàng tiềm năng.");
        lead.Status = status;
        lead.LastContactedAtUtc = DateTime.UtcNow;
        lead.UpdatedAtUtc = DateTime.UtcNow;
        await _context.SaveChangesAsync(ct);
        return Ok(lead);
    }

    [HttpGet("leads/{id}/activities")]
    public async Task<ActionResult<IReadOnlyList<LeadActivity>>> GetLeadActivities(Guid id, CancellationToken ct)
    {
        var activities = await _context.LeadActivities
            .AsNoTracking()
            .Where(a => a.LeadId == id)
            .OrderByDescending(a => a.PerformedAtUtc)
            .ToListAsync(ct);
        return Ok(activities);
    }

    [HttpPost("leads/{id}/activities")]
    [Authorize(Roles = "Admin,Dispatcher,Accountant")]
    public async Task<ActionResult<LeadActivity>> AddLeadActivity(Guid id, [FromBody] LeadActivity activity, CancellationToken ct)
    {
        var lead = await _context.Leads.FirstOrDefaultAsync(l => l.Id == id, ct);
        if (lead == null) return NotFound("Không tìm thấy khách hàng tiềm năng.");
        activity.LeadId = id;
        _context.LeadActivities.Add(activity);
        await _context.SaveChangesAsync(ct);
        return Ok(activity);
    }

    // ======================= Yeu cau van chuyen =======================

    [HttpGet("transport-requests")]
    public async Task<ActionResult<IReadOnlyList<TransportRequest>>> GetTransportRequests(CancellationToken ct)
    {
        var requests = await _context.TransportRequests
            .AsNoTracking()
            .OrderByDescending(r => r.CreatedAtUtc)
            .ToListAsync(ct);
        return Ok(requests);
    }

    [HttpPost("transport-requests")]
    [Authorize(Roles = "Admin,Dispatcher,Accountant")]
    public async Task<ActionResult<TransportRequest>> CreateTransportRequest([FromBody] TransportRequest request, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(request.RequestCode))
            request.RequestCode = $"YC-{DateTime.UtcNow:yyyyMMdd}-{Guid.NewGuid().ToString("N")[..6]}";
        _context.TransportRequests.Add(request);
        await _context.SaveChangesAsync(ct);
        return Ok(request);
    }

    [HttpPut("transport-requests/{id}/status")]
    [Authorize(Roles = "Admin,Dispatcher,Accountant")]
    public async Task<ActionResult<TransportRequest>> UpdateRequestStatus(Guid id, [FromBody] TransportRequestStatus status, CancellationToken ct)
    {
        var request = await _context.TransportRequests.FirstOrDefaultAsync(r => r.Id == id, ct);
        if (request == null) return NotFound("Không tìm thấy yêu cầu vận chuyển.");
        request.Status = status;
        request.UpdatedAtUtc = DateTime.UtcNow;
        await _context.SaveChangesAsync(ct);
        return Ok(request);
    }

    // ======================= Bao gia =======================

    [HttpGet("quotations")]
    public async Task<ActionResult<IReadOnlyList<Quotation>>> GetQuotations(CancellationToken ct)
    {
        var quotations = await _context.Quotations
            .AsNoTracking()
            .OrderByDescending(q => q.CreatedAtUtc)
            .ToListAsync(ct);
        return Ok(quotations);
    }

    /// <summary>Tinh gia bao gia theo bang gia dich vu + phu phi + chiet khau.</summary>
    [HttpPost("quotations/calculate")]
    [Authorize(Roles = "Admin,Dispatcher,Accountant")]
    public async Task<ActionResult<Quotation>> CalculateQuotation([FromBody] Quotation input, CancellationToken ct)
    {
        var quotation = await BuildQuotationAsync(input, ct);
        return Ok(quotation);
    }

    [HttpPost("quotations")]
    [Authorize(Roles = "Admin,Dispatcher,Accountant")]
    public async Task<ActionResult<Quotation>> CreateQuotation([FromBody] Quotation input, CancellationToken ct)
    {
        var quotation = await BuildQuotationAsync(input, ct);
        _context.Quotations.Add(quotation);
        await _context.SaveChangesAsync(ct);
        return Ok(quotation);
    }

    [HttpPut("quotations/{id}/status")]
    [Authorize(Roles = "Admin,Dispatcher,Accountant")]
    public async Task<ActionResult<Quotation>> UpdateQuotationStatus(Guid id, [FromBody] QuotationStatus status, CancellationToken ct)
    {
        var quotation = await _context.Quotations.FirstOrDefaultAsync(q => q.Id == id, ct);
        if (quotation == null) return NotFound("Không tìm thấy báo giá.");
        quotation.Status = status;
        quotation.UpdatedAtUtc = DateTime.UtcNow;
        await _context.SaveChangesAsync(ct);
        return Ok(quotation);
    }

    private async Task<Quotation> BuildQuotationAsync(Quotation input, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(input.QuotationCode))
            input.QuotationCode = $"BG-{DateTime.UtcNow:yyyyMMdd}-{Guid.NewGuid().ToString("N")[..6]}";

        // 1. Tinh phi base + phi/km + phi/kg theo bang gia phu hop
        var price = await _context.ServicePrices
            .AsNoTracking()
            .Where(p => p.IsActive
                && (p.CustomerId == null || p.CustomerId == input.CustomerId)
                && (p.VehicleType == "" || p.VehicleType == input.VehicleType)
                && (p.CargoType == "" || p.CargoType == input.CargoType))
            .OrderBy(p => p.CustomerId == null ? 1 : 0)
            .FirstOrDefaultAsync(ct);

        decimal freight = input.FreightAmountVnd;
        if (price != null)
        {
            freight = price.BaseAmountVnd
                + price.PerKmAmountVnd * input.DistanceKm
                + price.PerKgAmountVnd * input.WeightKg;
            if (price.PerTripAmountVnd > 0) freight += price.PerTripAmountVnd;
            if (price.MinChargeAmountVnd > 0 && freight < price.MinChargeAmountVnd)
                freight = price.MinChargeAmountVnd;
        }

        // 2. Phu phi
        var surcharges = await _context.Surcharges
            .AsNoTracking()
            .Where(s => s.Status == SurchargeStatus.Approved)
            .ToListAsync(ct);
        decimal surchargeAmount = surcharges.Sum(s => s.AmountVnd);

        // 3. Chiet khau theo chinh sach dang active
        var discount = await _context.DiscountPolicies
            .AsNoTracking()
            .Where(d => d.Status == DiscountStatus.Active
                && (d.CustomerId == null || d.CustomerId == input.CustomerId))
            .OrderBy(d => d.DiscountPercent)
            .FirstOrDefaultAsync(ct);

        decimal discountAmount = 0;
        if (discount != null)
        {
            discountAmount = discount.Type == DiscountType.FixedAmount
                ? discount.DiscountAmountVnd
                : freight * discount.DiscountPercent / 100m;
        }

        // 4. Thue VAT
        var subtotal = freight + surchargeAmount - discountAmount;
        if (subtotal < 0) subtotal = 0;
        var taxAmount = subtotal * input.TaxPercent / 100m;

        input.FreightAmountVnd = freight;
        input.SurchargeAmountVnd = surchargeAmount;
        input.DiscountAmountVnd = discountAmount;
        input.TaxAmountVnd = taxAmount;
        input.TotalAmountVnd = subtotal + taxAmount;
        input.Status = QuotationStatus.Draft;
        input.CreatedAtUtc = DateTime.UtcNow;
        return input;
    }

    // ======================= Hop dong =======================

    [HttpGet("contracts")]
    public async Task<ActionResult<IReadOnlyList<TransportContract>>> GetContracts(CancellationToken ct)
    {
        var contracts = await _context.TransportContracts
            .AsNoTracking()
            .OrderByDescending(c => c.CreatedAtUtc)
            .ToListAsync(ct);
        return Ok(contracts);
    }

    [HttpPost("contracts")]
    [Authorize(Roles = "Admin,Dispatcher,Accountant")]
    public async Task<ActionResult<TransportContract>> CreateContract([FromBody] TransportContract contract, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(contract.ContractCode))
            contract.ContractCode = $"HD-{DateTime.UtcNow:yyyyMMdd}-{Guid.NewGuid().ToString("N")[..6]}";
        _context.TransportContracts.Add(contract);
        await _context.SaveChangesAsync(ct);
        return Ok(contract);
    }

    [HttpPut("contracts/{id}/status")]
    [Authorize(Roles = "Admin,Dispatcher,Accountant")]
    public async Task<ActionResult<TransportContract>> UpdateContractStatus(Guid id, [FromBody] ContractStatus status, CancellationToken ct)
    {
        var contract = await _context.TransportContracts.FirstOrDefaultAsync(c => c.Id == id, ct);
        if (contract == null) return NotFound("Không tìm thấy hợp đồng.");
        contract.Status = status;
        contract.UpdatedAtUtc = DateTime.UtcNow;
        await _context.SaveChangesAsync(ct);
        return Ok(contract);
    }

    [HttpGet("contracts/{id}/amendments")]
    public async Task<ActionResult<IReadOnlyList<ContractAmendment>>> GetAmendments(Guid id, CancellationToken ct)
    {
        var list = await _context.ContractAmendments
            .AsNoTracking()
            .Where(a => a.ContractId == id)
            .OrderByDescending(a => a.AmendmentNumber)
            .ToListAsync(ct);
        return Ok(list);
    }

    [HttpPost("contracts/{id}/amendments")]
    [Authorize(Roles = "Admin,Dispatcher,Accountant")]
    public async Task<ActionResult<ContractAmendment>> AddAmendment(Guid id, [FromBody] ContractAmendment amendment, CancellationToken ct)
    {
        var contract = await _context.TransportContracts.FirstOrDefaultAsync(c => c.Id == id, ct);
        if (contract == null) return NotFound("Không tìm thấy hợp đồng.");
        amendment.ContractId = id;
        amendment.AmendmentNumber = contract.AmendmentCount + 1;
        contract.AmendmentCount++;
        _context.ContractAmendments.Add(amendment);
        await _context.SaveChangesAsync(ct);
        return Ok(amendment);
    }

    // ======================= Bang gia dich vu =======================

    [HttpGet("service-prices")]
    public async Task<ActionResult<IReadOnlyList<ServicePrice>>> GetServicePrices(CancellationToken ct)
    {
        var prices = await _context.ServicePrices
            .AsNoTracking()
            .OrderBy(p => p.Name)
            .ToListAsync(ct);
        return Ok(prices);
    }

    [HttpPost("service-prices")]
    [Authorize(Roles = "Admin,Accountant")]
    public async Task<ActionResult<ServicePrice>> CreateServicePrice([FromBody] ServicePrice price, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(price.PriceCode))
            price.PriceCode = $"BGIA-{Guid.NewGuid().ToString("N")[..8]}";
        _context.ServicePrices.Add(price);
        await _context.SaveChangesAsync(ct);
        return Ok(price);
    }

    [HttpPut("service-prices/{id}")]
    [Authorize(Roles = "Admin,Accountant")]
    public async Task<ActionResult<ServicePrice>> UpdateServicePrice(Guid id, [FromBody] ServicePrice update, CancellationToken ct)
    {
        var price = await _context.ServicePrices.FirstOrDefaultAsync(p => p.Id == id, ct);
        if (price == null) return NotFound("Không tìm thấy bảng giá.");
        price.Name = update.Name;
        price.BaseAmountVnd = update.BaseAmountVnd;
        price.PerKmAmountVnd = update.PerKmAmountVnd;
        price.PerKgAmountVnd = update.PerKgAmountVnd;
        price.PerTripAmountVnd = update.PerTripAmountVnd;
        price.MinChargeAmountVnd = update.MinChargeAmountVnd;
        price.IsActive = update.IsActive;
        price.UpdatedAtUtc = DateTime.UtcNow;
        await _context.SaveChangesAsync(ct);
        return Ok(price);
    }

    // ======================= Phu phi =======================

    [HttpGet("surcharges")]
    public async Task<ActionResult<IReadOnlyList<Surcharge>>> GetSurcharges(CancellationToken ct)
    {
        var list = await _context.Surcharges
            .AsNoTracking()
            .OrderByDescending(s => s.CreatedAtUtc)
            .ToListAsync(ct);
        return Ok(list);
    }

    [HttpPost("surcharges")]
    [Authorize(Roles = "Admin,Dispatcher,Accountant")]
    public async Task<ActionResult<Surcharge>> CreateSurcharge([FromBody] Surcharge surcharge, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(surcharge.SurchargeCode))
            surcharge.SurchargeCode = $"PF-{DateTime.UtcNow:yyyyMMdd}-{Guid.NewGuid().ToString("N")[..6]}";
        surcharge.Status = SurchargeStatus.Pending;
        _context.Surcharges.Add(surcharge);
        await _context.SaveChangesAsync(ct);
        return Ok(surcharge);
    }

    [HttpPut("surcharges/{id}/status")]
    [Authorize(Roles = "Admin,Dispatcher,Accountant")]
    public async Task<ActionResult<Surcharge>> UpdateSurchargeStatus(Guid id, [FromBody] SurchargeStatus status, CancellationToken ct)
    {
        var surcharge = await _context.Surcharges.FirstOrDefaultAsync(s => s.Id == id, ct);
        if (surcharge == null) return NotFound("Không tìm thấy phụ phí.");
        surcharge.Status = status;
        surcharge.UpdatedAtUtc = DateTime.UtcNow;
        await _context.SaveChangesAsync(ct);
        return Ok(surcharge);
    }

    // ======================= Chiet khau =======================

    [HttpGet("discount-policies")]
    public async Task<ActionResult<IReadOnlyList<DiscountPolicy>>> GetDiscountPolicies(CancellationToken ct)
    {
        var list = await _context.DiscountPolicies
            .AsNoTracking()
            .OrderBy(d => d.Name)
            .ToListAsync(ct);
        return Ok(list);
    }

    [HttpPost("discount-policies")]
    [Authorize(Roles = "Admin,Accountant")]
    public async Task<ActionResult<DiscountPolicy>> CreateDiscountPolicy([FromBody] DiscountPolicy policy, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(policy.PolicyCode))
            policy.PolicyCode = $"CK-{Guid.NewGuid().ToString("N")[..8]}";
        _context.DiscountPolicies.Add(policy);
        await _context.SaveChangesAsync(ct);
        return Ok(policy);
    }

    // ======================= SLA =======================

    [HttpGet("slas")]
    public async Task<ActionResult<IReadOnlyList<ServiceLevelAgreement>>> GetSlas(CancellationToken ct)
    {
        var list = await _context.ServiceLevelAgreements
            .AsNoTracking()
            .OrderBy(s => s.Name)
            .ToListAsync(ct);
        return Ok(list);
    }

    [HttpPost("slas")]
    [Authorize(Roles = "Admin,Dispatcher,Accountant")]
    public async Task<ActionResult<ServiceLevelAgreement>> CreateSla([FromBody] ServiceLevelAgreement sla, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(sla.SlaCode))
            sla.SlaCode = $"SLA-{Guid.NewGuid().ToString("N")[..8]}";
        _context.ServiceLevelAgreements.Add(sla);
        await _context.SaveChangesAsync(ct);
        return Ok(sla);
    }

    [HttpGet("slas/{id}/metrics")]
    public async Task<ActionResult<IReadOnlyList<SlaPerformanceMetric>>> GetSlaMetrics(Guid id, CancellationToken ct)
    {
        var metrics = await _context.SlaPerformanceMetrics
            .AsNoTracking()
            .Where(m => m.SlaId == id)
            .OrderByDescending(m => m.PeriodEndUtc)
            .ToListAsync(ct);
        return Ok(metrics);
    }

    /// <summary>Tinh lai chi so SLA tu don hang cua khach hang trong ky.</summary>
    [HttpPost("slas/{id}/recalculate")]
    [Authorize(Roles = "Admin,Dispatcher,Accountant")]
    public async Task<ActionResult<SlaPerformanceMetric>> RecalculateSla(Guid id, [FromBody] SlaPerformanceMetric input, CancellationToken ct)
    {
        var sla = await _context.ServiceLevelAgreements.FirstOrDefaultAsync(s => s.Id == id, ct);
        if (sla == null) return NotFound("Không tìm thấy SLA.");

        var orders = await _context.Orders
            .AsNoTracking()
            .Where(o => o.CustomerId == sla.CustomerId
                && o.CreatedAtUtc >= input.PeriodStartUtc
                && o.CreatedAtUtc <= input.PeriodEndUtc)
            .ToListAsync(ct);

        input.SlaId = id;
        input.CustomerId = sla.CustomerId;
        input.TotalOrders = orders.Count;
        input.OnTimeOrders = orders.Count(o => o.Status == OrderStatus.Delivered);
        input.LateOrders = orders.Count(o => o.Status != OrderStatus.Delivered && o.Status != OrderStatus.Cancelled);
        input.ActualOnTimeRatePercent = input.TotalOrders > 0
            ? (decimal)input.OnTimeOrders / input.TotalOrders * 100m
            : 0;
        input.IsBreached = input.ActualOnTimeRatePercent < sla.OnTimeDeliveryRatePercent;

        _context.SlaPerformanceMetrics.Add(input);
        await _context.SaveChangesAsync(ct);
        return Ok(input);
    }
}
