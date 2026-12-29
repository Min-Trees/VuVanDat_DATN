using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Net.Http;
using System.Net.Http.Json;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.EntityFrameworkCore;
using VDBus.Application.Common.Interfaces;
using VDBus.Application.DTOs.Copilot;
using VDBus.Domain.Enums;
using VDBus.Domain.Entities;

namespace VDBus.Application.Services;

/// <summary>Cau hinh Groq, duoc truyen tu API (appsettings / env Groq__*).</summary>
public class GroqSettings
{
    public string ApiKey { get; set; } = string.Empty;
    public string Model { get; set; } = "openai/gpt-oss-120b";
    public string BaseUrl { get; set; } = "https://api.groq.com/openai/v1/chat/completions";
}

/// <summary>
/// Tran ly AI Copilot tra loi truc tiep tu du lieu that cua he thong (chỉ doc).
/// Moi cau hoi duoc phan loai y dinh, trich xuat du lieu EF tu Postgres,
/// tong hop thanh context so lieu xac thuc va (neu co Groq API key) nhờ LLM dien giai.
/// Khong bao gio biet them so lieu ngoai context.
/// </summary>
public class AiCopilotService : IAiCopilotService
{
    private static readonly HttpClient SharedHttpClient = new();
    private readonly IApplicationDbContext _context;
    private readonly GroqSettings? _groq;
    private static readonly CultureInfo Vi = CultureInfo.GetCultureInfo("vi-VN");

    public AiCopilotService(IApplicationDbContext context, GroqSettings? groq = null)
    {
        _context = context;
        _groq = groq;
    }

    public async Task<CopilotQueryResponseDto> AskCopilotAsync(CopilotQueryRequestDto request, CancellationToken ct = default)
    {
        var question = request.Question ?? string.Empty;
        var normalized = Normalize(question);
        var sources = new List<string>();
        int recordCount = 0;
        var sb = new StringBuilder();

        // Thu tu uu tien: cac chu de cu the truoc, tong quan cuoi cung.
        // Luu y: "khachhang ... doanhthu" phai di vao nhanh khach hang de xep hang theo don hang + hoa don.
        if (Matches(normalized, "nhien lieu", "xang dau", "tieu hao", "dau", "cac biet")
            && !Matches(normalized, "khach hang"))
        {
            await BuildFuelAsync(normalized, sb, sources, ct);
        }
        else if (Matches(normalized, "khach hang", "crm", "tin dung", "han muc", "ho so khach")
            && !Matches(normalized, "cong no", "hoa don", "thanh toan", "ke toan", "so cai"))
        {
            await BuildCustomerOrderAsync(normalized, sb, sources, ct);
        }
        else if (Matches(normalized, "tai xe", "lao dong", "hop dong lao dong", "bang luong", "luong", "giay to", "gplx", "bang lai", "nghi phep", "doi ca", "cham cong", "vi pham", "nhan su", "kpi tai xe", "xep hang tai xe"))
        {
            await BuildDriverAsync(normalized, sb, sources, ct);
        }
        else if (Matches(normalized, "chuyen xe", "chuyen", "hanh trinh", "giao hang", "tre", "sla", "pod", "bieu banh", "dung xe"))
        {
            await BuildTripAsync(normalized, sb, sources, ct);
        }
        else if (Matches(normalized, "doanh thu", "loi nhuan", "p&l", "pnl", "cong no", "hoa don", "thu chi", "tai chinh", "tien", "thanh toan", "ke toan", "so cai", "ky ke toan", "dong tien", "chi phi"))
        {
            await BuildFinanceAsync(normalized, sb, sources, ct);
        }
        else if (Matches(normalized, "don hang", "don", "van don", "kh"))
        {
            await BuildCustomerOrderAsync(normalized, sb, sources, ct);
        }
        else if (Matches(normalized, "xe", "phuong tien", "doi xe", "tai trong", "dang kiem", "bao duong", "bao hiem", "sua chua"))
        {
            await BuildFleetAsync(normalized, sb, sources, ct);
        }
        else
        {
            await BuildOverviewAsync(sb, sources, ct);
        }

        recordCount = sb.MetadataRecordCount();
        sb.AppendLine();
        sb.AppendLine("---");
        sb.AppendLine($"*Nguồn: {string.Join(", ", sources.Select(s => $"`{s}`"))} | Trích xuất lúc {DateTime.UtcNow:yyyy-MM-dd HH:mm:ss} UTC (chế độ chỉ đọc)*");

        var deterministicReport = sb.ToString();
        var aiAnswer = await AskGroqAsync(question, deterministicReport, sources, ct);

        return new CopilotQueryResponseDto
        {
            Question = question,
            AnswerMarkdown = aiAnswer ?? deterministicReport,
            DataSourcesCited = sources,
            ReferencedRecordsCount = recordCount,
            CalculatedAtUtc = DateTime.UtcNow,
            IsReadOnly = true
        };
    }

