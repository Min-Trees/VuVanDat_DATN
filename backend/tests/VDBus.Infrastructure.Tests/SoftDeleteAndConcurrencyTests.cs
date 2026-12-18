using System;
using System.Threading.Tasks;
using FluentAssertions;
using Microsoft.EntityFrameworkCore;
using Moq;
using VDBus.Application.Common.Interfaces;
using VDBus.Domain.Entities;
using VDBus.Infrastructure.Persistence;
using Xunit;

namespace VDBus.Infrastructure.Tests;

public class SoftDeleteAndConcurrencyTests
{
    [Fact]
    public async Task SoftDelete_HidesRecordByDefaultAndRestoreBringsItBack()
    {
        var tenantId = Guid.NewGuid();
        var options = new DbContextOptionsBuilder<ApplicationDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options;

        var mockTenant = new Mock<ICurrentTenantService>();
        mockTenant.Setup(t => t.TenantId).Returns(tenantId);
        mockTenant.Setup(t => t.UserId).Returns("admin-1");

        var customerId = Guid.NewGuid();
        using (var ctx = new ApplicationDbContext(options, mockTenant.Object))
        {
            ctx.Customers.Add(new Customer
            {
                Id = customerId,
                TenantId = tenantId,
                Name = "Công ty CP Sữa Đà Nẵng",
                Code = "KH-2026-000001"
            });
            await ctx.SaveChangesAsync();
        }

        // Verify CreatedBy & Version = 1, then soft-delete
        using (var ctx = new ApplicationDbContext(options, mockTenant.Object))
        {
            var cust = await ctx.Customers.FirstAsync(c => c.Id == customerId);
            cust.CreatedBy.Should().Be("admin-1");
            cust.Version.Should().Be(1);

            cust.IsDeleted = true;
            cust.DeletedAtUtc = DateTime.UtcNow;
            cust.DeletedBy = "admin-1";
            await ctx.SaveChangesAsync();
        }

        // Filtered query should not return soft-deleted record
        using (var ctx = new ApplicationDbContext(options, mockTenant.Object))
        {
            var found = await ctx.Customers.FirstOrDefaultAsync(c => c.Id == customerId);
            found.Should().BeNull();

            var restored = await ctx.Customers.IgnoreQueryFilters().FirstAsync(c => c.Id == customerId);
            restored.Version.Should().Be(2);
            restored.UpdatedBy.Should().Be("admin-1");
            restored.IsDeleted = false;
            restored.DeletedAtUtc = null;
            await ctx.SaveChangesAsync();
        }

        using (var ctx = new ApplicationDbContext(options, mockTenant.Object))
        {
            var visible = await ctx.Customers.FirstOrDefaultAsync(c => c.Id == customerId);
            visible.Should().NotBeNull();
            visible!.Version.Should().Be(3);
        }
    }
}
