using System;
using System.Collections.Generic;
using System.Linq;
using System.Security.Claims;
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
using VDBus.Domain.Services;

namespace VDBus.Api.Controllers;

public class AdvanceTripStatusRequest
{
    public OrderStatus TargetStatus { get; set; }
    public string? Reason { get; set; }
    public int? Version { get; set; }
}

[ApiController]
[Route("api/v1/[controller]")]
[Authorize]
public class TripsController : ControllerBase
{
    private readonly IApplicationDbContext _context;

    public TripsController(IApplicationDbContext context)
    {
        _context = context;
    }

    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<Trip>>> GetTrips([FromQuery] TripStatus? status, CancellationToken ct)
    {
        var query = _context.Trips
            .Include(t => t.Vehicle)
            .Include(t => t.Driver)
            .Include(t => t.Orders).ThenInclude(o => o.Customer)
            .Include(t => t.Stops)
            .AsNoTracking();

        if (status.HasValue) query = query.Where(t => t.Status == status.Value);
        return Ok(await query.OrderByDescending(t => t.CreatedAtUtc).Take(200).ToListAsync(ct));
    }

    [HttpGet("paged")]
    public async Task<ActionResult<PagedResult<Trip>>> GetTripsPaged(
        [FromQuery] PagedRequest paging,
        [FromQuery] TripStatus? status,
        [FromQuery] DateTime? fromDate,
        [FromQuery] DateTime? toDate,
        CancellationToken ct)
    {
        var page = Math.Max(1, paging.Page);
        var pageSize = Math.Clamp(paging.PageSize <= 0 ? 20 : paging.PageSize, 1, 200);

        var query = _context.Trips.AsNoTracking();
        if (status.HasValue) query = query.Where(t => t.Status == status.Value);
        if (fromDate.HasValue) query = query.Where(t => t.CreatedAtUtc >= fromDate.Value);
        if (toDate.HasValue) query = query.Where(t => t.CreatedAtUtc <= toDate.Value);

        if (string.IsNullOrWhiteSpace(paging.Search) && !(paging.Sort?.Contains(',') ?? false))
        {
            var sortExpr = (paging.Sort ?? "createdAtUtc:desc").Trim().ToLowerInvariant();
            var totalCount = await query.CountAsync(ct);
            IQueryable<Trip> ordered = sortExpr switch
            {
                "tripcode:asc" => query.OrderBy(t => t.TripCode),
                "tripcode:desc" => query.OrderByDescending(t => t.TripCode),
                "status:asc" => query.OrderBy(t => t.Status),
                "status:desc" => query.OrderByDescending(t => t.Status),
                "starttimeutc:asc" => query.OrderBy(t => t.StartTimeUtc),
                "starttimeutc:desc" => query.OrderByDescending(t => t.StartTimeUtc),
                "createdatutc:asc" => query.OrderBy(t => t.CreatedAtUtc),
                _ => query.OrderByDescending(t => t.CreatedAtUtc),
            };
            var items = await ordered
                .Include(t => t.Vehicle)
                .Include(t => t.Driver)
                .Include(t => t.Orders).ThenInclude(o => o.Customer)
                .Include(t => t.Stops)
                .Skip((page - 1) * pageSize)
                .Take(pageSize)
                .ToListAsync(ct);
            return Ok(new PagedResult<Trip> { Items = items, TotalCount = totalCount, Page = page, PageSize = pageSize });
        }

        var list = await query
            .Include(t => t.Vehicle)
            .Include(t => t.Driver)
            .Include(t => t.Orders).ThenInclude(o => o.Customer)
            .Include(t => t.Stops)
            .OrderByDescending(t => t.CreatedAtUtc)
            .Take(2000)
            .ToListAsync(ct);

        var norm = VietnameseTextHelper.NormalizeForSearch(paging.Search);
        if (!string.IsNullOrEmpty(norm))
        {
            list = list.Where(t =>
                VietnameseTextHelper.ContainsIgnoreDiacritics(t.TripCode, norm) ||
                VietnameseTextHelper.ContainsIgnoreDiacritics(t.Vehicle?.LicensePlate, norm) ||
                VietnameseTextHelper.ContainsIgnoreDiacritics(t.Driver?.FullName, norm) ||
                t.Orders.Any(o => VietnameseTextHelper.ContainsIgnoreDiacritics(o.OrderCode, norm) ||
                                  VietnameseTextHelper.ContainsIgnoreDiacritics(o.Customer?.Name, norm)))
                .ToList();
        }

        var sorters = new Dictionary<string, Func<Trip, object?>>(StringComparer.OrdinalIgnoreCase)
        {
            ["tripCode"] = t => t.TripCode,
            ["vehicle"] = t => t.Vehicle?.LicensePlate ?? string.Empty,
            ["driver"] = t => t.Driver?.FullName ?? string.Empty,
            ["totalDistanceKm"] = t => t.TotalDistanceKm,
            ["status"] = t => (int)t.Status,
            ["startTimeUtc"] = t => t.StartTimeUtc,
            ["createdAtUtc"] = t => t.CreatedAtUtc
        };
        return Ok(VietnameseTextHelper.SortAndPage(list, paging, sorters, "createdAtUtc:desc"));
    }

