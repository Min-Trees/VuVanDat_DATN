using System;
using System.Collections.Generic;
using System.ComponentModel.DataAnnotations;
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
using VDBus.Domain.Services;

namespace VDBus.Api.Controllers;

public class OrderTransitionRequest
{
    public OrderStatus TargetStatus { get; set; }
    public string? Reason { get; set; }
    public int? Version { get; set; }
}

public class OrderSaveRequest
{
    [StringLength(32)]
    public string? OrderCode { get; set; }
    [Required]
    public Guid CustomerId { get; set; }
    public VehicleType RequiredVehicleType { get; set; } = VehicleType.MediumTruck;
    [Range(0.1, 100000)]
    public decimal TotalWeightKg { get; set; }
    [Range(0, 10000)]
    public decimal TotalVolumeCbm { get; set; }
    [Required, StringLength(500)]
    public string PickupAddress { get; set; } = string.Empty;
    [Range(-90, 90)]
    public double PickupLat { get; set; } = 16.0752;
    [Range(-180, 180)]
    public double PickupLng { get; set; } = 108.1524;
    public DateTime PickupWindowStartUtc { get; set; }
    public DateTime PickupWindowEndUtc { get; set; }
    [Required, StringLength(100)]
    public string PickupContactName { get; set; } = string.Empty;
    [Required, StringLength(20)]
    public string PickupContactPhone { get; set; } = string.Empty;
    public string DeliveryAddress { get; set; } = string.Empty;
    [Range(-90, 90)]
    public double DeliveryLat { get; set; } = 16.0682;
    [Range(-180, 180)]
    public double DeliveryLng { get; set; } = 108.2124;
    public DateTime DeliveryWindowStartUtc { get; set; }
    public DateTime DeliveryWindowEndUtc { get; set; }
    [Required, StringLength(100)]
    public string DeliveryContactName { get; set; } = string.Empty;
    [Required, StringLength(20)]
    public string DeliveryContactPhone { get; set; } = string.Empty;
    [Range(0, 10000000000)]
    public decimal FreightAmountVnd { get; set; }
    public string? Notes { get; set; }
    public bool IsDraft { get; set; }
    public int? Version { get; set; }
}

[ApiController]
[Route("api/v1/[controller]")]
public class OrdersController : ControllerBase
{
    private readonly IApplicationDbContext _context;
    private readonly ICurrentTenantService _tenantService;

    public OrdersController(IApplicationDbContext context, ICurrentTenantService tenantService)
    {
        _context = context;
        _tenantService = tenantService;
    }

    [HttpGet]
    [Authorize]
    public async Task<ActionResult<IReadOnlyList<Order>>> GetOrders(
        [FromQuery] OrderStatus? status,
        [FromQuery] string? search,
        CancellationToken ct)
    {
        var list = await QueryOrdersAsync(status, null, null, null, search, false, 200, ct);
        return Ok(list);
    }

