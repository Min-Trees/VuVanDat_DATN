using System;
using System.Collections.Generic;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using VDBus.Application.DTOs.Hr;
using VDBus.Application.Services;

namespace VDBus.Api.Controllers;

[ApiController]
[Route("api/v1/hr")]
[Authorize]
public class HrController : ControllerBase
{
    private readonly IHrService _service;

    public HrController(IHrService service) => _service = service;

    [HttpGet("dashboard")]
    public async Task<ActionResult<HrDashboardDto>> GetDashboard(CancellationToken ct)
        => Ok(await _service.GetDashboardAsync(ct));

    [HttpGet("documents/expiring")]
    public async Task<ActionResult<IReadOnlyList<DriverDocumentDto>>> GetExpiringDocuments(
        [FromQuery] int withinDays = 30, CancellationToken ct = default)
        => Ok(await _service.GetExpiringDocumentsAsync(withinDays, ct));

    [HttpGet("contracts")]
    public async Task<ActionResult<IReadOnlyList<DriverContractDto>>> GetContracts([FromQuery] Guid? driverId, CancellationToken ct)
    {
        var contracts = await _service.GetContractsAsync(driverId, ct);
        return Ok(contracts);
    }

    [HttpPost("contracts")]
    [Authorize(Roles = "Admin,Accountant,Dispatcher")]
    public async Task<ActionResult<DriverContractDto>> CreateContract([FromBody] DriverContractSaveDto request, CancellationToken ct)
    {
        try { return Ok(await _service.CreateContractAsync(request, ct)); }
        catch (KeyNotFoundException ex) { return NotFound(ex.Message); }
        catch (ArgumentException ex) { return BadRequest(ex.Message); }
    }

    [HttpGet("documents")]
    public async Task<ActionResult<IReadOnlyList<DriverDocumentDto>>> GetDocuments([FromQuery] Guid? driverId, CancellationToken ct)
        => Ok(await _service.GetDocumentsAsync(driverId, ct));

    [HttpPost("documents")]
    [Authorize(Roles = "Admin,Accountant,Dispatcher")]
    public async Task<ActionResult<DriverDocumentDto>> AddDocument([FromBody] DriverDocumentSaveDto request, CancellationToken ct)
    {
        try { return Ok(await _service.AddDocumentAsync(request, ct)); }
        catch (KeyNotFoundException ex) { return NotFound(ex.Message); }
    }

    [HttpGet("leaves")]
    public async Task<ActionResult<IReadOnlyList<LeaveRequestDto>>> GetLeaves([FromQuery] Guid? driverId, [FromQuery] string? status, CancellationToken ct)
        => Ok(await _service.GetLeavesAsync(driverId, status, ct));

    [HttpPost("leaves")]
    public async Task<ActionResult<LeaveRequestDto>> CreateLeave([FromBody] LeaveRequestSaveDto request, CancellationToken ct)
    {
        try { return Ok(await _service.CreateLeaveAsync(request, ct)); }
        catch (KeyNotFoundException ex) { return NotFound(ex.Message); }
        catch (ArgumentException ex) { return BadRequest(ex.Message); }
        catch (InvalidOperationException ex) { return Conflict(ex.Message); }
    }

    [HttpPost("leaves/{id}/decide")]
    [Authorize(Roles = "Admin,Accountant,Dispatcher")]
    public async Task<ActionResult<LeaveRequestDto>> DecideLeave(Guid id, [FromQuery] string decision, CancellationToken ct)
    {
        try
        {
            var result = await _service.DecideLeaveAsync(id, decision, User.Identity?.Name ?? "system", ct);
            return result == null ? NotFound() : Ok(result);
        }
        catch (ArgumentException ex) { return BadRequest(ex.Message); }
    }

    [HttpGet("shift-swaps")]
    public async Task<ActionResult<IReadOnlyList<ShiftSwapDto>>> GetSwaps(CancellationToken ct)
        => Ok(await _service.GetSwapsAsync(ct));

    [HttpPost("shift-swaps")]
    public async Task<ActionResult<ShiftSwapDto>> CreateSwap([FromBody] ShiftSwapSaveDto request, CancellationToken ct)
    {
        try { return Ok(await _service.CreateSwapAsync(request, ct)); }
        catch (KeyNotFoundException ex) { return NotFound(ex.Message); }
        catch (ArgumentException ex) { return BadRequest(ex.Message); }
    }

    [HttpPost("shift-swaps/{id}/decide")]
    [Authorize(Roles = "Admin,Accountant,Dispatcher")]
    public async Task<ActionResult<ShiftSwapDto>> DecideSwap(Guid id, [FromQuery] string decision, CancellationToken ct)
    {
        try
        {
            var result = await _service.DecideSwapAsync(id, decision, User.Identity?.Name ?? "system", ct);
            return result == null ? NotFound() : Ok(result);
        }
        catch (ArgumentException ex) { return BadRequest(ex.Message); }
    }

    [HttpPost("payrolls/{id}/approve")]
    [Authorize(Roles = "Admin,Accountant")]
    public async Task<ActionResult<PayrollApproveResultDto>> ApprovePayroll(Guid id, CancellationToken ct)
    {
        try
        {
            var result = await _service.ApprovePayrollAsync(id, User.Identity?.Name ?? "system", ct);
            return result == null ? NotFound() : Ok(result);
        }
        catch (InvalidOperationException ex) { return Conflict(ex.Message); }
    }

    [HttpPost("violations")]
    [Authorize(Roles = "Admin,Dispatcher,Accountant")]
    public async Task<ActionResult<DriverViolationDto>> CreateViolation([FromBody] DriverViolationSaveDto request, CancellationToken ct)
    {
        try { return Ok(await _service.CreateViolationAsync(request, ct)); }
        catch (KeyNotFoundException ex) { return NotFound(ex.Message); }
    }
}
