import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  PageHeader,
  Button,
  Tabs,
  Badge,
  Select,
  DataTable,
  Column,
  TemperatureGauge,
  AxleSchema,
  AxleInfo,
  IconRefresh,
  IconAlertTriangle,
} from '@vdbus/design-system';
import {
  telematicsService,
  tiresService,
  type Telemetry,
  type TireRecordDto,
} from '../services/apiService';
import '../styles/Page.scss';

/** Nguong chuan cho xe tai: ap suat 110 - 120 PSI, nhiet do toi da 70 C. */
const PSI_MIN = 110;
const PSI_MAX = 120;
const PSI_LOW = 100;
const TEMP_HIGH = 70;

/** Dau hieu nhet an toan cho xe thung lanh (-20 C den -16 C). */
const COLD_CHAIN_MIN = -20;
const COLD_CHAIN_MAX = -16;

interface ColdChainPoint {
  time: string;
  temperatureCelsius: number;
  humidityPercentage: number;
  isExcursion: boolean;
}

interface ColdChainVehicle {
  id: string;
  licensePlate: string;
  vehicleType: string;
  targetMin: number;
  targetMax: number;
  currentTemp: number | null;
  humidity: number | null;
  sensorId: string;
  dataPoints: ColdChainPoint[];
  excursions: {
    id: string;
    recordedAt: string;
    temperatureCelsius: number;
    threshold: string;
    deviation: string;
    durationMinutes: number;
    status: 'Resolved' | 'Investigating';
  }[];
}

interface TpmsVehicle {
  id: string;
  licensePlate: string;
  axleCount: number;
  axles: AxleInfo[];
  alerts: {
    id: string;
    tirePosition: string;
    pressurePsi: number;
    tempCelsius: number;
    alertType: 'LowPressure' | 'HighPressure' | 'HighTemp';
    recordedAt: string;
    status: 'Active' | 'Acknowledged';
  }[];
}

const extractErrorMessage = (error: unknown): string => {
  if (error && typeof error === 'object' && 'response' in error) {
    const response = (error as { response?: { data?: { message?: string } } }).response;
    if (response?.data?.message) return response.data.message;
  }
  if (error instanceof Error) return error.message;
  return 'Không tải được dữ liệu cảm biến IoT.';
};

/** Do lai thong diep canh bao TPMS tu du lieu cam bien. */
const buildTpmsAlerts = (
  telemetry: Telemetry | undefined,
  tires: TireRecordDto[]
): TpmsVehicle['alerts'] => {
  if (!telemetry) return [];

  const alerts: TpmsVehicle['alerts'] = [];

  (telemetry.tirePressures ?? []).forEach((tp, index) => {
    const isLow = tp.pressurePsi < PSI_LOW;
    const isHigh = tp.pressurePsi > PSI_MAX;
    const isHot = tp.temperatureCelsius > TEMP_HIGH;

    if (!isLow && !isHigh && !isHot) return;

    alerts.push({
      id: `${telemetry.vehicleId}-tp-${index}`,
      tirePosition: tp.position,
      pressurePsi: tp.pressurePsi,
      tempCelsius: tp.temperatureCelsius,
      alertType: isLow ? 'LowPressure' : isHot ? 'HighTemp' : 'HighPressure',
      recordedAt: telemetry.recordedAtUtc,
      status: 'Active',
    });
  });

  // Luop theo ho so lop: do sau xech -> can thay.
  tires.forEach((tire) => {
    if (!tire.needsReplacement) return;
    alerts.push({
      id: `${tire.id}-tread`,
      tirePosition: tire.axlePosition,
      pressurePsi: 0,
      tempCelsius: 0,
      alertType: 'LowPressure',
      recordedAt: tire.installedAtUtc ?? tire.nextRotationDueUtc ?? new Date().toISOString(),
      status: 'Active',
    });
  });

  return alerts;
};

