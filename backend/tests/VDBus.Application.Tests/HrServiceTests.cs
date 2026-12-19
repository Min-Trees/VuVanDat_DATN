using System;
using System.Threading.Tasks;
using FluentAssertions;
using Microsoft.EntityFrameworkCore;
using Moq;
using VDBus.Application.Common.Interfaces;
using VDBus.Application.DTOs.Hr;
using VDBus.Application.Services;
using VDBus.Domain.Entities;
using VDBus.Domain.Enums;
using VDBus.Infrastructure.Persistence;
using Xunit;

namespace VDBus.Application.Tests;

public class HrServiceTests
{
    private readonly ApplicationDbContext _context;
    private readonly HrService _service;
    private readonly Guid _tenantId = Guid.NewGuid();

    public HrServiceTests()
    {
        var options = new DbContextOptionsBuilder<ApplicationDbContext>()
            .UseInMemoryDatabase(databaseName: Guid.NewGuid().ToString()).Options;
        var tenant = new Mock<ICurrentTenantService>();
        tenant.Setup(t => t.TenantId).Returns(_tenantId);
        _context = new ApplicationDbContext(options, tenant.Object);
        _service = new HrService(_context, tenant.Object);
    }

    private Driver NewDriver(string name = "Tai xe A")
    {
        var d = new Driver
        {
            Id = Guid.NewGuid(), TenantId = _tenantId, FullName = name,
            EmployeeCode = "NV-" + Guid.NewGuid().ToString("N")[..6], Status = "Available",
            PerformanceScore = 90, ViolationCount = 0
        };
        _context.Drivers.Add(d);
        return d;
    }

    [Fact]
    public async Task Leave_ShouldRejectOverlappingApprovedLeave()
    {
        var d = NewDriver();
        await _context.SaveChangesAsync();
        var first = await _service.CreateLeaveAsync(new LeaveRequestSaveDto
        {
            DriverId = d.Id, StartDateUtc = DateTime.UtcNow.AddDays(1), EndDateUtc = DateTime.UtcNow.AddDays(3)
        }, default);
        await _service.DecideLeaveAsync(first.Id, "Approved", "manager");

        Func<Task> act = () => _service.CreateLeaveAsync(new LeaveRequestSaveDto
        {
            DriverId = d.Id, StartDateUtc = DateTime.UtcNow.AddDays(2), EndDateUtc = DateTime.UtcNow.AddDays(4)
        }, default);
        await act.Should().ThrowAsync<InvalidOperationException>().WithMessage("*trùng*");
    }

    [Fact]
    public async Task SwapApproval_ShouldExchangeDriversBetweenShifts()
    {
        var a = NewDriver("A"); var b = NewDriver("B");
        var s1 = new DriverShift { Id = Guid.NewGuid(), TenantId = _tenantId, DriverId = a.Id, DriverName = a.FullName, ShiftStartUtc = DateTime.UtcNow, ShiftEndUtc = DateTime.UtcNow.AddHours(8) };
        var s2 = new DriverShift { Id = Guid.NewGuid(), TenantId = _tenantId, DriverId = b.Id, DriverName = b.FullName, ShiftStartUtc = DateTime.UtcNow.AddDays(1), ShiftEndUtc = DateTime.UtcNow.AddDays(1).AddHours(8) };
        _context.DriverShifts.AddRange(s1, s2);
        await _context.SaveChangesAsync();

        var swap = await _service.CreateSwapAsync(new ShiftSwapSaveDto { FromShiftId = s1.Id, ToShiftId = s2.Id, Reason = "Ca đêm" }, default);
        await _service.DecideSwapAsync(swap.Id, "Approved", "manager");

        (await _context.DriverShifts.FindAsync(s1.Id))!.DriverId.Should().Be(b.Id);
        (await _context.DriverShifts.FindAsync(s2.Id))!.DriverId.Should().Be(a.Id);
    }

    [Fact]
    public async Task PayrollApproval_ShouldDeductDisbursedAdvances()
    {
        var d = NewDriver();
        var advance = new DriverAdvance
        {
            Id = Guid.NewGuid(), TenantId = _tenantId, DriverId = d.Id, DriverName = d.FullName,
            AmountVnd = 2_000_000, SettledAmountVnd = 0, Status = AdvanceStatus.Disbursed
        };
        var payroll = new DriverPayroll
        {
            Id = Guid.NewGuid(), TenantId = _tenantId, DriverId = d.Id, DriverName = d.FullName,
            GrossPayVnd = 10_000_000, DeductionAmountVnd = 0, NetPayVnd = 10_000_000,
            Status = PayrollStatus.Submitted
        };
        _context.DriverAdvances.Add(advance);
        _context.DriverPayrolls.Add(payroll);
        await _context.SaveChangesAsync();

        var result = await _service.ApprovePayrollAsync(payroll.Id, "accountant1");

        result.AdvanceDeductionVnd.Should().Be(2_000_000);
        result.NetPayVnd.Should().Be(8_000_000);
        (await _context.DriverAdvances.FindAsync(advance.Id))!.Status.Should().Be(AdvanceStatus.Settled);
    }

    [Fact]
    public async Task Violation_ShouldPenalizeDriverScore()
    {
        var d = NewDriver();
        await _context.SaveChangesAsync();
        await _service.CreateViolationAsync(new DriverViolationSaveDto
        {
            DriverId = d.Id, Type = 1, Description = "Chạy quá tốc độ", FineAmountVnd = 500_000, Points = 5
        }, default);

        var updated = await _context.Drivers.FindAsync(d.Id);
        updated!.ViolationCount.Should().Be(1);
        updated.PerformanceScore.Should().Be(85);
    }
}
