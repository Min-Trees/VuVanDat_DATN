using System;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using VDBus.Api.Helpers;
using VDBus.Application.Common.Interfaces;
using VDBus.Application.DTOs.Dispatch;
using VDBus.Domain.Entities;
using VDBus.Domain.Enums;
using VDBus.Domain.Services;

namespace VDBus.Api.Controllers;

public class AssignDispatchDto
{
    public Guid OrderId { get; set; }
    public Guid VehicleId { get; set; }
    public Guid DriverId { get; set; }
    public string? Notes { get; set; }
}

public class DriverOfferResponseDto
{
    public bool Accepted { get; set; }
    public string? Reason { get; set; }
}

[ApiController]
[Route("api/v1/[controller]")]
[Authorize(Roles = "Admin,Dispatcher")]
public class DispatchController : ControllerBase
{
    private readonly IApplicationDbContext _context;
    private readonly IDispatchRecommendationService _dispatchService;

    public DispatchController(
        IApplicationDbContext context,
        IDispatchRecommendationService dispatchService)
    {
        _context = context;
        _dispatchService = dispatchService;
    }

    [HttpGet("recommendations/{orderId}")]
    public async Task<ActionResult<DispatchRecommendationResultDto>> GetRecommendations(Guid orderId, CancellationToken ct)
    {
        var result = await _dispatchService.GetRecommendationsForOrderAsync(orderId, ct);
        return Ok(result);
    }

    [HttpPost("assign")]
    public async Task<IActionResult> AssignVehicleAndDriver([FromBody] AssignDispatchDto request, CancellationToken ct)
    {
        var order = await _context.Orders.FirstOrDefaultAsync(o => o.Id == request.OrderId, ct);
        if (order == null) return NotFound("Không tìm thấy đơn hàng.");

        var vehicle = await _context.Vehicles.FirstOrDefaultAsync(v => v.Id == request.VehicleId, ct);
        if (vehicle == null) return NotFound("Không tìm thấy phương tiện.");

        var driver = await _context.Drivers.FirstOrDefaultAsync(d => d.Id == request.DriverId, ct);
        if (driver == null) return NotFound("Không tìm thấy tài xế.");

        // Kiểm tra quy tắc nghiệp vụ điều phối
        if (order.TotalWeightKg > vehicle.MaxPayloadKg)
            return BadRequest(new { success = false, message = $"Tải trọng đơn ({order.TotalWeightKg:N0} kg) vượt quá tải trọng tối đa của xe {vehicle.LicensePlate} ({vehicle.MaxPayloadKg:N0} kg)." });

        if (order.TotalVolumeCbm > 0 && vehicle.CargoVolumeCbm > 0 && order.TotalVolumeCbm > vehicle.CargoVolumeCbm)
            return BadRequest(new { success = false, message = $"Thể tích hàng ({order.TotalVolumeCbm:N1} m³) vượt quá dung tích thùng xe {vehicle.LicensePlate} ({vehicle.CargoVolumeCbm:N1} m³)." });

        if (vehicle.Status is "Maintenance" or "Inactive")
            return BadRequest(new { success = false, message = $"Xe {vehicle.LicensePlate} đang ở trạng thái '{vehicle.Status}', không thể điều phối." });

        if (driver.Status is "OffDuty" or "Suspended")
            return BadRequest(new { success = false, message = $"Tài xế {driver.FullName} hiện không sẵn sàng nhận chuyến ({driver.Status})." });

        var now = DateTime.UtcNow;
        if (driver.LicenseExpiryDate < now)
            return BadRequest(new { success = false, message = $"GPLX của tài xế {driver.FullName} đã hết hạn ngày {driver.LicenseExpiryDate:dd/MM/yyyy}." });

        var expiredDoc = await _context.VehicleDocuments
            .FirstOrDefaultAsync(d => d.VehicleId == vehicle.Id
                && d.ExpiryDateUtc < now
                && (d.DocumentType == DocumentType.InspectionCertificate || d.DocumentType == DocumentType.CivilLiabilityInsurance), ct);
        if (expiredDoc != null)
            return BadRequest(new { success = false, message = $"Giấy tờ xe {vehicle.LicensePlate} ({expiredDoc.DocumentNumber}) đã hết hạn ngày {expiredDoc.ExpiryDateUtc:dd/MM/yyyy}." });

        var overlapTrip = await _context.Trips
            .Where(t => (t.VehicleId == vehicle.Id || t.DriverId == driver.Id)
                && (t.Status == TripStatus.Scheduled || t.Status == TripStatus.InProgress))
            .FirstOrDefaultAsync(t =>
                (t.StartTimeUtc ?? now) <= order.DeliveryWindowEndUtc &&
                (t.EndTimeUtc ?? (t.StartTimeUtc ?? now).AddHours(12)) >= order.PickupWindowStartUtc, ct);
        if (overlapTrip != null)
            return Conflict(new { success = false, message = $"Xe hoặc tài xế đang trùng lịch với chuyến {overlapTrip.TripCode}." });

        var tripCode = await CrudHelpers.GenerateSequentialCodeAsync(
            _context.Trips.IgnoreQueryFilters().Select(t => t.TripCode), "CH", ct);

        var trip = new Trip
        {
            TenantId = order.TenantId,
            TripCode = tripCode,
            VehicleId = vehicle.Id,
            DriverId = driver.Id,
            Status = TripStatus.Scheduled,
            StartTimeUtc = order.PickupWindowStartUtc,
            Notes = request.Notes ?? $"Chuyến xe điều phối cho đơn {order.OrderCode}"
        };

        trip.Stops.Add(new Stop
        {
            TenantId = order.TenantId,
            StopOrder = 1,
            StopType = "Pickup",
            Address = order.PickupAddress,
            Latitude = order.PickupLat,
            Longitude = order.PickupLng,
            ScheduledArrivalUtc = order.PickupWindowStartUtc,
            ContactPerson = order.PickupContactName,
            ContactPhone = order.PickupContactPhone
        });

        trip.Stops.Add(new Stop
        {
            TenantId = order.TenantId,
            StopOrder = 2,
            StopType = "Delivery",
            Address = order.DeliveryAddress,
            Latitude = order.DeliveryLat,
            Longitude = order.DeliveryLng,
            ScheduledArrivalUtc = order.DeliveryWindowStartUtc,
            ContactPerson = order.DeliveryContactName,
            ContactPhone = order.DeliveryContactPhone
        });

        _context.Trips.Add(trip);

        order.TripId = trip.Id;
        OrderStateMachine.Transition(order, OrderStatus.Assigned, CrudHelpers.ParseActorRole(User));

        vehicle.Status = "OnTrip";
        driver.Status = "OnTrip";

        await _context.SaveChangesAsync(ct);

        return Ok(new
        {
            success = true,
            orderId = order.Id,
            tripId = trip.Id,
            tripCode = trip.TripCode,
            assignedVehicle = vehicle.LicensePlate,
            assignedDriver = driver.FullName,
            orderStatus = order.Status.ToString()
        });
    }

