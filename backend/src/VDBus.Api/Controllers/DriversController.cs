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
public class DriversController : ControllerBase
{
    private readonly IApplicationDbContext _context;

    public DriversController(IApplicationDbContext context)
    {
        _context = context;
    }

    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<Driver>>> GetDrivers([FromQuery] string? status, CancellationToken ct)
    {
        var query = _context.Drivers.Include(d => d.AssignedVehicle).AsNoTracking();
        if (!string.IsNullOrEmpty(status)) query = query.Where(d => d.Status == status);
        return Ok(await query.OrderBy(d => d.FullName).ToListAsync(ct));
    }

    [HttpGet("paged")]
    public async Task<ActionResult<PagedResult<Driver>>> GetDriversPaged(
        [FromQuery] PagedRequest paging,
        [FromQuery] string? status,
        [FromQuery] string? licenseClass,
        CancellationToken ct)
    {
        var query = _context.Drivers.Include(d => d.AssignedVehicle).AsNoTracking();
        if (!string.IsNullOrWhiteSpace(status)) query = query.Where(d => d.Status == status);
        if (!string.IsNullOrWhiteSpace(licenseClass)) query = query.Where(d => d.LicenseClass == licenseClass);

        var list = await query.ToListAsync(ct);
        var norm = VietnameseTextHelper.NormalizeForSearch(paging.Search);
        if (!string.IsNullOrEmpty(norm))
        {
            list = list.Where(d =>
                VietnameseTextHelper.ContainsIgnoreDiacritics(d.FullName, norm) ||
                VietnameseTextHelper.ContainsIgnoreDiacritics(d.PhoneNumber, norm) ||
                VietnameseTextHelper.ContainsIgnoreDiacritics(d.Email, norm) ||
                VietnameseTextHelper.ContainsIgnoreDiacritics(d.LicenseNumber, norm))
                .ToList();
        }

        var sorters = new Dictionary<string, Func<Driver, object?>>(StringComparer.OrdinalIgnoreCase)
        {
            ["fullName"] = d => d.FullName,
            ["phoneNumber"] = d => d.PhoneNumber,
            ["licenseClass"] = d => d.LicenseClass,
            ["licenseExpiryDate"] = d => d.LicenseExpiryDate,
            ["status"] = d => d.Status,
            ["createdAtUtc"] = d => d.CreatedAtUtc
        };
        return Ok(VietnameseTextHelper.SortAndPage(list, paging, sorters, "fullName:asc"));
    }

    [HttpGet("{id}")]
    public async Task<ActionResult<Driver>> GetDriverById(Guid id, CancellationToken ct)
    {
        var driver = await _context.Drivers.Include(d => d.AssignedVehicle).FirstOrDefaultAsync(d => d.Id == id, ct);
        if (driver == null) return NotFound("Không tìm thấy thông tin tài xế.");
        return Ok(driver);
    }

    [HttpPost]
    [Authorize(Roles = "Admin,Dispatcher,FleetManager")]
    public async Task<ActionResult<Driver>> CreateDriver([FromBody] Driver driver, CancellationToken ct)
    {
        var err = await ValidateDriverAsync(driver, null, ct);
        if (err != null) return BadRequest(new { success = false, message = err });

        _context.Drivers.Add(driver);
        await _context.SaveChangesAsync(ct);
        return CreatedAtAction(nameof(GetDriverById), new { id = driver.Id }, driver);
    }

    [HttpPut("{id}")]
    [Authorize(Roles = "Admin,Dispatcher,FleetManager")]
    public async Task<ActionResult<Driver>> UpdateDriver(Guid id, [FromBody] Driver update, CancellationToken ct)
    {
        var existing = await _context.Drivers.FirstOrDefaultAsync(d => d.Id == id, ct);
        if (existing == null) return NotFound("Không tìm thấy thông tin tài xế.");

        var conflict = CrudHelpers.CheckConcurrency(existing, Request, update.Version);
        if (conflict != null) return conflict;

        var err = await ValidateDriverAsync(update, id, ct);
        if (err != null) return BadRequest(new { success = false, message = err });

        existing.FullName = update.FullName.Trim();
        existing.PhoneNumber = update.PhoneNumber.Trim();
        existing.Email = update.Email.Trim();
        existing.LicenseNumber = update.LicenseNumber.Trim();
        existing.LicenseClass = update.LicenseClass.Trim();
        existing.LicenseExpiryDate = update.LicenseExpiryDate;
        existing.Status = update.Status;
        existing.AssignedVehicleId = update.AssignedVehicleId;

        await _context.SaveChangesAsync(ct);
        return Ok(existing);
    }

