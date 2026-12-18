using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Text;
using VDBus.Application.Common.Models;

namespace VDBus.Application.Common.Helpers;

public static class VietnameseTextHelper
{
    private static readonly CompareInfo ViCompareInfo = CultureInfo.GetCultureInfo("vi-VN").CompareInfo;

    /// <summary>
    /// Chuẩn hóa chuỗi tiếng Việt thành chữ thường không dấu (đ -> d) để tìm kiếm không phân biệt dấu.
    /// </summary>
    public static string NormalizeForSearch(string? input)
    {
        if (string.IsNullOrWhiteSpace(input)) return string.Empty;

        var trimmed = input.Trim();
        if (trimmed.Length > 256)
            trimmed = trimmed[..256];

        var decomposed = trimmed.Normalize(NormalizationForm.FormD);
        var sb = new StringBuilder(decomposed.Length);
        foreach (var ch in decomposed)
        {
            if (CharUnicodeInfo.GetUnicodeCategory(ch) == UnicodeCategory.NonSpacingMark)
                continue;

            sb.Append(ch switch
            {
                'đ' => 'd',
                'Đ' => 'd',
                _ => char.ToLowerInvariant(ch)
            });
        }

        return sb.ToString().Normalize(NormalizationForm.FormC);
    }

    public static bool ContainsIgnoreDiacritics(string? source, string? normalizedSearch)
    {
        if (string.IsNullOrEmpty(normalizedSearch)) return true;
        if (string.IsNullOrEmpty(source)) return false;
        return NormalizeForSearch(source).Contains(normalizedSearch, StringComparison.Ordinal);
    }

    public static int CompareVietnamese(string? a, string? b)
    {
        if (ReferenceEquals(a, b)) return 0;
        if (a is null) return -1;
        if (b is null) return 1;
        return ViCompareInfo.Compare(a, b, CompareOptions.IgnoreCase);
    }

    /// <summary>
    /// Sắp xếp đa cột (ví dụ: "status:asc,createdAtUtc:desc") và phân trang cho danh sách đã nạp theo tenant.
    /// Hỗ trợ collation tiếng Việt cho giá trị chuỗi.
    /// </summary>
    public static PagedResult<T> SortAndPage<T>(
        IEnumerable<T> source,
        PagedRequest request,
        IReadOnlyDictionary<string, Func<T, object?>> sortSelectors,
        string defaultSort = "createdAtUtc:desc")
    {
        var items = source as IList<T> ?? source.ToList();
        var sortExpr = string.IsNullOrWhiteSpace(request.Sort) ? defaultSort : request.Sort!;
        var sortClauses = sortExpr
            .Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
            .Select(clause =>
            {
                var parts = clause.Split(':', StringSplitOptions.TrimEntries);
                var field = parts[0];
                var desc = parts.Length > 1 && parts[1].Equals("desc", StringComparison.OrdinalIgnoreCase);
                return (field, desc);
            })
            .Where(c => sortSelectors.ContainsKey(c.field))
            .ToList();

        if (sortClauses.Count > 0)
        {
            items = items.OrderBy(item => item, Comparer<T>.Create((x, y) =>
            {
                foreach (var (field, desc) in sortClauses)
                {
                    var selector = sortSelectors[field];
                    var valX = selector(x);
                    var valY = selector(y);
                    var cmp = CompareValues(valX, valY);
                    if (cmp != 0) return desc ? -cmp : cmp;
                }
                return 0;
            })).ToList();
        }

        var page = request.NormalizedPage;
        var pageSize = request.NormalizedPageSize;
        var total = items.Count;
        var paged = items.Skip((page - 1) * pageSize).Take(pageSize).ToList();

        return PagedResult<T>.Create(paged, total, page, pageSize);
    }

    private static int CompareValues(object? x, object? y)
    {
        if (ReferenceEquals(x, y)) return 0;
        if (x is null) return -1;
        if (y is null) return 1;

        if (x is string sx && y is string sy)
            return CompareVietnamese(sx, sy);

        if (x is IComparable cx && x.GetType() == y.GetType())
            return cx.CompareTo(y);

        if (decimal.TryParse(x.ToString(), out var dx) && decimal.TryParse(y.ToString(), out var dy))
            return dx.CompareTo(dy);

        return CompareVietnamese(x.ToString(), y.ToString());
    }
}
