using System;
using System.Collections.Generic;
using VDBus.Domain.Common;

namespace VDBus.Domain.Entities;

/// <summary>Tai khoan ke toan (danh muc tai khoan).</summary>
public class ChartOfAccount : BaseEntity, ITenantEntity
{
    public Guid TenantId { get; set; }
    public string AccountCode { get; set; } = string.Empty; // 1111, 331, 511...
    public string AccountName { get; set; } = string.Empty;
    public string AccountType { get; set; } = "Asset"; // Asset | Liability | Equity | Revenue | Expense
    public string? ParentCode { get; set; }
    public bool IsActive { get; set; } = true;
}

/// <summary>But toan nhap ky (double-entry header). So chung tu lien tuc theo ky.</summary>
public class JournalEntry : BaseEntity, ITenantEntity
{
    public Guid TenantId { get; set; }
    public string JournalNumber { get; set; } = string.Empty; // PT-202612-0001
    public string PeriodCode { get; set; } = string.Empty; // yyyy-MM
    public DateTime PostingDateUtc { get; set; }
    public string Description { get; set; } = string.Empty;
    public string SourceType { get; set; } = "Manual"; // Voucher | Invoice | Settlement | Manual
    public Guid? SourceId { get; set; }
    public string Status { get; set; } = "Posted"; // Posted | Reversed
    public string CreatedByUserId { get; set; } = string.Empty;
    public ICollection<JournalLine> Lines { get; set; } = new List<JournalLine>();
}

/// <summary>Dong but toan: debit/credit, tong hai ben phai bang nhau.</summary>
public class JournalLine : BaseEntity, ITenantEntity
{
    public Guid TenantId { get; set; }
    public Guid JournalEntryId { get; set; }
    public string AccountCode { get; set; } = string.Empty;
    public string AccountName { get; set; } = string.Empty;
    public decimal DebitAmountVnd { get; set; }
    public decimal CreditAmountVnd { get; set; }
    public string Description { get; set; } = string.Empty;
    public Guid? CustomerId { get; set; }
    public Guid? PartnerId { get; set; }
}
