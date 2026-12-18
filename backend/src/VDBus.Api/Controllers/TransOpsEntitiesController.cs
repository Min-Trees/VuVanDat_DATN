using System;
using System.Collections.Generic;
using System.IO;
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

namespace VDBus.Api.Controllers;

public class UploadProofRequest
{
    public string FileName { get; set; } = "proof.jpg";
    public string Base64Content { get; set; } = string.Empty;
}

[ApiController]
[Route("api/v1/transops")]
[Authorize]
public class TransOpsEntitiesController : ControllerBase
{
    private readonly IApplicationDbContext _context;

    public TransOpsEntitiesController(IApplicationDbContext context)
    {
        _context = context;
    }

    // ---- Tuyến đường chuẩn & Bảng giá ----

    [HttpGet("routes")]
    public async Task<ActionResult<PagedResult<TransportRoute>>> GetRoutes([FromQuery] PagedRequest paging, CancellationToken ct)
    {
        var list = await _context.TransportRoutes.AsNoTracking().ToListAsync(ct);
        var norm = VietnameseTextHelper.NormalizeForSearch(paging.Search);
        if (!string.IsNullOrEmpty(norm))
        {
            list = list.Where(r =>
                VietnameseTextHelper.ContainsIgnoreDiacritics(r.RouteCode, norm) ||
                VietnameseTextHelper.ContainsIgnoreDiacritics(r.Name, norm) ||
                VietnameseTextHelper.ContainsIgnoreDiacritics(r.OriginProvince, norm) ||
                VietnameseTextHelper.ContainsIgnoreDiacritics(r.DestinationProvince, norm)).ToList();
        }
        var sorters = new Dictionary<string, Func<TransportRoute, object?>>(StringComparer.OrdinalIgnoreCase)
        {
            ["routeCode"] = r => r.RouteCode,
            ["name"] = r => r.Name,
            ["standardDistanceKm"] = r => r.StandardDistanceKm,
        };
        return Ok(VietnameseTextHelper.SortAndPage(list, paging, sorters, "routeCode:asc"));
    }

    [HttpGet("tariffs")]
    public async Task<ActionResult<IReadOnlyList<TariffTier>>> GetTariffs([FromQuery] Guid? routeId, CancellationToken ct)
    {
        var q = _context.TariffTiers.AsNoTracking();
        if (routeId.HasValue) q = q.Where(t => t.TransportRouteId == routeId.Value);
        return Ok(await q.OrderBy(t => t.VehicleType).ThenBy(t => t.MinWeightKg).ToListAsync(ct));
    }

    // ---- Điểm giao nhận của Khách hàng ----

    [HttpGet("customer-locations")]
    public async Task<ActionResult<IReadOnlyList<CustomerLocation>>> GetCustomerLocations([FromQuery] Guid? customerId, CancellationToken ct)
    {
        var q = _context.CustomerLocations.AsNoTracking();
        if (customerId.HasValue) q = q.Where(x => x.CustomerId == customerId.Value);
        return Ok(await q.OrderBy(x => x.Name).ToListAsync(ct));
    }

    // ---- Chi phí chuyến & Phiếu chi tài xế (duyệt & khóa sau khi chốt) ----

    [HttpGet("trip-expenses")]
    public async Task<ActionResult<IReadOnlyList<TripExpense>>> GetTripExpenses([FromQuery] Guid? tripId, CancellationToken ct)
    {
        var q = _context.TripExpenses.AsNoTracking();
        if (tripId.HasValue) q = q.Where(e => e.TripId == tripId.Value);
        return Ok(await q.OrderByDescending(e => e.CreatedAtUtc).ToListAsync(ct));
    }

    [HttpPost("trip-expenses")]
    [Authorize(Roles = "Driver,Admin,Dispatcher,Accountant")]
    public async Task<ActionResult<TripExpense>> CreateTripExpense([FromBody] TripExpense input, CancellationToken ct)
    {
        if (input.TripId == Guid.Empty || input.AmountVnd <= 0)
            return BadRequest(new { success = false, message = "Chuyến xe và số tiền chi (> 0) là bắt buộc." });

        input.ExpenseCode = string.IsNullOrWhiteSpace(input.ExpenseCode)
            ? await CrudHelpers.GenerateSequentialCodeAsync(_context.TripExpenses.IgnoreQueryFilters().Select(e => e.ExpenseCode), "PC", ct)
            : input.ExpenseCode.Trim();
        input.ApprovalStatus = "Pending";
        input.IsLocked = false;
        _context.TripExpenses.Add(input);
        await _context.SaveChangesAsync(ct);
        return Ok(input);
    }

