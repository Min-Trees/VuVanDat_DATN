using System;
using System.Collections.Generic;
using VDBus.Domain.Common;
using VDBus.Domain.Enums;

namespace VDBus.Domain.Entities;

public class Order : BaseEntity, ITenantEntity
{
    public Guid TenantId { get; set; }
    public string OrderCode { get; set; } = string.Empty; // Mã đơn hàng (ĐH-2026-000001)
    public string? CustomerReferenceCode { get; set; } // Mã tham chiếu khách hàng
    public string ServiceType { get; set; } = "FTL"; // FTL, LTL, Container, Express
    public string CargoType { get; set; } = "General"; // General, ColdChain, Hazardous, Oversized
    public Guid CustomerId { get; set; }
    public Guid? BranchId { get; set; }
    public Guid? ContractId { get; set; }
    public OrderStatus Status { get; set; } = OrderStatus.Draft;

    // Yêu cầu phương tiện & tải trọng
    public VehicleType RequiredVehicleType { get; set; } = VehicleType.MediumTruck;
    public int PackageCount { get; set; } = 1;
    public decimal TotalWeightKg { get; set; }
    public decimal TotalVolumeCbm { get; set; }
    public decimal DeclaredValueVnd { get; set; }
    public decimal InsuranceAmountVnd { get; set; }
    public decimal CodAmountVnd { get; set; }

    // Điểm lấy hàng
    public string PickupAddress { get; set; } = string.Empty;
    public double PickupLat { get; set; }
    public double PickupLng { get; set; }
    public DateTime PickupWindowStartUtc { get; set; }
    public DateTime PickupWindowEndUtc { get; set; }
    public string PickupContactName { get; set; } = string.Empty;
    public string PickupContactPhone { get; set; } = string.Empty;

    // Điểm giao hàng
    public string DeliveryAddress { get; set; } = string.Empty;
    public double DeliveryLat { get; set; }
    public double DeliveryLng { get; set; }
    public DateTime DeliveryWindowStartUtc { get; set; }
    public DateTime DeliveryWindowEndUtc { get; set; }
    public string DeliveryContactName { get; set; } = string.Empty;
    public string DeliveryContactPhone { get; set; } = string.Empty;

    // Tài chính & phụ phí
    public decimal FreightAmountVnd { get; set; }
    public decimal WaitingSurchargeVnd { get; set; }
    public decimal LoadingSurchargeVnd { get; set; }
    public decimal TollSurchargeVnd { get; set; }

    // Ghi chú & Token tra cứu công khai (>= 128 bit, url-safe)
    public string Notes { get; set; } = string.Empty;
    public string SpecialInstructions { get; set; } = string.Empty;
    public string TrackingToken { get; set; } = Guid.NewGuid().ToString("N") + Guid.NewGuid().ToString("N");

    // Liên kết chuyến xe
    public Guid? TripId { get; set; }

    // Ngoại lệ
    public string? CancellationReason { get; set; }
    public string? RejectionReason { get; set; }
    public string? PartialDeliveryNote { get; set; }

    // Navigation
    public Customer? Customer { get; set; }
    public Trip? Trip { get; set; }
    public ICollection<OrderItem> Items { get; set; } = new List<OrderItem>();
    public PodRecord? PodRecord { get; set; }
}