    [HttpGet("paged")]
    [Authorize]
    public async Task<ActionResult<PagedResult<Order>>> GetOrdersPaged(
        [FromQuery] PagedRequest paging,
        [FromQuery] OrderStatus? status,
        [FromQuery] Guid? customerId,
        [FromQuery] DateTime? fromDate,
        [FromQuery] DateTime? toDate,
        CancellationToken ct)
    {
        var page = Math.Max(1, paging.Page);
        var pageSize = Math.Clamp(paging.PageSize <= 0 ? 20 : paging.PageSize, 1, 200);

        if (string.IsNullOrWhiteSpace(paging.Search))
        {
            IQueryable<Order> q = paging.IncludeDeleted
                ? _context.Orders.IgnoreQueryFilters()
                    .Where(o => !_tenantService.TenantId.HasValue || o.TenantId == _tenantService.TenantId.Value)
                : _context.Orders;

            var query = q.AsNoTracking();
            if (status.HasValue) query = query.Where(o => o.Status == status.Value);
            if (customerId.HasValue) query = query.Where(o => o.CustomerId == customerId.Value);
            if (fromDate.HasValue) query = query.Where(o => o.CreatedAtUtc >= fromDate.Value);
            if (toDate.HasValue) query = query.Where(o => o.CreatedAtUtc <= toDate.Value);

            var sortExpr = (paging.Sort ?? "createdAtUtc:desc").Split(',')[0].Trim().ToLowerInvariant();
            if (!paging.Sort?.Contains(',') ?? true)
            {
                var totalCount = await query.CountAsync(ct);
                IQueryable<Order> ordered = sortExpr switch
                {
                    "ordercode:asc" => query.OrderBy(o => o.OrderCode),
                    "ordercode:desc" => query.OrderByDescending(o => o.OrderCode),
                    "totalweightkg:asc" => query.OrderBy(o => o.TotalWeightKg),
                    "totalweightkg:desc" => query.OrderByDescending(o => o.TotalWeightKg),
                    "freightamountvnd:asc" => query.OrderBy(o => o.FreightAmountVnd),
                    "freightamountvnd:desc" => query.OrderByDescending(o => o.FreightAmountVnd),
                    "status:asc" => query.OrderBy(o => o.Status),
                    "status:desc" => query.OrderByDescending(o => o.Status),
                    "createdatutc:asc" => query.OrderBy(o => o.CreatedAtUtc),
                    _ => query.OrderByDescending(o => o.CreatedAtUtc),
                };

                var pageItems = await ordered
                    .Include(o => o.Customer)
                    .Include(o => o.Trip).ThenInclude(t => t!.Vehicle)
                    .Include(o => o.Trip).ThenInclude(t => t!.Driver)
                    .Skip((page - 1) * pageSize)
                    .Take(pageSize)
                    .ToListAsync(ct);

                return Ok(new PagedResult<Order>
                {
                    Items = pageItems,
                    TotalCount = totalCount,
                    Page = page,
                    PageSize = pageSize
                });
            }
        }

        var list = await QueryOrdersAsync(status, customerId, fromDate, toDate, paging.Search, paging.IncludeDeleted, 2000, ct);
        var sorters = new Dictionary<string, Func<Order, object?>>(StringComparer.OrdinalIgnoreCase)
        {
            ["orderCode"] = o => o.OrderCode,
            ["customer"] = o => o.Customer?.Name ?? string.Empty,
            ["totalWeightKg"] = o => o.TotalWeightKg,
            ["freightAmountVnd"] = o => o.FreightAmountVnd,
            ["status"] = o => (int)o.Status,
            ["pickupWindowStartUtc"] = o => o.PickupWindowStartUtc,
            ["deliveryWindowEndUtc"] = o => o.DeliveryWindowEndUtc,
            ["createdAtUtc"] = o => o.CreatedAtUtc
        };
        return Ok(VietnameseTextHelper.SortAndPage(list, paging, sorters, "createdAtUtc:desc"));
    }

    [HttpGet("{id}")]
    [Authorize]
    public async Task<ActionResult<Order>> GetOrderById(Guid id, CancellationToken ct)
    {
        var order = await _context.Orders
            .Include(o => o.Customer)
            .Include(o => o.Items)
            .Include(o => o.Trip).ThenInclude(t => t!.Vehicle)
            .Include(o => o.Trip).ThenInclude(t => t!.Driver)
            .Include(o => o.PodRecord)
            .FirstOrDefaultAsync(o => o.Id == id, ct);

        if (order == null) return NotFound("Không tìm thấy đơn hàng.");
        return Ok(order);
    }

