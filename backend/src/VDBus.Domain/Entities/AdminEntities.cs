using System;
using VDBus.Domain.Common;
using VDBus.Domain.Enums;

namespace VDBus.Domain.Entities;

/// <summary>Don vi to chuc trong co cau (cong ty, chi nhanh, phong ban).</summary>
public class OrganizationUnit : BaseEntity, ITenantEntity
{
    public Guid TenantId { get; set; }
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public OrgUnitLevel Level { get; set; } = OrgUnitLevel.Department;

    public Guid? ParentId { get; set; }
    public string ParentName { get; set; } = string.Empty;
    public string Address { get; set; } = string.Empty;
    public string Province { get; set; } = string.Empty;
    public string ManagerUserId { get; set; } = string.Empty;
    public string ManagerName { get; set; } = string.Empty;
    public string ManagerPhone { get; set; } = string.Empty;

    public int Headcount { get; set; }
    public bool IsActive { get; set; } = true;
    public string Notes { get; set; } = string.Empty;
}

/// <summary>Quy trinh phê duyet.</summary>
public class ApprovalWorkflow : BaseEntity, ITenantEntity
{
    public Guid TenantId { get; set; }
    public string WorkflowCode { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public ApprovalType Type { get; set; } = ApprovalType.Quotation;
    public WorkflowStatus Status { get; set; } = WorkflowStatus.Draft;

    public int RequiredLevelCount { get; set; }
    public string RequiredRolesCsv { get; set; } = string.Empty;
    public decimal AmountThresholdVnd { get; set; }
    public bool RequireAllLevels { get; set; } = true;
    public string Notes { get; set; } = string.Empty;
}

/// <summary>Yeu cau phê duyet cu the.</summary>
public class ApprovalRequest : BaseEntity, ITenantEntity
{
    public Guid TenantId { get; set; }
    public string RequestCode { get; set; } = string.Empty;
    public Guid? WorkflowId { get; set; }
    public ApprovalType Type { get; set; } = ApprovalType.Quotation;
    public ApprovalStatus Status { get; set; } = ApprovalStatus.Pending;

    public string ReferenceId { get; set; } = string.Empty;
    public string ReferenceCode { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public decimal AmountVnd { get; set; }

    public Guid RequestedByUserId { get; set; }
    public string RequestedByName { get; set; } = string.Empty;
    public DateTime RequestedAtUtc { get; set; } = DateTime.UtcNow;
    public DateTime? DecidedAtUtc { get; set; }
    public string DecidedByUserId { get; set; } = string.Empty;
    public string DecisionNote { get; set; } = string.Empty;
    public int CurrentLevel { get; set; } = 1;
    public string Notes { get; set; } = string.Empty;
}

/// <summary>Danh muc dung chung.</summary>
public class CommonCatalog : BaseEntity, ITenantEntity
{
    public Guid TenantId { get; set; }
    public CommonCatalogType Type { get; set; } = CommonCatalogType.Route;
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string ParentCode { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public decimal SortOrder { get; set; }
    public bool IsActive { get; set; } = true;
    public string Notes { get; set; } = string.Empty;
}

/// <summary>Trung tam thong bao.</summary>
public class NotificationMessage : BaseEntity, ITenantEntity
{
    public Guid TenantId { get; set; }
    public string Title { get; set; } = string.Empty;
    public string Body { get; set; } = string.Empty;
    public NotificationChannel Channel { get; set; } = NotificationChannel.InApp;
    public NotificationStatus Status { get; set; } = NotificationStatus.Queued;

    public string RecipientUserId { get; set; } = string.Empty;
    public string RecipientAddress { get; set; } = string.Empty;
    public string Category { get; set; } = string.Empty;
    public string ReferenceType { get; set; } = string.Empty;
    public string ReferenceId { get; set; } = string.Empty;
    public int Priority { get; set; }

