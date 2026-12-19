using System;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using VDBus.Domain.Entities;
using VDBus.Infrastructure.Persistence;

namespace VDBus.Api.Data;

/// <summary>
/// Dam bao schema database duoc dong bo voi model hien tai.
///
/// - Neu database chua ton tai: tao moi toan bo (EnsureCreated).
/// - Neu database da ton tai: tao nhung bang con thieu (CreateMissingTables),
///   khong pha huy du lieu cu.
///
/// - Seed du lieu tham chieu (danh muc, bang gia, dinh muc chi phi) neu chua co.
/// </summary>
public static class SchemaBootstrapper
{
    /// <summary>Email tai khoan admin mac dinh (dev/demo).</summary>
    public const string DemoAdminEmail = "admin@vdbus.vn";

    /// <summary>Mat khau tai khoan admin mac dinh (dev/demo).</summary>
    public const string DemoAdminPassword = "AdminPassword123!";

    public static async Task InitializeAsync(
        ApplicationDbContext db,
        ILogger logger,
        CancellationToken ct = default)
    {
        try
        {
            var created = await db.Database.EnsureCreatedAsync(ct);
            if (created)
            {
                logger.LogInformation("Schema: database da duoc tao moi voi day du bang.");
            }
            else
            {
                logger.LogInformation("Schema: database da ton tai, kiem tra bang con thieu...");
                await CreateMissingTablesAsync(db, logger, ct);
            }
        }
        catch (Exception ex)
        {
            logger.LogWarning(ex, "Schema: EnsureCreated that bai - thu tao bang con thieu.");
            await CreateMissingTablesAsync(db, logger, ct);
        }

        await SeedReferenceDataAsync(db, logger, ct);
        await SeedDemoTenantAndAdminAsync(db, logger, ct);
    }

    /// <summary>
    /// Dam bao co tenant mau + tai khoan admin mac dinh de co the dang nhap ngay
    /// tren moi moi truong dev/demo. Neu tai khoan da ton tai, reset mat khau ve
    /// mat khau mac dinh de tranh bi "khoa" do du lieu seed cu.
    /// </summary>
    private static async Task SeedDemoTenantAndAdminAsync(
        ApplicationDbContext db,
        ILogger logger,
        CancellationToken ct)
    {
        try
        {
            // Luon dung tenant chuan cua he thong, khong phai tenant "cu nhat":
            // seed transops co the tao tenant khac voi CreatedAtUtc som hon.
            var demoTenantId = Guid.Parse("a4ceaf50-97d3-48b6-9da9-5b1f1a4581b0");
            var tenant = await db.Tenants.IgnoreQueryFilters()
                .FirstOrDefaultAsync(t => t.Id == demoTenantId, ct)
                ?? await db.Tenants.IgnoreQueryFilters()
                .FirstOrDefaultAsync(t => t.Code == "VDBUS-DAD", ct);

            if (tenant == null)
            {
                tenant = new Tenant
                {
                    Id = demoTenantId,
                    Name = "Công ty CP Logistics VDBus Đà Nẵng",
                    Code = "VDBUS-DAD",
                    TaxCode = "0402198822",
                    ContactEmail = DemoAdminEmail,
                    ContactPhone = "0905189240",
                };
                db.Tenants.Add(tenant);
                await db.SaveChangesAsync(ct);
                logger.LogInformation("Seed: da tao tenant mau '{Code}'.", tenant.Code);
            }

            var hasher = new VDBus.Infrastructure.Services.PasswordHasher();
            var existing = await db.Users.IgnoreQueryFilters()
                .FirstOrDefaultAsync(u => u.Email == DemoAdminEmail, ct);

            if (existing != null)
            {
                // Reset mat khau + kich hoat lai de tai khoan demo luon dang nhap duoc.
                var fixedUp = false;
                if (!hasher.VerifyPassword(DemoAdminPassword, existing.PasswordHash))
                {
                    existing.PasswordHash = hasher.HashPassword(DemoAdminPassword);
                    fixedUp = true;
                }
                if (!existing.IsActive)
                {
                    existing.IsActive = true;
                    fixedUp = true;
                }
                if (existing.TenantId != tenant.Id)
                {
                    existing.TenantId = tenant.Id;
                    fixedUp = true;
                }

                if (fixedUp)
                {
                    await db.SaveChangesAsync(ct);
                    logger.LogInformation(
                        "Seed: da khoi tao lai tai khoan admin '{Email}'.", DemoAdminEmail);
                }

                return;
            }

            var admin = new User
            {
                TenantId = tenant.Id,
                Email = DemoAdminEmail,
                PasswordHash = hasher.HashPassword(DemoAdminPassword),
                FullName = "Quản trị viên VDBus",
                PhoneNumber = "0900000001",
                Role = VDBus.Domain.Enums.UserRole.Admin,
                IsActive = true,
            };

            db.Users.Add(admin);
            await db.SaveChangesAsync(ct);

            logger.LogInformation(
                "Seed: da tao tai khoan admin mac dinh '{Email}'.", DemoAdminEmail);
        }
        catch (Exception ex)
        {
            logger.LogWarning(ex, "Seed: khong the tao tai khoan admin mac dinh.");
        }
    }

