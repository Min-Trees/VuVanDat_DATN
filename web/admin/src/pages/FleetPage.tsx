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
  fleetService,
  type AssetDocument,
  type TrailerUnit,
  type TireRecord,
  type SparePart,
  type VehicleChecklist,
  type ChecklistItem,
  type AssetDepreciation,
  type LeasedVehicle,
  type VehicleAvailabilitySchedule,
  type AvailabilitySummary,
} from '../services/apiService.modules';
import { useDataTable } from '../hooks/useDataTable';
import { vehiclesService, type Vehicle } from '../services/apiService';
import '../styles/Page.scss';

const DOC_STATUS: Record<number, { label: string; variant: 'neutral' | 'info' | 'success' | 'warning' | 'error' }> = {
  1: { label: 'Còn hiệu lực', variant: 'success' },
  2: { label: 'Sắp hết hạn', variant: 'warning' },
  3: { label: 'Đã hết hạn', variant: 'error' },
};

const CHECKLIST_STATUS: Record<number, { label: string; variant: 'neutral' | 'info' | 'success' | 'warning' | 'error' }> = {
  1: { label: 'Đang thực hiện', variant: 'info' },
  2: { label: 'Đạt', variant: 'success' },
  3: { label: 'Không đạt', variant: 'error' },
  4: { label: 'Bỏ qua', variant: 'neutral' },
};

const AVAILABILITY_STATUS: Record<number, { label: string; variant: 'neutral' | 'info' | 'success' | 'warning' | 'error' }> = {
  1: { label: 'Đang chạy', variant: 'info' },
  2: { label: 'Rảnh', variant: 'success' },
  3: { label: 'Bảo dưỡng', variant: 'warning' },
  4: { label: 'Đang xếp hàng', variant: 'neutral' },
  5: { label: 'Đang xuất hàng', variant: 'neutral' },
};

const PART_STATUS: Record<number, { label: string; variant: 'neutral' | 'info' | 'success' | 'warning' | 'error' }> = {
  1: { label: 'Hoạt động', variant: 'success' },
  2: { label: 'Tạm ngừng', variant: 'warning' },
  3: { label: 'Hết hàng', variant: 'error' },
};

