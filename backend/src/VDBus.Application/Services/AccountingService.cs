using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.EntityFrameworkCore;
using VDBus.Application.Common.Interfaces;
using VDBus.Application.DTOs.Accounting;
using VDBus.Domain.Entities;
using VDBus.Domain.Enums;

namespace VDBus.Application.Services;

public interface IAccountingService
{
    Task<AccountingPeriodDto> EnsurePeriodAsync(string periodCode, CancellationToken ct = default);
    Task<IReadOnlyList<AccountingPeriodDto>> GetPeriodsAsync(CancellationToken ct = default);
    Task<AccountingPeriodDto?> ClosePeriodAsync(ClosePeriodRequest request, string actor, CancellationToken ct = default);
    Task EnsureOpenPeriodAsync(string periodCode, CancellationToken ct = default);
    Task<ArAgingReportDto> GetArAgingAsync(DateTime? asOf, CancellationToken ct = default);
    Task<object?> GetJournalAsync(Guid id, CancellationToken ct = default);
    Task<IReadOnlyList<object>> GetJournalByPeriodAsync(string periodCode, CancellationToken ct = default);
    Task<object> PostManualJournalAsync(string periodCode, string description, string debitAccount, string creditAccount, decimal amount, string actor, CancellationToken ct = default);
}

public class AccountingService : IAccountingService
{
    private readonly IApplicationDbContext _context;
    private readonly ICurrentTenantService _currentTenant;

    public AccountingService(IApplicationDbContext context, ICurrentTenantService currentTenant)
    {
        _context = context;
        _currentTenant = currentTenant;
    }

    public async Task<AccountingPeriodDto> EnsurePeriodAsync(string periodCode, CancellationToken ct = default)
    {
        var existing = await _context.AccountingPeriods.AsNoTracking()
            .FirstOrDefaultAsync(p => p.PeriodCode == periodCode, ct);
        if (existing != null) return Map(existing);

        if (!DateTime.TryParse(periodCode + "-01", out var start))
            throw new ArgumentException("Mã kỳ phải có dạng yyyy-MM.", nameof(periodCode));
        var entity = new AccountingPeriod
        {
            Id = Guid.NewGuid(), TenantId = _currentTenant.TenantId ?? Guid.Empty, PeriodCode = periodCode,
            StartDateUtc = start, EndDateUtc = start.AddMonths(1).AddTicks(-1)
        };
        // TenantId se duoc gan boi SaveChanges interceptor neu co; dam bao khong bi filter loai bo:
        var tenant = _context.AccountingPeriods.AsNoTracking().FirstOrDefault();
        if (tenant != null) entity.TenantId = tenant.TenantId;
        _context.AccountingPeriods.Add(entity);
        await _context.SaveChangesAsync(ct);
        return Map(entity);
    }

    public async Task<IReadOnlyList<AccountingPeriodDto>> GetPeriodsAsync(CancellationToken ct = default)
    {
        return await _context.AccountingPeriods.AsNoTracking()
            .OrderByDescending(p => p.PeriodCode)
            .Select(p => new AccountingPeriodDto
            {
                Id = p.Id, PeriodCode = p.PeriodCode, StartDateUtc = p.StartDateUtc, EndDateUtc = p.EndDateUtc,
                IsClosed = p.IsClosed, ClosedAtUtc = p.ClosedAtUtc, ClosedBy = p.ClosedBy, Notes = p.Notes
            }).ToListAsync(ct);
    }