    /// <summary>Tao cac bang con thieu ma khong can wipe du lieu cu.</summary>
    private static async Task CreateMissingTablesAsync(
        ApplicationDbContext db,
        ILogger logger,
        CancellationToken ct)
    {
        try
        {
            // Lay danh sach entity trong model
            var entityTypes = db.Model.GetEntityTypes().ToList();
            var createdCount = 0;

            foreach (var entityType in entityTypes)
            {
                var tableName = entityType.GetTableName();
                if (string.IsNullOrEmpty(tableName)) continue;

                var exists = await TableExistsAsync(db, tableName, ct);
                if (exists)
                {
                    // Bang da ton tai -> bo sung cot con thieu
                    await AddMissingColumnsAsync(db, entityType, tableName, logger, ct);
                    continue;
                }

                await db.Database.ExecuteSqlRawAsync(
                    BuildCreateTableSql(entityType, tableName), ct);
                createdCount++;
                logger.LogInformation("Schema: da tao bang moi {Table}", tableName);
            }

            if (createdCount > 0)
            {
                logger.LogInformation("Schema: tong so bang moi da tao = {Count}", createdCount);
            }
            else
            {
                logger.LogInformation("Schema: khong co bang nao can tao them.");
            }
        }
        catch (Exception ex)
        {
            logger.LogWarning(ex, "Schema: khong the dong bo bang - API van chay voi schema cu.");
        }
    }

    /// <summary>Bo sung cot con thieu cho bang da ton tai (ALTER TABLE ADD COLUMN).</summary>
    private static async Task AddMissingColumnsAsync(
        ApplicationDbContext db,
        Microsoft.EntityFrameworkCore.Metadata.IEntityType entityType,
        string tableName,
        ILogger logger,
        CancellationToken ct)
    {
        try
        {
            var existing = await GetColumnNamesAsync(db, tableName, ct);
            if (existing.Count == 0) return;

            var added = 0;
            foreach (var property in entityType.GetProperties())
            {
                var name = property.GetColumnName();
                if (existing.Contains(name)) continue;

                var type = MapClrType(property.ClrType);
                if (type == "unknown") continue;

                var nullable = property.IsNullable ? " NULL" : " NOT NULL";
                var defaultValue = GetDefaultValue(property);

                await db.Database.ExecuteSqlRawAsync(
                    $"ALTER TABLE \"{tableName}\" ADD COLUMN IF NOT EXISTS \"{name}\" {type}{nullable}{defaultValue}", ct);
                added++;
            }

            if (added > 0)
            {
                logger.LogInformation("Schema: da bo sung {Count} cot vao bang {Table}", added, tableName);
            }
        }
        catch (Exception ex)
        {
            logger.LogWarning(ex, "Schema: khong the bo sung cot cho bang {Table}", tableName);
        }
    }

    private static async Task<HashSet<string>> GetColumnNamesAsync(
        ApplicationDbContext db,
        string tableName,
        CancellationToken ct)
    {
        var names = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        try
        {
            var connection = db.Database.GetDbConnection();
            if (connection.State != System.Data.ConnectionState.Open)
            {
                await connection.OpenAsync(ct);
            }

            using var cmd = connection.CreateCommand();
            cmd.CommandText = "SELECT column_name FROM information_schema.columns WHERE table_schema = 'public' AND table_name = @name";
            var param = cmd.CreateParameter();
            param.ParameterName = "@name";
            param.Value = tableName;
            cmd.Parameters.Add(param);

            using var reader = await cmd.ExecuteReaderAsync(ct);
            while (await reader.ReadAsync(ct))
            {
                names.Add(reader.GetString(0));
            }
        }
        catch
        {
            return names;
        }
        return names;
    }

