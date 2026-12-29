using System;
using System.Collections.Generic;
using System.Linq;
using System.Text.Json;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.EntityFrameworkCore;
using VDBus.Application.Common.Interfaces;
using VDBus.Application.DTOs.Telematics;
using VDBus.Domain.Entities;
using VDBus.Domain.Enums;

namespace VDBus.Application.Services;

public class TelematicsService : ITelematicsService
{
    private readonly IApplicationDbContext _context;
    private readonly ITelematicsNotificationService _notificationService;
    private readonly ICurrentTenantService? _currentTenantService;
    private readonly IGeofenceService? _geofenceService;

    public TelematicsService(
        IApplicationDbContext context,
        ITelematicsNotificationService notificationService,
        ICurrentTenantService? currentTenantService = null,
        IGeofenceService? geofenceService = null)
    {
        _context = context;
        _notificationService = notificationService;
        _currentTenantService = currentTenantService;
        _geofenceService = geofenceService;
    }

    public async Task<TelemetryDto> IngestTelemetryAsync(TelemetryDto telemetry, CancellationToken ct = default)
    {
        if (_currentTenantService?.TenantId is Guid authTenantId && authTenantId != Guid.Empty)
        {
            telemetry.TenantId = authTenantId;
        }
        if (telemetry.RecordedAtUtc == default)
        {
            telemetry.RecordedAtUtc = DateTime.UtcNow;
        }

        // Serialize Tire pressures if present
        if (telemetry.TirePressures.Count > 0 && string.IsNullOrWhiteSpace(telemetry.TirePressuresJson))
        {
            telemetry.TirePressuresJson = JsonSerializer.Serialize(telemetry.TirePressures);
        }

        // Thiết bị mobile tự đăng ký lần đầu gửi GPS. TelemetryRecords.DeviceId
        // có FK tới Devices, nếu không tạo device ở đây thì mọi GPS push từ app
        // sẽ bị lỗi 500 (FK violation) và không bao giờ lên web admin.
        if (telemetry.DeviceId is Guid deviceId && deviceId != Guid.Empty)
        {
            var knownDevice = await _context.Devices
                .AsNoTracking()
                .AnyAsync(d => d.Id == deviceId, ct);
            if (!knownDevice)
            {
                _context.Devices.Add(new Device
                {
                    Id = deviceId,
                    TenantId = telemetry.TenantId,
                    SerialNumber = deviceId.ToString("D"),
                    Name = "Thiết bị GPS mobile",
                    DeviceType = DeviceType.GpsTracker,
                    VehicleId = telemetry.VehicleId,
                    LastHeartbeatUtc = telemetry.RecordedAtUtc,
                    BatteryPercentage = telemetry.BatteryPercent,
                    IsActive = true,
                    FirmwareVersion = "mobile",
                    IsSimulated = false,
                });
            }
            else
            {
                var device = await _context.Devices.FirstOrDefaultAsync(d => d.Id == deviceId, ct);
                if (device != null)
                {
                    device.LastHeartbeatUtc = telemetry.RecordedAtUtc;
                    device.BatteryPercentage = telemetry.BatteryPercent ?? device.BatteryPercentage;
                    device.VehicleId = telemetry.VehicleId;
                }
            }
        }

        // Một số thiết bị/emulator chỉ gửi toạ độ, không gửi vận tốc. Tính
        // tốc độ từ 2 GPS fix liên tiếp để web admin vẫn hiển thị km/h đúng.
        if (telemetry.SpeedKmh <= 0)
        {
            var computedSpeed = await ComputeSpeedFromPreviousAsync(telemetry, ct);
            if (computedSpeed.HasValue) telemetry.SpeedKmh = computedSpeed.Value;
        }

        var record = new TelemetryRecord
        {
            TenantId = telemetry.TenantId,
            VehicleId = telemetry.VehicleId,
            DeviceId = telemetry.DeviceId,
            RecordedAtUtc = telemetry.RecordedAtUtc,
            Latitude = telemetry.Latitude,
            Longitude = telemetry.Longitude,
            SpeedKmh = telemetry.SpeedKmh,
            HeadingDegrees = telemetry.HeadingDegrees,
            TripDistanceKm = telemetry.TripDistanceKm,
            AccuracyMeters = telemetry.AccuracyMeters,
            BatteryPercent = telemetry.BatteryPercent,
            NetworkStatus = telemetry.NetworkStatus,
            TemperatureCelsius = telemetry.TemperatureCelsius,
            HumidityPercentage = telemetry.HumidityPercentage,
            FuelLevelPercentage = telemetry.FuelLevelPercentage,
            TirePressuresJson = telemetry.TirePressuresJson,
            IsDoorOpen = telemetry.IsDoorOpen,
            IsSimulated = telemetry.IsSimulated
        };

        _context.TelemetryRecords.Add(record);

        // Tính quãng đường tích lũy từ 2 điểm GPS liên tiếp nếu client không gửi sẵn.
        if (telemetry.TripDistanceKm <= 0)
        {
            telemetry.TripDistanceKm = await ComputeTripDistanceAsync(telemetry, ct);
        }

        // Update vehicle live position + odometer
        var vehicle = await _context.Vehicles.FirstOrDefaultAsync(v => v.Id == telemetry.VehicleId, ct);
        if (vehicle != null)
        {
            vehicle.CurrentLocationLat = telemetry.Latitude;
            vehicle.CurrentLocationLng = telemetry.Longitude;
            vehicle.LastLocationUpdateUtc = telemetry.RecordedAtUtc;
            if (telemetry.TripDistanceKm > 0)
            {
                vehicle.CurrentOdometerKm += (decimal)telemetry.TripDistanceKm;
            }
            telemetry.LicensePlate = vehicle.LicensePlate;
        }

        // Cộng dồn quãng đường thực tế vào chuyến đi đang hoạt động
        if (telemetry.TripDistanceKm > 0)
        {
            var activeTrip = await _context.Trips
                .Where(t => t.VehicleId == telemetry.VehicleId &&
                            (t.Status == TripStatus.InProgress || t.Status == TripStatus.Scheduled))
                .OrderByDescending(t => t.StartTimeUtc)
                .FirstOrDefaultAsync(ct);
            if (activeTrip != null)
            {
                activeTrip.ActualDistanceKm += (decimal)telemetry.TripDistanceKm;
            }
        }

        await _context.SaveChangesAsync(ct);

        // Kiểm tra Geofence & neo xe bến bãi khi phương tiện di chuyển
        if (_geofenceService != null && telemetry.VehicleId != Guid.Empty)
        {
            try
            {
                await _geofenceService.ProcessVehicleLocationAsync(
                    telemetry.VehicleId,
                    telemetry.Latitude,
                    telemetry.Longitude,
                    telemetry.RecordedAtUtc,
                    ct);
            }
            catch
            {
                // Không để lỗi geofence làm gián đoạn luồng định vị GPS live
            }
        }

        // Broadcast to clients via SignalR notification service
        await _notificationService.BroadcastTelemetryAsync(telemetry, ct);

        return telemetry;
    }