    public async Task<AccountingPeriodDto?> ClosePeriodAsync(ClosePeriodRequest request, string actor, CancellationToken ct = default)
    {
        var period = await _context.AccountingPeriods.FirstOrDefaultAsync(p => p.PeriodCode == request.PeriodCode, ct);
        if (period == null) return null;
        if (period.IsClosed) throw new InvalidOperationException($"Kỳ {request.PeriodCode} đã được khóa trước đó.");

        // Khong cho dong ky neu con chung tu nhap du lieu thang do dang Draft
        var hasDraft = await _context.CashVouchers.AnyAsync(v =>
            v.Status == VoucherStatus.Draft &&
            v.VoucherDateUtc >= period.StartDateUtc && v.VoucherDateUtc <= period.EndDateUtc, ct);
        if (hasDraft) throw new InvalidOperationException("Kỳ còn phiếu thu/chi ở trạng thái Nháp. Hãy ghi sổ hoặc hủy trước khi khóa kỳ.");

        period.IsClosed = true;
        period.ClosedAtUtc = DateTime.UtcNow;
        period.ClosedBy = actor;
        period.Notes = request.Notes;
        await _context.SaveChangesAsync(ct);
        return Map(period);
    }

    public async Task EnsureOpenPeriodAsync(string periodCode, CancellationToken ct = default)
    {
        var period = await _context.AccountingPeriods.AsNoTracking()
            .FirstOrDefaultAsync(p => p.PeriodCode == periodCode, ct);
        if (period?.IsClosed == true)
            throw new InvalidOperationException($"Kỳ kế toán {periodCode} đã khóa. Không được ghi/chỉnh chứng từ trong kỳ này.");
    }

    public async Task<ArAgingReportDto> GetArAgingAsync(DateTime? asOf, CancellationToken ct = default)
    {
        var refDate = asOf ?? DateTime.UtcNow;
        var invoices = await _context.Invoices.AsNoTracking()
            .Where(i => !i.IsDeleted && i.IssuedDateUtc <= refDate && i.Status != PaymentStatus.Paid)
            .Select(i => new { i.Id, i.CustomerId, i.TotalAmountVnd, i.PaidAmountVnd, i.DueDateUtc, i.IssuedDateUtc })
            .ToListAsync(ct);

        var buckets = new[]
        {
            new ArAgingBucketDto { Bucket = "Chưa đến hạn" },
            new ArAgingBucketDto { Bucket = "1-30" },
            new ArAgingBucketDto { Bucket = "31-60" },
            new ArAgingBucketDto { Bucket = "61-90" },
            new ArAgingBucketDto { Bucket = "90+" }
        };
        var byCustomer = new Dictionary<Guid, ArAgingCustomerDto>();
        decimal total = 0, overdueTotal = 0;

        foreach (var inv in invoices)
        {
            var outstanding = Math.Max(0, inv.TotalAmountVnd - inv.PaidAmountVnd);
            if (outstanding <= 0) continue;
            var days = Math.Max(0, (int)(refDate - inv.DueDateUtc).TotalDays);
            total += outstanding;
            if (days > 0) overdueTotal += outstanding;
            var idx = days == 0 ? 0 : days <= 30 ? 1 : days <= 60 ? 2 : days <= 90 ? 3 : 4;
            buckets[idx].AmountVnd += outstanding;
            buckets[idx].InvoiceCount++;

            if (!byCustomer.TryGetValue(inv.CustomerId, out var row))
            {
                row = new ArAgingCustomerDto { CustomerId = inv.CustomerId };
                byCustomer[inv.CustomerId] = row;
            }
            row.OutstandingVnd += outstanding;
            if (days > 0) row.OverdueVnd += outstanding;
            row.MaxOverdueDays = Math.Max(row.MaxOverdueDays, days);
        }

        var customerIds = byCustomer.Keys.ToList();
        var customerNames = await _context.Customers.AsNoTracking()
            .Where(c => byCustomer.Keys.Contains(c.Id)).Select(c => new { c.Id, c.Name })
            .ToDictionaryAsync(c => c.Id, c => c.Name, ct);
        var statuses = await _context.Customers.AsNoTracking()
            .Where(c => customerIds.Contains(c.Id)).Select(c => new { c.Id, c.CreditStatus })
            .ToDictionaryAsync(c => c.Id, c => c.CreditStatus, ct);
        foreach (var row in byCustomer.Values)
        {
            if (customerNames.TryGetValue(row.CustomerId, out var name)) row.CustomerName = name;
            if (statuses.TryGetValue(row.CustomerId, out var s)) row.CreditStatus = s;
        }

        return new ArAgingReportDto
        {
            AsOfUtc = refDate,
            TotalOutstandingVnd = total,
            TotalOverdueVnd = overdueTotal,
            CustomerCount = byCustomer.Count,
            Buckets = buckets,
            Customers = byCustomer.Values.OrderByDescending(c => c.OutstandingVnd).ToList()
        };
    }

