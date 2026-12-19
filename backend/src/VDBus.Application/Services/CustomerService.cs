using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.EntityFrameworkCore;
using VDBus.Application.Common.Interfaces;
using VDBus.Application.DTOs.Customers;
using VDBus.Domain.Entities;
using VDBus.Domain.Enums;

namespace VDBus.Application.Services;

public interface ICustomerService
{
    Task<CustomerArSummaryDto> GetArSummaryAsync(Guid customerId, CancellationToken ct = default);
    Task<Customer360Dto> GetCustomer360Async(Guid customerId, CancellationToken ct = default);
    Task<CreditCheckDto> CheckCreditLimitAsync(Guid customerId, decimal additionalAmountVnd, CancellationToken ct = default);
    Task<ContactHistoryDto> AddContactAsync(Guid customerId, ContactHistorySaveDto request, string actor, CancellationToken ct = default);
    Task<ContactHistoryDto?> CompleteContactAsync(Guid id, string outcome, string actor, CancellationToken ct = default);
    Task<CreditReviewDto> AddCreditReviewAsync(Guid customerId, CreditReviewSaveDto request, string actor, CancellationToken ct = default);
    Task<CreditReviewDto?> DecideCreditReviewAsync(Guid id, string decision, string approver, CancellationToken ct = default);
    Task<CustomerDto?> SetCreditStatusAsync(Guid customerId, CreditStatusDto request, string actor, CancellationToken ct = default);
}

public class CustomerService : ICustomerService
{
    private readonly IApplicationDbContext _context;
    private readonly ICurrentTenantService _currentTenant;

    public CustomerService(IApplicationDbContext context, ICurrentTenantService currentTenant)
    {
        _context = context;
        _currentTenant = currentTenant;
    }

    public async Task<CustomerArSummaryDto> GetArSummaryAsync(Guid customerId, CancellationToken ct = default)
    {
        var customer = await _context.Customers.AsNoTracking().FirstOrDefaultAsync(c => c.Id == customerId, ct)
            ?? throw new KeyNotFoundException($"Không tìm thấy khách hàng {customerId}.");

        var invoices = await _context.Invoices.AsNoTracking()
            .Where(i => i.CustomerId == customerId && !i.IsDeleted).ToListAsync(ct);
        var receivables = await _context.Receivables.AsNoTracking()
            .Where(r => r.CustomerId == customerId && !r.IsDeleted).ToListAsync(ct);

        var buckets = new[]
        {
            new ArBucketDto { Bucket = "Current" },
            new ArBucketDto { Bucket = "1-30" },
            new ArBucketDto { Bucket = "31-60" },
            new ArBucketDto { Bucket = "61-90" },
            new ArBucketDto { Bucket = "90+" }
        };

        decimal totalOutstanding = 0, overdue = 0, paid = 0;
        int maxOverdueDays = 0;
        var refDate = DateTime.UtcNow;

        foreach (var inv in invoices)
        {
            var outstanding = Math.Max(0, inv.TotalAmountVnd - inv.PaidAmountVnd);
            if (inv.Status == PaymentStatus.Paid || outstanding <= 0) continue;
            totalOutstanding += outstanding;
            paid += inv.PaidAmountVnd;

            var due = inv.DueDateUtc;
            var days = Math.Max(0, (int)(refDate - due).TotalDays);
            maxOverdueDays = Math.Max(maxOverdueDays, days);
            if (days > 0) overdue += outstanding;

            var idx = days == 0 ? 0 : days <= 30 ? 1 : days <= 60 ? 2 : days <= 90 ? 3 : 4;
            buckets[idx].AmountVnd += outstanding;
            buckets[idx].InvoiceCount++;
        }

        foreach (var r in receivables.Where(r => r.Status != VDBus.Domain.Enums.PayableStatus.Paid))
        {
            var outstanding = Math.Max(0, r.OutstandingAmountVnd);
            if (outstanding <= 0) continue;
            totalOutstanding += outstanding;
            paid += r.PaidAmountVnd;
            var days = Math.Max(0, r.OverdueDays);
            maxOverdueDays = Math.Max(maxOverdueDays, days);
            if (days > 0) overdue += outstanding;
            var idx = days == 0 ? 0 : days <= 30 ? 1 : days <= 60 ? 2 : days <= 90 ? 3 : 4;
            buckets[idx].AmountVnd += outstanding;
            buckets[idx].InvoiceCount++;
        }

        return new CustomerArSummaryDto
        {
            CustomerId = customerId,
            CreditLimitVnd = customer.CreditLimitVnd,
            TotalOutstandingVnd = totalOutstanding,
            OverdueVnd = overdue,
            PaidAmountVnd = paid,
            InvoiceCount = invoices.Count,
            OverdueInvoiceCount = buckets.Skip(1).Sum(b => b.InvoiceCount),
            CreditUtilizationPercent = customer.CreditLimitVnd > 0
                ? Math.Round((double)(totalOutstanding / customer.CreditLimitVnd * 100), 1) : 0,
            MaxOverdueDays = maxOverdueDays,
            Buckets = buckets
        };
    }

