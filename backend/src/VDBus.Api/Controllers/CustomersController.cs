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

namespace VDBus.Api.Controllers;

[ApiController]
[Route("api/v1/[controller]")]
[Authorize]
public class CustomersController : ControllerBase
{
    private readonly IApplicationDbContext _context;

    public CustomersController(IApplicationDbContext context)
    {
        _context = context;
    }

    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<Customer>>> GetCustomers(CancellationToken ct)
    {
        return Ok(await _context.Customers.AsNoTracking().OrderBy(c => c.Name).ToListAsync(ct));
    }

    [HttpGet("paged")]
    public async Task<ActionResult<PagedResult<Customer>>> GetCustomersPaged(
        [FromQuery] PagedRequest paging,
        [FromQuery] bool? isActive,
        CancellationToken ct)
    {
        var query = _context.Customers.AsNoTracking();
        if (isActive.HasValue) query = query.Where(c => c.IsActive == isActive.Value);

        var list = await query.ToListAsync(ct);
        var norm = VietnameseTextHelper.NormalizeForSearch(paging.Search);
        if (!string.IsNullOrEmpty(norm))
        {
            list = list.Where(c =>
                VietnameseTextHelper.ContainsIgnoreDiacritics(c.Name, norm) ||
                VietnameseTextHelper.ContainsIgnoreDiacritics(c.Code, norm) ||
                VietnameseTextHelper.ContainsIgnoreDiacritics(c.TaxCode, norm) ||
                VietnameseTextHelper.ContainsIgnoreDiacritics(c.ContactPerson, norm) ||
                VietnameseTextHelper.ContainsIgnoreDiacritics(c.PhoneNumber, norm) ||
                VietnameseTextHelper.ContainsIgnoreDiacritics(c.Address, norm))
                .ToList();
        }

        var sorters = new Dictionary<string, Func<Customer, object?>>(StringComparer.OrdinalIgnoreCase)
        {
            ["name"] = c => c.Name,
            ["code"] = c => c.Code,
            ["taxCode"] = c => c.TaxCode,
            ["creditLimitVnd"] = c => c.CreditLimitVnd,
            ["paymentTermDays"] = c => c.PaymentTermDays,
            ["isActive"] = c => c.IsActive,
            ["createdAtUtc"] = c => c.CreatedAtUtc
        };
        return Ok(VietnameseTextHelper.SortAndPage(list, paging, sorters, "name:asc"));
    }

    [HttpGet("{id}")]
    public async Task<ActionResult<Customer>> GetCustomerById(Guid id, CancellationToken ct)
    {
        var customer = await _context.Customers.FirstOrDefaultAsync(c => c.Id == id, ct);
        if (customer == null) return NotFound("Không tìm thấy thông tin khách hàng.");
        return Ok(customer);
    }

    [HttpPost]
    [Authorize(Roles = "Admin,Dispatcher,Accountant")]
    public async Task<ActionResult<Customer>> CreateCustomer([FromBody] Customer customer, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(customer.Code))
        {
            customer.Code = await CrudHelpers.GenerateSequentialCodeAsync(
                _context.Customers.IgnoreQueryFilters().Select(c => c.Code), "KH", ct);
        }

        var err = await ValidateCustomerAsync(customer, null, ct);
        if (err != null) return BadRequest(new { success = false, message = err });