    [HttpGet("track/{trackingToken}")]
    [AllowAnonymous]
    public async Task<IActionResult> TrackPublicByToken(string trackingToken, CancellationToken ct)
    {
        var order = await _context.Orders
            .IgnoreQueryFilters()
            .Include(o => o.Customer)
            .Include(o => o.Trip).ThenInclude(t => t!.Vehicle)
            .Include(o => o.Trip).ThenInclude(t => t!.Driver)
            .Include(o => o.PodRecord)
            .FirstOrDefaultAsync(o => !o.IsDeleted && o.TrackingToken == trackingToken, ct);

        if (order == null) return NotFound("Mã tra cứu không hợp lệ hoặc đã hết hạn.");

        string maskedDriver = "Tài xế VDBus";
        if (order.Trip?.Driver != null)
        {
            var names = order.Trip.Driver.FullName.Split(' ', StringSplitOptions.RemoveEmptyEntries);
            maskedDriver = names.Length > 1 ? $"{names[0]} {names[1][0]}." : names[0];
        }

        string maskedPlate = "Xe VDBus";
        if (order.Trip?.Vehicle != null)
        {
            var plate = order.Trip.Vehicle.LicensePlate;
            maskedPlate = plate.Length > 4 ? $"{plate[..3]}-***{plate[^2..]}" : plate;
        }

        double roundedLat = Math.Round(order.Trip?.Vehicle?.CurrentLocationLat ?? order.DeliveryLat, 3);
        double roundedLng = Math.Round(order.Trip?.Vehicle?.CurrentLocationLng ?? order.DeliveryLng, 3);

        var rawDriverPhone = order.Trip?.Driver?.PhoneNumber;
        var maskedDriverPhone = !string.IsNullOrWhiteSpace(rawDriverPhone) && rawDriverPhone.Length >= 7
            ? $"{rawDriverPhone[..4]}***{rawDriverPhone[^3..]}"
            : "0905***000";

        return Ok(new
        {
            orderId = order.Id,
            trackingToken = order.TrackingToken,
            orderCode = order.OrderCode,
            customerName = order.Customer?.Name ?? "Khách hàng B2B",
            status = order.Status.ToString(),
            pickupAddress = order.PickupAddress,
            deliveryAddress = order.DeliveryAddress,
            pickupWindow = $"{order.PickupWindowStartUtc.AddHours(7):dd/MM/yyyy HH:mm} - {order.PickupWindowEndUtc.AddHours(7):HH:mm}",
            deliveryWindow = $"{order.DeliveryWindowStartUtc.AddHours(7):dd/MM/yyyy HH:mm} - {order.DeliveryWindowEndUtc.AddHours(7):HH:mm}",
            totalWeightKg = order.TotalWeightKg,
            driverMasked = maskedDriver,
            driverPhoneMasked = maskedDriverPhone,
            vehiclePlateMasked = maskedPlate,
            approximateLatitude = roundedLat,
            approximateLongitude = roundedLng,
            hasPod = order.PodRecord != null,
            podVerificationHash = order.PodRecord?.HashSha256,
            podRecipientName = order.PodRecord?.RecipientName,
            podTimestampUtc = order.PodRecord?.TimestampUtc,
            podPhotoUrl = order.PodRecord?.PhotoUrl,
            isSimulated = order.Trip?.Vehicle?.IsSimulated ?? false
        });
    }

