import React, { useEffect, useState } from 'react';
import {
  PageHeader,
  Button,
  DataTable,
  Column,
  Badge,
  IconRefresh,
  IconArrowRight,
  useToast,
} from '@vdbus/design-system';
import { useI18n } from '../i18n/i18nContext';
import { tripsService, type Trip } from '../services/apiService';
import { useDataTable } from '../hooks/useDataTable';
import { toStatusLabel, TRIP_STATUS_LABELS } from '../utils/statusLabels';
import '../styles/Page.scss';

/** Chuẩn hoá chuyến đi từ backend (PascalCase -> camelCase). */
function normalizeTrip(raw: any): Trip {
  return {
    id: raw.id ?? raw.Id,
    tripCode: raw.tripCode ?? raw.TripCode ?? '',
    orderId: raw.orderId ?? raw.OrderId ?? '',
    vehicleId: raw.vehicleId ?? raw.VehicleId ?? '',
    licensePlate: raw.licensePlate ?? raw.LicensePlate ?? '',
    driverId: raw.driverId ?? raw.DriverId ?? '',
    status: toStatusLabel(raw.status ?? raw.Status, TRIP_STATUS_LABELS, 'scheduled'),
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

/** Chuyen phut thanh gio (phut) thanh chuoi "2 gi\u1edd 15 phut". */
function formatDuration(minutes: number, locale: string): string {
  if (!minutes) return '-';
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  if (locale === 'vi') {
    return h > 0 ? `${h} gi\u1edd ${m} ph\u00fat` : `${m} ph\u00fat`;
  }
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

export const TripsPage: React.FC = () => {
  const { t, formatCurrencyVnd, formatNumber, formatDateTime, translateStatus, locale } = useI18n();
  const { addToast } = useToast();

  const [trips, setTrips] = useState<Trip[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [advancingId, setAdvancingId] = useState<string | null>(null);

  const table = useDataTable<Trip>({ initialData: trips, initialPageSize: 10 });

  const fetchTrips = async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const raw = await tripsService.getTrips();
      setTrips(raw.map(normalizeTrip));
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Kh\u00f4ng th\u1ec3 t\u1ea3i chuy\u1ebfn \u0111i.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchTrips();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Loc theo trang thai
  useEffect(() => {
    table.setFilter(
      statusFilter === 'ALL'
        ? null
        : (trip) => trip.status.toLowerCase() === statusFilter.toLowerCase()
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter]);

  const handleAdvanceStatus = async (trip: Trip) => {
    setAdvancingId(trip.id);
    try {
      await tripsService.advanceStatus(trip.id, 8, `Hoàn thành chuyến ${trip.tripCode} từ Web Admin`);
      addToast(`${t('trips.advanceStatus')}: ${trip.tripCode}`, 'success');
      await fetchTrips();
    } catch (err) {
      addToast(err instanceof Error ? err.message : t('app.error'), 'error');
    } finally {
      setAdvancingId(null);
    }
  };

  const columns: Column<Trip>[] = [
    {
      key: 'tripCode',
      header: t('trips.tripCode'),
      width: 160,
      sortable: true,
      render: (val: string) => <span className="vdbus-cell__mono">{val}</span>,
    },
    {
      key: 'licensePlate',
      header: t('vehicles.licensePlate'),
      width: 130,
      sortable: true,
      render: (val: string, row: Trip) => (
        <div>
          <span className="vdbus-cell__primary">{val || '-'}</span>
          {row.orderId && <div className="vdbus-cell__sub">{t('trips.order')}: {row.orderId.slice(0, 8)}</div>}
        </div>
      ),
    },
    {
      key: 'status',
      header: t('common.status'),
      width: 140,
      sortable: true,
      render: (val: string) => {
        const normalized = val.toLowerCase();
        if (normalized === 'completed' || normalized === 'delivered') {
          return <Badge variant="success">{translateStatus('completed')}</Badge>;
        }
        if (normalized === 'cancelled') {
          return <Badge variant="error">{translateStatus('cancelled')}</Badge>;
        }
        if (normalized === 'inprogress' || normalized === 'intransit') {
          return <Badge variant="info">{translateStatus('inTransit')}</Badge>;
        }
        return <Badge variant="warning">{translateStatus('pending')}</Badge>;
      },
    },
    {
      key: 'startAtUtc',
      header: t('trips.startAt'),
      width: 165,
      sortable: true,
      render: (val: string | null) => (val ? formatDateTime(val) : '-'),
    },
    {
      key: 'endAtUtc',
      header: t('trips.endAt'),
      width: 165,
      sortable: true,
      render: (val: string | null) => (val ? formatDateTime(val) : '-'),
    },
    {
      key: 'totalDistanceKm',
      header: t('trips.distance'),
      isNumeric: true,
      sortable: true,
      width: 120,
      csvValue: (_v, row) => row.totalDistanceKm,
      render: (val: number) => `${formatNumber(val, 1)} km`,
    },
    {
      key: 'totalDurationMinutes',
      header: t('trips.duration'),
      isNumeric: true,
      sortable: true,
      width: 130,
      csvValue: (_v, row) => row.totalDurationMinutes,
      render: (val: number) => formatDuration(val, locale),
    },
    {
      key: 'totalCost',
      header: t('pnl.totalCost'),
      isNumeric: true,
      width: 170,
      csvValue: (_v, row) =>
        row.tollAmountVnd + row.fuelAmountVnd + row.driverLaborCostVnd,
      render: (_v: unknown, row: Trip) => (
        <span className="vdbus-cell__primary">
          {formatCurrencyVnd(
            row.tollAmountVnd + row.fuelAmountVnd + row.driverLaborCostVnd
          )}
        </span>
      ),
    },
    {
      key: 'actions',
      header: t('common.actions'),
      width: 150,
      render: (_: unknown, row: Trip) => (
        <Button
          variant="outline"
          size="sm"
          disabled={advancingId === row.id}
          onClick={() => handleAdvanceStatus(row)}
        >
          <IconArrowRight size={13} /> {t('trips.advanceStatus')}
        </Button>
      ),
    },
  ];

  return (
    <div className="vdbus-page">
      <PageHeader
        title={t('trips.title')}
        subtitle={t('trips.subtitle')}
        breadcrumbs={[
          { label: t('nav.group.operations') },
          { label: t('nav.trips') },
        ]}
        actions={
          <Button variant="outline" size="sm" onClick={fetchTrips} disabled={isLoading}>
            <IconRefresh size={14} /> {t('common.refresh')}
          </Button>
        }
      />

      <div className="vdbus-toolbar">
        <div className="vdbus-toolbar__filter">
          <select
            className="vdbus-select"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label={t('common.filter')}
          >
            <option value="ALL">{t('common.all')}</option>
            <option value="Pending">{translateStatus('pending')}</option>
            <option value="InProgress">{translateStatus('inTransit')}</option>
            <option value="Completed">{translateStatus('completed')}</option>
            <option value="Cancelled">{translateStatus('cancelled')}</option>
          </select>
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
          onRetry={fetchTrips}
          sortColumn={table.sortColumn}
          sortDirection={table.sortDirection}
          onSort={table.toggleSort}
          csvFileName={`vdbus-chuyen-di-${new Date().toISOString().slice(0, 10)}.csv`}
          pagination={{
            pageIndex: table.pageIndex,
            pageSize: table.pageSize,
            totalItems: table.totalItems,
            onPageChange: table.setPageIndex,
            onPageSizeChange: table.setPageSize,
          }}
        />
      </div>
    </div>
  );
};
