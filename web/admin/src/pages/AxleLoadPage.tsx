import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  PageHeader,
  Button,
  Badge,
  Select,
  Input,
  Banner,
  AxleSchema,
  AxleInfo,
  IconRefresh,
  IconTruck,
} from '@vdbus/design-system';
import {
  axleLoadService,
  vehiclesService,
  type AxleLoadResultDto,
  type Vehicle,
} from '../services/apiService';
import '../styles/Page.scss';

export interface PalletItem {
  id: string;
  name: string;
  weightKg: number;
  positionMmFromFront: number; // khoang cach tu dau thung xe (mm)
  lengthMm: number;
}

const initialPallets: PalletItem[] = [
  { id: 'p-1', name: 'Pallet #01', weightKg: 1800, positionMmFromFront: 400, lengthMm: 1200 },
  { id: 'p-2', name: 'Pallet #02', weightKg: 2100, positionMmFromFront: 1800, lengthMm: 1200 },
  { id: 'p-3', name: 'Pallet #03', weightKg: 2200, positionMmFromFront: 3200, lengthMm: 1200 },
  { id: 'p-4', name: 'Pallet #04', weightKg: 1900, positionMmFromFront: 4600, lengthMm: 1200 },
];

/** Chuoi nhan bao loi tu backend (AxleLoadController). */
const extractErrorMessage = (error: unknown): string => {
  if (error && typeof error === 'object' && 'response' in error) {
    const response = (error as { response?: { data?: { message?: string } } }).response;
    if (response?.data?.message) return response.data.message;
  }
  if (error instanceof Error) return error.message;
  return 'Không tính toán được phân bổ tải trọng.';
};

/** Trang thai an toan -> bien the Banner. */
const statusVariant = (
  status: string
): 'success' | 'warning' | 'error' => {
  if (
    status === 'GrossOverloaded' ||
    status === 'FrontOverloaded' ||
    status === 'RearOverloaded'
  ) {
    return 'error';
  }
  return 'success';
};

