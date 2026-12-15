using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using VDBus.Application.Common.Interfaces;
using VDBus.Domain.Entities;
using VDBus.Domain.Enums;

namespace VDBus.Api.Controllers;

/// <summary>
/// Doi xe & tai san nang cao: ho so phuong tien, canh bao het han, ro-mooc,
/// lop xe, lenh sua chua, kho phu tung, checklist, quan ly tai san, xe thue,
/// lich kha dung.
/// </summary>
[ApiController]
[Route("api/v1/fleet")]
[Authorize]
public class FleetController : ControllerBase
{
    private readonly IApplicationDbContext _context;

    public FleetController(IApplicationDbContext context)
    {
        _context = context;
    }

    // ======================= Ho so phuong tien =======================

    [HttpGet("documents")]
    public async Task<ActionResult<IReadOnlyList<AssetDocument>>> GetDocuments(Guid? vehicleId, CancellationToken ct)
    {
        var query = _context.AssetDocuments.AsNoTracking().AsQueryable();
        if (vehicleId.HasValue) query = query.Where(d => d.VehicleId == vehicleId.Value);
        var list = await query.OrderBy(d => d.ExpiryDate).ToListAsync(ct);
        return Ok(list);
    }

    [HttpPost("documents")]
    [Authorize(Roles = "Admin,FleetManager")]
    public async Task<ActionResult<AssetDocument>> CreateDocument([FromBody] AssetDocument document, CancellationToken ct)
    {
        _context.AssetDocuments.Add(document);
        await _context.SaveChangesAsync(ct);
        return Ok(document);
    }

    /// <summary>Danh sach tai lieu sap het han (trong 30 ngay toi).</summary>
    [HttpGet("documents/expiring")]
    public async Task<ActionResult<IReadOnlyList<AssetDocument>>> GetExpiringDocuments([FromQuery] int days = 30, CancellationToken ct = default)
    {
        var threshold = DateTime.UtcNow.AddDays(days);
        var list = await _context.AssetDocuments
            .AsNoTracking()
            .Where(d => d.ExpiryDate <= threshold)
            .OrderBy(d => d.ExpiryDate)
            .ToListAsync(ct);
        return Ok(list);
    }

    // ======================= Ro-mooc =======================

    [HttpGet("trailers")]
    public async Task<ActionResult<IReadOnlyList<TrailerUnit>>> GetTrailers(CancellationToken ct)
    {
        var list = await _context.TrailerUnits
            .AsNoTracking()
            .OrderBy(t => t.LicensePlate)
            .ToListAsync(ct);
        return Ok(list);
    }

    [HttpPost("trailers")]
    [Authorize(Roles = "Admin,FleetManager")]
    public async Task<ActionResult<TrailerUnit>> CreateTrailer([FromBody] TrailerUnit trailer, CancellationToken ct)
    {
        _context.TrailerUnits.Add(trailer);
        await _context.SaveChangesAsync(ct);
        return Ok(trailer);
    }

    /// <summary>Ghep/noi dau keo - ro-mooc.</summary>
    [HttpPost("trailers/{id}/couple")]
    [Authorize(Roles = "Admin,FleetManager,Dispatcher")]
    public async Task<ActionResult<TrailerUnit>> CoupleTrailer(Guid id, [FromBody] Guid tractorVehicleId, CancellationToken ct)
    {
        var trailer = await _context.TrailerUnits.FirstOrDefaultAsync(t => t.Id == id, ct);
        if (trailer == null) return NotFound("Không tìm thấy rơ-moóc.");
        trailer.TractorVehicleId = tractorVehicleId;
        trailer.CoupledAtUtc = DateTime.UtcNow;
        trailer.DecoupledAtUtc = null;
        await _context.SaveChangesAsync(ct);
        return Ok(trailer);
    }

    [HttpPost("trailers/{id}/decouple")]
    [Authorize(Roles = "Admin,FleetManager,Dispatcher")]
    public async Task<ActionResult<TrailerUnit>> DecoupleTrailer(Guid id, CancellationToken ct)
    {
        var trailer = await _context.TrailerUnits.FirstOrDefaultAsync(t => t.Id == id, ct);
        if (trailer == null) return NotFound("Không tìm thấy rơ-moóc.");
        trailer.TractorVehicleId = null;
        trailer.DecoupledAtUtc = DateTime.UtcNow;
        await _context.SaveChangesAsync(ct);
        return Ok(trailer);
    }

