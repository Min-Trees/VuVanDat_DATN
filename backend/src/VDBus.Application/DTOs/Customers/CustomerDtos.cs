using System;
using System.Collections.Generic;
using System.ComponentModel.DataAnnotations;

namespace VDBus.Application.DTOs.Customers;

public class CustomerSaveDto
{
    [StringLength(100)] public string? Code { get; set; }
    [Required, StringLength(300)] public string Name { get; set; } = string.Empty;
    [StringLength(50)] public string TaxCode { get; set; } = string.Empty;
    [StringLength(200)] public string ContactPerson { get; set; } = string.Empty;
    [Phone, StringLength(30)] public string PhoneNumber { get; set; } = string.Empty;
    [EmailAddress, StringLength(200)] public string Email { get; set; } = string.Empty;
    [StringLength(500)] public string Address { get; set; } = string.Empty;
    [Range(0, 100000000000)] public decimal CreditLimitVnd { get; set; } = 50000000;
    [Range(0, 365)] public int PaymentTermDays { get; set; } = 30;
    public bool IsActive { get; set; } = true;
    public Guid? BranchId { get; set; }
    public Guid? SalesOwnerId { get; set; }
    public int Version { get; set; }
}

public class CustomerDto
{
    public Guid Id { get; set; }
    public Guid TenantId { get; set; }
    public Guid? BranchId { get; set; }
    public Guid? SalesOwnerId { get; set; }
    public string Name { get; set; } = string.Empty;
    public string Code { get; set; } = string.Empty;
    public string TaxCode { get; set; } = string.Empty;
    public string ContactPerson { get; set; } = string.Empty;
    public string PhoneNumber { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string Address { get; set; } = string.Empty;
    public decimal CreditLimitVnd { get; set; }
    public int PaymentTermDays { get; set; }
    public bool IsActive { get; set; }
    public string CreditStatus { get; set; } = "Normal";
    public string? CreditHoldReason { get; set; }
    public DateTime? CreditStatusUpdatedAtUtc { get; set; }
    public int Version { get; set; }
}

public class ContactHistoryDto
{
    public Guid Id { get; set; }
    public Guid CustomerId { get; set; }
    public string ContactName { get; set; } = string.Empty;
    public string Channel { get; set; } = string.Empty;
    public string Subject { get; set; } = string.Empty;
    public string Content { get; set; } = string.Empty;
    public DateTime ContactedAtUtc { get; set; }
    public DateTime? FollowUpAtUtc { get; set; }
    public bool IsCompleted { get; set; }
    public string Outcome { get; set; } = string.Empty;
}

public class ContactHistorySaveDto
{
    [Required, StringLength(200)] public string ContactName { get; set; } = string.Empty;
    [StringLength(30)] public string Channel { get; set; } = "Phone";
    [Required, StringLength(300)] public string Subject { get; set; } = string.Empty;
    [StringLength(2000)] public string Content { get; set; } = string.Empty;
    public DateTime? ContactedAtUtc { get; set; }
    public DateTime? FollowUpAtUtc { get; set; }
}

public class CreditReviewDto
{
    public Guid Id { get; set; }
    public Guid CustomerId { get; set; }
    public decimal RequestedAmountVnd { get; set; }
    public decimal CurrentLimitVnd { get; set; }
    public decimal ProposedLimitVnd { get; set; }
    public int? PaymentTermDays { get; set; }
    public string Decision { get; set; } = "Pending";
    public string ReviewerName { get; set; } = string.Empty;
    public string ApprovedBy { get; set; } = string.Empty;
    public string Reason { get; set; } = string.Empty;
    public DateTime ReviewedAtUtc { get; set; }
}

public class CreditReviewSaveDto
{
    [Range(0, 100000000000)] public decimal RequestedAmountVnd { get; set; }
    [Range(0, 100000000000)] public decimal ProposedLimitVnd { get; set; }
    [Range(0, 365)] public int? PaymentTermDays { get; set; }
    [StringLength(500)] public string Reason { get; set; } = string.Empty;
    [StringLength(500)] public string Notes { get; set; } = string.Empty;
}

public class CreditStatusDto
{
    [Required] public string Status { get; set; } = string.Empty; // Normal | Watchlist | Hold | Blacklist
    [StringLength(500)] public string Reason { get; set; } = string.Empty;
}

public class CreditCheckDto
{
    public Guid CustomerId { get; set; }
    public decimal CreditLimitVnd { get; set; }
    public decimal CurrentOutstandingVnd { get; set; }
    public decimal AdditionalAmountVnd { get; set; }
    public decimal RemainingLimitVnd { get; set; }
    public bool Allowed { get; set; }
    public bool RequiresReview { get; set; }
    public string Message { get; set; } = string.Empty;
}

public class ArBucketDto
{
    public string Bucket { get; set; } = string.Empty; // Current | 1-30 | 31-60 | 61-90 | 90+
    public decimal AmountVnd { get; set; }
    public int InvoiceCount { get; set; }
}

public class CustomerArSummaryDto
{
    public Guid CustomerId { get; set; }
    public decimal CreditLimitVnd { get; set; }
    public decimal TotalOutstandingVnd { get; set; }
    public decimal OverdueVnd { get; set; }
    public decimal PaidAmountVnd { get; set; }
    public int InvoiceCount { get; set; }
    public int OverdueInvoiceCount { get; set; }
    public double CreditUtilizationPercent { get; set; }
    public int MaxOverdueDays { get; set; }
    public IReadOnlyList<ArBucketDto> Buckets { get; set; } = new List<ArBucketDto>();
}

public class Customer360Dto
{
    public CustomerDto Customer { get; set; } = new();
    public CustomerArSummaryDto Ar { get; set; } = new();
    public int ActiveOrderCount { get; set; }
    public int LocationCount { get; set; }
    public IReadOnlyList<ContactHistoryDto> RecentContacts { get; set; } = new List<ContactHistoryDto>();
    public IReadOnlyList<CreditReviewDto> CreditReviews { get; set; } = new List<CreditReviewDto>();
    public IReadOnlyList<object> OpenInvoices { get; set; } = new List<object>();
}
