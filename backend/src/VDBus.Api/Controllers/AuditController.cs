using System;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using VDBus.Application.Common.Interfaces;

namespace VDBus.Api.Controllers;

/// <summary>
/// Nhat ky kiem toan bat bien. Chi ho tro doc.
/// </summary>
[ApiController]
[Route("api/v1/audit")]
[Authorize(Roles = "Admin,Accountant")]
public class AuditController : ControllerBase
{
    private readonly IApplicationDbContext _context;

    public AuditController(IApplicationDbContext context)
    {
        _context = context;
    }

    /// <summary>
    /// Lay danh sach nhat ky kiem toan, co phan trang va loc theo user/hanh dong.
    /// </summary>
    [HttpGet("logs")]
    public async Task<ActionResult<object>> GetLogs(
        [FromQuery] int pageIndex = 1,
        [FromQuery] int pageSize = 50,
        [FromQuery] string? userId = null,
        [FromQuery] string? action = null,
        CancellationToken ct = default)
    {
        var query = _context.AuditLogs.AsNoTracking().AsQueryable();

        if (!string.IsNullOrWhiteSpace(userId))
        {
            var normalizedUser = userId.Trim().ToLowerInvariant();
            query = query.Where(a =>
                a.ChangedByUserId != null && a.ChangedByUserId.ToLower() == normalizedUser);
        }

        if (!string.IsNullOrWhiteSpace(action))
        {
            var normalized = action.Trim().ToLowerInvariant();
            query = query.Where(a => a.Action.ToLower().Contains(normalized));
        }

        var totalCount = await query.CountAsync(ct);

        var page = Math.Max(1, pageIndex);
        var size = Math.Clamp(pageSize, 1, 500);

        var items = await query
            .OrderByDescending(a => a.ChangedAtUtc)
            .ThenByDescending(a => a.Id)
            .Skip((page - 1) * size)
            .Take(size)
            .Select(a => new
            {
                id = a.Id.ToString(),
                occurredAtUtc = a.ChangedAtUtc,
                tenantId = a.TenantId,
                userId = a.ChangedByUserId ?? string.Empty,
                userEmail = string.Empty,
                action = a.Action,
                entityType = a.EntityName,
                entityId = a.EntityId,
                ipAddress = string.Empty,
                userAgent = string.Empty,
                details = a.NewValues ?? string.Empty,
                severity = "info",
            })
            .ToListAsync(ct);

        return Ok(new { items, totalCount });
    }

    /// <summary>Thong ke nhanh theo hanh dong va theo muc do.</summary>
    [HttpGet("summary")]
    public async Task<ActionResult<object>> GetSummary(CancellationToken ct = default)
    {
        var total = await _context.AuditLogs.AsNoTracking().CountAsync(ct);
        var today = await _context.AuditLogs.AsNoTracking()
            .CountAsync(a => a.ChangedAtUtc >= DateTime.UtcNow.Date, ct);

        var byAction = await _context.AuditLogs.AsNoTracking()
            .GroupBy(a => a.Action)
            .Select(g => new { action = g.Key, count = g.Count() })
            .ToListAsync(ct);

        return Ok(new { total, today, byAction });
    }
}
