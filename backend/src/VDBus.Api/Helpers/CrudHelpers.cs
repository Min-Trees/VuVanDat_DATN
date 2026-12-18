using System;
using System.Linq;
using System.Security.Claims;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using VDBus.Domain.Common;
using VDBus.Domain.Enums;

namespace VDBus.Api.Helpers;

public static class CrudHelpers
{
    public static string GetActorId(ClaimsPrincipal user) =>
        user.FindFirst(ClaimTypes.NameIdentifier)?.Value
        ?? user.FindFirst(ClaimTypes.Email)?.Value
        ?? "System";

    public static UserRole ParseActorRole(ClaimsPrincipal user)
    {
        var roleClaim = user.FindFirst(ClaimTypes.Role)?.Value;
        if (!string.IsNullOrWhiteSpace(roleClaim) && Enum.TryParse<UserRole>(roleClaim, true, out var parsed))
        {
            return parsed;
        }
        throw new UnauthorizedAccessException("Vai trò người dùng không hợp lệ.");
    }

    public static int? ResolveExpectedVersion(HttpRequest request, int? bodyVersion)
    {
        if (request.Headers.TryGetValue("If-Match", out var headerVal))
        {
            var raw = headerVal.ToString().Trim().Trim('"').TrimStart('W', '/').Trim('"');
            if (int.TryParse(raw, out var parsedHeader))
                return parsedHeader;
        }
        return bodyVersion;
    }

    public static ObjectResult? CheckConcurrency(BaseEntity existing, HttpRequest request, int? bodyVersion)
    {
        var expected = ResolveExpectedVersion(request, bodyVersion);
        if (expected.HasValue && expected.Value > 0 && existing.Version != expected.Value)
        {
            return new ConflictObjectResult(new
            {
                success = false,
                statusCode = 409,
                message = $"Dữ liệu đã được cập nhật lên phiên bản v{existing.Version} bởi người khác. Vui lòng tải lại.",
                currentVersion = existing.Version
            });
        }
        return null;
    }

    public static void SoftDelete(BaseEntity entity, ClaimsPrincipal user)
    {
        entity.IsDeleted = true;
        entity.DeletedAtUtc = DateTime.UtcNow;
        entity.DeletedBy = GetActorId(user);
    }

    public static void Restore(BaseEntity entity)
    {
        entity.IsDeleted = false;
        entity.DeletedAtUtc = null;
        entity.DeletedBy = null;
    }

    public static async Task<string> GenerateSequentialCodeAsync(
        IQueryable<string> existingCodesQuery,
        string prefix,
        CancellationToken ct)
    {
        var yearPrefix = $"{prefix}-{DateTime.UtcNow:yyyy}-";
        var existing = await existingCodesQuery
            .Where(c => c.StartsWith(yearPrefix))
            .ToListAsync(ct);

        var maxSeq = 0;
        foreach (var code in existing)
        {
            var tail = code[yearPrefix.Length..];
            if (int.TryParse(tail, out var seq) && seq > maxSeq)
            {
                maxSeq = seq;
            }
        }

        return $"{yearPrefix}{maxSeq + 1:D6}";
    }
}
