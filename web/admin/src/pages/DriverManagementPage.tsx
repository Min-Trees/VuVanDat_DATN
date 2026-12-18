import React, { useEffect, useState } from 'react';
import {
  PageHeader,
  Button,
  DataTable,
  Column,
  Badge,
  Banner,
  Modal,
  FormField,
  Input,
  Select,
  Tabs,
  IconPlus,
  IconRefresh,
  useToast,
} from '@vdbus/design-system';
import { useI18n } from '../i18n/i18nContext';
import {
  driverManagementService,
  type DriverShift,
  type DriverAttendance,
  type DriverPayroll,
  type DriverAdvance,
  type DriverKpi,
  type DriverViolation,
  type DriverRanking,
} from '../services/apiService.modules';
import { useDataTable } from '../hooks/useDataTable';
import { driversService, type Driver } from '../services/apiService';
import '../styles/Page.scss';

const ATTENDANCE_STATUS: Record<number, { label: string; variant: 'neutral' | 'info' | 'success' | 'warning' | 'error' }> = {
  1: { label: 'Chưa chấm công', variant: 'neutral' },
  2: { label: 'Đang làm', variant: 'info' },
  3: { label: 'Đủ giờ', variant: 'success' },
  4: { label: 'Thiếu giờ', variant: 'warning' },
  5: { label: 'Vắng mặt', variant: 'error' },
};

const PAYROLL_STATUS: Record<number, { label: string; variant: 'neutral' | 'info' | 'success' | 'warning' | 'error' }> = {
  1: { label: 'Nháp', variant: 'neutral' },
  2: { label: 'Chờ duyệt', variant: 'warning' },
  3: { label: 'Đã duyệt', variant: 'success' },
  4: { label: 'Đã trả', variant: 'success' },
  5: { label: 'Từ chối', variant: 'error' },
};

const ADVANCE_STATUS: Record<number, { label: string; variant: 'neutral' | 'info' | 'success' | 'warning' | 'error' }> = {
  1: { label: 'Yêu cầu', variant: 'warning' },
  2: { label: 'Đã duyệt', variant: 'info' },
  3: { label: 'Đã chi', variant: 'success' },
  4: { label: 'Đã quyết toán', variant: 'success' },
  5: { label: 'Từ chối', variant: 'error' },
};

const VIOLATION_STATUS: Record<number, { label: string; variant: 'neutral' | 'info' | 'success' | 'warning' | 'error' }> = {
  1: { label: 'Ghi nhận', variant: 'neutral' },
  2: { label: 'Đang xử lý', variant: 'warning' },
  3: { label: 'Đã xử lý', variant: 'success' },
  4: { label: 'Không xác nhận', variant: 'error' },
};

