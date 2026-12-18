using System;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using VDBus.Application.Common.Helpers;
using VDBus.Application.Common.Interfaces;

namespace VDBus.Api.Controllers;

[ApiController]
[Route("api/v1/search")]
[Authorize]
public class SearchController : ControllerBase
{
    private readonly IApplicationDbContext _context;

    public SearchController(IApplicationDbContext context)
    {
        _context = context;
    }

    [HttpGet]
    public async Task<IActionResult> GlobalSearch([FromQuery] string? q, [FromQuery] int limitPerGroup = 5, CancellationToken ct = default)
    {
        var norm = VietnameseTextHelper.NormalizeForSearch(q);
        if (string.IsNullOrEmpty(norm))
        {
            return Ok(new
            {
                orders = Array.Empty<object>(),
                trips = Array.Empty<object>(),
                vehicles = Array.Empty<object>(),
                drivers = Array.Empty<object>(),
                customers = Array.Empty<object>()
            });
        }

        var take = Math.Clamp(limitPerGroup, 1, 15);

        var orders = (await _context.Orders.Include(o => o.Customer).AsNoTracking().ToListAsync(ct))
            .Where(o =>
                VietnameseTextHelper.ContainsIgnoreDiacritics(o.OrderCode, norm) ||
                VietnameseTextHelper.ContainsIgnoreDiacritics(o.PickupAddress, norm) ||
                VietnameseTextHelper.ContainsIgnoreDiacritics(o.DeliveryAddress, norm) ||
                VietnameseTextHelper.ContainsIgnoreDiacritics(o.Customer?.Name, norm))
            .Take(take)
            .Select(o => new
            {
                o.Id,
                code = o.OrderCode,
                title = $"{o.OrderCode} — {o.Customer?.Name ?? "Khách lẻ"}",
                subtitle = $"{o.PickupAddress} → {o.DeliveryAddress}",
                status = o.Status.ToString(),
                tab = "orders"
            })
            .ToList();

        var trips = (await _context.Trips.Include(t => t.Vehicle).Include(t => t.Driver).AsNoTracking().ToListAsync(ct))
            .Where(t =>
                VietnameseTextHelper.ContainsIgnoreDiacritics(t.TripCode, norm) ||
                VietnameseTextHelper.ContainsIgnoreDiacritics(t.Vehicle?.LicensePlate, norm) ||
                VietnameseTextHelper.ContainsIgnoreDiacritics(t.Driver?.FullName, norm))
            .Take(take)
            .Select(t => new
            {
                t.Id,
                code = t.TripCode,
                title = $"{t.TripCode} — {t.Vehicle?.LicensePlate ?? "Chưa gán xe"}",
                subtitle = $"Tài xế: {t.Driver?.FullName ?? "Chưa gán"} | {t.TotalDistanceKm:N0} km",
                status = t.Status.ToString(),
                tab = "trips"
            })
            .ToList();

        var vehicles = (await _context.Vehicles.AsNoTracking().ToListAsync(ct))
            .Where(v =>
                VietnameseTextHelper.ContainsIgnoreDiacritics(v.LicensePlate, norm) ||
                VietnameseTextHelper.ContainsIgnoreDiacritics(v.MakeModel, norm))
            .Take(take)
            .Select(v => new
            {
                v.Id,
                code = v.LicensePlate,
                title = v.LicensePlate,
                subtitle = $"{v.MakeModel} • {(v.MaxPayloadKg / 1000m):0.#} t",
                status = v.Status,
                tab = "vehicles"
            })
            .ToList();

        var drivers = (await _context.Drivers.AsNoTracking().ToListAsync(ct))
            .Where(d =>
                VietnameseTextHelper.ContainsIgnoreDiacritics(d.FullName, norm) ||
                VietnameseTextHelper.ContainsIgnoreDiacritics(d.PhoneNumber, norm) ||
                VietnameseTextHelper.ContainsIgnoreDiacritics(d.LicenseNumber, norm))
            .Take(take)
            .Select(d => new
            {
                d.Id,
                code = d.LicenseNumber,
                title = d.FullName,
                subtitle = $"SĐT: {d.PhoneNumber} • Hạng {d.LicenseClass}",
                status = d.Status,
                tab = "drivers"
            })
            .ToList();

        var customers = (await _context.Customers.AsNoTracking().ToListAsync(ct))
            .Where(c =>
                VietnameseTextHelper.ContainsIgnoreDiacritics(c.Name, norm) ||
                VietnameseTextHelper.ContainsIgnoreDiacritics(c.Code, norm) ||
                VietnameseTextHelper.ContainsIgnoreDiacritics(c.TaxCode, norm))
            .Take(take)
            .Select(c => new
            {
                c.Id,
                code = c.Code,
                title = c.Name,
                subtitle = $"MST: {c.TaxCode} • {c.ContactPerson}",
                status = c.IsActive ? "Active" : "Inactive",
                tab = "customers"
            })
            .ToList();

        return Ok(new { orders, trips, vehicles, drivers, customers });
    }
}