    [HttpPut("trip-expenses/{id}")]
    [Authorize(Roles = "Driver,Admin,Dispatcher,Accountant")]
    public async Task<IActionResult> UpdateTripExpense(Guid id, [FromBody] TripExpense input, CancellationToken ct)
    {
        var existing = await _context.TripExpenses.FirstOrDefaultAsync(e => e.Id == id, ct);
        if (existing == null) return NotFound("Không tìm thấy phiếu chi.");
        if (existing.IsLocked || existing.ApprovalStatus == "Approved")
            return Conflict(new { success = false, message = "Phiếu đã duyệt và chốt không thể sửa. Vui lòng tạo phiếu điều chỉnh mới." });

        existing.Category = input.Category;
        existing.AmountVnd = input.AmountVnd;
        existing.Description = input.Description;
        existing.ReceiptUrl = input.ReceiptUrl;
        await _context.SaveChangesAsync(ct);
        return Ok(existing);
    }

    [HttpPost("trip-expenses/{id}/approve")]
    [Authorize(Roles = "Admin,Accountant")]
    public async Task<IActionResult> ApproveTripExpense(Guid id, [FromBody] bool approve = true, CancellationToken ct = default)
    {
        var existing = await _context.TripExpenses.FirstOrDefaultAsync(e => e.Id == id, ct);
        if (existing == null) return NotFound("Không tìm thấy phiếu chi.");
        if (existing.IsLocked)
            return Conflict(new { success = false, message = "Phiếu chi đã chốt sổ." });

        existing.ApprovalStatus = approve ? "Approved" : "Rejected";
        existing.ApprovedBy = CrudHelpers.GetActorId(User);
        existing.ApprovedAtUtc = DateTime.UtcNow;
        existing.IsLocked = approve;
        await _context.SaveChangesAsync(ct);
        return Ok(existing);
    }

    // ---- Chat hỗ trợ Tài xế <-> Điều phối theo chuyến ----

    [HttpGet("chat/{tripId}")]
    public async Task<ActionResult<IReadOnlyList<DriverChatMessage>>> GetTripChat(Guid tripId, CancellationToken ct)
    {
        return Ok(await _context.DriverChatMessages
            .AsNoTracking()
            .Where(m => m.TripId == tripId)
            .OrderBy(m => m.SentAtUtc)
            .ToListAsync(ct));
    }

    [HttpPost("chat/{tripId}")]
    public async Task<ActionResult<DriverChatMessage>> SendTripChat(Guid tripId, [FromBody] DriverChatMessage input, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(input.Message))
            return BadRequest(new { success = false, message = "Nội dung tin nhắn không được trống." });

