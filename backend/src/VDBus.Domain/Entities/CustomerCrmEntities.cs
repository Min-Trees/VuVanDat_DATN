using System;
using VDBus.Domain.Common;

namespace VDBus.Domain.Entities;

/// <summary>Lich su lien he / cham soc khach hang (CRM).</summary>
public class CustomerContactHistory : BaseEntity, ITenantEntity
{
    public Guid TenantId { get; set; }
    public Guid CustomerId { get; set; }

    public string ContactName { get; set; } = string.Empty;
    public string ContactTitle { get; set; } = string.Empty;
    public string PhoneNumber { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;

    /// <summary>Kenh lien he: Phone, Email, Meeting, Zalo, Other.</summary>
    public string Channel { get; set; } = "Phone";

    public string Subject { get; set; } = string.Empty;
    public string Content { get; set; } = string.Empty;

    public DateTime ContactedAtUtc { get; set; } = DateTime.UtcNow;
    public DateTime? FollowUpAtUtc { get; set; }

    public bool IsCompleted { get; set; }
    public DateTime? CompletedAtUtc { get; set; }
    public string? CompletedBy { get; set; }
    public string Outcome { get; set; } = string.Empty;

    public string CreatedByUserId { get; set; } = string.Empty;
}

/// <summary>Phieu danh gia / xet duyet han muc tin dung khach hang.</summary>
public class CustomerCreditReview : BaseEntity, ITenantEntity
{
    public Guid TenantId { get; set; }
    public Guid CustomerId { get; set; }

    public decimal RequestedAmountVnd { get; set; }
    public decimal CurrentLimitVnd { get; set; }
    public decimal ProposedLimitVnd { get; set; }
    public int? PaymentTermDays { get; set; }

    /// <summary>Quyet dinh: Pending, Approved, Rejected, Escalated.</summary>
    public string Decision { get; set; } = "Pending";

    public string ReviewerName { get; set; } = string.Empty;
    public string ApprovedBy { get; set; } = string.Empty;
    public string Reason { get; set; } = string.Empty;
    public DateTime ReviewedAtUtc { get; set; } = DateTime.UtcNow;
    public string Notes { get; set; } = string.Empty;
}