    private static async Task<bool> TableExistsAsync(
        ApplicationDbContext db,
        string tableName,
        CancellationToken ct)    {
        try
        {
            var connection = db.Database.GetDbConnection();
            if (connection.State != System.Data.ConnectionState.Open)
            {
                await connection.OpenAsync(ct);
            }

            using var cmd = connection.CreateCommand();
            cmd.CommandText = "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = 'public' AND table_name = @name";
            var param = cmd.CreateParameter();
            param.ParameterName = "@name";
            param.Value = tableName;
            cmd.Parameters.Add(param);

            var result = await cmd.ExecuteScalarAsync(ct);
            return Convert.ToInt32(result) > 0;
        }
        catch
        {
            // Provider khong ho tro information_schema -> coi nhu chua ton tai
            return false;
        }
    }

    private static string BuildCreateTableSql(
        Microsoft.EntityFrameworkCore.Metadata.IEntityType entityType,
        string tableName)
    {
        var builder = new System.Text.StringBuilder();
        builder.Append($"CREATE TABLE IF NOT EXISTS \"{tableName}\" (");
        builder.Append("\"Id\" uuid NOT NULL, \"CreatedAtUtc\" timestamptz NOT NULL, \"UpdatedAtUtc\" timestamptz NULL");
        builder.Append(", \"TenantId\" uuid NULL");

        foreach (var property in entityType.GetProperties())
        {
            var name = property.GetColumnName();
            if (name is "Id" or "CreatedAtUtc" or "UpdatedAtUtc" or "TenantId") continue;

            var type = MapClrType(property.ClrType);
            if (type == "unknown") continue;

            var nullable = property.IsNullable ? " NULL" : " NOT NULL";
            var defaultValue = GetDefaultValue(property);
            builder.Append($", \"{name}\" {type}{nullable}{defaultValue}");
        }

        builder.Append(", PRIMARY KEY (\"Id\")");
        builder.Append(");");
        return builder.ToString();
    }
    private static string GetDefaultValue(
        Microsoft.EntityFrameworkCore.Metadata.IProperty property)
    {
        var underlying = Nullable.GetUnderlyingType(property.ClrType) ?? property.ClrType;
        if (underlying == typeof(bool))
        {
            return property.GetDefaultValue() is bool b ? $" DEFAULT {(b ? "TRUE" : "FALSE")}" : " DEFAULT FALSE";
        }
        if (underlying == typeof(int) || underlying == typeof(long) || underlying == typeof(short))
        {
            return property.GetColumnName() == "Version" ? " DEFAULT 1" : " DEFAULT 0";
        }
        if (underlying == typeof(decimal) || underlying == typeof(double) || underlying == typeof(float))
        {
            return " DEFAULT 0";
        }
        if (underlying == typeof(string))
        {
            var raw = property.GetDefaultValue() as string ?? string.Empty;
            var safe = raw.Replace("'", "''");
            return $" DEFAULT '{safe}'";
        }
        if (underlying == typeof(DateTime))
        {
            return " DEFAULT now()";
        }
        if (underlying == typeof(Guid))
        {
            return " DEFAULT gen_random_uuid()";
        }
        return string.Empty;
    }

    private static string MapClrType(Type clrType)
    {
        var type = Nullable.GetUnderlyingType(clrType) ?? clrType;
        if (type == typeof(Guid)) return "uuid";
        if (type == typeof(string)) return "text";
        if (type == typeof(bool)) return "boolean";
        if (type == typeof(int)) return "integer";
        if (type == typeof(short)) return "smallint";
        if (type == typeof(long)) return "bigint";
        if (type == typeof(decimal)) return "numeric(18,2)";
        if (type == typeof(double)) return "double precision";
        if (type == typeof(float)) return "real";
        if (type == typeof(DateTime)) return "timestamptz";
        if (type == typeof(byte[])) return "bytea";
        if (type.IsEnum) return "integer";
        // Mang: string[] -> text[], Guid[] -> uuid[], int[] -> integer[]
        if (type.IsArray)
        {
            var elementType = type.GetElementType()!;
            var elementSql = MapClrType(elementType);
            if (elementSql == "unknown") return "unknown";
            return elementSql + "[]";
        }
        return "unknown";
    }

