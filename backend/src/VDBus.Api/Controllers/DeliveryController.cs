using System;
using System.Collections.Generic;
using System.Linq;
using System.Security.Cryptography;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using VDBus.Application.Common.Interfaces;
using VDBus.Domain.Entities;
using VDBus.Domain.Enums;

namespace VDBus.Api.Controllers;

/// <summary>
/// Giao nhan & quan ly hang hoa: van don, phieu giao nhan, chu ky dien tu,
/// QR/Barcode, kien hang, hang hoan, hu hong that lac, COD, kho trung chuyen.
/// </summary>
[ApiController]
[Route("api/v1/delivery")]
[Authorize]
public class DeliveryController : ControllerBase
{
    private readonly IApplicationDbContext _context;

    public DeliveryController(IApplicationDbContext context)
    {
        _context = context;
    }

    // ======================= Van don =======================

    [HttpGet("waybills")]
    public async Task<ActionResult<IReadOnlyList<Waybill>>> GetWaybills(CancellationToken ct)
    {
        var list = await _context.Waybills
            .AsNoTracking()
            .OrderByDescending(w => w.CreatedAtUtc)
            .ToListAsync(ct);
        return Ok(list);
    }

    [HttpGet("waybills/{id}")]
    public async Task<ActionResult<Waybill>> GetWaybill(Guid id, CancellationToken ct)
    {
        var waybill = await _context.Waybills.AsNoTracking().FirstOrDefaultAsync(w => w.Id == id, ct);
        if (waybill == null) return NotFound("Không tìm thấy vận đơn.");
        return Ok(waybill);
    }