    public async Task<Customer360Dto> GetCustomer360Async(Guid customerId, CancellationToken ct = default)
    {
        var customer = await _context.Customers.AsNoTracking().FirstOrDefaultAsync(c => c.Id == customerId, ct)
            ?? throw new KeyNotFoundException($"Không tìm thấy khách hàng {customerId}.");
        var ar = await GetArSummaryAsync(customerId, ct);

        var contacts = await _context.CustomerContactHistories.AsNoTracking()
            .Where(x => x.CustomerId == customerId && !x.IsDeleted)
            .OrderByDescending(x => x.ContactedAtUtc).Take(20).ToListAsync(ct);
        var reviews = await _context.CustomerCreditReviews.AsNoTracking()
            .Where(x => x.CustomerId == customerId && !x.IsDeleted)
            .OrderByDescending(x => x.ReviewedAtUtc).Take(20).ToListAsync(ct);
        var openInvoices = await _context.Invoices.AsNoTracking()
            .Where(i => i.CustomerId == customerId && i.Status != PaymentStatus.Paid && !i.IsDeleted)
            .OrderBy(i => i.DueDateUtc).Take(20)
            .Select(i => new { i.Id, i.InvoiceCode, i.TotalAmountVnd, i.PaidAmountVnd, i.Status, i.DueDateUtc })
            .ToListAsync(ct);

        return new Customer360Dto
        {
            Customer = MapCustomer(customer),
            Ar = ar,
            ActiveOrderCount = await _context.Orders.CountAsync(o =>
                o.CustomerId == customerId && o.Status != OrderStatus.Cancelled && o.Status != OrderStatus.Reconciled, ct),
            LocationCount = await _context.CustomerLocations.CountAsync(l => l.CustomerId == customerId && !l.IsDeleted, ct),
            RecentContacts = contacts.Select(x => new ContactHistoryDto
            {
                Id = x.Id, CustomerId = x.CustomerId, ContactName = x.ContactName, Channel = x.Channel,
                Subject = x.Subject, Content = x.Content, ContactedAtUtc = x.ContactedAtUtc,
                FollowUpAtUtc = x.FollowUpAtUtc, IsCompleted = x.IsCompleted, Outcome = x.Outcome
            }).ToList(),
            CreditReviews = reviews.Select(x => new CreditReviewDto
            {
                Id = x.Id, CustomerId = x.CustomerId, RequestedAmountVnd = x.RequestedAmountVnd,
                CurrentLimitVnd = x.CurrentLimitVnd, ProposedLimitVnd = x.ProposedLimitVnd,
                PaymentTermDays = x.PaymentTermDays, Decision = x.Decision, ReviewerName = x.ReviewerName,
                ApprovedBy = x.ApprovedBy, Reason = x.Reason, ReviewedAtUtc = x.ReviewedAtUtc
            }).ToList(),
            OpenInvoices = openInvoices.Cast<object>().ToList()
        };
    }