    // -------------------------------------------------------------------------
    // 1. Nhien lieu
    // -------------------------------------------------------------------------
    private async Task BuildFuelAsync(string q, StringBuilder sb, List<string> sources, CancellationToken ct)
    {
        sources.AddRange(new[] { "FuelRecords", "Vehicles" });
        var fuelRecords = await _context.FuelRecords
            .Include(f => f.Vehicle)
            .OrderByDescending(f => f.PurchasedAtUtc)
            .Take(40)
            .ToListAsync(ct);
        sb.SetRecordCount(fuelRecords.Count);

        decimal totalLitre = fuelRecords.Sum(f => f.FuelLitre);
        decimal totalCost = fuelRecords.Sum(f => f.TotalAmountVnd);
        var abnormal = fuelRecords.Where(f => f.AbnormalityScore >= 0.50).ToList();

        sb.AppendLine("### Phân tích Tình hình Tiêu thụ Nhiên liệu Đội xe");
        sb.AppendLine($"- **Tổng lượng dầu đã nạp**: {Fmt(totalLitre, 1)} L");
        sb.AppendLine($"- **Tổng chi phí nhiên liệu**: {Money(totalCost)}");
        sb.AppendLine($"- **Số phiếu nạp dầu**: {fuelRecords.Count}");
        sb.AppendLine($"- **Sự kiện chênh lệch bất thường**: {abnormal.Count}");
        sb.AppendLine();

        if (abnormal.Count > 0)
        {
            sb.AppendLine("#### Phương tiện có mức tiêu hao bất thường nhất (xếp theo điểm chênh lệch)");
            sb.AppendLine("| Biển số xe | Lượng dầu | Chi phí (VND) | Điểm chênh lệch | Ghi chú |");
            sb.AppendLine("|---|---:|---:|---:|---|");
            foreach (var ab in abnormal.OrderByDescending(f => f.AbnormalityScore).Take(8))
            {
                sb.AppendLine($"| {ab.Vehicle?.LicensePlate ?? "Chưa rõ"} | {Fmt(ab.FuelLitre, 1)} L | {ab.TotalAmountVnd:N0} | {ab.AbnormalityScore:F2} | {Safe(ab.AbnormalityReason)} |");
            }
            sb.AppendLine();
            sb.AppendLine($"> **Kết luận**: Xe **{abnormal.OrderByDescending(f => f.AbnormalityScore).First().Vehicle?.LicensePlate ?? "Chưa rõ"}** có điểm chênh lệch cao nhất {abnormal.Max(f => f.AbnormalityScore):F2}; cần kiểm tra cảm biến bình dầu, van và tải trọng thực tế.");
        }
        else
        {
            sb.AppendLine("> Các phiếu nạp dầu gần nhất đều nằm trong biên độ dung sai cho phép.");
        }
    }

