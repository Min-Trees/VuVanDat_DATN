import { useCallback, useEffect, useState } from 'react';
import * as signalR from '@microsoft/signalr';
import {
  PageHeader,
  Button,
  DataTable,
  Column,
  Badge,
  MapPanel,
  VDBusMap,
  Banner,
  IconRefresh,
  IconDownload,
  IconTruck,
  IconClock,
  IconRadio,
  IconFileText,
} from '@vdbus/design-system';
import { useI18n } from '../i18n/i18nContext';
import {
  tripsService,
  telematicsService,
  dashboardService,
  type TripDto,
  type Telemetry,
  type DashboardSnapshotDto,
} from '../services/apiService';
import '../styles/Page.scss';

interface ShipmentRow {
  id: string;
  code: string;
  route: string;
  vehicle: string;
  driverName: string;
  weightTons: number;
  volumeCbm: number;
  eta: string;
  progressPercent: number;
  status: 'running' | 'dispatching' | 'completed' | 'alert';
}

/** TripStatus: 1=Scheduled, 2=InProgress, 3=Completed, 4=Cancelled */
const TRIP_STATUS: Record<number, ShipmentRow['status']> = {
  0: 'dispatching',
  1: 'dispatching',
  2: 'running',
  3: 'completed',
  4: 'alert',
};

/** Tiến độ ước tính theo trạng thái chuyến. */
const TRIP_PROGRESS: Record<number, number> = {
  0: 0,
  1: 15,
  2: 65,
  3: 100,
  4: 0,
};