/** Do lai so do truc cho AxleSchema tu cam bien TPMS. */
const buildAxles = (telemetry: Telemetry | undefined): AxleInfo[] => {
  if (!telemetry) return [];

  const tires = telemetry.tirePressures ?? [];
  const frontTires = tires.filter((t) => t.position.toLowerCase().startsWith('front'));
  const rearTires = tires.filter((t) => !t.position.toLowerCase().startsWith('front'));

  const mapTire = (t: Telemetry['tirePressures'][number]) => ({
    position: t.position,
    pressurePsi: t.pressurePsi,
    tempCelsius: t.temperatureCelsius,
    status:
      t.pressurePsi < PSI_LOW || t.temperatureCelsius > TEMP_HIGH
        ? ('critical' as const)
        : t.pressurePsi < PSI_MIN || t.pressurePsi > PSI_MAX
          ? ('warning' as const)
          : ('normal' as const),
  });

  const axles: AxleInfo[] = [];

  if (frontTires.length > 0) {
    axles.push({
      axleIndex: 1,
      axleType: 'front',
      tires: frontTires.map(mapTire),
    });
  }

  if (rearTires.length > 0) {
    axles.push({
      axleIndex: 2,
      axleType: 'rear',
      tires: rearTires.map(mapTire),
    });
  }

  return axles;
};