    // -------------------------------------------------------------------------
    // 2. Tai xe / Nhan su / Hop dong / Luong / Giay to / Phep
    // -------------------------------------------------------------------------
    private async Task BuildDriverAsync(string q, StringBuilder sb, List<string> sources, CancellationToken ct)
    {
        sources.AddRange(new[] { "Drivers", "DriverContracts", "DriverDocuments", "Trips" });
        var drivers = await _context.Drivers.ToListAsync(ct);
        var contracts = await _context.DriverContracts.ToListAsync(ct);
        var docs = await _context.DriverDocuments.ToListAsync(ct);
        var trips = await _context.Trips.ToListAsync(ct);
        sb.SetRecordCount(drivers.Count + contracts.Count + docs.Count);

        var byId = drivers.ToDictionary(d => d.Id);
        var now = DateTime.UtcNow;
        int available = drivers.Count(d => d.Status == "Available");
        int onTrip = drivers.Count(d => d.Status == "OnTrip");
        int offDuty = drivers.Count(d => d.Status == "OffDuty");
        int expiredDocs = docs.Count(d => d.Status == "Expired" || (d.ExpiryDateUtc.HasValue && d.ExpiryDateUtc < now));
        int expiringDocs = docs.Count(d => d.Status == "Expiring" ||
            (d.ExpiryDateUtc.HasValue && d.ExpiryDateUtc >= now && d.ExpiryDateUtc <= now.AddDays(60)));
        int pendingLeaves = await _context.DriverLeaveRequests.CountAsync(l => l.Status == "Pending", ct);
        int pendingSwaps = await _context.ShiftSwapRequests.CountAsync(s => s.Status == "Pending", ct);

        sb.AppendLine("### Thông tin tài xế & nhân sự hợp đồng");
        sb.AppendLine($"- **Tổng tài xế**: {drivers.Count} | Sẵn sàng: {available} | Đang chạy chuyến: {onTrip} | Nghỉ/ngoài ca: {offDuty}");
        sb.AppendLine($"- **Hợp đồng lao động**: {contracts.Count} (đang hiệu lực: {contracts.Count(c => c.Status == "Active")})");
        sb.AppendLine($"- **Giấy tờ hết hạn**: {expiredDocs} | Sắp hết hạn (60 ngày): {expiringDocs}");
        sb.AppendLine($"- **Phép chờ duyệt**: {pendingLeaves} | Đổi ca chờ duyệt: {pendingSwaps}");
        sb.AppendLine();

        // Tra cuu ten cu the neu nguoi dung hoi mot tai xe
        var matched = FindDriverByName(drivers, q);
        if (matched != null)
        {
            var dTrips = trips.Where(t => t.DriverId == matched.Id).OrderByDescending(t => t.StartTimeUtc ?? DateTime.MinValue).ToList();
            var dDocs = docs.Where(d => d.DriverId == matched.Id).ToList();
            var dContract = contracts.Where(c => c.DriverId == matched.Id).OrderByDescending(c => c.StartDateUtc).FirstOrDefault();
            sb.AppendLine($"#### Hồ sơ tài xế: {matched.FullName} ({matched.EmployeeCode})");
            sb.AppendLine($"- **Điện thoại**: {Safe(matched.PhoneNumber)} | **Hạng GPLX**: {matched.LicenseClass} | **Hạn GPLX**: {matched.LicenseExpiryDate:dd/MM/yyyy}");
            sb.AppendLine($"- **Trạng thái**: {matched.Status} | **Điểm hiệu suất**: {Fmt(matched.PerformanceScore, 1)} | **Số vi phạm**: {matched.ViolationCount}");
            sb.AppendLine($"- **Xe được giao**: {Safe(byId.TryGetValue(matched.Id, out var md) ? "" : "")}{(matched.AssignedVehicleId.HasValue && vehiclesMap.TryGetValue(matched.AssignedVehicleId.Value, out var av) ? av.LicensePlate : "Chưa gán")}");
            sb.AppendLine($"- **Hợp đồng**: {(dContract == null ? "Chưa có" : $"{dContract.ContractNumber} ({dContract.ContractType}, lương cơ bản {Money(dContract.BaseSalaryVnd)}, {dContract.Status})")}");
            sb.AppendLine($"- **Tổng chuyến xe**: {dTrips.Count} (đang chạy: {dTrips.Count(t => t.Status == TripStatus.InProgress)}, hoàn thành: {dTrips.Count(t => t.Status == TripStatus.Completed)})");
            sb.AppendLine($"- **Giấy tờ**: {dDocs.Count} bản ghi, trong đó hết hạn: {dDocs.Count(d => d.Status == "Expired")}");
            sb.AppendLine();
            if (dTrips.Count > 0)
            {
                sb.AppendLine("| Mã chuyến | Biển số | Trạng thái | Km | Bắt đầu |");
                sb.AppendLine("|---|---|---|---:|---|");
                foreach (var t in dTrips.Take(6))
                {
                    sb.AppendLine($"| {t.TripCode} | {VehiclePlate(t.VehicleId)} | {StatusVi(t.Status)} | {Fmt(t.ActualDistanceKm > 0 ? t.ActualDistanceKm : t.TotalDistanceKm, 0)} | {t.StartTimeUtc?.ToString("dd/MM/yyyy HH:mm", Vi) ?? "—"} |");
                }
            }
        }
        else if (Matches(q, "hop dong", "luong", "bang luong", "nhan su"))
        {
            var topContracts = contracts.OrderByDescending(c => c.BaseSalaryVnd).Take(6).ToList();
            sb.AppendLine("#### Hợp đồng lao động gần đây / lương cơ bản cao nhất");
            sb.AppendLine("| Số hợp đồng | Tài xế | Loại | Lương cơ bản (VND) | Trạng thái |");
            sb.AppendLine("|---|---|---|---:|---|");
            foreach (var c in topContracts)
            {
                sb.AppendLine($"| {c.ContractNumber} | {DriverName(c.DriverId)} | {c.ContractType} | {c.BaseSalaryVnd:N0} | {c.Status} |");
            }
        }
        else
        {
            sb.AppendLine("#### Danh sách tài xế đang chạy chuyến / có hiệu suất cao nhất");
            sb.AppendLine("| Mã NV | Tài xế | Trạng thái | Điểm hiệu suất | Số chuyến | Biển số xe |");
            sb.AppendLine("|---|---|---|---:|---:|---|");
            var topDrivers = drivers
                .OrderByDescending(d => d.Status == "OnTrip")
                .ThenByDescending(d => d.PerformanceScore)
                .Take(8)
                .ToList();
            foreach (var d in topDrivers)
            {
                sb.AppendLine($"| {d.EmployeeCode} | {d.FullName} | {d.Status} | {Fmt(d.PerformanceScore, 1)} | {trips.Count(t => t.DriverId == d.Id)} | {(d.AssignedVehicleId.HasValue && vehiclesMap.TryGetValue(d.AssignedVehicleId.Value, out var av) ? av.LicensePlate : "—")} |");
            }
        }

        if (expiredDocs + expiringDocs > 0)
        {
            var problemDocs = docs
                .Where(d => d.Status == "Expired" || d.Status == "Expiring" || (d.ExpiryDateUtc.HasValue && d.ExpiryDateUtc <= now.AddDays(60)))
                .OrderBy(d => d.ExpiryDateUtc)
                .Take(8)
                .ToList();
            sb.AppendLine();
            sb.AppendLine("#### Giấy tờ cần xử lý (hết hạn / sắp hết hạn)");
            sb.AppendLine("| Tài xế | Loại | Số giấy tờ | Hạn | Trạng thái |");
            sb.AppendLine("|---|---|---|---|---|");
            foreach (var doc in problemDocs)
            {
                sb.AppendLine($"| {DriverName(doc.DriverId)} | {doc.DocumentType} | {doc.DocumentNumber} | {doc.ExpiryDateUtc?.ToString("dd/MM/yyyy", Vi) ?? "—"} | {doc.Status} |");
            }
        }
    }

