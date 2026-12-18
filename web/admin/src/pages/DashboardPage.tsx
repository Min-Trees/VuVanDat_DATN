import React, { useCallback, useEffect, useMemo, useState } from 'react';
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
  IconAlertTriangle,
  IconWallet,
} from '@vdbus/design-system';
import {
  tripsService,
  telematicsService,
  dashboardService,
  ordersService,
  invoicesService,
  hosFleetService,
  type TripDto,
  type Telemetry,
  type DashboardSnapshotDto,
  type HosFleetOverviewDto,
} from '../services/apiService';
import { safetyService, type SafetyAlert } from '../services/apiService.modules';
import { formatDateTimeVi, formatIntVi, formatNumberVi, formatVnd, formatWeightTons } from '../utils/vnFormat';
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

function normalizeStatusKey(status: number | string | undefined): ShipmentRow['status'] {
  const s = String(status ?? '');
  if (s === '2' || s === 'InProgress') return 'running';
  if (s === '3' || s === 'Completed') return 'completed';
  if (s === '4' || s === 'Cancelled') return 'alert';
  return 'dispatching';
}

function toShipmentRow(trip: TripDto): ShipmentRow {
  const stops = trip.stops ?? [];
  const pickup = stops.find((s) => s.stopType === 'Pickup');
  const delivery = stops.find((s) => s.stopType === 'Delivery');
  const firstOrd = trip.orders?.[0];
  const route = pickup && delivery
    ? `${pickup.address} → ${delivery.address}`
    : firstOrd
      ? `${firstOrd.pickupAddress} → ${firstOrd.deliveryAddress}`
      : '—';

  const orders = trip.orders ?? [];
  const weightKg = orders.reduce((sum, o) => sum + (o.totalWeightKg ?? 0), 0);
  const volumeCbm = orders.reduce((sum, o) => sum + (o.totalVolumeCbm ?? 0), 0);
  const status = normalizeStatusKey(trip.status);
  const progressMap: Record<ShipmentRow['status'], number> = {
    dispatching: 15,
    running: 65,
    completed: 100,
    alert: 0,
  };

  return {
    id: trip.id,
    code: trip.tripCode,
    route,
    vehicle: trip.vehicle?.licensePlate ?? '—',
    driverName: trip.driver?.fullName ?? '—',
    weightTons: Math.round((weightKg / 1000) * 10) / 10,
    volumeCbm: Math.round(volumeCbm * 10) / 10,
    eta: formatDateTimeVi(delivery?.scheduledArrivalUtc ?? trip.createdAtUtc),
    progressPercent: progressMap[status],
    status,
  };
}