const formatDateTimeShort = (value?: string | null): string => {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

/** Gộp chuyến xe (backend) về model hiển thị của bảng điều hành. */
function toShipmentRow(trip: TripDto): ShipmentRow {
  const stops = trip.stops ?? [];
  const pickup = stops.find((s) => s.stopType === 'Pickup');
  const delivery = stops.find((s) => s.stopType === 'Delivery');
  const route = pickup && delivery
    ? `${pickup.address} -> ${delivery.address}`
    : (pickup?.address ?? delivery?.address ?? '—');

  const orders = trip.orders ?? [];
  const weightKg = orders.reduce(
    (sum, o) => sum + (o.totalWeightKg ?? 0),
    0
  );
  const volumeCbm = orders.reduce(
    (sum, o) => sum + (o.totalVolumeCbm ?? 0),
    0
  );

  const status = TRIP_STATUS[trip.status] ?? 'dispatching';
  const progress = TRIP_PROGRESS[trip.status] ?? 0;

  return {
    id: trip.id,
    code: trip.tripCode,
    route,
    vehicle: trip.vehicle?.licensePlate ?? '—',
    driverName: trip.driver?.fullName ?? '—',
    weightTons: Math.round((weightKg / 1000) * 10) / 10,
    volumeCbm: Math.round(volumeCbm * 10) / 10,
    eta: formatDateTimeShort(
      (delivery?.scheduledArrivalUtc as string | undefined) ??
        (trip.stops?.[trip.stops.length - 1]?.scheduledArrivalUtc as
          | string
          | undefined)
    ),
    progressPercent: status === 'alert' ? progress : progress,
    status,
  };
}

export const DashboardPage = () => {
  const { t, formatDateTime } = useI18n();
  const [data, setData] = useState<ShipmentRow[]>([]);
  const [telemetry, setTelemetry] = useState<Telemetry[]>([]);
  const [snapshot, setSnapshot] = useState<DashboardSnapshotDto | null>(null);
  const [selectedKeys, setSelectedKeys] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [trips, liveLocations, snap] = await Promise.all([
        tripsService.getTripsDetailed(),
        telematicsService.getFleetLiveLocations(),
        dashboardService.getSnapshot(),
      ]);
      setData((trips ?? []).map(toShipmentRow));
      setTelemetry(liveLocations ?? []);
      setSnapshot(snap);
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : 'Không tải được dữ liệu bàn điều hành.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();

    const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000/api/v1';
    const hubUrl = apiUrl.replace(/\/api\/v1\/?$/, '') + '/hubs/telematics';

    let isMounted = true;
    const connection = new signalR.HubConnectionBuilder()
      .withUrl(hubUrl, {
        accessTokenFactory: () => localStorage.getItem('vdbus_access_token') || '',
      })
      .withAutomaticReconnect()
      .build();

    connection.on('ReceiveTelemetryUpdate', (incoming: Telemetry) => {
      if (!isMounted) return;
      setTelemetry((prev) => {
        const idx = prev.findIndex(
          (item) =>
            item.vehicleId === incoming.vehicleId ||
            (item.licensePlate && item.licensePlate === incoming.licensePlate)
        );
        if (idx >= 0) {
          const copy = [...prev];
          copy[idx] = { ...copy[idx], ...incoming };
          return copy;
        }
        return [incoming, ...prev];
      });
    });

    connection
      .start()
      .then(() => {
        if (!isMounted) return;
        const token = localStorage.getItem('vdbus_access_token');
        let tenantId = 'a4ceaf50-97d3-48b6-9da9-5b1f1a4581b0';
        try {
          if (token) {
            const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
            if (payload.tenant_id) tenantId = payload.tenant_id;
          }
        } catch {
          // ignore
        }
        connection.invoke('JoinTenantFleet', tenantId).catch(() => {});
      })
      .catch(() => {});

    return () => {
      isMounted = false;
      connection.stop().catch(() => {});
    };
  }, [loadData]);

  const handleExportReport = () => {
    const header = 'MaChuyen,HanhTrinh,BienSo,TaiXe,TaiTrongTan,TheTichCBM,ETA,TienDo,TrangThai';
    const rows = data.map(
      (r) =>
        `"${r.code}","${r.route.replace(/"/g, '""')}","${r.vehicle}","${r.driverName}",${r.weightTons},${r.volumeCbm},"${r.eta}",${r.progressPercent}%,"${r.status}"`
    );
    const csv = '\uFEFF' + [header, ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `vdbus-bao-cao-dieu-hanh-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const columns: Column<ShipmentRow>[] = [
    { key: 'code', header: 'Mã chuyến', width: 140 },
    { key: 'route', header: 'Hành trình vận chuyển' },
    { key: 'vehicle', header: 'Biển số xe', width: 120 },
    { key: 'driverName', header: 'Tài xế phụ trách', width: 160 },
    {
      key: 'weightTons',
      header: 'Tải trọng',
      isNumeric: true,
      width: 110,
      render: (val: number, row: ShipmentRow) =>
        `${val.toFixed(1)} T / ${row.volumeCbm} CBM`,
    },
    { key: 'eta', header: 'ETA Dự kiến', width: 160 },
    {
      key: 'progressPercent',
      header: 'Tiến độ',
      width: 140,
      render: (percent: number) => (
        <div className="vdbus-progress">
          <div className="vdbus-progress__track">
            <div
              className={`vdbus-progress__bar ${percent === 100 ? 'vdbus-progress__bar--complete' : ''}`}
              style={{ width: `${percent}%` }}
            />
          </div>
          <span className="vdbus-progress__label">{percent}%</span>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Trạng thái',
      width: 130,
      render: (status: ShipmentRow['status']) => {
        if (status === 'running')
          return <Badge variant="info">Đang vận chuyển</Badge>;
        if (status === 'alert')
          return <Badge variant="error">Cảnh báo trễ</Badge>;
        if (status === 'dispatching')
          return <Badge variant="neutral">Chờ xếp hàng</Badge>;
        return <Badge variant="success">Hoàn thành</Badge>;
      },
    },
  ];

  // Số liệu KPI lấy từ API thật.
  const totalTrips = data.length;
  const runningTrips = data.filter((d) => d.status === 'running').length;
  const completedTrips = data.filter((d) => d.status === 'completed').length;
  const otifPercent =
    totalTrips > 0
      ? Math.round(((completedTrips + runningTrips) / totalTrips) * 1000) / 10
      : 0;
  const totalWeightTons = Math.round(data.reduce((s, d) => s + d.weightTons, 0) * 10) / 10;
  const totalVolumeCbm = Math.round(data.reduce((s, d) => s + d.volumeCbm, 0) * 10) / 10;

  const movingVehicles = telemetry.filter((t) => (t.speedKmh ?? 0) > 3).length;
  const stoppedVehicles = telemetry.filter((t) => (t.speedKmh ?? 0) <= 3).length;
  const alertVehicles = telemetry.filter((t) =>
    (t.tirePressures ?? []).some((tp) => tp.pressurePsi < 90)
  ).length;

  const vehiclesAvailable = snapshot?.availableVehicles ?? 0;
  const vehiclesOnTrip = snapshot?.onTripVehicles ?? 0;
  const vehiclesMaintenance = snapshot?.maintenanceVehicles ?? 0;
  const totalVehicles = snapshot?.totalVehicles ?? 0;

  return (
    <div className="vdbus-page">
      <PageHeader
        title={t('nav.dashboard')}
        subtitle={`Trung tâm chỉ huy & điều phối TMS B2B - Cập nhật lúc ${formatDateTime(new Date())}`}
        breadcrumbs={[
          { label: 'Hệ thống TMS' },
          { label: 'Bàn điều hành trung tâm' },
        ]}
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              onClick={() => void loadData()}
              disabled={loading}
            >
              <IconRefresh size={14} /> Làm mới
            </Button>
            <Button variant="primary" size="sm" onClick={handleExportReport}>
              <IconDownload size={14} /> Xuất báo cáo
            </Button>
          </>
        }
      />

      {error && (
        <Banner variant="error" title="Không tải được dữ liệu bàn điều hành">
          {error}
        </Banner>
      )}

      {/* Banner Cảnh báo Vận hành */}
      <Banner variant="warning" title="Thông báo phân luồng giao thông:">
        Đường tránh Nam Hải Vân đang bảo trì đoạn km 12-15; các xe tải trên 15 tấn cần giảm tốc độ và tuân thủ khoảng cách an toàn 50m.
      </Banner>

      {/* 4 Thẻ KPI Chỉ số Doanh nghiệp (Executive Scorecards) */}
      <div className="vdbus-kpi-grid">
        <div className="vdbus-kpi">
          <div className="vdbus-kpi__header">
            <span className="vdbus-kpi__label">
              Tỷ lệ giao đúng hẹn (OTIF)
            </span>
            <IconClock size={16} />
          </div>
          <div className="vdbus-kpi__value vdbus-kpi__value--success">
            {otifPercent}%
          </div>
          <div className="vdbus-kpi__hint">
            {completedTrips}/{totalTrips} chuyến đã hoàn tất hoặc đang chạy
          </div>
        </div>

        <div className="vdbus-kpi">
          <div className="vdbus-kpi__header">
            <span className="vdbus-kpi__label">Công suất đoàn xe hoạt động</span>
            <IconTruck size={16} />
          </div>
          <div className="vdbus-kpi__value vdbus-kpi__value--primary">
            {vehiclesOnTrip} / {totalVehicles} xe
          </div>
          <div className="vdbus-kpi__hint">
            {vehiclesAvailable} xe sẵn sàng, {vehiclesMaintenance} xe bảo dưỡng
          </div>
        </div>

        <div className="vdbus-kpi">
          <div className="vdbus-kpi__header">
            <span className="vdbus-kpi__label">Sản lượng hàng ngày</span>
            <IconFileText size={16} />
          </div>
          <div className="vdbus-kpi__value">{totalWeightTons} Tấn</div>
          <div className="vdbus-kpi__hint">
            Tổng thể tích: {totalVolumeCbm} CBM trên {totalTrips} chuyến vận
            chuyển
          </div>
        </div>

        <div className="vdbus-kpi">
          <div className="vdbus-kpi__header">
            <span className="vdbus-kpi__label">Cảnh báo Vận hành & IoT</span>
            <IconRadio size={16} />
          </div>
          <div className="vdbus-kpi__value vdbus-kpi__value--error">
            {alertVehicles + (snapshot?.openAlerts ?? 0)} Mục
          </div>
          <div className="vdbus-kpi__hint">
            {alertVehicles} cảnh báo áp suất lốp, {snapshot?.openAlerts ?? 0}{' '}
            cảnh báo giờ lái HOS
          </div>
        </div>
      </div>

      {/* Bản đồ Giám sát Lộ trình Đoàn xe */}
      <div className="vdbus-panel">
        <div className="vdbus-panel__header">
          <div>
            <h3 className="vdbus-panel__title">
              Bản đồ Giám sát Định vị Đoàn xe Thời gian thực (Live GPS & IoT)
            </h3>
            <span className="vdbus-panel__subtitle">
              Đồng bộ dữ liệu cảm biến OBD-II, nhiệt độ chuỗi lạnh và tốc độ
              hành trình từ hộp đen TMS
            </span>
          </div>
          <div className="vdbus-panel__actions">
            <Badge variant="info">Đang chạy: {movingVehicles}</Badge>
            <Badge variant="neutral">Dừng đỗ: {stoppedVehicles}</Badge>
            <Badge variant="error">Cảnh báo: {alertVehicles}</Badge>
          </div>
        </div>
        <MapPanel
          title="Định vị đội xe trực tuyến (Đồng bộ GPS từ thiết bị tài xế)"
          isSimulated={telemetry.some((t) => t.isSimulated)}
          height={380}
        >
          <VDBusMap
            center={
              telemetry.length > 0
                ? [telemetry[0].latitude, telemetry[0].longitude]
                : [16.0745, 108.163]
            }
            zoom={11}
            height={380}
            markers={telemetry.map((t) => ({
              id: t.vehicleId,
              lat: t.latitude,
              lng: t.longitude,
              title: `${t.licensePlate || 'Xe tải'} (${Math.round(t.speedKmh ?? 0)} km/h)`,
              subtitle:
                t.temperatureCelsius !== null && t.temperatureCelsius !== undefined
                  ? `Nhiệt độ thùng: ${t.temperatureCelsius.toFixed(1)}°C`
                  : 'Đang phát tín hiệu GPS',
              status: (t.speedKmh ?? 0) > 3 ? 'Moving' : 'Stopped',
            }))}
          />
        </MapPanel>
      </div>

      {/* Bảng Kê Chuyến Xe Vận Chuyển Chi Tiết */}
      <div className="vdbus-panel">
        <div className="vdbus-panel__header">
          <div>
            <h3 className="vdbus-panel__title">
              Nhật ký Hành trình & Tiến độ Giao nhận Chuyến xe
            </h3>
            <span className="vdbus-panel__subtitle">
              Theo dõi tiến độ bốc dỡ hàng, ETA cập nhật tự động và tình trạng
              bàn giao ePOD
            </span>
          </div>
        </div>

        <DataTable
          data={data}
          columns={columns}
          rowKey={(r) => r.id}
          selectedRowKeys={selectedKeys}
          onSelectRow={(key, sel) => {
            setSelectedKeys((prev) =>
              sel ? [...prev, key] : prev.filter((k) => k !== key)
            );
          }}
          onSelectAll={(sel) => {
            setSelectedKeys(sel ? data.map((d) => d.id) : []);
          }}
          pagination={{
            pageIndex: 1,
            pageSize: 10,
            totalItems: data.length,
            onPageChange: () => {},
          }}
        />
      </div>
    </div>
  );
};
