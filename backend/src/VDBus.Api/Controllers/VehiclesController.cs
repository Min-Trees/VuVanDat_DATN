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
using VDBus.Domain.Enums;

namespace VDBus.Api.Controllers;

[ApiController]
[Route("api/v1/[controller]")]
[Authorize]
public class VehiclesController : ControllerBase
{
    private readonly IApplicationDbContext _context;

    public VehiclesController(IApplicationDbContext context)
    {
        _context = context;
    }

    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<Vehicle>>> GetVehicles([FromQuery] string? status, CancellationToken ct)
    {
        var query = _context.Vehicles.AsNoTracking();
        if (!string.IsNullOrEmpty(status)) query = query.Where(v => v.Status == status);
        return Ok(await query.OrderBy(v => v.LicensePlate).ToListAsync(ct));
    }

    [HttpGet("paged")]
    public async Task<ActionResult<PagedResult<Vehicle>>> GetVehiclesPaged(
        [FromQuery] PagedRequest paging,
        [FromQuery] string? status,
        [FromQuery] VehicleType? type,
        CancellationToken ct)
    {
        var query = _context.Vehicles.AsNoTracking();
        if (!string.IsNullOrWhiteSpace(status)) query = query.Where(v => v.Status == status);
        if (type.HasValue) query = query.Where(v => v.Type == type.Value);

        var list = await query.ToListAsync(ct);
        var norm = VietnameseTextHelper.NormalizeForSearch(paging.Search);
        if (!string.IsNullOrEmpty(norm))
        {
            list = list.Where(v =>
                VietnameseTextHelper.ContainsIgnoreDiacritics(v.LicensePlate, norm) ||
                VietnameseTextHelper.ContainsIgnoreDiacritics(v.MakeModel, norm))
                .ToList();
        }

        var sorters = new Dictionary<string, Func<Vehicle, object?>>(StringComparer.OrdinalIgnoreCase)
        {
            ["licensePlate"] = v => v.LicensePlate,
            ["makeModel"] = v => v.MakeModel,
            ["type"] = v => (int)v.Type,
            ["maxPayloadKg"] = v => v.MaxPayloadKg,
            ["cargoVolumeCbm"] = v => v.CargoVolumeCbm,
            ["fuelConsumptionLitrePer100Km"] = v => v.FuelConsumptionLitrePer100Km,
            ["status"] = v => v.Status,
            ["createdAtUtc"] = v => v.CreatedAtUtc
        };
        return Ok(VietnameseTextHelper.SortAndPage(list, paging, sorters, "licensePlate:asc"));
    }

    [HttpGet("{id}")]
    public async Task<ActionResult<Vehicle>> GetVehicleById(Guid id, CancellationToken ct)
    {
        var vehicle = await _context.Vehicles.FirstOrDefaultAsync(v => v.Id == id, ct);
        if (vehicle == null) return NotFound("Không tìm thấy thông tin phương tiện.");
        return Ok(vehicle);
    }

    [HttpPost]
    [Authorize(Roles = "Admin,Dispatcher,FleetManager")]
    public async Task<ActionResult<Vehicle>> CreateVehicle([FromBody] Vehicle vehicle, CancellationToken ct)
    {
        var err = await ValidateVehicleAsync(vehicle, null, ct);
        if (err != null) return BadRequest(new { success = false, message = err });

        vehicle.LicensePlate = vehicle.LicensePlate.Trim().ToUpperInvariant();
        _context.Vehicles.Add(vehicle);
        await _context.SaveChangesAsync(ct);
        return CreatedAtAction(nameof(GetVehicleById), new { id = vehicle.Id }, vehicle);
    }

    [HttpPut("{id}")]
    [Authorize(Roles = "Admin,Dispatcher,FleetManager")]
    public async Task<ActionResult<Vehicle>> UpdateVehicle(Guid id, [FromBody] Vehicle update, CancellationToken ct)
    {
        var existing = await _context.Vehicles.FirstOrDefaultAsync(v => v.Id == id, ct);
        if (existing == null) return NotFound("Không tìm thấy thông tin phương tiện.");

        var conflict = CrudHelpers.CheckConcurrency(existing, Request, update.Version);
        if (conflict != null) return conflict;

        var err = await ValidateVehicleAsync(update, id, ct);
        if (err != null) return BadRequest(new { success = false, message = err });

        existing.LicensePlate = update.LicensePlate.Trim().ToUpperInvariant();
        existing.Type = update.Type;
        existing.MakeModel = update.MakeModel;
        existing.MaxPayloadKg = update.MaxPayloadKg;
        existing.CargoVolumeCbm = update.CargoVolumeCbm;
        existing.LengthMm = update.LengthMm;
        existing.WidthMm = update.WidthMm;
        existing.HeightMm = update.HeightMm;
        existing.AxleCount = update.AxleCount;
        existing.FuelConsumptionLitrePer100Km = update.FuelConsumptionLitrePer100Km;
        existing.Status = update.Status;

        await _context.SaveChangesAsync(ct);
        return Ok(existing);
    }

