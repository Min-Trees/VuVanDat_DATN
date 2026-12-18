using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using VDBus.Api.Helpers;
using VDBus.Application.Common.Helpers;
using VDBus.Application.Common.Interfaces;
using VDBus.Application.Common.Models;
using VDBus.Domain.Entities;
using VDBus.Domain.Enums;
using VDBus.Domain.Services;

namespace VDBus.Api.Controllers;

public class ReconcileInvoiceRequest
{
    public string PaymentReference { get; set; } = string.Empty;
    public decimal? PaidAmountVnd { get; set; }
    public string? Notes { get; set; }
    public int? Version { get; set; }
}

[ApiController]
[Route("api/v1/[controller]")]
[Authorize(Roles = "Admin,Accountant,Dispatcher")]
public class InvoicesController : ControllerBase
{
    private readonly IApplicationDbContext _context;

    public InvoicesController(IApplicationDbContext context)
    {
        _context = context;
    }

    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<Invoice>>> GetInvoices([FromQuery] PaymentStatus? status, CancellationToken ct)
    {
        var query = _context.Invoices
            .Include(i => i.Customer)
            .Include(i => i.Order)
            .AsNoTracking();

        if (status.HasValue) query = query.Where(i => i.Status == status.Value);
        return Ok(await query.OrderByDescending(i => i.IssuedDateUtc).Take(200).ToListAsync(ct));
    }

    [HttpGet("paged")]
    public async Task<ActionResult<PagedResult<Invoice>>> GetInvoicesPaged(
        [FromQuery] PagedRequest paging,
        [FromQuery] PaymentStatus? status,
        [FromQuery] Guid? customerId,
        [FromQuery] DateTime? fromDate,
        [FromQuery] DateTime? toDate,
        CancellationToken ct)
    {
        var page = Math.Max(1, paging.Page);
        var pageSize = Math.Clamp(paging.PageSize <= 0 ? 20 : paging.PageSize, 1, 200);

        var query = _context.Invoices.AsNoTracking();
        if (status.HasValue) query = query.Where(i => i.Status == status.Value);
        if (customerId.HasValue) query = query.Where(i => i.CustomerId == customerId.Value);
        if (fromDate.HasValue) query = query.Where(i => i.IssuedDateUtc >= fromDate.Value);
        if (toDate.HasValue) query = query.Where(i => i.IssuedDateUtc <= toDate.Value);

        if (string.IsNullOrWhiteSpace(paging.Search) && !(paging.Sort?.Contains(',') ?? false))
        {
            var sortExpr = (paging.Sort ?? "issuedDateUtc:desc").Trim().ToLowerInvariant();
            var totalCount = await query.CountAsync(ct);
            IQueryable<Invoice> ordered = sortExpr switch
            {
                "invoicecode:asc" => query.OrderBy(i => i.InvoiceCode),
                "invoicecode:desc" => query.OrderByDescending(i => i.InvoiceCode),
                "totalamountvnd:asc" => query.OrderBy(i => i.TotalAmountVnd),
                "totalamountvnd:desc" => query.OrderByDescending(i => i.TotalAmountVnd),
                "duedateutc:asc" => query.OrderBy(i => i.DueDateUtc),
                "duedateutc:desc" => query.OrderByDescending(i => i.DueDateUtc),
                "status:asc" => query.OrderBy(i => i.Status),
                "status:desc" => query.OrderByDescending(i => i.Status),
                "issueddateutc:asc" => query.OrderBy(i => i.IssuedDateUtc),
                _ => query.OrderByDescending(i => i.IssuedDateUtc),
            };
            var items = await ordered
                .Include(i => i.Customer)
                .Include(i => i.Order)
                .Skip((page - 1) * pageSize)
                .Take(pageSize)
                .ToListAsync(ct);
            return Ok(new PagedResult<Invoice> { Items = items, TotalCount = totalCount, Page = page, PageSize = pageSize });
        }

        var list = await query
            .Include(i => i.Customer)
            .Include(i => i.Order)
            .OrderByDescending(i => i.IssuedDateUtc)
            .Take(2000)
            .ToListAsync(ct);

        var norm = VietnameseTextHelper.NormalizeForSearch(paging.Search);
        if (!string.IsNullOrEmpty(norm))
        {
            list = list.Where(i =>
                VietnameseTextHelper.ContainsIgnoreDiacritics(i.InvoiceCode, norm) ||
                VietnameseTextHelper.ContainsIgnoreDiacritics(i.Customer?.Name, norm) ||
                VietnameseTextHelper.ContainsIgnoreDiacritics(i.Order?.OrderCode, norm) ||
                VietnameseTextHelper.ContainsIgnoreDiacritics(i.PaymentReference, norm))
                .ToList();
        }

        var sorters = new Dictionary<string, Func<Invoice, object?>>(StringComparer.OrdinalIgnoreCase)
        {
            ["invoiceCode"] = i => i.InvoiceCode,
            ["customer"] = i => i.Customer?.Name ?? string.Empty,
            ["totalAmountVnd"] = i => i.TotalAmountVnd,
            ["issuedDateUtc"] = i => i.IssuedDateUtc,
            ["dueDateUtc"] = i => i.DueDateUtc,
            ["status"] = i => (int)i.Status
        };
        return Ok(VietnameseTextHelper.SortAndPage(list, paging, sorters, "issuedDateUtc:desc"));
    }