    [HttpGet("track/samples")]
    [AllowAnonymous]
    public async Task<IActionResult> GetPublicSampleTracks(CancellationToken ct)
    {
        // Anonymous endpoint: EF global filter doc `.Value` cua TenantId null -> loi.
        // Dung IgnoreQueryFilters nhung gioi han bang tenant VDBus canonical de tranh leak.
        var items = await _context.Orders
            .IgnoreQueryFilters()
            .Include(o => o.Customer)
            .Include(o => o.Trip).ThenInclude(t => t!.Vehicle)
            .Include(o => o.Trip).ThenInclude(t => t!.Driver)
            .Include(o => o.PodRecord)
            .Where(o => !o.IsDeleted && !string.IsNullOrEmpty(o.TrackingToken) &&
                        o.TenantId == Guid.Parse("a4ceaf50-97d3-48b6-9da9-5b1f1a4581b0"))
            .OrderByDescending(o => o.CreatedAtUtc)
            .Take(8)
            .ToListAsync(ct);

        static string MaskName(string? fullName)
        {
            if (string.IsNullOrWhiteSpace(fullName)) return "Tài xế VDBus";
            var names = fullName.Split(' ', StringSplitOptions.RemoveEmptyEntries);
            return names.Length > 1 ? $"{names[0]} {names[1][0]}." : names[0];
        }

        static string MaskPlate(string? plate)
        {
            if (string.IsNullOrWhiteSpace(plate)) return "Xe VDBus";
            return plate.Length > 4 ? $"{plate[..3]}-***{plate[^2..]}" : plate;
        }

        static string MaskPhone(string? phone) =>
            !string.IsNullOrWhiteSpace(phone) && phone.Length >= 7
                ? $"{phone[..4]}***{phone[^3..]}"
                : "0905***000";

        return Ok(items.Select(o => new
        {
            orderId = o.Id,
            trackingToken = o.TrackingToken,
            orderCode = o.OrderCode,
            customerName = o.Customer?.Name ?? "Khách hàng",
            status = o.Status.ToString(),
            pickupAddress = o.PickupAddress,
            deliveryAddress = o.DeliveryAddress,
            pickupWindow = $"{o.PickupWindowStartUtc.AddHours(7):dd/MM/yyyy HH:mm} - {o.PickupWindowEndUtc.AddHours(7):HH:mm}",
            deliveryWindow = $"{o.DeliveryWindowStartUtc.AddHours(7):dd/MM/yyyy HH:mm} - {o.DeliveryWindowEndUtc.AddHours(7):HH:mm}",
            totalWeightKg = o.TotalWeightKg,
            driverMasked = MaskName(o.Trip?.Driver?.FullName),
            driverPhoneMasked = MaskPhone(o.Trip?.Driver?.PhoneNumber),
            vehiclePlateMasked = MaskPlate(o.Trip?.Vehicle?.LicensePlate),
            approximateLatitude = Math.Round(o.Trip?.Vehicle?.CurrentLocationLat ?? o.DeliveryLat, 3),
            approximateLongitude = Math.Round(o.Trip?.Vehicle?.CurrentLocationLng ?? o.DeliveryLng, 3),
            hasPod = o.PodRecord != null,
            podVerificationHash = o.PodRecord?.HashSha256,
            podRecipientName = o.PodRecord?.RecipientName,
            podTimestampUtc = o.PodRecord?.TimestampUtc,
            isSimulated = o.Trip?.Vehicle?.IsSimulated ?? false
        }));
    }

    [HttpPost]
    [Authorize(Roles = "Admin,Dispatcher,Shipper")]
    public async Task<ActionResult<Order>> CreateOrder([FromBody] OrderSaveRequest req, CancellationToken ct)
    {
        var err = await ValidateOrderRequestAsync(req, null, ct);
        if (err != null) return BadRequest(new { success = false, message = err });

        var orderCode = string.IsNullOrWhiteSpace(req.OrderCode)
            ? await CrudHelpers.GenerateSequentialCodeAsync(
                _context.Orders.IgnoreQueryFilters().Select(o => o.OrderCode), "ĐH", ct)
            : req.OrderCode.Trim();

        var order = new Order
        {
            OrderCode = orderCode,
            CustomerId = req.CustomerId,
            RequiredVehicleType = req.RequiredVehicleType,
            TotalWeightKg = req.TotalWeightKg,
            TotalVolumeCbm = req.TotalVolumeCbm,
            PickupAddress = req.PickupAddress.Trim(),
            PickupLat = req.PickupLat,
            PickupLng = req.PickupLng,
            PickupWindowStartUtc = req.PickupWindowStartUtc,
            PickupWindowEndUtc = req.PickupWindowEndUtc,
            PickupContactName = req.PickupContactName.Trim(),
            PickupContactPhone = req.PickupContactPhone.Trim(),
            DeliveryAddress = req.DeliveryAddress.Trim(),
            DeliveryLat = req.DeliveryLat,
            DeliveryLng = req.DeliveryLng,
            DeliveryWindowStartUtc = req.DeliveryWindowStartUtc,
            DeliveryWindowEndUtc = req.DeliveryWindowEndUtc,
            DeliveryContactName = req.DeliveryContactName.Trim(),
            DeliveryContactPhone = req.DeliveryContactPhone.Trim(),
            FreightAmountVnd = req.FreightAmountVnd,
            Notes = req.Notes?.Trim() ?? string.Empty,
            Status = req.IsDraft ? OrderStatus.Draft : OrderStatus.PendingDispatch
        };

        _context.Orders.Add(order);
        await _context.SaveChangesAsync(ct);
        return CreatedAtAction(nameof(GetOrderById), new { id = order.Id }, order);
    }