    // -------------------------------------------------------------------------
    // 3. Chuyen xe / Hanh trinh / Giao hang / SLA
    // -------------------------------------------------------------------------
    private async Task BuildTripAsync(string q, StringBuilder sb, List<string> sources, CancellationToken ct)
    {
        sources.AddRange(new[] { "Trips", "Vehicles", "Drivers", "Orders" });
        var trips = await _context.Trips
            .Include(t => t.Vehicle)
            .Include(t => t.Driver)
            .OrderByDescending(t => t.StartTimeUtc ?? DateTime.MinValue)
            .Take(100)
            .ToListAsync(ct);
        var orders = await _context.Orders.ToListAsync(ct);
        sb.SetRecordCount(trips.Count + orders.Count);

        int inProgress = trips.Count(t => t.Status == TripStatus.InProgress);
        int scheduled = trips.Count(t => t.Status == TripStatus.Scheduled);
        int completed = trips.Count(t => t.Status == TripStatus.Completed);
        int cancelled = trips.Count(t => t.Status == TripStatus.Cancelled);
        decimal totalKm = trips.Sum(t => t.ActualDistanceKm > 0 ? t.ActualDistanceKm : t.TotalDistanceKm);
        int delayed = trips.Count(t => !string.IsNullOrWhiteSpace(t.DelayReason));

        sb.AppendLine("### Báo cáo chuyến xe vận hành");
        sb.AppendLine($"- **Tổng chuyến**: {trips.Count} | Đang chạy: {inProgress} | Chờ điều phối: {scheduled} | Hoàn thành: {completed} | Đã hủy: {cancelled}");
        sb.AppendLine($"- **Tổng quãng đường**: {Fmt(totalKm, 0)} km | **Chuyến có lý do trễ**: {delayed}");
        sb.AppendLine($"- **Tổng chi phí thực tế ghi nhận**: {Money(trips.Sum(t => t.ActualCostVnd))}");
        sb.AppendLine();

        var filtered = trips.AsEnumerable();
        if (Matches(q, "dang chay", "dang thuc hien", "dang di", "inprogress")) filtered = filtered.Where(t => t.Status == TripStatus.InProgress);
        else if (Matches(q, "hoan thanh", "da xong")) filtered = filtered.Where(t => t.Status == TripStatus.Completed);
        else if (Matches(q, "tre", "cham")) filtered = filtered.Where(t => !string.IsNullOrWhiteSpace(t.DelayReason));
        else if (Matches(q, "du kien", "chua chay", "sap chay")) filtered = filtered.Where(t => t.Status == TripStatus.Scheduled);

        var shown = filtered.Take(10).ToList();
        if (shown.Count > 0)
        {
            sb.AppendLine("#### Chi tiết chuyến xe");
            sb.AppendLine("| Mã chuyến | Biển số | Tài xế | Trạng thái | Km | Số đơn | Chi phí (VND) | Bắt đầu |");
            sb.AppendLine("|---|---|---|---|---:|---:|---:|---|");
            foreach (var t in shown)
            {
                sb.AppendLine($"| {t.TripCode} | {Safe(t.Vehicle?.LicensePlate)} | {Safe(t.Driver?.FullName)} | {StatusVi(t.Status)} | {Fmt(t.ActualDistanceKm > 0 ? t.ActualDistanceKm : t.TotalDistanceKm, 0)} | {orders.Count(o => o.TripId == t.Id)} | {t.ActualCostVnd:N0} | {t.StartTimeUtc?.ToString("dd/MM/yyyy HH:mm", Vi) ?? "—"} |");
            }
            if (delayed > 0)
            {
                sb.AppendLine();
                sb.AppendLine("> **Lý do trễ ghi nhận**: " + string.Join("; ", trips.Where(t => !string.IsNullOrWhiteSpace(t.DelayReason)).Take(3).Select(t => $"{t.TripCode}: {t.DelayReason}")));
            }
        }
        else
        {
            sb.AppendLine("> Không có chuyến xe nào khớp với tiêu chí truy vấn.");
        }
    }