    [HttpDelete("{id}")]
    [Authorize(Roles = "Admin,FleetManager")]
    public async Task<IActionResult> SoftDeleteVehicle(Guid id, CancellationToken ct)
    {
        var vehicle = await _context.Vehicles.FirstOrDefaultAsync(v => v.Id == id, ct);
        if (vehicle == null) return NotFound("Không tìm thấy thông tin phương tiện.");

        var activeTrip = await _context.Trips.FirstOrDefaultAsync(
            t => t.VehicleId == id && (t.Status == TripStatus.Scheduled || t.Status == TripStatus.InProgress), ct);
        if (activeTrip != null)
            return Conflict(new { success = false, message = $"Không thể xóa xe {vehicle.LicensePlate} vì đang gắn với chuyến {activeTrip.TripCode}." });

        CrudHelpers.SoftDelete(vehicle, User);
        await _context.SaveChangesAsync(ct);
        return Ok(new { success = true, message = $"Đã xóa mềm xe {vehicle.LicensePlate}." });
    }

    [HttpPost("{id}/restore")]
    [Authorize(Roles = "Admin,FleetManager")]
    public async Task<IActionResult> RestoreVehicle(Guid id, CancellationToken ct)
    {
        var vehicle = await _context.Vehicles.IgnoreQueryFilters().FirstOrDefaultAsync(v => v.Id == id && v.IsDeleted, ct);
        if (vehicle == null) return NotFound("Không tìm thấy xe đã xóa.");
        CrudHelpers.Restore(vehicle);
        await _context.SaveChangesAsync(ct);
        return Ok(new { success = true, vehicle });
    }

    [HttpPost("bulk-delete")]
    [Authorize(Roles = "Admin,FleetManager")]
    public async Task<IActionResult> BulkSoftDeleteVehicles([FromBody] BulkIdsRequest req, CancellationToken ct)
    {
        var vehicles = await _context.Vehicles.Where(v => req.Ids.Contains(v.Id)).ToListAsync(ct);
        foreach (var v in vehicles)
        {
            var activeTrip = await _context.Trips.FirstOrDefaultAsync(
                t => t.VehicleId == v.Id && (t.Status == TripStatus.Scheduled || t.Status == TripStatus.InProgress), ct);
            if (activeTrip != null)
                return Conflict(new { success = false, message = $"Xe {v.LicensePlate} đang chạy chuyến {activeTrip.TripCode}, không thể xóa." });
            CrudHelpers.SoftDelete(v, User);
        }
        await _context.SaveChangesAsync(ct);
        return Ok(new { success = true, deletedCount = vehicles.Count });
    }

    [HttpPost("import")]
    [Authorize(Roles = "Admin,FleetManager")]
    public async Task<IActionResult> ImportVehicles([FromBody] List<Vehicle> rows, [FromQuery] bool dryRun = false, CancellationToken ct = default)
    {
        var errors = new List<object>();
        var valid = new List<Vehicle>();
        for (int i = 0; i < rows.Count; i++)
        {
            var err = await ValidateVehicleAsync(rows[i], null, ct);
            if (err != null) { errors.Add(new { rowIndex = i + 1, licensePlate = rows[i].LicensePlate, error = err }); continue; }
            rows[i].LicensePlate = rows[i].LicensePlate.Trim().ToUpperInvariant();
            valid.Add(rows[i]);
        }
        if (!dryRun && valid.Count > 0 && errors.Count == 0)
        {
            _context.Vehicles.AddRange(valid);
            await _context.SaveChangesAsync(ct);
        }
        return Ok(new { dryRun, totalRows = rows.Count, validCount = valid.Count, errorCount = errors.Count, errors });
    }

    private async Task<string?> ValidateVehicleAsync(Vehicle v, Guid? excludeId, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(v.LicensePlate)) return "Biển số xe là bắt buộc.";
        if (v.MaxPayloadKg <= 0) return "Tải trọng tối đa phải lớn hơn 0 kg.";
        if (v.AxleCount <= 0) return "Số trục xe phải lớn hơn 0.";
        var plate = v.LicensePlate.Trim().ToUpperInvariant();
        var dup = await _context.Vehicles.AnyAsync(x => x.LicensePlate == plate && (!excludeId.HasValue || x.Id != excludeId.Value), ct);
        if (dup) return $"Biển số xe '{plate}' đã tồn tại trong đội xe.";
        return null;
    }
}
