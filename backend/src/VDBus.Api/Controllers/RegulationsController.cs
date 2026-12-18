using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using VDBus.Api.Helpers;
using VDBus.Application.Common.Helpers;
using VDBus.Application.Common.Interfaces;
using VDBus.Application.Common.Models;
using VDBus.Domain.Entities;

namespace VDBus.Api.Controllers;

[ApiController]
[Route("api/v1/[controller]")]
[Authorize]
public class RegulationsController : ControllerBase
{
    private readonly IApplicationDbContext _context;

    public RegulationsController(IApplicationDbContext context)
    {
        _context = context;
    }

    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<RegulationRule>>> GetRules(CancellationToken ct)
    {
        return Ok(await _context.RegulationRules.AsNoTracking().OrderBy(r => r.ProvinceCode).ToListAsync(ct));
    }

    [HttpGet("paged")]
    public async Task<ActionResult<PagedResult<RegulationRule>>> GetRulesPaged(
        [FromQuery] PagedRequest paging,
        [FromQuery] string? provinceCode,
        [FromQuery] bool? isActive,
        CancellationToken ct)
    {
        var query = _context.RegulationRules.AsNoTracking();
        if (!string.IsNullOrWhiteSpace(provinceCode)) query = query.Where(r => r.ProvinceCode == provinceCode);
        if (isActive.HasValue) query = query.Where(r => r.IsActive == isActive.Value);

        var list = await query.ToListAsync(ct);
        var norm = VietnameseTextHelper.NormalizeForSearch(paging.Search);
        if (!string.IsNullOrEmpty(norm))
        {
            list = list.Where(r =>
                VietnameseTextHelper.ContainsIgnoreDiacritics(r.ProvinceCode, norm) ||
                VietnameseTextHelper.ContainsIgnoreDiacritics(r.RouteName, norm) ||
                VietnameseTextHelper.ContainsIgnoreDiacritics(r.VehicleType, norm) ||
                VietnameseTextHelper.ContainsIgnoreDiacritics(r.SourceReference, norm))
                .ToList();
        }

        var sorters = new Dictionary<string, Func<RegulationRule, object?>>(StringComparer.OrdinalIgnoreCase)
        {
            ["provinceCode"] = r => r.ProvinceCode,
            ["routeName"] = r => r.RouteName,
            ["maxWeightTons"] = r => r.MaxWeightTons,
            ["estimatedFineVnd"] = r => r.EstimatedFineVnd,
            ["isActive"] = r => r.IsActive,
            ["createdAtUtc"] = r => r.CreatedAtUtc
        };
        return Ok(VietnameseTextHelper.SortAndPage(list, paging, sorters, "provinceCode:asc"));
    }

    [HttpPost]
    [Authorize(Roles = "Admin,Dispatcher")]
    public async Task<ActionResult<RegulationRule>> CreateRule([FromBody] RegulationRule rule, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(rule.ProvinceCode) || string.IsNullOrWhiteSpace(rule.RouteName))
            return BadRequest(new { success = false, message = "Mã tỉnh và tên tuyến đường là bắt buộc." });

        if (string.IsNullOrWhiteSpace(rule.LegalNote))
            rule.LegalNote = "Cần chuyên gia pháp lý xác nhận trước khi áp dụng chính thức";

        _context.RegulationRules.Add(rule);
        await _context.SaveChangesAsync(ct);
        return CreatedAtAction(nameof(GetRules), new { id = rule.Id }, rule);
    }

    [HttpPut("{id}")]
    [Authorize(Roles = "Admin,Dispatcher")]
    public async Task<ActionResult<RegulationRule>> UpdateRule(Guid id, [FromBody] RegulationRule update, CancellationToken ct)
    {
        var existing = await _context.RegulationRules.FirstOrDefaultAsync(r => r.Id == id, ct);
        if (existing == null) return NotFound("Không tìm thấy quy định.");

        var conflict = CrudHelpers.CheckConcurrency(existing, Request, update.Version);
        if (conflict != null) return conflict;

        existing.ProvinceCode = update.ProvinceCode.Trim();
        existing.RouteName = update.RouteName.Trim();
        existing.VehicleType = update.VehicleType.Trim();
        existing.StartTime = update.StartTime;
        existing.EndTime = update.EndTime;
        existing.MaxWeightTons = update.MaxWeightTons;
        existing.EstimatedFineVnd = update.EstimatedFineVnd;
        existing.SourceReference = update.SourceReference;
        existing.IsActive = update.IsActive;

        await _context.SaveChangesAsync(ct);
        return Ok(existing);
    }

    [HttpDelete("{id}")]
    [Authorize(Roles = "Admin,Dispatcher")]
    public async Task<IActionResult> SoftDeleteRule(Guid id, CancellationToken ct)
    {
        var existing = await _context.RegulationRules.FirstOrDefaultAsync(r => r.Id == id, ct);
        if (existing == null) return NotFound("Không tìm thấy quy định.");
        CrudHelpers.SoftDelete(existing, User);
        await _context.SaveChangesAsync(ct);
        return Ok(new { success = true });
    }

    [HttpPost("{id}/restore")]
    [Authorize(Roles = "Admin,Dispatcher")]
    public async Task<IActionResult> RestoreRule(Guid id, CancellationToken ct)
    {
        var existing = await _context.RegulationRules.IgnoreQueryFilters().FirstOrDefaultAsync(r => r.Id == id && r.IsDeleted, ct);
        if (existing == null) return NotFound("Không tìm thấy quy định đã xóa.");
        CrudHelpers.Restore(existing);
        await _context.SaveChangesAsync(ct);
        return Ok(new { success = true, rule = existing });
    }
}