export const FleetPage: React.FC = () => {
  const { t, formatNumber, formatCurrencyVnd, formatDate } = useI18n();
  const { addToast } = useToast();
  const [activeTab, setActiveTab] = useState('documents');

  const [documents, setDocuments] = useState<AssetDocument[]>([]);
  const [trailers, setTrailers] = useState<TrailerUnit[]>([]);
  const [tires, setTires] = useState<TireRecord[]>([]);
  const [parts, setParts] = useState<SparePart[]>([]);
  const [checklists, setChecklists] = useState<VehicleChecklist[]>([]);
  const [checklistItems, setChecklistItems] = useState<ChecklistItem[]>([]);
  const [assets, setAssets] = useState<AssetDepreciation[]>([]);
  const [leases, setLeases] = useState<LeasedVehicle[]>([]);
  const [availability, setAvailability] = useState<VehicleAvailabilitySchedule[]>([]);
  const [summary, setSummary] = useState<AvailabilitySummary | null>(null);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);

  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // Form state - tạo giấy tờ
  const [formVehicleId, setFormVehicleId] = useState('');
  const [formLicensePlate, setFormLicensePlate] = useState('');
  const [formDocType, setFormDocType] = useState('1');
  const [formDocNumber, setFormDocNumber] = useState('');
  const [formIssuer, setFormIssuer] = useState('');
  const [formIssuedDate, setFormIssuedDate] = useState('');
  const [formExpiryDate, setFormExpiryDate] = useState('');
  const [formCoverage, setFormCoverage] = useState('0');

  const documentTable = useDataTable<AssetDocument>({ initialData: documents, initialPageSize: 10 });
  const trailerTable = useDataTable<TrailerUnit>({ initialData: trailers, initialPageSize: 10 });
  const tireTable = useDataTable<TireRecord>({ initialData: tires, initialPageSize: 10 });
  const partTable = useDataTable<SparePart>({ initialData: parts, initialPageSize: 10 });
  const checklistTable = useDataTable<VehicleChecklist>({ initialData: checklists, initialPageSize: 10 });
  const checklistItemTable = useDataTable<ChecklistItem>({ initialData: checklistItems, initialPageSize: 5 });
  const assetTable = useDataTable<AssetDepreciation>({ initialData: assets, initialPageSize: 10 });
  const leaseTable = useDataTable<LeasedVehicle>({ initialData: leases, initialPageSize: 10 });
  const availabilityTable = useDataTable<VehicleAvailabilitySchedule>({
    initialData: availability,
    initialPageSize: 10,
  });

  const fetchAll = async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const [d, tr, ti, sp, cl, as, lz, av, sm, veh] = await Promise.all([
        fleetService.getDocuments(),
        fleetService.getTrailers(),
        fleetService.getTires(),
        fleetService.getSpareParts(),
        fleetService.getChecklists(),
        fleetService.getAssets(),
        fleetService.getLeasedVehicles(),
        fleetService.getAvailability(),
        fleetService.getAvailabilitySummary(),
        vehiclesService.getVehicles().catch(() => []),
      ]);
      setDocuments(d);
      setTrailers(tr);
      setTires(ti);
      setParts(sp);
      setChecklists(cl);
      setAssets(as);
      setLeases(lz);
      setAvailability(av);
      setSummary(sm);
      setVehicles(veh);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Không thể tải dữ liệu đội xe.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const resetForm = () => {
    setFormVehicleId('');
    setFormLicensePlate('');
    setFormDocType('1');
    setFormDocNumber('');
    setFormIssuer('');
    setFormIssuedDate('');
    setFormExpiryDate('');
    setFormCoverage('0');
  };

  const handleCreateDocument = async () => {
    if (!formDocNumber.trim() || !formExpiryDate) {
      addToast(t('common.required'), 'error');
      return;
    }
    setIsSaving(true);
    try {
      const matchedVehicle = vehicles.find(
        (v) => v.id === formVehicleId || v.licensePlate.toLowerCase() === formLicensePlate.trim().toLowerCase()
      ) ?? vehicles[0];
      if (!matchedVehicle) {
        addToast('Chưa có phương tiện hợp lệ để gắn giấy tờ.', 'error');
        setIsSaving(false);
        return;
      }
      await fleetService.createDocument({
        vehicleId: formVehicleId || matchedVehicle.id,
        licensePlate: formLicensePlate.trim() || matchedVehicle.licensePlate,
        type: Number(formDocType),
        documentNumber: formDocNumber,
        issuer: formIssuer,
        issuedDate: formIssuedDate ? new Date(formIssuedDate).toISOString() : new Date().toISOString(),
        expiryDate: new Date(formExpiryDate).toISOString(),
        coverageAmountVnd: Number(formCoverage || 0),
      });
      addToast(t('fleet.documentCreated'), 'success');
      setIsModalOpen(false);
      resetForm();
      await fetchAll();
    } catch (err) {
      addToast(err instanceof Error ? err.message : t('app.error'), 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleLoadChecklistItems = async (checklistId: string) => {
    try {
      const items = await fleetService.getChecklistItems(checklistId);
      setChecklistItems(items);
    } catch {
      setChecklistItems([]);
    }
  };

  const handleAdjustStock = async (partId: string, delta: number) => {
    try {
      await fleetService.adjustStock(partId, delta);
      addToast(t('fleet.stockAdjusted'), 'success');
      await fetchAll();
    } catch (err) {
      addToast(err instanceof Error ? err.message : t('app.error'), 'error');
    }
  };

  const handleRecalculateAsset = async (assetId: string) => {
    try {
      await fleetService.recalculateAsset(assetId);
      addToast(t('fleet.assetRecalculated'), 'success');
      await fetchAll();
    } catch (err) {
      addToast(err instanceof Error ? err.message : t('app.error'), 'error');
    }
  };

  const handleCoupleTrailer = async (trailerId: string) => {
    try {
      const tractor = vehicles[0];
      if (!tractor) {
        addToast('Chưa có xe đầu kéo để ghép rơ-moóc.', 'warning');
        return;
      }
      await fleetService.coupleTrailer(trailerId, tractor.id);
      addToast(t('fleet.trailerCoupled'), 'success');
      await fetchAll();
    } catch (err) {
      addToast(err instanceof Error ? err.message : t('app.error'), 'error');
    }
  };

  const documentColumns: Column<AssetDocument>[] = [
    { key: 'licensePlate', header: t('fleet.licensePlate'), width: 140, sortable: true },
    {
      key: 'type',
      header: t('fleet.documentType'),
      width: 160,
      render: (val: number) => {
        if (val === 1) return t('fleet.docType.registration');
        if (val === 2) return t('fleet.docType.inspection');
        if (val === 3) return t('fleet.docType.insurance');
        return t('fleet.docType.other');
      },
    },
    { key: 'documentNumber', header: t('fleet.documentNumber'), width: 180, sortable: true },
    { key: 'issuer', header: t('fleet.issuer'), width: 160 },
    {
      key: 'expiryDate',
      header: t('fleet.expiryDate'),
      width: 140,
      sortable: true,
      render: (val: string) => formatDate(val),
    },
    {
      key: 'coverageAmountVnd',
      header: t('fleet.coverage'),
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
        const cfg = DOC_STATUS[val] ?? { label: 'N/A', variant: 'neutral' as const };
        return <Badge variant={cfg.variant}>{cfg.label}</Badge>;
      },
    },
  ];

  const trailerColumns: Column<TrailerUnit>[] = [
    { key: 'licensePlate', header: t('fleet.licensePlate'), width: 140, sortable: true },
    { key: 'trailerType', header: t('fleet.trailerType'), width: 140 },
    { key: 'tractorLicensePlate', header: t('fleet.tractor'), width: 150 },
    {
      key: 'maxPayloadKg',
      header: t('fleet.maxPayload'),
      isNumeric: true,
      sortable: true,
      width: 140,
      render: (val: number) => `${formatNumber(val)} kg`,
    },
    {
      key: 'cargoVolumeCbm',
      header: t('fleet.cargoVolume'),
      isNumeric: true,
      width: 140,
      render: (val: number) => `${formatNumber(val)} m³`,
    },
    {
      key: 'lengthM',
      header: t('fleet.length'),
      isNumeric: true,
      width: 110,
      render: (val: number) => `${formatNumber(val)} m`,
    },
    {
      key: 'coupledAtUtc',
      header: t('fleet.coupledAt'),
      width: 150,
      render: (val: string | null) => (val ? formatDate(val) : '-'),
    },
    {
      key: 'actions',
      header: t('common.actions'),
      width: 130,
      render: (_: unknown, row: TrailerUnit) => (
        <Button variant="ghost" size="sm" onClick={() => handleCoupleTrailer(row.id)}>
          {t('fleet.couple')}
        </Button>
      ),
    },
  ];

  const tireColumns: Column<TireRecord>[] = [
    { key: 'licensePlate', header: t('fleet.licensePlate'), width: 140, sortable: true },
    { key: 'axlePosition', header: t('fleet.axlePosition'), width: 130 },
    { key: 'tireBrand', header: t('fleet.tireBrand'), width: 140 },
    { key: 'tireSize', header: t('fleet.tireSize'), width: 130 },
    {
      key: 'treadDepthMm',
      header: t('fleet.treadDepth'),
      isNumeric: true,
      sortable: true,
      width: 140,
      render: (val: number) => `${formatNumber(val)} mm`,
    },
    {
      key: 'totalKmDriven',
      header: t('fleet.totalKm'),
      isNumeric: true,
      sortable: true,
      width: 130,
      render: (val: number) => `${formatNumber(val)} km`,
    },
    {
      key: 'nextRotationDueUtc',
      header: t('fleet.nextRotation'),
      width: 140,
      sortable: true,
      render: (val: string | null) => (val ? formatDate(val) : '-'),
    },
    {
      key: 'needsReplacement',
      header: t('fleet.needsReplacement'),
      width: 150,
      render: (val: boolean) =>
        val ? (
          <Badge variant="error">{t('fleet.yes')}</Badge>
        ) : (
          <Badge variant="success">{t('fleet.no')}</Badge>
        ),
    },
  ];

  const partColumns: Column<SparePart>[] = [
    { key: 'partCode', header: t('fleet.partCode'), width: 150, sortable: true },
    { key: 'name', header: t('fleet.partName'), width: 220 },
    { key: 'category', header: t('fleet.category'), width: 150 },
    {
      key: 'quantityInStock',
      header: t('fleet.stock'),
      isNumeric: true,
      sortable: true,
      width: 110,
      render: (val: number) => formatNumber(val),
    },
    {
      key: 'minimumStockLevel',
      header: t('fleet.minStock'),
      isNumeric: true,
      width: 120,
      render: (val: number) => formatNumber(val),
    },
    {
      key: 'unitPriceVnd',
      header: t('fleet.unitPrice'),
      isNumeric: true,
      sortable: true,
      width: 150,
      render: (val: number) => formatCurrencyVnd(val),
    },
    { key: 'warehouseLocation', header: t('fleet.location'), width: 150 },
    {
      key: 'status',
      header: t('common.status'),
      width: 130,
      render: (val: number) => {
        const cfg = PART_STATUS[val] ?? { label: 'N/A', variant: 'neutral' as const };
        return <Badge variant={cfg.variant}>{cfg.label}</Badge>;
      },
    },
    {
      key: 'actions',
      header: t('common.actions'),
      width: 150,
      render: (_: unknown, row: SparePart) => (
        <div className="vdbus-cell__actions">
          <Button variant="ghost" size="sm" onClick={() => handleAdjustStock(row.id, 1)}>
            +
          </Button>
          <Button variant="ghost" size="sm" onClick={() => handleAdjustStock(row.id, -1)}>
            −
          </Button>
        </div>
      ),
    },
  ];

  const checklistColumns: Column<VehicleChecklist>[] = [
    { key: 'licensePlate', header: t('fleet.licensePlate'), width: 140, sortable: true },
    { key: 'checklistType', header: t('fleet.checklistType'), width: 140 },
    {
      key: 'status',
      header: t('common.status'),
      width: 130,
      render: (val: number) => {
        const cfg = CHECKLIST_STATUS[val] ?? { label: 'N/A', variant: 'neutral' as const };
        return <Badge variant={cfg.variant}>{cfg.label}</Badge>;
      },
    },
    {
      key: 'totalItems',
      header: t('fleet.totalItems'),
      isNumeric: true,
      width: 110,
      render: (val: number) => formatNumber(val),
    },
    {
      key: 'passedItems',
      header: t('fleet.passedItems'),
      isNumeric: true,
      width: 110,
      render: (val: number) => formatNumber(val),
    },
    {
      key: 'failedItems',
      header: t('fleet.failedItems'),
      isNumeric: true,
      width: 110,
      render: (val: number) => formatNumber(val),
    },
    {
      key: 'completionPercent',
      header: t('fleet.completion'),
      isNumeric: true,
      sortable: true,
      width: 130,
      render: (val: number) => `${formatNumber(val, 1)}%`,
    },
    {
      key: 'actions',
      header: t('common.actions'),
      width: 130,
      render: (_: unknown, row: VehicleChecklist) => (
        <Button variant="ghost" size="sm" onClick={() => handleLoadChecklistItems(row.id)}>
          {t('fleet.viewItems')}
        </Button>
      ),
    },
  ];

  const checklistItemColumns: Column<ChecklistItem>[] = [
    { key: 'itemCode', header: t('fleet.itemCode'), width: 120 },
    { key: 'title', header: t('fleet.itemTitle'), width: 260 },
    { key: 'category', header: t('common.category'), width: 160 },
    {
      key: 'isPassed',
      header: t('fleet.result'),
      width: 120,
      render: (val: boolean) => (
        <Badge variant={val ? 'success' : 'error'}>
          {val ? t('fleet.pass') : t('fleet.fail')}
        </Badge>
      ),
    },
    {
      key: 'isCritical',
      header: t('fleet.critical'),
      width: 110,
      render: (val: boolean) => (val ? t('common.yes') : t('common.no')),
    },
    { key: 'note', header: t('common.notes'), width: 220 },
  ];

  const assetColumns: Column<AssetDepreciation>[] = [
    { key: 'licensePlate', header: t('fleet.licensePlate'), width: 140, sortable: true },
    {
      key: 'purchasePriceVnd',
      header: t('fleet.purchasePrice'),
      isNumeric: true,
      sortable: true,
      width: 160,
      render: (val: number) => formatCurrencyVnd(val),
    },
    {
      key: 'residualValueVnd',
      header: t('fleet.residualValue'),
      isNumeric: true,
      width: 150,
      render: (val: number) => formatCurrencyVnd(val),
    },
    {
      key: 'accumulatedDepreciationVnd',
      header: t('fleet.accumulatedDepreciation'),
      isNumeric: true,
      sortable: true,
      width: 190,
      render: (val: number) => formatCurrencyVnd(val),
    },
    {
      key: 'bookValueVnd',
      header: t('fleet.bookValue'),
      isNumeric: true,
      sortable: true,
      width: 160,
      render: (val: number) => <strong>{formatCurrencyVnd(val)}</strong>,
    },
    {
      key: 'usefulLifeMonths',
      header: t('fleet.usefulLife'),
      isNumeric: true,
      width: 130,
      render: (val: number) => `${formatNumber(val)} th`,
    },
    { key: 'depreciationMethod', header: t('fleet.method'), width: 150 },
    {
      key: 'actions',
      header: t('common.actions'),
      width: 130,
      render: (_: unknown, row: AssetDepreciation) => (
        <Button variant="ghost" size="sm" onClick={() => handleRecalculateAsset(row.id)}>
          {t('fleet.recalculate')}
        </Button>
      ),
    },
  ];

  const leaseColumns: Column<LeasedVehicle>[] = [
    { key: 'licensePlate', header: t('fleet.licensePlate'), width: 140, sortable: true },
    { key: 'lessorName', header: t('fleet.lessor'), width: 200 },
    { key: 'lessorTaxCode', header: t('fleet.taxCode'), width: 150 },
    {
      key: 'monthlyFeeVnd',
      header: t('fleet.monthlyFee'),
      isNumeric: true,
      sortable: true,
      width: 150,
      render: (val: number) => formatCurrencyVnd(val),
    },
    {
      key: 'depositAmountVnd',
      header: t('fleet.deposit'),
      isNumeric: true,
      width: 140,
      render: (val: number) => formatCurrencyVnd(val),
    },
    {
      key: 'totalContractValueVnd',
      header: t('fleet.totalValue'),
      isNumeric: true,
      sortable: true,
      width: 160,
      render: (val: number) => formatCurrencyVnd(val),
    },
    {
      key: 'contractEndUtc',
      header: t('fleet.contractEnd'),
      width: 140,
      sortable: true,
      render: (val: string) => formatDate(val),
    },
  ];

  const availabilityColumns: Column<VehicleAvailabilitySchedule>[] = [
    { key: 'licensePlate', header: t('fleet.licensePlate'), width: 140, sortable: true },
    {
      key: 'status',
      header: t('common.status'),
      width: 140,
      render: (val: number) => {
        const cfg = AVAILABILITY_STATUS[val] ?? { label: 'N/A', variant: 'neutral' as const };
        return <Badge variant={cfg.variant}>{cfg.label}</Badge>;
      },
    },
    {
      key: 'availableFromUtc',
      header: t('fleet.availableFrom'),
      width: 150,
      sortable: true,
      render: (val: string) => formatDate(val),
    },
    {
      key: 'availableToUtc',
      header: t('fleet.availableTo'),
      width: 150,
      render: (val: string) => formatDate(val),
    },
    { key: 'reason', header: t('common.description'), width: 200 },
  ];

  const tabs = [
    { id: 'documents', label: t('fleet.tab.documents'), count: documents.length },
    { id: 'trailers', label: t('fleet.tab.trailers'), count: trailers.length },
    { id: 'tires', label: t('fleet.tab.tires'), count: tires.length },
    { id: 'parts', label: t('fleet.tab.parts'), count: parts.length },
    { id: 'checklists', label: t('fleet.tab.checklists'), count: checklists.length },
    { id: 'assets', label: t('fleet.tab.assets'), count: assets.length },
    { id: 'leases', label: t('fleet.tab.leases'), count: leases.length },
    { id: 'availability', label: t('fleet.tab.availability'), count: availability.length },
  ];

  const renderTable = () => {
    const common = {
      isLoading,
      isError: Boolean(loadError),
      errorMessage: loadError ?? undefined,
      onRetry: fetchAll,
    };

    switch (activeTab) {
      case 'trailers':
        return (
          <DataTable
            data={trailerTable.items}
            columns={trailerColumns}
            rowKey={(r) => r.id}
            {...common}
            sortColumn={trailerTable.sortColumn}
            sortDirection={trailerTable.sortDirection}
            onSort={trailerTable.toggleSort}
            emptyText={t('fleet.noTrailer')}
            csvFileName={`vdbus-ro-mooc-${new Date().toISOString().slice(0, 10)}.csv`}
            pagination={{
              pageIndex: trailerTable.pageIndex,
              pageSize: trailerTable.pageSize,
              totalItems: trailerTable.totalItems,
              onPageChange: trailerTable.setPageIndex,
              onPageSizeChange: trailerTable.setPageSize,
            }}
          />
        );
      case 'tires':
        return (
          <DataTable
            data={tireTable.items}
            columns={tireColumns}
            rowKey={(r) => r.id}
            {...common}
            sortColumn={tireTable.sortColumn}
            sortDirection={tireTable.sortDirection}
            onSort={tireTable.toggleSort}
            emptyText={t('fleet.noTire')}
            csvFileName={`vdbus-lop-xe-${new Date().toISOString().slice(0, 10)}.csv`}
            pagination={{
              pageIndex: tireTable.pageIndex,
              pageSize: tireTable.pageSize,
              totalItems: tireTable.totalItems,
              onPageChange: tireTable.setPageIndex,
              onPageSizeChange: tireTable.setPageSize,
            }}
          />
        );
      case 'parts':
        return (
          <DataTable
            data={partTable.items}
            columns={partColumns}
            rowKey={(r) => r.id}
            {...common}
            sortColumn={partTable.sortColumn}
            sortDirection={partTable.sortDirection}
            onSort={partTable.toggleSort}
            emptyText={t('fleet.noPart')}
            csvFileName={`vdbus-phu-tung-${new Date().toISOString().slice(0, 10)}.csv`}
            pagination={{
              pageIndex: partTable.pageIndex,
              pageSize: partTable.pageSize,
              totalItems: partTable.totalItems,
              onPageChange: partTable.setPageIndex,
              onPageSizeChange: partTable.setPageSize,
            }}
          />
        );
      case 'checklists':
        return (
          <DataTable
            data={checklistTable.items}
            columns={checklistColumns}
            rowKey={(r) => r.id}
            {...common}
            sortColumn={checklistTable.sortColumn}
            sortDirection={checklistTable.sortDirection}
            onSort={checklistTable.toggleSort}
            emptyText={t('fleet.noChecklist')}
            csvFileName={`vdbus-checklist-${new Date().toISOString().slice(0, 10)}.csv`}
            pagination={{
              pageIndex: checklistTable.pageIndex,
              pageSize: checklistTable.pageSize,
              totalItems: checklistTable.totalItems,
              onPageChange: checklistTable.setPageIndex,
              onPageSizeChange: checklistTable.setPageSize,
            }}
          />
        );
      case 'assets':
        return (
          <DataTable
            data={assetTable.items}
            columns={assetColumns}
            rowKey={(r) => r.id}
            {...common}
            sortColumn={assetTable.sortColumn}
            sortDirection={assetTable.sortDirection}
            onSort={assetTable.toggleSort}
            emptyText={t('fleet.noAsset')}
            csvFileName={`vdbus-tai-san-${new Date().toISOString().slice(0, 10)}.csv`}
            pagination={{
              pageIndex: assetTable.pageIndex,
              pageSize: assetTable.pageSize,
              totalItems: assetTable.totalItems,
              onPageChange: assetTable.setPageIndex,
              onPageSizeChange: assetTable.setPageSize,
            }}
          />
        );
      case 'leases':
        return (
          <DataTable
            data={leaseTable.items}
            columns={leaseColumns}
            rowKey={(r) => r.id}
            {...common}
            sortColumn={leaseTable.sortColumn}
            sortDirection={leaseTable.sortDirection}
            onSort={leaseTable.toggleSort}
            emptyText={t('fleet.noLease')}
            csvFileName={`vdbus-xe-thue-${new Date().toISOString().slice(0, 10)}.csv`}
            pagination={{
              pageIndex: leaseTable.pageIndex,
              pageSize: leaseTable.pageSize,
              totalItems: leaseTable.totalItems,
              onPageChange: leaseTable.setPageIndex,
              onPageSizeChange: leaseTable.setPageSize,
            }}
          />
        );
      case 'availability':
        return (
          <DataTable
            data={availabilityTable.items}
            columns={availabilityColumns}
            rowKey={(r) => r.id}
            {...common}
            sortColumn={availabilityTable.sortColumn}
            sortDirection={availabilityTable.sortDirection}
            onSort={availabilityTable.toggleSort}
            emptyText={t('fleet.noAvailability')}
            csvFileName={`vdbus-lich-kha-dung-${new Date().toISOString().slice(0, 10)}.csv`}
            pagination={{
              pageIndex: availabilityTable.pageIndex,
              pageSize: availabilityTable.pageSize,
              totalItems: availabilityTable.totalItems,
              onPageChange: availabilityTable.setPageIndex,
              onPageSizeChange: availabilityTable.setPageSize,
            }}
          />
        );
      default:
        return (
          <DataTable
            data={documentTable.items}
            columns={documentColumns}
            rowKey={(r) => r.id}
            {...common}
            sortColumn={documentTable.sortColumn}
            sortDirection={documentTable.sortDirection}
            onSort={documentTable.toggleSort}
            emptyText={t('fleet.noDocument')}
            csvFileName={`vdbus-ho-so-phuong-tien-${new Date().toISOString().slice(0, 10)}.csv`}
            pagination={{
              pageIndex: documentTable.pageIndex,
              pageSize: documentTable.pageSize,
              totalItems: documentTable.totalItems,
              onPageChange: documentTable.setPageIndex,
              onPageSizeChange: documentTable.setPageSize,
            }}
          />
        );
    }
  };

  return (
    <div className="vdbus-page">
      <PageHeader
        title={t('fleet.title')}
        subtitle={t('fleet.subtitle')}
        breadcrumbs={[{ label: t('nav.group.fleet') }, { label: t('nav.fleet') }]}
        actions={
          <>
            <Button variant="outline" size="sm" onClick={fetchAll} disabled={isLoading}>
              <IconRefresh size={14} /> {t('common.refresh')}
            </Button>
            {activeTab === 'documents' && (
              <Button variant="primary" size="sm" onClick={() => setIsModalOpen(true)}>
                <IconPlus size={14} /> {t('fleet.createDocument')}
              </Button>
            )}
          </>
        }
      />

      <Banner variant="info" title={t('fleet.title')}>
        {t('fleet.subtitle')}
      </Banner>

      {summary && (
        <div className="vdbus-stat-row">
          <div className="vdbus-stat">
            <span className="vdbus-stat__label">{t('fleet.stat.running')}</span>
            <span className="vdbus-stat__value">{formatNumber(summary.running)}</span>
          </div>
          <div className="vdbus-stat">
            <span className="vdbus-stat__label">{t('fleet.stat.idle')}</span>
            <span className="vdbus-stat__value">{formatNumber(summary.idle)}</span>
          </div>
          <div className="vdbus-stat">
            <span className="vdbus-stat__label">{t('fleet.stat.maintenance')}</span>
            <span className="vdbus-stat__value">{formatNumber(summary.maintenance)}</span>
          </div>
          <div className="vdbus-stat">
            <span className="vdbus-stat__label">{t('fleet.stat.total')}</span>
            <span className="vdbus-stat__value">{formatNumber(summary.total)}</span>
          </div>
        </div>
      )}

      <Tabs
        items={tabs}
        activeId={activeTab}
        onChange={(id) => setActiveTab(id)}
        className="vdbus-page__tabs"
      />

      <div className="vdbus-panel">{renderTable()}</div>

      {activeTab === 'checklists' && checklistItems.length > 0 && (
        <div className="vdbus-panel">
          <h3 className="vdbus-panel__title">{t('fleet.checklistItems')}</h3>
          <DataTable
            data={checklistItemTable.items}
            columns={checklistItemColumns}
            rowKey={(r) => r.id}
            emptyText={t('fleet.noChecklist')}
            sortColumn={checklistItemTable.sortColumn}
            sortDirection={checklistItemTable.sortDirection}
            onSort={checklistItemTable.toggleSort}
            pagination={{
              pageIndex: checklistItemTable.pageIndex,
              pageSize: checklistItemTable.pageSize,
              totalItems: checklistItemTable.totalItems,
              onPageChange: checklistItemTable.setPageIndex,
              onPageSizeChange: checklistItemTable.setPageSize,
            }}
          />
        </div>
      )}

      {/* Modal tạo hồ sơ phương tiện */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={t('fleet.createDocument')}
        footer={
          <>
            <Button variant="ghost" onClick={() => setIsModalOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button variant="primary" onClick={handleCreateDocument} disabled={isSaving}>
              {isSaving ? t('app.loading') : t('common.save')}
            </Button>
          </>
        }
      >
        <div className="vdbus-form">
          <FormField label={t('fleet.licensePlate')}>
            <Input
              value={formLicensePlate}
              onChange={(e) => setFormLicensePlate(e.target.value)}
              placeholder="29C-12345"
            />
          </FormField>

          <FormField label={t('fleet.documentType')}>
            <Select
              value={formDocType}
              onChange={(e) => setFormDocType(e.target.value)}
              options={[
                { value: '1', label: t('fleet.docType.registration') },
                { value: '2', label: t('fleet.docType.inspection') },
                { value: '3', label: t('fleet.docType.insurance') },
                { value: '4', label: t('fleet.docType.other') },
              ]}
            />
          </FormField>

          <FormField label={t('fleet.documentNumber')} required>
            <Input
              value={formDocNumber}
              onChange={(e) => setFormDocNumber(e.target.value)}
              placeholder="29B-123456"
            />
          </FormField>

          <FormField label={t('fleet.issuer')}>
            <Input
              value={formIssuer}
              onChange={(e) => setFormIssuer(e.target.value)}
              placeholder="Đăng kiểm"
            />
          </FormField>

          <FormField label={t('fleet.issuedDate')}>
            <Input
              type="date"
              value={formIssuedDate}
              onChange={(e) => setFormIssuedDate(e.target.value)}
            />
          </FormField>

          <FormField label={t('fleet.expiryDate')} required>
            <Input
              type="date"
              value={formExpiryDate}
              onChange={(e) => setFormExpiryDate(e.target.value)}
            />
          </FormField>

          <FormField label={t('fleet.coverage')}>
            <Input
              type="number"
              value={formCoverage}
              onChange={(e) => setFormCoverage(e.target.value)}
              isTabular
            />
          </FormField>
        </div>
      </Modal>
    </div>
  );
};
