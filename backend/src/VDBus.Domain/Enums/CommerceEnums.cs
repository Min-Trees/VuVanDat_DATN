namespace VDBus.Domain.Enums;

/// <summary>Trang thai khach hang CRM.</summary>
public enum LeadStatus
{
    New = 1,
    Contacted = 2,
    Qualified = 3,
    ProposalSent = 4,
    Won = 5,
    Lost = 6
}

/// <summary>Muc do uu tien cua khach hang tiem nang.</summary>
public enum LeadPriority
{
    Low = 1,
    Medium = 2,
    High = 3,
    Critical = 4
}

/// <summary>Trang thai yeu cau van chuyen tu khach hang.</summary>
public enum TransportRequestStatus
{
    Draft = 1,
    Submitted = 2,
    Quoting = 3,
    Approved = 4,
    Rejected = 5,
    ConvertedToOrder = 6
}

/// <summary>Trang thai bao gia.</summary>
public enum QuotationStatus
{
    Draft = 1,
    Sent = 2,
    Viewed = 3,
    Accepted = 4,
    Rejected = 5,
    Expired = 6
}

/// <summary>Trang thai hop dong van chuyen.</summary>
public enum ContractStatus
{
    Draft = 1,
    Active = 2,
    Suspended = 3,
    Expired = 4,
    Terminated = 5
}

/// <summary>Loai hop dong.</summary>
public enum ContractType
{
    FixedPrice = 1,
    PerKm = 2,
    PerTrip = 3,
    Retainer = 4
}

/// <summary>Trang thai phu phi van chuyen.</summary>
public enum SurchargeStatus
{
    Draft = 1,
    Pending = 2,
    Approved = 3,
    Rejected = 4,
    Billed = 5
}

/// <summary>Co che ap dung chiet khau.</summary>
public enum DiscountType
{
    None = 1,
    Percentage = 2,
    FixedAmount = 3,
    Tiered = 4
}

/// <summary>Trang thai SLA.</summary>
public enum SlaStatus
{
    Active = 1,
    Breached = 2,
    AtRisk = 3,
    Expired = 4
}

/// <summary>Trang thai phu duyet.</summary>
public enum ApprovalStatus
{
    Pending = 1,
    Approved = 2,
    Rejected = 3,
    Cancelled = 4
}

/// <summary>Loai tai lieu can phet duyet.</summary>
public enum ApprovalType
{
    Quotation = 1,
    Contract = 2,
    Expense = 3,
    Maintenance = 4,
    Discount = 5,
    Salary = 6
}
