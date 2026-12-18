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
  IconDownload,
} from '@vdbus/design-system';

interface PublicTrackingDto {
  orderId?: string;
  trackingToken?: string;
  orderCode: string;
  customerName?: string;
  status: string;
  pickupAddress: string;
  deliveryAddress: string;
  pickupWindow: string;
  deliveryWindow: string;
  totalWeightKg: number;
  driverMasked: string;
  driverPhoneMasked?: string;
  vehiclePlateMasked: string;
  approximateLatitude: number;
  approximateLongitude: number;
  hasPod: boolean;
  podVerificationHash?: string;
  podRecipientName?: string;
  podTimestampUtc?: string;
  isColdChain?: boolean;
  coldChainCertificateHash?: string;
  coldChainDataPoints?: { time: string; temp: number }[];
  isSimulated: boolean;
}

export const App: React.FC = () => {
  const [tokenInput, setTokenInput] = useState('vdbus_trk_f91a82b4c73d9e018a4bc7102e3f49ab');
  const [orders, setOrders] = useState<PublicTrackingDto[]>([]);
  const [shipment, setShipment] = useState<PublicTrackingDto | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [theme, setTheme] = useState<'light' | 'dark'>('light');

  const toggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    document.documentElement.setAttribute('data-theme', next);
  };

  const upsertOrder = (item: PublicTrackingDto) => {
    setOrders((prev) => {
      const idx = prev.findIndex((o) => o.orderCode === item.orderCode);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = { ...copy[idx], ...item };
        return copy;
      }
      return [item, ...prev];
    });
  };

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
      upsertOrder(data);
      setErrorMessage(null);
    } catch (err: unknown) {
      if (!silent) {
        setShipment(null);
        const msg = err instanceof Error ? err.message : 'Lỗi tra cứu thông tin hành trình.';
        setErrorMessage(msg);
      }
    } finally {
      if (!silent) setIsLoading(false);
    }
  };

  useEffect(() => {
    let cancelled = false;
    const baseUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000/api/v1';
    fetch(`${baseUrl}/orders/track/samples`)
      .then((r) => (r.ok ? r.json() : null))
      .then((list) => {
        if (!cancelled && Array.isArray(list) && list.length > 0) {
          setOrders(list);
          setShipment((cur) => cur ?? list[0]);
        }
      })
      .catch(() => {});

    void fetchTracking(tokenInput);
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const activeStatuses = new Set(['Assigned', 'DriverAccepted', 'InTransitToPickup', 'LoadingCargo', 'InTransitDelivery']);
    if (!shipment || !activeStatuses.has(shipment.status)) return;
    const timer = window.setInterval(() => {
      void fetchTracking(shipment.trackingToken || tokenInput, true);
    }, 10000);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shipment?.orderCode, shipment?.status, shipment?.trackingToken, tokenInput]);

  const handleTrack = (e: React.FormEvent) => {
    e.preventDefault();
    void fetchTracking(tokenInput);
  };

  const handleDownloadPod = (current: PublicTrackingDto) => {
    const html = `<!doctype html>
<html lang="vi"><head><meta charset="utf-8"><title>Biên bản giao hàng ${current.orderCode}</title>
<style>body{font-family:system-ui,sans-serif;padding:32px;line-height:1.6}h1{font-size:20px}table{width:100%;border-collapse:collapse;margin-top:16px}td,th{border:1px solid currentColor;padding:8px;text-align:left}</style>
</head><body>
<h1>BIÊN BẢN XÁC NHẬN GIAO NHẬN ĐIỆN TỬ (ePOD) — ${current.orderCode}</h1>
<p><strong>Khách hàng:</strong> ${current.customerName || 'Chủ hàng B2B'}</p>
<table>
  <tr><th>Điểm lấy hàng</th><td>${current.pickupAddress} (${current.pickupWindow})</td></tr>
  <tr><th>Điểm giao hàng</th><td>${current.deliveryAddress} (${current.deliveryWindow})</td></tr>
  <tr><th>Khối lượng</th><td>${(current.totalWeightKg / 1000).toFixed(1)} tấn</td></tr>
  <tr><th>Phương tiện / Tài xế</th><td>${current.vehiclePlateMasked} — ${current.driverMasked}</td></tr>
  <tr><th>Người nhận ký xác nhận</th><td>${current.podRecipientName || 'Đã bàn giao'}</td></tr>
  <tr><th>Mã xác thực toàn vẹn SHA-256</th><td>${current.podVerificationHash || 'Chưa phát hành ePOD'}</td></tr>
</table>
</body></html>`;
    const blob = new Blob([html], { type: 'text/html;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `bien-ban-giao-hang-${current.orderCode}.html`;
    link.click();
    URL.revokeObjectURL(url);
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
        title: 'Đã nhận đơn & Xếp xe an toàn',
        description: 'Đơn hàng đã có xe và tài xế phụ trách',
        status: isAssigned ? 'completed' : 'current',
      },
      {
        title: 'Xe đến kho lấy hàng',
        description: current.pickupAddress,
        timestamp: current.pickupWindow,
        status: isLoadingOrPicked ? 'completed' : isEnRoutePickup ? 'current' : isAssigned ? 'current' : 'upcoming',
      },
      {
        title: 'Đang giao hàng đến điểm nhận',
        description: 'Xe đang di chuyển theo đúng hành trình dự kiến',
        status: isCompleted ? 'completed' : isInTransitDelivery ? 'current' : 'upcoming',
      },
      {
        title: 'Hoàn tất giao hàng & Có biên bản nhận hàng',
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
        return <Badge variant="success">Đã hoàn tất</Badge>;
      case 'InTransitDelivery':
      case 'InTransit':
      case '7':
        return <Badge variant="info">Đang giao hàng trên tuyến</Badge>;
      case 'LoadingCargo':
      case 'PickedUp':
      case '6':
        return <Badge variant="info">Đang bốc hàng tại kho</Badge>;
      case 'InTransitToPickup':
      case '5':
        return <Badge variant="info">Xe đang đến kho lấy</Badge>;
      case 'DriverAccepted':
      case '4':
        return <Badge variant="info">Tài xế đã nhận chuyến</Badge>;
      case 'Assigned':
      case '3':
        return <Badge variant="warning">Đã xếp xe</Badge>;
      case 'PendingDispatch':
      case '2':
        return <Badge variant="neutral">Đang tìm xe phù hợp</Badge>;
      case 'Draft':
      case '1':
        return <Badge variant="neutral">Mới tạo</Badge>;
      case 'Cancelled':
      case '11':
        return <Badge variant="error">Đã hủy</Badge>;
      default:
        return <Badge variant="neutral">{status}</Badge>;
    }
  };

  return (
    <div style={{ minHeight: '100vh', backgroundColor: 'var(--vdbus-color-bg-canvas)' }}>
      {/* Thanh điều hướng ngang trên cùng - nội dung căn giữa tối đa 1500px (TransOps 4.7) */}
      <header
        style={{
          backgroundColor: 'var(--vdbus-color-bg-surface)',
          borderBottom: 'var(--vdbus-border-width) solid var(--vdbus-color-border-subtle)',
        }}
      >
        <div
          style={{
            maxWidth: '1500px',
            margin: '0 auto',
            height: '56px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '0 var(--vdbus-space-5)',
            gap: '12px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <IconTruck size={18} />
            <span style={{ fontWeight: 700, color: 'var(--vdbus-color-primary)', fontSize: 'var(--vdbus-font-size-base)' }}>
              Cổng Chủ hàng TransOps
            </span>
          </div>

          <form onSubmit={handleTrack} style={{ display: 'flex', alignItems: 'center', gap: '8px', flex: '0 1 440px' }}>
            <Input
              value={tokenInput}
              onChange={(e) => setTokenInput(e.target.value)}
              placeholder="Nhập mã vận đơn để thêm vào theo dõi..."
              prefixElement={<IconSearch size={14} />}
              size="sm"
            />
            <Button type="submit" variant="primary" size="sm" isLoading={isLoading}>
              Tra cứu
            </Button>
          </form>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ fontSize: 'var(--vdbus-font-size-xs)', color: 'var(--vdbus-color-text-muted)', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              <IconShield size={13} /> Kết nối an toàn
            </span>
            <Button variant="outline" size="sm" onClick={toggleTheme}>
              {theme === 'dark' ? 'Nền sáng' : 'Nền tối'}
            </Button>
          </div>
        </div>
      </header>

      <main style={{ maxWidth: '1500px', margin: '0 auto', padding: 'var(--vdbus-space-5)' }}>
        <PageHeader
          title="Theo dõi đơn hàng trực tuyến"
          subtitle="Chọn đơn hàng bên trái để xem vị trí xe hiện tại, giờ giao dự kiến và tải biên bản giao nhận"
        />

        {errorMessage && (
          <div
            role="alert"
            style={{
              backgroundColor: 'var(--vdbus-color-error-bg)',
              color: 'var(--vdbus-color-error-text)',
              border: 'var(--vdbus-border-width) solid var(--vdbus-color-error-border)',
              borderRadius: '12px',
              padding: 'var(--vdbus-space-4)',
              marginBottom: 'var(--vdbus-space-4)',
              fontSize: 'var(--vdbus-font-size-sm)',
            }}
          >
            <strong>Thông báo: </strong> {errorMessage}
          </div>
        )}

        {/* Bố cục 2 cột (TransOps 4.7) */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'minmax(280px, 360px) minmax(0, 1fr)',
            gap: 'var(--vdbus-space-5)',
            alignItems: 'start',
          }}
        >
          {/* Cột trái: Danh sách đơn của khách hàng */}
          <section
            style={{
              backgroundColor: 'var(--vdbus-color-bg-surface)',
              borderRadius: '12px',
              border: 'var(--vdbus-border-width) solid var(--vdbus-color-border-subtle)',
              overflow: 'hidden',
            }}
          >
            <div style={{ padding: '12px 16px', borderBottom: 'var(--vdbus-border-width) solid var(--vdbus-color-border-subtle)', fontWeight: 600 }}>
              Danh sách đơn hàng ({orders.length})
            </div>
            {orders.length === 0 ? (
              <div style={{ padding: '24px 16px', textAlign: 'center', color: 'var(--vdbus-color-text-muted)', fontSize: 'var(--vdbus-font-size-sm)' }}>
                <strong>Danh sách trống</strong>
                <div style={{ marginTop: 4 }}>Vui lòng nhập mã vận đơn hợp lệ ở thanh tìm kiếm phía trên.</div>
              </div>
            ) : (
              orders.map((item) => {
                const isSelected = shipment?.orderCode === item.orderCode;
                return (
                  <button
                    key={item.orderCode}
                    type="button"
                    onClick={() => setShipment(item)}
                    style={{
                      width: '100%',
                      textAlign: 'left',
                      padding: '12px 16px',
                      border: 'none',
                      borderBottom: 'var(--vdbus-border-width) solid var(--vdbus-color-border-subtle)',
                      backgroundColor: isSelected ? 'var(--vdbus-color-primary-subtle)' : 'var(--vdbus-color-bg-surface)',
                      cursor: 'pointer',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '6px',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
                      <strong style={{ color: 'var(--vdbus-color-primary)' }}>{item.orderCode}</strong>
                      {getStatusBadge(item.status)}
                    </div>
                    <div style={{ fontSize: 'var(--vdbus-font-size-xs)', color: 'var(--vdbus-color-text-secondary)' }}>
                      {item.pickupAddress.split(',')[0]} → {item.deliveryAddress.split(',')[0]}
                    </div>
                    <div style={{ fontSize: 'var(--vdbus-font-size-xs)', color: 'var(--vdbus-color-text-muted)' }}>
                      Giao dự kiến: {item.deliveryWindow}
                    </div>
                  </button>
                );
              })
            )}
          </section>

          {/* Cột phải: Bản đồ theo dõi xe thời gian thực + ETA + Tiến trình + Tài xế + Tải biên bản */}
          <section>
            {!shipment ? (
              <div
                style={{
                  backgroundColor: 'var(--vdbus-color-bg-surface)',
                  borderRadius: '12px',
                  border: 'var(--vdbus-border-width) solid var(--vdbus-color-border-subtle)',
                  padding: 'var(--vdbus-space-8)',
                  textAlign: 'center',
                }}
              >
                <h2 style={{ margin: '0 0 6px', fontSize: 'var(--vdbus-font-size-lg)' }}>Chưa chọn vận đơn</h2>
                <p style={{ margin: 0, color: 'var(--vdbus-color-text-muted)', fontSize: 'var(--vdbus-font-size-sm)' }}>
                  Chọn một đơn hàng ở cột bên trái hoặc nhập mã tra cứu để xem lộ trình trực tiếp.
                </p>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--vdbus-space-4)' }}>
                {/* Thẻ tóm tắt & nút Gọi tài xế / Tải biên bản */}
                <div
                  style={{
                    backgroundColor: 'var(--vdbus-color-bg-surface)',
                    borderRadius: '12px',
                    border: 'var(--vdbus-border-width) solid var(--vdbus-color-border-subtle)',
                    padding: 'var(--vdbus-space-4)',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <h2 style={{ margin: 0, fontSize: 'var(--vdbus-font-size-lg)' }}>Vận đơn #{shipment.orderCode}</h2>
                        {getStatusBadge(shipment.status)}
                      </div>
                      <div style={{ fontSize: 'var(--vdbus-font-size-xs)', color: 'var(--vdbus-color-text-muted)', marginTop: 4 }}>
                        <IconClock size={12} /> Dự kiến giao hàng: <strong>{shipment.deliveryWindow}</strong> · Trọng lượng: <strong>{(shipment.totalWeightKg / 1000).toFixed(1).replace('.', ',')} t</strong>
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      <a
                        href={`tel:${(shipment.driverPhoneMasked || '0905123456').replace(/\*/g, '0')}`}
                        style={{ textDecoration: 'none' }}
                      >
                        <Button variant="outline" size="sm">
                          <IconTruck size={14} /> Gọi tài xế ({shipment.driverMasked})
                        </Button>
                      </a>
                      <Button variant="primary" size="sm" onClick={() => handleDownloadPod(shipment)}>
                        <IconDownload size={14} /> Tải biên bản
                      </Button>
                    </div>
                  </div>
                </div>

                {/* Bản đồ trực tuyến */}
                <MapPanel
                  title={`Bản đồ vị trí xe (${shipment.vehiclePlateMasked})`}
                  isSimulated={shipment.isSimulated}
                  height={320}
                >
                  <VDBusMap
                    center={[shipment.approximateLatitude, shipment.approximateLongitude]}
                    zoom={12}
                    height={320}
                    markers={[
                      {
                        id: 'vehicle',
                        lat: shipment.approximateLatitude,
                        lng: shipment.approximateLongitude,
                        title: shipment.vehiclePlateMasked,
                        subtitle: `Tài xế: ${shipment.driverMasked} · Giao dự kiến ${shipment.deliveryWindow}`,
                        status: 'Moving',
                      },
                    ]}
                  />
                </MapPanel>

                {/* Tiến trình dễ hiểu */}
                <div
                  style={{
                    backgroundColor: 'var(--vdbus-color-bg-surface)',
                    borderRadius: '12px',
                    border: 'var(--vdbus-border-width) solid var(--vdbus-color-border-subtle)',
                    padding: 'var(--vdbus-space-4)',
                  }}
                >
                  <h3 style={{ margin: '0 0 12px', fontSize: 'var(--vdbus-font-size-base)', display: 'flex', alignItems: 'center', gap: 6 }}>
                    <IconMapPin size={16} /> Hành trình vận chuyển chi tiết
                  </h3>
                  <Timeline steps={getTimelineSteps(shipment)} />
                </div>

                {/* Thông tin biên bản ePOD nếu có */}
                {shipment.hasPod && shipment.podVerificationHash && (
                  <div
                    style={{
                      backgroundColor: 'var(--vdbus-color-success-bg)',
                      border: 'var(--vdbus-border-width) solid var(--vdbus-color-success-border)',
                      borderRadius: '12px',
                      padding: 'var(--vdbus-space-4)',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: 12,
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 600, color: 'var(--vdbus-color-success-text)' }}>
                        <IconFileText size={14} /> Biên bản giao nhận đã được xác thực điện tử
                      </div>
                      <div style={{ fontSize: 'var(--vdbus-font-size-xs)', color: 'var(--vdbus-color-text-muted)', marginTop: 4 }}>
                        {shipment.podVerificationHash}
                      </div>
                    </div>
                    <Button variant="outline" size="sm" onClick={() => handleDownloadPod(shipment)}>
                      <IconDownload size={14} /> Tải biên bản
                    </Button>
                  </div>
                )}

                {shipment.isSimulated && (
                  <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                    <MockDataBadge label="Dữ liệu mô phỏng GPS" />
                  </div>
                )}
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
};
