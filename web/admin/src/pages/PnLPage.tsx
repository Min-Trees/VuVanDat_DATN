import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  PageHeader,
  Button,
  Badge,
  Select,
  Input,
  Banner,
} from '@vdbus/design-system';
import {
  pnlService,
  type PnLSummaryDto,
  type PnLByVehicleDto,
  type PnLByTripDto,
  type PnLByCustomerDto,
  type PnLByRouteDto,
} from '../services/apiService';

type Dimension = 'vehicle' | 'trip' | 'customer' | 'route';

/** Chuyển khoảng thời gian theo lựa chọn trong bộ lọc -> from/to ISO. */
function resolvePeriod(range: string): { from?: string; to?: string } {
  const now = new Date();

  switch (range) {
    case 'week': {
      const from = new Date(now);
      from.setDate(from.getDate() - 7);
      return { from: from.toISOString(), to: now.toISOString() };
    }
    case 'month': {
      const from = new Date(now);
      from.setDate(from.getDate() - 30);
      return { from: from.toISOString(), to: now.toISOString() };
    }
    case 'quarter': {
      const from = new Date(now);
      from.setMonth(from.getMonth() - 3);
      return { from: from.toISOString(), to: now.toISOString() };
    }
    case 'year': {
      const from = new Date(now);
      from.setFullYear(from.getFullYear() - 1);
      return { from: from.toISOString(), to: now.toISOString() };
    }
    default:
      return { from: now.toISOString(), to: now.toISOString() };
  }
}