export const DriverManagementPage: React.FC = () => {
  const { t, formatNumber, formatCurrencyVnd, formatDate } = useI18n();
  const { addToast } = useToast();
  const [activeTab, setActiveTab] = useState('shifts');

  const [shifts, setShifts] = useState<DriverShift[]>([]);
  const [attendance, setAttendance] = useState<DriverAttendance[]>([]);
  const [payrolls, setPayrolls] = useState<DriverPayroll[]>([]);
  const [advances, setAdvances] = useState<DriverAdvance[]>([]);
  const [kpis, setKpis] = useState<DriverKpi[]>([]);
  const [violations, setViolations] = useState<DriverViolation[]>([]);
  const [rankings, setRankings] = useState<DriverRanking[]>([]);
  const [drivers, setDrivers] = useState<Driver[]>([]);

  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // Form state - tạo ca làm việc
  const [formDriverId, setFormDriverId] = useState('');
  const [formDriverName, setFormDriverName] = useState('');
  const [formShiftType, setFormShiftType] = useState('Morning');
  const [formShiftStart, setFormShiftStart] = useState('');
  const [formShiftEnd, setFormShiftEnd] = useState('');
  const [formPlannedHours, setFormPlannedHours] = useState('8');

  const shiftTable = useDataTable<DriverShift>({ initialData: shifts, initialPageSize: 10 });
  const attendanceTable = useDataTable<DriverAttendance>({ initialData: attendance, initialPageSize: 10 });
  const payrollTable = useDataTable<DriverPayroll>({ initialData: payrolls, initialPageSize: 10 });
  const advanceTable = useDataTable<DriverAdvance>({ initialData: advances, initialPageSize: 10 });
  const kpiTable = useDataTable<DriverKpi>({ initialData: kpis, initialPageSize: 10 });
  const violationTable = useDataTable<DriverViolation>({ initialData: violations, initialPageSize: 10 });
  const rankingTable = useDataTable<DriverRanking>({ initialData: rankings, initialPageSize: 10 });

  const fetchAll = async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const [sh, at, pr, ad, kp, vi, rk, dr] = await Promise.all([
        driverManagementService.getShifts(),
        driverManagementService.getAttendance(),
        driverManagementService.getPayrolls(),
        driverManagementService.getAdvances(),
        driverManagementService.getKpis(),
        driverManagementService.getViolations(),
        driverManagementService.getRankings(),
        driversService.getDrivers().catch(() => []),
      ]);
      setShifts(sh);
      setAttendance(at);
      setPayrolls(pr);
      setAdvances(ad);
      setKpis(kp);
      setViolations(vi);
      setRankings(rk);
      setDrivers(dr);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Không thể tải dữ liệu tài xế.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const resetForm = () => {
    setFormDriverId('');
    setFormDriverName('');
    setFormShiftType('Morning');
    setFormShiftStart('');
    setFormShiftEnd('');
    setFormPlannedHours('8');
  };

  const handleCreateShift = async () => {
    if (!formDriverName.trim() || !formShiftStart || !formShiftEnd) {
      addToast(t('common.required'), 'error');
      return;
    }
    setIsSaving(true);
    try {
      const matched = drivers.find(
        (d) => d.id === formDriverId || d.fullName.toLowerCase() === formDriverName.trim().toLowerCase()
      ) ?? drivers[0];
      if (!matched) {
        addToast('Không tìm thấy tài xế hợp lệ để phân ca.', 'error');
        setIsSaving(false);
        return;
      }
      await driverManagementService.createShift({
        driverId: formDriverId || matched.id,
        driverName: formDriverName.trim() || matched.fullName,
        shiftStartUtc: new Date(formShiftStart).toISOString(),
        shiftEndUtc: new Date(formShiftEnd).toISOString(),
        shiftType: formShiftType,
        status: 'Scheduled',
        plannedHours: Number(formPlannedHours || 0),
      });
      addToast(t('driver.shiftCreated'), 'success');
      setIsModalOpen(false);
      resetForm();
      await fetchAll();
    } catch (err) {
      addToast(err instanceof Error ? err.message : t('app.error'), 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleCheckIn = async (driverId: string) => {
    try {
      await driverManagementService.checkIn(driverId);
      addToast(t('driver.checkedIn'), 'success');
      await fetchAll();
    } catch (err) {
      addToast(err instanceof Error ? err.message : t('app.error'), 'error');
    }
  };

  const handleCalculatePayroll = async () => {
    try {
      const targetDriver = drivers[0];
      if (!targetDriver) {
        addToast('Chưa có dữ liệu tài xế để tính lương.', 'warning');
        return;
      }
      await driverManagementService.calculatePayroll({
        driverId: targetDriver.id,
        driverName: targetDriver.fullName,
        periodStartUtc: new Date(Date.now() - 30 * 86400000).toISOString(),
        periodEndUtc: new Date().toISOString(),
      });
      addToast(t('driver.payrollCalculated'), 'success');
      await fetchAll();
    } catch (err) {
      addToast(err instanceof Error ? err.message : t('app.error'), 'error');
    }
  };

  const handleCreateAdvance = async () => {
    try {
      const targetDriver = drivers[0];
      if (!targetDriver) {
        addToast('Chưa có dữ liệu tài xế để tạo tạm ứng.', 'warning');
        return;
      }
      await driverManagementService.createAdvance({
        driverId: targetDriver.id,
        driverName: targetDriver.fullName,
        amountVnd: 1000000,
        status: 1,
        purpose: t('driver.advancePurpose'),
      });
      addToast(t('driver.advanceCreated'), 'success');
      await fetchAll();
    } catch (err) {
      addToast(err instanceof Error ? err.message : t('app.error'), 'error');
    }
  };

  const handleRecalculateRankings = async () => {
    try {
      const list = await driverManagementService.recalculateRankings(
        new Date(Date.now() - 30 * 86400000).toISOString()
      );
      addToast(`${t('driver.rankingsUpdated')}: ${list.length}`, 'success');
      await fetchAll();
    } catch (err) {
      addToast(err instanceof Error ? err.message : t('app.error'), 'error');
    }
  };

  const shiftColumns: Column<DriverShift>[] = [
    { key: 'driverName', header: t('driver.driverName'), width: 170, sortable: true },
    { key: 'shiftType', header: t('driver.shiftType'), width: 130 },
    {
      key: 'shiftStartUtc',
      header: t('driver.shiftStart'),
      width: 150,
      sortable: true,
      render: (val: string) => formatDate(val),
    },
    {
      key: 'shiftEndUtc',
      header: t('driver.shiftEnd'),
      width: 150,
      render: (val: string) => formatDate(val),
    },
    {
      key: 'plannedHours',
      header: t('driver.plannedHours'),
      isNumeric: true,
      width: 130,
      render: (val: number) => `${formatNumber(val)}h`,
    },
    {
      key: 'actualHours',
      header: t('driver.actualHours'),
      isNumeric: true,
      width: 120,
      render: (val: number) => `${formatNumber(val)}h`,
    },
    { key: 'vehicleLicensePlate', header: t('driver.vehicle'), width: 140 },
    { key: 'status', header: t('common.status'), width: 120 },
  ];

  const attendanceColumns: Column<DriverAttendance>[] = [
    { key: 'driverName', header: t('driver.driverName'), width: 170, sortable: true },
    {
      key: 'workDate',
      header: t('driver.workDate'),
      width: 130,
      sortable: true,
      render: (val: string) => formatDate(val),
    },
    {
      key: 'status',
      header: t('common.status'),
      width: 140,
      render: (val: number) => {
        const cfg = ATTENDANCE_STATUS[val] ?? { label: 'N/A', variant: 'neutral' as const };
        return <Badge variant={cfg.variant}>{cfg.label}</Badge>;
      },
    },
    {
      key: 'checkInAtUtc',
      header: t('driver.checkIn'),
      width: 140,
      render: (val: string | null) => (val ? formatDate(val) : '-'),
    },
    {
      key: 'checkOutAtUtc',
      header: t('driver.checkOut'),
      width: 140,
      render: (val: string | null) => (val ? formatDate(val) : '-'),
    },
    {
      key: 'workedHours',
      header: t('driver.workedHours'),
      isNumeric: true,
      width: 130,
      render: (val: number) => `${formatNumber(val)}h`,
    },
    {
      key: 'drivenKm',
      header: t('driver.drivenKm'),
      isNumeric: true,
      sortable: true,
      width: 130,
      render: (val: number) => `${formatNumber(val)} km`,
    },
    {
      key: 'overtimeMinutes',
      header: t('driver.overtime'),
      isNumeric: true,
      width: 120,
      render: (val: number) => `${formatNumber(val)} ph`,
    },
    {
      key: 'actions',
      header: '',
      width: 130,
      render: (_val: unknown, row: DriverAttendance) => (
        <Button
          variant="outline"
          size="sm"
          disabled={row.checkInAtUtc != null}
          onClick={() => void handleCheckIn(row.driverId)}
        >
          {row.checkInAtUtc != null ? t('driver.checkedIn') : t('driver.checkIn')}
        </Button>
      ),
    },
  ];

  const payrollColumns: Column<DriverPayroll>[] = [
    { key: 'driverName', header: t('driver.driverName'), width: 170, sortable: true },
    {
      key: 'status',
      header: t('common.status'),
      width: 130,
      render: (val: number) => {
        const cfg = PAYROLL_STATUS[val] ?? { label: 'N/A', variant: 'neutral' as const };
        return <Badge variant={cfg.variant}>{cfg.label}</Badge>;
      },
    },
    {
      key: 'tripCount',
      header: t('driver.tripCount'),
      isNumeric: true,
      width: 110,
      render: (val: number) => formatNumber(val),
    },
    {
      key: 'totalDistanceKm',
      header: t('driver.totalDistance'),
      isNumeric: true,
      sortable: true,
      width: 140,
      render: (val: number) => `${formatNumber(val)} km`,
    },
    {
      key: 'grossPayVnd',
      header: t('driver.grossPay'),
      isNumeric: true,
      sortable: true,
      width: 150,
      render: (val: number) => formatCurrencyVnd(val),
    },
    {
      key: 'deductionAmountVnd',
      header: t('driver.deduction'),
      isNumeric: true,
      width: 140,
      render: (val: number) => formatCurrencyVnd(val),
    },
    {
      key: 'netPayVnd',
      header: t('driver.netPay'),
      isNumeric: true,
      sortable: true,
      width: 160,
      render: (val: number) => <strong>{formatCurrencyVnd(val)}</strong>,
    },
    {
      key: 'advanceDeductionVnd',
      header: t('driver.advanceDeduction'),
      isNumeric: true,
      width: 160,
      render: (val: number) => formatCurrencyVnd(val),
    },
  ];

  const advanceColumns: Column<DriverAdvance>[] = [
    { key: 'driverName', header: t('driver.driverName'), width: 170, sortable: true },
    {
      key: 'amountVnd',
      header: t('driver.amount'),
      isNumeric: true,
      sortable: true,
      width: 150,
      render: (val: number) => formatCurrencyVnd(val),
    },
    {
      key: 'status',
      header: t('common.status'),
      width: 140,
      render: (val: number) => {
        const cfg = ADVANCE_STATUS[val] ?? { label: 'N/A', variant: 'neutral' as const };
        return <Badge variant={cfg.variant}>{cfg.label}</Badge>;
      },
    },
    { key: 'purpose', header: t('driver.purpose'), width: 220 },
    {
      key: 'settledAmountVnd',
      header: t('driver.settledAmount'),
      isNumeric: true,
      width: 150,
      render: (val: number) => formatCurrencyVnd(val),
    },
    {
      key: 'requestedAtUtc',
      header: t('driver.requestedAt'),
      width: 150,
      sortable: true,
      render: (val: string | null) => (val ? formatDate(val) : '-'),
    },
    {
      key: 'disbursedAtUtc',
      header: t('driver.disbursedAt'),
      width: 150,
      render: (val: string | null) => (val ? formatDate(val) : '-'),
    },
  ];

  const kpiColumns: Column<DriverKpi>[] = [
    { key: 'driverName', header: t('driver.driverName'), width: 170, sortable: true },
    {
      key: 'overallScore',
      header: t('driver.overallScore'),
      isNumeric: true,
      sortable: true,
      width: 140,
      render: (val: number) => `${formatNumber(val, 1)}`,
    },
    {
      key: 'onTimeRatePercent',
      header: t('driver.onTimeRate'),
      isNumeric: true,
      sortable: true,
      width: 130,
      render: (val: number) => `${formatNumber(val, 1)}%`,
    },
    {
      key: 'safetyScore',
      header: t('driver.safetyScore'),
      isNumeric: true,
      sortable: true,
      width: 130,
      render: (val: number) => formatNumber(val, 1),
    },
    {
      key: 'fuelEfficiencyScore',
      header: t('driver.fuelScore'),
      isNumeric: true,
      width: 140,
      render: (val: number) => formatNumber(val, 1),
    },
    {
      key: 'complianceScore',
      header: t('driver.complianceScore'),
      isNumeric: true,
      width: 150,
      render: (val: number) => formatNumber(val, 1),
    },
    {
      key: 'totalTrips',
      header: t('driver.tripCount'),
      isNumeric: true,
      width: 110,
      render: (val: number) => formatNumber(val),
    },
    {
      key: 'violationCount',
      header: t('driver.violationCount'),
      isNumeric: true,
      width: 140,
      render: (val: number) => formatNumber(val),
    },
    {
      key: 'incentiveAmountVnd',
      header: t('driver.incentive'),
      isNumeric: true,
      sortable: true,
      width: 150,
      render: (val: number) => formatCurrencyVnd(val),
    },
  ];

  const violationColumns: Column<DriverViolation>[] = [
    { key: 'driverName', header: t('driver.driverName'), width: 170, sortable: true },
    {
      key: 'type',
      header: t('driver.violationType'),
      width: 140,
      render: (val: number) => formatNumber(val),
    },
    {
      key: 'status',
      header: t('common.status'),
      width: 140,
      render: (val: number) => {
        const cfg = VIOLATION_STATUS[val] ?? { label: 'N/A', variant: 'neutral' as const };
        return <Badge variant={cfg.variant}>{cfg.label}</Badge>;
      },
    },
    {
      key: 'occurredAtUtc',
      header: t('driver.occurredAt'),
      width: 150,
      sortable: true,
      render: (val: string) => formatDate(val),
    },
    {
      key: 'fineAmountVnd',
      header: t('driver.fine'),
      isNumeric: true,
      sortable: true,
      width: 140,
      render: (val: number) => formatCurrencyVnd(val),
    },
    {
      key: 'points',
      header: t('driver.points'),
      isNumeric: true,
      width: 100,
      render: (val: number) => formatNumber(val),
    },
    { key: 'description', header: t('common.description'), width: 240 },
  ];

  const rankingColumns: Column<DriverRanking>[] = [
    {
      key: 'rankPosition',
      header: t('driver.rank'),
      isNumeric: true,
      sortable: true,
      width: 100,
      render: (val: number) => `#${val}`,
    },
    { key: 'driverName', header: t('driver.driverName'), width: 170, sortable: true },
    {
      key: 'totalScore',
      header: t('driver.totalScore'),
      isNumeric: true,
      sortable: true,
      width: 140,
      render: (val: number) => formatNumber(val, 1),
    },
    {
      key: 'onTimeRatePercent',
      header: t('driver.onTimeRate'),
      isNumeric: true,
      width: 130,
      render: (val: number) => `${formatNumber(val, 1)}%`,
    },
    {
      key: 'safetyScore',
      header: t('driver.safetyScore'),
      isNumeric: true,
      width: 130,
      render: (val: number) => formatNumber(val, 1),
    },
    {
      key: 'customerRatingScore',
      header: t('driver.customerRating'),
      isNumeric: true,
      width: 160,
      render: (val: number) => formatNumber(val, 1),
    },
    {
      key: 'totalTrips',
      header: t('driver.tripCount'),
      isNumeric: true,
      width: 110,
      render: (val: number) => formatNumber(val),
    },
    { key: 'rewardDescription', header: t('driver.reward'), width: 200 },
  ];

  const tabs = [
    { id: 'shifts', label: t('driver.tab.shifts'), count: shifts.length },
    { id: 'attendance', label: t('driver.tab.attendance'), count: attendance.length },
    { id: 'payrolls', label: t('driver.tab.payrolls'), count: payrolls.length },
    { id: 'advances', label: t('driver.tab.advances'), count: advances.length },
    { id: 'kpis', label: t('driver.tab.kpis'), count: kpis.length },
    { id: 'violations', label: t('driver.tab.violations'), count: violations.length },
    { id: 'rankings', label: t('driver.tab.rankings'), count: rankings.length },
  ];

  const renderTable = () => {
    const common = {
      isLoading,
      isError: Boolean(loadError),
      errorMessage: loadError ?? undefined,
      onRetry: fetchAll,
    };

    switch (activeTab) {
      case 'attendance':
        return (
          <DataTable
            data={attendanceTable.items}
            columns={attendanceColumns}
            rowKey={(r) => r.id}
            {...common}
            sortColumn={attendanceTable.sortColumn}
            sortDirection={attendanceTable.sortDirection}
            onSort={attendanceTable.toggleSort}
            emptyText={t('driver.noAttendance')}
            csvFileName={`vdbus-cham-cong-${new Date().toISOString().slice(0, 10)}.csv`}
            pagination={{
              pageIndex: attendanceTable.pageIndex,
              pageSize: attendanceTable.pageSize,
              totalItems: attendanceTable.totalItems,
              onPageChange: attendanceTable.setPageIndex,
              onPageSizeChange: attendanceTable.setPageSize,
            }}
          />
        );
      case 'payrolls':
        return (
          <DataTable
            data={payrollTable.items}
            columns={payrollColumns}
            rowKey={(r) => r.id}
            {...common}
            sortColumn={payrollTable.sortColumn}
            sortDirection={payrollTable.sortDirection}
            onSort={payrollTable.toggleSort}
            emptyText={t('driver.noPayroll')}
            csvFileName={`vdbus-luong-${new Date().toISOString().slice(0, 10)}.csv`}
            pagination={{
              pageIndex: payrollTable.pageIndex,
              pageSize: payrollTable.pageSize,
              totalItems: payrollTable.totalItems,
              onPageChange: payrollTable.setPageIndex,
              onPageSizeChange: payrollTable.setPageSize,
            }}
          />
        );
      case 'advances':
        return (
          <DataTable
            data={advanceTable.items}
            columns={advanceColumns}
            rowKey={(r) => r.id}
            {...common}
            sortColumn={advanceTable.sortColumn}
            sortDirection={advanceTable.sortDirection}
            onSort={advanceTable.toggleSort}
            emptyText={t('driver.noAdvance')}
            csvFileName={`vdbus-tam-ung-${new Date().toISOString().slice(0, 10)}.csv`}
            pagination={{
              pageIndex: advanceTable.pageIndex,
              pageSize: advanceTable.pageSize,
              totalItems: advanceTable.totalItems,
              onPageChange: advanceTable.setPageIndex,
              onPageSizeChange: advanceTable.setPageSize,
            }}
          />
        );
      case 'kpis':
        return (
          <DataTable
            data={kpiTable.items}
            columns={kpiColumns}
            rowKey={(r) => r.id}
            {...common}
            sortColumn={kpiTable.sortColumn}
            sortDirection={kpiTable.sortDirection}
            onSort={kpiTable.toggleSort}
            emptyText={t('driver.noKpi')}
            csvFileName={`vdbus-kpi-${new Date().toISOString().slice(0, 10)}.csv`}
            pagination={{
              pageIndex: kpiTable.pageIndex,
              pageSize: kpiTable.pageSize,
              totalItems: kpiTable.totalItems,
              onPageChange: kpiTable.setPageIndex,
              onPageSizeChange: kpiTable.setPageSize,
            }}
          />
        );
      case 'violations':
        return (
          <DataTable
            data={violationTable.items}
            columns={violationColumns}
            rowKey={(r) => r.id}
            {...common}
            sortColumn={violationTable.sortColumn}
            sortDirection={violationTable.sortDirection}
            onSort={violationTable.toggleSort}
            emptyText={t('driver.noViolation')}
            csvFileName={`vdbus-vi-pham-${new Date().toISOString().slice(0, 10)}.csv`}
            pagination={{
              pageIndex: violationTable.pageIndex,
              pageSize: violationTable.pageSize,
              totalItems: violationTable.totalItems,
              onPageChange: violationTable.setPageIndex,
              onPageSizeChange: violationTable.setPageSize,
            }}
          />
        );
      case 'rankings':
        return (
          <DataTable
            data={rankingTable.items}
            columns={rankingColumns}
            rowKey={(r) => r.id}
            {...common}
            sortColumn={rankingTable.sortColumn}
            sortDirection={rankingTable.sortDirection}
            onSort={rankingTable.toggleSort}
            emptyText={t('driver.noRanking')}
            csvFileName={`vdbus-xep-hang-${new Date().toISOString().slice(0, 10)}.csv`}
            pagination={{
              pageIndex: rankingTable.pageIndex,
              pageSize: rankingTable.pageSize,
              totalItems: rankingTable.totalItems,
              onPageChange: rankingTable.setPageIndex,
              onPageSizeChange: rankingTable.setPageSize,
            }}
          />
        );
      default:
        return (
          <DataTable
            data={shiftTable.items}
            columns={shiftColumns}
            rowKey={(r) => r.id}
            {...common}
            sortColumn={shiftTable.sortColumn}
            sortDirection={shiftTable.sortDirection}
            onSort={shiftTable.toggleSort}
            emptyText={t('driver.noShift')}
            csvFileName={`vdbus-lich-lam-viec-${new Date().toISOString().slice(0, 10)}.csv`}
            pagination={{
              pageIndex: shiftTable.pageIndex,
              pageSize: shiftTable.pageSize,
              totalItems: shiftTable.totalItems,
              onPageChange: shiftTable.setPageIndex,
              onPageSizeChange: shiftTable.setPageSize,
            }}
          />
        );
    }
  };

  return (
    <div className="vdbus-page">
      <PageHeader
        title={t('driver.title')}
        subtitle={t('driver.subtitle')}
        breadcrumbs={[{ label: t('nav.group.driver') }, { label: t('nav.driver') }]}
        actions={
          <>
            <Button variant="outline" size="sm" onClick={fetchAll} disabled={isLoading}>
              <IconRefresh size={14} /> {t('common.refresh')}
            </Button>
            {activeTab === 'shifts' && (
              <Button variant="primary" size="sm" onClick={() => setIsModalOpen(true)}>
                <IconPlus size={14} /> {t('driver.createShift')}
              </Button>
            )}
            {activeTab === 'payrolls' && (
              <Button variant="primary" size="sm" onClick={handleCalculatePayroll}>
                <IconPlus size={14} /> {t('driver.calculatePayroll')}
              </Button>
            )}
            {activeTab === 'advances' && (
              <Button variant="primary" size="sm" onClick={handleCreateAdvance}>
                <IconPlus size={14} /> {t('driver.createAdvance')}
              </Button>
            )}
            {activeTab === 'rankings' && (
              <Button variant="primary" size="sm" onClick={handleRecalculateRankings}>
                <IconRefresh size={14} /> {t('driver.recalculateRankings')}
              </Button>
            )}
          </>
        }
      />

      <Banner variant="info" title={t('driver.title')}>
        {t('driver.subtitle')}
      </Banner>

      <Tabs
        items={tabs}
        activeId={activeTab}
        onChange={(id) => setActiveTab(id)}
        className="vdbus-page__tabs"
      />

      <div className="vdbus-panel">{renderTable()}</div>

      {/* Modal tạo ca làm việc */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={t('driver.createShift')}
        footer={
          <>
            <Button variant="ghost" onClick={() => setIsModalOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button variant="primary" onClick={handleCreateShift} disabled={isSaving}>
              {isSaving ? t('app.loading') : t('common.save')}
            </Button>
          </>
        }
      >
        <div className="vdbus-form">
          <FormField label={t('driver.driverName')} required>
            <Input
              value={formDriverName}
              onChange={(e) => setFormDriverName(e.target.value)}
              placeholder="Nguyễn Văn A"
            />
          </FormField>

          <FormField label={t('driver.shiftType')}>
            <Select
              value={formShiftType}
              onChange={(e) => setFormShiftType(e.target.value)}
              options={[
                { value: 'Morning', label: t('driver.shiftType.morning') },
                { value: 'Afternoon', label: t('driver.shiftType.afternoon') },
                { value: 'Night', label: t('driver.shiftType.night') },
              ]}
            />
          </FormField>

          <FormField label={t('driver.shiftStart')} required>
            <Input
              type="datetime-local"
              value={formShiftStart}
              onChange={(e) => setFormShiftStart(e.target.value)}
            />
          </FormField>

          <FormField label={t('driver.shiftEnd')} required>
            <Input
              type="datetime-local"
              value={formShiftEnd}
              onChange={(e) => setFormShiftEnd(e.target.value)}
            />
          </FormField>

          <FormField label={t('driver.plannedHours')}>
            <Input
              type="number"
              value={formPlannedHours}
              onChange={(e) => setFormPlannedHours(e.target.value)}
              isTabular
            />
          </FormField>
        </div>
      </Modal>
    </div>
  );
};