    [HttpPut("{id}")]
    [Authorize(Roles = "Admin,Dispatcher,Shipper")]
    public async Task<ActionResult<Order>> UpdateOrder(Guid id, [FromBody] OrderSaveRequest req, CancellationToken ct)
    {
        var existing = await _context.Orders.FirstOrDefaultAsync(o => o.Id == id, ct);
        if (existing == null) return NotFound("Không tìm thấy đơn hàng.");

        var conflict = CrudHelpers.CheckConcurrency(existing, Request, req.Version);
        if (conflict != null) return conflict;

        if (existing.Status >= OrderStatus.InTransitToPickup && existing.Status != OrderStatus.Cancelled)
        {
            return BadRequest(new { success = false, message = "Không thể chỉnh sửa đơn hàng khi xe đã bắt đầu chạy hoặc đã giao." });
        }

        var err = await ValidateOrderRequestAsync(req, id, ct);
        if (err != null) return BadRequest(new { success = false, message = err });

        existing.CustomerId = req.CustomerId;
        existing.RequiredVehicleType = req.RequiredVehicleType;
        existing.TotalWeightKg = req.TotalWeightKg;
        existing.TotalVolumeCbm = req.TotalVolumeCbm;
        existing.PickupAddress = req.PickupAddress.Trim();
        existing.PickupLat = req.PickupLat;
        existing.PickupLng = req.PickupLng;
        existing.PickupWindowStartUtc = req.PickupWindowStartUtc;
        existing.PickupWindowEndUtc = req.PickupWindowEndUtc;
        existing.PickupContactName = req.PickupContactName.Trim();
        existing.PickupContactPhone = req.PickupContactPhone.Trim();
        existing.DeliveryAddress = req.DeliveryAddress.Trim();
        existing.DeliveryLat = req.DeliveryLat;
        existing.DeliveryLng = req.DeliveryLng;
        existing.DeliveryWindowStartUtc = req.DeliveryWindowStartUtc;
        existing.DeliveryWindowEndUtc = req.DeliveryWindowEndUtc;
        existing.DeliveryContactName = req.DeliveryContactName.Trim();
        existing.DeliveryContactPhone = req.DeliveryContactPhone.Trim();
        existing.FreightAmountVnd = req.FreightAmountVnd;
        existing.Notes = req.Notes?.Trim() ?? string.Empty;

        await _context.SaveChangesAsync(ct);
        return Ok(existing);
    }

    [HttpDelete("{id}")]
    [Authorize(Roles = "Admin,Dispatcher")]
    public async Task<IActionResult> SoftDeleteOrder(Guid id, CancellationToken ct)
    {
        var order = await _context.Orders
            .Include(o => o.PodRecord)
            .FirstOrDefaultAsync(o => o.Id == id, ct);
        if (order == null) return NotFound("Không tìm thấy đơn hàng.");

        var blocker = await CheckOrderDeleteBlockersAsync(order, ct);
        if (blocker != null) return Conflict(new { success = false, message = blocker });

        CrudHelpers.SoftDelete(order, User);
        await _context.SaveChangesAsync(ct);
        return Ok(new { success = true, message = $"Đã xóa mềm đơn hàng {order.OrderCode}." });
    }

    [HttpPost("{id}/restore")]
    [Authorize(Roles = "Admin,Dispatcher")]
    public async Task<IActionResult> RestoreOrder(Guid id, CancellationToken ct)
    {
        var order = await _context.Orders.IgnoreQueryFilters().FirstOrDefaultAsync(o => o.Id == id && o.IsDeleted, ct);
        if (order == null) return NotFound("Không tìm thấy đơn hàng đã xóa.");

        CrudHelpers.Restore(order);
        await _context.SaveChangesAsync(ct);
        return Ok(new { success = true, order });
    }

    [HttpPost("bulk-delete")]
    [Authorize(Roles = "Admin,Dispatcher")]
    public async Task<IActionResult> BulkSoftDeleteOrders([FromBody] BulkIdsRequest request, CancellationToken ct)
    {
        if (request.Ids.Count == 0) return BadRequest(new { message = "Chưa chọn đơn hàng nào." });

        var orders = await _context.Orders
            .Include(o => o.PodRecord)
            .Where(o => request.Ids.Contains(o.Id))
            .ToListAsync(ct);

        var blocked = new List<string>();
        foreach (var o in orders)
        {
            var blocker = await CheckOrderDeleteBlockersAsync(o, ct);
            if (blocker != null) blocked.Add($"{o.OrderCode}: {blocker}");
            else CrudHelpers.SoftDelete(o, User);
        }

        if (blocked.Count > 0)
        {
            return Conflict(new { success = false, message = string.Join(" | ", blocked) });
        }

        await _context.SaveChangesAsync(ct);
        return Ok(new { success = true, deletedCount = orders.Count });
    }