export const ColdChainTpmsPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'cold-chain' | 'tpms'>('cold-chain');
  const [telemetry, setTelemetry] = useState<Telemetry[]>([]);
  const [tires, setTires] = useState<TireRecordDto[]>([]);
  const [selectedCcVehicleId, setSelectedCcVehicleId] = useState<string>('');
  const [selectedTpmsVehicleId, setSelectedTpmsVehicleId] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Tai du lieu cam bien IoT + ho so lop tu API.
  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [live, tireRecords] = await Promise.all([
        telematicsService.getFleetLiveLocations(),
        tiresService.getAll(),
      ]);
      const liveList = live ?? [];
      setTelemetry(liveList);
      setTires(tireRecords ?? []);
      setSelectedCcVehicleId((prev) => prev || liveList[0]?.vehicleId || '');
      setSelectedTpmsVehicleId((prev) => prev || liveList[0]?.vehicleId || '');
    } catch (e) {
      setError(extractErrorMessage(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  /** Lay lich su nhiet do 24h cuoi cua xe (dung cho bieu do chuoi lanh). */
  const [history, setHistory] = useState<Telemetry[]>([]);

  useEffect(() => {
    if (!selectedCcVehicleId) return;
    const to = new Date();
    const from = new Date(to.getTime() - 24 * 60 * 60 * 1000);
    let cancelled = false;
    const load = async () => {
      try {
        const data = await telematicsService.getVehicleHistory(
          selectedCcVehicleId,
          from.toISOString(),
          to.toISOString()
        );
        if (!cancelled) setHistory(data ?? []);
      } catch {
        if (!cancelled) setHistory([]);
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [selectedCcVehicleId]);

  const coldChainVehicles: ColdChainVehicle[] = useMemo(
    () =>
      telemetry.map((t) => {
        const points: ColdChainPoint[] = history
          .filter((h) => h.vehicleId === t.vehicleId)
          .map((h) => {
            const temp = h.temperatureCelsius ?? 0;
            return {
              time: new Date(h.recordedAtUtc).toLocaleTimeString('vi-VN', {
                hour: '2-digit',
                minute: '2-digit',
              }),
              temperatureCelsius: temp,
              humidityPercentage: h.humidityPercentage ?? 0,
              isExcursion: temp > COLD_CHAIN_MAX || temp < COLD_CHAIN_MIN,
            };
          });

        const excursions: ColdChainVehicle['excursions'] = points
          .filter((p) => p.isExcursion)
          .map((p, index) => ({
            id: `${t.vehicleId}-exc-${index}`,
            recordedAt: p.time,
            temperatureCelsius: p.temperatureCelsius,
            threshold: `<= ${COLD_CHAIN_MAX} C`,
            deviation: `${(p.temperatureCelsius - COLD_CHAIN_MAX).toFixed(1)} C`,
            durationMinutes: 0,
            status: 'Investigating' as const,
          }));

        return {
          id: t.vehicleId,
          licensePlate: t.licensePlate,
          vehicleType: 'Phương tiện đông lạnh',
          targetMin: COLD_CHAIN_MIN,
          targetMax: COLD_CHAIN_MAX,
          currentTemp: t.temperatureCelsius,
          humidity: t.humidityPercentage,
          sensorId: t.deviceId ?? '—',
          dataPoints: points,
          excursions,
        };
      }),
    [telemetry, history]
  );

  const tpmsVehicles: TpmsVehicle[] = useMemo(
    () =>
      telemetry.map((t) => {
        const vehicleTires = tires.filter((tire) => tire.vehicleId === t.vehicleId);
        return {
          id: t.vehicleId,
          licensePlate: t.licensePlate,
          axleCount: Math.max(2, buildAxles(t).length),
          axles: buildAxles(t),
          alerts: buildTpmsAlerts(t, vehicleTires),
        };
      }),
    [telemetry, tires]
  );

  const selectedCcVehicle = useMemo(
    () => coldChainVehicles.find((v) => v.id === selectedCcVehicleId) ?? null,
    [coldChainVehicles, selectedCcVehicleId]
  );

  const selectedTpmsVehicle = useMemo(
    () => tpmsVehicles.find((v) => v.id === selectedTpmsVehicleId) ?? null,
    [tpmsVehicles, selectedTpmsVehicleId]
  );

  // Excursion table columns
  const excursionColumns: Column<ColdChainVehicle['excursions'][0]>[] = [
    { key: 'recordedAt', header: 'Thời gian', width: 140 },
    {
      key: 'temperatureCelsius',
      header: 'Nhiệt độ ghi nhận',
      render: (val) => (
        <strong style={{ color: 'var(--vdbus-color-error-text)' }}>{val} C</strong>
      ),
    },
    { key: 'threshold', header: 'Ngưỡng quy định', width: 120 },
    { key: 'deviation', header: 'Độ lệch (+/-)', width: 100 },
    { key: 'durationMinutes', header: 'Thời lượng (phút)', width: 120, isNumeric: true },
    {
      key: 'status',
      header: 'Trạng thái xử lý',
      render: (val) => (
        <Badge variant={val === 'Resolved' ? 'success' : 'error'}>
          {val === 'Resolved' ? 'Đã khắc phục' : 'Đang xử lý khẩn'}
        </Badge>
      ),
    },
  ];

  // TPMS alerts table columns
  const tpmsAlertColumns: Column<TpmsVehicle['alerts'][0]>[] = [
    { key: 'recordedAt', header: 'Thời gian', width: 140 },
    { key: 'tirePosition', header: 'Vị trí lốp' },
    {
      key: 'pressurePsi',
      header: 'Áp suất',
      render: (val, row) => (
        <span
          style={{
            color:
              row.alertType === 'LowPressure'
                ? 'var(--vdbus-color-warning-text)'
                : 'inherit',
            fontWeight: 'var(--vdbus-font-weight-semibold)',
          }}
        >
          {val > 0 ? `${val} PSI` : '—'}
        </span>
      ),
    },
    {
      key: 'tempCelsius',
      header: 'Nhiệt độ lốp',
      render: (val) => (
        <span
          style={{
            color:
              val > TEMP_HIGH ? 'var(--vdbus-color-error-text)' : 'inherit',
            fontWeight: 'var(--vdbus-font-weight-semibold)',
          }}
        >
          {val > 0 ? `${val} C` : '—'}
        </span>
      ),
    },
    {
      key: 'alertType',
      header: 'Loại cảnh báo',
      render: (val) => {
        if (val === 'LowPressure')
          return <Badge variant="warning">Áp suất thấp (Non hơi)</Badge>;
        if (val === 'HighTemp')
          return <Badge variant="error">Nhiệt độ lốp quá cao</Badge>;
        return <Badge variant="warning">Áp suất cao</Badge>;
      },
    },
    {
      key: 'status',
      header: 'Trạng thái',
      render: (val) => (
        <Badge variant={val === 'Active' ? 'error' : 'neutral'}>
          {val === 'Active' ? 'Đang cảnh báo' : 'Đã xác nhận'}
        </Badge>
      ),
    },
  ];

  // SVG Chart Dimensions for Temperature Timeline
  const chartWidth = 640;
  const chartHeight = 220;
  const paddingX = 40;
  const paddingY = 30;

  const minChartTemp = -24;
  const maxChartTemp = -10;
  const getSvgY = (temp: number) => {
    const ratio = (temp - minChartTemp) / (maxChartTemp - minChartTemp);
    return chartHeight - paddingY - ratio * (chartHeight - 2 * paddingY);
  };
  const getSvgX = (index: number, total: number) => {
    if (total <= 1) return paddingX + (chartWidth - 2 * paddingX) / 2;
    return paddingX + (index / (total - 1)) * (chartWidth - 2 * paddingX);
  };

  const dataPoints = selectedCcVehicle?.dataPoints ?? [];
  const polylinePoints = dataPoints
    .map((dp, i) => `${getSvgX(i, dataPoints.length)},${getSvgY(dp.temperatureCelsius)}`)
    .join(' ');

  const targetBandTop = getSvgY(COLD_CHAIN_MAX);
  const targetBandBottom = getSvgY(COLD_CHAIN_MIN);

  // Thong ke toan fleet TPMS.
  const totalTires = telemetry.reduce(
    (sum, t) => sum + (t.tirePressures?.length ?? 0),
    0
  );
  const normalTires = telemetry.reduce(
    (sum, t) =>
      sum +
      (t.tirePressures ?? []).filter(
        (tp) =>
          tp.pressurePsi >= PSI_MIN &&
          tp.pressurePsi <= PSI_MAX &&
          tp.temperatureCelsius <= TEMP_HIGH
      ).length,
    0
  );
  const lowPressureTires = telemetry.reduce(
    (sum, t) =>
      sum + (t.tirePressures ?? []).filter((tp) => tp.pressurePsi < PSI_LOW).length,
    0
  );
  const highTempTires = telemetry.reduce(
    (sum, t) =>
      sum + (t.tirePressures ?? []).filter((tp) => tp.temperatureCelsius > TEMP_HIGH).length,
    0
  );

  return (
    <div className="vdbus-page">
      {/* Header */}
      <PageHeader
        title="Giám sát Chuỗi lạnh & Áp suất lốp TPMS"
        subtitle="Hệ thống phân tích cảm biến IoT: đo lường nhiệt độ thùng hàng đông lạnh và an toàn áp suất/nhiệt độ lốp xe"
        actions={
          <Button variant="outline" size="sm" onClick={() => void loadData()} disabled={loading}>
            <IconRefresh size={14} />
            {loading ? 'Đang tải...' : 'Làm mới dữ liệu IoT'}
          </Button>
        }
      />

      {error && (
        <div className="vdbus-panel">
          <div style={{ color: 'var(--vdbus-color-error-text)' }}>{error}</div>
        </div>
      )}

      {/* Main Tabs */}
      <Tabs
        activeId={activeTab}
        onChange={(id) => setActiveTab(id as 'cold-chain' | 'tpms')}
        items={[
          {
            id: 'cold-chain',
            label: 'Giám sát Chuỗi lạnh (Cold Chain)',
            count: coldChainVehicles.length,
          },
          { id: 'tpms', label: 'Áp suất & Nhiệt độ lốp (TPMS)', count: tpmsVehicles.length },
        ]}
      />

      {/* TAB 1: COLD CHAIN VIEW */}
      {activeTab === 'cold-chain' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--vdbus-space-4)' }}>
          {/* Vehicle Selector Bar */}
          <div className="vdbus-toolbar">
            <span
              style={{
                fontSize: 'var(--vdbus-font-size-sm)',
                fontWeight: 'var(--vdbus-font-weight-semibold)',
                color: 'var(--vdbus-color-text-primary)',
              }}
            >
              Chọn xe đông lạnh:
            </span>
            <div style={{ width: '320px', maxWidth: '100%' }}>
              <Select
                size="sm"
                value={selectedCcVehicleId}
                onChange={(e) => setSelectedCcVehicleId(e.target.value)}
                options={coldChainVehicles.map((v) => ({
                  value: v.id,
                  label: `${v.licensePlate} - ${v.currentTemp ?? '—'} C`,
                }))}
              />
            </div>

            <div style={{ marginLeft: 'auto', display: 'flex', gap: 'var(--vdbus-space-2)' }}>
              {selectedCcVehicle?.currentTemp != null && (
                <Badge
                  variant={
                    selectedCcVehicle.currentTemp > COLD_CHAIN_MAX ||
                    selectedCcVehicle.currentTemp < COLD_CHAIN_MIN
                      ? 'error'
                      : 'success'
                  }
                >
                  {selectedCcVehicle.currentTemp > COLD_CHAIN_MAX ||
                  selectedCcVehicle.currentTemp < COLD_CHAIN_MIN
                    ? 'Vượt ngưỡng an toàn'
                    : 'Nhiệt độ đạt chuẩn'}
                </Badge>
              )}
              <Badge variant="info">Mã cảm biến: {selectedCcVehicle?.sensorId ?? '—'}</Badge>
            </div>
          </div>

          {coldChainVehicles.length === 0 ? (
            <div className="vdbus-panel">
              <div className="vdbus-cell__muted">
                Chưa có dữ liệu cảm biến chuỗi lạnh nào được ghi nhận trên đội xe.
              </div>
            </div>
          ) : (
            <>
              {/* Upper Grid: Gauge & Live Status Cards */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: '360px minmax(0, 1fr)',
                  gap: 'var(--vdbus-space-4)',
                }}
              >
                {/* Live Temperature Gauge */}
                <div className="vdbus-panel">
                  <TemperatureGauge
                    temperature={selectedCcVehicle?.currentTemp ?? 0}
                    targetMin={COLD_CHAIN_MIN}
                    targetMax={COLD_CHAIN_MAX}
                    label={`Nhiệt độ thùng xe: ${selectedCcVehicle?.licensePlate ?? '—'}`}
                    isSimulated={false}
                  />

                  <div
                    style={{
                      marginTop: 'var(--vdbus-space-4)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 'var(--vdbus-space-2)',
                      fontSize: 'var(--vdbus-font-size-xs)',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        color: 'var(--vdbus-color-text-secondary)',
                      }}
                    >
                      <span>Dải tiêu chuẩn yêu cầu:</span>
                      <strong style={{ color: 'var(--vdbus-color-text-primary)' }}>
                        {COLD_CHAIN_MIN} C đến {COLD_CHAIN_MAX} C
                      </strong>
                    </div>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        color: 'var(--vdbus-color-text-secondary)',
                      }}
                    >
                      <span>Độ ẩm khoang lạnh:</span>
                      <strong style={{ color: 'var(--vdbus-color-text-primary)' }}>
                        {selectedCcVehicle?.humidity ?? '—'}%
                      </strong>
                    </div>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        color: 'var(--vdbus-color-text-secondary)',
                      }}
                    >
                      <span>Trạng thái máy lạnh:</span>
                      <Badge variant="success">Hoạt động bình thường</Badge>
                    </div>
                  </div>
                </div>

                {/* Time-Series Temperature Chart */}
                <div className="vdbus-panel">
                  <div className="vdbus-panel__header">
                    <strong className="vdbus-panel__title">
                      Biểu đồ biến thiên nhiệt độ theo thời gian (24 giờ gần nhất)
                    </strong>
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 'var(--vdbus-space-3)',
                        fontSize: 'var(--vdbus-font-size-xs)',
                        color: 'var(--vdbus-color-text-muted)',
                      }}
                    >
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                        <span
                          style={{
                            width: '12px',
                            height: '8px',
                            backgroundColor: 'var(--vdbus-color-success-bg)',
                            border: '1px solid var(--vdbus-color-success-border)',
                          }}
                        />
                        Dải an toàn ({COLD_CHAIN_MIN} C đến {COLD_CHAIN_MAX} C)
                      </span>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                        <span
                          style={{
                            width: '12px',
                            height: '2px',
                            backgroundColor: 'var(--vdbus-color-primary)',
                          }}
                        />
                        Nhiệt độ thực tế
                      </span>
                    </div>
                  </div>

                  <div style={{ width: '100%', height: '220px', overflow: 'hidden' }}>
                    <svg
                      viewBox={`0 0 ${chartWidth} ${chartHeight}`}
                      style={{ width: '100%', height: '100%' }}
                    >
                      <line
                        x1={paddingX}
                        y1={getSvgY(COLD_CHAIN_MAX)}
                        x2={chartWidth - paddingX}
                        y2={getSvgY(COLD_CHAIN_MAX)}
                        stroke="var(--vdbus-color-border-subtle)"
                        strokeDasharray="3 3"
                      />
                      <line
                        x1={paddingX}
                        y1={getSvgY(COLD_CHAIN_MIN)}
                        x2={chartWidth - paddingX}
                        y2={getSvgY(COLD_CHAIN_MIN)}
                        stroke="var(--vdbus-color-border-subtle)"
                        strokeDasharray="3 3"
                      />

                      <rect
                        x={paddingX}
                        y={targetBandTop}
                        width={chartWidth - 2 * paddingX}
                        height={targetBandBottom - targetBandTop}
                        fill="var(--vdbus-color-success-bg)"
                        opacity="0.65"
                      />

                      {dataPoints.length > 1 && (
                        <polyline
                          fill="none"
                          stroke="var(--vdbus-color-primary)"
                          strokeWidth="2.5"
                          points={polylinePoints}
                        />
                      )}

                      {dataPoints.map((dp, i) => {
                        const cx = getSvgX(i, dataPoints.length);
                        const cy = getSvgY(dp.temperatureCelsius);
                        const isExcursion =
                          dp.temperatureCelsius > COLD_CHAIN_MAX ||
                          dp.temperatureCelsius < COLD_CHAIN_MIN;

                        return (
                          <g key={`${dp.time}-${i}`}>
                            <circle
                              cx={cx}
                              cy={cy}
                              r={isExcursion ? '5' : '3.5'}
                              fill={
                                isExcursion
                                  ? 'var(--vdbus-color-error-text)'
                                  : 'var(--vdbus-color-primary)'
                              }
                              stroke="var(--vdbus-color-bg-surface)"
                              strokeWidth="1.5"
                            />
                            <text
                              x={cx}
                              y={chartHeight - 8}
                              textAnchor="middle"
                              fontSize="10"
                              fill="var(--vdbus-color-text-muted)"
                              fontFamily="sans-serif"
                            >
                              {dp.time}
                            </text>
                            <text
                              x={cx}
                              y={cy - 8}
                              textAnchor="middle"
                              fontSize="9"
                              fontWeight="bold"
                              fill={
                                isExcursion
                                  ? 'var(--vdbus-color-error-text)'
                                  : 'var(--vdbus-color-text-secondary)'
                              }
                              fontFamily="monospace"
                            >
                              {dp.temperatureCelsius} C
                            </text>
                          </g>
                        );
                      })}
                    </svg>
                  </div>
                </div>
              </div>

              {/* Excursions Log Table */}
              <div className="vdbus-panel">
                <div className="vdbus-panel__header">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--vdbus-space-2)' }}>
                    <IconAlertTriangle size={16} />
                    <strong className="vdbus-panel__title">
                      Nhật ký cảnh báo nhiệt độ vượt ngưỡng (Excursion Log)
                    </strong>
                  </div>
                  <Badge
                    variant={
                      (selectedCcVehicle?.excursions.length ?? 0) > 0 ? 'warning' : 'neutral'
                    }
                  >
                    {selectedCcVehicle?.excursions.length ?? 0} sự kiện ghi nhận
                  </Badge>
                </div>

                <DataTable
                  data={selectedCcVehicle?.excursions ?? []}
                  columns={excursionColumns}
                  rowKey={(item) => item.id}
                  emptyText="Không có sự kiện vượt ngưỡng nào được ghi nhận cho phương tiện này."
                />
              </div>
            </>
          )}
        </div>
      )}

      {/* TAB 2: TPMS TIRE PRESSURE & TEMPERATURE VIEW */}
      {activeTab === 'tpms' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--vdbus-space-4)' }}>
          {/* Fleet TPMS Summary Metric Badges */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
              gap: 'var(--vdbus-space-3)',
            }}
          >
            <div className="vdbus-panel">
              <div className="vdbus-cell__muted">Tổng lốp đang giám sát</div>
              <div className="vdbus-kpi__value">{totalTires}</div>
            </div>

            <div className="vdbus-panel">
              <div className="vdbus-cell__muted">
                Lốp đạt chuẩn ({PSI_MIN} - {PSI_MAX} PSI)
              </div>
              <div className="vdbus-kpi__value vdbus-kpi__value--success">{normalTires}</div>
            </div>

            <div className="vdbus-panel">
              <div className="vdbus-cell__muted">Lốp non hơi (&lt; {PSI_LOW} PSI)</div>
              <div className="vdbus-kpi__value vdbus-kpi__value--error">{lowPressureTires}</div>
            </div>

            <div className="vdbus-panel">
              <div className="vdbus-cell__muted">Lốp nhiệt độ cao (&gt; {TEMP_HIGH} C)</div>
              <div className="vdbus-kpi__value vdbus-kpi__value--error">{highTempTires}</div>
            </div>
          </div>

          {/* Vehicle Selector Bar for TPMS */}
          <div className="vdbus-toolbar">
            <span
              style={{
                fontSize: 'var(--vdbus-font-size-sm)',
                fontWeight: 'var(--vdbus-font-weight-semibold)',
                color: 'var(--vdbus-color-text-primary)',
              }}
            >
              Chọn xe kiểm tra áp suất lốp:
            </span>
            <div style={{ width: '320px', maxWidth: '100%' }}>
              <Select
                size="sm"
                value={selectedTpmsVehicleId}
                onChange={(e) => setSelectedTpmsVehicleId(e.target.value)}
                options={tpmsVehicles.map((v) => ({
                  value: v.id,
                  label: `${v.licensePlate}`,
                }))}
              />
            </div>

            <div style={{ marginLeft: 'auto', display: 'flex', gap: 'var(--vdbus-space-2)' }}>
              <Badge
                variant={
                  (selectedTpmsVehicle?.alerts.length ?? 0) > 0 ? 'warning' : 'success'
                }
              >
                {(selectedTpmsVehicle?.alerts.length ?? 0) > 0
                  ? 'Có cảnh báo lốp'
                  : 'Toàn bộ lốp bình thường'}
              </Badge>
              {selectedTpmsVehicle && (
                <Badge variant="info">{selectedTpmsVehicle.axleCount} trục xe</Badge>
              )}
            </div>
          </div>

          {tpmsVehicles.length === 0 ? (
            <div className="vdbus-panel">
              <div className="vdbus-cell__muted">
                Chưa có dữ liệu cảm biến TPMS nào được ghi nhận trên đội xe.
              </div>
            </div>
          ) : (
            <>
              {/* Axle Schema Diagram and Regulatory Info */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'minmax(0, 1.5fr) minmax(0, 1fr)',
                  gap: 'var(--vdbus-space-4)',
                }}
              >
                {/* Interactive Axle Schema */}
                <div className="vdbus-panel">
                  <AxleSchema
                    axleCount={selectedTpmsVehicle?.axleCount ?? 2}
                    axles={selectedTpmsVehicle?.axles ?? []}
                    title={`Sơ đồ phân bổ lốp & cảm biến TPMS: ${selectedTpmsVehicle?.licensePlate ?? '—'}`}
                  />
                </div>

                {/* Threshold Standards & Explanations */}
                <div className="vdbus-panel">
                  <strong className="vdbus-panel__title">
                    Quy chuẩn kỹ thuật áp suất & nhiệt độ lốp xe tải
                  </strong>

                  <div
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 'var(--vdbus-space-2)',
                      marginTop: 'var(--vdbus-space-3)',
                      fontSize: 'var(--vdbus-font-size-xs)',
                      color: 'var(--vdbus-color-text-secondary)',
                    }}
                  >
                    <div
                      style={{
                        padding: 'var(--vdbus-space-2)',
                        backgroundColor: 'var(--vdbus-color-bg-subtle)',
                        borderRadius: 'var(--vdbus-radius-base)',
                      }}
                    >
                      <strong style={{ color: 'var(--vdbus-color-text-primary)' }}>
                        Áp suất định mức: {PSI_MIN} - {PSI_MAX} PSI
                      </strong>
                      <div>
                        Duy trì khả năng chịu tải tối đa, chống mòn lốp không đều và tiết kiệm
                        nhiên liệu.
                      </div>
                    </div>

                    <div
                      style={{
                        padding: 'var(--vdbus-space-2)',
                        backgroundColor: 'var(--vdbus-color-warning-bg)',
                        border: '1px solid var(--vdbus-color-warning-border)',
                        borderRadius: 'var(--vdbus-radius-base)',
                      }}
                    >
                      <strong style={{ color: 'var(--vdbus-color-warning-text)' }}>
                        Cảnh báo non hơi (&lt; {PSI_LOW} PSI):
                      </strong>
                      <div>
                        Lốp non hơi tăng ma sát với mặt đường, làm nhiệt độ tăng nhanh và có
                        nguy cơ nổ lốp.
                      </div>
                    </div>

                    <div
                      style={{
                        padding: 'var(--vdbus-space-2)',
                        backgroundColor: 'var(--vdbus-color-error-bg)',
                        border: '1px solid var(--vdbus-color-error-border)',
                        borderRadius: 'var(--vdbus-radius-base)',
                      }}
                    >
                      <strong style={{ color: 'var(--vdbus-color-error-text)' }}>
                        Cảnh báo nhiệt độ cao (&gt; {TEMP_HIGH} C):
                      </strong>
                      <div>
                        Dấu hiệu kẹt phanh cơ cấu tang trống hoặc quá nhiệt do ma sát quá mức.
                        Cần dừng kiểm tra ngay.
                      </div>
                    </div>
                  </div>

                  <div
                    style={{
                      marginTop: 'var(--vdbus-space-4)',
                      fontSize: 'var(--vdbus-font-size-xs)',
                      color: 'var(--vdbus-color-text-muted)',
                    }}
                  >
                    Lưu ý: Ngưỡng áp suất chuẩn có thể thay đổi tùy theo quy định của nhà sản
                    xuất lốp (Bridgestone/Michelin) và tải trọng thực tế.
                  </div>
                </div>
              </div>

              {/* TPMS Alerts Table */}
              <div className="vdbus-panel">
                <div className="vdbus-panel__header">
                  <strong className="vdbus-panel__title">
                    Danh sách sự kiện cảnh báo TPMS
                  </strong>
                  <Badge
                    variant={
                      (selectedTpmsVehicle?.alerts.length ?? 0) > 0 ? 'error' : 'success'
                    }
                  >
                    {selectedTpmsVehicle?.alerts.length ?? 0} cảnh báo
                  </Badge>
                </div>

                <DataTable
                  data={selectedTpmsVehicle?.alerts ?? []}
                  columns={tpmsAlertColumns}
                  rowKey={(item) => item.id}
                  emptyText="Không có cảnh báo bất thường nào về áp suất hoặc nhiệt độ lốp."
                />
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
};