    [HttpPost("driver-offer/{orderId}/respond")]
    [Authorize(Roles = "Driver,Admin,Dispatcher")]
    public async Task<IActionResult> RespondToOffer(Guid orderId, [FromBody] DriverOfferResponseDto request, CancellationToken ct)
    {
        var order = await _context.Orders
            .Include(o => o.Trip).ThenInclude(t => t!.Driver)
            .Include(o => o.Trip).ThenInclude(t => t!.Vehicle)
            .FirstOrDefaultAsync(o => o.Id == orderId, ct);
        if (order == null) return NotFound("Không tìm thấy đơn hàng.");

        var actorRole = CrudHelpers.ParseActorRole(User);
        if (request.Accepted)
        {
            OrderStateMachine.Transition(order, OrderStatus.DriverAccepted, actorRole, "Tài xế xác nhận nhận lệnh điều xe");
            if (order.Trip != null)
            {
                order.Trip.Status = TripStatus.InProgress;
            }
        }
        else
        {
            if (string.IsNullOrWhiteSpace(request.Reason))
                return BadRequest(new { success = false, message = "Vui lòng nhập lý do từ chối chuyến." });
            order.RejectionReason = request.Reason.Trim();
            OrderStateMachine.Transition(order, OrderStatus.PendingDispatch, actorRole, request.Reason);
            if (order.Trip != null)
            {
                order.Trip.Status = TripStatus.Cancelled;
                if (order.Trip.Vehicle != null) order.Trip.Vehicle.Status = "Available";
                if (order.Trip.Driver != null) order.Trip.Driver.Status = "Available";
            }
            order.TripId = null;
        }

        await _context.SaveChangesAsync(ct);
        return Ok(new
        {
            success = true,
            orderId = order.Id,
            orderStatus = order.Status.ToString(),
            tripStatus = order.Trip?.Status.ToString()
        });
    }
}
