using System;
using System.Collections.Generic;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using VDBus.Application.DTOs.Accounting;
using VDBus.Application.Services;

namespace VDBus.Api.Controllers;

[ApiController]
[Route("api/v1/accounting")]
[Authorize]
public class AccountingController : ControllerBase
{
    private readonly IAccountingService _service;

    public AccountingController(IAccountingService service) => _service = service;

    [HttpGet("periods")]
    public async Task<ActionResult<IReadOnlyList<AccountingPeriodDto>>> GetPeriods(CancellationToken ct)
        => Ok(await _service.GetPeriodsAsync(ct));

    [HttpPost("periods/ensure")]
    [Authorize(Roles = "Admin,Accountant")]
    public async Task<ActionResult<AccountingPeriodDto>> EnsurePeriod([FromBody] ClosePeriodRequest request, CancellationToken ct)
    {
        try { return Ok(await _service.EnsurePeriodAsync(request.PeriodCode, ct)); }
        catch (ArgumentException ex) { return BadRequest(ex.Message); }
    }

    [HttpPost("periods/close")]
    [Authorize(Roles = "Admin,Accountant")]
    public async Task<ActionResult<AccountingPeriodDto>> ClosePeriod([FromBody] ClosePeriodRequest request, CancellationToken ct)
    {
        try
        {
            var result = await _service.ClosePeriodAsync(request, User.Identity?.Name ?? "system", ct);
            return result == null ? NotFound("Không tìm thấy kỳ kế toán.") : Ok(result);
        }
        catch (InvalidOperationException ex) { return Conflict(ex.Message); }
    }

    [HttpGet("ar-aging")]
    public async Task<ActionResult<ArAgingReportDto>> GetArAging([FromQuery] DateTime? asOf, CancellationToken ct)
        => Ok(await _service.GetArAgingAsync(asOf, ct));

    [HttpGet("journal")]
    public async Task<ActionResult<IReadOnlyList<object>>> GetJournal([FromQuery] string periodCode, CancellationToken ct)
        => Ok(await _service.GetJournalByPeriodAsync(periodCode, ct));

    [HttpGet("journal/{id}")]
    public async Task<ActionResult<object>> GetJournalEntry(Guid id, CancellationToken ct)
    {
        var result = await _service.GetJournalAsync(id, ct);
        return result == null ? NotFound() : Ok(result);
    }

    [HttpPost("journal")]
    [Authorize(Roles = "Admin,Accountant")]
    public async Task<ActionResult<object>> PostJournal([FromQuery] string periodCode, [FromQuery] string description,
        [FromQuery] string debitAccount, [FromQuery] string creditAccount, [FromQuery] decimal amount, CancellationToken ct)
    {
        try
        {
            return Ok(await _service.PostManualJournalAsync(periodCode, description, debitAccount, creditAccount, amount,
                User.Identity?.Name ?? "system", ct));
        }
        catch (ArgumentException ex) { return BadRequest(ex.Message); }
        catch (InvalidOperationException ex) { return Conflict(ex.Message); }
    }
}
