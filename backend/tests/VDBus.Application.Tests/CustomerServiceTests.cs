using System;
using System.Threading.Tasks;
using FluentAssertions;
using Microsoft.EntityFrameworkCore;
using Moq;
using VDBus.Application.Common.Interfaces;
using VDBus.Application.DTOs.Customers;
using VDBus.Application.Services;
using VDBus.Domain.Entities;
using VDBus.Domain.Enums;
using VDBus.Infrastructure.Persistence;
using Xunit;

namespace VDBus.Application.Tests;

public class CustomerServiceTests
{
    private readonly ApplicationDbContext _context;
    private readonly CustomerService _service;
    private readonly Guid _tenantId = Guid.NewGuid();

    public CustomerServiceTests()
    {
        var options = new DbContextOptionsBuilder<ApplicationDbContext>()
            .UseInMemoryDatabase(databaseName: Guid.NewGuid().ToString()).Options;
        var tenant = new Mock<ICurrentTenantService>();
        tenant.Setup(t => t.TenantId).Returns(_tenantId);
        _context = new ApplicationDbContext(options, tenant.Object);
        _service = new CustomerService(_context, tenant.Object);
    }

    [Fact]
    public async Task ArSummary_ShouldBucketOverdueInvoices()
    {
        var customer = new Customer { Id = Guid.NewGuid(), TenantId = _tenantId, Name = "KH Test", Code = "KH-T1", CreditLimitVnd = 10_000_000 };
        _context.Customers.Add(customer);
        _context.Invoices.Add(new Invoice
        {
            Id = Guid.NewGuid(), TenantId = _tenantId, CustomerId = customer.Id,
            InvoiceCode = "HD-T1", TotalAmountVnd = 5_000_000, PaidAmountVnd = 0,
            Status = PaymentStatus.Pending, IssuedDateUtc = DateTime.UtcNow.AddDays(-70),
            DueDateUtc = DateTime.UtcNow.AddDays(-40)
        });
        await _context.SaveChangesAsync();

        var result = await _service.GetArSummaryAsync(customer.Id);

        result.TotalOutstandingVnd.Should().Be(5_000_000);
        result.OverdueVnd.Should().Be(5_000_000);
        result.CreditUtilizationPercent.Should().Be(50);
        result.Buckets.Should().ContainSingle(b => b.Bucket == "31-60" && b.InvoiceCount == 1);
    }

    [Fact]
    public async Task CheckCreditLimit_ShouldRejectWhenExceedingLimit()
    {
        var customer = new Customer { Id = Guid.NewGuid(), TenantId = _tenantId, Name = "KH Test 2", Code = "KH-T2", CreditLimitVnd = 10_000_000 };
        _context.Customers.Add(customer);
        _context.Receivables.Add(new Receivable
        {
            Id = Guid.NewGuid(), TenantId = _tenantId, CustomerId = customer.Id, CustomerName = customer.Name,
            AmountVnd = 9_000_000, OutstandingAmountVnd = 9_000_000, PaidAmountVnd = 0,
            Status = PayableStatus.Unpaid, DueDateUtc = DateTime.UtcNow.AddDays(10)
        });
        await _context.SaveChangesAsync();

        var result = await _service.CheckCreditLimitAsync(customer.Id, 2_000_000);

        result.Allowed.Should().BeFalse();
        result.RequiresReview.Should().BeTrue();
        result.RemainingLimitVnd.Should().Be(-1_000_000);
    }

    [Fact]
    public async Task CreditReviewApproval_ShouldUpdateCustomerLimit()
    {
        var customer = new Customer { Id = Guid.NewGuid(), TenantId = _tenantId, Name = "KH Test 3", Code = "KH-T3", CreditLimitVnd = 5_000_000 };
        _context.Customers.Add(customer);
        await _context.SaveChangesAsync();

        var review = await _service.AddCreditReviewAsync(customer.Id, new CreditReviewSaveDto
        {
            RequestedAmountVnd = 20_000_000, ProposedLimitVnd = 20_000_000, Reason = "Khach hang lon"
        }, "tester");
        var approved = await _service.DecideCreditReviewAsync(review.Id, "Approved", "accountant1");

        approved.Decision.Should().Be("Approved");
        (await _context.Customers.FindAsync(customer.Id))!.CreditLimitVnd.Should().Be(20_000_000);
    }

    [Fact]
    public async Task SetCreditStatus_ShouldBlacklistAndBlockNewOrder()
    {
        var customer = new Customer { Id = Guid.NewGuid(), TenantId = _tenantId, Name = "KH Test 4", Code = "KH-T4", CreditLimitVnd = 20_000_000 };
        _context.Customers.Add(customer);
        await _context.SaveChangesAsync();

        await _service.SetCreditStatusAsync(customer.Id, new CreditStatusDto { Status = "Blacklist", Reason = "No thanh toan" }, "accountant1");
        var check = await _service.CheckCreditLimitAsync(customer.Id, 1_000_000);

        check.Allowed.Should().BeFalse();
        check.Message.Should().Contain("đen");
    }
}
