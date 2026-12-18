using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using VDBus.Application.Common.Interfaces;
using VDBus.Domain.Entities;
using VDBus.Domain.Enums;

namespace VDBus.Api.Controllers;

/// <summary>
/// Quan tri he thong: co cau to chuc, quy trinh phe duyet, danh muc dung chung,
/// trung tam thong bao, API/webhook, quan ly tich hop, sao luu, cau hinh doanh nghiep,
/// multi-tenant va pham vi quyen du lieu.
/// </summary>
[ApiController]
[Route("api/v1/admin")]
[Authorize]
public class AdminController : ControllerBase
{
    private readonly IApplicationDbContext _context;

    public AdminController(IApplicationDbContext context)
    {
        _context = context;
    }

    // ======================= Co cau to chuc =======================

    [HttpGet("organization-units")]
    public async Task<ActionResult<IReadOnlyList<OrganizationUnit>>> GetOrgUnits(CancellationToken ct)
    {
        var list = await _context.OrganizationUnits
            .AsNoTracking()
            .OrderBy(o => o.Code)
            .ToListAsync(ct);
        return Ok(list);
    }

    [HttpPost("organization-units")]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<OrganizationUnit>> CreateOrgUnit([FromBody] OrganizationUnit unit, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(unit.Code))
            unit.Code = $"DONVI-{Guid.NewGuid().ToString("N")[..6].ToUpperInvariant()}";
        _context.OrganizationUnits.Add(unit);
        await _context.SaveChangesAsync(ct);
        return Ok(unit);
    }

    [HttpPut("organization-units/{id}")]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<OrganizationUnit>> UpdateOrgUnit(Guid id, [FromBody] OrganizationUnit update, CancellationToken ct)
    {
        var unit = await _context.OrganizationUnits.FirstOrDefaultAsync(o => o.Id == id, ct);
        if (unit == null) return NotFound("Không tìm thấy đơn vị tổ chức.");
        unit.Name = update.Name;
        unit.ParentId = update.ParentId;
        unit.ParentName = update.ParentName;
        unit.Address = update.Address;
        unit.Province = update.Province;
        unit.ManagerUserId = update.ManagerUserId;
        unit.ManagerName = update.ManagerName;
        unit.Headcount = update.Headcount;
        unit.IsActive = update.IsActive;
        unit.UpdatedAtUtc = DateTime.UtcNow;
        await _context.SaveChangesAsync(ct);
        return Ok(unit);
    }

    // ======================= Quy trinh phe duyet =======================

    [HttpGet("approval-workflows")]
    public async Task<ActionResult<IReadOnlyList<ApprovalWorkflow>>> GetApprovalWorkflows(CancellationToken ct)
    {
        var list = await _context.ApprovalWorkflows
            .AsNoTracking()
            .OrderBy(w => w.Name)
            .ToListAsync(ct);
        return Ok(list);
    }

    [HttpPost("approval-workflows")]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<ApprovalWorkflow>> CreateApprovalWorkflow([FromBody] ApprovalWorkflow workflow, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(workflow.WorkflowCode))
            workflow.WorkflowCode = $"QPD-{Guid.NewGuid().ToString("N")[..8].ToUpperInvariant()}";
        _context.ApprovalWorkflows.Add(workflow);
        await _context.SaveChangesAsync(ct);
        return Ok(workflow);
    }

    [HttpGet("approval-requests")]
    public async Task<ActionResult<IReadOnlyList<ApprovalRequest>>> GetApprovalRequests(ApprovalStatus? status, CancellationToken ct)
    {
        var query = _context.ApprovalRequests.AsNoTracking().AsQueryable();
        if (status.HasValue) query = query.Where(r => r.Status == status.Value);
        var list = await query.OrderByDescending(r => r.RequestedAtUtc).ToListAsync(ct);
        return Ok(list);
    }

    [HttpPost("approval-requests")]
    [Authorize(Roles = "Admin,Dispatcher,Accountant,FleetManager")]
    public async Task<ActionResult<ApprovalRequest>> CreateApprovalRequest([FromBody] ApprovalRequest request, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(request.RequestCode))
            request.RequestCode = $"YPD-{DateTime.UtcNow:yyyyMMdd}-{Guid.NewGuid().ToString("N")[..6]}";
        request.Status = ApprovalStatus.Pending;
        request.RequestedAtUtc = DateTime.UtcNow;
        _context.ApprovalRequests.Add(request);
        await _context.SaveChangesAsync(ct);
        return Ok(request);
    }

    [HttpPut("approval-requests/{id}/decide")]
    [Authorize(Roles = "Admin,Dispatcher,Accountant,FleetManager")]
    public async Task<ActionResult<ApprovalRequest>> DecideApprovalRequest(Guid id, [FromBody] ApprovalDecisionRequest decision, CancellationToken ct)
    {
        var request = await _context.ApprovalRequests.FirstOrDefaultAsync(r => r.Id == id, ct);
        if (request == null) return NotFound("Không tìm thấy yêu cầu phê duyệt.");
        request.Status = decision.Approve ? ApprovalStatus.Approved : ApprovalStatus.Rejected;
        request.DecidedAtUtc = DateTime.UtcNow;
        request.DecidedByUserId = decision.DecidedByUserId;
        request.DecisionNote = decision.Note;
        await _context.SaveChangesAsync(ct);
        return Ok(request);
    }

    // ======================= Danh muc dung chung =======================

    [HttpGet("catalogs")]
    public async Task<ActionResult<IReadOnlyList<CommonCatalog>>> GetCatalogs(CommonCatalogType? type, CancellationToken ct)
    {
        var query = _context.CommonCatalogs.AsNoTracking().AsQueryable();
        if (type.HasValue) query = query.Where(c => c.Type == type.Value);
        var list = await query.OrderBy(c => c.Type).ThenBy(c => c.SortOrder).ToListAsync(ct);
        return Ok(list);
    }

    [HttpPost("catalogs")]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<CommonCatalog>> CreateCatalog([FromBody] CommonCatalog catalog, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(catalog.Code))
            catalog.Code = $"DM-{Guid.NewGuid().ToString("N")[..8].ToUpperInvariant()}";
        _context.CommonCatalogs.Add(catalog);
        await _context.SaveChangesAsync(ct);
        return Ok(catalog);
    }

    // ======================= Trung tam thong bao =======================

    [HttpGet("notifications")]
    public async Task<ActionResult<IReadOnlyList<NotificationMessage>>> GetNotifications(NotificationStatus? status, CancellationToken ct)
    {
        var query = _context.NotificationMessages.AsNoTracking().AsQueryable();
        if (status.HasValue) query = query.Where(n => n.Status == status.Value);
        var list = await query.OrderByDescending(n => n.CreatedAtUtc).ToListAsync(ct);
        return Ok(list);
    }

    [HttpPost("notifications")]
    [Authorize(Roles = "Admin,Dispatcher,Accountant,FleetManager")]
    public async Task<ActionResult<NotificationMessage>> SendNotification([FromBody] NotificationMessage notification, CancellationToken ct)
    {
        notification.Status = NotificationStatus.Queued;
        _context.NotificationMessages.Add(notification);
        await _context.SaveChangesAsync(ct);
        return Ok(notification);
    }

    [HttpPut("notifications/{id}/read")]
    public async Task<ActionResult<NotificationMessage>> MarkNotificationRead(Guid id, CancellationToken ct)
    {
        var notification = await _context.NotificationMessages.FirstOrDefaultAsync(n => n.Id == id, ct);
        if (notification == null) return NotFound("Không tìm thấy thông báo.");
        notification.Status = NotificationStatus.Read;
        notification.ReadAtUtc = DateTime.UtcNow;
        await _context.SaveChangesAsync(ct);
        return Ok(notification);
    }

    // ======================= API key & Webhook =======================

    [HttpGet("api-keys")]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<IReadOnlyList<ApiKey>>> GetApiKeys(CancellationToken ct)
    {
        var list = await _context.ApiKeys.AsNoTracking().OrderBy(k => k.KeyName).ToListAsync(ct);
        return Ok(list);
    }

    [HttpPost("api-keys")]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<ApiKey>> CreateApiKey([FromBody] ApiKey apiKey, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(apiKey.KeyValue))
        {
            apiKey.KeyValue = $"vdbus_{Guid.NewGuid().ToString("N")}";
            apiKey.KeyPrefix = apiKey.KeyValue[..10];
        }
        _context.ApiKeys.Add(apiKey);
        await _context.SaveChangesAsync(ct);
        return Ok(apiKey);
    }

    [HttpDelete("api-keys/{id}")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> RevokeApiKey(Guid id, CancellationToken ct)
    {
        var apiKey = await _context.ApiKeys.FirstOrDefaultAsync(k => k.Id == id, ct);
        if (apiKey == null) return NotFound("Không tìm thấy API key.");
        apiKey.IsActive = false;
        await _context.SaveChangesAsync(ct);
        return Ok();
    }

    [HttpGet("webhooks")]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<IReadOnlyList<WebhookEndpoint>>> GetWebhooks(CancellationToken ct)
    {
        var list = await _context.WebhookEndpoints.AsNoTracking().OrderBy(w => w.Name).ToListAsync(ct);
        return Ok(list);
    }

    [HttpPost("webhooks")]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<WebhookEndpoint>> CreateWebhook([FromBody] WebhookEndpoint webhook, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(webhook.Secret))
            webhook.Secret = $"whsec_{Guid.NewGuid().ToString("N")}";
        _context.WebhookEndpoints.Add(webhook);
        await _context.SaveChangesAsync(ct);
        return Ok(webhook);
    }

    // ======================= Quan ly tich hop =======================

    [HttpGet("integrations")]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<IReadOnlyList<IntegrationConfig>>> GetIntegrations(CancellationToken ct)
    {
        var list = await _context.IntegrationConfigs
            .AsNoTracking()
            .OrderBy(i => i.Type)
            .ToListAsync(ct);
        return Ok(list);
    }

    [HttpPost("integrations")]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<IntegrationConfig>> CreateIntegration([FromBody] IntegrationConfig integration, CancellationToken ct)
    {
        _context.IntegrationConfigs.Add(integration);
        await _context.SaveChangesAsync(ct);
        return Ok(integration);
    }

    [HttpPut("integrations/{id}/status")]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<IntegrationConfig>> UpdateIntegrationStatus(Guid id, [FromBody] IntegrationStatus status, CancellationToken ct)
    {
        var integration = await _context.IntegrationConfigs.FirstOrDefaultAsync(i => i.Id == id, ct);
        if (integration == null) return NotFound("Không tìm thấy tích hợp.");
        integration.Status = status;
        integration.UpdatedAtUtc = DateTime.UtcNow;
        await _context.SaveChangesAsync(ct);
        return Ok(integration);
    }

    // ======================= Sao luu & phuc hoi =======================

    [HttpGet("backups")]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<IReadOnlyList<BackupRecord>>> GetBackups(CancellationToken ct)
    {
        var list = await _context.BackupRecords
            .AsNoTracking()
            .OrderByDescending(b => b.StartedAtUtc)
            .ToListAsync(ct);
        return Ok(list);
    }

    [HttpPost("backups")]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<BackupRecord>> CreateBackup([FromBody] BackupRecord backup, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(backup.BackupCode))
            backup.BackupCode = $"BK-{DateTime.UtcNow:yyyyMMdd}-{Guid.NewGuid().ToString("N")[..6]}";
        backup.Status = BackupStatus.InProgress;
        backup.StartedAtUtc = DateTime.UtcNow;
        _context.BackupRecords.Add(backup);
        await _context.SaveChangesAsync(ct);
        return Ok(backup);
    }

    [HttpPut("backups/{id}/status")]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<BackupRecord>> UpdateBackupStatus(Guid id, [FromBody] BackupStatus status, CancellationToken ct)
    {
        var backup = await _context.BackupRecords.FirstOrDefaultAsync(b => b.Id == id, ct);
        if (backup == null) return NotFound("Không tìm thấy bản sao lưu.");
        backup.Status = status;
        if (status == BackupStatus.Completed) backup.CompletedAtUtc = DateTime.UtcNow;
        await _context.SaveChangesAsync(ct);
        return Ok(backup);
    }

    // ======================= Cau hinh doanh nghiep =======================

    [HttpGet("business-rules")]
    public async Task<ActionResult<IReadOnlyList<BusinessRule>>> GetBusinessRules(CancellationToken ct)
    {
        var list = await _context.BusinessRules
            .AsNoTracking()
            .OrderBy(r => r.Priority)
            .ToListAsync(ct);
        return Ok(list);
    }

    [HttpPost("business-rules")]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<BusinessRule>> CreateBusinessRule([FromBody] BusinessRule rule, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(rule.RuleCode))
            rule.RuleCode = $"QR-{Guid.NewGuid().ToString("N")[..8].ToUpperInvariant()}";
        _context.BusinessRules.Add(rule);
        await _context.SaveChangesAsync(ct);
        return Ok(rule);
    }

    [HttpPut("business-rules/{id}/toggle")]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<BusinessRule>> ToggleBusinessRule(Guid id, CancellationToken ct)
    {
        var rule = await _context.BusinessRules.FirstOrDefaultAsync(r => r.Id == id, ct);
        if (rule == null) return NotFound("Không tìm thấy quy tắc.");
        rule.IsActive = !rule.IsActive;
        rule.UpdatedAtUtc = DateTime.UtcNow;
        await _context.SaveChangesAsync(ct);
        return Ok(rule);
    }

    // ======================= Pham vi quyen du lieu =======================

    [HttpGet("data-scopes")]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<IReadOnlyList<DataScopeAssignment>>> GetDataScopes(CancellationToken ct)
    {
        var list = await _context.DataScopeAssignments
            .AsNoTracking()
            .OrderBy(s => s.UserId)
            .ToListAsync(ct);
        return Ok(list);
    }

    [HttpPost("data-scopes")]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<DataScopeAssignment>> CreateDataScope([FromBody] DataScopeAssignment scope, CancellationToken ct)
    {
        _context.DataScopeAssignments.Add(scope);
        await _context.SaveChangesAsync(ct);
        return Ok(scope);
    }

    // ======================= Multi-tenant =======================

    /// <summary>Thông tin công ty (tenant) thuộc phiên đăng nhập hiện tại (chống rò rỉ đa thuê bao).</summary>
    [HttpGet("tenants")]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<IReadOnlyList<object>>> GetTenants(CancellationToken ct)
    {
        var tenantService = HttpContext.RequestServices.GetRequiredService<ICurrentTenantService>();
        var query = _context.Tenants.AsNoTracking();
        if (tenantService.TenantId.HasValue)
            query = query.Where(t => t.Id == tenantService.TenantId.Value);

        var tenants = await query.OrderBy(t => t.Name).ToListAsync(ct);
        return Ok(tenants.Select(t => new
        {
            t.Id,
            t.Name,
            t.Code,
            t.TaxCode,
            t.IsActive,
            t.CreatedAtUtc,
        }));
    }

    /// <summary>Thong ke su dung theo tenant (metering).</summary>
    [HttpGet("tenants/usage")]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<IReadOnlyList<object>>> GetTenantUsage(CancellationToken ct)
    {
        var tenantService = HttpContext.RequestServices.GetRequiredService<ICurrentTenantService>();
        var query = _context.TenantMeteringRecords.AsNoTracking();
        if (tenantService.TenantId.HasValue)
            query = query.Where(m => m.TenantId == tenantService.TenantId.Value);

        var metering = await query
            .OrderByDescending(m => m.MeteredAtUtc)
            .Take(500)
            .ToListAsync(ct);
        return Ok(metering.Select(m => new
        {
            m.TenantId,
            m.MeteredAtUtc,
            m.ActiveVehicleCount,
            m.OrdersThisMonth,
            m.IoTEventsToday,
            m.StorageUsedMb,
            m.IsVehicleQuotaExceeded,
            m.IsOrderQuotaExceeded,
            m.QuotaWarningDetails,
        }));
    }

    // ======================= Cau hinh he thong =======================

    /// <summary>Danh sach cau hinh he thong cua tenant.</summary>
    [HttpGet("settings")]
    public async Task<ActionResult<IReadOnlyList<AppSetting>>> GetSettings(CancellationToken ct)
    {
        var list = await _context.AppSettings
            .AsNoTracking()
            .OrderBy(s => s.Category)
            .ThenBy(s => s.Key)
            .ToListAsync(ct);
        return Ok(list);
    }

    /// <summary>Tao moi mot cau hinh he thong.</summary>
    [HttpPost("settings")]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<AppSetting>> CreateSetting([FromBody] AppSetting setting, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(setting.Key))
            return BadRequest("Khoa cau hinh khong duoc de trong.");
        var existed = await _context.AppSettings
            .AnyAsync(s => s.Key == setting.Key, ct);
        if (existed)
            return Conflict($"Cau hinh '{setting.Key}' da ton tai.");
        _context.AppSettings.Add(setting);
        await _context.SaveChangesAsync(ct);
        return Ok(setting);
    }

    /// <summary>Cập nhật giá trị của một cấu hình.</summary>
    [HttpPut("settings/{id}")]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<AppSetting>> UpdateSetting(Guid id, [FromBody] AppSetting update, CancellationToken ct)
    {
        var setting = await _context.AppSettings.FirstOrDefaultAsync(s => s.Id == id, ct);
        if (setting == null) return NotFound("Không tìm thấy cấu hình.");
        if (!setting.IsEditable)
            return BadRequest("Cấu hình này chỉ đọc, không thể cập nhật.");
        setting.Value = update.Value;
        setting.Description = update.Description;
        setting.Category = update.Category;
        await _context.SaveChangesAsync(ct);
        return Ok(setting);
    }

    /// <summary>Xoá một cấu hình.</summary>
    [HttpDelete("settings/{id}")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> DeleteSetting(Guid id, CancellationToken ct)
    {
        var setting = await _context.AppSettings.FirstOrDefaultAsync(s => s.Id == id, ct);
        if (setting == null) return NotFound("Không tìm thấy cấu hình.");
        if (!setting.IsEditable)
            return BadRequest("Cấu hình này chỉ đọc, không thể xoá.");
        _context.AppSettings.Remove(setting);
        await _context.SaveChangesAsync(ct);
        return NoContent();
    }

    // ======================= Quan ly nguoi dung =======================

    /// <summary>Danh sach nguoi dung trong tenant (chi Admin).</summary>
    [HttpGet("users")]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<IReadOnlyList<object>>> GetUsers(CancellationToken ct)
    {
        var list = await _context.Users
            .AsNoTracking()
            .OrderBy(u => u.FullName)
            .ToListAsync(ct);
        return Ok(list.Select(u => new
        {
            u.Id,
            u.Email,
            u.FullName,
            u.Role,
            u.PhoneNumber,
            u.IsActive,
            u.LastLoginAtUtc,
            u.CreatedAtUtc,
            u.TenantId,
        }));
    }

    /// <summary>Tao tai khoan nguoi dung moi.</summary>
    [HttpPost("users")]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<object>> CreateUser([FromBody] CreateUserRequest request, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(request.Email) || string.IsNullOrWhiteSpace(request.Password))
            return BadRequest("Email va mat khau khong duoc de trong.");

        var email = request.Email.Trim().ToLowerInvariant();
        var existed = await _context.Users.AnyAsync(u => u.Email == email, ct);
        if (existed)
            return Conflict($"Tai khoan '{email}' da ton tai.");

        var hasher = HttpContext.RequestServices.GetRequiredService<IPasswordHasher>();
        var tenantId = await ResolveTenantIdAsync(ct);

        var user = new User
        {
            TenantId = tenantId,
            Email = email,
            FullName = request.FullName?.Trim() ?? email,
            PhoneNumber = request.PhoneNumber?.Trim() ?? string.Empty,
            PasswordHash = hasher.HashPassword(request.Password),
            Role = request.Role,
            IsActive = true,
        };

        _context.Users.Add(user);
        await _context.SaveChangesAsync(ct);

        return Ok(new
        {
            user.Id,
            user.Email,
            user.FullName,
            user.Role,
            user.PhoneNumber,
            user.IsActive,
            user.LastLoginAtUtc,
            user.CreatedAtUtc,
            user.TenantId,
        });
    }

    /// <summary>Kich hoat / vo hieu hoa tai khoan.</summary>
    [HttpPut("users/{id}/status")]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<object>> SetUserStatus(Guid id, [FromBody] SetUserStatusRequest request, CancellationToken ct)
    {
        var user = await _context.Users.FirstOrDefaultAsync(u => u.Id == id, ct);
        if (user == null) return NotFound("Không tìm thấy người dùng.");
        user.IsActive = request.IsActive;
        await _context.SaveChangesAsync(ct);
        return Ok(new { user.Id, user.IsActive });
    }

    private async Task<Guid> ResolveTenantIdAsync(CancellationToken ct)
    {
        var tenantService = HttpContext.RequestServices.GetRequiredService<ICurrentTenantService>();
        if (tenantService.TenantId.HasValue)
            return tenantService.TenantId.Value;

        var first = await _context.Tenants
            .IgnoreQueryFilters()
            .OrderBy(t => t.CreatedAtUtc)
            .Select(t => (Guid?)t.Id)
            .FirstOrDefaultAsync(ct);
        return first ?? Guid.Parse("00000000-0000-0000-0000-000000000001");
    }
}

public class CreateUserRequest
{
    public string Email { get; set; } = string.Empty;
    public string Password { get; set; } = string.Empty;
    public string FullName { get; set; } = string.Empty;
    public string PhoneNumber { get; set; } = string.Empty;
    public UserRole Role { get; set; } = UserRole.Shipper;
}

public class SetUserStatusRequest
{
    public bool IsActive { get; set; } = true;
}

public class ApprovalDecisionRequest
{
    public bool Approve { get; set; }
    public string DecidedByUserId { get; set; } = string.Empty;
    public string Note { get; set; } = string.Empty;
}
