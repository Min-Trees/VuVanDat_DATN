import React, { useEffect, useState } from 'react';
import {
  PageHeader,
  Button,
  DataTable,
  Column,
  MockDataBadge,
  Badge,
  Input,
  Select,
  Modal,
  FormField,
  IconSearch,
  IconRefresh,
  IconCheck,
  useToast,
} from '@vdbus/design-system';
import { useI18n } from '../i18n/i18nContext';
import {
  tollsService,
  tripsService,
  type TollTransaction,
  type TollReconciliationResult,
  type Trip,
} from '../services/apiService';
import { useDataTable } from '../hooks/useDataTable';
import { includesVi } from '../utils/vnFormat';
import '../styles/Page.scss';

/** Chuẩn hoá giao dịch cước từ backend (PascalCase -> camelCase). */
function normalizeToll(raw: any): TollTransaction {
  return {
    id: raw.id ?? raw.Id,
    transactionCode: raw.transactionCode ?? raw.TransactionCode ?? '',
    stationName: raw.stationName ?? raw.StationName ?? '',
    tollProvider: raw.tollProvider ?? raw.TollProvider ?? raw.provider ?? raw.Provider ?? 'VETC',
    amountVnd: raw.amountVnd ?? raw.AmountVnd ?? raw.tollAmountVnd ?? raw.TollAmountVnd ?? 0,
    passedAtUtc: raw.passedAtUtc ?? raw.PassedAtUtc ?? raw.timestamp ?? raw.Timestamp ?? '',
    isReconciled: raw.isReconciled ?? raw.IsReconciled ?? false,
    isSimulated: raw.isSimulated ?? raw.IsSimulated ?? false,
  };
}

/** Chuẩn hoá chuyến đi từ backend. */
function normalizeTrip(raw: any): Trip {
  return {
    id: raw.id ?? raw.Id,
    tripCode: raw.tripCode ?? raw.TripCode ?? '',
    orderId: raw.orderId ?? raw.OrderId ?? '',
    vehicleId: raw.vehicleId ?? raw.VehicleId ?? '',
    licensePlate: raw.licensePlate ?? raw.LicensePlate ?? '',
    driverId: raw.driverId ?? raw.DriverId ?? '',
    status: raw.status ?? raw.Status ?? '',
    startAtUtc: raw.startAtUtc ?? raw.StartAtUtc ?? null,
    endAtUtc: raw.endAtUtc ?? raw.EndAtUtc ?? null,
    totalDistanceKm: raw.totalDistanceKm ?? raw.TotalDistanceKm ?? 0,
    totalDurationMinutes: raw.totalDurationMinutes ?? raw.TotalDurationMinutes ?? 0,
    tollAmountVnd: raw.tollAmountVnd ?? raw.TollAmountVnd ?? 0,
    fuelAmountVnd: raw.fuelAmountVnd ?? raw.FuelAmountVnd ?? 0,
    driverLaborCostVnd: raw.driverLaborCostVnd ?? raw.DriverLaborCostVnd ?? 0,
    createdAtUtc: raw.createdAtUtc ?? raw.CreatedAtUtc ?? '',
  };
}

