using System;
using System.Collections.Generic;
using FluentAssertions;
using VDBus.Application.Common.Helpers;
using VDBus.Application.Common.Models;
using Xunit;

namespace VDBus.Application.Tests;

public class VietnameseQueryHelpersTests
{
    private record SampleItem(string Name, int Count, DateTime CreatedAt);

    [Fact]
    public void NormalizeForSearch_FoldsVietnameseDiacriticsAndDStroke()
    {
        VietnameseTextHelper.NormalizeForSearch("Hà Nội - Đà Nẵng").Should().Be("ha noi - da nang");
        VietnameseTextHelper.ContainsIgnoreDiacritics("KCN Hòa Khánh, Đà Nẵng", "hoa khanh").Should().BeTrue();
        VietnameseTextHelper.ContainsIgnoreDiacritics("Đường Nguyễn Tất Thành", "duong nguyen").Should().BeTrue();
    }

    [Fact]
    public void SortAndPage_SupportsMultiColumnAndVietnameseCollation()
    {
        var list = new List<SampleItem>
        {
            new("Đà Nẵng", 10, new DateTime(2026, 12, 1)),
            new("An Giang", 20, new DateTime(2026, 12, 2)),
            new("An Giang", 5, new DateTime(2026, 12, 3)),
            new("Hà Nội", 15, new DateTime(2026, 12, 4)),
        };

        var sorters = new Dictionary<string, Func<SampleItem, object?>>
        {
            ["name"] = x => x.Name,
            ["count"] = x => x.Count,
            ["createdAt"] = x => x.CreatedAt
        };

        var paged = VietnameseTextHelper.SortAndPage(
            list,
            new PagedRequest { Page = 1, PageSize = 10, Sort = "name:asc,count:desc" },
            sorters);

        paged.TotalCount.Should().Be(4);
        paged.Items[0].Should().Be(new SampleItem("An Giang", 20, new DateTime(2026, 12, 2)));
        paged.Items[1].Should().Be(new SampleItem("An Giang", 5, new DateTime(2026, 12, 3)));
        paged.Items[2].Name.Should().Be("Đà Nẵng");
        paged.Items[3].Name.Should().Be("Hà Nội");
    }
}
