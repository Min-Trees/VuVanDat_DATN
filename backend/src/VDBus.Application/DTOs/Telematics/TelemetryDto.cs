using System;
using System.Collections.Generic;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace VDBus.Application.DTOs.Telematics;

public class TirePressureItemDto
{
    public string Position { get; set; } = string.Empty; // e.g. "FrontLeft", "FrontRight", "RearAxle1LeftOuter"
    public double PressurePsi { get; set; } // Normal ~110 - 120 PSI for heavy trucks
    public double TemperatureCelsius { get; set; } // e.g. 40 - 55 C
    public string Status { get; set; } = "Normal"; // Normal, LowPressure, HighPressure, HighTemp
}

public class TelemetryDto
{
    public Guid TenantId { get; set; }
    public Guid VehicleId { get; set; }
    public string LicensePlate { get; set; } = string.Empty;
    /// <summary>
    /// Accepts both a native UUID and a stable device key (e.g. "dev-abc123")
    /// emitted by the Flutter mobile app. Non-UUID keys are mapped to a
    /// deterministic UUID so the database column stays typed as uuid.
    /// </summary>
    [JsonConverter(typeof(FlexibleGuidConverter))]
    public Guid? DeviceId { get; set; }
    public double Latitude { get; set; }
    public double Longitude { get; set; }
    public double SpeedKmh { get; set; }
    public double HeadingDegrees { get; set; }
    /// <summary>
    /// Quãng đường xe đã đi được tính từ GPS (km), do mobile tích lũy và gửi kèm
    /// telemetry để backend cập nhật CurrentOdometerKm & Trip.ActualDistanceKm.
    /// </summary>
    public double TripDistanceKm { get; set; }
    public double? AccuracyMeters { get; set; }
    public int? BatteryPercent { get; set; }
    public string? NetworkStatus { get; set; }
    public double? TemperatureCelsius { get; set; } // Chuỗi lạnh (-25C to +10C)
    public double? HumidityPercentage { get; set; }
    public double? FuelLevelPercentage { get; set; }
    public List<TirePressureItemDto> TirePressures { get; set; } = new();
    public string? TirePressuresJson { get; set; }
    public bool? IsDoorOpen { get; set; }
    public DateTime RecordedAtUtc { get; set; }
    public bool IsSimulated { get; set; } = true;
}

/// <summary>
/// Bridges mobile device identity ("dev-xxx" from SharedPreferences) with the
/// backend's uuid DeviceId column. The mapping is deterministic, so the same
/// phone always resolves to the same uuid without a DB schema change.
/// </summary>
public sealed class FlexibleGuidConverter : JsonConverter<Guid?>
{
    public override Guid? Read(ref Utf8JsonReader reader, Type typeToConvert, JsonSerializerOptions options)
    {
        if (reader.TokenType == JsonTokenType.Null) return null;
        if (reader.TokenType == JsonTokenType.String)
        {
            var value = reader.GetString();
            if (string.IsNullOrWhiteSpace(value)) return null;
            if (Guid.TryParse(value, out var parsed)) return parsed;
            return DeviceKeyToGuid(value!);
        }
        if (reader.TokenType == JsonTokenType.StartObject)
        {
            // Be tolerant of clients that serialize a Guid object.
            using var doc = JsonDocument.ParseValue(ref reader);
            return doc.RootElement.TryGetProperty("Value", out var v) && Guid.TryParse(v.GetString(), out var g)
                ? g
                : (Guid?)null;
        }
        return reader.TokenType == JsonTokenType.Number && reader.TryGetGuid(out var fromNumber)
            ? fromNumber
            : null;
    }

    public override void Write(Utf8JsonWriter writer, Guid? value, JsonSerializerOptions options)
    {
        if (value.HasValue) writer.WriteStringValue(value.Value.ToString("D"));
        else writer.WriteNullValue();
    }

    public static Guid DeviceKeyToGuid(string deviceKey)
    {
        var hash = System.Security.Cryptography.MD5.HashData(System.Text.Encoding.UTF8.GetBytes(deviceKey));
        // Force a stable RFC-4122 v4-like shape so consumers can treat it as a uuid.
        hash[6] = (byte)((hash[6] & 0x0f) | 0x40);
        hash[8] = (byte)((hash[8] & 0x3f) | 0x80);
        return new Guid(hash);
    }
}