        _context.Customers.Add(customer);
        await _context.SaveChangesAsync(ct);
        return CreatedAtAction(nameof(GetCustomerById), new { id = customer.Id }, customer);
    }

    [HttpPut("{id}")]
    [Authorize(Roles = "Admin,Dispatcher,Accountant")]
    public async Task<ActionResult<Customer>> UpdateCustomer(Guid id, [FromBody] Customer update, CancellationToken ct)
    {
        var existing = await _context.Customers.FirstOrDefaultAsync(c => c.Id == id, ct);
        if (existing == null) return NotFound("Không tìm thấy thông tin khách hàng.");

        var conflict = CrudHelpers.CheckConcurrency(existing, Request, update.Version);
        if (conflict != null) return conflict;

        var err = await ValidateCustomerAsync(update, id, ct);
        if (err != null) return BadRequest(new { success = false, message = err });

        existing.Name = update.Name.Trim();
        existing.TaxCode = update.TaxCode.Trim();
        existing.ContactPerson = update.ContactPerson.Trim();
        existing.PhoneNumber = update.PhoneNumber.Trim();
        existing.Email = update.Email.Trim();
        existing.Address = update.Address.Trim();
        existing.CreditLimitVnd = update.CreditLimitVnd;
        existing.PaymentTermDays = update.PaymentTermDays;
        existing.IsActive = update.IsActive;

        await _context.SaveChangesAsync(ct);
        return Ok(existing);
    }

    [HttpDelete("{id}")]
    [Authorize(Roles = "Admin,Accountant")]
    public async Task<IActionResult> SoftDeleteCustomer(Guid id, CancellationToken ct)
    {
        var customer = await _context.Customers.FirstOrDefaultAsync(c => c.Id == id, ct);
        if (customer == null) return NotFound("Không tìm thấy thông tin khách hàng.");

        var blocker = await CheckCustomerDeleteBlockersAsync(id, ct);
        if (blocker != null) return Conflict(new { success = false, message = blocker });

        CrudHelpers.SoftDelete(customer, User);
        await _context.SaveChangesAsync(ct);
        return Ok(new { success = true, message = $"Đã xóa mềm khách hàng {customer.Name}." });
    }

    [HttpPost("{id}/restore")]
    [Authorize(Roles = "Admin,Accountant")]
    public async Task<IActionResult> RestoreCustomer(Guid id, CancellationToken ct)
    {
        var customer = await _context.Customers.IgnoreQueryFilters().FirstOrDefaultAsync(c => c.Id == id && c.IsDeleted, ct);
        if (customer == null) return NotFound("Không tìm thấy khách hàng đã xóa.");
        CrudHelpers.Restore(customer);
        await _context.SaveChangesAsync(ct);
        return Ok(new { success = true, customer });
    }

    [HttpPost("bulk-delete")]
    [Authorize(Roles = "Admin,Accountant")]
    public async Task<IActionResult> BulkSoftDeleteCustomers([FromBody] BulkIdsRequest req, CancellationToken ct)
    {
        var customers = await _context.Customers.Where(c => req.Ids.Contains(c.Id)).ToListAsync(ct);
        foreach (var c in customers)
        {
            var blocker = await CheckCustomerDeleteBlockersAsync(c.Id, ct);
            if (blocker != null) return Conflict(new { success = false, message = $"{c.Name}: {blocker}" });
            CrudHelpers.SoftDelete(c, User);
        }
        await _context.SaveChangesAsync(ct);
        return Ok(new { success = true, deletedCount = customers.Count });
    }

    [HttpPost("import")]
    [Authorize(Roles = "Admin,Dispatcher,Accountant")]
    public async Task<IActionResult> ImportCustomers([FromBody] List<Customer> rows, [FromQuery] bool dryRun = false, CancellationToken ct = default)
    {
        var errors = new List<object>();
        var valid = new List<Customer>();
        for (int i = 0; i < rows.Count; i++)
        {
            if (string.IsNullOrWhiteSpace(rows[i].Code))
                rows[i].Code = $"KH-{DateTime.UtcNow:yyyy}-{(100000 + i):D6}";
            var err = await ValidateCustomerAsync(rows[i], null, ct);
            if (err != null) { errors.Add(new { rowIndex = i + 1, name = rows[i].Name, error = err }); continue; }
            valid.Add(rows[i]);
        }
        if (!dryRun && valid.Count > 0 && errors.Count == 0)
        {
            _context.Customers.AddRange(valid);
            await _context.SaveChangesAsync(ct);
        }
        return Ok(new { dryRun, totalRows = rows.Count, validCount = valid.Count, errorCount = errors.Count, errors });
    }

    private async Task<string?> ValidateCustomerAsync(Customer c, Guid? excludeId, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(c.Name)) return "Tên pháp nhân khách hàng là bắt buộc.";
        if (c.CreditLimitVnd < 0) return "Hạn mức công nợ không được âm.";
        if (c.PaymentTermDays < 0) return "Số ngày thanh toán không hợp lệ.";
        if (!string.IsNullOrWhiteSpace(c.Code))
        {
            var code = c.Code.Trim();
            var dupCode = await _context.Customers.AnyAsync(x => x.Code == code && (!excludeId.HasValue || x.Id != excludeId.Value), ct);
            if (dupCode) return $"Mã khách hàng '{code}' đã tồn tại.";
        }
        return null;
    }

    private async Task<string?> CheckCustomerDeleteBlockersAsync(Guid customerId, CancellationToken ct)
    {
        var openInvoice = await _context.Invoices.FirstOrDefaultAsync(i => i.CustomerId == customerId && i.Status != PaymentStatus.Paid, ct);
        if (openInvoice != null)
            return $"Khách hàng còn hóa đơn chưa thu ({openInvoice.InvoiceCode}).";
        var activeOrder = await _context.Orders.FirstOrDefaultAsync(o => o.CustomerId == customerId && o.Status != OrderStatus.Cancelled && o.Status != OrderStatus.Reconciled, ct);
        if (activeOrder != null)
            return $"Khách hàng đang có đơn hàng hoạt động ({activeOrder.OrderCode}).";
        return null;
    }
}
