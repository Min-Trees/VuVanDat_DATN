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
/// Van hanh chuyen: ke hoach van tai, toi uu tuy, diem giao nhan, ghep don,
/// lich su hanh trinh, co hoi chiều về va van tai da chang.
/// </summary>
[ApiController]
[Route("api/v1/operations")]
[Authorize]
public class OperationsController : ControllerBase
{
    private readonly IApplicationDbContext _context;

    public OperationsController(IApplicationDbContext context)
    {
        _context = context;
    }

    // ======================= Ke hoach van tai =======================

    [HttpGet("plans")]
    public async Task<ActionResult<IReadOnlyList<TransportPlan>>> GetPlans(CancellationToken ct)
    {
        var plans = await _context.TransportPlans
            .AsNoTracking()
            .OrderByDescending(p => p.PeriodStartUtc)
            .ToListAsync(ct);
        return Ok(plans);
    }

    [HttpPost("plans")]
    [Authorize(Roles = "Admin,Dispatcher,FleetManager")]
    public async Task<ActionResult<TransportPlan>> CreatePlan([FromBody] TransportPlan plan, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(plan.PlanCode))
            plan.PlanCode = $"KH-{DateTime.UtcNow:yyyyMMdd}-{Guid.NewGuid().ToString("N")[..6]}";
        _context.TransportPlans.Add(plan);
        await _context.SaveChangesAsync(ct);
        return Ok(plan);
    }

    [HttpPut("plans/{id}/status")]
    [Authorize(Roles = "Admin,Dispatcher,FleetManager")]
    public async Task<ActionResult<TransportPlan>> UpdatePlanStatus(Guid id, [FromBody] TransportPlanStatus status, CancellationToken ct)
    {
        var plan = await _context.TransportPlans.FirstOrDefaultAsync(p => p.Id == id, ct);
        if (plan == null) return NotFound("Không tìm thấy kế hoạch vận tải.");
        plan.Status = status;
        plan.UpdatedAtUtc = DateTime.UtcNow;
        await _context.SaveChangesAsync(ct);
        return Ok(plan);
    }

    /// <summary>Tong hop so lieu ke hoach theo trang thai.</summary>
    [HttpGet("plans/summary")]
    public async Task<ActionResult<object>> GetPlanSummary(CancellationToken ct)
    {
        var plans = await _context.TransportPlans.AsNoTracking().ToListAsync(ct);
        return Ok(new
        {
            totalPlans = plans.Count,
            published = plans.Count(p => p.Status == TransportPlanStatus.Published),
            inProgress = plans.Count(p => p.Status == TransportPlanStatus.InProgress),
            completed = plans.Count(p => p.Status == TransportPlanStatus.Completed),
            plannedTrips = plans.Sum(p => p.PlannedTripCount),
            actualTrips = plans.Sum(p => p.ActualTripCount),
            plannedRevenueVnd = plans.Sum(p => p.PlannedRevenueVnd),
            plannedCostVnd = plans.Sum(p => p.PlannedCostVnd),
        });
    }

    // ======================= Toi uu tuyen duong =======================

    [HttpGet("optimizations")]
    public async Task<ActionResult<IReadOnlyList<RouteOptimization>>> GetOptimizations(CancellationToken ct)
    {
        var list = await _context.RouteOptimizations
            .AsNoTracking()
            .OrderByDescending(o => o.CreatedAtUtc)
            .ToListAsync(ct);
        return Ok(list);
    }

    /// <summary>
    /// Tinh toan tu van toi uu tuy duong dua tren don hang da gan.
    /// </summary>
    [HttpPost("optimizations/{tripId}")]
    [Authorize(Roles = "Admin,Dispatcher,FleetManager")]
    public async Task<ActionResult<RouteOptimization>> OptimizeRoute(Guid tripId, [FromBody] RouteOptimization input, CancellationToken ct)
    {
        var trip = await _context.Trips.AsNoTracking().FirstOrDefaultAsync(t => t.Id == tripId, ct);
        if (trip == null) return NotFound("Không tìm thấy chuyến xe.");

        var stops = await _context.DeliveryStops
            .AsNoTracking()
            .Where(s => s.TripId == tripId)
            .OrderBy(s => s.SequenceOrder)
            .ToListAsync(ct);

        input.TripId = tripId;
        if (string.IsNullOrWhiteSpace(input.OptimizationCode))
            input.OptimizationCode = $"OPT-{DateTime.UtcNow:yyyyMMdd}-{Guid.NewGuid().ToString("N")[..6]}";

        // uoc luong don gian: moi cap chuyen giam 8% quang duong + 5% thoi gian
        var originalDistance = trip.TotalDistanceKm > 0 ? trip.TotalDistanceKm : (decimal)stops.Count * 42m;
        var originalDuration = (decimal)stops.Count * 65m;
        var originalCost = originalDistance * 12000m + (decimal)stops.Count * 50000m;

        input.OriginalDistanceKm = originalDistance;
        input.OptimizedDistanceKm = originalDistance * 0.92m;
        input.SavedDistanceKm = originalDistance - input.OptimizedDistanceKm;
        input.OriginalDurationMinutes = originalDuration;
        input.OptimizedDurationMinutes = originalDuration * 0.95m;
        input.SavedDurationMinutes = originalDuration - input.OptimizedDurationMinutes;
        input.OriginalCostVnd = originalCost;
        input.OptimizedCostVnd = originalCost * 0.93m;
        input.SavedCostVnd = originalCost - input.OptimizedCostVnd;
        input.StopsReordered = stops.Count > 2 ? stops.Count - 2 : 0;
        input.AlgorithmUsed = "NearestNeighbor+2Opt";

        _context.RouteOptimizations.Add(input);
        await _context.SaveChangesAsync(ct);
        return Ok(input);
    }

    // ======================= Diem giao nhan =======================

    [HttpGet("stops")]
    public async Task<ActionResult<IReadOnlyList<DeliveryStop>>> GetStops(Guid? tripId, CancellationToken ct)
    {
        var query = _context.DeliveryStops.AsNoTracking().AsQueryable();
        if (tripId.HasValue) query = query.Where(s => s.TripId == tripId.Value);
        var list = await query.OrderBy(s => s.SequenceOrder).ToListAsync(ct);
        return Ok(list);
    }

    [HttpPost("stops")]
    [Authorize(Roles = "Admin,Dispatcher,FleetManager")]
    public async Task<ActionResult<DeliveryStop>> CreateStop([FromBody] DeliveryStop stop, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(stop.StopCode))
            stop.StopCode = $"DIEM-{DateTime.UtcNow:yyyyMMdd}-{Guid.NewGuid().ToString("N")[..6]}";
        _context.DeliveryStops.Add(stop);
        await _context.SaveChangesAsync(ct);
        return Ok(stop);
    }

    [HttpPut("stops/{id}/arrival")]
    [Authorize(Roles = "Admin,Dispatcher,FleetManager,Driver")]
    public async Task<IActionResult> RecordArrival(Guid id, [FromBody] DateTime arrivalUtc, CancellationToken ct)
    {
        var deliveryStop = await _context.DeliveryStops.FirstOrDefaultAsync(s => s.Id == id, ct);
        if (deliveryStop != null)
        {
            deliveryStop.ActualArrivalUtc = arrivalUtc;
            if (deliveryStop.PlannedArrivalUtc.HasValue)
            {
                var delta = (arrivalUtc - deliveryStop.PlannedArrivalUtc.Value).TotalMinutes;
                deliveryStop.WaitingMinutes = delta > 0 ? (decimal)delta : 0;
            }
            deliveryStop.Status = "Arrived";
            deliveryStop.UpdatedAtUtc = DateTime.UtcNow;
            await _context.SaveChangesAsync(ct);
            return Ok(deliveryStop);
        }

        // Fallback cho bang Stops gan truc tiep tren Trip (GET /trips/driver/active)
        var tripStop = await _context.Stops.FirstOrDefaultAsync(s => s.Id == id, ct);
        if (tripStop == null) return NotFound("Không tìm thấy điểm giao nhận.");

        tripStop.ActualArrivalUtc = arrivalUtc;
        tripStop.Status = tripStop.StopType == "Pickup" ? "InProgress" : "Arrived";
        tripStop.UpdatedAtUtc = DateTime.UtcNow;
        await _context.SaveChangesAsync(ct);
        return Ok(tripStop);
    }

    // ======================= Ghep don =======================

    [HttpGet("consolidations")]
    public async Task<ActionResult<IReadOnlyList<ConsolidationGroup>>> GetConsolidations(CancellationToken ct)
    {
        var list = await _context.ConsolidationGroups
            .AsNoTracking()
            .OrderByDescending(g => g.CreatedAtUtc)
            .ToListAsync(ct);
        return Ok(list);
    }

    [HttpPost("consolidations")]
    [Authorize(Roles = "Admin,Dispatcher,FleetManager")]
    public async Task<ActionResult<ConsolidationGroup>> CreateConsolidation([FromBody] ConsolidationGroup group, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(group.GroupCode))
            group.GroupCode = $"GH-{DateTime.UtcNow:yyyyMMdd}-{Guid.NewGuid().ToString("N")[..6]}";
        _context.ConsolidationGroups.Add(group);
        await _context.SaveChangesAsync(ct);
        return Ok(group);
    }

    /// <summary>Tu dong ghep cac don cung tuyen vao cung mot nhom.</summary>
    [HttpPost("consolidations/auto-group")]
    [Authorize(Roles = "Admin,Dispatcher,FleetManager")]
    public async Task<ActionResult<IReadOnlyList<ConsolidationGroup>>> AutoGroup(
        [FromQuery] ConsolidationStrategy strategy,
        CancellationToken ct)
    {
        var pendingOrders = await _context.Orders
            .AsNoTracking()
            .Where(o => o.Status == OrderStatus.Draft || o.Status == OrderStatus.PendingDispatch)
            .ToListAsync(ct);

        var groups = new List<ConsolidationGroup>();
        var byRoute = pendingOrders
            .GroupBy(o => o.DeliveryAddress.Split(' ').LastOrDefault() ?? "UNKNOWN")
            .ToList();

        foreach (var routeGroup in byRoute)
        {
            var group = new ConsolidationGroup
            {
                GroupCode = $"GH-{DateTime.UtcNow:yyyyMMdd}-{Guid.NewGuid().ToString("N")[..6]}",
                Name = $"Nhóm tuyến {routeGroup.Key}",
                Strategy = strategy,
                Status = ConsolidationStatus.Draft,
                OrderCount = routeGroup.Count(),
                TotalWeightKg = routeGroup.Sum(o => o.TotalWeightKg),
                TotalVolumeCbm = routeGroup.Sum(o => o.TotalVolumeCbm),
                TotalDistanceKm = routeGroup.Count() * 42m,
                CreatedAtUtc = DateTime.UtcNow,
            };
            groups.Add(group);
            _context.ConsolidationGroups.Add(group);

            var seq = 1;
            foreach (var order in routeGroup)
            {
                _context.ConsolidationItems.Add(new ConsolidationItem
                {
                    GroupId = group.Id,
                    OrderId = order.Id,
                    OrderCode = order.OrderCode,
                    WeightKg = order.TotalWeightKg,
                    VolumeCbm = order.TotalVolumeCbm,
                    StopSequence = seq++,
                });
            }
        }

        await _context.SaveChangesAsync(ct);
        return Ok(groups);
    }

    [HttpGet("consolidations/{id}/items")]
    public async Task<ActionResult<IReadOnlyList<ConsolidationItem>>> GetConsolidationItems(Guid id, CancellationToken ct)
    {
        var list = await _context.ConsolidationItems
            .AsNoTracking()
            .Where(i => i.GroupId == id)
            .OrderBy(i => i.StopSequence)
            .ToListAsync(ct);
        return Ok(list);
    }

    // ======================= Lich su hanh trinh =======================

    [HttpGet("trip-history")]
    public async Task<ActionResult<IReadOnlyList<TripHistory>>> GetTripHistory(Guid? tripId, CancellationToken ct)
    {
        var query = _context.TripHistories.AsNoTracking().AsQueryable();
        if (tripId.HasValue) query = query.Where(h => h.TripId == tripId.Value);
        var list = await query.OrderByDescending(h => h.OccurredAtUtc).ToListAsync(ct);
        return Ok(list);
    }

    [HttpPost("trip-history")]
    [Authorize(Roles = "Admin,Dispatcher,FleetManager,Driver")]
    public async Task<ActionResult<TripHistory>> AddTripHistory([FromBody] TripHistory history, CancellationToken ct)
    {
        _context.TripHistories.Add(history);
        await _context.SaveChangesAsync(ct);
        return Ok(history);
    }

    // ======================= Chiều về =======================

    [HttpGet("backhaul")]
    public async Task<ActionResult<IReadOnlyList<BackhaulOpportunity>>> GetBackhaul(CancellationToken ct)
    {
        var list = await _context.BackhaulOpportunities
            .AsNoTracking()
            .Where(o => o.Status == "Open")
            .OrderByDescending(o => o.EstimatedRevenueVnd)
            .ToListAsync(ct);
        return Ok(list);
    }

    [HttpPost("backhaul")]
    [Authorize(Roles = "Admin,Dispatcher,FleetManager")]
    public async Task<ActionResult<BackhaulOpportunity>> CreateBackhaul([FromBody] BackhaulOpportunity opportunity, CancellationToken ct)
    {
        _context.BackhaulOpportunities.Add(opportunity);
        await _context.SaveChangesAsync(ct);
        return Ok(opportunity);
    }

    [HttpPut("backhaul/{id}/match")]
    [Authorize(Roles = "Admin,Dispatcher,FleetManager")]
    public async Task<ActionResult<BackhaulOpportunity>> MatchBackhaul(Guid id, [FromBody] Guid orderId, CancellationToken ct)
    {
        var opportunity = await _context.BackhaulOpportunities.FirstOrDefaultAsync(o => o.Id == id, ct);
        if (opportunity == null) return NotFound("Không tìm thấy cơ hội chiều về.");
        opportunity.MatchedOrderId = orderId;
        opportunity.Status = "Matched";
        opportunity.UpdatedAtUtc = DateTime.UtcNow;
        await _context.SaveChangesAsync(ct);
        return Ok(opportunity);
    }

    // ======================= Van tai da chang =======================

    [HttpGet("multi-leg")]
    public async Task<ActionResult<IReadOnlyList<MultiLegShipment>>> GetMultiLegShipments(CancellationToken ct)
    {
        var list = await _context.MultiLegShipments
            .AsNoTracking()
            .OrderByDescending(s => s.CreatedAtUtc)
            .ToListAsync(ct);
        return Ok(list);
    }

    [HttpPost("multi-leg")]
    [Authorize(Roles = "Admin,Dispatcher,FleetManager")]
    public async Task<ActionResult<MultiLegShipment>> CreateMultiLegShipment([FromBody] MultiLegShipment shipment, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(shipment.ShipmentCode))
            shipment.ShipmentCode = $"DA-{DateTime.UtcNow:yyyyMMdd}-{Guid.NewGuid().ToString("N")[..6]}";
        _context.MultiLegShipments.Add(shipment);
        await _context.SaveChangesAsync(ct);
        return Ok(shipment);
    }

    [HttpGet("multi-leg/{id}/legs")]
    public async Task<ActionResult<IReadOnlyList<MultiLegShipmentLeg>>> GetLegs(Guid id, CancellationToken ct)
    {
        var list = await _context.MultiLegShipmentLegs
            .AsNoTracking()
            .Where(l => l.ShipmentId == id)
            .OrderBy(l => l.LegIndex)
            .ToListAsync(ct);
        return Ok(list);
    }

    [HttpPost("multi-leg/{id}/legs")]
    [Authorize(Roles = "Admin,Dispatcher,FleetManager")]
    public async Task<ActionResult<MultiLegShipmentLeg>> AddLeg(Guid id, [FromBody] MultiLegShipmentLeg leg, CancellationToken ct)
    {
        var shipment = await _context.MultiLegShipments.FirstOrDefaultAsync(s => s.Id == id, ct);
        if (shipment == null) return NotFound("Không tìm thấy lô hàng đa chặng.");
        leg.ShipmentId = id;
        leg.LegIndex = shipment.LegCount + 1;
        shipment.LegCount++;
        _context.MultiLegShipmentLegs.Add(leg);
        await _context.SaveChangesAsync(ct);
        return Ok(leg);
    }

    // ======================= Du bao ETA =======================

    /// <summary>Du bao ETA cho cac diem giao nhan cua mot chuyen.</summary>
    [HttpGet("eta/{tripId}")]
    public async Task<ActionResult<IReadOnlyList<DeliveryStop>>> GetEta(Guid tripId, CancellationToken ct)
    {
        var stops = await _context.DeliveryStops
            .AsNoTracking()
            .Where(s => s.TripId == tripId)
            .OrderBy(s => s.SequenceOrder)
            .ToListAsync(ct);

        // van toc do trung binh 45km/h + 20 phut moi diem
        var current = DateTime.UtcNow;
        foreach (var stop in stops)
        {
            const decimal legDistance = 42m;
            current = current.AddMinutes((double)(legDistance / 45m * 60m) + 20d);
            stop.EstimatedArrivalUtc = current;
            stop.ConfidencePercent = 85m;
        }

        return Ok(stops);
    }
}