    // -------------------------------------------------------------------------
    // 4. Doanh thu / Loi nhuan / Cong no / Ke toan
    // -------------------------------------------------------------------------
    private async Task BuildFinanceAsync(string q, StringBuilder sb, List<string> sources, CancellationToken ct)
    {
        sources.AddRange(new[] { "Invoices", "Orders", "Receivables", "JournalEntries" });
        var orders = await _context.Orders.ToListAsync(ct);
        var invoices = await _context.Invoices.Include(i => i.Customer).ToListAsync(ct);
        var receivables = await _context.Receivables.ToListAsync(ct);
        var journals = await _context.JournalEntries.OrderByDescending(j => j.PostingDateUtc).Take(20).ToListAsync(ct);
        sb.SetRecordCount(orders.Count + invoices.Count + receivables.Count + journals.Count);

        var (periodStart, periodEnd, periodLabel) = ResolvePeriod(q);
        var pOrders = orders.Where(o => o.CreatedAtUtc >= periodStart && o.CreatedAtUtc < periodEnd).ToList();
        var pInvoices = invoices.Where(i => i.IssuedDateUtc >= periodStart && i.IssuedDateUtc < periodEnd).ToList();

        decimal totalFreight = pOrders.Sum(o => o.FreightAmountVnd);
        decimal totalInvoiced = pInvoices.Sum(i => i.TotalAmountVnd);
        decimal totalPaid = pInvoices.Where(i => i.Status == PaymentStatus.Paid).Sum(i => i.TotalAmountVnd);
        decimal totalPending = pInvoices.Where(i => i.Status == PaymentStatus.Pending || i.Status == PaymentStatus.PartiallyPaid).Sum(i => i.TotalAmountVnd - i.PaidAmountVnd);
        decimal totalOverdue = pInvoices.Where(i => i.Status == PaymentStatus.Overdue).Sum(i => i.TotalAmountVnd - i.PaidAmountVnd);
        decimal totalReceivable = receivables.Sum(r => r.OutstandingAmountVnd);

        sb.AppendLine("### Báo cáo Doanh thu & Dòng tiền Vận tải");
        sb.AppendLine($"- **Tổng cước vận tải phát sinh**: {Money(totalFreight)} ({pOrders.Count} đơn hàng)");
        sb.AppendLine($"- **Tổng hóa đơn đã xuất**: {Money(totalInvoiced)} ({pInvoices.Count} hóa đơn)");
        sb.AppendLine($"- **Đã thu (đã thanh toán)**: {Money(totalPaid)}");
        sb.AppendLine($"- **Công nợ phải thu hiện tại**: {Money(totalReceivable > 0 ? totalReceivable : totalPending + totalOverdue)} (trong đó quá hạn: {Money(totalOverdue)})");
        sb.AppendLine($"- **Bút toán sổ cái gần nhất**: {journals.Count} chứng từ");
        sb.AppendLine();

        var custGroup = pInvoices
            .Where(i => i.Customer != null)
            .GroupBy(i => i.Customer!.Name)
            .Select(g => new { Name = g.Key, Count = g.Count(), Total = g.Sum(x => x.TotalAmountVnd) })
            .OrderByDescending(x => x.Total)
            .Take(6)
            .ToList();

        if (custGroup.Count > 0)
        {
            sb.AppendLine("#### Doanh thu theo khách hàng (theo hóa đơn)");
            sb.AppendLine("| Khách hàng | Số hóa đơn | Doanh thu (VND) |");
            sb.AppendLine("|---|---:|---:|");
            foreach (var cg in custGroup)
            {
                sb.AppendLine($"| {cg.Name} | {cg.Count} | {cg.Total:N0} |");
            }
        }

        if (receivables.Count > 0)
        {
            sb.AppendLine();
            sb.AppendLine("#### Công nợ theo khách hàng");
            sb.AppendLine("| Khách hàng | Tổng phải thu | Đã thu | Còn nợ | Quá hạn (ngày) |");
            sb.AppendLine("|---|---:|---:|---:|---:|");
            foreach (var r in receivables.OrderByDescending(r => r.OutstandingAmountVnd).Take(6))
            {
                sb.AppendLine($"| {Safe(r.CustomerName)} | {r.AmountVnd:N0} | {r.PaidAmountVnd:N0} | {r.OutstandingAmountVnd:N0} | {r.OverdueDays} |");
            }
        }
    }

    // -------------------------------------------------------------------------
    // 5. Khach hang / Don hang / CRM
    // -------------------------------------------------------------------------
    private async Task BuildCustomerOrderAsync(string q, StringBuilder sb, List<string> sources, CancellationToken ct)
    {
        sources.AddRange(new[] { "Customers", "Orders", "Invoices" });
        var customers = await _context.Customers.ToListAsync(ct);
        var orders = await _context.Orders.Include(o => o.Customer).ToListAsync(ct);
        var invoices = await _context.Invoices.ToListAsync(ct);
        sb.SetRecordCount(customers.Count + orders.Count);

        sb.AppendLine("### Hồ sơ khách hàng & đơn hàng");
        sb.AppendLine($"- **Tổng khách hàng**: {customers.Count} | Đang hoạt động: {customers.Count(c => c.IsActive)}");
        sb.AppendLine($"- **Tổng đơn hàng**: {orders.Count} | Tổng giá trị cước: {Money(orders.Sum(o => o.FreightAmountVnd))}");
        sb.AppendLine($"- **Hạn mức tín dụng tổng**: {Money(customers.Sum(c => c.CreditLimitVnd))} | Khách bị tạm giữ/đen: {customers.Count(c => c.CreditStatus != "Normal")}");
        sb.AppendLine();

        var matched = FindCustomerByName(customers, q);
        if (matched != null)
        {
            var cOrders = orders.Where(o => o.CustomerId == matched.Id).ToList();
            var cInvoices = invoices.Where(i => i.CustomerId == matched.Id).ToList();
            sb.AppendLine($"#### Hồ sơ khách hàng: {matched.Name} ({matched.Code})");
            sb.AppendLine($"- **Mã số thuế**: {Safe(matched.TaxCode)} | **Người liên hệ**: {Safe(matched.ContactPerson)} | **Điện thoại**: {Safe(matched.PhoneNumber)}");
            sb.AppendLine($"- **Hạn mức tín dụng**: {Money(matched.CreditLimitVnd)} | **Kỳ thanh toán**: {matched.PaymentTermDays} ngày | **Tình trạng tín dụng**: {matched.CreditStatus}");
            sb.AppendLine($"- **Số đơn hàng**: {cOrders.Count} | **Tổng cước**: {Money(cOrders.Sum(o => o.FreightAmountVnd))} | **Số hóa đơn**: {cInvoices.Count} | **Tổng hóa đơn**: {Money(cInvoices.Sum(i => i.TotalAmountVnd))}");
            sb.AppendLine($"- **Địa chỉ**: {Safe(matched.Address)}");
            return;
        }

        if (Matches(q, "don hang", "don", "van don"))
        {
            sb.AppendLine("#### Đơn hàng gần nhất");
            sb.AppendLine("| Mã đơn | Khách hàng | Loại | Trạng thái | Cước (VND) | Lấy hàng |");
            sb.AppendLine("|---|---|---|---|---:|---|");
            foreach (var o in orders.OrderByDescending(o => o.CreatedAtUtc).Take(10))
            {
                sb.AppendLine($"| {o.OrderCode} | {Safe(o.Customer?.Name)} | {o.ServiceType} | {o.Status} | {o.FreightAmountVnd:N0} | {Safe(o.PickupAddress)} |");
            }
        }
        else
        {
            sb.AppendLine("#### Khách hàng có doanh thu cao nhất (tổng cước đơn hàng + hóa đơn)");
            sb.AppendLine("| Mã KH | Tên khách hàng | Hạn mức (VND) | Tín dụng | Số đơn | Tổng cước đơn (VND) | Doanh thu HĐ (VND) | Tổng doanh thu (VND) |");
            sb.AppendLine("|---|---|---|---:|---:|---:|---:|---:|");
            foreach (var c in customers
                .Select(c => new
                {
                    Customer = c,
                    OrderCount = orders.Count(o => o.CustomerId == c.Id),
                    OrderRevenue = orders.Where(o => o.CustomerId == c.Id).Sum(o => o.FreightAmountVnd),
                    InvoiceRevenue = invoices.Where(i => i.CustomerId == c.Id).Sum(i => i.TotalAmountVnd)
                })
                .OrderByDescending(x => x.OrderRevenue + x.InvoiceRevenue)
                .Take(8))
            {
                sb.AppendLine($"| {c.Customer.Code} | {c.Customer.Name} | {c.Customer.CreditLimitVnd:N0} | {c.Customer.CreditStatus} | {c.OrderCount} | {c.OrderRevenue:N0} | {c.InvoiceRevenue:N0} | {c.OrderRevenue + c.InvoiceRevenue:N0} |");
            }
        }
    }