    public async Task<object?> GetJournalAsync(Guid id, CancellationToken ct = default)
    {
        var entry = await _context.JournalEntries.AsNoTracking().FirstOrDefaultAsync(j => j.Id == id, ct);
        if (entry == null) return null;
        var lines = await _context.JournalLines.AsNoTracking()
            .Where(l => l.JournalEntryId == id).ToListAsync(ct);
        return new
        {
            entry.Id, entry.JournalNumber, entry.PeriodCode, entry.PostingDateUtc,
            entry.Description, entry.SourceType, entry.Status, Lines = lines
        };
    }

    public async Task<IReadOnlyList<object>> GetJournalByPeriodAsync(string periodCode, CancellationToken ct = default)
    {
        return await _context.JournalEntries.AsNoTracking()
            .Where(j => j.PeriodCode == periodCode && !j.IsDeleted)
            .OrderBy(j => j.JournalNumber)
            .Select(j => new { j.Id, j.JournalNumber, j.PeriodCode, j.PostingDateUtc, j.Description, j.SourceType, j.Status })
            .Cast<object>().ToListAsync(ct);
    }

    public async Task<object> PostManualJournalAsync(string periodCode, string description, string debitAccount,
        string creditAccount, decimal amount, string actor, CancellationToken ct = default)
    {
        if (amount <= 0) throw new ArgumentException("Số tiền bút toán phải lớn hơn 0.", nameof(amount));
        await EnsureOpenPeriodAsync(periodCode, ct);

        var accounts = await _context.ChartOfAccounts.AsNoTracking()
            .Where(a => a.AccountCode == debitAccount || a.AccountCode == creditAccount)
            .ToDictionaryAsync(a => a.AccountCode, ct);
        if (!accounts.TryGetValue(debitAccount, out var debit)) throw new ArgumentException($"Tài khoản Nợ {debitAccount} không tồn tại.");
        if (!accounts.TryGetValue(creditAccount, out var credit)) throw new ArgumentException($"Tài khoản Có {creditAccount} không tồn tại.");

        var count = await _context.JournalEntries.CountAsync(j => j.PeriodCode == periodCode, ct);
        var entry = new JournalEntry
        {
            Id = Guid.NewGuid(), TenantId = debit.TenantId, PeriodCode = periodCode,
            JournalNumber = $"PT-{periodCode.Replace("-", "")}-{count + 1:D4}",
            PostingDateUtc = DateTime.UtcNow, Description = description,
            SourceType = "Manual", Status = "Posted", CreatedByUserId = actor
        };
        entry.Lines.Add(new JournalLine
        {
            Id = Guid.NewGuid(), TenantId = debit.TenantId, AccountCode = debit.AccountCode,
            AccountName = debit.AccountName, DebitAmountVnd = amount, Description = "Nợ " + description
        });
        entry.Lines.Add(new JournalLine
        {
            Id = Guid.NewGuid(), TenantId = credit.TenantId, AccountCode = credit.AccountCode,
            AccountName = credit.AccountName, CreditAmountVnd = amount, Description = "Có " + description
        });
        _context.JournalEntries.Add(entry);
        await _context.SaveChangesAsync(ct);
        return new { entry.Id, entry.JournalNumber, entry.PeriodCode, entry.Status, LineCount = entry.Lines.Count };
    }

    private static AccountingPeriodDto Map(AccountingPeriod p) => new()
    {
        Id = p.Id, PeriodCode = p.PeriodCode, StartDateUtc = p.StartDateUtc, EndDateUtc = p.EndDateUtc,
        IsClosed = p.IsClosed, ClosedAtUtc = p.ClosedAtUtc, ClosedBy = p.ClosedBy, Notes = p.Notes
    };
}