    public async Task<CreditCheckDto> CheckCreditLimitAsync(Guid customerId, decimal additionalAmountVnd, CancellationToken ct = default)
    {
        var ar = await GetArSummaryAsync(customerId, ct);
        var remaining = ar.CreditLimitVnd - ar.TotalOutstandingVnd - additionalAmountVnd;
        var utilization = ar.CreditLimitVnd > 0
            ? (ar.TotalOutstandingVnd + additionalAmountVnd) / ar.CreditLimitVnd * 100 : 100;
        var blacklisted = await _context.Customers.AsNoTracking()
            .Where(c => c.Id == customerId).Select(c => c.CreditStatus).FirstOrDefaultAsync(ct);

        var allowed = remaining >= 0 && blacklisted != "Blacklist" && blacklisted != "Hold";
        return new CreditCheckDto
        {
            CustomerId = customerId,
            CreditLimitVnd = ar.CreditLimitVnd,
            CurrentOutstandingVnd = ar.TotalOutstandingVnd,
            AdditionalAmountVnd = additionalAmountVnd,
            RemainingLimitVnd = remaining,
            Allowed = allowed,
            RequiresReview = utilization > 80 || ar.OverdueVnd > 0,
            Message = blacklisted == "Blacklist" ? "Khách hàng bị đưa vào danh sách đen."
                : blacklisted == "Hold" ? "Công nợ đang bị tạm giữ."
                : remaining < 0 ? "Vượt hạn mức tín dụng, cần phê duyệt tăng hạn mức."
                : "Đủ hạn mức tín dụng."
        };
    }

    public async Task<ContactHistoryDto> AddContactAsync(Guid customerId, ContactHistorySaveDto request, string actor, CancellationToken ct = default)
    {
        var customer = await _context.Customers.FirstOrDefaultAsync(c => c.Id == customerId, ct)
            ?? throw new KeyNotFoundException($"Không tìm thấy khách hàng {customerId}.");
        var entity = new CustomerContactHistory
        {
            Id = Guid.NewGuid(), TenantId = customer.TenantId, CustomerId = customerId,
            ContactName = request.ContactName.Trim(), Channel = request.Channel.Trim(),
            Subject = request.Subject.Trim(), Content = request.Content.Trim(),
            ContactedAtUtc = request.ContactedAtUtc ?? DateTime.UtcNow, FollowUpAtUtc = request.FollowUpAtUtc,
            CreatedByUserId = actor
        };
        _context.CustomerContactHistories.Add(entity);
        await _context.SaveChangesAsync(ct);
        return new ContactHistoryDto
        {
            Id = entity.Id, CustomerId = entity.CustomerId, ContactName = entity.ContactName,
            Channel = entity.Channel, Subject = entity.Subject, Content = entity.Content,
            ContactedAtUtc = entity.ContactedAtUtc, FollowUpAtUtc = entity.FollowUpAtUtc
        };
    }

    public async Task<ContactHistoryDto?> CompleteContactAsync(Guid id, string outcome, string actor, CancellationToken ct = default)
    {
        var entity = await _context.CustomerContactHistories.FirstOrDefaultAsync(x => x.Id == id, ct);
        if (entity == null) return null;
        entity.IsCompleted = true;
        entity.CompletedAtUtc = DateTime.UtcNow;
        entity.CompletedBy = actor;
        entity.Outcome = outcome;
        await _context.SaveChangesAsync(ct);
        return new ContactHistoryDto
        {
            Id = entity.Id, CustomerId = entity.CustomerId, ContactName = entity.ContactName,
            Channel = entity.Channel, Subject = entity.Subject, Content = entity.Content,
            ContactedAtUtc = entity.ContactedAtUtc, FollowUpAtUtc = entity.FollowUpAtUtc,
            IsCompleted = entity.IsCompleted, Outcome = entity.Outcome
        };
    }

