import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  PageHeader,
  Button,
  Tabs,
  Badge,
  Input,
  Select,
  DataTable,
  Column,
  Banner,
  IconSearch,
  IconRefresh,
  IconFileText,
  useToast,
} from '@vdbus/design-system';
import {
  hosFleetService,
  detentionService,
  type HosFleetOverviewDto,
  type DetentionRecordDto,
} from '../services/apiService';
import { safetyService } from '../services/apiService.modules';
import { formatDateTimeVi } from '../utils/vnFormat';

/** Mức cảnh báo HOS suy ra từ số phút lái liên tục còn lại. */
type HosAlertLevel = 'Normal' | 'Warning30Min' | 'Critical15Min' | 'Violation';

export interface DriverHosItem {
  id: string;
  driverName: string;
  vehiclePlate: string;
  continuousDrivingMinutes: number;
  remainingContinuousMinutes: number;
  dailyDrivingMinutes: number;
  remainingDailyMinutes: number;
  alertLevel: HosAlertLevel;
  alertMessage: string;
  nextRequiredRestMinutes: number;
  legalNotice: string;
}

export interface DetentionItem {
  id: string;
  geofenceName: string;
  vehiclePlate: string;
  customerName: string;
  arrivedAt: string;
  departedAt?: string;
  freeTimeMinutes: number;
  detentionMinutes: number;
  detentionFeeVnd: number;
  status: string;
  notes?: string;
}

const MAX_CONTINUOUS_MINUTES = 240;
const MAX_DAILY_MINUTES = 600;

/** Chuyển dữ liệu HOS từ backend về model hiển thị của trang. */
function toHosItem(dto: HosFleetOverviewDto): DriverHosItem {
  const overContinuous = dto.continuousDrivingMinutes > MAX_CONTINUOUS_MINUTES;
  const overDaily = dto.dailyDrivingMinutes > MAX_DAILY_MINUTES;

  let alertLevel: HosAlertLevel = 'Normal';
  if (overContinuous || overDaily) {
    alertLevel = 'Violation';
  } else if (dto.remainingContinuousMinutes <= 15) {
    alertLevel = 'Critical15Min';
  } else if (dto.remainingContinuousMinutes <= 30) {
    alertLevel = 'Warning30Min';
  }

  return {
    id: dto.driverId,
    driverName: dto.driverName,
    vehiclePlate: dto.vehiclePlate,
    continuousDrivingMinutes: dto.continuousDrivingMinutes,
    remainingContinuousMinutes: dto.remainingContinuousMinutes,
    dailyDrivingMinutes: dto.dailyDrivingMinutes,
    remainingDailyMinutes: dto.remainingDailyMinutes,
    alertLevel,
    alertMessage: dto.alertMessage,
    nextRequiredRestMinutes: dto.nextRequiredRestMinutes,
    legalNotice: dto.legalNotice,
  };
}

/** Chuyển dữ liệu detention từ backend về model hiển thị của trang. */
function toDetentionItem(dto: DetentionRecordDto): DetentionItem {
  return {
    id: dto.id,
    geofenceName: dto.geofence?.name ?? '—',
    vehiclePlate: dto.vehicle?.licensePlate ?? '—',
    customerName: dto.customer?.name ?? '—',
    arrivedAt: formatDateTimeVi(dto.arrivedAtUtc),
    departedAt: dto.departedAtUtc ? formatDateTimeVi(dto.departedAtUtc) : undefined,
    freeTimeMinutes: dto.freeTimeMinutes,
    detentionMinutes: dto.detentionMinutes,
    detentionFeeVnd: dto.detentionFeeVnd,
    status: dto.status,
    notes: dto.notes ?? undefined,
  };
}