    /// <summary>Seed du lieu tham chieu cho cac bang moi (neu rong).</summary>
    private static async Task SeedReferenceDataAsync(
        ApplicationDbContext db,
        ILogger logger,
        CancellationToken ct)
    {
        // Resolve tenant de du lieu tham chieu khong bi an boi global query filter
        // (dang ky voi TenantId = current tenant). Neu khong co tenant, dung tenant mac dinh.
        var tenantId = await db.Tenants
            .IgnoreQueryFilters()
            .OrderBy(t => t.CreatedAtUtc)
            .Select(t => (Guid?)t.Id)
            .FirstOrDefaultAsync(ct)
            ?? Guid.Parse("00000000-0000-0000-0000-000000000001");

        try
        {
            // IgnoreQueryFilters: kiem tra rong bang ma khong can tenant context
            if (!await db.CommonCatalogs.IgnoreQueryFilters().AnyAsync(ct))
            {
                var catalogs = new[]
                {
                    new CommonCatalog { TenantId = tenantId, Type = Domain.Enums.CommonCatalogType.CargoType, Code = "HANG-GIA", Name = "Hàng giá" },
                    new CommonCatalog { TenantId = tenantId, Type = Domain.Enums.CommonCatalogType.CargoType, Code = "HANG-KHON", Name = "Hàng khô" },
                    new CommonCatalog { TenantId = tenantId, Type = Domain.Enums.CommonCatalogType.CargoType, Code = "HANG-LANH", Name = "Hàng lạnh" },
                    new CommonCatalog { TenantId = tenantId, Type = Domain.Enums.CommonCatalogType.CargoType, Code = "HANG-THUY", Name = "Hàng thủy" },
                    new CommonCatalog { TenantId = tenantId, Type = Domain.Enums.CommonCatalogType.VehicleType, Code = "XEN-TAI-2T", Name = "Xe tải 2 tấn" },
                    new CommonCatalog { TenantId = tenantId, Type = Domain.Enums.CommonCatalogType.VehicleType, Code = "XEN-TAI-5T", Name = "Xe tải 5 tấn" },
                    new CommonCatalog { TenantId = tenantId, Type = Domain.Enums.CommonCatalogType.VehicleType, Code = "XEN-TAI-10T", Name = "Xe tải 10 tấn" },
                    new CommonCatalog { TenantId = tenantId, Type = Domain.Enums.CommonCatalogType.VehicleType, Code = "XEN-TAI-20T", Name = "Xe tải 20 tấn" },
                    new CommonCatalog { TenantId = tenantId, Type = Domain.Enums.CommonCatalogType.Region, Code = "DA-NANG", Name = "Đà Nẵng" },
                    new CommonCatalog { TenantId = tenantId, Type = Domain.Enums.CommonCatalogType.Region, Code = "HA-NOI", Name = "Hà Nội" },
                    new CommonCatalog { TenantId = tenantId, Type = Domain.Enums.CommonCatalogType.Region, Code = "HCM", Name = "TP. Hồ Chí Minh" },
                    new CommonCatalog { TenantId = tenantId, Type = Domain.Enums.CommonCatalogType.Province, Code = "DN", Name = "Đà Nẵng" },
                    new CommonCatalog { TenantId = tenantId, Type = Domain.Enums.CommonCatalogType.Province, Code = "HN", Name = "Hà Nội" },
                    new CommonCatalog { TenantId = tenantId, Type = Domain.Enums.CommonCatalogType.Province, Code = "HCM", Name = "TP. Hồ Chí Minh" },
                    new CommonCatalog { TenantId = tenantId, Type = Domain.Enums.CommonCatalogType.Reason, Code = "PHI-CHO", Name = "Phí chờ" },
                    new CommonCatalog { TenantId = tenantId, Type = Domain.Enums.CommonCatalogType.Reason, Code = "PHI-BOC-XEP", Name = "Phí bốc xếp" },
                    new CommonCatalog { TenantId = tenantId, Type = Domain.Enums.CommonCatalogType.Reason, Code = "PHI-CAU", Name = "Phí cầu đường" },
                    new CommonCatalog { TenantId = tenantId, Type = Domain.Enums.CommonCatalogType.Reason, Code = "PHI-NGOAI-GIO", Name = "Phí giao ngoài giờ" },
                };
                db.CommonCatalogs.AddRange(catalogs);
                await db.SaveChangesAsync(ct);
                logger.LogInformation("Seed: da khoi tao {Count} danh muc dung chung.", catalogs.Length);
            }

            if (!await db.ServicePrices.IgnoreQueryFilters().AnyAsync(ct))
            {
                db.ServicePrices.AddRange(new[]
                {
                    new ServicePrice
                    {
                        TenantId = tenantId,
                        PriceCode = "BGIA-TUYEN-NOI",
                        Name = "Giá cước nội tỉnh (theo km)",
                        VehicleType = "",
                        CargoType = "",
                        BaseAmountVnd = 150000m,
                        PerKmAmountVnd = 9000m,
                        PerKgAmountVnd = 0m,
                        PerTripAmountVnd = 0m,
                        MinChargeAmountVnd = 150000m,
                        IsActive = true,
                    },
                    new ServicePrice
                    {
                        TenantId = tenantId,
                        PriceCode = "BGIA-TUYEN-LIEN",
                        Name = "Giá cước liên tỉnh (theo km)",
                        VehicleType = "",
                        CargoType = "",
                        BaseAmountVnd = 250000m,
                        PerKmAmountVnd = 13000m,
                        PerKgAmountVnd = 0m,
                        PerTripAmountVnd = 0m,
                        MinChargeAmountVnd = 250000m,
                        IsActive = true,
                    },
                    new ServicePrice
                    {
                        TenantId = tenantId,
                        PriceCode = "BGIA-HANG-LANH",
                        Name = "Giá cước hàng lạnh (theo km)",
                        VehicleType = "",
                        CargoType = "HANG-LANH",
                        BaseAmountVnd = 400000m,
                        PerKmAmountVnd = 18000m,
                        PerKgAmountVnd = 0m,
                        PerTripAmountVnd = 0m,
                        MinChargeAmountVnd = 400000m,
                        IsActive = true,
                    },
                });
                await db.SaveChangesAsync(ct);
                logger.LogInformation("Seed: da khoi tao bang gia dich vu mac dinh.");
            }

            if (!await db.CostNorms.IgnoreQueryFilters().AnyAsync(ct))
            {
                db.CostNorms.AddRange(new[]
                {
                    new CostNorm
                    {
                        TenantId = tenantId,
                        NormCode = "DM-XE-5T",
                        Name = "Định mức chi phí xe 5 tấn",
                        Type = Domain.Enums.CostNormType.PerKm,
                        VehicleType = "MediumTruck",
                        AmountVnd = 0m,
                        FuelLitrePer100Km = 18.5m,
                        FuelPriceVnd = 24500m,
                        TollAmountVnd = 0m,
                        LoadingAmountVnd = 45000m,
                        DriverLaborAmountVnd = 850000m,
                        IsActive = true,
                    },
                    new CostNorm
                    {
                        TenantId = tenantId,
                        NormCode = "DM-XE-10T",
                        Name = "Định mức chi phí xe 10 tấn",
                        Type = Domain.Enums.CostNormType.PerKm,
                        VehicleType = "HeavyTruck",
                        AmountVnd = 0m,
                        FuelLitrePer100Km = 26m,
                        FuelPriceVnd = 24500m,
                        TollAmountVnd = 0m,
                        LoadingAmountVnd = 65000m,
                        DriverLaborAmountVnd = 950000m,
                        IsActive = true,
                    },
                });
                await db.SaveChangesAsync(ct);
                logger.LogInformation("Seed: da khoi tao dinh muc chi phi mac dinh.");
            }

            if (!await db.Surcharges.IgnoreQueryFilters().AnyAsync(ct))
            {
                db.Surcharges.AddRange(new[]
                {
                    new Surcharge
                    {
                        TenantId = tenantId,
                        SurchargeCode = "PF-CHO-GIO",
                        Name = "Phí chờ (theo giờ)",
                        Type = Domain.Enums.SurchargeType.Waiting,
                        Unit = "gio",
                        RateAmountVnd = 60000m,
                        FreeThreshold = 1m,
                        Status = Domain.Enums.SurchargeStatus.Approved,
                    },
                    new Surcharge
                    {
                        TenantId = tenantId,
                        SurchargeCode = "PF-BOC-XEP",
                        Name = "Phí bốc xếp",
                        Type = Domain.Enums.SurchargeType.Loading,
                        Unit = "chuyen",
                        RateAmountVnd = 45000m,
                        FreeThreshold = 0m,
                        Status = Domain.Enums.SurchargeStatus.Approved,
                    },
                    new Surcharge
                    {
                        TenantId = tenantId,
                        SurchargeCode = "PF-NGOAI-GIO",
                        Name = "Phí giao ngoài giờ",
                        Type = Domain.Enums.SurchargeType.Overtime,
                        Unit = "gio",
                        RateAmountVnd = 90000m,
                        FreeThreshold = 0m,
                        Status = Domain.Enums.SurchargeStatus.Approved,
                    },
                });
                await db.SaveChangesAsync(ct);
                logger.LogInformation("Seed: da khoi tao phu phi van chuyen mac dinh.");
            }

            if (!await db.DiscountPolicies.IgnoreQueryFilters().AnyAsync(ct))
            {
                db.DiscountPolicies.Add(new DiscountPolicy
                {
                    TenantId = tenantId,
                    PolicyCode = "CK-SANLUONG-TIER1",
                    Name = "Chiết khấu theo sản lượng (từ 500 tấn/tháng)",
                    Type = Domain.Enums.DiscountType.Percentage,
                    DiscountPercent = 3m,
                    MinVolumeTon = 500m,
                    MaxVolumeTon = 0m,
                    Status = Domain.Enums.DiscountStatus.Active,
                });
                await db.SaveChangesAsync(ct);
                logger.LogInformation("Seed: da khoi tao chinh sach chiet khau mac dinh.");
            }
        }
        catch (Exception ex)
        {
            logger.LogWarning(ex, "Seed: khong the khoi tao du lieu tham chieu.");
        }

        // Fix du lieu da seed truoc do voi TenantId = Guid.Empty (bi an boi query filter).
        await FixEmptyTenantReferenceDataAsync(db, logger, tenantId, ct);
    }