    /// <summary>
    /// Tính km/h từ vị trí trước đó của cùng xe (fallback cho thiết bị chỉ gửi
    /// toạ độ, ví dụ emulator Android với geo fix). Giới hạn 200 km/h để loại
    /// nhiễu khi thiết bị nhảy toạ độ.
    /// </summary>
    private async Task<double?> ComputeSpeedFromPreviousAsync(
        TelemetryDto telemetry,
        CancellationToken ct)
    {
        var previous = await _context.TelemetryRecords
            .AsNoTracking()
            .Where(t => t.VehicleId == telemetry.VehicleId)
            .OrderByDescending(t => t.RecordedAtUtc)
            .FirstOrDefaultAsync(ct);
        if (previous == null) return null;

        var seconds = (telemetry.RecordedAtUtc - previous.RecordedAtUtc).TotalSeconds;
        if (seconds <= 0 || seconds > 60) return null;

        const double earthRadiusKm = 6371.0;
        double ToRad(double d) => d * Math.PI / 180.0;
        var dLat = ToRad(telemetry.Latitude - previous.Latitude);
        var dLng = ToRad(telemetry.Longitude - previous.Longitude);
        var lat1 = ToRad(previous.Latitude);
        var lat2 = ToRad(telemetry.Latitude);
        var a = Math.Sin(dLat / 2) * Math.Sin(dLat / 2) +
                Math.Cos(lat1) * Math.Cos(lat2) * Math.Sin(dLng / 2) * Math.Sin(dLng / 2);
        var distanceKm = 2 * earthRadiusKm * Math.Asin(Math.Sqrt(Math.Min(1, a)));
        var kmh = distanceKm / seconds * 3600.0;
        return kmh > 0 && kmh <= 200 ? Math.Round(kmh) : null;
    }