export const HosDetentionPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'hos' | 'detention'>('hos');
  const [hosSearch, setHosSearch] = useState('');
  const [hosAlertFilter, setHosAlertFilter] = useState('ALL');
  const [detentionSearch, setDetentionSearch] = useState('');
  const [detentionStatusFilter, setDetentionStatusFilter] = useState('ALL');

  const [hosDrivers, setHosDrivers] = useState<DriverHosItem[]>([]);
  const [detentionRecords, setDetentionRecords] = useState<DetentionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const toast = useToast();

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [hos, detention] = await Promise.all([
        hosFleetService.getFleetOverview(),
        detentionService.getRecords(),
      ]);
      setHosDrivers((hos ?? []).map(toHosItem));
      setDetentionRecords((detention ?? []).map(toDetentionItem));
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : 'Không tải được dữ liệu giờ lái / phí neo xe.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const filteredHosDrivers = useMemo(() => {
    return hosDrivers.filter((d) => {
      const matchSearch =
        d.driverName.toLowerCase().includes(hosSearch.toLowerCase()) ||
        d.vehiclePlate.toLowerCase().includes(hosSearch.toLowerCase());
      const matchFilter =
        hosAlertFilter === 'ALL' || d.alertLevel === hosAlertFilter;
      return matchSearch && matchFilter;
    });
  }, [hosDrivers, hosSearch, hosAlertFilter]);

  const filteredDetentionRecords = useMemo(() => {
    return detentionRecords.filter((dt) => {
      const matchSearch =
        dt.geofenceName.toLowerCase().includes(detentionSearch.toLowerCase()) ||
        dt.vehiclePlate.toLowerCase().includes(detentionSearch.toLowerCase()) ||
        dt.customerName.toLowerCase().includes(detentionSearch.toLowerCase());
      const matchStatus =
        detentionStatusFilter === 'ALL' || dt.status === detentionStatusFilter;
      return matchSearch && matchStatus;
    });
  }, [detentionRecords, detentionSearch, detentionStatusFilter]);

  const handleSendRestReminder = async (driver: DriverHosItem) => {
    try {
      await safetyService.createAlert({
        category: 'HOS',
        severity: 2,
        licensePlate: driver.vehiclePlate,
        driverId: driver.id,
        driverName: driver.driverName,
        title: `Nhắc nhở dừng nghỉ HOS — ${driver.driverName}`,
        message: `Điều phối nhắc nhở tài xế ${driver.driverName} (${driver.vehiclePlate}) dừng nghỉ đúng quy định.`,
        occurredAtUtc: new Date().toISOString(),
        requiresDispatch: true,
      });
      toast.addToast(
        `Đã gửi tín hiệu nhắc nhở dừng nghỉ an toàn tới buồng lái tài xế ${driver.driverName}.`,
        'success'
      );
    } catch (err: any) {
      toast.addToast(
        err?.response?.data?.message || 'Không thể gửi thông báo nhắc nghỉ.',
        'error'
      );
    }
  };

  const handleExportSettlement = (recordId: string) => {
    const rec = detentionRecords.find((d) => d.id === recordId);
    const header = 'ID,KhoBai,BienSo,KhachHang,DenLuc,RoiLuc,MienPhiPhut,NeoXePhut,PhiNeoXeVND,TrangThai';
    const row = rec
      ? `"${rec.id}","${rec.geofenceName}","${rec.vehiclePlate}","${rec.customerName}","${rec.arrivedAt}","${rec.departedAt ?? ''}",${rec.freeTimeMinutes},${rec.detentionMinutes},${rec.detentionFeeVnd},"${rec.status}"`
      : `"${recordId}"`;
    const blob = new Blob(['\uFEFF' + [header, row].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `quyet-toan-neo-xe-${recordId.slice(0, 8)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.addToast(`Đã xuất biên bản quyết toán phí neo xe #${recordId.slice(0, 8)}.`, 'info');
  };

  const hosColumns: Column<DriverHosItem>[] = [
    {
      key: 'driverName',
      header: 'Tài xế & Xe',
      render: (_, row) => (
        <div>
          <strong style={{ color: 'var(--vdbus-color-text-primary)' }}>
            {row.driverName}
          </strong>
          <div
            style={{
              fontSize: 'var(--vdbus-font-size-xs)',
              color: 'var(--vdbus-color-text-muted)',
            }}
          >
            Biển số: {row.vehiclePlate}
          </div>
        </div>
      ),
    },
    {
      key: 'continuousDrivingMinutes',
      header: 'Giờ lái liên tục (Tối đa 240p / 4h)',
      render: (val) => {
        const pct = Math.min(100, Math.round((val / 240) * 100));
        const isOver = val > 240;
        return (
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '4px',
              minWidth: '160px',
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                fontSize: 'var(--vdbus-font-size-xs)',
              }}
            >
              <span>
                {Math.floor(val / 60)}h {val % 60}p / 4h
              </span>
              <strong
                style={{
                  color: isOver ? 'var(--vdbus-color-error-text)' : 'inherit',
                }}
              >
                {pct}%
              </strong>
            </div>
            <div
              style={{
                width: '100%',
                height: '6px',
                backgroundColor: 'var(--vdbus-color-bg-hover)',
                borderRadius: '3px',
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  width: `${pct}%`,
                  height: '100%',
                  backgroundColor:
                    isOver
                      ? 'var(--vdbus-color-error-text)'
                      : pct > 85
                        ? 'var(--vdbus-color-warning-text)'
                        : 'var(--vdbus-color-primary)',
                }}
              />
            </div>
          </div>
        );
      },
    },
    {
      key: 'dailyDrivingMinutes',
      header: 'Giờ lái trong ngày (Tối đa 600p / 10h)',
      render: (val) => {
        const pct = Math.min(100, Math.round((val / 600) * 100));
        const isOver = val > 600;
        return (
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '4px',
              minWidth: '160px',
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                fontSize: 'var(--vdbus-font-size-xs)',
              }}
            >
              <span>
                {Math.floor(val / 60)}h {val % 60}p / 10h
              </span>
              <strong
                style={{
                  color: isOver ? 'var(--vdbus-color-error-text)' : 'inherit',
                }}
              >
                {pct}%
              </strong>
            </div>
            <div
              style={{
                width: '100%',
                height: '6px',
                backgroundColor: 'var(--vdbus-color-bg-hover)',
                borderRadius: '3px',
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  width: `${pct}%`,
                  height: '100%',
                  backgroundColor:
                    isOver
                      ? 'var(--vdbus-color-error-text)'
                      : pct > 85
                        ? 'var(--vdbus-color-warning-text)'
                        : 'var(--vdbus-color-primary)',
                }}
              />
            </div>
          </div>
        );
      },
    },
    {
      key: 'alertLevel',
      header: 'Mức cảnh báo',
      render: (val) => {
        if (val === 'Normal') return <Badge variant="success">An toàn</Badge>;
        if (val === 'Warning30Min')
          return <Badge variant="warning">Cảnh báo &lt; 30p</Badge>;
        if (val === 'Critical15Min')
          return <Badge variant="error">Khẩn cấp &lt; 15p</Badge>;
        return <Badge variant="error">Vi phạm quá giờ</Badge>;
      },
    },
    {
      key: 'alertMessage',
      header: 'Thông điệp an toàn',
      render: (val) => (
        <span style={{ fontSize: 'var(--vdbus-font-size-xs)' }}>{val}</span>
      ),
    },
    {
      key: 'actions',
      header: 'Thao tác',
      render: (_, row) => (
        <Button
          size="sm"
          variant={row.alertLevel === 'Normal' ? 'ghost' : 'outline'}
          onClick={() => handleSendRestReminder(row)}
        >
          Nhắc nghỉ ngơi
        </Button>
      ),
    },
  ];

  const detentionColumns: Column<DetentionItem>[] = [
    {
      key: 'geofenceName',
      header: 'Địa điểm & Khách hàng',
      render: (_, row) => (
        <div>
          <strong style={{ color: 'var(--vdbus-color-text-primary)' }}>
            {row.geofenceName}
          </strong>
          <div
            style={{
              fontSize: 'var(--vdbus-font-size-xs)',
              color: 'var(--vdbus-color-text-muted)',
            }}
          >
            {row.customerName} | Xe: {row.vehiclePlate}
          </div>
        </div>
      ),
    },
    { key: 'arrivedAt', header: 'Giờ vào kho', width: 130 },
    {
      key: 'departedAt',
      header: 'Giờ ra kho',
      width: 130,
      render: (val) =>
        val || <Badge variant="warning">Đang neo xe tại kho</Badge>,
    },
    {
      key: 'freeTimeMinutes',
      header: 'Miễn phí (phút)',
      width: 110,
      isNumeric: true,
    },
    {
      key: 'detentionMinutes',
      header: 'Neo tính phí (phút)',
      width: 130,
      isNumeric: true,
      render: (val) => (
        <strong
          style={{
            color: val > 0 ? 'var(--vdbus-color-warning-text)' : 'inherit',
          }}
        >
          {val} phút
        </strong>
      ),
    },
    {
      key: 'detentionFeeVnd',
      header: 'Phí neo xe (VND)',
      width: 140,
      isNumeric: true,
      render: (val) => (
        <strong
          style={{
            color: val > 0 ? 'var(--vdbus-color-error-text)' : 'inherit',
          }}
        >
          {new Intl.NumberFormat('vi-VN', {
            style: 'currency',
            currency: 'VND',
          }).format(val)}
        </strong>
      ),
    },
    {
      key: 'status',
      header: 'Trạng thái',
      width: 120,
      render: (val) => {
        if (val === 'Tracking') return <Badge variant="warning">Đang tính giờ</Badge>;
        if (val === 'Billed') return <Badge variant="info">Đã lập hóa đơn</Badge>;
        return <Badge variant="neutral">Miễn giảm</Badge>;
      },
    },
    {
      key: 'actions',
      header: 'Biên bản',
      render: (_, row) => (
        <Button size="sm" variant="outline" onClick={() => handleExportSettlement(row.id)}>
          <IconFileText size={12} />
          Biên bản
        </Button>
      ),
    },
  ];

  const safeDrivers = hosDrivers.length;
  const safeCount = hosDrivers.filter((d) => d.alertLevel === 'Normal').length;
  const warnCount = hosDrivers.filter(
    (d) => d.alertLevel === 'Warning30Min' || d.alertLevel === 'Critical15Min'
  ).length;
  const violationCount = hosDrivers.filter((d) => d.alertLevel === 'Violation').length;

  const totalDetentionMinutes = detentionRecords.reduce(
    (sum, d) => sum + d.detentionMinutes,
    0
  );
  const totalDetentionFee = detentionRecords.reduce(
    (sum, d) => sum + d.detentionFeeVnd,
    0
  );

  return (
    <div
      style={{
        padding: 'var(--vdbus-space-4)',
        display: 'flex',
        flexDirection: 'column',
        gap: 'var(--vdbus-space-4)',
      }}
    >
      <PageHeader
        title="Giám sát Giờ lái (HOS) & Quản lý Phí neo xe (Detention)"
        subtitle="Quản trị an toàn hành trình, kiểm soát mệt mỏi tài xế và tự động lập biên bản tính phí lưu bãi quá giờ tại kho bãi"
        actions={
          <Button variant="outline" size="sm" onClick={() => void loadData()} disabled={loading}>
            <IconRefresh size={14} />
            Làm mới
          </Button>
        }
      />

      {error && (
        <Banner variant="error" title="Không tải được dữ liệu">
          {error}
        </Banner>
      )}

      <Tabs
        activeId={activeTab}
        onChange={(id) => setActiveTab(id as 'hos' | 'detention')}
        items={[
          {
            id: 'hos',
            label: 'Giờ lái an toàn (Hours of Service - HOS)',
            count: hosDrivers.length,
          },
          {
            id: 'detention',
            label: 'Phí neo xe kho hàng (Detention Billing)',
            count: detentionRecords.length,
          },
        ]}
      />

      {/* TAB 1: HOURS OF SERVICE (HOS) */}
      {activeTab === 'hos' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--vdbus-space-4)' }}>
          <Banner
            variant="warning"
            title="Quy định An toàn Giao thông & Giờ làm việc của Tài xế"
          >
            Hạn mức giờ lái được cấu hình theo quy định nội bộ và cần chuyên gia pháp lý xác nhận. Theo Nghị định 10/2020/NĐ-CP và Luật Giao thông đường bộ Việt Nam: Thời gian lái xe liên tục không quá 4 giờ (240 phút); Tổng thời gian làm việc trong ngày không quá 10 giờ (600 phút); Thời gian dừng nghỉ tối thiểu 15 phút giữa các chu kỳ lái xe.
          </Banner>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(4, 1fr)',
              gap: 'var(--vdbus-space-3)',
            }}
          >
            <div
              style={{
                backgroundColor: 'var(--vdbus-color-bg-surface)',
                borderRadius: 'var(--vdbus-radius-md)',
                padding: 'var(--vdbus-space-3)',
                border: 'var(--vdbus-border-width) solid var(--vdbus-color-border-subtle)',
              }}
            >
              <div
                style={{
                  fontSize: 'var(--vdbus-font-size-xs)',
                  color: 'var(--vdbus-color-text-muted)',
                }}
              >
                Tài xế đang vận hành
              </div>
              <div
                style={{
                  fontSize: 'var(--vdbus-font-size-xl)',
                  fontWeight: 'var(--vdbus-font-weight-semibold)',
                  color: 'var(--vdbus-color-text-primary)',
                }}
              >
                {safeDrivers} tài xế
              </div>
            </div>

            <div
              style={{
                backgroundColor: 'var(--vdbus-color-bg-surface)',
                borderRadius: 'var(--vdbus-radius-md)',
                padding: 'var(--vdbus-space-3)',
                border: 'var(--vdbus-border-width) solid var(--vdbus-color-border-subtle)',
              }}
            >
              <div
                style={{
                  fontSize: 'var(--vdbus-font-size-xs)',
                  color: 'var(--vdbus-color-text-muted)',
                }}
              >
                An toàn trong hạn mức
              </div>
              <div
                style={{
                  fontSize: 'var(--vdbus-font-size-xl)',
                  fontWeight: 'var(--vdbus-font-weight-semibold)',
                  color: 'var(--vdbus-color-success-text)',
                }}
              >
                {safeCount} tài xế
              </div>
            </div>

            <div
              style={{
                backgroundColor: 'var(--vdbus-color-bg-surface)',
                borderRadius: 'var(--vdbus-radius-md)',
                padding: 'var(--vdbus-space-3)',
                border: 'var(--vdbus-border-width) solid var(--vdbus-color-border-subtle)',
              }}
            >
              <div
                style={{
                  fontSize: 'var(--vdbus-font-size-xs)',
                  color: 'var(--vdbus-color-text-muted)',
                }}
              >
                Sắp chạm ngưỡng (&lt; 30p)
              </div>
              <div
                style={{
                  fontSize: 'var(--vdbus-font-size-xl)',
                  fontWeight: 'var(--vdbus-font-weight-semibold)',
                  color: 'var(--vdbus-color-warning-text)',
                }}
              >
                {warnCount} tài xế
              </div>
            </div>

            <div
              style={{
                backgroundColor: 'var(--vdbus-color-bg-surface)',
                borderRadius: 'var(--vdbus-radius-md)',
                padding: 'var(--vdbus-space-3)',
                border: 'var(--vdbus-border-width) solid var(--vdbus-color-border-subtle)',
              }}
            >
              <div
                style={{
                  fontSize: 'var(--vdbus-font-size-xs)',
                  color: 'var(--vdbus-color-text-muted)',
                }}
              >
                Vi phạm vượt giờ lái
              </div>
              <div
                style={{
                  fontSize: 'var(--vdbus-font-size-xl)',
                  fontWeight: 'var(--vdbus-font-weight-semibold)',
                  color: 'var(--vdbus-color-error-text)',
                }}
              >
                {violationCount} tài xế
              </div>
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              gap: 'var(--vdbus-space-3)',
              alignItems: 'center',
              backgroundColor: 'var(--vdbus-color-bg-surface)',
              padding: 'var(--vdbus-space-3)',
              borderRadius: 'var(--vdbus-radius-md)',
              border: 'var(--vdbus-border-width) solid var(--vdbus-color-border-subtle)',
            }}
          >
            <div style={{ width: '280px' }}>
              <Input
                size="sm"
                placeholder="Tìm tên tài xế, biển số..."
                value={hosSearch}
                onChange={(e) => setHosSearch(e.target.value)}
                prefixElement={<IconSearch size={14} />}
              />
            </div>

            <div style={{ width: '220px' }}>
              <Select
                size="sm"
                value={hosAlertFilter}
                onChange={(e) => setHosAlertFilter(e.target.value)}
                options={[
                  { value: 'ALL', label: 'Tất cả mức cảnh báo' },
                  { value: 'Normal', label: 'An toàn' },
                  { value: 'Warning30Min', label: 'Cảnh báo 30 phút' },
                  { value: 'Critical15Min', label: 'Khẩn cấp 15 phút' },
                  { value: 'Violation', label: 'Vi phạm quá giờ' },
                ]}
              />
            </div>
          </div>

          <div
            style={{
              backgroundColor: 'var(--vdbus-color-bg-surface)',
              borderRadius: 'var(--vdbus-radius-md)',
              border: 'var(--vdbus-border-width) solid var(--vdbus-color-border-subtle)',
              padding: 'var(--vdbus-space-4)',
            }}
          >
            <DataTable
              data={filteredHosDrivers}
              columns={hosColumns}
              rowKey={(item) => item.id}
            />
          </div>
        </div>
      )}

      {/* TAB 2: DETENTION BILLING */}
      {activeTab === 'detention' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--vdbus-space-4)' }}>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(3, 1fr)',
              gap: 'var(--vdbus-space-3)',
            }}
          >
            <div
              style={{
                backgroundColor: 'var(--vdbus-color-bg-surface)',
                borderRadius: 'var(--vdbus-radius-md)',
                padding: 'var(--vdbus-space-3)',
                border: 'var(--vdbus-border-width) solid var(--vdbus-color-border-subtle)',
              }}
            >
              <div
                style={{
                  fontSize: 'var(--vdbus-font-size-xs)',
                  color: 'var(--vdbus-color-text-muted)',
                }}
              >
                Tổng sự kiện neo xe
              </div>
              <div
                style={{
                  fontSize: 'var(--vdbus-font-size-xl)',
                  fontWeight: 'var(--vdbus-font-weight-semibold)',
                  color: 'var(--vdbus-color-text-primary)',
                }}
              >
                {detentionRecords.length} lượt
              </div>
            </div>

            <div
              style={{
                backgroundColor: 'var(--vdbus-color-bg-surface)',
                borderRadius: 'var(--vdbus-radius-md)',
                padding: 'var(--vdbus-space-3)',
                border: 'var(--vdbus-border-width) solid var(--vdbus-color-border-subtle)',
              }}
            >
              <div
                style={{
                  fontSize: 'var(--vdbus-font-size-xs)',
                  color: 'var(--vdbus-color-text-muted)',
                }}
              >
                Tổng thời gian neo xe tính phí
              </div>
              <div
                style={{
                  fontSize: 'var(--vdbus-font-size-xl)',
                  fontWeight: 'var(--vdbus-font-weight-semibold)',
                  color: 'var(--vdbus-color-warning-text)',
                }}
              >
                {totalDetentionMinutes} phút (
                {(totalDetentionMinutes / 60).toFixed(1)} giờ)
              </div>
            </div>

            <div
              style={{
                backgroundColor: 'var(--vdbus-color-bg-surface)',
                borderRadius: 'var(--vdbus-radius-md)',
                padding: 'var(--vdbus-space-3)',
                border: 'var(--vdbus-border-width) solid var(--vdbus-color-border-subtle)',
              }}
            >
              <div
                style={{
                  fontSize: 'var(--vdbus-font-size-xs)',
                  color: 'var(--vdbus-color-text-muted)',
                }}
              >
                Tổng phí neo xe phát sinh
              </div>
              <div
                style={{
                  fontSize: 'var(--vdbus-font-size-xl)',
                  fontWeight: 'var(--vdbus-font-weight-semibold)',
                  color: 'var(--vdbus-color-error-text)',
                }}
              >
                {new Intl.NumberFormat('vi-VN', {
                  style: 'currency',
                  currency: 'VND',
                }).format(totalDetentionFee)}
              </div>
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              gap: 'var(--vdbus-space-3)',
              alignItems: 'center',
              backgroundColor: 'var(--vdbus-color-bg-surface)',
              padding: 'var(--vdbus-space-3)',
              borderRadius: 'var(--vdbus-radius-md)',
              border: 'var(--vdbus-border-width) solid var(--vdbus-color-border-subtle)',
            }}
          >
            <div style={{ width: '280px' }}>
              <Input
                size="sm"
                placeholder="Tìm địa điểm kho, biển số..."
                value={detentionSearch}
                onChange={(e) => setDetentionSearch(e.target.value)}
                prefixElement={<IconSearch size={14} />}
              />
            </div>

            <div style={{ width: '220px' }}>
              <Select
                size="sm"
                value={detentionStatusFilter}
                onChange={(e) => setDetentionStatusFilter(e.target.value)}
                options={[
                  { value: 'ALL', label: 'Tất cả trạng thái' },
                  { value: 'Tracking', label: 'Đang tính giờ neo' },
                  { value: 'Billed', label: 'Đã lập hóa đơn' },
                  { value: 'Waived', label: 'Miễn giảm' },
                ]}
              />
            </div>
          </div>

          <div
            style={{
              backgroundColor: 'var(--vdbus-color-bg-surface)',
              borderRadius: 'var(--vdbus-radius-md)',
              border: 'var(--vdbus-border-width) solid var(--vdbus-color-border-subtle)',
              padding: 'var(--vdbus-space-4)',
            }}
          >
            <DataTable
              data={filteredDetentionRecords}
              columns={detentionColumns}
              rowKey={(item) => item.id}
            />
          </div>
        </div>
      )}
    </div>
  );
};