    [HttpGet("{id}")]
    public async Task<ActionResult<Trip>> GetTripById(Guid id, CancellationToken ct)
    {
        var trip = await _context.Trips
            .Include(t => t.Vehicle)
            .Include(t => t.Driver)
            .Include(t => t.Orders).ThenInclude(o => o.Customer)
            .Include(t => t.Stops)
            .FirstOrDefaultAsync(t => t.Id == id, ct);

        if (trip == null) return NotFound("Không tìm thấy chuyến xe.");
        return Ok(trip);
    }

    [HttpGet("driver/active")]
    [Authorize(Roles = "Driver,Admin,Dispatcher")]
    public async Task<ActionResult<Trip>> GetDriverActiveTrip(CancellationToken ct)
    {
        var email = User.FindFirst(ClaimTypes.Email)?.Value;
        var driver = await _context.Drivers.FirstOrDefaultAsync(d => d.Email == email, ct);

        var query = _context.Trips
            .Include(t => t.Vehicle)
            .Include(t => t.Orders)
            .Include(t => t.Stops)
            .Where(t => t.Status == TripStatus.Scheduled || t.Status == TripStatus.InProgress);

        if (User.IsInRole("Driver"))
        {
            if (driver == null) return NotFound("Không tìm thấy hồ sơ tài xế tương ứng.");
            query = query.Where(t => t.DriverId == driver.Id);
        }
        else if (driver != null)
        {
            query = query.Where(t => t.DriverId == driver.Id);
        }

        var activeTrip = await query.OrderBy(t => t.CreatedAtUtc).FirstOrDefaultAsync(ct);
        if (activeTrip == null) return NotFound("Tài xế hiện không có chuyến xe nào đang hoạt động.");
        return Ok(activeTrip);
    }

    [HttpPost("{id}/advance-status")]
    [Authorize(Roles = "Driver,Admin,Dispatcher")]
    public async Task<IActionResult> AdvanceTripStatus(Guid id, [FromBody] AdvanceTripStatusRequest request, CancellationToken ct)
    {
        var trip = await _context.Trips
            .Include(t => t.Orders)
            .Include(t => t.Vehicle)
            .Include(t => t.Driver)
            .FirstOrDefaultAsync(t => t.Id == id, ct);

        if (trip == null) return NotFound("Không tìm thấy chuyến xe.");

        var conflict = CrudHelpers.CheckConcurrency(trip, Request, request.Version);
        if (conflict != null) return conflict;

        var actorRole = CrudHelpers.ParseActorRole(User);
        if (actorRole == UserRole.Driver)
        {
            var email = User.FindFirst(ClaimTypes.Email)?.Value;
            if (!string.Equals(trip.Driver?.Email, email, StringComparison.OrdinalIgnoreCase))
            {
                return Forbid();
            }
        }

        foreach (var order in trip.Orders)
        {
            OrderStateMachine.Transition(order, request.TargetStatus, actorRole, request.Reason);
        }

        if (request.TargetStatus is OrderStatus.DriverAccepted or OrderStatus.InTransitToPickup or OrderStatus.LoadingCargo or OrderStatus.InTransitDelivery)
        {
            trip.Status = TripStatus.InProgress;
            trip.StartTimeUtc ??= DateTime.UtcNow;
        }
        else if (request.TargetStatus == OrderStatus.Delivered || request.TargetStatus == OrderStatus.PartiallyDelivered)
        {
            trip.Status = TripStatus.Completed;
            trip.EndTimeUtc = DateTime.UtcNow;
            if (trip.Vehicle != null) trip.Vehicle.Status = "Available";
            if (trip.Driver != null) trip.Driver.Status = "Available";
        }
        else if (request.TargetStatus == OrderStatus.Cancelled)
        {
            trip.Status = TripStatus.Cancelled;
            trip.EndTimeUtc = DateTime.UtcNow;
            if (trip.Vehicle != null) trip.Vehicle.Status = "Available";
            if (trip.Driver != null) trip.Driver.Status = "Available";
        }

        await _context.SaveChangesAsync(ct);

        return Ok(new
        {
            success = true,
            tripId = trip.Id,
            tripStatus = trip.Status.ToString(),
            version = trip.Version,
            orderStatuses = trip.Orders.Select(o => new { o.Id, o.OrderCode, status = o.Status.ToString() })
        });
    }

    [HttpDelete("{id}")]
    [Authorize(Roles = "Admin,Dispatcher")]
    public async Task<IActionResult> SoftDeleteTrip(Guid id, CancellationToken ct)
    {
        var trip = await _context.Trips.Include(t => t.Orders).FirstOrDefaultAsync(t => t.Id == id, ct);
        if (trip == null) return NotFound("Không tìm thấy chuyến xe.");
        if (trip.Status == TripStatus.InProgress)
            return Conflict(new { success = false, message = $"Chuyến {trip.TripCode} đang chạy, không thể xóa." });

        CrudHelpers.SoftDelete(trip, User);
        await _context.SaveChangesAsync(ct);
        return Ok(new { success = true, message = $"Đã xóa mềm chuyến {trip.TripCode}." });
    }

    [HttpPost("{id}/restore")]
    [Authorize(Roles = "Admin,Dispatcher")]
    public async Task<IActionResult> RestoreTrip(Guid id, CancellationToken ct)
    {
        var trip = await _context.Trips.IgnoreQueryFilters().FirstOrDefaultAsync(t => t.Id == id && t.IsDeleted, ct);
        if (trip == null) return NotFound("Không tìm thấy chuyến xe đã xóa.");
        CrudHelpers.Restore(trip);
        await _context.SaveChangesAsync(ct);
        return Ok(new { success = true, trip });
    }
}
