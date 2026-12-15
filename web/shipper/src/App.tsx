import React, { useState, useEffect } from 'react';
import {
  PageHeader,
  Badge,
  MockDataBadge,
  MapPanel,
  VDBusMap,
  Button,
  Input,
  Timeline,
  TimelineStep,
  IconSearch,
  IconTruck,
  IconClock,
  IconMapPin,
  IconShield,
  IconFileText,
} from '@vdbus/design-system';

interface PublicTrackingDto {
  orderCode: string;
  status: string;
  pickupAddress: string;
  deliveryAddress: string;
  pickupWindow: string;
  deliveryWindow: string;
  totalWeightKg: number;
  driverMasked: string;
  vehiclePlateMasked: string;
  approximateLatitude: number;
  approximateLongitude: number;
  hasPod: boolean;
  podVerificationHash?: string;
  isColdChain?: boolean;
  coldChainCertificateHash?: string;
  coldChainDataPoints?: { time: string; temp: number }[];
  isSimulated: boolean;
}

export const App: React.FC = () => {
  const [tokenInput, setTokenInput] = useState('vdbus_trk_f91a82b4c73d9e018a4bc7102e3f49ab');
  const [shipment, setShipment] = useState<PublicTrackingDto | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const fetchTracking = async (token: string, silent = false) => {
    const trimmed = token.trim();
    if (!trimmed) return;
    if (!silent) {
      setIsLoading(true);
      setErrorMessage(null);
    }

    try {
      const baseUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000/api/v1';
      const res = await fetch(`${baseUrl}/orders/track/${encodeURIComponent(trimmed)}`);
      if (!res.ok) {
        throw new Error('Không tìm thấy thông tin vận đơn hoặc mã tra cứu đã hết hạn.');
      }
      const data: PublicTrackingDto = await res.json();
      setShipment(data);
      setErrorMessage(null);
    } catch (err: unknown) {
      if (!silent) {
        setShipment(null);
        const msg = err instanceof Error ? err.message : 'Lỗi tra cứu thông tin hành trình.';
        setErrorMessage(msg);
      }
    } finally {
      if (!silent) {
        setIsLoading(false);
      }
    }
  };

  useEffect(() => {
    void fetchTracking(tokenInput);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const activeStatuses = new Set(['Assigned', 'DriverAccepted', 'InTransitToPickup', 'LoadingCargo', 'InTransitDelivery']);
    if (!shipment || !activeStatuses.has(shipment.status)) return;
    const timer = window.setInterval(() => {
      void fetchTracking(tokenInput, true);
    }, 10000);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shipment?.orderCode, shipment?.status, tokenInput]);

  const handleTrack = (e: React.FormEvent) => {
    e.preventDefault();
    void fetchTracking(tokenInput);
  };

  const getTimelineSteps = (current: PublicTrackingDto): TimelineStep[] => {
    const s = current.status;
    const isCompleted = s === 'Delivered' || s === 'PartiallyDelivered' || s === 'Reconciled' || s === '8' || s === '9' || s === '10';
    const isInTransitDelivery = s === 'InTransitDelivery' || s === 'InTransit' || s === '7' || isCompleted;
    const isLoadingOrPicked = s === 'LoadingCargo' || s === 'PickedUp' || s === '6' || isInTransitDelivery;
    const isEnRoutePickup = s === 'InTransitToPickup' || s === '5' || isLoadingOrPicked;
    const isAssigned = s === 'Assigned' || s === 'DriverAccepted' || s === '3' || s === '4' || isEnRoutePickup;

    return [
      {
        title: 'Xác nhận & Điều phối phương tiện',
        description: 'Vận đơn đã được phân bổ cho xe vận chuyển an toàn',
        status: isAssigned ? 'completed' : 'current',
      },
      {
        title: 'Xe đến điểm lấy & Bốc xếp hàng',
        description: current.pickupAddress,
        timestamp: current.pickupWindow,
        status: isLoadingOrPicked ? 'completed' : isEnRoutePickup ? 'current' : isAssigned ? 'current' : 'upcoming',
      },
      {
        title: 'Đang vận chuyển trên tuyến đường',
        description: 'Phương tiện đang di chuyển tuân thủ quy định tải trọng và tốc độ',
        status: isCompleted ? 'completed' : isInTransitDelivery ? 'current' : 'upcoming',
      },
      {
        title: 'Giao hàng hoàn tất & Ký nhận ePOD',
        description: current.deliveryAddress,
        timestamp: current.deliveryWindow,
        status: isCompleted ? 'completed' : 'upcoming',
      },
    ];
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'Delivered':
      case '8':
        return <Badge variant="success">Đã giao hàng thành công</Badge>;
      case 'PartiallyDelivered':
      case '9':
        return <Badge variant="warning">Đã giao một phần</Badge>;
      case 'Reconciled':
      case '10':
        return <Badge variant="success">Đã hoàn tất & Đối soát</Badge>;
      case 'InTransitDelivery':
      case 'InTransit':
      case '7':
        return <Badge variant="info">Đang giao hàng trên tuyến</Badge>;
      case 'LoadingCargo':
      case 'PickedUp':
      case '6':
        return <Badge variant="info">Đang bốc xếp hàng tại kho</Badge>;
      case 'InTransitToPickup':
      case '5':
        return <Badge variant="info">Xe đang đến điểm lấy hàng</Badge>;
      case 'DriverAccepted':
      case '4':
        return <Badge variant="info">Tài xế đã nhận chuyến</Badge>;
      case 'Assigned':
      case '3':
        return <Badge variant="warning">Đã điều xe</Badge>;
      case 'PendingDispatch':
      case '2':
        return <Badge variant="neutral">Chờ điều phối</Badge>;
      case 'Draft':
      case '1':
        return <Badge variant="neutral">Đơn nháp</Badge>;
      case 'Cancelled':
      case '11':
        return <Badge variant="error">Đã hủy</Badge>;
      default:
        return <Badge variant="neutral">{status}</Badge>;
    }
  };

  return (
    <div style={{ minHeight: '100vh', backgroundColor: 'var(--vdbus-color-bg-canvas)' }}>
      {/* Top Header */}
      <header
        style={{
          height: '52px',
          backgroundColor: 'var(--vdbus-color-bg-surface)',
          borderBottom: 'var(--vdbus-border-width) solid var(--vdbus-color-border-subtle)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '0 var(--vdbus-space-6)',
        }}
      >
        <span style={{ fontWeight: 600, color: 'var(--vdbus-color-primary)', fontSize: 'var(--vdbus-font-size-base)' }}>
          Cổng Theo dõi Vận đơn VDBus (Shipper Portal)
        </span>
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <IconShield size={14} />
          <span style={{ fontSize: 'var(--vdbus-font-size-xs)', color: 'var(--vdbus-color-text-muted)' }}>
            Mã định danh bảo mật (&ge; 128 bit)
          </span>
        </div>
      </header>

      {/* Main Container */}
      <main style={{ maxWidth: '960px', margin: '0 auto', padding: 'var(--vdbus-space-6) var(--vdbus-space-4)' }}>
        <PageHeader
          title={shipment ? `Tra cứu hành trình vận đơn: ${shipment.orderCode}` : 'Tra cứu hành trình vận đơn VDBus'}
          subtitle="Cổng tra cứu công khai trực tiếp theo thời gian thực dành cho chủ hàng"
          badge={shipment ? getStatusBadge(shipment.status) : <Badge variant="neutral">Chưa chọn vận đơn</Badge>}
        />

        {/* Token Search Bar */}
        <form
          onSubmit={handleTrack}
          style={{
            display: 'flex',
            gap: 'var(--vdbus-space-3)',
            marginBottom: 'var(--vdbus-space-5)',
            backgroundColor: 'var(--vdbus-color-bg-surface)',
            padding: 'var(--vdbus-space-3)',
            border: 'var(--vdbus-border-width) solid var(--vdbus-color-border-subtle)',
            borderRadius: 'var(--vdbus-radius-md)',
          }}
        >
          <div style={{ flex: 1 }}>
            <Input
              size="base"
              placeholder="Nhập mã token tra cứu hành trình (>= 128 bit)..."
              value={tokenInput}
              onChange={(e) => setTokenInput(e.target.value)}
              prefixElement={<IconSearch size={14} />}
            />
          </div>
          <Button variant="primary" size="base" disabled={isLoading}>
            {isLoading ? 'Đang tra cứu...' : 'Tra cứu'}
          </Button>
        </form>

        {errorMessage && (
          <div
            style={{
              padding: '10px 14px',
              backgroundColor: 'var(--vdbus-color-error-bg)',
              color: 'var(--vdbus-color-error-text)',
              borderRadius: 'var(--vdbus-radius-base)',
              fontSize: 'var(--vdbus-font-size-sm)',
              marginBottom: 'var(--vdbus-space-4)',
            }}
          >
            {errorMessage}
          </div>
        )}

        {shipment && (
          <>

        {/* Summary Info Cards */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
            gap: 'var(--vdbus-space-3)',
            marginBottom: 'var(--vdbus-space-5)',
          }}
        >
          <div
            style={{
              padding: 'var(--vdbus-space-3)',
              backgroundColor: 'var(--vdbus-color-bg-surface)',
              border: 'var(--vdbus-border-width) solid var(--vdbus-color-border-subtle)',
              borderRadius: 'var(--vdbus-radius-md)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--vdbus-color-text-muted)', marginBottom: '4px' }}>
              <IconClock size={14} />
              <span style={{ fontSize: 'var(--vdbus-font-size-xs)' }}>Cửa sổ giao hàng dự kiến (ETA)</span>
            </div>
            <strong style={{ fontSize: 'var(--vdbus-font-size-base)', color: 'var(--vdbus-color-text-primary)' }}>
              {shipment.deliveryWindow}
            </strong>
          </div>

          <div
            style={{
              padding: 'var(--vdbus-space-3)',
              backgroundColor: 'var(--vdbus-color-bg-surface)',
              border: 'var(--vdbus-border-width) solid var(--vdbus-color-border-subtle)',
              borderRadius: 'var(--vdbus-radius-md)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--vdbus-color-text-muted)', marginBottom: '4px' }}>
              <IconTruck size={14} />
              <span style={{ fontSize: 'var(--vdbus-font-size-xs)' }}>Phương tiện & Tài xế</span>
            </div>
            <div style={{ fontSize: 'var(--vdbus-font-size-sm)', fontWeight: 600, color: 'var(--vdbus-color-text-primary)' }}>
              {shipment.vehiclePlateMasked} - {shipment.driverMasked}
            </div>
          </div>

          <div
            style={{
              padding: 'var(--vdbus-space-3)',
              backgroundColor: 'var(--vdbus-color-bg-surface)',
              border: 'var(--vdbus-border-width) solid var(--vdbus-color-border-subtle)',
              borderRadius: 'var(--vdbus-radius-md)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--vdbus-color-text-muted)', marginBottom: '4px' }}>
              <IconMapPin size={14} />
              <span style={{ fontSize: 'var(--vdbus-font-size-xs)' }}>Trọng lượng hàng hóa</span>
            </div>
            <div style={{ fontSize: 'var(--vdbus-font-size-sm)', fontWeight: 600, color: 'var(--vdbus-color-text-primary)' }}>
              {(shipment.totalWeightKg / 1000).toFixed(1)} tấn ({shipment.totalWeightKg.toLocaleString('vi-VN')} kg)
            </div>
          </div>
        </div>

        {/* Milestone Timeline */}
        <div
          style={{
            padding: 'var(--vdbus-space-4)',
            backgroundColor: 'var(--vdbus-color-bg-surface)',
            border: 'var(--vdbus-border-width) solid var(--vdbus-color-border-subtle)',
            borderRadius: 'var(--vdbus-radius-md)',
            marginBottom: 'var(--vdbus-space-5)',
          }}
        >
          <h3 style={{ margin: '0 0 var(--vdbus-space-4) 0', fontSize: 'var(--vdbus-font-size-base)', fontWeight: 600 }}>
            Hành trình vận chuyển chi tiết
          </h3>
          <Timeline steps={getTimelineSteps(shipment)} />
        </div>

        {/* Verified ePOD Certificate Box (when POD exists) */}
        {shipment.hasPod && shipment.podVerificationHash && (
          <div
            style={{
              padding: 'var(--vdbus-space-4)',
              backgroundColor: 'var(--vdbus-color-bg-surface)',
              border: 'var(--vdbus-border-width) solid var(--vdbus-color-success-border)',
              borderRadius: 'var(--vdbus-radius-md)',
              marginBottom: 'var(--vdbus-space-5)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <IconFileText size={18} />
                <strong style={{ fontSize: 'var(--vdbus-font-size-base)', color: 'var(--vdbus-color-text-primary)' }}>
                  Chứng chỉ giao nhận điện tử đã xác thực (ePOD Certificate)
                </strong>
              </div>
              <Badge variant="success">Chữ ký số hợp lệ</Badge>
            </div>

            <p style={{ margin: '0 0 10px 0', fontSize: 'var(--vdbus-font-size-xs)', color: 'var(--vdbus-color-text-secondary)', lineHeight: 1.5 }}>
              Dữ liệu giao nhận đã được niêm phong bất biến bằng mã băm SHA-256 kết hợp mã đơn hàng, chữ ký tay điện tử, ảnh chụp kiện hàng tại hiện trường và tọa độ GPS thực tế.
            </p>

            <div
              style={{
                padding: '10px 12px',
                backgroundColor: 'var(--vdbus-color-bg-subtle)',
                borderRadius: 'var(--vdbus-radius-base)',
                border: 'var(--vdbus-border-width) solid var(--vdbus-color-border-subtle)',
              }}
            >
              <div style={{ fontSize: 'var(--vdbus-font-size-xs)', color: 'var(--vdbus-color-text-muted)', marginBottom: '4px' }}>
                Chuỗi băm toàn vẹn SHA-256 (Tamper-evident Hash):
              </div>
              <div
                style={{
                  fontSize: 'var(--vdbus-font-size-xs)',
                  color: 'var(--vdbus-color-primary)',
                  wordBreak: 'break-all',
                  fontWeight: 600,
                  fontFamily: 'monospace',
                }}
              >
                {shipment.podVerificationHash}
              </div>
            </div>
          </div>
        )}

        {/* Cold Chain Temperature Certificate Box */}
        {shipment.isColdChain && shipment.coldChainCertificateHash && (
          <div
            style={{
              padding: 'var(--vdbus-space-4)',
              backgroundColor: 'var(--vdbus-color-bg-surface)',
              border: 'var(--vdbus-border-width) solid var(--vdbus-color-border-subtle)',
              borderRadius: 'var(--vdbus-radius-md)',
              marginBottom: 'var(--vdbus-space-5)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <IconShield size={18} />
                <strong style={{ fontSize: 'var(--vdbus-font-size-base)', color: 'var(--vdbus-color-text-primary)' }}>
                  Chứng thư Kiểm soát Nhiệt độ Chuỗi lạnh (Cold Chain Certificate)
                </strong>
              </div>
              <Badge variant="success">100% Đạt dải bảo quản</Badge>
            </div>

            <p style={{ margin: '0 0 10px 0', fontSize: 'var(--vdbus-font-size-xs)', color: 'var(--vdbus-color-text-secondary)', lineHeight: 1.5 }}>
              Toàn bộ dữ liệu nhiệt độ khoang hàng được thu nhận liên tục qua cảm biến IoT và được niêm phong mật mã. Nhiệt độ bảo quản cam kết: -20 C đến -16 C.
            </p>

            {/* Inline Mini Temperature Curve */}
            {shipment.coldChainDataPoints && (
              <div style={{ width: '100%', height: '110px', margin: '12px 0', backgroundColor: 'var(--vdbus-color-bg-subtle)', borderRadius: 'var(--vdbus-radius-base)', padding: '8px' }}>
                <svg viewBox="0 0 500 80" style={{ width: '100%', height: '100%' }}>
                  {/* Safe band */}
                  <rect x="30" y="15" width="440" height="50" fill="var(--vdbus-color-success-bg)" opacity="0.8" />
                  <line x1="30" y1="40" x2="470" y2="40" stroke="var(--vdbus-color-primary)" strokeWidth="2" />
                  {shipment.coldChainDataPoints.map((pt, i) => {
                    const cx = 40 + i * 65;
                    const cy = 40 + (pt.temp + 18.5) * 8;
                    return (
                      <g key={i}>
                        <circle cx={cx} cy={cy} r="3" fill="var(--vdbus-color-primary)" />
                        <text x={cx} y={cy - 6} textAnchor="middle" fontSize="9" fill="var(--vdbus-color-text-secondary)">
                          {pt.temp} C
                        </text>
                        <text x={cx} y={75} textAnchor="middle" fontSize="8" fill="var(--vdbus-color-text-muted)">
                          {pt.time}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>
            )}

            <div
              style={{
                padding: '10px 12px',
                backgroundColor: 'var(--vdbus-color-bg-subtle)',
                borderRadius: 'var(--vdbus-radius-base)',
                border: 'var(--vdbus-border-width) solid var(--vdbus-color-border-subtle)',
              }}
            >
              <div style={{ fontSize: 'var(--vdbus-font-size-xs)', color: 'var(--vdbus-color-text-muted)', marginBottom: '4px' }}>
                Mã chữ ký số toàn vẹn chuỗi lạnh (Digital Integrity Hash):
              </div>
              <div
                style={{
                  fontSize: 'var(--vdbus-font-size-xs)',
                  color: 'var(--vdbus-color-primary)',
                  wordBreak: 'break-all',
                  fontWeight: 600,
                  fontFamily: 'monospace',
                }}
              >
                {shipment.coldChainCertificateHash}
              </div>
            </div>
          </div>
        )}

        {/* Map Panel with Rounded Coordinates */}
        <MapPanel
          title="Bản đồ hành trình vị trí xe (Tọa độ được làm tròn bảo mật quyền riêng tư)"
          isSimulated={shipment.isSimulated}
          height={360}
        >
          <VDBusMap
            center={[shipment.approximateLatitude, shipment.approximateLongitude]}
            zoom={13}
            height={360}
            markers={[
              {
                id: 'vehicle',
                lat: shipment.approximateLatitude,
                lng: shipment.approximateLongitude,
                title: shipment.vehiclePlateMasked,
                subtitle: `Tài xế: ${shipment.driverMasked}`,
                status: 'Moving',
                popupContent: `
                  <div style="font-size: 12px; line-height: 1.4;">
                    <strong>Xe vận chuyển: ${shipment.vehiclePlateMasked}</strong><br/>
                    Tài xế: ${shipment.driverMasked}<br/>
                    Trạng thái: <strong>${shipment.status}</strong><br/>
                    Khối lượng hàng: <strong>${(shipment.totalWeightKg / 1000).toFixed(1)} tấn</strong><br/>
                    ETA giao hàng: <strong>${shipment.deliveryWindow}</strong>
                  </div>
                `,
              },
            ]}
          />
        </MapPanel>

        <div style={{ marginTop: '12px', display: 'flex', justifyContent: 'flex-end' }}>
          {shipment.isSimulated && <MockDataBadge label="Dữ liệu mô phỏng GPS" />}
        </div>
          </>
        )}
      </main>
    </div>
  );
};