        var msg = new DriverChatMessage
        {
            TripId = tripId,
            SenderUserId = CrudHelpers.GetActorId(User),
            SenderName = string.IsNullOrWhiteSpace(input.SenderName) ? CrudHelpers.GetActorId(User) : input.SenderName,
            SenderRole = CrudHelpers.ParseActorRole(User).ToString(),
            Message = input.Message.Trim(),
            AttachmentUrl = input.AttachmentUrl,
            SentAtUtc = DateTime.UtcNow,
        };
        _context.DriverChatMessages.Add(msg);
        await _context.SaveChangesAsync(ct);
        return Ok(msg);
    }

    // ---- Ma trận phân quyền RBAC ----

    [HttpGet("role-permissions")]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<IReadOnlyList<RolePermissionEntry>>> GetRolePermissions(CancellationToken ct)
    {
        return Ok(await _context.RolePermissionEntries.AsNoTracking().OrderBy(r => r.RoleName).ThenBy(r => r.ModuleCode).ToListAsync(ct));
    }

    // ---- Đồng bộ Delta hai chiều (App <-> Backend <-> Web Admin) ----

    [HttpGet("sync/delta")]
    public async Task<IActionResult> GetSyncDelta([FromQuery] DateTime? updatedSince, [FromQuery] Guid? tripId, CancellationToken ct)
    {
        var since = updatedSince ?? DateTime.UtcNow.AddMinutes(-30);
        var email = User.FindFirst(ClaimTypes.Email)?.Value;

        var driver = string.IsNullOrWhiteSpace(email)
            ? null
            : await _context.Drivers.AsNoTracking().FirstOrDefaultAsync(d => d.Email == email, ct);

        Trip? activeTrip = null;
        if (tripId.HasValue)
        {
            activeTrip = await _context.Trips
                .Include(t => t.Stops)
                .Include(t => t.Orders)
                .Include(t => t.Vehicle)
                .AsNoTracking()
                .FirstOrDefaultAsync(t => t.Id == tripId.Value, ct);
        }
        else if (driver != null)
        {
            activeTrip = await _context.Trips
                .Include(t => t.Stops)
                .Include(t => t.Orders)
                .Include(t => t.Vehicle)
                .AsNoTracking()
                .Where(t => t.DriverId == driver.Id && (t.Status == TripStatus.Scheduled || t.Status == TripStatus.InProgress))
                .OrderByDescending(t => t.UpdatedAtUtc ?? t.CreatedAtUtc)
                .FirstOrDefaultAsync(ct);
        }

        var openSos = await _context.SosRequests
            .AsNoTracking()
            .Where(s => (driver == null || s.DriverId == driver.Id) && (s.UpdatedAtUtc ?? s.TriggeredAtUtc) >= since)
            .OrderByDescending(s => s.TriggeredAtUtc)
            .Take(10)
            .ToListAsync(ct);

        var recentMessages = activeTrip == null
            ? new List<DriverChatMessage>()
            : await _context.DriverChatMessages
                .AsNoTracking()
                .Where(m => m.TripId == activeTrip.Id && m.SentAtUtc >= since)
                .OrderBy(m => m.SentAtUtc)
                .ToListAsync(ct);

        var recentExpenses = activeTrip == null
            ? new List<TripExpense>()
            : await _context.TripExpenses
                .AsNoTracking()
                .Where(e => e.TripId == activeTrip.Id && (e.UpdatedAtUtc ?? e.CreatedAtUtc) >= since)
                .ToListAsync(ct);

        return Ok(new
        {
            serverUtc = DateTime.UtcNow,
            activeTrip,
            openSos,
            recentMessages,
            recentExpenses
        });
    }

    // ---- Tải ảnh / chứng từ dạng Base64 an toàn ----

    [HttpPost("upload")]
    public async Task<IActionResult> UploadProofFile([FromBody] UploadProofRequest req, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(req.Base64Content))
            return BadRequest(new { success = false, message = "Nội dung tệp rỗng." });

        var cleaned = req.Base64Content.Contains(',')
            ? req.Base64Content.Split(',', 2)[1]
            : req.Base64Content;

        byte[] bytes;
        try
        {
            bytes = Convert.FromBase64String(cleaned);
        }
        catch
        {
            return BadRequest(new { success = false, message = "Chuỗi Base64 không hợp lệ." });
        }

        if (bytes.Length > 8 * 1024 * 1024)
            return BadRequest(new { success = false, message = "Kích thước ảnh tối đa 8 MB." });

        var uploadsDir = Path.Combine(Directory.GetCurrentDirectory(), "wwwroot", "uploads");
        Directory.CreateDirectory(uploadsDir);
        var ext = Path.GetExtension(req.FileName);
        if (string.IsNullOrWhiteSpace(ext) || ext.Length > 6) ext = ".jpg";
        var safeName = $"proof_{DateTime.UtcNow:yyyyMMddHHmmss}_{Guid.NewGuid():N}{ext}";
        var fullPath = Path.Combine(uploadsDir, safeName);
        await System.IO.File.WriteAllBytesAsync(fullPath, bytes, ct);

        return Ok(new { success = true, url = $"/uploads/{safeName}", sizeBytes = bytes.Length });
    }
}