    /// <summary>
    /// Cap nhat TenantId cho du lieu tham chieu da seed o lan chay truoc (TenantId = Guid.Empty),
    /// giup du lieu nhin thay duoc boi multi-tenant query filter.
    /// </summary>
    private static async Task FixEmptyTenantReferenceDataAsync(
        ApplicationDbContext db,
        ILogger logger,
        Guid tenantId,
        CancellationToken ct)
    {
        try
        {
            int updated = 0;

            updated += await db.CommonCatalogs.IgnoreQueryFilters()
                .Where(c => c.TenantId == Guid.Empty)
                .ExecuteUpdateAsync(s => s.SetProperty(c => c.TenantId, tenantId), ct);
            updated += await db.ServicePrices.IgnoreQueryFilters()
                .Where(p => p.TenantId == Guid.Empty)
                .ExecuteUpdateAsync(s => s.SetProperty(p => p.TenantId, tenantId), ct);
            updated += await db.CostNorms.IgnoreQueryFilters()
                .Where(n => n.TenantId == Guid.Empty)
                .ExecuteUpdateAsync(s => s.SetProperty(n => n.TenantId, tenantId), ct);
            updated += await db.Surcharges.IgnoreQueryFilters()
                .Where(s => s.TenantId == Guid.Empty)
                .ExecuteUpdateAsync(s => s.SetProperty(s => s.TenantId, tenantId), ct);
            updated += await db.DiscountPolicies.IgnoreQueryFilters()
                .Where(d => d.TenantId == Guid.Empty)
                .ExecuteUpdateAsync(s => s.SetProperty(d => d.TenantId, tenantId), ct);

            if (updated > 0)
            {
                logger.LogInformation(
                    "Seed: da gan tenant cho {Count} ban ghi du lieu tham chieu cu.", updated);
            }
        }
        catch (Exception ex)
        {
            logger.LogWarning(ex, "Seed: khong the gan tenant cho du lieu tham chieu.");
        }
    }
}