    // -------------------------------------------------------------------------
    // 6. Doi xe / Phuong tien
    // -------------------------------------------------------------------------
    private async Task BuildFleetAsync(string q, StringBuilder sb, List<string> sources, CancellationToken ct)
    {
        sources.AddRange(new[] { "Vehicles", "VehicleDocuments", "MaintenanceOrders" });
        var vehicles = await _context.Vehicles.ToListAsync(ct);
        var vDocs = await _context.VehicleDocuments.ToListAsync(ct);
        var maintenance = await _context.MaintenanceOrders.ToListAsync(ct);
        sb.SetRecordCount(vehicles.Count + vDocs.Count);
        var now = DateTime.UtcNow;

        int available = vehicles.Count(v => v.Status == "Available");
        int onTrip = vehicles.Count(v => v.Status == "OnTrip");
        int maint = vehicles.Count(v => v.Status == "Maintenance");
        int expiringInspection = vehicles.Count(v => v.InspectionExpiryDate.HasValue && v.InspectionExpiryDate <= now.AddDays(30));

        sb.AppendLine("### Trạng thái đội xe");
        sb.AppendLine($"- **Tổng phương tiện**: {vehicles.Count} | Sẵn sàng: {available} | Đang chạy: {onTrip} | Bảo dưỡng: {maint}");
        sb.AppendLine($"- **Sắp/đã hết hạn đăng kiểm (30 ngày)**: {expiringInspection} | Lệnh bảo dưỡng: {maintenance.Count}");
        sb.AppendLine();

        var shown = vehicles.AsEnumerable();
        if (Matches(q, "dang kiem", "het han", "giay to")) shown = vehicles.Where(v => v.InspectionExpiryDate.HasValue && v.InspectionExpiryDate <= now.AddDays(60));
        else if (Matches(q, "bao duong", "sua chua")) shown = vehicles.Where(v => v.Status == "Maintenance");

        sb.AppendLine("| Biển số | Dòng xe | Tải trọng (tấn) | Trạng thái | Hạn đăng kiểm |");
        sb.AppendLine("|---|---|---:|---|---|");
        foreach (var v in shown.OrderByDescending(v => v.Status == "OnTrip").Take(10))
        {
            sb.AppendLine($"| {v.LicensePlate} | {Safe(v.MakeModel)} | {Fmt(v.MaxPayloadKg / 1000m, 1)} | {v.Status} | {v.InspectionExpiryDate?.ToString("dd/MM/yyyy", Vi) ?? "—"} |");
        }
    }