    [HttpPost("import")]
    [Authorize(Roles = "Admin,Dispatcher")]
    public async Task<IActionResult> ImportOrders([FromBody] List<OrderSaveRequest> rows, [FromQuery] bool dryRun = false, CancellationToken ct = default)
    {
        var errors = new List<object>();
        var validOrders = new List<Order>();

        for (int i = 0; i < rows.Count; i++)
        {
            var err = await ValidateOrderRequestAsync(rows[i], null, ct);
            if (err != null)
            {
                errors.Add(new { rowIndex = i + 1, orderCode = rows[i].OrderCode, error = err });
                continue;
            }

            var code = string.IsNullOrWhiteSpace(rows[i].OrderCode)
                ? $"ĐH-{DateTime.UtcNow:yyyy}-{(100000 + i):D6}"
                : rows[i].OrderCode!.Trim();

            validOrders.Add(new Order
            {
                OrderCode = code,
                CustomerId = rows[i].CustomerId,
                RequiredVehicleType = rows[i].RequiredVehicleType,
                TotalWeightKg = rows[i].TotalWeightKg,
                TotalVolumeCbm = rows[i].TotalVolumeCbm,
                PickupAddress = rows[i].PickupAddress.Trim(),
                PickupWindowStartUtc = rows[i].PickupWindowStartUtc,
                PickupWindowEndUtc = rows[i].PickupWindowEndUtc,
                PickupContactName = rows[i].PickupContactName.Trim(),
                PickupContactPhone = rows[i].PickupContactPhone.Trim(),
                DeliveryAddress = rows[i].DeliveryAddress.Trim(),
                DeliveryWindowStartUtc = rows[i].DeliveryWindowStartUtc,
                DeliveryWindowEndUtc = rows[i].DeliveryWindowEndUtc,
                DeliveryContactName = rows[i].DeliveryContactName.Trim(),
                DeliveryContactPhone = rows[i].DeliveryContactPhone.Trim(),
                FreightAmountVnd = rows[i].FreightAmountVnd,
                Notes = rows[i].Notes?.Trim() ?? string.Empty,
                Status = rows[i].IsDraft ? OrderStatus.Draft : OrderStatus.PendingDispatch
            });
        }

        if (!dryRun && validOrders.Count > 0 && errors.Count == 0)
        {
            _context.Orders.AddRange(validOrders);
            await _context.SaveChangesAsync(ct);
        }

        return Ok(new
        {
            dryRun,
            totalRows = rows.Count,
            validCount = validOrders.Count,
            errorCount = errors.Count,
            errors
        });
    }

    [HttpPost("{id}/transition")]
    [Authorize]
    public async Task<IActionResult> TransitionStatus(Guid id, [FromBody] OrderTransitionRequest request, CancellationToken ct)
    {
        var order = await _context.Orders.FirstOrDefaultAsync(o => o.Id == id, ct);
        if (order == null) return NotFound("Không tìm thấy đơn hàng.");

        var conflict = CrudHelpers.CheckConcurrency(order, Request, request.Version);
        if (conflict != null) return conflict;

        var actorRole = CrudHelpers.ParseActorRole(User);
        OrderStateMachine.Transition(order, request.TargetStatus, actorRole, request.Reason);
        await _context.SaveChangesAsync(ct);

        return Ok(new
        {
            orderId = order.Id,
            newStatus = order.Status.ToString(),
            version = order.Version,
            updatedAtUtc = order.UpdatedAtUtc
        });
    }

