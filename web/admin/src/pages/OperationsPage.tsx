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
  operationsService,
  type TransportPlan,
  type RouteOptimization,
  type DeliveryStop,
  type ConsolidationGroup,
  type ConsolidationItem,
  type TripHistory,
  type BackhaulOpportunity,
  type MultiLegShipment,
  type MultiLegShipmentLeg,
} from '../services/apiService.modules';
import { useDataTable } from '../hooks/useDataTable';
import '../styles/Page.scss';

const PLAN_STATUS: Record<number, { label: string; variant: 'neutral' | 'info' | 'success' | 'warning' | 'error' }> = {
  1: { label: 'Nháp', variant: 'neutral' },
  2: { label: 'Đã phê duyệt', variant: 'success' },
  3: { label: 'Đang thực hiện', variant: 'info' },
  4: { label: 'Hoàn thành', variant: 'success' },
  5: { label: 'Hủy', variant: 'error' },
};

const CONSOLIDATION_STATUS: Record<number, { label: string; variant: 'neutral' | 'info' | 'success' | 'warning' | 'error' }> = {
  1: { label: 'Nháp', variant: 'neutral' },
  2: { label: 'Đã ghép', variant: 'info' },
  3: { label: 'Đang vận chuyển', variant: 'info' },
  4: { label: 'Hoàn thành', variant: 'success' },
  5: { label: 'Hủy', variant: 'error' },
};

const STOP_TYPE: Record<number, { label: string; variant: 'neutral' | 'info' | 'success' | 'warning' | 'error' }> = {
  1: { label: 'Lấy hàng', variant: 'info' },
  2: { label: 'Giao hàng', variant: 'success' },
  3: { label: 'Trung chuyển', variant: 'warning' },
};

const BACKHAUL_STATUS: Record<string, { label: string; variant: 'neutral' | 'info' | 'success' | 'warning' | 'error' }> = {
  Available: { label: 'Khả dụng', variant: 'info' },
  Matched: { label: 'Đã ghép', variant: 'success' },
  Expired: { label: 'Hết hạn', variant: 'neutral' },
  Cancelled: { label: 'Hủy', variant: 'error' },
};

const MULTILEG_STATUS: Record<number, { label: string; variant: 'neutral' | 'info' | 'success' | 'warning' | 'error' }> = {
  1: { label: 'Nháp', variant: 'neutral' },
  2: { label: 'Đang vận chuyển', variant: 'info' },
  3: { label: 'Hoàn thành', variant: 'success' },
  4: { label: 'Tạm dừng', variant: 'warning' },
  5: { label: 'Hủy', variant: 'error' },
};