    // ======================= Lop xe =======================

    [HttpGet("tires")]
    public async Task<ActionResult<IReadOnlyList<TireRecord>>> GetTires(Guid? vehicleId, CancellationToken ct)
    {
        var query = _context.TireRecords.AsNoTracking().AsQueryable();
        if (vehicleId.HasValue) query = query.Where(t => t.VehicleId == vehicleId.Value);
        var list = await query.OrderBy(t => t.AxlePosition).ToListAsync(ct);
        return Ok(list);
    }

    [HttpPost("tires")]
    [Authorize(Roles = "Admin,FleetManager")]
    public async Task<ActionResult<TireRecord>> CreateTire([FromBody] TireRecord tire, CancellationToken ct)
    {
        tire.NeedsReplacement = tire.TreadDepthMm <= tire.MinTreadDepthMm;
        _context.TireRecords.Add(tire);
        await _context.SaveChangesAsync(ct);
        return Ok(tire);
    }

    /// <summary>Danh sach lop can thay.</summary>
    [HttpGet("tires/needs-replacement")]
    public async Task<ActionResult<IReadOnlyList<TireRecord>>> GetTiresNeedingReplacement(CancellationToken ct)
    {
        var list = await _context.TireRecords
            .AsNoTracking()
            .Where(t => t.NeedsReplacement || t.TreadDepthMm <= t.MinTreadDepthMm)
            .ToListAsync(ct);
        return Ok(list);
    }

    // ======================= Phu tung =======================

    [HttpGet("spare-parts")]
    public async Task<ActionResult<IReadOnlyList<SparePart>>> GetSpareParts(CancellationToken ct)
    {
        var list = await _context.SpareParts
            .AsNoTracking()
            .OrderBy(p => p.Name)
            .ToListAsync(ct);
        return Ok(list);
    }