export const PnLPage: React.FC = () => {
  const [activeDimension, setActiveDimension] = useState<Dimension>('vehicle');
  const [searchTerm, setSearchTerm] = useState('');
  const [dateRange, setDateRange] = useState('month');

  const [summary, setSummary] = useState<PnLSummaryDto | null>(null);
  const [byVehicle, setByVehicle] = useState<PnLByVehicleDto[]>([]);
  const [byTrip, setByTrip] = useState<PnLByTripDto[]>([]);
  const [byCustomer, setByCustomer] = useState<PnLByCustomerDto[]>([]);
  const [byRoute, setByRoute] = useState<PnLByRouteDto[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const formatVnd = useCallback(
    (val: number) =>
      new Intl.NumberFormat('vi-VN', {
        style: 'currency',
        currency: 'VND',
      }).format(val ?? 0),
    []
  );

  /** Tải toàn bộ số liệu P&L theo kỳ đã chọn. */
  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    const period = resolvePeriod(dateRange);
    try {
      const [s, v, t, c, r] = await Promise.all([
        pnlService.getSummary(period.from, period.to),
        pnlService.getByVehicle(period.from, period.to),
        pnlService.getByTrip(period.from, period.to),
        pnlService.getByCustomer(period.from, period.to),
        pnlService.getByRoute(period.from, period.to),
      ]);
      setSummary(s);
      setByVehicle(v ?? []);
      setByTrip(t ?? []);
      setByCustomer(c ?? []);
      setByRoute(r ?? []);
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : 'Không tải được số liệu lãi lỗ. Vui lòng thử lại.'
      );
    } finally {
      setLoading(false);
    }
  }, [dateRange]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const filteredVehicles = useMemo(() => {
    const term = searchTerm.toLowerCase();
    return byVehicle.filter(
      v =>
        v.licensePlate.toLowerCase().includes(term) ||
        v.makeModel.toLowerCase().includes(term)
    );
  }, [byVehicle, searchTerm]);

  const filteredCustomers = useMemo(() => {
    const term = searchTerm.toLowerCase();
    return byCustomer.filter(
      c =>
        c.customerName.toLowerCase().includes(term) ||
        c.customerCode.toLowerCase().includes(term)
    );
  }, [byCustomer, searchTerm]);

  const filteredTrips = useMemo(() => {
    const term = searchTerm.toLowerCase();
    return byTrip.filter(
      t =>
        t.tripCode.toLowerCase().includes(term) ||
        t.vehiclePlate.toLowerCase().includes(term) ||
        t.driverName.toLowerCase().includes(term)
    );
  }, [byTrip, searchTerm]);

  const filteredRoutes = useMemo(() => {
    const term = searchTerm.toLowerCase();
    return byRoute.filter(r => r.routeName.toLowerCase().includes(term));
  }, [byRoute, searchTerm]);

  const handleExportCsv = () => {
    const filename = `VDBus_PnL_Report_${activeDimension}_${new Date().toISOString().slice(0, 10)}.csv`;
    let content = 'data:text/csv;charset=utf-8,';

    if (activeDimension === 'vehicle') {
      content += 'BienSo,DongXe,SoChuyen,QuangDuongKm,DoanhThuVND,NhienLieuVND,PhiBOTVND,LuongVND,BaoDuongVND,TongChiPhiVND,LoiNhuanRongVND,BienLaiPercent\n';
      filteredVehicles.forEach(v => {
        content += `${v.licensePlate},"${v.makeModel}",${v.tripCount},${v.totalDistanceKm},${v.revenueVnd},${v.fuelCostVnd},${v.tollCostVnd},${v.driverWageVnd},${v.maintenanceCostVnd},${v.totalCostVnd},${v.netProfitVnd},${v.marginPercentage}%\n`;
      });
    } else if (activeDimension === 'customer') {
      content += 'MaKhachHang,TenKhachHang,SoDonHang,TongDoanhThuVND,ChiPhiPhanBoVND,LoiNhuanGopVND,BienLaiPercent\n';
      filteredCustomers.forEach(c => {
        content += `${c.customerCode},"${c.customerName}",${c.totalOrders},${c.totalRevenueVnd},${c.estimatedDirectCostVnd},${c.netProfitVnd},${c.marginPercentage}%\n`;
      });
    } else if (activeDimension === 'trip') {
      content += 'MaChuyen,BienSo,TaiXe,QuangDuongKm,DoanhThuVND,ChiPhiVND,LoiNhuanRongVND,BienLaiPercent\n';
      filteredTrips.forEach(t => {
        content += `${t.tripCode},${t.vehiclePlate},"${t.driverName}",${t.distanceKm},${t.revenueVnd},${t.totalCostVnd},${t.netProfitVnd},${t.marginPercentage}%\n`;
      });
    } else {
      content += 'Tuyen,SoChuyen,QuangDuongKm,DoanhThuVND,ChiPhiVND,LoiNhuanGopVND,BienLaiPercent\n';
      filteredRoutes.forEach(r => {
        content += `"${r.routeName}",${r.totalTrips},${r.totalDistanceKm},${r.revenueVnd},${r.totalCostVnd},${r.netProfitVnd},${r.marginPercentage}%\n`;
      });
    }

    const encodedUri = encodeURI(content);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const revenue = summary?.totalRevenueVnd ?? 0;
  const totalCost = summary?.totalCostVnd ?? 0;
  const grossProfit = summary?.grossProfitVnd ?? 0;
  const margin = summary?.grossMarginPercentage ?? 0;
  const fuelShare =
    totalCost > 0
      ? Math.round(((summary?.fuelCostVnd ?? 0) / totalCost) * 1000) / 10
      : 0;

  const dimensionCounts = {
    vehicle: byVehicle.length,
    trip: byTrip.length,
    customer: byCustomer.length,
    route: byRoute.length,
  };

  const hasNoData =
    !loading &&
    filteredVehicles.length === 0 &&
    filteredTrips.length === 0 &&
    filteredCustomers.length === 0 &&
    filteredRoutes.length === 0;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--vdbus-space-4)' }}>
      <PageHeader
        title="Báo cáo Lãi lỗ (P&L) đa chiều"
        subtitle="Hệ thống tính toán lợi nhuận thời gian thực đối chiếu Doanh thu cước & Chi phí vận hành trực tiếp"
        actions={
          <div style={{ display: 'flex', gap: 'var(--vdbus-space-2)', alignItems: 'center' }}>
            <Button variant="secondary" onClick={handleExportCsv} disabled={loading}>
              Xuất tệp CSV / Excel
            </Button>
          </div>
        }
      />

      {error && (
        <Banner variant="error" title="Không tải được dữ liệu P&L">
          {error}
        </Banner>
      )}

      {/* Filter and Period Selection */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          backgroundColor: 'var(--vdbus-color-bg-surface)',
          border: '1px solid var(--vdbus-color-border-subtle)',
          borderRadius: 'var(--vdbus-radius-base)',
          padding: 'var(--vdbus-space-3) var(--vdbus-space-4)',
          flexWrap: 'wrap',
          gap: 'var(--vdbus-space-3)',
        }}
      >
        <div style={{ display: 'flex', gap: 'var(--vdbus-space-3)', alignItems: 'center' }}>
          <span style={{ fontSize: 'var(--vdbus-font-size-sm)', color: 'var(--vdbus-color-text-secondary)', fontWeight: 600 }}>
            Kỳ đối soát:
          </span>
          <Select
            value={dateRange}
            onChange={e => setDateRange(e.target.value)}
            options={[
              { value: 'week', label: '7 ngày gần nhất' },
              { value: 'month', label: '30 ngày gần nhất' },
              { value: 'quarter', label: 'Quý gần nhất' },
              { value: 'year', label: 'Năm tài chính gần nhất' },
            ]}
          />
        </div>

        <div style={{ display: 'flex', gap: 'var(--vdbus-space-2)', width: '320px' }}>
          <Input
            placeholder="Tìm theo biển số, khách hàng, mã chuyến..."
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
          />
        </div>
      </div>

      {/* Overview Cards */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
          gap: 'var(--vdbus-space-3)',
        }}
      >
        <div
          style={{
            backgroundColor: 'var(--vdbus-color-bg-surface)',
            border: '1px solid var(--vdbus-color-border-subtle)',
            borderRadius: 'var(--vdbus-radius-base)',
            padding: 'var(--vdbus-space-4)',
          }}
        >
          <div style={{ fontSize: 'var(--vdbus-font-size-xs)', color: 'var(--vdbus-color-text-muted)', marginBottom: 'var(--vdbus-space-1)' }}>
            Tổng Doanh thu gộp
          </div>
          <div style={{ fontSize: 'var(--vdbus-font-size-xl)', fontWeight: 700, color: 'var(--vdbus-color-text-primary)' }}>
            {formatVnd(revenue)}
          </div>
          <div style={{ fontSize: 'var(--vdbus-font-size-xs)', color: 'var(--vdbus-color-text-secondary)', marginTop: 'var(--vdbus-space-1)' }}>
            Gồm {formatVnd(summary?.detentionRevenueVnd ?? 0)} phí lưu ca/neo bãi
          </div>
        </div>

        <div
          style={{
            backgroundColor: 'var(--vdbus-color-bg-surface)',
            border: '1px solid var(--vdbus-color-border-subtle)',
            borderRadius: 'var(--vdbus-radius-base)',
            padding: 'var(--vdbus-space-4)',
          }}
        >
          <div style={{ fontSize: 'var(--vdbus-font-size-xs)', color: 'var(--vdbus-color-text-muted)', marginBottom: 'var(--vdbus-space-1)' }}>
            Tổng Chi phí trực tiếp
          </div>
          <div style={{ fontSize: 'var(--vdbus-font-size-xl)', fontWeight: 700, color: 'var(--vdbus-color-error-text)' }}>
            {formatVnd(totalCost)}
          </div>
          <div style={{ fontSize: 'var(--vdbus-font-size-xs)', color: 'var(--vdbus-color-text-secondary)', marginTop: 'var(--vdbus-space-1)' }}>
            Xăng dầu: {formatVnd(summary?.fuelCostVnd ?? 0)} ({fuelShare}%)
          </div>
        </div>

        <div
          style={{
            backgroundColor: 'var(--vdbus-color-bg-surface)',
            border: '1px solid var(--vdbus-color-border-subtle)',
            borderRadius: 'var(--vdbus-radius-base)',
            padding: 'var(--vdbus-space-4)',
          }}
        >
          <div style={{ fontSize: 'var(--vdbus-font-size-xs)', color: 'var(--vdbus-color-text-muted)', marginBottom: 'var(--vdbus-space-1)' }}>
            Lợi nhuận gộp (Gross Profit)
          </div>
          <div style={{ fontSize: 'var(--vdbus-font-size-xl)', fontWeight: 700, color: 'var(--vdbus-color-success-text)' }}>
            {formatVnd(grossProfit)}
          </div>
          <div style={{ fontSize: 'var(--vdbus-font-size-xs)', color: 'var(--vdbus-color-text-secondary)', marginTop: 'var(--vdbus-space-1)' }}>
            Biên lợi nhuận gộp: <strong>{margin}%</strong>
          </div>
        </div>

        <div
          style={{
            backgroundColor: 'var(--vdbus-color-bg-surface)',
            border: '1px solid var(--vdbus-color-border-subtle)',
            borderRadius: 'var(--vdbus-radius-base)',
            padding: 'var(--vdbus-space-4)',
          }}
        >
          <div style={{ fontSize: 'var(--vdbus-font-size-xs)', color: 'var(--vdbus-color-text-muted)', marginBottom: 'var(--vdbus-space-1)' }}>
            Sản lượng vận tải
          </div>
          <div style={{ fontSize: 'var(--vdbus-font-size-xl)', fontWeight: 700, color: 'var(--vdbus-color-text-primary)' }}>
            {summary?.totalTripsCompleted ?? 0} chuyến xe
          </div>
          <div style={{ fontSize: 'var(--vdbus-font-size-xs)', color: 'var(--vdbus-color-text-secondary)', marginTop: 'var(--vdbus-space-1)' }}>
            Tổng cự ly: {(summary?.totalDistanceKm ?? 0).toLocaleString()} km
          </div>
        </div>
      </div>

      {/* Cost Breakdown Details */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(4, 1fr)',
          gap: 'var(--vdbus-space-2)',
          backgroundColor: 'var(--vdbus-color-bg-subtle)',
          borderRadius: 'var(--vdbus-radius-base)',
          padding: 'var(--vdbus-space-3)',
          border: '1px solid var(--vdbus-color-border-subtle)',
        }}
      >
        <div>
          <span style={{ fontSize: 'var(--vdbus-font-size-xs)', color: 'var(--vdbus-color-text-muted)' }}>Nhiên liệu:</span>
          <div style={{ fontSize: 'var(--vdbus-font-size-sm)', fontWeight: 600 }}>{formatVnd(summary?.fuelCostVnd ?? 0)}</div>
        </div>
        <div>
          <span style={{ fontSize: 'var(--vdbus-font-size-xs)', color: 'var(--vdbus-color-text-muted)' }}>Phí trạm BOT (VETC):</span>
          <div style={{ fontSize: 'var(--vdbus-font-size-sm)', fontWeight: 600 }}>{formatVnd(summary?.tollCostVnd ?? 0)}</div>
        </div>
        <div>
          <span style={{ fontSize: 'var(--vdbus-font-size-xs)', color: 'var(--vdbus-color-text-muted)' }}>Lương chuyến tài xế:</span>
          <div style={{ fontSize: 'var(--vdbus-font-size-sm)', fontWeight: 600 }}>{formatVnd(summary?.driverWageCostVnd ?? 0)}</div>
        </div>
        <div>
          <span style={{ fontSize: 'var(--vdbus-font-size-xs)', color: 'var(--vdbus-color-text-muted)' }}>Bảo dưỡng định kỳ:</span>
          <div style={{ fontSize: 'var(--vdbus-font-size-sm)', fontWeight: 600 }}>{formatVnd(summary?.maintenanceCostVnd ?? 0)}</div>
        </div>
      </div>

      {/* Dimension Switcher Tabs */}
      <div style={{ display: 'flex', gap: 'var(--vdbus-space-2)', borderBottom: '1px solid var(--vdbus-color-border-subtle)', paddingBottom: 'var(--vdbus-space-2)', flexWrap: 'wrap' }}>
        <button
          onClick={() => setActiveDimension('vehicle')}
          style={{
            padding: 'var(--vdbus-space-2) var(--vdbus-space-4)',
            borderRadius: 'var(--vdbus-radius-base)',
            border: 'none',
            cursor: 'pointer',
            backgroundColor: activeDimension === 'vehicle' ? 'var(--vdbus-color-primary)' : 'transparent',
            color: activeDimension === 'vehicle' ? 'var(--vdbus-color-bg-canvas)' : 'var(--vdbus-color-text-secondary)',
            fontWeight: 600,
            fontSize: 'var(--vdbus-font-size-sm)',
          }}
        >
          Theo Phương tiện ({dimensionCounts.vehicle})
        </button>
        <button
          onClick={() => setActiveDimension('trip')}
          style={{
            padding: 'var(--vdbus-space-2) var(--vdbus-space-4)',
            borderRadius: 'var(--vdbus-radius-base)',
            border: 'none',
            cursor: 'pointer',
            backgroundColor: activeDimension === 'trip' ? 'var(--vdbus-color-primary)' : 'transparent',
            color: activeDimension === 'trip' ? 'var(--vdbus-color-bg-canvas)' : 'var(--vdbus-color-text-secondary)',
            fontWeight: 600,
            fontSize: 'var(--vdbus-font-size-sm)',
          }}
        >
          Theo Chuyến xe ({dimensionCounts.trip})
        </button>
        <button
          onClick={() => setActiveDimension('customer')}
          style={{
            padding: 'var(--vdbus-space-2) var(--vdbus-space-4)',
            borderRadius: 'var(--vdbus-radius-base)',
            border: 'none',
            cursor: 'pointer',
            backgroundColor: activeDimension === 'customer' ? 'var(--vdbus-color-primary)' : 'transparent',
            color: activeDimension === 'customer' ? 'var(--vdbus-color-bg-canvas)' : 'var(--vdbus-color-text-secondary)',
            fontWeight: 600,
            fontSize: 'var(--vdbus-font-size-sm)',
          }}
        >
          Theo Khách hàng ({dimensionCounts.customer})
        </button>
        <button
          onClick={() => setActiveDimension('route')}
          style={{
            padding: 'var(--vdbus-space-2) var(--vdbus-space-4)',
            borderRadius: 'var(--vdbus-radius-base)',
            border: 'none',
            cursor: 'pointer',
            backgroundColor: activeDimension === 'route' ? 'var(--vdbus-color-primary)' : 'transparent',
            color: activeDimension === 'route' ? 'var(--vdbus-color-bg-canvas)' : 'var(--vdbus-color-text-secondary)',
            fontWeight: 600,
            fontSize: 'var(--vdbus-font-size-sm)',
          }}
        >
          Theo Tuyến đường ({dimensionCounts.route})
        </button>
      </div>

      {/* Dimension Table Rendering */}
      <div
        style={{
          backgroundColor: 'var(--vdbus-color-bg-surface)',
          border: '1px solid var(--vdbus-color-border-subtle)',
          borderRadius: 'var(--vdbus-radius-base)',
          overflowX: 'auto',
        }}
      >
        {activeDimension === 'vehicle' && (
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: 'var(--vdbus-font-size-sm)' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--vdbus-color-border-default)', backgroundColor: 'var(--vdbus-color-bg-subtle)' }}>
                <th style={{ padding: 'var(--vdbus-space-3)' }}>Biển số</th>
                <th style={{ padding: 'var(--vdbus-space-3)' }}>Dòng xe</th>
                <th style={{ padding: 'var(--vdbus-space-3)', textAlign: 'right' }}>Số chuyến</th>
                <th style={{ padding: 'var(--vdbus-space-3)', textAlign: 'right' }}>Quãng đường</th>
                <th style={{ padding: 'var(--vdbus-space-3)', textAlign: 'right' }}>Doanh thu</th>
                <th style={{ padding: 'var(--vdbus-space-3)', textAlign: 'right' }}>Nhiên liệu</th>
                <th style={{ padding: 'var(--vdbus-space-3)', textAlign: 'right' }}>Phí BOT</th>
                <th style={{ padding: 'var(--vdbus-space-3)', textAlign: 'right' }}>Lương TX</th>
                <th style={{ padding: 'var(--vdbus-space-3)', textAlign: 'right' }}>Bảo dưỡng</th>
                <th style={{ padding: 'var(--vdbus-space-3)', textAlign: 'right' }}>Tổng chi</th>
                <th style={{ padding: 'var(--vdbus-space-3)', textAlign: 'right' }}>Lợi nhuận ròng</th>
                <th style={{ padding: 'var(--vdbus-space-3)', textAlign: 'center' }}>Biên lãi</th>
              </tr>
            </thead>
            <tbody>
              {filteredVehicles.map(v => (
                <tr key={v.vehicleId} style={{ borderBottom: '1px solid var(--vdbus-color-border-subtle)' }}>
                  <td style={{ padding: 'var(--vdbus-space-3)', fontWeight: 600 }}>{v.licensePlate}</td>
                  <td style={{ padding: 'var(--vdbus-space-3)', color: 'var(--vdbus-color-text-secondary)' }}>{v.makeModel}</td>
                  <td style={{ padding: 'var(--vdbus-space-3)', textAlign: 'right' }}>{v.tripCount}</td>
                  <td style={{ padding: 'var(--vdbus-space-3)', textAlign: 'right' }}>{v.totalDistanceKm.toLocaleString()} km</td>
                  <td style={{ padding: 'var(--vdbus-space-3)', textAlign: 'right', fontWeight: 600 }}>{formatVnd(v.revenueVnd)}</td>
                  <td style={{ padding: 'var(--vdbus-space-3)', textAlign: 'right' }}>{formatVnd(v.fuelCostVnd)}</td>
                  <td style={{ padding: 'var(--vdbus-space-3)', textAlign: 'right' }}>{formatVnd(v.tollCostVnd)}</td>
                  <td style={{ padding: 'var(--vdbus-space-3)', textAlign: 'right' }}>{formatVnd(v.driverWageVnd)}</td>
                  <td style={{ padding: 'var(--vdbus-space-3)', textAlign: 'right' }}>{formatVnd(v.maintenanceCostVnd)}</td>
                  <td style={{ padding: 'var(--vdbus-space-3)', textAlign: 'right', color: 'var(--vdbus-color-error-text)' }}>{formatVnd(v.totalCostVnd)}</td>
                  <td style={{ padding: 'var(--vdbus-space-3)', textAlign: 'right', fontWeight: 700, color: 'var(--vdbus-color-success-text)' }}>
                    {formatVnd(v.netProfitVnd)}
                  </td>
                  <td style={{ padding: 'var(--vdbus-space-3)', textAlign: 'center' }}>
                    <Badge variant={v.marginPercentage >= 30 ? 'success' : 'neutral'}>
                      {v.marginPercentage}%
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {activeDimension === 'trip' && (
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: 'var(--vdbus-font-size-sm)' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--vdbus-color-border-default)', backgroundColor: 'var(--vdbus-color-bg-subtle)' }}>
                <th style={{ padding: 'var(--vdbus-space-3)' }}>Mã chuyến</th>
                <th style={{ padding: 'var(--vdbus-space-3)' }}>Biển số</th>
                <th style={{ padding: 'var(--vdbus-space-3)' }}>Tài xế</th>
                <th style={{ padding: 'var(--vdbus-space-3)', textAlign: 'right' }}>Quãng đường</th>
                <th style={{ padding: 'var(--vdbus-space-3)', textAlign: 'right' }}>Doanh thu</th>
                <th style={{ padding: 'var(--vdbus-space-3)', textAlign: 'right' }}>Nhiên liệu</th>
                <th style={{ padding: 'var(--vdbus-space-3)', textAlign: 'right' }}>Phí BOT</th>
                <th style={{ padding: 'var(--vdbus-space-3)', textAlign: 'right' }}>Lương chuyến</th>
                <th style={{ padding: 'var(--vdbus-space-3)', textAlign: 'right' }}>Tổng chi</th>
                <th style={{ padding: 'var(--vdbus-space-3)', textAlign: 'right' }}>Lợi nhuận</th>
                <th style={{ padding: 'var(--vdbus-space-3)', textAlign: 'center' }}>Biên lãi</th>
              </tr>
            </thead>
            <tbody>
              {filteredTrips.map(t => (
                <tr key={t.tripId} style={{ borderBottom: '1px solid var(--vdbus-color-border-subtle)' }}>
                  <td style={{ padding: 'var(--vdbus-space-3)', fontWeight: 600 }}>{t.tripCode}</td>
                  <td style={{ padding: 'var(--vdbus-space-3)' }}>{t.vehiclePlate}</td>
                  <td style={{ padding: 'var(--vdbus-space-3)', color: 'var(--vdbus-color-text-secondary)' }}>{t.driverName}</td>
                  <td style={{ padding: 'var(--vdbus-space-3)', textAlign: 'right' }}>{t.distanceKm.toLocaleString()} km</td>
                  <td style={{ padding: 'var(--vdbus-space-3)', textAlign: 'right', fontWeight: 600 }}>{formatVnd(t.revenueVnd)}</td>
                  <td style={{ padding: 'var(--vdbus-space-3)', textAlign: 'right' }}>{formatVnd(t.fuelCostVnd)}</td>
                  <td style={{ padding: 'var(--vdbus-space-3)', textAlign: 'right' }}>{formatVnd(t.tollCostVnd)}</td>
                  <td style={{ padding: 'var(--vdbus-space-3)', textAlign: 'right' }}>{formatVnd(t.driverWageVnd)}</td>
                  <td style={{ padding: 'var(--vdbus-space-3)', textAlign: 'right', color: 'var(--vdbus-color-error-text)' }}>{formatVnd(t.totalCostVnd)}</td>
                  <td style={{ padding: 'var(--vdbus-space-3)', textAlign: 'right', fontWeight: 700, color: 'var(--vdbus-color-success-text)' }}>
                    {formatVnd(t.netProfitVnd)}
                  </td>
                  <td style={{ padding: 'var(--vdbus-space-3)', textAlign: 'center' }}>
                    <Badge variant={t.marginPercentage >= 35 ? 'success' : 'neutral'}>
                      {t.marginPercentage}%
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {activeDimension === 'customer' && (
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: 'var(--vdbus-font-size-sm)' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--vdbus-color-border-default)', backgroundColor: 'var(--vdbus-color-bg-subtle)' }}>
                <th style={{ padding: 'var(--vdbus-space-3)' }}>Mã KH</th>
                <th style={{ padding: 'var(--vdbus-space-3)' }}>Tên Khách hàng</th>
                <th style={{ padding: 'var(--vdbus-space-3)', textAlign: 'right' }}>Số đơn hàng</th>
                <th style={{ padding: 'var(--vdbus-space-3)', textAlign: 'right' }}>Tổng Doanh thu</th>
                <th style={{ padding: 'var(--vdbus-space-3)', textAlign: 'right' }}>Chi phí phân bổ</th>
                <th style={{ padding: 'var(--vdbus-space-3)', textAlign: 'right' }}>Lợi nhuận gộp</th>
                <th style={{ padding: 'var(--vdbus-space-3)', textAlign: 'center' }}>Tỷ suất lợi nhuận</th>
              </tr>
            </thead>
            <tbody>
              {filteredCustomers.map(c => (
                <tr key={c.customerId} style={{ borderBottom: '1px solid var(--vdbus-color-border-subtle)' }}>
                  <td style={{ padding: 'var(--vdbus-space-3)', fontWeight: 600 }}>{c.customerCode}</td>
                  <td style={{ padding: 'var(--vdbus-space-3)' }}>{c.customerName}</td>
                  <td style={{ padding: 'var(--vdbus-space-3)', textAlign: 'right' }}>{c.totalOrders} đơn</td>
                  <td style={{ padding: 'var(--vdbus-space-3)', textAlign: 'right', fontWeight: 600 }}>{formatVnd(c.totalRevenueVnd)}</td>
                  <td style={{ padding: 'var(--vdbus-space-3)', textAlign: 'right', color: 'var(--vdbus-color-error-text)' }}>{formatVnd(c.estimatedDirectCostVnd)}</td>
                  <td style={{ padding: 'var(--vdbus-space-3)', textAlign: 'right', fontWeight: 700, color: 'var(--vdbus-color-success-text)' }}>
                    {formatVnd(c.netProfitVnd)}
                  </td>
                  <td style={{ padding: 'var(--vdbus-space-3)', textAlign: 'center' }}>
                    <Badge variant={c.marginPercentage >= 30 ? 'success' : 'neutral'}>
                      {c.marginPercentage}%
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {activeDimension === 'route' && (
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: 'var(--vdbus-font-size-sm)' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--vdbus-color-border-default)', backgroundColor: 'var(--vdbus-color-bg-subtle)' }}>
                <th style={{ padding: 'var(--vdbus-space-3)' }}>Tuyến vận tải</th>
                <th style={{ padding: 'var(--vdbus-space-3)', textAlign: 'right' }}>Số chuyến</th>
                <th style={{ padding: 'var(--vdbus-space-3)', textAlign: 'right' }}>Tổng quãng đường</th>
                <th style={{ padding: 'var(--vdbus-space-3)', textAlign: 'right' }}>Tổng Doanh thu</th>
                <th style={{ padding: 'var(--vdbus-space-3)', textAlign: 'right' }}>Tổng chi phí</th>
                <th style={{ padding: 'var(--vdbus-space-3)', textAlign: 'right' }}>Lợi nhuận gộp tuyến</th>
                <th style={{ padding: 'var(--vdbus-space-3)', textAlign: 'center' }}>Biên lãi</th>
              </tr>
            </thead>
            <tbody>
              {filteredRoutes.map(r => (
                <tr key={r.routeName} style={{ borderBottom: '1px solid var(--vdbus-color-border-subtle)' }}>
                  <td style={{ padding: 'var(--vdbus-space-3)', fontWeight: 600 }}>{r.routeName}</td>
                  <td style={{ padding: 'var(--vdbus-space-3)', textAlign: 'right' }}>{r.totalTrips}</td>
                  <td style={{ padding: 'var(--vdbus-space-3)', textAlign: 'right' }}>{r.totalDistanceKm.toLocaleString()} km</td>
                  <td style={{ padding: 'var(--vdbus-space-3)', textAlign: 'right', fontWeight: 600 }}>{formatVnd(r.revenueVnd)}</td>
                  <td style={{ padding: 'var(--vdbus-space-3)', textAlign: 'right', color: 'var(--vdbus-color-error-text)' }}>{formatVnd(r.totalCostVnd)}</td>
                  <td style={{ padding: 'var(--vdbus-space-3)', textAlign: 'right', fontWeight: 700, color: 'var(--vdbus-color-success-text)' }}>
                    {formatVnd(r.netProfitVnd)}
                  </td>
                  <td style={{ padding: 'var(--vdbus-space-3)', textAlign: 'center' }}>
                    <Badge variant={r.marginPercentage >= 30 ? 'success' : 'neutral'}>
                      {r.marginPercentage}%
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {hasNoData && (
          <div style={{ padding: 'var(--vdbus-space-8)', textAlign: 'center', color: 'var(--vdbus-color-text-muted)' }}>
            Không có dữ liệu P&L trong kỳ đã chọn.
          </div>
        )}
      </div>

      <Banner variant="info" title="Chính sách đối soát và phân bổ chi phí chuẩn xác">
        Dữ liệu chi phí nhiên liệu được lấy từ hóa đơn cây xăng và cảm biến bình dầu; phí trạm đối soát tự động từ VETC; lương tài xế tính theo đơn giá định mức lộ trình vận tải.
      </Banner>
    </div>
  );
};