    [HttpDelete("{id}")]
    [Authorize(Roles = "Admin,FleetManager")]
    public async Task<IActionResult> SoftDeleteDriver(Guid id, CancellationToken ct)
    {
        var driver = await _context.Drivers.FirstOrDefaultAsync(d => d.Id == id, ct);
        if (driver == null) return NotFound("Không tìm thấy thông tin tài xế.");

        var activeTrip = await _context.Trips.FirstOrDefaultAsync(
            t => t.DriverId == id && (t.Status == TripStatus.Scheduled || t.Status == TripStatus.InProgress), ct);
        if (activeTrip != null)
            return Conflict(new { success = false, message = $"Không thể xóa tài xế {driver.FullName} vì đang phụ trách chuyến {activeTrip.TripCode}." });

        CrudHelpers.SoftDelete(driver, User);
        await _context.SaveChangesAsync(ct);
        return Ok(new { success = true, message = $"Đã xóa mềm tài xế {driver.FullName}." });
    }

    [HttpPost("{id}/restore")]
    [Authorize(Roles = "Admin,FleetManager")]
    public async Task<IActionResult> RestoreDriver(Guid id, CancellationToken ct)
    {
        var driver = await _context.Drivers.IgnoreQueryFilters().FirstOrDefaultAsync(d => d.Id == id && d.IsDeleted, ct);
        if (driver == null) return NotFound("Không tìm thấy tài xế đã xóa.");
        CrudHelpers.Restore(driver);
        await _context.SaveChangesAsync(ct);
        return Ok(new { success = true, driver });
    }

    [HttpPost("bulk-delete")]
    [Authorize(Roles = "Admin,FleetManager")]
    public async Task<IActionResult> BulkSoftDeleteDrivers([FromBody] BulkIdsRequest req, CancellationToken ct)
    {
        var drivers = await _context.Drivers.Where(d => req.Ids.Contains(d.Id)).ToListAsync(ct);
        foreach (var d in drivers)
        {
            var activeTrip = await _context.Trips.FirstOrDefaultAsync(
                t => t.DriverId == d.Id && (t.Status == TripStatus.Scheduled || t.Status == TripStatus.InProgress), ct);
            if (activeTrip != null)
                return Conflict(new { success = false, message = $"Tài xế {d.FullName} đang chạy chuyến {activeTrip.TripCode}, không thể xóa." });
            CrudHelpers.SoftDelete(d, User);
        }
        await _context.SaveChangesAsync(ct);
        return Ok(new { success = true, deletedCount = drivers.Count });
    }

    [HttpPost("import")]
    [Authorize(Roles = "Admin,FleetManager")]
    public async Task<IActionResult> ImportDrivers([FromBody] List<Driver> rows, [FromQuery] bool dryRun = false, CancellationToken ct = default)
    {
        var errors = new List<object>();
        var valid = new List<Driver>();
        for (int i = 0; i < rows.Count; i++)
        {
            var err = await ValidateDriverAsync(rows[i], null, ct);
            if (err != null) { errors.Add(new { rowIndex = i + 1, fullName = rows[i].FullName, error = err }); continue; }
            valid.Add(rows[i]);
        }
        if (!dryRun && valid.Count > 0 && errors.Count == 0)
        {
            _context.Drivers.AddRange(valid);
            await _context.SaveChangesAsync(ct);
        }
        return Ok(new { dryRun, totalRows = rows.Count, validCount = valid.Count, errorCount = errors.Count, errors });
    }

    private async Task<string?> ValidateDriverAsync(Driver d, Guid? excludeId, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(d.FullName)) return "Họ tên tài xế là bắt buộc.";
        if (string.IsNullOrWhiteSpace(d.PhoneNumber)) return "Số điện thoại là bắt buộc.";
        if (string.IsNullOrWhiteSpace(d.LicenseNumber)) return "Số GPLX là bắt buộc.";

        var phone = d.PhoneNumber.Trim();
        var license = d.LicenseNumber.Trim();
        var dupPhone = await _context.Drivers.AnyAsync(x => x.PhoneNumber == phone && (!excludeId.HasValue || x.Id != excludeId.Value), ct);
        if (dupPhone) return $"Số điện thoại '{phone}' đã thuộc về tài xế khác.";

        var dupLic = await _context.Drivers.AnyAsync(x => x.LicenseNumber == license && (!excludeId.HasValue || x.Id != excludeId.Value), ct);
        if (dupLic) return $"Số GPLX '{license}' đã tồn tại.";

        if (d.AssignedVehicleId.HasValue)
        {
            var vehExists = await _context.Vehicles.AnyAsync(v => v.Id == d.AssignedVehicleId.Value, ct);
            if (!vehExists) return "Phương tiện được gán không tồn tại.";
        }
        return null;
    }
}