    [HttpPost("waybills")]
    [Authorize(Roles = "Admin,Dispatcher,FleetManager")]
    public async Task<ActionResult<Waybill>> CreateWaybill([FromBody] Waybill waybill, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(waybill.WaybillCode))
            waybill.WaybillCode = $"VD-{DateTime.UtcNow:yyyyMMdd}-{Guid.NewGuid().ToString("N")[..6]}";
        waybill.IssuedAtUtc = DateTime.UtcNow;
        _context.Waybills.Add(waybill);
        await _context.SaveChangesAsync(ct);
        return Ok(waybill);
    }

    [HttpPut("waybills/{id}/status")]
    [Authorize(Roles = "Admin,Dispatcher,FleetManager,Driver")]
    public async Task<ActionResult<Waybill>> UpdateWaybillStatus(Guid id, [FromBody] WaybillStatus status, CancellationToken ct)
    {
        var waybill = await _context.Waybills.FirstOrDefaultAsync(w => w.Id == id, ct);
        if (waybill == null) return NotFound("Không tìm thấy vận đơn.");
        waybill.Status = status;
        if (status == WaybillStatus.Delivered) waybill.DeliveredAtUtc = DateTime.UtcNow;
        waybill.UpdatedAtUtc = DateTime.UtcNow;
        await _context.SaveChangesAsync(ct);
        return Ok(waybill);
    }

    // ======================= Phieu giao nhan =======================

    [HttpGet("delivery-notes")]
    public async Task<ActionResult<IReadOnlyList<DeliveryNote>>> GetDeliveryNotes(CancellationToken ct)
    {
        var list = await _context.DeliveryNotes
            .AsNoTracking()
            .OrderByDescending(n => n.CreatedAtUtc)
            .ToListAsync(ct);
        return Ok(list);
    }

    [HttpPost("delivery-notes")]
    [Authorize(Roles = "Admin,Dispatcher,FleetManager,Driver")]
    public async Task<ActionResult<DeliveryNote>> CreateDeliveryNote([FromBody] DeliveryNote note, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(note.NoteCode))
            note.NoteCode = $"PN-{DateTime.UtcNow:yyyyMMdd}-{Guid.NewGuid().ToString("N")[..6]}";
        _context.DeliveryNotes.Add(note);
        await _context.SaveChangesAsync(ct);
        return Ok(note);
    }

    [HttpPut("delivery-notes/{id}/status")]
    [Authorize(Roles = "Admin,Dispatcher,FleetManager,Driver")]
    public async Task<ActionResult<DeliveryNote>> UpdateDeliveryNoteStatus(Guid id, [FromBody] DeliveryNoteStatus status, CancellationToken ct)
    {
        var note = await _context.DeliveryNotes.FirstOrDefaultAsync(n => n.Id == id, ct);
        if (note == null) return NotFound("Không tìm thấy phiếu giao nhận.");
        note.Status = status;
        note.UpdatedAtUtc = DateTime.UtcNow;
        await _context.SaveChangesAsync(ct);
        return Ok(note);
    }

    // ======================= Chu ky dien tu =======================

    /// <summary>Danh sach chu ky dien tu (ePOD).</summary>
    [HttpGet("signatures")]
    public async Task<ActionResult<IReadOnlyList<ElectronicSignature>>> GetSignatures(CancellationToken ct)
    {
        var list = await _context.ElectronicSignatures
            .AsNoTracking()
            .OrderByDescending(s => s.SignedAtUtc)
            .ToListAsync(ct);
        return Ok(list);
    }

    [HttpPost("signatures")]
    [Authorize(Roles = "Admin,Dispatcher,FleetManager,Driver")]
    public async Task<ActionResult<ElectronicSignature>> CaptureSignature([FromBody] ElectronicSignature signature, CancellationToken ct)
    {
        if (!string.IsNullOrWhiteSpace(signature.SignatureData))
        {
            signature.HashSha256 = ComputeSha256(signature.SignatureData);
        }
        signature.Status = SignatureStatus.Captured;
        signature.SignedAtUtc = DateTime.UtcNow;
        _context.ElectronicSignatures.Add(signature);
        await _context.SaveChangesAsync(ct);
        return Ok(signature);
    }

    [HttpPut("signatures/{id}/verify")]
    [Authorize(Roles = "Admin,Dispatcher,Accountant")]
    public async Task<ActionResult<ElectronicSignature>> VerifySignature(Guid id, [FromBody] string verifiedByUserId, CancellationToken ct)
    {
        var signature = await _context.ElectronicSignatures.FirstOrDefaultAsync(s => s.Id == id, ct);
        if (signature == null) return NotFound("Không tìm thấy chữ ký điện tử.");
        signature.Status = SignatureStatus.Verified;
        signature.VerifiedAtUtc = DateTime.UtcNow;
        signature.VerifiedByUserId = verifiedByUserId;
        await _context.SaveChangesAsync(ct);
        return Ok(signature);
    }

    private static string ComputeSha256(string input)
    {
        using var sha = SHA256.Create();
        var bytes = sha.ComputeHash(Encoding.UTF8.GetBytes(input));
        return Convert.ToHexString(bytes).ToLowerInvariant();
    }

    // ======================= QR / Barcode =======================

    [HttpGet("package-codes")]
    public async Task<ActionResult<IReadOnlyList<PackageCode>>> GetPackageCodes(Guid? waybillId, CancellationToken ct)
    {
        var query = _context.PackageCodes.AsNoTracking().AsQueryable();
        if (waybillId.HasValue) query = query.Where(c => c.WaybillId == waybillId.Value);
        var list = await query.OrderBy(c => c.CreatedAtUtc).ToListAsync(ct);
        return Ok(list);
    }

    [HttpPost("package-codes")]
    [Authorize(Roles = "Admin,Dispatcher,FleetManager")]
    public async Task<ActionResult<IReadOnlyList<PackageCode>>> GenerateCodes([FromBody] GenerateCodesRequest request, CancellationToken ct)
    {
        var created = new List<PackageCode>();
        for (int i = 0; i < request.Count; i++)
        {
            var code = new PackageCode
            {
                WaybillId = request.WaybillId,
                OrderId = request.OrderId,
                CodeValue = $"PKG-{Guid.NewGuid().ToString("N")[..12].ToUpperInvariant()}",
                CodeType = request.CodeType,
                BarcodeFormat = request.CodeType == "Barcode" ? "CODE128" : string.Empty,
                CreatedAtUtc = DateTime.UtcNow,
            };
            _context.PackageCodes.Add(code);
            created.Add(code);
        }
        await _context.SaveChangesAsync(ct);
        return Ok(created);
    }

    /// <summary>Quet ma QR/Barcode de xac nhan hang hoa.</summary>
    [HttpPost("package-codes/scan")]
    [Authorize(Roles = "Admin,Dispatcher,FleetManager,Driver")]
    public async Task<ActionResult<PackageCode>> ScanCode([FromBody] ScanCodeRequest request, CancellationToken ct)
    {
        var code = await _context.PackageCodes.FirstOrDefaultAsync(c => c.CodeValue == request.CodeValue, ct);
        if (code == null) return NotFound("Không tìm thấy mã hàng.");
        code.IsScanned = true;
        code.ScannedAtUtc = DateTime.UtcNow;
        code.ScannedByUserId = request.ScannedByUserId;
        code.ScanLocation = request.ScanLocation;
        await _context.SaveChangesAsync(ct);
        return Ok(code);
    }

    // ======================= Kien hang =======================

    [HttpGet("packages")]
    public async Task<ActionResult<IReadOnlyList<PackageItem>>> GetPackages(Guid? waybillId, CancellationToken ct)
    {
        var query = _context.PackageItems.AsNoTracking().AsQueryable();
        if (waybillId.HasValue) query = query.Where(p => p.WaybillId == waybillId.Value);
        var list = await query.OrderBy(p => p.CreatedAtUtc).ToListAsync(ct);
        return Ok(list);
    }

    [HttpPost("packages")]
    [Authorize(Roles = "Admin,Dispatcher,FleetManager")]
    public async Task<ActionResult<PackageItem>> CreatePackage([FromBody] PackageItem package, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(package.PackageCode))
            package.PackageCode = $"PKG-{Guid.NewGuid().ToString("N")[..8].ToUpperInvariant()}";
        _context.PackageItems.Add(package);
        await _context.SaveChangesAsync(ct);
        return Ok(package);
    }

    [HttpPut("packages/{id}/status")]
    [Authorize(Roles = "Admin,Dispatcher,FleetManager,Driver")]
    public async Task<ActionResult<PackageItem>> UpdatePackageStatus(Guid id, [FromBody] PackageStatus status, CancellationToken ct)
    {
        var package = await _context.PackageItems.FirstOrDefaultAsync(p => p.Id == id, ct);
        if (package == null) return NotFound("Không tìm thấy kiện hàng.");
        package.Status = status;
        await _context.SaveChangesAsync(ct);
        return Ok(package);
    }

    // ======================= Hang hoan =======================

    [HttpGet("returns")]
    public async Task<ActionResult<IReadOnlyList<ReturnGoods>>> GetReturns(CancellationToken ct)
    {
        var list = await _context.ReturnGoods
            .AsNoTracking()
            .OrderByDescending(r => r.CreatedAtUtc)
            .ToListAsync(ct);
        return Ok(list);
    }

    [HttpPost("returns")]
    [Authorize(Roles = "Admin,Dispatcher,Accountant")]
    public async Task<ActionResult<ReturnGoods>> CreateReturn([FromBody] ReturnGoods returnGoods, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(returnGoods.ReturnCode))
            returnGoods.ReturnCode = $"HH-{DateTime.UtcNow:yyyyMMdd}-{Guid.NewGuid().ToString("N")[..6]}";
        returnGoods.Status = ReturnStatus.Requested;
        returnGoods.RequestedAtUtc = DateTime.UtcNow;
        _context.ReturnGoods.Add(returnGoods);
        await _context.SaveChangesAsync(ct);
        return Ok(returnGoods);
    }

    [HttpPut("returns/{id}/status")]
    [Authorize(Roles = "Admin,Dispatcher,Accountant")]
    public async Task<ActionResult<ReturnGoods>> UpdateReturnStatus(Guid id, [FromBody] ReturnStatus status, CancellationToken ct)
    {
        var returnGoods = await _context.ReturnGoods.FirstOrDefaultAsync(r => r.Id == id, ct);
        if (returnGoods == null) return NotFound("Không tìm thấy hàng hoàn.");
        returnGoods.Status = status;
        if (status == ReturnStatus.Approved) returnGoods.ApprovedAtUtc = DateTime.UtcNow;
        if (status == ReturnStatus.Received) returnGoods.ReceivedAtUtc = DateTime.UtcNow;
        await _context.SaveChangesAsync(ct);
        return Ok(returnGoods);
    }

    // ======================= Hu hong / that lac =======================

    [HttpGet("incidents")]
    public async Task<ActionResult<IReadOnlyList<CargoIncident>>> GetIncidents(CancellationToken ct)
    {
        var list = await _context.CargoIncidents
            .AsNoTracking()
            .OrderByDescending(i => i.OccurredAtUtc)
            .ToListAsync(ct);
        return Ok(list);
    }

    [HttpPost("incidents")]
    [Authorize(Roles = "Admin,Dispatcher,FleetManager,Driver")]
    public async Task<ActionResult<CargoIncident>> CreateIncident([FromBody] CargoIncident incident, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(incident.IncidentCode))
            incident.IncidentCode = $"SC-{DateTime.UtcNow:yyyyMMdd}-{Guid.NewGuid().ToString("N")[..6]}";
        incident.Status = IncidentStatus.Open;
        _context.CargoIncidents.Add(incident);
        await _context.SaveChangesAsync(ct);
        return Ok(incident);
    }

    [HttpPut("incidents/{id}/status")]
    [Authorize(Roles = "Admin,Dispatcher,FleetManager")]
    public async Task<ActionResult<CargoIncident>> UpdateIncidentStatus(Guid id, [FromBody] IncidentStatus status, CancellationToken ct)
    {
        var incident = await _context.CargoIncidents.FirstOrDefaultAsync(i => i.Id == id, ct);
        if (incident == null) return NotFound("Không tìm thấy sự cố.");
        incident.Status = status;
        if (status == IncidentStatus.Resolved) incident.ResolvedAtUtc = DateTime.UtcNow;
        await _context.SaveChangesAsync(ct);
        return Ok(incident);
    }

    // ======================= COD =======================

    [HttpGet("cod")]
    public async Task<ActionResult<IReadOnlyList<CodTransaction>>> GetCodTransactions(CancellationToken ct)
    {
        var list = await _context.CodTransactions
            .AsNoTracking()
            .OrderByDescending(c => c.CreatedAtUtc)
            .ToListAsync(ct);
        return Ok(list);
    }

    [HttpPost("cod")]
    [Authorize(Roles = "Admin,Dispatcher,FleetManager,Driver")]
    public async Task<ActionResult<CodTransaction>> CreateCod([FromBody] CodTransaction cod, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(cod.TransactionCode))
            cod.TransactionCode = $"COD-{DateTime.UtcNow:yyyyMMdd}-{Guid.NewGuid().ToString("N")[..6]}";
        cod.Status = CodStatus.Pending;
        _context.CodTransactions.Add(cod);
        await _context.SaveChangesAsync(ct);
        return Ok(cod);
    }

    [HttpPut("cod/{id}/status")]
    [Authorize(Roles = "Admin,Dispatcher,FleetManager,Driver,Accountant")]
    public async Task<ActionResult<CodTransaction>> UpdateCodStatus(Guid id, [FromBody] CodStatus status, CancellationToken ct)
    {
        var cod = await _context.CodTransactions.FirstOrDefaultAsync(c => c.Id == id, ct);
        if (cod == null) return NotFound("Không tìm thấy giao dịch COD.");
        cod.Status = status;
        if (status == CodStatus.Collected) cod.CollectedAtUtc = DateTime.UtcNow;
        if (status == CodStatus.HandedOver) cod.HandedOverAtUtc = DateTime.UtcNow;
        if (status == CodStatus.Reconciled) cod.ReconciledAtUtc = DateTime.UtcNow;
        await _context.SaveChangesAsync(ct);
        return Ok(cod);
    }

    // ======================= Kho trung chuyen =======================

    [HttpGet("warehouses")]
    public async Task<ActionResult<IReadOnlyList<TransitWarehouse>>> GetWarehouses(CancellationToken ct)
    {
        var list = await _context.TransitWarehouses
            .AsNoTracking()
            .OrderBy(w => w.Name)
            .ToListAsync(ct);
        return Ok(list);
    }

    [HttpPost("warehouses")]
    [Authorize(Roles = "Admin,FleetManager")]
    public async Task<ActionResult<TransitWarehouse>> CreateWarehouse([FromBody] TransitWarehouse warehouse, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(warehouse.WarehouseCode))
            warehouse.WarehouseCode = $"KHO-{Guid.NewGuid().ToString("N")[..6].ToUpperInvariant()}";
        _context.TransitWarehouses.Add(warehouse);
        await _context.SaveChangesAsync(ct);
        return Ok(warehouse);
    }

    [HttpGet("warehouse-transactions")]
    public async Task<ActionResult<IReadOnlyList<WarehouseTransaction>>> GetWarehouseTransactions(Guid? warehouseId, CancellationToken ct)
    {
        var query = _context.WarehouseTransactions.AsNoTracking().AsQueryable();
        if (warehouseId.HasValue) query = query.Where(t => t.WarehouseId == warehouseId.Value);
        var list = await query.OrderByDescending(t => t.OccurredAtUtc).ToListAsync(ct);
        return Ok(list);
    }

    [HttpPost("warehouse-transactions")]
    [Authorize(Roles = "Admin,FleetManager")]
    public async Task<ActionResult<WarehouseTransaction>> CreateWarehouseTransaction([FromBody] WarehouseTransaction transaction, CancellationToken ct)
    {
        var warehouse = await _context.TransitWarehouses.FirstOrDefaultAsync(w => w.Id == transaction.WarehouseId, ct);
        if (warehouse != null)
        {
            if (transaction.Type == WarehouseStatus.In)
                warehouse.UsedCapacityCbm += transaction.VolumeCbm;
            else if (transaction.Type == WarehouseStatus.Out)
                warehouse.UsedCapacityCbm = Math.Max(0, warehouse.UsedCapacityCbm - transaction.VolumeCbm);
        }
        _context.WarehouseTransactions.Add(transaction);
        await _context.SaveChangesAsync(ct);
        return Ok(transaction);
    }
}

/// <summary>Request sinh nhieu ma QR/Barcode cho mot van don.</summary>
public class GenerateCodesRequest
{
    public Guid? WaybillId { get; set; }
    public Guid? OrderId { get; set; }
    public int Count { get; set; } = 1;
    public string CodeType { get; set; } = "QR";
}

/// <summary>Request quet ma QR/Barcode.</summary>
public class ScanCodeRequest
{
    public string CodeValue { get; set; } = string.Empty;
    public string ScannedByUserId { get; set; } = string.Empty;
    public string ScanLocation { get; set; } = string.Empty;
}