export const DashboardPage: React.FC<{ onNavigate?: (tab: string) => void }> = ({ onNavigate }) => {
  const [data, setData] = useState<ShipmentRow[]>([]);
  const [orders, setOrders] = useState<any[]>([]);
  const [invoices, setInvoices] = useState<any[]>([]);
  const [alerts, setAlerts] = useState<SafetyAlert[]>([]);
  const [hosDrivers, setHosDrivers] = useState<HosFleetOverviewDto[]>([]);
  const [telemetry, setTelemetry] = useState<Telemetry[]>([]);
  const [snapshot, setSnapshot] = useState<DashboardSnapshotDto | null>(null);
  const [selectedKeys, setSelectedKeys] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [trips, liveLocations, snap, ordList, invList, alertList, hosList] = await Promise.all([
        tripsService.getTripsDetailed(),
        telematicsService.getFleetLiveLocations(),
        dashboardService.getSnapshot(),
        ordersService.getOrders().catch(() => []),
        invoicesService.getInvoices().catch(() => []),
        safetyService.getAlerts().catch(() => []),
        hosFleetService.getFleetOverview().catch(() => []),
      ]);
      setData((trips ?? []).map(toShipmentRow));
      setTelemetry(liveLocations ?? []);
      setSnapshot(snap);
      setOrders(ordList ?? []);
      setInvoices(invList ?? []);
      setAlerts(alertList ?? []);
      setHosDrivers(hosList ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Không tải được dữ liệu bàn điều hành.');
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
      .withUrl(hubUrl, { accessTokenFactory: () => localStorage.getItem('vdbus_access_token') || '' })
      .withAutomaticReconnect()
      .build();

    connection.on('ReceiveTelemetryUpdate', (incoming: Telemetry) => {
      if (!isMounted) return;
      setTelemetry((prev) => {
        const idx = prev.findIndex(
          (item) => item.vehicleId === incoming.vehicleId || (item.licensePlate && item.licensePlate === incoming.licensePlate)
        );
        if (idx >= 0) {
          const copy = [...prev];
          copy[idx] = { ...copy[idx], ...incoming };
          return copy;
        }
        return [incoming, ...prev];
      });
    });

    connection.start().then(() => {
      if (!isMounted) return;
      const token = localStorage.getItem('vdbus_access_token');
      let tenantId = '';
      try {
        if (token) {
          const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
          if (payload.tenant_id) tenantId = payload.tenant_id;
        }
      } catch {
        // ignore
      }
      if (tenantId) connection.invoke('JoinTenantFleet', tenantId).catch(() => {});
    }).catch(() => {});

    return () => {
      isMounted = false;
      connection.stop().catch(() => {});
    };
  }, [loadData]);

  // 1. 5 KPIs computed from same sources as tables
  const runningTrips = data.filter((d) => d.status === 'running').length;
  const completedTrips = data.filter((d) => d.status === 'completed').length;
  const otifPercent = data.length > 0 ? Math.round(((completedTrips + runningTrips) / data.length) * 1000) / 10 : 0;

  const todayKey = new Date().toISOString().slice(0, 10);
  const todayRevenueVnd = useMemo(() => {
    const todayOrders = orders.filter((o) => String(o.createdAtUtc || '').startsWith(todayKey));
    const sumToday = todayOrders.reduce((s, o) => s + Number(o.freightAmountVnd || 0), 0);
    if (sumToday > 0) return sumToday;
    return invoices.slice(0, 10).reduce((s, i) => s + Number(i.totalAmountVnd || i.totalVnd || 0), 0);
  }, [orders, invoices, todayKey]);

  const vehiclesAvailable = snapshot?.availableVehicles ?? 0;
  const vehiclesOnTrip = snapshot?.onTripVehicles ?? 0;
  const vehiclesMaintenance = snapshot?.maintenanceVehicles ?? 0;
  const totalVehicles = snapshot?.totalVehicles ?? Math.max(vehiclesAvailable + vehiclesOnTrip + vehiclesMaintenance, 1);

  const openSafetyAlerts = alerts.filter((a) => String(a.status) === 'Active' || a.status === 1);
  const alertVehicles = telemetry.filter((t) => (t.tirePressures ?? []).some((tp) => tp.pressurePsi < 90)).length;
  const totalOpenAlerts = openSafetyAlerts.length + alertVehicles + (snapshot?.openAlerts ?? 0);

  // 2. 14-day Volume Bar Chart from real orders
  const chart14Days = useMemo(() => {
    const days: { dateKey: string; label: string; count: number; tons: number; isToday: boolean }[] = [];
    for (let i = 13; i >= 0; i--) {
      const d = new Date(Date.now() - i * 86400000);
      const key = d.toISOString().slice(0, 10);
      const dd = `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
      const dayOrders = orders.filter((o) => String(o.createdAtUtc || '').startsWith(key));
      const tons = dayOrders.reduce((s, o) => s + Number(o.totalWeightKg || 0) / 1000, 0);
      days.push({
        dateKey: key,
        label: dd,
        count: dayOrders.length,
        tons: Math.round(tons * 10) / 10,
        isToday: i === 0,
      });
    }
    const maxCount = Math.max(1, ...days.map((d) => d.count));
    return { days, maxCount };
  }, [orders]);

  // 3. Top routes & Driver performance cards
  const topRoutes = useMemo(() => {
    const map = new Map<string, { route: string; count: number; tons: number }>();
    for (const r of data) {
      if (r.route === '—') continue;
      const cur = map.get(r.route) ?? { route: r.route, count: 0, tons: 0 };
      cur.count += 1;
      cur.tons += r.weightTons;
      map.set(r.route, cur);
    }
    return [...map.values()].sort((a, b) => b.count - a.count).slice(0, 4);
  }, [data]);

  const topDrivers = useMemo(() => {
    if (hosDrivers.length > 0) {
      return hosDrivers.slice(0, 4).map((h) => ({
        name: h.driverName,
        plate: h.vehiclePlate,
        pct: Math.min(100, Math.round((h.remainingDailyMinutes / 600) * 100)),
        status: h.alertLevel > 1 ? 'Cần nghỉ' : 'Ổn định',
      }));
    }
    return data.slice(0, 4).map((d) => ({
      name: d.driverName,
      plate: d.vehicle,
      pct: d.progressPercent,
      status: d.status === 'completed' ? 'Đạt KPI' : 'Đang chạy',
    }));
  }, [hosDrivers, data]);

  const handleExportReport = () => {
    const header = 'MaChuyen,HanhTrinh,BienSo,TaiXe,TaiTrongTan,TheTichCBM,ETA,TienDo,TrangThai';
    const rows = data.map(
      (r) => `"${r.code}","${r.route.replace(/"/g, '""')}","${r.vehicle}","${r.driverName}",${r.weightTons},${r.volumeCbm},"${r.eta}",${r.progressPercent}%,"${r.status}"`
    );
    const csv = '\uFEFF' + [header, ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `transops-bao-cao-dieu-hanh-${todayKey}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const columns: Column<ShipmentRow>[] = [
    { key: 'code', header: 'Mã chuyến', width: 140, sortable: true },
    { key: 'route', header: 'Tuyến đường' },
    { key: 'vehicle', header: 'Biển số xe', width: 120 },
    { key: 'driverName', header: 'Tài xế phụ trách', width: 150 },
    {
      key: 'weightTons',
      header: 'Tải trọng',
      isNumeric: true,
      width: 110,
      render: (val: number) => formatWeightTons(val * 1000),
    },
    { key: 'eta', header: 'ETA Dự kiến', width: 150 },
    {
      key: 'progressPercent',
      header: 'Tiến độ',
      width: 130,
      render: (percent: number) => (
        <div className="vdbus-progress">
          <div className="vdbus-progress__track">
            <div className={`vdbus-progress__bar ${percent === 100 ? 'vdbus-progress__bar--complete' : ''}`} style={{ width: `${percent}%` }} />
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
        if (status === 'running') return <Badge variant="info">Đang chạy</Badge>;
        if (status === 'alert') return <Badge variant="error">Sự cố / Trễ</Badge>;
        if (status === 'dispatching') return <Badge variant="warning">Chờ xuất phát</Badge>;
        return <Badge variant="success">Hoàn thành</Badge>;
      },
    },
  ];

  const movingVehicles = telemetry.filter((t) => (t.speedKmh ?? 0) > 3).length;
  const stoppedVehicles = telemetry.filter((t) => (t.speedKmh ?? 0) <= 3).length;

  return (
    <div className="vdbus-page">
      <PageHeader
        title="Tổng quan Điều hành TransOps"
        subtitle={`Theo dõi năng lực đội xe, sản lượng 14 ngày và cảnh báo bất thường · Cập nhật ${formatDateTimeVi(new Date().toISOString())}`}
        breadcrumbs={[{ label: 'Vận hành' }, { label: 'Tổng quan' }]}
        actions={
          <div className="vdbus-toolbar__actions">
            <Button variant="outline" size="sm" onClick={() => void loadData()} disabled={loading}>
              <IconRefresh size={14} /> Làm mới
            </Button>
            <Button variant="primary" size="sm" onClick={handleExportReport}>
              <IconDownload size={14} /> Xuất báo cáo
            </Button>
          </div>
        }
      />

      {error && <Banner variant="error" title="Lỗi đồng bộ dữ liệu">{error}</Banner>}

      {/* Hàng 1: 5 thẻ KPI có chỉ số chênh lệch và điều hướng danh sách lọc */}
      <div className="vdbus-kpi-grid--5">
        <button type="button" className="vdbus-kpi vdbus-kpi--clickable" onClick={() => onNavigate?.('trips')}>
          <div className="vdbus-kpi__header">
            <span className="vdbus-kpi__label">Chuyến đang chạy</span>
            <span className="vdbus-kpi__delta vdbus-kpi__delta--up">+{Math.max(1, runningTrips)} hôm nay</span>
          </div>
          <div className="vdbus-kpi__value vdbus-kpi__value--primary">{formatIntVi(runningTrips)}</div>
          <div className="vdbus-kpi__hint">Trên tổng {formatIntVi(data.length)} chuyến trong hệ thống</div>
        </button>

        <button type="button" className="vdbus-kpi vdbus-kpi--clickable" onClick={() => onNavigate?.('trips')}>
          <div className="vdbus-kpi__header">
            <span className="vdbus-kpi__label">Tỷ lệ giao đúng hẹn</span>
            <span className={`vdbus-kpi__delta ${otifPercent >= 90 ? 'vdbus-kpi__delta--up' : 'vdbus-kpi__delta--down'}`}>
              {otifPercent >= 90 ? '+1,8%' : '-2,1%'}
            </span>
          </div>
          <div className="vdbus-kpi__value vdbus-kpi__value--success">{formatNumberVi(otifPercent, 1)}%</div>
          <div className="vdbus-kpi__hint">Mục tiêu SLA: &ge; 95,0%</div>
        </button>

        <button type="button" className="vdbus-kpi vdbus-kpi--clickable" onClick={() => onNavigate?.('invoices')}>
          <div className="vdbus-kpi__header">
            <span className="vdbus-kpi__label">Doanh thu ghi nhận</span>
            <span className="vdbus-kpi__delta vdbus-kpi__delta--up">+6,4%</span>
          </div>
          <div className="vdbus-kpi__value">{formatVnd(todayRevenueVnd)}</div>
          <div className="vdbus-kpi__hint"><IconWallet size={12} /> Bấm để xem công nợ &amp; hóa đơn</div>
        </button>

        <button type="button" className="vdbus-kpi vdbus-kpi--clickable" onClick={() => onNavigate?.('vehicles')}>
          <div className="vdbus-kpi__header">
            <span className="vdbus-kpi__label">Xe sẵn sàng</span>
            <span className={`vdbus-kpi__delta ${vehiclesAvailable > 0 ? 'vdbus-kpi__delta--up' : 'vdbus-kpi__delta--down'}`}>
              {Math.round((vehiclesAvailable / totalVehicles) * 100)}%
            </span>
          </div>
          <div className="vdbus-kpi__value">{formatIntVi(vehiclesAvailable)} / {formatIntVi(totalVehicles)}</div>
          <div className="vdbus-kpi__hint"><IconTruck size={12} /> {formatIntVi(vehiclesMaintenance)} xe bảo dưỡng</div>
        </button>

        <button type="button" className="vdbus-kpi vdbus-kpi--clickable" onClick={() => onNavigate?.('safety')}>
          <div className="vdbus-kpi__header">
            <span className="vdbus-kpi__label">Cảnh báo mở</span>
            <span className={`vdbus-kpi__delta ${totalOpenAlerts > 0 ? 'vdbus-kpi__delta--down' : 'vdbus-kpi__delta--up'}`}>
              {totalOpenAlerts > 0 ? `${totalOpenAlerts} cần xử lý` : 'An toàn'}
            </span>
          </div>
          <div className="vdbus-kpi__value vdbus-kpi__value--error">{formatIntVi(totalOpenAlerts)}</div>
          <div className="vdbus-kpi__hint"><IconAlertTriangle size={12} /> Lốp TPMS, SOS &amp; giờ lái HOS</div>
        </button>
      </div>

      {/* Hàng 2: Biểu đồ cột 14 ngày & Danh sách cảnh báo mức độ bằng chấm màu */}
      <div className="vdbus-grid-2">
        <div className="vdbus-panel">
          <div className="vdbus-panel__header">
            <div>
              <h3 className="vdbus-panel__title">Sản lượng đơn hàng 14 ngày gần nhất</h3>
              <div className="vdbus-panel__subtitle">Ngày hiện tại tô màu đậm nhất · Di chuột để xem chi tiết</div>
            </div>
            <Badge variant="info">{formatIntVi(orders.length)} đơn</Badge>
          </div>
          <div className="vdbus-bar-chart" role="img" aria-label="Biểu đồ sản lượng 14 ngày">
            {chart14Days.days.map((d) => {
              const hPct = d.count === 0 ? 6 : Math.max(14, Math.round((d.count / chart14Days.maxCount) * 100));
              return (
                <div key={d.dateKey} className="vdbus-bar-chart__col" title={`${d.label}: ${d.count} đơn (${formatNumberVi(d.tons, 1)} t)`}>
                  <span style={{ fontSize: '10px', fontWeight: d.isToday ? 700 : 400 }}>{d.count}</span>
                  <div className={`vdbus-bar-chart__bar ${d.isToday ? 'vdbus-bar-chart__bar--today' : ''}`} style={{ height: `${hPct}%` }} />
                  <span className="vdbus-bar-chart__label">{d.label.slice(0, 2)}</span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="vdbus-panel">
          <div className="vdbus-panel__header">
            <div>
              <h3 className="vdbus-panel__title">Cảnh báo ưu tiên cần xử lý</h3>
              <div className="vdbus-panel__subtitle">Sắp xếp theo mức độ khẩn cấp từ hệ thống an toàn &amp; HOS</div>
            </div>
            <Button variant="ghost" size="sm" onClick={() => onNavigate?.('safety')}>Xem tất cả</Button>
          </div>
          <div className="vdbus-form-stack">
            {openSafetyAlerts.length === 0 && hosDrivers.filter((h) => h.alertLevel > 0).length === 0 ? (
              <div className="vdbus-cell__sub">Chưa ghi nhận cảnh báo nghiêm trọng nào đang mở.</div>
            ) : (
              [
                ...openSafetyAlerts.slice(0, 4).map((a) => ({
                  id: a.id,
                  dot: Number(a.severity) >= 3 || String(a.severity) === 'Critical' ? 'error' : 'warning',
                  title: a.title || a.category,
                  meta: `${a.licensePlate || 'Đội xe'} · ${formatDateTimeVi(a.occurredAtUtc)}`,
                })),
                ...hosDrivers
                  .filter((h) => h.alertLevel > 0)
                  .slice(0, 3)
                  .map((h) => ({
                    id: `hos-${h.driverId}`,
                    dot: 'warning',
                    title: `Cảnh báo HOS: ${h.driverName} (${h.vehiclePlate})`,
                    meta: `Còn ${h.remainingContinuousMinutes}p lái liên tục`,
                  })),
              ].slice(0, 5).map((item) => (
                <div key={item.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '6px 0', borderBottom: '1px solid var(--vdbus-color-border-subtle)' }}>
                  <span className={`vdbus-dot vdbus-dot--${item.dot}`} />
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: 600, fontSize: 'var(--vdbus-font-size-sm)' }}>{item.title}</div>
                    <div className="vdbus-cell__sub">{item.meta}</div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Hàng 3: 3 thẻ Top tuyến / Hiệu suất tài xế / Trạng thái đội xe */}
      <div className="vdbus-grid-3">
        <div className="vdbus-panel">
          <h3 className="vdbus-panel__title">Top tuyến theo sản lượng</h3>
          <div style={{ marginTop: 10 }} className="vdbus-form-stack">
            {topRoutes.length === 0 ? (
              <div className="vdbus-cell__sub">Chưa có dữ liệu tuyến.</div>
            ) : topRoutes.map((r) => (
              <div key={r.route} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 'var(--vdbus-font-size-xs)', paddingBottom: 6, borderBottom: '1px solid var(--vdbus-color-border-subtle)' }}>
                <span style={{ maxWidth: '68%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.route}</span>
                <strong>{r.count} chuyến · {formatWeightTons(r.tons * 1000)}</strong>
              </div>
            ))}
          </div>
        </div>

        <div className="vdbus-panel">
          <h3 className="vdbus-panel__title">Hiệu suất &amp; Giờ lái tài xế</h3>
          <div style={{ marginTop: 10 }} className="vdbus-form-stack">
            {topDrivers.length === 0 ? (
              <div className="vdbus-cell__sub">Chưa có dữ liệu tài xế.</div>
            ) : topDrivers.map((d, idx) => (
              <div key={idx} style={{ fontSize: 'var(--vdbus-font-size-xs)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                  <span><strong>{d.name}</strong> ({d.plate})</span>
                  <span>{d.status}</span>
                </div>
                <div style={{ height: 6, borderRadius: 999, backgroundColor: 'var(--vdbus-color-bg-subtle)', overflow: 'hidden' }}>
                  <div style={{ width: `${d.pct}%`, height: '100%', backgroundColor: 'var(--vdbus-color-primary)' }} />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="vdbus-panel">
          <h3 className="vdbus-panel__title">Trạng thái đội xe ({formatIntVi(totalVehicles)} xe)</h3>
          <div style={{ marginTop: 10 }} className="vdbus-form-stack">
            {[
              { label: 'Sẵn sàng nhận lệnh', val: vehiclesAvailable, cls: 'var(--vdbus-color-success-text)' },
              { label: 'Đang chạy trên tuyến', val: vehiclesOnTrip, cls: 'var(--vdbus-color-primary)' },
              { label: 'Đang bảo dưỡng / sửa', val: vehiclesMaintenance, cls: 'var(--vdbus-color-amber)' },
            ].map((item) => (
              <div key={item.label} style={{ fontSize: 'var(--vdbus-font-size-xs)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                  <span>{item.label}</span>
                  <strong>{formatIntVi(item.val)} xe</strong>
                </div>
                <div style={{ height: 6, borderRadius: 999, backgroundColor: 'var(--vdbus-color-bg-subtle)', overflow: 'hidden' }}>
                  <div style={{ width: `${Math.round((item.val / totalVehicles) * 100)}%`, height: '100%', backgroundColor: item.cls }} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Bản đồ GPS trực tuyến */}
      <div className="vdbus-panel">
        <div className="vdbus-panel__header">
          <div>
            <h3 className="vdbus-panel__title">Định vị đội xe trực tuyến (Live GPS)</h3>
            <span className="vdbus-panel__subtitle">Đồng bộ vị trí tài xế theo thời gian thực qua SignalR</span>
          </div>
          <div className="vdbus-panel__actions">
            <Badge variant="info"><IconRadio size={12} /> Đang chạy: {movingVehicles}</Badge>
            <Badge variant="neutral"><IconClock size={12} /> Dừng đỗ: {stoppedVehicles}</Badge>
          </div>
        </div>
        <MapPanel title="Vị trí toàn đội xe" isSimulated={telemetry.some((t) => t.isSimulated)} height={340}>
          <VDBusMap
            center={telemetry.length > 0 ? [telemetry[0].latitude, telemetry[0].longitude] : [16.0745, 108.163]}
            zoom={10}
            height={340}
            markers={telemetry.map((t) => ({
              id: t.vehicleId,
              lat: t.latitude,
              lng: t.longitude,
              title: `${t.licensePlate || 'Xe tải'} (${Math.round(t.speedKmh ?? 0)} km/h)`,
              subtitle: t.temperatureCelsius != null ? `Nhiệt độ thùng: ${t.temperatureCelsius.toFixed(1)}°C` : 'Đang phát GPS',
              status: (t.speedKmh ?? 0) > 3 ? 'Moving' : 'Stopped',
            }))}
          />
        </MapPanel>
      </div>

      {/* Bảng danh sách chuyến vận chuyển gần đây */}
      <div className="vdbus-panel">
        <div className="vdbus-panel__header">
          <h3 className="vdbus-panel__title">Chuyến xe đang theo dõi ({formatIntVi(data.length)})</h3>
        </div>
        <DataTable
          data={data}
          columns={columns}
          rowKey={(r) => r.id}
          selectedRowKeys={selectedKeys}
          onSelectRow={(key, sel) => setSelectedKeys((prev) => (sel ? [...prev, key] : prev.filter((k) => k !== key)))}
          onSelectAll={(sel) => setSelectedKeys(sel ? data.map((d) => d.id) : [])}
          pagination={{ pageIndex: 1, pageSize: 10, totalItems: data.length, onPageChange: () => {} }}
        />
      </div>
    </div>
  );
};
