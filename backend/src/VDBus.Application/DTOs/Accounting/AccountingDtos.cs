using System;
using System.Collections.Generic;
using System.ComponentModel.DataAnnotations;

namespace VDBus.Application.DTOs.Accounting;

public class AccountingPeriodDto
{
    public Guid Id { get; set; }
    public string PeriodCode { get; set; } = string.Empty;
    public DateTime StartDateUtc { get; set; }
    public DateTime EndDateUtc { get; set; }
    public bool IsClosed { get; set; }
    public DateTime? ClosedAtUtc { get; set; }
    public string? ClosedBy { get; set; }
    public string Notes { get; set; } = string.Empty;
}

public class ClosePeriodRequest
{
    [Required, StringLength(7)] public string PeriodCode { get; set; } = string.Empty; // yyyy-MM
    [StringLength(500)] public string Notes { get; set; } = string.Empty;
}

public class ArAgingBucketDto
{
    public string Bucket { get; set; } = string.Empty;
    public decimal AmountVnd { get; set; }
    public int InvoiceCount { get; set; }
}

public class ArAgingReportDto
{
    public DateTime AsOfUtc { get; set; }
    public decimal TotalOutstandingVnd { get; set; }
    public decimal TotalOverdueVnd { get; set; }
    public int CustomerCount { get; set; }
    public IReadOnlyList<ArAgingBucketDto> Buckets { get; set; } = new List<ArAgingBucketDto>();
    public IReadOnlyList<ArAgingCustomerDto> Customers { get; set; } = new List<ArAgingCustomerDto>();
}

public class ArAgingCustomerDto
{
    public Guid CustomerId { get; set; }
    public string CustomerName { get; set; } = string.Empty;
    public decimal OutstandingVnd { get; set; }
    public decimal OverdueVnd { get; set; }
    public int MaxOverdueDays { get; set; }
    public string CreditStatus { get; set; } = "Normal";
}

public class VoucherSaveDto
{
    [Required, StringLength(30)] public string Type { get; set; } = "Receipt"; // Receipt | Payment
    [Range(1, 100000000000)] public decimal AmountVnd { get; set; }
    [StringLength(500)] public string Description { get; set; } = string.Empty;
    [StringLength(200)] public string PaymentMethod { get; set; } = "VietQR";
    [StringLength(100)] public string ReferenceNumber { get; set; } = string.Empty;
    public Guid? CustomerId { get; set; }
    public Guid? PartnerId { get; set; }
    public DateTime? VoucherDateUtc { get; set; }
    public int Version { get; set; }
}