    public async Task<CreditReviewDto> AddCreditReviewAsync(Guid customerId, CreditReviewSaveDto request, string actor, CancellationToken ct = default)
    {
        var customer = await _context.Customers.FirstOrDefaultAsync(c => c.Id == customerId, ct)
            ?? throw new KeyNotFoundException($"Không tìm thấy khách hàng {customerId}.");
        var entity = new CustomerCreditReview
        {
            Id = Guid.NewGuid(), TenantId = customer.TenantId, CustomerId = customerId,
            RequestedAmountVnd = request.RequestedAmountVnd, CurrentLimitVnd = customer.CreditLimitVnd,
            ProposedLimitVnd = request.ProposedLimitVnd, PaymentTermDays = request.PaymentTermDays,
            Reason = request.Reason, Notes = request.Notes, ReviewerName = actor,
            ReviewedAtUtc = DateTime.UtcNow, Decision = "Pending"
        };
        _context.CustomerCreditReviews.Add(entity);
        await _context.SaveChangesAsync(ct);
        return new CreditReviewDto
        {
            Id = entity.Id, CustomerId = entity.CustomerId, RequestedAmountVnd = entity.RequestedAmountVnd,
            CurrentLimitVnd = entity.CurrentLimitVnd, ProposedLimitVnd = entity.ProposedLimitVnd,
            PaymentTermDays = entity.PaymentTermDays, Decision = entity.Decision,
            ReviewerName = entity.ReviewerName, Reason = entity.Reason, ReviewedAtUtc = entity.ReviewedAtUtc
        };
    }

    public async Task<CreditReviewDto?> DecideCreditReviewAsync(Guid id, string decision, string approver, CancellationToken ct = default)
    {
        if (decision != "Approved" && decision != "Rejected" && decision != "Escalated")
            throw new ArgumentException("Quyết định chỉ nhận Approved/Rejected/Escalated.", nameof(decision));
        var entity = await _context.CustomerCreditReviews.FirstOrDefaultAsync(x => x.Id == id, ct);
        if (entity == null) return null;
        entity.Decision = decision;
        entity.ApprovedBy = approver;
        await _context.SaveChangesAsync(ct);

        if (decision == "Approved")
        {
            var customer = await _context.Customers.FirstOrDefaultAsync(c => c.Id == entity.CustomerId, ct);
            if (customer != null)
            {
                customer.CreditLimitVnd = entity.ProposedLimitVnd;
                if (entity.PaymentTermDays.HasValue) customer.PaymentTermDays = entity.PaymentTermDays.Value;
            }
            await _context.SaveChangesAsync(ct);
        }
        return new CreditReviewDto
        {
            Id = entity.Id, CustomerId = entity.CustomerId, RequestedAmountVnd = entity.RequestedAmountVnd,
            CurrentLimitVnd = entity.CurrentLimitVnd, ProposedLimitVnd = entity.ProposedLimitVnd,
            Decision = entity.Decision, ApprovedBy = entity.ApprovedBy, Reason = entity.Reason,
            ReviewedAtUtc = entity.ReviewedAtUtc
        };
    }

    public async Task<CustomerDto?> SetCreditStatusAsync(Guid customerId, CreditStatusDto request, string actor, CancellationToken ct = default)
    {
        var valid = new[] { "Normal", "Watchlist", "Hold", "Blacklist" };
        if (!valid.Contains(request.Status))
            throw new ArgumentException("Trạng thái tín dụng không hợp lệ.", nameof(request));
        var customer = await _context.Customers.FirstOrDefaultAsync(c => c.Id == customerId, ct);
        if (customer == null) return null;
        customer.CreditStatus = request.Status;
        customer.CreditHoldReason = request.Reason;
        customer.CreditStatusUpdatedBy = actor;
        customer.CreditStatusUpdatedAtUtc = DateTime.UtcNow;
        await _context.SaveChangesAsync(ct);
        return MapCustomer(customer);
    }

    private static CustomerDto MapCustomer(Customer c) => new()
    {
        Id = c.Id, TenantId = c.TenantId, BranchId = c.BranchId, SalesOwnerId = c.SalesOwnerId,
        Name = c.Name, Code = c.Code, TaxCode = c.TaxCode, ContactPerson = c.ContactPerson,
        PhoneNumber = c.PhoneNumber, Email = c.Email, Address = c.Address,
        CreditLimitVnd = c.CreditLimitVnd, PaymentTermDays = c.PaymentTermDays, IsActive = c.IsActive,
        CreditStatus = c.CreditStatus, CreditHoldReason = c.CreditHoldReason,
        CreditStatusUpdatedAtUtc = c.CreditStatusUpdatedAtUtc, Version = c.Version
    };
}