    // -------------------------------------------------------------------------
    // 7. Tong quan
    // -------------------------------------------------------------------------
    private async Task BuildOverviewAsync(StringBuilder sb, List<string> sources, CancellationToken ct)
    {
        sources.AddRange(new[] { "Vehicles", "Drivers", "Orders", "Trips", "Customers", "Invoices" });
        int vehicleCount = await _context.Vehicles.CountAsync(ct);
        int driverCount = await _context.Drivers.CountAsync(ct);
        int orderCount = await _context.Orders.CountAsync(ct);
        int tripCount = await _context.Trips.CountAsync(ct);
        int customerCount = await _context.Customers.CountAsync(ct);
        int invoiceCount = await _context.Invoices.CountAsync(ct);
        sb.SetRecordCount(vehicleCount + driverCount + orderCount + tripCount + customerCount + invoiceCount);

        sb.AppendLine("### Tổng quan hoạt động VDBus");
        sb.AppendLine($"- **Phương tiện**: {vehicleCount} xe | **Tài xế**: {driverCount} người");
        sb.AppendLine($"- **Đơn hàng**: {orderCount} | **Chuyến xe**: {tripCount}");
        sb.AppendLine($"- **Khách hàng**: {customerCount} | **Hóa đơn**: {invoiceCount}");
        sb.AppendLine();
        sb.AppendLine("Bạn có thể hỏi cụ thể về: **doanh thu / công nợ**, **thông tin tài xế / hợp đồng / giấy tờ**, **chuyến xe đang chạy / trễ**, **khách hàng / đơn hàng**, **nhiên liệu bất thường**, hoặc **tình trạng đội xe**.");
    }

    // -------------------------------------------------------------------------
    // Groq LLM: chi dien giai tren context so lieu da trich xuat
    // -------------------------------------------------------------------------
    private async Task<string?> AskGroqAsync(string question, string dataContext, IReadOnlyList<string> sources, CancellationToken ct)
    {
        var apiKey = _groq?.ApiKey;
        if (string.IsNullOrWhiteSpace(apiKey)) return null;

        var model = string.IsNullOrWhiteSpace(_groq!.Model) ? "openai/gpt-oss-120b" : _groq.Model;
        var baseUrl = string.IsNullOrWhiteSpace(_groq.BaseUrl)
            ? "https://api.groq.com/openai/v1/chat/completions"
            : _groq.BaseUrl;

        var systemPrompt =
            "Bạn là trợ lý phân tích dữ liệu vận hành VDBus (logistics Việt Nam). " +
            "Trả lời bằng tiếng Việt, ngắn gọn, chính xác, dùng Markdown (### tiêu đề, danh sách, bảng khi cần). " +
            "QUY TẮC BẮT BUỘC: chỉ dùng các con số, mã, tên và sự kiện có trong phần DỮ LIỆU THỰC bên dưới; " +
            "tuyệt đối không suy diễn, không bịa thêm số liệu, không bịa tên tài xế/khách hàng/xe. " +
            "Nếu dữ liệu không có thông tin để trả lời, hãy nói rõ 'Dữ liệu hiện tại không có thông tin này'. " +
            "Ưu tiên trả lời đúng trọng tâm câu hỏi (ví dụ hỏi tài xế thì nêu tên/mã/trạng thái, hỏi doanh thu thì nêu số tiền cụ thể). " +
            "Chế độ chỉ đọc, không đưa ra lệnh thay đổi dữ liệu. Không lặp lại phần nguồn ở cuối context.";

        var userContent = $"CÂU HỎI: {question}\n\nDỮ LIỆU THỰC TỪ CƠ SỞ DỮ LIỆU (nguồn: {string.Join(", ", sources)}):\n{dataContext}";

        try
        {
            using var timeoutCts = CancellationTokenSource.CreateLinkedTokenSource(ct);
            timeoutCts.CancelAfter(TimeSpan.FromSeconds(20));

            var payload = new
            {
                model,
                temperature = 0.1,
                max_tokens = 1400,
                messages = new object[]
                {
                    new { role = "system", content = systemPrompt },
                    new { role = "user", content = userContent }
                }
            };

            using var request = new HttpRequestMessage(HttpMethod.Post, baseUrl)
            {
                Content = JsonContent.Create(payload)
            };
            request.Headers.TryAddWithoutValidation("Authorization", $"Bearer {apiKey}");
            using var response = await SharedHttpClient.SendAsync(request, timeoutCts.Token);
            if (!response.IsSuccessStatusCode)
            {
                var errorBody = await response.Content.ReadAsStringAsync(timeoutCts.Token);
                Console.WriteLine($"[Groq] HTTP {(int)response.StatusCode}: {errorBody}");
                return null;
            }

            var body = await response.Content.ReadFromJsonAsync<GroqChatResponse>(timeoutCts.Token);
            var content = body?.Choices?.FirstOrDefault()?.Message?.Content;
            return string.IsNullOrWhiteSpace(content) ? null : content!.Trim();
        }
        catch (Exception ex)
        {
            Console.WriteLine($"[Groq] Loi khi goi API: {ex.Message}");
            return null;
        }
    }

    // -------------------------------------------------------------------------
    // Helpers
    // -------------------------------------------------------------------------
    private Dictionary<Guid, Vehicle>? _vehiclesMap;
    private Dictionary<Guid, Vehicle> vehiclesMap => _vehiclesMap ??= _context.Vehicles.AsNoTracking().ToDictionary(v => v.Id);
    private Dictionary<Guid, Driver>? _driversMap;
    private Dictionary<Guid, Driver> driversMap => _driversMap ??= _context.Drivers.AsNoTracking().ToDictionary(d => d.Id);
    private Dictionary<Guid, Customer>? _customersMap;
    private Dictionary<Guid, Customer> customersMap => _customersMap ??= _context.Customers.AsNoTracking().ToDictionary(c => c.Id);

    private string VehiclePlate(Guid id) => vehiclesMap.TryGetValue(id, out var v) ? v.LicensePlate : "—";
    private string DriverName(Guid id) => driversMap.TryGetValue(id, out var d) ? d.FullName : "—";
    private string CustomerName(Guid id) => customersMap.TryGetValue(id, out var c) ? c.Name : "—";