    private async Task<List<Order>> QueryOrdersAsync(
        OrderStatus? status,
        Guid? customerId,
        DateTime? fromDate,
        DateTime? toDate,
        string? search,
        bool includeDeleted,
        int maxRows,
        CancellationToken ct)
    {
        IQueryable<Order> q = includeDeleted
            ? _context.Orders.IgnoreQueryFilters()
                .Where(o => !_tenantService.TenantId.HasValue || o.TenantId == _tenantService.TenantId.Value)
            : _context.Orders;

        var query = q
            .Include(o => o.Customer)
            .Include(o => o.Trip).ThenInclude(t => t!.Vehicle)
            .Include(o => o.Trip).ThenInclude(t => t!.Driver)
            .AsNoTracking();

        if (status.HasValue) query = query.Where(o => o.Status == status.Value);
        if (customerId.HasValue) query = query.Where(o => o.CustomerId == customerId.Value);
        if (fromDate.HasValue) query = query.Where(o => o.CreatedAtUtc >= fromDate.Value);
        if (toDate.HasValue) query = query.Where(o => o.CreatedAtUtc <= toDate.Value);

        var list = await query.OrderByDescending(o => o.CreatedAtUtc).Take(maxRows).ToListAsync(ct);
        var normSearch = VietnameseTextHelper.NormalizeForSearch(search);
        if (!string.IsNullOrEmpty(normSearch))
        {
            list = list.Where(o =>
                VietnameseTextHelper.ContainsIgnoreDiacritics(o.OrderCode, normSearch) ||
                VietnameseTextHelper.ContainsIgnoreDiacritics(o.PickupAddress, normSearch) ||
                VietnameseTextHelper.ContainsIgnoreDiacritics(o.DeliveryAddress, normSearch) ||
                VietnameseTextHelper.ContainsIgnoreDiacritics(o.Customer?.Name, normSearch) ||
                VietnameseTextHelper.ContainsIgnoreDiacritics(o.PickupContactPhone, normSearch) ||
                VietnameseTextHelper.ContainsIgnoreDiacritics(o.DeliveryContactPhone, normSearch))
                .ToList();
        }
        return list;
    }

    private async Task<string?> ValidateOrderRequestAsync(OrderSaveRequest req, Guid? excludeOrderId, CancellationToken ct)
    {
        if (req.CustomerId == Guid.Empty) return "Vui lòng chọn khách hàng.";
        var custExists = await _context.Customers.AnyAsync(c => c.Id == req.CustomerId && c.IsActive, ct);
        if (!custExists) return "Khách hàng không tồn tại hoặc đã ngừng hoạt động.";

        if (req.TotalWeightKg <= 0) return "Trọng lượng hàng hóa phải lớn hơn 0 kg.";
        if (req.TotalVolumeCbm < 0) return "Thể tích hàng hóa không được âm.";
        if (req.FreightAmountVnd < 0) return "Cước vận chuyển không được âm.";
        if (string.IsNullOrWhiteSpace(req.PickupAddress)) return "Địa chỉ lấy hàng là bắt buộc.";
        if (string.IsNullOrWhiteSpace(req.DeliveryAddress)) return "Địa chỉ giao hàng là bắt buộc.";
        if (req.DeliveryWindowEndUtc < req.PickupWindowStartUtc)
            return "Giờ giao hàng dự kiến phải lớn hơn hoặc bằng giờ lấy hàng.";

        if (!string.IsNullOrWhiteSpace(req.OrderCode))
        {
            var code = req.OrderCode.Trim();
            var dup = await _context.Orders.AnyAsync(o => o.OrderCode == code && (!excludeOrderId.HasValue || o.Id != excludeOrderId.Value), ct);
            if (dup) return $"Mã đơn hàng '{code}' đã tồn tại.";
        }

        return null;
    }

    private async Task<string?> CheckOrderDeleteBlockersAsync(Order order, CancellationToken ct)
    {
        if (order.Status is OrderStatus.InTransitToPickup or OrderStatus.LoadingCargo or OrderStatus.InTransitDelivery)
            return "Đơn hàng đang trên đường vận chuyển, không thể xóa.";
        if (order.PodRecord != null)
            return "Đơn hàng đã có biên bản giao nhận ePOD, không thể xóa.";
        var hasInvoice = await _context.Invoices.AnyAsync(i => i.OrderId == order.Id, ct);
        if (hasInvoice)
            return "Đơn hàng đã phát hành hóa đơn cước, không thể xóa.";
        return null;
    }
}