    /// <summary>
    /// Tính quãng đường (km) giữa 2 điểm telemetry liên tiếp của cùng xe.
    /// </summary>
    private async Task<double> ComputeTripDistanceAsync(
        TelemetryDto telemetry,
        CancellationToken ct)
    {
        var previous = await _context.TelemetryRecords
            .AsNoTracking()
            .Where(t => t.VehicleId == telemetry.VehicleId)
            .OrderByDescending(t => t.RecordedAtUtc)
            .FirstOrDefaultAsync(ct);
        if (previous == null) return 0;

        var seconds = (telemetry.RecordedAtUtc - previous.RecordedAtUtc).TotalSeconds;
        if (seconds <= 0 || seconds > 60) return 0;

        const double earthRadiusKm = 6371.0;
        double ToRad(double d) => d * Math.PI / 180.0;
        var dLat = ToRad(telemetry.Latitude - previous.Latitude);
        var dLng = ToRad(telemetry.Longitude - previous.Longitude);
        var lat1 = ToRad(previous.Latitude);
        var lat2 = ToRad(telemetry.Latitude);
        var a = Math.Sin(dLat / 2) * Math.Sin(dLat / 2) +
                Math.Cos(lat1) * Math.Cos(lat2) * Math.Sin(dLng / 2) * Math.Sin(dLng / 2);
        var distKm = 2 * earthRadiusKm * Math.Asin(Math.Sqrt(Math.Min(1, a)));
        // Loại nhiễu nhảy tọa độ (> 10 km trong 60s)
        return distKm > 0 && distKm <= 10 ? Math.Round(distKm, 4) : 0;
    }

    public async Task<IReadOnlyList<TelemetryDto>> GetLatestFleetLocationsAsync(CancellationToken ct = default)
    {
        var tenantId = _currentTenantService?.TenantId;
        var vehicles = await _context.Vehicles
            .AsNoTracking()
            .Where(v => v.CurrentLocationLat.HasValue && v.CurrentLocationLng.HasValue
                        && (!tenantId.HasValue || v.TenantId == tenantId.Value))
            .ToListAsync(ct);

        // Lay toan bo record cua cac xe roi chon ban ghi moi nhat bang DistinctBy
        // (tranh loi dich GroupBy cua EF/SQL Server tra ve nhieu dong cho 1 xe).
        var vehicleIds = vehicles.Select(v => v.Id).ToList();
        var latestByVehicle = (await _context.TelemetryRecords
            .AsNoTracking()
            .Where(t => vehicleIds.Contains(t.VehicleId))
            .OrderByDescending(t => t.RecordedAtUtc)
            .ToListAsync(ct))
            .DistinctBy(t => t.VehicleId)
            .ToDictionary(t => t.VehicleId);

        var list = vehicles.Select(v =>
        {
            latestByVehicle.TryGetValue(v.Id, out var latestRecord);
            return new TelemetryDto
            {
                TenantId = v.TenantId,
                VehicleId = v.Id,
                LicensePlate = v.LicensePlate,
                Latitude = v.CurrentLocationLat ?? 16.074,
                Longitude = v.CurrentLocationLng ?? 108.153,
                SpeedKmh = latestRecord?.SpeedKmh ?? 0,
                TripDistanceKm = latestRecord?.TripDistanceKm ?? 0,
                HeadingDegrees = latestRecord?.HeadingDegrees ?? 0,
                TemperatureCelsius = latestRecord?.TemperatureCelsius,
                FuelLevelPercentage = latestRecord?.FuelLevelPercentage,
                TirePressuresJson = latestRecord?.TirePressuresJson,
                RecordedAtUtc = v.LastLocationUpdateUtc ?? v.UpdatedAtUtc ?? v.CreatedAtUtc,
                IsSimulated = latestRecord?.IsSimulated ?? v.IsSimulated
            };
        }).ToList();

        return list;
    }

    public async Task<IReadOnlyList<TelemetryDto>> GetVehicleTelemetryHistoryAsync(
        Guid vehicleId,
        DateTime fromUtc,
        DateTime toUtc,
        CancellationToken ct = default)
    {
        var vehicle = await _context.Vehicles.AsNoTracking().FirstOrDefaultAsync(v => v.Id == vehicleId, ct);

        var records = await _context.TelemetryRecords
            .AsNoTracking()
            .Where(t => t.VehicleId == vehicleId && t.RecordedAtUtc >= fromUtc && t.RecordedAtUtc <= toUtc)
            .OrderBy(t => t.RecordedAtUtc)
            .ToListAsync(ct);

        return records.Select(r => new TelemetryDto
        {
            TenantId = r.TenantId,
            VehicleId = r.VehicleId,
            DeviceId = r.DeviceId,
            LicensePlate = vehicle?.LicensePlate ?? string.Empty,
            Latitude = r.Latitude,
            Longitude = r.Longitude,
            SpeedKmh = r.SpeedKmh,
            HeadingDegrees = r.HeadingDegrees,
            TemperatureCelsius = r.TemperatureCelsius,
            HumidityPercentage = r.HumidityPercentage,
            FuelLevelPercentage = r.FuelLevelPercentage,
            TirePressuresJson = r.TirePressuresJson,
            IsDoorOpen = r.IsDoorOpen,
            RecordedAtUtc = r.RecordedAtUtc,
            IsSimulated = r.IsSimulated
        }).ToList();
    }
}
