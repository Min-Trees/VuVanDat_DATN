using System;
using System.Collections.Generic;
using VDBus.Domain.Common;
using VDBus.Domain.Enums;

namespace VDBus.Domain.Entities;

public class Vehicle : BaseEntity, ITenantEntity
{
    public Guid TenantId { get; set; }
    public Guid? BranchId { get; set; }
    public string LicensePlate { get; set; } = string.Empty; // Biển số xe (29C-123.45)
    public VehicleType Type { get; set; } = VehicleType.MediumTruck;
    public string MakeModel { get; set; } = string.Empty; // Ví dụ: Hino 500, Isuzu FVR
    public string ChassisNumber { get; set; } = string.Empty; // Số khung
    public string EngineNumber { get; set; } = string.Empty; // Số máy
    public string FuelType { get; set; } = "Diesel"; // Diesel, Gasoline, Electric
    public string OwnershipType { get; set; } = "CompanyOwned"; // CompanyOwned, Outsourced
    public string GpsDeviceImei { get; set; } = string.Empty;
    public decimal MaxPayloadKg { get; set; } // Tải trọng hàng hóa tối đa (kg)
    public decimal CargoVolumeCbm { get; set; } // Thể tích thùng xe (m3)
    public int LengthMm { get; set; } // Chiều dài lòng thùng (mm)
    public int WidthMm { get; set; } // Chiều rộng lòng thùng (mm)
    public int HeightMm { get; set; } // Chiều cao lòng thùng (mm)
    public int AxleCount { get; set; } = 2; // Số lượng trục (phục vụ tính tải trọng trục)
    public decimal FuelConsumptionLitrePer100Km { get; set; } = 18.5m; // Định mức tiêu hao (L/100km)
    public decimal CurrentOdometerKm { get; set; }
    public decimal CurrentFuelPct { get; set; } = 75m;
    public decimal NextMaintenanceKm { get; set; } = 10000m;
    public DateTime? NextMaintenanceDateUtc { get; set; }
    public DateTime? InspectionExpiryDate { get; set; }
    public DateTime? LiabilityInsuranceExpiryDate { get; set; }
    public DateTime? CargoInsuranceExpiryDate { get; set; }
    public DateTime? TransportBadgeExpiryDate { get; set; }
    public string Status { get; set; } = "Available"; // Available, OnTrip, Maintenance, Inactive
    public double? CurrentLocationLat { get; set; }
    public double? CurrentLocationLng { get; set; }
    public DateTime? LastLocationUpdateUtc { get; set; }
    public bool IsSimulated { get; set; } = false; // Gắn nhãn dữ liệu mô phỏng

    // Navigation
    public ICollection<Trip> Trips { get; set; } = new List<Trip>();
}