    public DateTime? SentAtUtc { get; set; }
    public DateTime? ReadAtUtc { get; set; }
    public string ErrorMessage { get; set; } = string.Empty;
    public string Notes { get; set; } = string.Empty;
}

/// <summary>API key cho he thong ben ngoai.</summary>
public class ApiKey : BaseEntity, ITenantEntity
{
    public Guid TenantId { get; set; }
    public string KeyName { get; set; } = string.Empty;
    public string KeyValue { get; set; } = string.Empty;
    public string KeyPrefix { get; set; } = string.Empty;
    public string[] AllowedEndpoints { get; set; } = Array.Empty<string>();
    public int RateLimitPerMinute { get; set; } = 60;
    public DateTime? ExpiresAtUtc { get; set; }
    public bool IsActive { get; set; } = true;
    public string CreatedByUserId { get; set; } = string.Empty;
}

/// <summary>Webhook luu su kien.</summary>
public class WebhookEndpoint : BaseEntity, ITenantEntity
{
    public Guid TenantId { get; set; }
    public string Name { get; set; } = string.Empty;
    public string Url { get; set; } = string.Empty;
    public string Secret { get; set; } = string.Empty;
    public string[] Events { get; set; } = Array.Empty<string>();
    public bool IsActive { get; set; } = true;
    public int FailureCount { get; set; }
    public DateTime? LastTriggeredAtUtc { get; set; }
    public string Notes { get; set; } = string.Empty;
}

/// <summary>Quan ly tich hop.</summary>
public class IntegrationConfig : BaseEntity, ITenantEntity
{
    public Guid TenantId { get; set; }
    public string Name { get; set; } = string.Empty;
    public IntegrationType Type { get; set; } = IntegrationType.GPS;
    public IntegrationStatus Status { get; set; } = IntegrationStatus.Active;

    public string BaseUrl { get; set; } = string.Empty;
    public string ApiKey { get; set; } = string.Empty;
    public string ConfigJson { get; set; } = string.Empty;
    public string[] SupportedFeatures { get; set; } = Array.Empty<string>();
    public bool IsSandbox { get; set; }
    public DateTime? LastSyncAtUtc { get; set; }
    public string LastErrorMessage { get; set; } = string.Empty;
    public string Notes { get; set; } = string.Empty;
}

/// <summary>Sao luu du lieu.</summary>
public class BackupRecord : BaseEntity, ITenantEntity
{
    public Guid TenantId { get; set; }
    public string BackupCode { get; set; } = string.Empty;
    public BackupType Type { get; set; } = BackupType.Full;
    public BackupStatus Status { get; set; } = BackupStatus.InProgress;

    public DateTime StartedAtUtc { get; set; } = DateTime.UtcNow;
    public DateTime? CompletedAtUtc { get; set; }
    public long SizeBytes { get; set; }
    public string FilePath { get; set; } = string.Empty;
    public string StorageLocation { get; set; } = string.Empty;
    public string Checksum { get; set; } = string.Empty;
    public string ErrorMessage { get; set; } = string.Empty;
    public string Notes { get; set; } = string.Empty;
}

/// <summary>Cau hinh quy tac doanh nghiep.</summary>
public class BusinessRule : BaseEntity, ITenantEntity
{
    public Guid TenantId { get; set; }
    public string RuleCode { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public BusinessRuleType Type { get; set; } = BusinessRuleType.Dispatch;
    public ScopeLevel Scope { get; set; } = ScopeLevel.Tenant;

    public string ConditionExpression { get; set; } = string.Empty;
    public string ActionExpression { get; set; } = string.Empty;
    public decimal ThresholdValue { get; set; }
    public bool IsActive { get; set; } = true;
    public int Priority { get; set; }
    public DateTime? EffectiveFromUtc { get; set; }
    public DateTime? EffectiveToUtc { get; set; }
    public string Description { get; set; } = string.Empty;
}

/// <summary>Pham vi quyen du lieu theo don vi to chuc.</summary>
public class DataScopeAssignment : BaseEntity, ITenantEntity
{
    public Guid TenantId { get; set; }
    public string UserId { get; set; } = string.Empty;
    public Guid? OrgUnitId { get; set; }
    public string OrgUnitName { get; set; } = string.Empty;
    public ScopeLevel Scope { get; set; } = ScopeLevel.Branch;

    public string[] AllowedEntities { get; set; } = Array.Empty<string>();
    public bool CanRead { get; set; } = true;
    public bool CanWrite { get; set; }
    public bool CanApprove { get; set; }
    public string Notes { get; set; } = string.Empty;
}

/// <summary>Cau hinh he thong theo tenant (key-value).</summary>
public class AppSetting : BaseEntity, ITenantEntity
{
    public Guid TenantId { get; set; }
    public string Key { get; set; } = string.Empty;
    public string Value { get; set; } = string.Empty;
    public string Category { get; set; } = "General";
    public string Description { get; set; } = string.Empty;
    public bool IsEditable { get; set; } = true;
}