    [HttpPost("spare-parts")]
    [Authorize(Roles = "Admin,FleetManager")]
    public async Task<ActionResult<SparePart>> CreateSparePart([FromBody] SparePart part, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(part.PartCode))
            part.PartCode = $"PT-{Guid.NewGuid().ToString("N")[..8].ToUpperInvariant()}";
        part.Status = part.QuantityInStock <= 0
            ? SparePartStatus.OutOfStock
            : part.QuantityInStock < part.MinimumStockLevel
                ? SparePartStatus.LowStock
                : SparePartStatus.InStock;
        _context.SpareParts.Add(part);
        await _context.SaveChangesAsync(ct);
        return Ok(part);
    }

    [HttpPut("spare-parts/{id}/stock")]
    [Authorize(Roles = "Admin,FleetManager")]
    public async Task<ActionResult<SparePart>> AdjustStock(Guid id, [FromBody] int delta, CancellationToken ct)
    {
        var part = await _context.SpareParts.FirstOrDefaultAsync(p => p.Id == id, ct);
        if (part == null) return NotFound("Không tìm thấy phụ tùng.");
        part.QuantityInStock = Math.Max(0, part.QuantityInStock + delta);
        part.Status = part.QuantityInStock <= 0
            ? SparePartStatus.OutOfStock
            : part.QuantityInStock < part.MinimumStockLevel
                ? SparePartStatus.LowStock
                : SparePartStatus.InStock;
        await _context.SaveChangesAsync(ct);
        return Ok(part);
    }

    // ======================= Checklist =======================

    [HttpGet("checklists")]
    public async Task<ActionResult<IReadOnlyList<VehicleChecklist>>> GetChecklists(Guid? vehicleId, CancellationToken ct)
    {
        var query = _context.VehicleChecklists.AsNoTracking().AsQueryable();
        if (vehicleId.HasValue) query = query.Where(c => c.VehicleId == vehicleId.Value);
        var list = await query.OrderByDescending(c => c.CreatedAtUtc).ToListAsync(ct);
        return Ok(list);
    }

    /// <summary>Tao checklist mac dinh cho phuong tien.</summary>
    [HttpPost("checklists")]
    [Authorize(Roles = "Admin,FleetManager,Driver")]
    public async Task<ActionResult<VehicleChecklist>> CreateChecklist([FromBody] VehicleChecklist checklist, CancellationToken ct)
    {
        checklist.TotalItems = 0;
        checklist.PassedItems = 0;
        checklist.FailedItems = 0;
        checklist.CompletionPercent = 0;
        checklist.Status = ChecklistStatus.NotStarted;
        checklist.StartedAtUtc = DateTime.UtcNow;
        _context.VehicleChecklists.Add(checklist);
        await _context.SaveChangesAsync(ct);
        return Ok(checklist);
    }

    [HttpGet("checklists/{id}/items")]
    public async Task<ActionResult<IReadOnlyList<ChecklistItem>>> GetChecklistItems(Guid id, CancellationToken ct)
    {
        var list = await _context.ChecklistItems
            .AsNoTracking()
            .Where(i => i.ChecklistId == id)
            .ToListAsync(ct);
        return Ok(list);
    }

    [HttpPost("checklists/{id}/items")]
    [Authorize(Roles = "Admin,FleetManager,Driver")]
    public async Task<ActionResult<ChecklistItem>> AddChecklistItem(Guid id, [FromBody] ChecklistItem item, CancellationToken ct)
    {
        var checklist = await _context.VehicleChecklists.FirstOrDefaultAsync(c => c.Id == id, ct);
        if (checklist == null) return NotFound("Không tìm thấy checklist.");
        item.ChecklistId = id;
        checklist.TotalItems++;
        _context.ChecklistItems.Add(item);
        await _context.SaveChangesAsync(ct);
        return Ok(item);
    }

    [HttpPut("checklists/{id}/items/{itemId}")]
    [Authorize(Roles = "Admin,FleetManager,Driver")]
    public async Task<ActionResult<VehicleChecklist>> UpdateChecklistItem(Guid id, Guid itemId, [FromBody] bool isPassed, CancellationToken ct)
    {
        var checklist = await _context.VehicleChecklists.FirstOrDefaultAsync(c => c.Id == id, ct);
        if (checklist == null) return NotFound("Không tìm thấy checklist.");
        var item = await _context.ChecklistItems.FirstOrDefaultAsync(i => i.Id == itemId && i.ChecklistId == id, ct);
        if (item == null) return NotFound("Không tìm thấy mục kiểm tra.");

        item.IsPassed = isPassed;
        checklist.PassedItems = await _context.ChecklistItems.CountAsync(i => i.ChecklistId == id && i.IsPassed, ct);
        checklist.FailedItems = checklist.TotalItems - checklist.PassedItems;
        checklist.CompletionPercent = checklist.TotalItems > 0
            ? (decimal)checklist.PassedItems / checklist.TotalItems * 100m
            : 0;
        await _context.SaveChangesAsync(ct);
        return Ok(checklist);
    }

    [HttpPut("checklists/{id}/complete")]
    [Authorize(Roles = "Admin,FleetManager,Driver")]
    public async Task<ActionResult<VehicleChecklist>> CompleteChecklist(Guid id, [FromBody] string driverSignatureHash, CancellationToken ct)
    {
        var checklist = await _context.VehicleChecklists.FirstOrDefaultAsync(c => c.Id == id, ct);
        if (checklist == null) return NotFound("Không tìm thấy checklist.");
        checklist.CompletedAtUtc = DateTime.UtcNow;
        checklist.DriverSignatureHash = driverSignatureHash;
        checklist.Status = checklist.FailedItems > 0 ? ChecklistStatus.Failed : ChecklistStatus.Passed;
        await _context.SaveChangesAsync(ct);
        return Ok(checklist);
    }

    // ======================= Tai san / khau hao =======================

    [HttpGet("assets")]
    public async Task<ActionResult<IReadOnlyList<AssetDepreciation>>> GetAssets(CancellationToken ct)
    {
        var list = await _context.AssetDepreciations
            .AsNoTracking()
            .OrderBy(a => a.CreatedAtUtc)
            .ToListAsync(ct);
        return Ok(list);
    }

    [HttpPost("assets")]
    [Authorize(Roles = "Admin,Accountant")]
    public async Task<ActionResult<AssetDepreciation>> CreateAsset([FromBody] AssetDepreciation asset, CancellationToken ct)
    {
        CalculateDepreciation(asset);
        _context.AssetDepreciations.Add(asset);
        await _context.SaveChangesAsync(ct);
        return Ok(asset);
    }

    /// <summary>Tinh lai khau hao cho mot tai san.</summary>
    [HttpPost("assets/{id}/recalculate")]
    [Authorize(Roles = "Admin,Accountant")]
    public async Task<ActionResult<AssetDepreciation>> RecalculateAsset(Guid id, CancellationToken ct)
    {
        var asset = await _context.AssetDepreciations.FirstOrDefaultAsync(a => a.Id == id, ct);
        if (asset == null) return NotFound("Không tìm thấy tài sản.");
        CalculateDepreciation(asset);
        asset.LastCalculatedAtUtc = DateTime.UtcNow;
        await _context.SaveChangesAsync(ct);
        return Ok(asset);
    }

    private static void CalculateDepreciation(AssetDepreciation asset)
    {
        if (asset.UsefulLifeMonths <= 0) return;
        var monthsElapsed = (DateTime.UtcNow - asset.PurchaseDateUtc).Days / 30;
        if (monthsElapsed < 0) monthsElapsed = 0;
        if (monthsElapsed > asset.UsefulLifeMonths) monthsElapsed = asset.UsefulLifeMonths;

        asset.AnnualDepreciationVnd = (asset.PurchasePriceVnd - asset.ResidualValueVnd) / (asset.UsefulLifeMonths / 12m);
        asset.AccumulatedDepreciationVnd = asset.AnnualDepreciationVnd * (monthsElapsed / 12m);
        asset.BookValueVnd = asset.PurchasePriceVnd - asset.AccumulatedDepreciationVnd;
        if (asset.BookValueVnd < asset.ResidualValueVnd) asset.BookValueVnd = asset.ResidualValueVnd;
    }

    // ======================= Xe thue =======================

    [HttpGet("leased-vehicles")]
    public async Task<ActionResult<IReadOnlyList<LeasedVehicle>>> GetLeasedVehicles(CancellationToken ct)
    {
        var list = await _context.LeasedVehicles
            .AsNoTracking()
            .OrderBy(v => v.ContractEndUtc)
            .ToListAsync(ct);
        return Ok(list);
    }

    [HttpPost("leased-vehicles")]
    [Authorize(Roles = "Admin,Accountant,FleetManager")]
    public async Task<ActionResult<LeasedVehicle>> CreateLease([FromBody] LeasedVehicle lease, CancellationToken ct)
    {
        _context.LeasedVehicles.Add(lease);
        await _context.SaveChangesAsync(ct);
        return Ok(lease);
    }

    // ======================= Lich kha dung =======================

    [HttpGet("availability")]
    public async Task<ActionResult<IReadOnlyList<VehicleAvailabilitySchedule>>> GetAvailability(CancellationToken ct)
    {
        var list = await _context.VehicleAvailabilitySchedules
            .AsNoTracking()
            .OrderBy(s => s.AvailableFromUtc)
            .ToListAsync(ct);
        return Ok(list);
    }

    [HttpPost("availability")]
    [Authorize(Roles = "Admin,Dispatcher,FleetManager")]
    public async Task<ActionResult<VehicleAvailabilitySchedule>> SetAvailability([FromBody] VehicleAvailabilitySchedule schedule, CancellationToken ct)
    {
        _context.VehicleAvailabilitySchedules.Add(schedule);
        await _context.SaveChangesAsync(ct);
        return Ok(schedule);
    }

    /// <summary>Tong hop trang thai kha dung cua toan bo doi xe.</summary>
    [HttpGet("availability/summary")]
    public async Task<ActionResult<object>> GetAvailabilitySummary(CancellationToken ct)
    {
        var schedules = await _context.VehicleAvailabilitySchedules.AsNoTracking().ToListAsync(ct);
        return Ok(new
        {
            running = schedules.Count(s => s.Status == VehicleAvailability.Running),
            idle = schedules.Count(s => s.Status == VehicleAvailability.Idle),
            maintenance = schedules.Count(s => s.Status == VehicleAvailability.Maintenance),
            loading = schedules.Count(s => s.Status == VehicleAvailability.Loading),
            unloading = schedules.Count(s => s.Status == VehicleAvailability.Unloading),
            total = schedules.Count,
        });
    }
}
