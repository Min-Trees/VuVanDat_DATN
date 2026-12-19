using System;
using System.Threading.Tasks;
using FluentAssertions;
using Microsoft.EntityFrameworkCore;
using Moq;
using VDBus.Application.Common.Interfaces;
using VDBus.Application.DTOs.Accounting;
using VDBus.Application.Services;
using VDBus.Domain.Entities;
using VDBus.Domain.Enums;
using VDBus.Infrastructure.Persistence;
using Xunit;

namespace VDBus.Application.Tests;

public class AccountingServiceTests
{
    private readonly ApplicationDbContext _context;
    private readonly AccountingService _service;
    private readonly Guid _tenantId = Guid.NewGuid();

    public AccountingServiceTests()
    {
        var options = new DbContextOptionsBuilder<ApplicationDbContext>()
            .UseInMemoryDatabase(databaseName: Guid.NewGuid().ToString()).Options;
        var tenant = new Mock<ICurrentTenantService>();
        tenant.Setup(t => t.TenantId).Returns(_tenantId);
        _context = new ApplicationDbContext(options, tenant.Object);
        _service = new AccountingService(_context, tenant.Object);
    }

    [Fact]
    public async Task ClosePeriod_ShouldBlockFurtherPosting()
    {
        await _service.EnsurePeriodAsync("2026-12");
        var closed = await _service.ClosePeriodAsync(new ClosePeriodRequest { PeriodCode = "2026-12", Notes = "Khoa thang" }, "accountant1");
        closed.IsClosed.Should().BeTrue();

        Func<Task> act = () => _service.EnsureOpenPeriodAsync("2026-12");
        await act.Should().ThrowAsync<InvalidOperationException>().WithMessage("*đã khóa*");
    }

    [Fact]
    public async Task ClosePeriod_ShouldRejectWhenDraftVoucherExists()
    {
        await _service.EnsurePeriodAsync("2026-11");
        _context.CashVouchers.Add(new CashVoucher
        {
            Id = Guid.NewGuid(), TenantId = _tenantId, VoucherCode = "PT-NHAP",
            Type = TransactionType.Receipt, Status = VoucherStatus.Draft, AmountVnd = 1000,
            ReferenceNumber = "REF", CreatedByUserId = "tester", VoucherDateUtc = new DateTime(2026, 11, 15)
        });
        await _context.SaveChangesAsync();

        Func<Task> act = () => _service.ClosePeriodAsync(new ClosePeriodRequest { PeriodCode = "2026-11" }, "accountant1");
        await act.Should().ThrowAsync<InvalidOperationException>().WithMessage("*Nháp*");
    }

    [Fact]
    public async Task PostManualJournal_ShouldCreateBalancedDoubleEntry()
    {
        _context.ChartOfAccounts.AddRange(
            new ChartOfAccount { Id = Guid.NewGuid(), TenantId = _tenantId, AccountCode = "1111", AccountName = "Tiền mặt", AccountType = "Asset" },
            new ChartOfAccount { Id = Guid.NewGuid(), TenantId = _tenantId, AccountCode = "331", AccountName = "Phải trả", AccountType = "Liability" });
        await _context.SaveChangesAsync();

        var result = await _service.PostManualJournalAsync("2026-12", "Thu tien khach", "1111", "331", 5_000_000m, "accountant1");
        var journalNumber = result.GetType().GetProperty("JournalNumber")!.GetValue(result)!.ToString();
        journalNumber.Should().StartWith("PT-202612-");

        var entry = await _context.JournalEntries.Include(j => j.Lines).FirstAsync();
        entry.Lines.Should().HaveCount(2);
        entry.Lines.Sum(l => l.DebitAmountVnd).Should().Be(entry.Lines.Sum(l => l.CreditAmountVnd));
    }

    [Fact]
    public async Task ArAging_ShouldBucketOverdueInvoices()
    {
        var customer = new Customer { Id = Guid.NewGuid(), TenantId = _tenantId, Name = "KH Aging", Code = "KH-AG" };
        _context.Customers.Add(customer);
        _context.Invoices.Add(new Invoice
        {
            Id = Guid.NewGuid(), TenantId = _tenantId, CustomerId = customer.Id, InvoiceCode = "HD-AG",
            TotalAmountVnd = 10_000_000, PaidAmountVnd = 0, Status = PaymentStatus.Pending,
            IssuedDateUtc = DateTime.UtcNow.AddDays(-60), DueDateUtc = DateTime.UtcNow.AddDays(-45)
        });
        await _context.SaveChangesAsync();

        var report = await _service.GetArAgingAsync(null);
        report.TotalOutstandingVnd.Should().Be(10_000_000);
        report.Buckets.Should().ContainSingle(b => b.Bucket == "31-60" && b.InvoiceCount == 1);
        report.Customers.Should().ContainSingle(c => c.CustomerName == "KH Aging" && c.OverdueVnd == 10_000_000);
    }
}