export const AxleLoadPage: React.FC = () => {
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [selectedVehicleId, setSelectedVehicleId] = useState<string>('');
  const [pallets, setPallets] = useState<PalletItem[]>(initialPallets);
  const [result, setResult] = useState<AxleLoadResultDto | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedVehicle = useMemo(
    () => vehicles.find((v) => v.id === selectedVehicleId) ?? null,
    [vehicles, selectedVehicleId]
  );

  // Tai danh muc phuong tien tu API.
  useEffect(() => {
    const loadVehicles = async () => {
      try {
        const list = await vehiclesService.getVehicles();
        setVehicles(list);
        if (list.length > 0) {
          setSelectedVehicleId((prev) => prev || list[0].id);
        }
      } catch (e) {
        setError(extractErrorMessage(e));
      }
    };
    void loadVehicles();
  }, []);

  const bodyLengthMm =
    selectedVehicle && selectedVehicle.lengthMm > 0 ? selectedVehicle.lengthMm : 7400;

  /** Gui yeu cau tinh toan tai trong truc len backend. */
  const handleCalculate = useCallback(async () => {
    if (!selectedVehicleId) {
      setError('Vui lòng chọn phương tiện trước khi tính toán.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await axleLoadService.calculate({
        vehicleId: selectedVehicleId,
        pallets: pallets.map((p, index) => ({
          palletCode: p.name || `PALLET-${index + 1}`,
          weightKg: p.weightKg,
          positionMmFromFront: p.positionMmFromFront,
          lengthMm: p.lengthMm,
          widthMm: 1000,
        })),
      });
      setResult(data);
    } catch (e) {
      setResult(null);
      setError(extractErrorMessage(e));
    } finally {
      setLoading(false);
    }
  }, [selectedVehicleId, pallets]);

  // Tinh toan mac dinh ngay khi co xe dau tien.
  useEffect(() => {
    if (selectedVehicleId && !result) {
      void handleCalculate();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedVehicleId]);

  // ---- Cap nhat pallet ----
  const handleUpdatePalletWeight = (id: string, weightKg: number) => {
    setPallets((prev) =>
      prev.map((p) => (p.id === id ? { ...p, weightKg: Math.max(0, weightKg) } : p))
    );
  };

  const handleUpdatePalletPosition = (id: string, posMm: number) => {
    const maxPos = bodyLengthMm - 1200;
    setPallets((prev) =>
      prev.map((p) =>
        p.id === id
          ? { ...p, positionMmFromFront: Math.max(0, Math.min(maxPos, posMm)) }
          : p
      )
    );
  };

  const handleAddPallet = () => {
    setPallets((prev) => [
      ...prev,
      {
        id: `p-${prev.length + 1}-${Date.now()}`,
        name: `Pallet #${prev.length + 1}`,
        weightKg: 1000,
        positionMmFromFront: Math.min(
          Math.max(0, bodyLengthMm - 1200),
          prev.length * 1400 + 400
        ),
        lengthMm: 1200,
      },
    ]);
  };

  const handleRemovePallet = (id: string) => {
    setPallets((prev) => prev.filter((p) => p.id !== id));
  };

  const handleApplyPreset = (presetType: 'balanced' | 'rearHeavy' | 'frontHeavy') => {
    if (presetType === 'balanced') {
      setPallets([
        { id: 'p-1', name: 'Pallet #01', weightKg: 1900, positionMmFromFront: 400, lengthMm: 1200 },
        { id: 'p-2', name: 'Pallet #02', weightKg: 2000, positionMmFromFront: 1800, lengthMm: 1200 },
        { id: 'p-3', name: 'Pallet #03', weightKg: 2000, positionMmFromFront: 3200, lengthMm: 1200 },
        { id: 'p-4', name: 'Pallet #04', weightKg: 1900, positionMmFromFront: 4600, lengthMm: 1200 },
      ]);
    } else if (presetType === 'rearHeavy') {
      setPallets([
        { id: 'p-1', name: 'Pallet #01', weightKg: 800, positionMmFromFront: 400, lengthMm: 1200 },
        { id: 'p-2', name: 'Pallet #02', weightKg: 800, positionMmFromFront: 1800, lengthMm: 1200 },
        { id: 'p-3', name: 'Pallet #03', weightKg: 3500, positionMmFromFront: 4200, lengthMm: 1200 },
        { id: 'p-4', name: 'Pallet #04', weightKg: 4200, positionMmFromFront: 5800, lengthMm: 1200 },
      ]);
    } else {
      setPallets([
        { id: 'p-1', name: 'Pallet #01', weightKg: 4000, positionMmFromFront: 100, lengthMm: 1200 },
        { id: 'p-2', name: 'Pallet #02', weightKg: 3800, positionMmFromFront: 1400, lengthMm: 1200 },
        { id: 'p-3', name: 'Pallet #03', weightKg: 800, positionMmFromFront: 3800, lengthMm: 1200 },
        { id: 'p-4', name: 'Pallet #04', weightKg: 600, positionMmFromFront: 5200, lengthMm: 1200 },
      ]);
    }
  };

  // ---- Sodo truc cho AxleSchema ----
  const axles: AxleInfo[] = useMemo(() => {
    if (!result) return [];

    const buildTires = (
      positions: string[],
      isOverloaded: boolean
    ): AxleInfo['tires'] =>
      positions.map((position) => ({
        position,
        pressurePsi: 0,
        tempCelsius: 0,
        status: isOverloaded ? ('critical' as const) : ('normal' as const),
      }));

    const list: AxleInfo[] = [
      {
        axleIndex: 1,
        axleType: 'front',
        loadKg: result.frontAxleLoadKg,
        limitKg: result.frontAxleLimitKg,
        tires: buildTires(['FL', 'FR'], result.isFrontOverloaded),
      },
    ];

    if (result.axleCount >= 3) {
      list.push({
        axleIndex: 2,
        axleType: 'rear',
        loadKg: result.rearAxleLoadKg,
        limitKg: result.rearAxleLimitKg,
        tires: buildTires(['RL1', 'RL2', 'RR2', 'RR1'], result.isRearOverloaded),
      });
    }

    if (result.axleCount >= 4) {
      list.push({
        axleIndex: 3,
        axleType: 'rear',
        loadKg: Math.round(result.rearAxleLoadKg / 2),
        limitKg: Math.round(result.rearAxleLimitKg / 2),
        tires: buildTires(['R2L1', 'R2L2', 'R2R2', 'R2R1'], result.isRearOverloaded),
      });
    }

    return list;
  }, [result]);

  // ---- Hinh hoa SVG thung hang ----
  const svgWidth = 720;
  const svgHeight = 220;
  const bedX = 90;
  const bedY = 40;
  const bedWidth = 580;
  const bedHeight = 140;
  const scaleMmToPx = bedWidth / bodyLengthMm;

  const cogMm = result?.centerOfGravityMmFromFront ?? 0;
  const frontPct = result?.frontAxleUtilizationPct ?? 0;
  const rearPct = result?.rearAxleUtilizationPct ?? 0;

  const loadColor = (pct: number) =>
    pct > 100
      ? 'var(--vdbus-color-error-text)'
      : pct > 85
        ? 'var(--vdbus-color-warning-text)'
        : 'var(--vdbus-color-primary)';

  return (
    <div className="vdbus-page">
      <PageHeader
        title="Phân bổ Tải trọng Trục (Axle Load)"
        subtitle="Tính toán mô-men tĩnh học: vị trí trọng tâm hàng hóa (CoG) và lực đè lên trục trước/trục sau theo quy chuẩn đăng kiểm"
        actions={
          <div style={{ display: 'flex', gap: 'var(--vdbus-space-2)', flexWrap: 'wrap' }}>
            <Button variant="outline" size="sm" onClick={() => handleApplyPreset('balanced')}>
              Cấu hình: Cân bằng
            </Button>
            <Button variant="outline" size="sm" onClick={() => handleApplyPreset('rearHeavy')}>
              Cấu hình: Lệch đuôi
            </Button>
            <Button variant="outline" size="sm" onClick={() => handleApplyPreset('frontHeavy')}>
              Cấu hình: Lệch đầu
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => void handleCalculate()}
              disabled={loading || !selectedVehicleId}
            >
              <IconRefresh size={14} />
              {loading ? 'Đang tính...' : 'Tính toán'}
            </Button>
          </div>
        }
      />

      {error && (
        <Banner variant="error" title="Không tính toán được phân bổ tải trọng">
          {error}
        </Banner>
      )}

      {result && (
        <Banner variant={statusVariant(result.status)} title={`Kết luận kỹ thuật: ${result.status}`}>
          <div>{result.recommendation}</div>
          <div className="vdbus-cell__muted">
            Công thức: {result.formulaSummary}. Biên sai số ước tính: +/-
            {result.marginOfErrorPercentage}%.
          </div>
          <div className="vdbus-cell__muted">{result.disclaimer}</div>
        </Banner>
      )}

      {/* Thanh chon phuong tien */}
      <div className="vdbus-toolbar">
        <span
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 'var(--vdbus-space-1)',
            fontSize: 'var(--vdbus-font-size-sm)',
            fontWeight: 'var(--vdbus-font-weight-semibold)',
            color: 'var(--vdbus-color-text-primary)',
          }}
        >
          <IconTruck size={14} /> Phương tiện:
        </span>
        <div style={{ width: '360px', maxWidth: '100%' }}>
          <Select
            size="sm"
            value={selectedVehicleId}
            onChange={(e) => setSelectedVehicleId(e.target.value)}
            options={vehicles.map((v) => ({
              value: v.id,
              label: `${v.licensePlate} - ${v.makeModel} (${v.axleCount} trục)`,
            }))}
          />
        </div>

        <div style={{ display: 'flex', gap: 'var(--vdbus-space-2)', marginLeft: 'auto' }}>
          <Badge variant="info">Chiều dài thùng: {bodyLengthMm / 1000} m</Badge>
          {selectedVehicle && (
            <Badge variant="neutral">
              Tải trọng tối đa: {selectedVehicle.maxPayloadKg.toLocaleString('vi-VN')} kg
            </Badge>
          )}
          {result && <Badge variant="info">{result.axleCount} trục xe</Badge>}
        </div>
      </div>

      {/* Khung chinh */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 1.6fr) minmax(0, 1fr)',
          gap: 'var(--vdbus-space-4)',
        }}
      >
        {/* Trai: Mat bang bo tri pallet */}
        <div className="vdbus-panel">
          <div className="vdbus-panel__header">
            <strong className="vdbus-panel__title">
              Mặt bằng bố trí Pallet hàng hóa trong thùng xe (Top-down Floorplan)
            </strong>
            <div className="vdbus-cell__muted">
              Trọng tâm CoG: <strong>{cogMm} mm</strong> từ đầu thùng
            </div>
          </div>

          <div
            style={{
              width: '100%',
              height: '220px',
              border: '1px solid var(--vdbus-color-border-subtle)',
              borderRadius: 'var(--vdbus-radius-base)',
              overflow: 'hidden',
            }}
          >
            <svg
              viewBox={`0 0 ${svgWidth} ${svgHeight}`}
              style={{ width: '100%', height: '100%' }}
            >
              <rect
                x="20"
                y={bedY}
                width="60"
                height={bedHeight}
                rx="8"
                fill="var(--vdbus-color-border-strong)"
                opacity="0.8"
              />
              <text
                x="50"
                y={bedY + bedHeight / 2}
                textAnchor="middle"
                fontSize="11"
                fill="var(--vdbus-color-text-inverse)"
                fontWeight="bold"
              >
                CABIN
              </text>

              <rect
                x={bedX}
                y={bedY}
                width={bedWidth}
                height={bedHeight}
                rx="4"
                fill="var(--vdbus-color-bg-surface)"
                stroke="var(--vdbus-color-border-strong)"
                strokeWidth="2"
              />

              <line
                x1={bedX}
                y1={bedY - 10}
                x2={bedX + bedWidth}
                y2={bedY - 10}
                stroke="var(--vdbus-color-text-muted)"
                strokeWidth="1"
              />
              <text
                x={bedX + bedWidth / 2}
                y={bedY - 15}
                textAnchor="middle"
                fontSize="10"
                fill="var(--vdbus-color-text-muted)"
              >
                Chiều dài thùng: {bodyLengthMm} mm
              </text>

              <g>
                <circle
                  cx={bedX - 20}
                  cy={bedY + bedHeight + 16}
                  r="10"
                  fill="var(--vdbus-color-primary)"
                />
                <text
                  x={bedX - 20}
                  y={bedY + bedHeight + 34}
                  textAnchor="middle"
                  fontSize="9"
                  fill="var(--vdbus-color-text-secondary)"
                >
                  Trục trước
                </text>
              </g>

              <g>
                <circle
                  cx={bedX + bedWidth - 80}
                  cy={bedY + bedHeight + 16}
                  r="10"
                  fill="var(--vdbus-color-primary)"
                />
                <text
                  x={bedX + bedWidth - 80}
                  y={bedY + bedHeight + 34}
                  textAnchor="middle"
                  fontSize="9"
                  fill="var(--vdbus-color-text-secondary)"
                >
                  Trục sau
                </text>
              </g>

              {pallets.map((p, idx) => {
                const pxX = bedX + p.positionMmFromFront * scaleMmToPx;
                const pxWidth = Math.max(6, p.lengthMm * scaleMmToPx);

                return (
                  <g key={p.id}>
                    <rect
                      x={pxX}
                      y={bedY + 12}
                      width={pxWidth}
                      height={bedHeight - 24}
                      rx="4"
                      fill="var(--vdbus-color-primary-subtle)"
                      stroke="var(--vdbus-color-primary)"
                      strokeWidth="1.5"
                    />
                    <text
                      x={pxX + pxWidth / 2}
                      y={bedY + bedHeight / 2 - 8}
                      textAnchor="middle"
                      fontSize="10"
                      fontWeight="bold"
                      fill="var(--vdbus-color-primary)"
                    >
                      P{idx + 1}
                    </text>
                    <text
                      x={pxX + pxWidth / 2}
                      y={bedY + bedHeight / 2 + 10}
                      textAnchor="middle"
                      fontSize="9"
                      fill="var(--vdbus-color-text-primary)"
                    >
                      {p.weightKg} kg
                    </text>
                  </g>
                );
              })}

              <line
                x1={bedX + cogMm * scaleMmToPx}
                y1={bedY}
                x2={bedX + cogMm * scaleMmToPx}
                y2={bedY + bedHeight}
                stroke="var(--vdbus-color-error-text)"
                strokeWidth="2.5"
                strokeDasharray="4 2"
              />
              <circle
                cx={bedX + cogMm * scaleMmToPx}
                cy={bedY + bedHeight / 2}
                r="6"
                fill="var(--vdbus-color-error-text)"
              />
              <text
                x={bedX + cogMm * scaleMmToPx}
                y={bedY + bedHeight + 14}
                textAnchor="middle"
                fontSize="9"
                fontWeight="bold"
                fill="var(--vdbus-color-error-text)"
              >
                CoG ({cogMm} mm)
              </text>
            </svg>
          </div>

          {/* Dieu khien pallet */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: 'var(--vdbus-space-2)',
              marginTop: 'var(--vdbus-space-3)',
            }}
          >
            <span className="vdbus-cell__muted">
              Điều chỉnh trọng lượng & vị trí từng Pallet:
            </span>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                gap: 'var(--vdbus-space-3)',
              }}
            >
              {pallets.map((p, idx) => (
                <div
                  key={p.id}
                  style={{
                    padding: 'var(--vdbus-space-2) var(--vdbus-space-3)',
                    backgroundColor: 'var(--vdbus-color-bg-subtle)',
                    borderRadius: 'var(--vdbus-radius-base)',
                    border: '1px solid var(--vdbus-color-border-subtle)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 'var(--vdbus-space-1)',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      fontSize: 'var(--vdbus-font-size-xs)',
                    }}
                  >
                    <strong>
                      Pallet #{idx + 1}: {p.name}
                    </strong>
                    <span className="vdbus-cell__muted">
                      Khoảng cách: {p.positionMmFromFront} mm
                    </span>
                  </div>

                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: '1fr 1fr auto',
                      gap: 'var(--vdbus-space-2)',
                      alignItems: 'end',
                    }}
                  >
                    <div>
                      <label className="vdbus-cell__muted">Khối lượng (kg)</label>
                      <Input
                        type="number"
                        size="sm"
                        value={p.weightKg.toString()}
                        onChange={(e) => handleUpdatePalletWeight(p.id, Number(e.target.value))}
                      />
                    </div>
                    <div>
                      <label className="vdbus-cell__muted">Vị trí từ đầu xe (mm)</label>
                      <Input
                        type="number"
                        size="sm"
                        value={p.positionMmFromFront.toString()}
                        onChange={(e) =>
                          handleUpdatePalletPosition(p.id, Number(e.target.value))
                        }
                      />
                    </div>
                    <Button variant="ghost" size="sm" onClick={() => handleRemovePallet(p.id)}>
                      Xoá
                    </Button>
                  </div>
                </div>
              ))}
            </div>

            <div>
              <Button variant="outline" size="sm" onClick={handleAddPallet}>
                Thêm pallet
              </Button>
            </div>
          </div>
        </div>

        {/* Phai: Ket qua tai trong truc */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--vdbus-space-4)' }}>
          <div className="vdbus-panel">
            <div className="vdbus-panel__header">
              <strong className="vdbus-panel__title">
                Kết quả Tải trọng Trục xe & Tổng tải (GVW)
              </strong>
            </div>

            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 'var(--vdbus-space-3)',
              }}
            >
              {/* Trục trước */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontSize: 'var(--vdbus-font-size-xs)',
                  }}
                >
                  <span>Trục trước (Dẫn hướng):</span>
                  <strong
                    style={{
                      color:
                        frontPct > 100
                          ? 'var(--vdbus-color-error-text)'
                          : 'var(--vdbus-color-text-primary)',
                    }}
                  >
                    {result
                      ? `${result.frontAxleLoadKg.toLocaleString('vi-VN')} kg / ${result.frontAxleLimitKg.toLocaleString('vi-VN')} kg (${frontPct}%)`
                      : '—'}
                  </strong>
                </div>
                <div
                  style={{
                    width: '100%',
                    height: '8px',
                    backgroundColor: 'var(--vdbus-color-bg-subtle)',
                    borderRadius: '4px',
                    overflow: 'hidden',
                  }}
                >
                  <div
                    style={{
                      width: `${Math.min(100, frontPct)}%`,
                      height: '100%',
                      backgroundColor: loadColor(frontPct),
                    }}
                  />
                </div>
              </div>

              {/* Trục sau */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontSize: 'var(--vdbus-font-size-xs)',
                  }}
                >
                  <span>Trục sau (Chịu tải chính):</span>
                  <strong
                    style={{
                      color:
                        rearPct > 100
                          ? 'var(--vdbus-color-error-text)'
                          : 'var(--vdbus-color-text-primary)',
                    }}
                  >
                    {result
                      ? `${result.rearAxleLoadKg.toLocaleString('vi-VN')} kg / ${result.rearAxleLimitKg.toLocaleString('vi-VN')} kg (${rearPct}%)`
                      : '—'}
                  </strong>
                </div>
                <div
                  style={{
                    width: '100%',
                    height: '8px',
                    backgroundColor: 'var(--vdbus-color-bg-subtle)',
                    borderRadius: '4px',
                    overflow: 'hidden',
                  }}
                >
                  <div
                    style={{
                      width: `${Math.min(100, rearPct)}%`,
                      height: '100%',
                      backgroundColor: loadColor(rearPct),
                    }}
                  />
                </div>
              </div>

              {/* Tong hop */}
              <div
                style={{
                  marginTop: 'var(--vdbus-space-2)',
                  padding: 'var(--vdbus-space-3)',
                  backgroundColor: 'var(--vdbus-color-bg-subtle)',
                  borderRadius: 'var(--vdbus-radius-base)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 'var(--vdbus-space-1)',
                  fontSize: 'var(--vdbus-font-size-xs)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Tổng khối lượng hàng hóa:</span>
                  <strong>
                    {result
                      ? `${result.totalCargoWeightKg.toLocaleString('vi-VN')} kg`
                      : '—'}
                  </strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Tổng tải trọng đoàn xe (GVW):</span>
                  <strong style={{ fontSize: 'var(--vdbus-font-size-sm)' }}>
                    {result
                      ? `${result.totalGrossWeightKg.toLocaleString('vi-VN')} kg`
                      : '—'}
                  </strong>
                </div>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    color: 'var(--vdbus-color-text-muted)',
                  }}
                >
                  <span>Biên sai số (+/- {result?.marginOfErrorPercentage ?? 3}%):</span>
                  <span>
                    +/-
                    {result
                      ? Math.round(
                          (result.totalGrossWeightKg *
                            (result.marginOfErrorPercentage ?? 3)) /
                            100
                        ).toLocaleString('vi-VN')
                      : '—'}{' '}
                    kg
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Sodo truc */}
          <div className="vdbus-panel">
            {result && (
              <AxleSchema
                axleCount={result.axleCount}
                axles={axles}
                title={`Sơ đồ tải trọng trục: ${result.licensePlate}`}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