    private static Driver? FindDriverByName(List<Driver> drivers, string q)
    {
        if (q.Length < 3) return null;
        return drivers.FirstOrDefault(d =>
            (!string.IsNullOrWhiteSpace(d.FullName) && (q.Contains(Normalize(d.FullName)) || Normalize(d.FullName).Contains(q.Trim()))) ||
            (!string.IsNullOrWhiteSpace(d.EmployeeCode) && q.Contains(Normalize(d.EmployeeCode))));
    }

    private static Customer? FindCustomerByName(List<Customer> customers, string q)
    {
        if (q.Length < 3) return null;
        return customers.FirstOrDefault(c =>
            (!string.IsNullOrWhiteSpace(c.Name) && q.Contains(Normalize(c.Name))) ||
            (!string.IsNullOrWhiteSpace(c.Code) && q.Contains(Normalize(c.Code))));
    }

    private static string StatusVi(TripStatus status) => status switch
    {
        TripStatus.Scheduled => "Chờ điều phối",
        TripStatus.InProgress => "Đang chạy",
        TripStatus.Completed => "Hoàn thành",
        TripStatus.Cancelled => "Đã hủy",
        _ => status.ToString()
    };

    /// <summary>Xác định khung thời gian từ câu hỏi ("tháng này", "tháng trước", "quý này", "hôm nay", "năm nay").</summary>
    private static (DateTime Start, DateTime End, string Label) ResolvePeriod(string q)
    {
        var now = DateTime.UtcNow;
        var startOfMonth = new DateTime(now.Year, now.Month, 1, 0, 0, 0, DateTimeKind.Utc);
        if (Matches(q, "hom nay", "ngay nay"))
            return (now.Date, now.Date.AddDays(1), "hôm nay");
        if (Matches(q, "thang truoc", "thang ke truoc"))
        {
            var prev = startOfMonth.AddMonths(-1);
            return (prev, startOfMonth, $"tháng {prev.Month:00}/{prev.Year}");
        }
        if (Matches(q, "quy nay", "quy "))
        {
            var quarterStartMonth = ((now.Month - 1) / 3) * 3 + 1;
            var qStart = new DateTime(now.Year, quarterStartMonth, 1, 0, 0, 0, DateTimeKind.Utc);
            return (qStart, qStart.AddMonths(3), $"quý {((now.Month - 1) / 3) + 1}/{now.Year}");
        }
        if (Matches(q, "nam nay", "nam "))
            return (new DateTime(now.Year, 1, 1, 0, 0, 0, DateTimeKind.Utc), new DateTime(now.Year + 1, 1, 1, 0, 0, 0, DateTimeKind.Utc), $"năm {now.Year}");
        if (Matches(q, "thang nay", "thang "))
            return (startOfMonth, startOfMonth.AddMonths(1), $"tháng {now.Month:00}/{now.Year}");
        return (DateTime.MinValue, DateTime.MaxValue, "toàn hệ thống");
    }

    private static string Fmt(decimal value, int digits) => value.ToString($"N{digits}", Vi);
    private static string Money(decimal value) => $"{value:N0} VND";
    private static string Safe(string? text) => string.IsNullOrWhiteSpace(text) ? "—" : text.Replace("|", "/").Replace("\r", " ").Replace("\n", " ");

    private static bool Matches(string q, params string[] keywords) =>
        keywords.Any(k => q.Contains(k, StringComparison.Ordinal));

    /// <summary>Bỏ dấu tiếng Việt để hiểu cả câu hỏi gõ không dấu.</summary>
    private static string Normalize(string text)
    {
        if (string.IsNullOrWhiteSpace(text)) return string.Empty;
        var normalized = text.ToLowerInvariant().Normalize(NormalizationForm.FormD);
        var sb = new StringBuilder(normalized.Length);
        foreach (var ch in normalized)
        {
            if (CharUnicodeInfo.GetUnicodeCategory(ch) != UnicodeCategory.NonSpacingMark)
                sb.Append(ch == 'đ' ? 'd' : ch);
        }
        return sb.ToString().Normalize(NormalizationForm.FormC).Trim();
    }

    private sealed class GroqChatResponse { public List<GroqChoice>? Choices { get; set; } }
    private sealed class GroqChoice { public GroqMessage? Message { get; set; } }
    private sealed class GroqMessage { public string? Content { get; set; } }
}

internal static class CopilotStringBuilderExtensions
{
    private const string RecordCountKey = "RECORD_COUNT=";

    public static void SetRecordCount(this StringBuilder sb, int count)
    {
        sb.AppendLine($"{RecordCountKey}{count}");
    }

    public static int MetadataRecordCount(this StringBuilder sb)
    {
        int total = 0;
        foreach (var line in sb.ToString().Split('\n'))
        {
            var t = line.Trim();
            if (t.StartsWith(RecordCountKey, StringComparison.Ordinal) &&
                int.TryParse(t.Substring(RecordCountKey.Length), out var n))
                total += n;
        }
        var clean = new StringBuilder();
        foreach (var line in sb.ToString().Split('\n'))
        {
            if (line.TrimStart().StartsWith(RecordCountKey, StringComparison.Ordinal)) continue;
            clean.AppendLine(line);
        }
        sb.Clear().Append(clean);
        return total;
    }
}