export const OperationsPage: React.FC = () => {
  const { t, formatNumber, formatCurrencyVnd, formatDate } = useI18n();
  const { addToast } = useToast();
  const [activeTab, setActiveTab] = useState('plans');

  const [plans, setPlans] = useState<TransportPlan[]>([]);
  const [optimizations, setOptimizations] = useState<RouteOptimization[]>([]);
  const [stops, setStops] = useState<DeliveryStop[]>([]);
  const [consolidations, setConsolidations] = useState<ConsolidationGroup[]>([]);
  const [consolidationItems, setConsolidationItems] = useState<ConsolidationItem[]>([]);
  const [tripHistory, setTripHistory] = useState<TripHistory[]>([]);
  const [backhaul, setBackhaul] = useState<BackhaulOpportunity[]>([]);
  const [multiLeg, setMultiLeg] = useState<MultiLegShipment[]>([]);
  const [legs, setLegs] = useState<MultiLegShipmentLeg[]>([]);

  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // Form state
  const [formName, setFormName] = useState('');
  const [formPeriodType, setFormPeriodType] = useState('Week');
  const [formStart, setFormStart] = useState('');
  const [formEnd, setFormEnd] = useState('');
  const [formTripCount, setFormTripCount] = useState('10');
  const [formDistance, setFormDistance] = useState('0');
  const [formRevenue, setFormRevenue] = useState('0');
  const [formCost, setFormCost] = useState('0');

  const planTable = useDataTable<TransportPlan>({ initialData: plans, initialPageSize: 10 });
  const optimizationTable = useDataTable<RouteOptimization>({ initialData: optimizations, initialPageSize: 10 });
  const stopTable = useDataTable<DeliveryStop>({ initialData: stops, initialPageSize: 10 });
  const consolidationTable = useDataTable<ConsolidationGroup>({ initialData: consolidations, initialPageSize: 10 });
  const historyTable = useDataTable<TripHistory>({ initialData: tripHistory, initialPageSize: 10 });
  const backhaulTable = useDataTable<BackhaulOpportunity>({ initialData: backhaul, initialPageSize: 10 });
  const multiLegTable = useDataTable<MultiLegShipment>({ initialData: multiLeg, initialPageSize: 10 });
  const legTable = useDataTable<MultiLegShipmentLeg>({ initialData: legs, initialPageSize: 5 });

  const fetchAll = async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const [p, o, s, c, h, b, m] = await Promise.all([
        operationsService.getPlans(),
        operationsService.getOptimizations(),
        operationsService.getStops(),
        operationsService.getConsolidations(),
        operationsService.getTripHistory(),
        operationsService.getBackhaul(),
        operationsService.getMultiLegShipments(),
      ]);
      setPlans(p);
      setOptimizations(o);
      setStops(s);
      setConsolidations(c);
      setTripHistory(h);
      setBackhaul(b);
      setMultiLeg(m);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Không thể tải dữ liệu vận hành.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const resetForm = () => {
    setFormName('');
    setFormPeriodType('Week');
    setFormStart('');
    setFormEnd('');
    setFormTripCount('10');
    setFormDistance('0');
    setFormRevenue('0');
    setFormCost('0');
  };

  const handleCreatePlan = async () => {
    if (!formName.trim() || !formStart || !formEnd) {
      addToast(t('common.required'), 'error');
      return;
    }
    setIsSaving(true);
    try {
      await operationsService.createPlan({
        planCode: `PLAN-${Date.now().toString().slice(-6)}`,
        name: formName,
        periodStartUtc: new Date(formStart).toISOString(),
        periodEndUtc: new Date(formEnd).toISOString(),
        periodType: formPeriodType,
        status: 1,
        plannedTripCount: Number(formTripCount || 0),
        plannedDistanceKm: Number(formDistance || 0),
        plannedRevenueVnd: Number(formRevenue || 0),
        plannedCostVnd: Number(formCost || 0),
      });
      addToast(t('operations.planCreated'), 'success');
      setIsModalOpen(false);
      resetForm();
      await fetchAll();
    } catch (err) {
      addToast(err instanceof Error ? err.message : t('app.error'), 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleAutoGroup = async () => {
    try {
      const groups = await operationsService.autoGroup(1);
      addToast(`${t('operations.autoGrouped')}: ${groups.length}`, 'success');
      await fetchAll();
    } catch (err) {
      addToast(err instanceof Error ? err.message : t('app.error'), 'error');
    }
  };

  const handleOptimize = async (tripId: string) => {
    try {
      const opt = await operationsService.optimizeRoute(tripId, {
        objective: 1,
      });
      addToast(
        `${t('operations.savedDistance')}: ${formatNumber(opt.savedDistanceKm)} km`,
        'success'
      );
      await fetchAll();
    } catch (err) {
      addToast(err instanceof Error ? err.message : t('app.error'), 'error');
    }
  };

  const handleLoadItems = async (groupId: string) => {
    try {
      const items = await operationsService.getConsolidationItems(groupId);
      setConsolidationItems(items);
    } catch {
      setConsolidationItems([]);
    }
  };

  const handleLoadLegs = async (shipmentId: string) => {
    try {
      const list = await operationsService.getLegs(shipmentId);
      setLegs(list);
    } catch {
      setLegs([]);
    }
  };

  const planColumns: Column<TransportPlan>[] = [
    { key: 'planCode', header: t('operations.planCode'), width: 150, sortable: true },
    { key: 'name', header: t('operations.planName'), width: 220 },
    { key: 'periodType', header: t('operations.periodType'), width: 110 },
    {
      key: 'status',
      header: t('common.status'),
      width: 140,
      render: (val: number) => {
        const cfg = PLAN_STATUS[val] ?? { label: 'N/A', variant: 'neutral' as const };
        return <Badge variant={cfg.variant}>{cfg.label}</Badge>;
      },
    },
    {
      key: 'plannedTripCount',
      header: t('operations.plannedTrips'),
      isNumeric: true,
      sortable: true,
      width: 130,
      render: (val: number) => formatNumber(val),
    },
    {
      key: 'plannedDistanceKm',
      header: t('operations.distance'),
      isNumeric: true,
      sortable: true,
      width: 120,
      render: (val: number) => `${formatNumber(val)} km`,
    },
    {
      key: 'plannedRevenueVnd',
      header: t('operations.revenue'),
      isNumeric: true,
      sortable: true,
      width: 150,
      render: (val: number) => formatCurrencyVnd(val),
    },
    {
      key: 'plannedCostVnd',
      header: t('operations.cost'),
      isNumeric: true,
      sortable: true,
      width: 150,
      render: (val: number) => formatCurrencyVnd(val),
    },
    {
      key: 'actions',
      header: t('common.actions'),
      width: 120,
      render: (_: unknown, row: TransportPlan) => (
        <Button variant="ghost" size="sm" onClick={() => handleOptimize(row.id)}>
          {t('operations.optimize')}
        </Button>
      ),
    },
  ];

  const optimizationColumns: Column<RouteOptimization>[] = [
    { key: 'optimizationCode', header: t('operations.optimizationCode'), width: 160, sortable: true },
    {
      key: 'objective',
      header: t('operations.objective'),
      width: 130,
      render: (val: number) =>
        val === 1 ? t('operations.objective.distance') : val === 2 ? t('operations.objective.time') : t('operations.objective.cost'),
    },
    {
      key: 'originalDistanceKm',
      header: t('operations.originalDistance'),
      isNumeric: true,
      width: 140,
      render: (val: number) => `${formatNumber(val)} km`,
    },
    {
      key: 'optimizedDistanceKm',
      header: t('operations.optimizedDistance'),
      isNumeric: true,
      sortable: true,
      width: 150,
      render: (val: number) => `${formatNumber(val)} km`,
    },
    {
      key: 'savedDistanceKm',
      header: t('operations.savedDistance'),
      isNumeric: true,
      sortable: true,
      width: 130,
      render: (val: number) => `${formatNumber(val)} km`,
    },
    {
      key: 'savedDurationMinutes',
      header: t('operations.savedTime'),
      isNumeric: true,
      width: 120,
      render: (val: number) => `${formatNumber(val)} ph`,
    },
    {
      key: 'savedCostVnd',
      header: t('operations.savedCost'),
      isNumeric: true,
      sortable: true,
      width: 140,
      render: (val: number) => formatCurrencyVnd(val),
    },
    { key: 'algorithmUsed', header: t('operations.algorithm'), width: 120 },
  ];

  const stopColumns: Column<DeliveryStop>[] = [
    { key: 'stopCode', header: t('operations.stopCode'), width: 140, sortable: true },
    {
      key: 'type',
      header: t('operations.stopType'),
      width: 130,
      render: (val: number) => {
        const cfg = STOP_TYPE[val] ?? { label: 'N/A', variant: 'neutral' as const };
        return <Badge variant={cfg.variant}>{cfg.label}</Badge>;
      },
    },
    { key: 'sequenceOrder', header: t('operations.sequence'), width: 100, sortable: true },
    { key: 'address', header: t('operations.address'), width: 240 },
    {
      key: 'plannedArrivalUtc',
      header: t('operations.plannedArrival'),
      width: 150,
      sortable: true,
      render: (val: string | null) => (val ? formatDate(val) : '-'),
    },
    {
      key: 'estimatedArrivalUtc',
      header: t('operations.estimatedArrival'),
      width: 150,
      sortable: true,
      render: (val: string | null) => (val ? formatDate(val) : '-'),
    },
    {
      key: 'confidencePercent',
      header: t('operations.confidence'),
      isNumeric: true,
      width: 110,
      render: (val: number) => `${formatNumber(val, 1)}%`,
    },
    {
      key: 'waitingMinutes',
      header: t('operations.waitingTime'),
      isNumeric: true,
      width: 110,
      render: (val: number) => `${formatNumber(val)} ph`,
    },
    { key: 'status', header: t('common.status'), width: 110 },
  ];

  const consolidationColumns: Column<ConsolidationGroup>[] = [
    { key: 'groupCode', header: t('operations.groupCode'), width: 150, sortable: true },
    { key: 'name', header: t('operations.groupName'), width: 200 },
    {
      key: 'status',
      header: t('common.status'),
      width: 140,
      render: (val: number) => {
        const cfg = CONSOLIDATION_STATUS[val] ?? { label: 'N/A', variant: 'neutral' as const };
        return <Badge variant={cfg.variant}>{cfg.label}</Badge>;
      },
    },
    {
      key: 'orderCount',
      header: t('operations.orderCount'),
      isNumeric: true,
      sortable: true,
      width: 110,
      render: (val: number) => formatNumber(val),
    },
    {
      key: 'totalWeightKg',
      header: t('operations.totalWeight'),
      isNumeric: true,
      sortable: true,
      width: 130,
      render: (val: number) => `${formatNumber(val)} kg`,
    },
    {
      key: 'totalVolumeCbm',
      header: t('operations.totalVolume'),
      isNumeric: true,
      width: 130,
      render: (val: number) => `${formatNumber(val)} m³`,
    },
    {
      key: 'capacityUtilizationPercent',
      header: t('operations.capacityUtilization'),
      isNumeric: true,
      sortable: true,
      width: 160,
      render: (val: number) => `${formatNumber(val, 1)}%`,
    },
    {
      key: 'actions',
      header: t('common.actions'),
      width: 130,
      render: (_: unknown, row: ConsolidationGroup) => (
        <Button variant="ghost" size="sm" onClick={() => handleLoadItems(row.id)}>
          {t('operations.viewItems')}
        </Button>
      ),
    },
  ];

  const historyColumns: Column<TripHistory>[] = [
    {
      key: 'occurredAtUtc',
      header: t('common.createdAt'),
      width: 150,
      sortable: true,
      render: (val: string) => formatDate(val),
    },
    { key: 'status', header: t('common.status'), width: 110 },
    {
      key: 'odometerKm',
      header: t('operations.odometer'),
      isNumeric: true,
      sortable: true,
      width: 130,
      render: (val: number) => `${formatNumber(val)} km`,
    },
    {
      key: 'speedKph',
      header: t('operations.speed'),
      isNumeric: true,
      width: 110,
      render: (val: number) => `${formatNumber(val)} km/h`,
    },
    {
      key: 'distanceSinceLastKm',
      header: t('operations.distanceSinceLast'),
      isNumeric: true,
      width: 150,
      render: (val: number) => `${formatNumber(val)} km`,
    },
    {
      key: 'fuelUsedLitre',
      header: t('operations.fuelUsed'),
      isNumeric: true,
      width: 130,
      render: (val: number) => `${formatNumber(val)} L`,
    },
    { key: 'description', header: t('common.description') },
  ];

  const backhaulColumns: Column<BackhaulOpportunity>[] = [
    { key: 'licensePlate', header: t('operations.licensePlate'), width: 140, sortable: true },
    { key: 'originProvince', header: t('operations.origin'), width: 130 },
    { key: 'destinationProvince', header: t('operations.destination'), width: 130 },
    {
      key: 'distanceKm',
      header: t('operations.distance'),
      isNumeric: true,
      sortable: true,
      width: 120,
      render: (val: number) => `${formatNumber(val)} km`,
    },
    {
      key: 'emptyDistanceKm',
      header: t('operations.emptyDistance'),
      isNumeric: true,
      width: 140,
      render: (val: number) => `${formatNumber(val)} km`,
    },
    {
      key: 'estimatedRevenueVnd',
      header: t('operations.revenue'),
      isNumeric: true,
      sortable: true,
      width: 150,
      render: (val: number) => formatCurrencyVnd(val),
    },
    {
      key: 'matchScore',
      header: t('operations.matchScore'),
      isNumeric: true,
      sortable: true,
      width: 120,
      render: (val: number) => `${formatNumber(val, 1)}%`,
    },
    {
      key: 'status',
      header: t('common.status'),
      width: 130,
      render: (val: string) => {
        const cfg = BACKHAUL_STATUS[val] ?? { label: val, variant: 'neutral' as const };
        return <Badge variant={cfg.variant}>{cfg.label}</Badge>;
      },
    },
  ];

  const multiLegColumns: Column<MultiLegShipment>[] = [
    { key: 'shipmentCode', header: t('operations.shipmentCode'), width: 160, sortable: true },
    { key: 'orderCode', header: t('operations.orderCode'), width: 150 },
    {
      key: 'status',
      header: t('common.status'),
      width: 150,
      render: (val: number) => {
        const cfg = MULTILEG_STATUS[val] ?? { label: 'N/A', variant: 'neutral' as const };
        return <Badge variant={cfg.variant}>{cfg.label}</Badge>;
      },
    },
    {
      key: 'legCount',
      header: t('operations.legCount'),
      isNumeric: true,
      sortable: true,
      width: 110,
      render: (val: number) => formatNumber(val),
    },
    {
      key: 'currentLegIndex',
      header: t('operations.currentLeg'),
      isNumeric: true,
      width: 120,
      render: (val: number) => formatNumber(val),
    },
    {
      key: 'totalWeightKg',
      header: t('operations.totalWeight'),
      isNumeric: true,
      sortable: true,
      width: 130,
      render: (val: number) => `${formatNumber(val)} kg`,
    },
    {
      key: 'totalDistanceKm',
      header: t('operations.distance'),
      isNumeric: true,
      sortable: true,
      width: 120,
      render: (val: number) => `${formatNumber(val)} km`,
    },
    {
      key: 'actions',
      header: t('common.actions'),
      width: 130,
      render: (_: unknown, row: MultiLegShipment) => (
        <Button variant="ghost" size="sm" onClick={() => handleLoadLegs(row.id)}>
          {t('operations.viewLegs')}
        </Button>
      ),
    },
  ];

  const legColumns: Column<MultiLegShipmentLeg>[] = [
    { key: 'legIndex', header: t('operations.legNumber'), width: 110, sortable: true },
    { key: 'fromLocation', header: t('operations.origin'), width: 180 },
    { key: 'toLocation', header: t('operations.destination'), width: 180 },
    {
      key: 'distanceKm',
      header: t('operations.distance'),
      isNumeric: true,
      width: 120,
      render: (val: number) => `${formatNumber(val)} km`,
    },
    {
      key: 'departedAtUtc',
      header: t('operations.departedAt'),
      width: 150,
      render: (val: string | null) => (val ? formatDate(val) : '-'),
    },
    {
      key: 'arrivedAtUtc',
      header: t('operations.arrivedAt'),
      width: 150,
      render: (val: string | null) => (val ? formatDate(val) : '-'),
    },
    {
      key: 'status',
      header: t('common.status'),
      width: 120,
    },
  ];

  const tabs = [
    { id: 'plans', label: t('operations.tab.plans'), count: plans.length },
    { id: 'optimizations', label: t('operations.tab.optimizations'), count: optimizations.length },
    { id: 'stops', label: t('operations.tab.stops'), count: stops.length },
    { id: 'consolidations', label: t('operations.tab.consolidations'), count: consolidations.length },
    { id: 'history', label: t('operations.tab.history'), count: tripHistory.length },
    { id: 'backhaul', label: t('operations.tab.backhaul'), count: backhaul.length },
    { id: 'multi-leg', label: t('operations.tab.multiLeg'), count: multiLeg.length },
  ];

  const renderTable = () => {
    switch (activeTab) {
      case 'optimizations':
        return (
          <DataTable
            data={optimizationTable.items}
            columns={optimizationColumns}
            rowKey={(r) => r.id}
            isLoading={isLoading}
            isError={Boolean(loadError)}
            errorMessage={loadError ?? undefined}
            onRetry={fetchAll}
            sortColumn={optimizationTable.sortColumn}
            sortDirection={optimizationTable.sortDirection}
            onSort={optimizationTable.toggleSort}
            emptyText={t('operations.noOptimization')}
            csvFileName={`vdbus-toi-uu-tuyen-${new Date().toISOString().slice(0, 10)}.csv`}
            pagination={{
              pageIndex: optimizationTable.pageIndex,
              pageSize: optimizationTable.pageSize,
              totalItems: optimizationTable.totalItems,
              onPageChange: optimizationTable.setPageIndex,
              onPageSizeChange: optimizationTable.setPageSize,
            }}
          />
        );
      case 'stops':
        return (
          <DataTable
            data={stopTable.items}
            columns={stopColumns}
            rowKey={(r) => r.id}
            isLoading={isLoading}
            isError={Boolean(loadError)}
            errorMessage={loadError ?? undefined}
            onRetry={fetchAll}
            sortColumn={stopTable.sortColumn}
            sortDirection={stopTable.sortDirection}
            onSort={stopTable.toggleSort}
            emptyText={t('operations.noStop')}
            csvFileName={`vdbus-diem-giao-nhan-${new Date().toISOString().slice(0, 10)}.csv`}
            pagination={{
              pageIndex: stopTable.pageIndex,
              pageSize: stopTable.pageSize,
              totalItems: stopTable.totalItems,
              onPageChange: stopTable.setPageIndex,
              onPageSizeChange: stopTable.setPageSize,
            }}
          />
        );
      case 'consolidations':
        return (
          <DataTable
            data={consolidationTable.items}
            columns={consolidationColumns}
            rowKey={(r) => r.id}
            isLoading={isLoading}
            isError={Boolean(loadError)}
            errorMessage={loadError ?? undefined}
            onRetry={fetchAll}
            sortColumn={consolidationTable.sortColumn}
            sortDirection={consolidationTable.sortDirection}
            onSort={consolidationTable.toggleSort}
            emptyText={t('operations.noConsolidation')}
            csvFileName={`vdbus-ghep-don-${new Date().toISOString().slice(0, 10)}.csv`}
            pagination={{
              pageIndex: consolidationTable.pageIndex,
              pageSize: consolidationTable.pageSize,
              totalItems: consolidationTable.totalItems,
              onPageChange: consolidationTable.setPageIndex,
              onPageSizeChange: consolidationTable.setPageSize,
            }}
          />
        );
      case 'history':
        return (
          <DataTable
            data={historyTable.items}
            columns={historyColumns}
            rowKey={(r) => r.id}
            isLoading={isLoading}
            isError={Boolean(loadError)}
            errorMessage={loadError ?? undefined}
            onRetry={fetchAll}
            sortColumn={historyTable.sortColumn}
            sortDirection={historyTable.sortDirection}
            onSort={historyTable.toggleSort}
            emptyText={t('operations.noHistory')}
            csvFileName={`vdbus-lich-su-chuyen-${new Date().toISOString().slice(0, 10)}.csv`}
            pagination={{
              pageIndex: historyTable.pageIndex,
              pageSize: historyTable.pageSize,
              totalItems: historyTable.totalItems,
              onPageChange: historyTable.setPageIndex,
              onPageSizeChange: historyTable.setPageSize,
            }}
          />
        );
      case 'backhaul':
        return (
          <DataTable
            data={backhaulTable.items}
            columns={backhaulColumns}
            rowKey={(r) => r.id}
            isLoading={isLoading}
            isError={Boolean(loadError)}
            errorMessage={loadError ?? undefined}
            onRetry={fetchAll}
            sortColumn={backhaulTable.sortColumn}
            sortDirection={backhaulTable.sortDirection}
            onSort={backhaulTable.toggleSort}
            emptyText={t('operations.noBackhaul')}
            csvFileName={`vdbus-chieu-ve-${new Date().toISOString().slice(0, 10)}.csv`}
            pagination={{
              pageIndex: backhaulTable.pageIndex,
              pageSize: backhaulTable.pageSize,
              totalItems: backhaulTable.totalItems,
              onPageChange: backhaulTable.setPageIndex,
              onPageSizeChange: backhaulTable.setPageSize,
            }}
          />
        );
      case 'multi-leg':
        return (
          <DataTable
            data={multiLegTable.items}
            columns={multiLegColumns}
            rowKey={(r) => r.id}
            isLoading={isLoading}
            isError={Boolean(loadError)}
            errorMessage={loadError ?? undefined}
            onRetry={fetchAll}
            sortColumn={multiLegTable.sortColumn}
            sortDirection={multiLegTable.sortDirection}
            onSort={multiLegTable.toggleSort}
            emptyText={t('operations.noMultiLeg')}
            csvFileName={`vdbus-da-chang-${new Date().toISOString().slice(0, 10)}.csv`}
            pagination={{
              pageIndex: multiLegTable.pageIndex,
              pageSize: multiLegTable.pageSize,
              totalItems: multiLegTable.totalItems,
              onPageChange: multiLegTable.setPageIndex,
              onPageSizeChange: multiLegTable.setPageSize,
            }}
          />
        );
      default:
        return (
          <DataTable
            data={planTable.items}
            columns={planColumns}
            rowKey={(r) => r.id}
            isLoading={isLoading}
            isError={Boolean(loadError)}
            errorMessage={loadError ?? undefined}
            onRetry={fetchAll}
            sortColumn={planTable.sortColumn}
            sortDirection={planTable.sortDirection}
            onSort={planTable.toggleSort}
            emptyText={t('operations.noPlan')}
            csvFileName={`vdbus-ke-hoach-${new Date().toISOString().slice(0, 10)}.csv`}
            pagination={{
              pageIndex: planTable.pageIndex,
              pageSize: planTable.pageSize,
              totalItems: planTable.totalItems,
              onPageChange: planTable.setPageIndex,
              onPageSizeChange: planTable.setPageSize,
            }}
          />
        );
    }
  };

  return (
    <div className="vdbus-page">
      <PageHeader
        title={t('operations.title')}
        subtitle={t('operations.subtitle')}
        breadcrumbs={[{ label: t('nav.group.operations') }, { label: t('nav.operations') }]}
        actions={
          <>
            <Button variant="outline" size="sm" onClick={fetchAll} disabled={isLoading}>
              <IconRefresh size={14} /> {t('common.refresh')}
            </Button>
            {activeTab === 'plans' && (
              <Button variant="primary" size="sm" onClick={() => setIsModalOpen(true)}>
                <IconPlus size={14} /> {t('operations.createPlan')}
              </Button>
            )}
            {activeTab === 'consolidations' && (
              <Button variant="primary" size="sm" onClick={handleAutoGroup}>
                <IconPlus size={14} /> {t('operations.autoGroup')}
              </Button>
            )}
          </>
        }
      />

      <Banner variant="info" title={t('operations.title')}>
        {t('operations.subtitle')}
      </Banner>

      <Tabs
        items={tabs}
        activeId={activeTab}
        onChange={(id) => setActiveTab(id)}
        className="vdbus-page__tabs"
      />

      <div className="vdbus-panel">{renderTable()}</div>

      {activeTab === 'consolidations' && consolidationItems.length > 0 && (
        <div className="vdbus-panel">
          <h3 className="vdbus-panel__title">{t('operations.consolidationItems')}</h3>
          <DataTable
            data={consolidationItems}
            columns={[
              { key: 'orderCode', header: t('operations.orderCode'), width: 160 },
              {
                key: 'weightKg',
                header: t('operations.totalWeight'),
                isNumeric: true,
                width: 130,
                render: (val: number) => `${formatNumber(val)} kg`,
              },
              {
                key: 'volumeCbm',
                header: t('operations.totalVolume'),
                isNumeric: true,
                width: 120,
                render: (val: number) => `${formatNumber(val)} m³`,
              },
              { key: 'stopSequence', header: t('operations.sequence'), width: 110 },
            ]}
            rowKey={(r) => r.id}
            emptyText={t('operations.noConsolidation')}
          />
        </div>
      )}

      {activeTab === 'multi-leg' && legs.length > 0 && (
        <div className="vdbus-panel">
          <h3 className="vdbus-panel__title">{t('operations.legs')}</h3>
          <DataTable
            data={legTable.items}
            columns={legColumns}
            rowKey={(r) => r.id}
            emptyText={t('operations.noMultiLeg')}
            sortColumn={legTable.sortColumn}
            sortDirection={legTable.sortDirection}
            onSort={legTable.toggleSort}
            pagination={{
              pageIndex: legTable.pageIndex,
              pageSize: legTable.pageSize,
              totalItems: legTable.totalItems,
              onPageChange: legTable.setPageIndex,
              onPageSizeChange: legTable.setPageSize,
            }}
          />
        </div>
      )}

      {/* Modal tạo kế hoạch vận tải */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={t('operations.createPlan')}
        footer={
          <>
            <Button variant="ghost" onClick={() => setIsModalOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button variant="primary" onClick={handleCreatePlan} disabled={isSaving}>
              {isSaving ? t('app.loading') : t('common.save')}
            </Button>
          </>
        }
      >
        <div className="vdbus-form">
          <FormField label={t('operations.planName')} required>
            <Input
              value={formName}
              onChange={(e) => setFormName(e.target.value)}
              placeholder={t('operations.planName')}
            />
          </FormField>

          <FormField label={t('operations.periodType')}>
            <Select
              value={formPeriodType}
              onChange={(e) => setFormPeriodType(e.target.value)}
              options={[
                { value: 'Day', label: t('operations.periodType.day') },
                { value: 'Week', label: t('operations.periodType.week') },
                { value: 'Month', label: t('operations.periodType.month') },
                { value: 'Quarter', label: t('operations.periodType.quarter') },
              ]}
            />
          </FormField>

          <FormField label={t('operations.periodStart')} required>
            <Input
              type="date"
              value={formStart}
              onChange={(e) => setFormStart(e.target.value)}
            />
          </FormField>

          <FormField label={t('operations.periodEnd')} required>
            <Input
              type="date"
              value={formEnd}
              onChange={(e) => setFormEnd(e.target.value)}
            />
          </FormField>

          <FormField label={t('operations.plannedTrips')}>
            <Input
              type="number"
              value={formTripCount}
              onChange={(e) => setFormTripCount(e.target.value)}
              isTabular
            />
          </FormField>

          <FormField label={t('operations.distance')}>
            <Input
              type="number"
              value={formDistance}
              onChange={(e) => setFormDistance(e.target.value)}
              isTabular
            />
          </FormField>

          <FormField label={t('operations.revenue')}>
            <Input
              type="number"
              value={formRevenue}
              onChange={(e) => setFormRevenue(e.target.value)}
              isTabular
            />
          </FormField>

          <FormField label={t('operations.cost')}>
            <Input
              type="number"
              value={formCost}
              onChange={(e) => setFormCost(e.target.value)}
              isTabular
            />
          </FormField>
        </div>
      </Modal>
    </div>
  );
};