export const VetcTollPage: React.FC = () => {
  const { t, formatCurrencyVnd, formatDateTime, formatNumber } = useI18n();
  const { addToast } = useToast();

  const [transactions, setTransactions] = useState<TollTransaction[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [filterPlate, setFilterPlate] = useState('');

  // Modal doi soat theo chuyen di
  const [trips, setTrips] = useState<Trip[]>([]);
  const [isReconcileOpen, setIsReconcileOpen] = useState(false);
  const [selectedTripId, setSelectedTripId] = useState('');
  const [reconcileResult, setReconcileResult] = useState<TollReconciliationResult | null>(null);
  const [isReconciling, setIsReconciling] = useState(false);

  const table = useDataTable<TollTransaction>({ initialData: transactions, initialPageSize: 10 });

  const fetchTransactions = async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const raw = await tollsService.getTransactions();
      setTransactions(raw.map(normalizeToll));
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : 'Không thể tải giao dịch thu phí từ máy chủ.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchTransactions();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Lọc không dấu theo mã giao dịch, trạm thu phí, nhà cung cấp
  useEffect(() => {
    const needle = filterPlate.trim();
    table.setFilter(
      needle
        ? (toll) =>
            includesVi(
              `${toll.transactionCode} ${toll.stationName} ${toll.tollProvider}`,
              needle
            )
        : null
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filterPlate]);

  const openReconcile = async () => {
    setIsReconcileOpen(true);
    setReconcileResult(null);
    setSelectedTripId('');
    try {
      const raw = await tripsService.getTrips();
      setTrips(raw.map(normalizeTrip));
    } catch (err) {
      addToast(err instanceof Error ? err.message : t('app.error'), 'error');
    }
  };

  const handleReconcile = async () => {
    if (!selectedTripId) {
      addToast(t('tolls.selectTrip'), 'error');
      return;
    }
    setIsReconciling(true);
    try {
      const res = await tollsService.reconcileTrip(selectedTripId);
      setReconcileResult(res);
      addToast(t('tolls.reconcileSuccess'), 'success');
      await fetchTransactions();
    } catch (err) {
      addToast(err instanceof Error ? err.message : t('app.error'), 'error');
    } finally {
      setIsReconciling(false);
    }
  };

  const columns: Column<TollTransaction>[] = [
    {
      key: 'transactionCode',
      header: t('tolls.transactionCode'),
      width: 180,
      sortable: true,
      render: (val: string) => <span className="vdbus-cell__mono">{val}</span>,
    },
    {
      key: 'stationName',
      header: t('tolls.station'),
      render: (val: string, row: TollTransaction) => (
        <div>
          <span className="vdbus-cell__primary">{val}</span>
          <div className="vdbus-cell__sub">{row.tollProvider}</div>
        </div>
      ),
    },
    {
      key: 'amountVnd',
      header: t('common.amount'),
      isNumeric: true,
      sortable: true,
      width: 140,
      csvValue: (_v, row) => row.amountVnd,
      render: (val: number) => <span className="vdbus-cell__primary">{formatCurrencyVnd(val)}</span>,
    },
    {
      key: 'passedAtUtc',
      header: t('tolls.passedAt'),
      sortable: true,
      width: 170,
      render: (val: string) => formatDateTime(val),
    },
    {
      key: 'isReconciled',
      header: t('common.status'),
      width: 140,
      render: (val: boolean) =>
        val ? (
          <Badge variant="success">{t('tolls.reconciled')}</Badge>
        ) : (
          <Badge variant="warning">{t('tolls.unreconciled')}</Badge>
        ),
    },
    {
      key: 'isSimulated',
      header: t('common.simulatedData'),
      width: 160,
      render: (val: boolean) =>
        val ? <MockDataBadge /> : <Badge variant="success">Dữ liệu thật</Badge>,
    },
  ];

  return (
    <div className="vdbus-page">
      <PageHeader
        title={t('tolls.title')}
        subtitle={t('tolls.subtitle')}
        breadcrumbs={[
          { label: t('nav.group.finance') },
          { label: t('nav.vetc') },
        ]}
        actions={
          <>
            <Button variant="outline" size="sm" onClick={fetchTransactions} disabled={isLoading}>
              <IconRefresh size={14} /> {t('common.refresh')}
            </Button>
            <Button variant="primary" size="sm" onClick={openReconcile}>
              <IconCheck size={14} /> {t('tolls.reconcileTrip')}
            </Button>
          </>
        }
      />

      <div className="vdbus-toolbar">
        <div className="vdbus-toolbar__search">
          <Input
            size="sm"
            placeholder={t('common.search')}
            value={filterPlate}
            onChange={(e) => setFilterPlate(e.target.value)}
            prefixElement={<IconSearch size={14} />}
            aria-label={t('common.search')}
          />
        </div>
      </div>

      <div className="vdbus-panel">
        <DataTable
          data={table.items}
          columns={columns}
          rowKey={(r) => r.id}
          isLoading={isLoading}
          isError={Boolean(loadError)}
          errorMessage={loadError ?? undefined}
          onRetry={fetchTransactions}
          sortColumn={table.sortColumn}
          sortDirection={table.sortDirection}
          onSort={table.toggleSort}
          csvFileName={`vdbus-vetc-${new Date().toISOString().slice(0, 10)}.csv`}
          pagination={{
            pageIndex: table.pageIndex,
            pageSize: table.pageSize,
            totalItems: table.totalItems,
            onPageChange: table.setPageIndex,
            onPageSizeChange: table.setPageSize,
          }}
        />
      </div>

      {/* Modal doi soat theo chuyen di */}
      <Modal
        isOpen={isReconcileOpen}
        onClose={() => setIsReconcileOpen(false)}
        title={t('tolls.reconcileTrip')}
        footer={
          <>
            <Button variant="ghost" onClick={() => setIsReconcileOpen(false)}>
              {t('common.close')}
            </Button>
            <Button variant="primary" onClick={handleReconcile} disabled={isReconciling}>
              {isReconciling ? t('app.loading') : t('tolls.reconcileTrip')}
            </Button>
          </>
        }
      >
        <div className="vdbus-form">
          <FormField label={t('tolls.selectTrip')} required>
            <Select
              value={selectedTripId}
              onChange={(e) => setSelectedTripId(e.target.value)}
              options={[
                { value: '', label: `-- ${t('common.all')} --` },
                ...trips.map((trip) => ({
                  value: trip.id,
                  label: `${trip.tripCode} (${trip.licensePlate ?? trip.status})`,
                })),
              ]}
            />
          </FormField>

          {reconcileResult && (
            <div className="vdbus-form-section">
              <span className="vdbus-form-section__title">{reconcileResult.tripCode}</span>
              <div className="vdbus-cell__sub">
                {t('tolls.totalToll')}:{' '}
                <strong>{formatCurrencyVnd(reconcileResult.totalTollAmountVnd)}</strong>
              </div>
              <div className="vdbus-cell__sub">
                {t('tolls.stationCount')}: {formatNumber(reconcileResult.stationCount)}
              </div>
              {reconcileResult.isSimulated && (
                <div style={{ marginTop: 'var(--vdbus-space-2)' }}>
                  <Badge variant="mock">{t('common.simulatedData')}</Badge>
                </div>
              )}
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
};