    [HttpGet("{id}")]
    public async Task<ActionResult<Invoice>> GetInvoiceById(Guid id, CancellationToken ct)
    {
        var invoice = await _context.Invoices
            .Include(i => i.Customer)
            .Include(i => i.Order)
            .FirstOrDefaultAsync(i => i.Id == id, ct);

        if (invoice == null) return NotFound("Không tìm thấy hóa đơn cước.");
        return Ok(invoice);
    }

    [HttpPost]
    [Authorize(Roles = "Admin,Accountant")]
    public async Task<ActionResult<Invoice>> CreateInvoice([FromBody] Invoice invoice, CancellationToken ct)
    {
        if (invoice.CustomerId == Guid.Empty) return BadRequest(new { success = false, message = "Khách hàng là bắt buộc." });
        if (invoice.SubtotalVnd < 0) return BadRequest(new { success = false, message = "Tổng tiền trước thuế không được âm." });

        if (string.IsNullOrWhiteSpace(invoice.InvoiceCode))
        {
            invoice.InvoiceCode = await CrudHelpers.GenerateSequentialCodeAsync(
                _context.Invoices.IgnoreQueryFilters().Select(i => i.InvoiceCode), "HĐ", ct);
        }

        invoice.TaxAmountVnd = Math.Round(invoice.SubtotalVnd * invoice.TaxPercent / 100m, 0);
        invoice.TotalAmountVnd = invoice.SubtotalVnd + invoice.TaxAmountVnd;
        invoice.Status = PaymentStatus.Pending;

        _context.Invoices.Add(invoice);
        await _context.SaveChangesAsync(ct);
        return CreatedAtAction(nameof(GetInvoiceById), new { id = invoice.Id }, invoice);
    }

    [HttpPost("{id}/reconcile")]
    public async Task<IActionResult> ReconcileAndMarkPaid(Guid id, [FromBody] ReconcileInvoiceRequest request, CancellationToken ct)
    {
        var invoice = await _context.Invoices
            .Include(i => i.Order)
            .FirstOrDefaultAsync(i => i.Id == id, ct);

        if (invoice == null) return NotFound("Không tìm thấy hóa đơn cước.");

        var conflict = CrudHelpers.CheckConcurrency(invoice, Request, request.Version);
        if (conflict != null) return conflict;

        if (string.IsNullOrWhiteSpace(request.PaymentReference))
            return BadRequest(new { success = false, message = "Vui lòng nhập mã tham chiếu thanh toán / UNC ngân hàng." });

        var paid = request.PaidAmountVnd ?? invoice.TotalAmountVnd;
        if (paid <= 0)
            return BadRequest(new { success = false, message = "Số tiền thanh toán phải lớn hơn 0." });

        invoice.PaidAmountVnd += paid;
        invoice.Status = invoice.PaidAmountVnd >= invoice.TotalAmountVnd ? PaymentStatus.Paid : PaymentStatus.PartiallyPaid;
        invoice.PaymentDateUtc = DateTime.UtcNow;
        invoice.PaymentReference = request.PaymentReference.Trim();

        _context.PaymentTransactions.Add(new PaymentTransaction
        {
            TenantId = invoice.TenantId,
            InvoiceId = invoice.Id,
            CustomerId = invoice.CustomerId,
            AmountVnd = paid,
            PaymentMethod = "BankTransfer",
            ReferenceCode = invoice.PaymentReference,
            PaidAtUtc = DateTime.UtcNow,
            Notes = request.Notes?.Trim() ?? string.Empty
        });
        if (!string.IsNullOrWhiteSpace(request.Notes))
        {
            invoice.Notes = string.IsNullOrWhiteSpace(invoice.Notes) ? request.Notes.Trim() : $"{invoice.Notes}; {request.Notes.Trim()}";
        }

        if (invoice.Status == PaymentStatus.Paid &&
            invoice.Order != null &&
            (invoice.Order.Status == OrderStatus.Delivered || invoice.Order.Status == OrderStatus.PartiallyDelivered))
        {
            OrderStateMachine.Transition(invoice.Order, OrderStatus.Reconciled, CrudHelpers.ParseActorRole(User));
        }

        await _context.SaveChangesAsync(ct);

        return Ok(new
        {
            success = true,
            invoiceId = invoice.Id,
            invoiceCode = invoice.InvoiceCode,
            status = invoice.Status.ToString(),
            version = invoice.Version,
            orderStatus = invoice.Order?.Status.ToString()
        });
    }

    [HttpDelete("{id}")]
    [Authorize(Roles = "Admin,Accountant")]
    public async Task<IActionResult> SoftDeleteInvoice(Guid id, CancellationToken ct)
    {
        var invoice = await _context.Invoices.FirstOrDefaultAsync(i => i.Id == id, ct);
        if (invoice == null) return NotFound("Không tìm thấy hóa đơn cước.");
        if (invoice.Status == PaymentStatus.Paid)
            return Conflict(new { success = false, message = $"Hóa đơn {invoice.InvoiceCode} đã thu tiền, không thể xóa." });

        CrudHelpers.SoftDelete(invoice, User);
        await _context.SaveChangesAsync(ct);
        return Ok(new { success = true });
    }
}
