import React, { useMemo, useState } from 'react';
import {
  PageHeader,
  Button,
  DataTable,
  Column,
  Badge,
  Modal,
  Drawer,
  FormField,
  Input,
  Select,
  Timeline,
  TimelineStep,
  IconRefresh,
  IconSearch,
  IconTrash,
  IconEye,
  IconEdit,
  useToast,
} from '@vdbus/design-system';
import { tripsService, type TripDto } from '../services/apiService';
import { useServerTable } from '../hooks/useServerTable';
import { ConfirmModal } from '../components/ConfirmModal';
import { SavedViewsBar, type ActiveChip } from '../components/SavedViewsBar';
import {
  formatDateTimeVi,
  formatDateVi,
  formatIntVi,
  formatVnd,
  formatWeightTons,
  includesVi,
} from '../utils/vnFormat';

const TRIP_STATUS_META: Record<string, { label: string; variant: 'neutral' | 'success' | 'warning' | 'error' | 'info' }> = {
  Scheduled: { label: 'Đã lên lịch', variant: 'warning' },
  InProgress: { label: 'Đang chạy', variant: 'info' },
  Completed: { label: 'Hoàn thành', variant: 'success' },
  Cancelled: { label: 'Đã hủy', variant: 'error' },
};

function normalizeTripStatus(status: number | string | undefined): string {
  if (typeof status === 'number') {
    const map: Record<number, string> = { 1: 'Scheduled', 2: 'InProgress', 3: 'Completed', 4: 'Cancelled' };
    return map[status] ?? 'Scheduled';
  }
  return status || 'Scheduled';
}

const ORDER_TARGET_OPTIONS = [
  { value: '4', label: 'Tài xế đã nhận lệnh' },
  { value: '5', label: 'Đang đến kho lấy hàng' },
  { value: '6', label: 'Đang bốc hàng' },
  { value: '7', label: 'Đang vận chuyển giao hàng' },
  { value: '8', label: 'Đã giao hàng (có POD)' },
  { value: '9', label: 'Giao hàng một phần' },
  { value: '11', label: 'Hủy chuyến' },
];

type TripExtended = TripDto & { version?: number };

export const TripsPage: React.FC<{ onOpenTripDetail?: (tripId: string) => void }> = ({ onOpenTripDetail }) => {
  const { addToast } = useToast();
  const [detailTrip, setDetailTrip] = useState<TripExtended | null>(null);
  const [statusModalTrip, setStatusModalTrip] = useState<TripExtended | null>(null);
  const [targetOrderStatus, setTargetOrderStatus] = useState('7');
  const [statusReason, setStatusReason] = useState('');
  const [isAdvancing, setIsAdvancing] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<TripExtended | null>(null);
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const table = useServerTable<TripExtended, { status: string; routeFilter: string; fromDate: string; toDate: string }>({
    viewKey: 'trips',
    defaultFilters: { status: 'ALL', routeFilter: '', fromDate: '', toDate: '' },
    defaultSort: [{ key: 'createdAtUtc', direction: 'desc' }],
    defaultPageSize: 20,
    fetcher: ({ page, pageSize, search, sort, filters }) =>
      tripsService.getPaged({
        page,
        pageSize,
        search: search || undefined,
        sort: sort || undefined,
        status: filters.status !== 'ALL' ? filters.status : undefined,
        fromDate: filters.fromDate || undefined,
        toDate: filters.toDate || undefined,
      }),
  });

  const displayedItems = useMemo(() => {
    const rf = table.filters.routeFilter.trim();
    if (!rf) return table.items;
    return table.items.filter((t) => {
      const ord = t.orders?.[0];
      return includesVi(`${ord?.pickupAddress ?? ''} ${ord?.deliveryAddress ?? ''}`, rf);
    });
  }, [table.items, table.filters.routeFilter]);

  const handleOpenStatusModal = (trip: TripExtended) => {
    setStatusModalTrip(trip);
    setTargetOrderStatus(normalizeTripStatus(trip.status) === 'Scheduled' ? '4' : '8');
    setStatusReason('');
  };

  const handleAdvanceStatus = async () => {
    if (!statusModalTrip) return;
    setIsAdvancing(true);
    try {
      await tripsService.advanceStatus(
        statusModalTrip.id,
        Number(targetOrderStatus),
        statusReason.trim() || 'Cập nhật tiến độ chuyến từ Web Admin',
        statusModalTrip.version
      );
      addToast(`Đã cập nhật trạng thái chuyến ${statusModalTrip.tripCode}.`, 'success');
      setStatusModalTrip(null);
      await table.reload();
    } catch (err: any) {
      addToast(err?.response?.data?.message || err?.message || 'Không thể chuyển trạng thái chuyến.', 'error');
    } finally {
      setIsAdvancing(false);
    }
  };

  const handleSoftDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      await tripsService.softDelete(deleteTarget.id);
      addToast(`Đã xóa mềm chuyến ${deleteTarget.tripCode}.`, 'success');
      setDeleteTarget(null);
      await table.reload();
    } catch (err: any) {
      addToast(err?.response?.data?.message || 'Không thể xóa chuyến xe.', 'error');
    } finally {
      setIsDeleting(false);
    }
  };

  const handleBulkDelete = async () => {
    setIsDeleting(true);
    try {
      let okCount = 0;
      for (const id of table.selectedKeys) {
        try {
          await tripsService.softDelete(id);
          okCount++;
        } catch {
          // Chuyến đang chạy bị server chặn xóa
        }
      }
      addToast(`Đã xóa mềm ${okCount}/${table.selectedKeys.length} chuyến đã chọn.`, okCount > 0 ? 'success' : 'warning');
      table.setSelectedKeys([]);
      setBulkDeleteOpen(false);
      await table.reload();
    } finally {
      setIsDeleting(false);
    }
  };

  const chips: ActiveChip[] = useMemo(() => {
    const out: ActiveChip[] = [];
    if (table.search.trim()) out.push({ key: 'q', label: `Tìm: ${table.search}`, onRemove: () => table.setSearch('') });
    if (table.filters.status !== 'ALL') {
      out.push({
        key: 'status',
        label: `Trạng thái: ${TRIP_STATUS_META[table.filters.status]?.label || table.filters.status}`,
        onRemove: () => table.updateFilter('status', 'ALL'),
      });
    }
    if (table.filters.routeFilter.trim()) {
      out.push({
        key: 'route',
        label: `Tuyến: ${table.filters.routeFilter}`,
        onRemove: () => table.updateFilter('routeFilter', ''),
      });
    }
    if (table.filters.fromDate) out.push({ key: 'from', label: `Từ: ${formatDateVi(table.filters.fromDate)}`, onRemove: () => table.updateFilter('fromDate', '') });
    if (table.filters.toDate) out.push({ key: 'to', label: `Đến: ${formatDateVi(table.filters.toDate)}`, onRemove: () => table.updateFilter('toDate', '') });
    return out;
  }, [table]);

  const computeProgressPct = (row: TripExtended) => {
    const st = normalizeTripStatus(row.status);
    if (st === 'Completed') return 100;
    if (st === 'Cancelled') return 0;
    const stops = row.stops ?? [];
    if (stops.length > 0) {
      const done = stops.filter((s) => Boolean(s.actualArrivalUtc)).length;
      return Math.max(st === 'InProgress' ? 20 : 10, Math.round((done / stops.length) * 100));
    }
    return st === 'InProgress' ? 50 : 15;
  };

  const columns: Column<TripExtended>[] = [
    {
      key: 'tripCode',
      header: 'Mã chuyến',
      sortable: true,
      csvValue: (_v, row) => row.tripCode,
      render: (val: string) => <span className="vdbus-cell__mono">{val}</span>,
    },
    {
      key: 'customer',
      header: 'Khách hàng',
      csvValue: (_v, row) => row.orders?.[0]?.customer?.name ?? 'Khách B2B',
      render: (_v, row) => (
        <div>
          <div className="vdbus-cell__primary">{row.orders?.[0]?.customer?.name ?? 'Khách B2B'}</div>
          {row.orders && row.orders.length > 0 && (
            <div className="vdbus-cell__sub">{row.orders.map((o) => o.orderCode).join(', ')}</div>
          )}
        </div>
      ),
    },
    {
      key: 'route',
      header: 'Tuyến đường',
      csvValue: (_v, row) => {
        const o = row.orders?.[0];
        return o ? `${o.pickupAddress} -> ${o.deliveryAddress}` : `${row.totalDistanceKm} km`;
      },
      render: (_v, row) => {
        const o = row.orders?.[0];
        return o ? (
          <div>
            <div className="vdbus-cell__primary">{o.pickupAddress} → {o.deliveryAddress}</div>
            <div className="vdbus-cell__sub">{formatIntVi(row.totalDistanceKm)} km</div>
          </div>
        ) : (
          <span>{formatIntVi(row.totalDistanceKm)} km</span>
        );
      },
    },
    {
      key: 'vehicle',
      header: 'Biển số',
      sortable: true,
      csvValue: (_v, row) => row.vehicle?.licensePlate ?? '',
      render: (_v, row) => (
        <div>
          <span className="vdbus-cell__mono">{row.vehicle?.licensePlate ?? '—'}</span>
          {row.vehicle?.makeModel && <div className="vdbus-cell__sub">{row.vehicle.makeModel}</div>}
        </div>
      ),
    },
    {
      key: 'driver',
      header: 'Tài xế',
      sortable: true,
      csvValue: (_v, row) => row.driver?.fullName ?? '',
      render: (_v, row) => (
        <div>
          <div className="vdbus-cell__primary">{row.driver?.fullName ?? '—'}</div>
          {row.driver?.phoneNumber && <div className="vdbus-cell__sub">{row.driver.phoneNumber}</div>}
        </div>
      ),
    },
    {
      key: 'weight',
      header: 'Tải trọng',
      isNumeric: true,
      csvValue: (_v, row) => row.orders?.reduce((s, o) => s + (o.totalWeightKg ?? 0), 0) ?? 0,
      render: (_v, row) => {
        const totalKg = row.orders?.reduce((s, o) => s + (o.totalWeightKg ?? 0), 0) ?? 0;
        return <span>{formatWeightTons(totalKg)}</span>;
      },
    },
    {
      key: 'progress',
      header: 'Tiến độ',
      csvValue: (_v, row) => `${computeProgressPct(row)}%`,
      render: (_v, row) => {
        const pct = computeProgressPct(row);
        const st = normalizeTripStatus(row.status);
        const stopsDone = (row.stops ?? []).filter((s) => Boolean(s.actualArrivalUtc)).length;
        const stopsTotal = (row.stops ?? []).length;
        return (
          <div style={{ minWidth: 96 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 'var(--vdbus-font-size-2xs)', marginBottom: 4 }}>
              <span>{pct}%</span>
              {stopsTotal > 0 && <span>{stopsDone}/{stopsTotal} điểm</span>}
            </div>
            <div style={{ height: 6, borderRadius: 999, backgroundColor: 'var(--vdbus-color-border-subtle)', overflow: 'hidden' }}>
              <div
                style={{
                  width: `${pct}%`,
                  height: '100%',
                  backgroundColor: st === 'Completed' ? 'var(--vdbus-color-success)' : st === 'Cancelled' ? 'var(--vdbus-color-error)' : 'var(--vdbus-color-primary)',
                }}
              />
            </div>
          </div>
        );
      },
    },
    {
      key: 'startTimeUtc',
      header: 'ETA / Thời gian',
      sortable: true,
      csvValue: (_v, row) => formatDateTimeVi(row.endTimeUtc || row.startTimeUtc || row.createdAtUtc),
      render: (_v, row) => (
        <div>
          <div>{formatDateTimeVi(row.endTimeUtc || row.startTimeUtc || row.createdAtUtc)}</div>
          <div className="vdbus-cell__sub">Tạo: {formatDateVi(row.createdAtUtc)}</div>
        </div>
      ),
    },
    {
      key: 'freightAmount',
      header: 'Cước (₫)',
      isNumeric: true,
      csvValue: (_v, row) => row.orders?.reduce((s, o) => s + (o.freightAmountVnd ?? 0), 0) ?? 0,
      render: (_v, row) => {
        const total = row.orders?.reduce((s, o) => s + (o.freightAmountVnd ?? 0), 0) ?? 0;
        return <strong>{formatVnd(total)}</strong>;
      },
    },
    {
      key: 'status',
      header: 'Trạng thái',
      sortable: true,
      csvValue: (val) => {
        const key = normalizeTripStatus(val as any);
        return TRIP_STATUS_META[key]?.label || key;
      },
      render: (val: number | string) => {
        const key = normalizeTripStatus(val);
        const meta = TRIP_STATUS_META[key] || { label: key, variant: 'neutral' as const };
        return <Badge variant={meta.variant}>{meta.label}</Badge>;
      },
    },
    {
      key: 'actions',
      header: 'Thao tác',
      render: (_v, row) => {
        const st = normalizeTripStatus(row.status);
        return (
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => (onOpenTripDetail ? onOpenTripDetail(row.id) : setDetailTrip(row))}
              title="Xem chi tiết chuyến"
            >
              <IconEye size={13} />
            </Button>
            {st !== 'Completed' && st !== 'Cancelled' && (
              <Button variant="outline" size="sm" onClick={() => handleOpenStatusModal(row)} title="Cập nhật trạng thái">
                <IconEdit size={13} /> Trạng thái
              </Button>
            )}
            <Button variant="ghost" size="sm" onClick={() => setDeleteTarget(row)} title="Xóa mềm chuyến">
              <IconTrash size={13} />
            </Button>
          </div>
        );
      },
    },
  ];

  const buildTripTimeline = (trip: TripExtended): TimelineStep[] => {
    const st = normalizeTripStatus(trip.status);
    const stops = [...(trip.stops ?? [])].sort((a, b) => a.stopOrder - b.stopOrder);
    if (stops.length === 0) {
      return [
        { title: 'Khởi tạo chuyến xe', description: formatDateTimeVi(trip.createdAtUtc), status: 'completed' },
        {
          title: 'Thực hiện vận chuyển',
          description: trip.startTimeUtc ? `Bắt đầu ${formatDateTimeVi(trip.startTimeUtc)}` : 'Chờ xuất phát',
          status: st === 'InProgress' ? 'current' : st === 'Completed' ? 'completed' : 'upcoming',
        },
        {
          title: 'Hoàn tất giao hàng',
          description: trip.endTimeUtc ? `Kết thúc ${formatDateTimeVi(trip.endTimeUtc)}` : 'Đang dự kiến',
          status: st === 'Completed' ? 'completed' : 'upcoming',
        },
      ];
    }
    return stops.map((s) => ({
      title: `Điểm #${s.stopOrder} (${s.stopType === 'Pickup' ? 'Lấy hàng' : s.stopType === 'Delivery' ? 'Giao hàng' : 'Trạm'}) — ${s.address}`,
      description: s.actualArrivalUtc
        ? `Thực tế: ${formatDateTimeVi(s.actualArrivalUtc)}`
        : `Dự kiến: ${formatDateTimeVi(s.scheduledArrivalUtc)}`,
      status: s.actualArrivalUtc ? 'completed' : 'upcoming',
    }));
  };

  return (
    <div className="vdbus-page">
      <PageHeader
        title="Quản lý Chuyến xe"
        subtitle="Theo dõi hành trình, tiến độ điểm dừng, tải trọng, ETA và chuyển trạng thái điều vận"
        badge={<Badge variant="info">{formatIntVi(table.totalCount)} Chuyến</Badge>}
        actions={
          <Button variant="outline" size="sm" onClick={table.reload} disabled={table.isLoading}>
            <IconRefresh size={14} /> Làm mới
          </Button>
        }
      />

      <div className="vdbus-toolbar">
        <div className="vdbus-toolbar__search">
          <Input
            placeholder="Tìm theo mã chuyến, biển số, tài xế, mã đơn, khách hàng..."
            value={table.search}
            onChange={(e) => table.setSearch(e.target.value)}
            prefixElement={<IconSearch size={14} />}
            size="sm"
          />
        </div>
        <div className="vdbus-toolbar__filter">
          <Select
            size="sm"
            value={table.filters.status}
            onChange={(e) => table.updateFilter('status', e.target.value)}
            options={[
              { value: 'ALL', label: 'Tất cả trạng thái' },
              { value: 'Scheduled', label: 'Đã lên lịch' },
              { value: 'InProgress', label: 'Đang chạy' },
              { value: 'Completed', label: 'Hoàn thành' },
              { value: 'Cancelled', label: 'Đã hủy' },
            ]}
          />
        </div>
        <div className="vdbus-toolbar__filter">
          <Input
            size="sm"
            placeholder="Lọc tuyến (ví dụ: Đà Nẵng)..."
            value={table.filters.routeFilter}
            onChange={(e) => table.updateFilter('routeFilter', e.target.value)}
          />
        </div>
        <Input type="date" size="sm" value={table.filters.fromDate} onChange={(e) => table.updateFilter('fromDate', e.target.value)} aria-label="Từ ngày" />
        <Input type="date" size="sm" value={table.filters.toDate} onChange={(e) => table.updateFilter('toDate', e.target.value)} aria-label="Đến ngày" />
      </div>

      <SavedViewsBar
        chips={chips}
        savedViews={table.savedViews}
        onResetAll={table.resetAll}
        onSaveView={table.saveCurrentView}
        onApplyView={table.applySavedView}
        onDeleteView={table.deleteSavedView}
      />

      <DataTable
        data={displayedItems}
        columns={columns}
        rowKey={(t) => t.id}
        isLoading={table.isLoading}
        isError={Boolean(table.error)}
        errorMessage={table.error ?? undefined}
        onRetry={table.reload}
        sortRules={table.sortRules}
        onSortMulti={table.setSortRules}
        selectedRowKeys={table.selectedKeys}
        onSelectRow={(k, checked) =>
          table.setSelectedKeys((prev) => (checked ? [...prev, k] : prev.filter((x) => x !== k)))
        }
        onSelectAll={(checked) =>
          table.setSelectedKeys(checked ? displayedItems.map((x) => x.id) : [])
        }
        bulkActions={
          <Button variant="danger" size="sm" onClick={() => setBulkDeleteOpen(true)}>
            <IconTrash size={13} /> Xóa mềm ({table.selectedKeys.length})
          </Button>
        }
        columnStorageKey="trips_table"
        csvFileName="danh_sach_chuyen_xe.csv"
        excelFileName="danh_sach_chuyen_xe.xls"
        exportAllData={async () => {
          const res = await tripsService.getPaged({ page: 1, pageSize: 100, search: table.search });
          return res.items ?? [];
        }}
        pagination={{
          pageIndex: table.page,
          pageSize: table.pageSize,
          totalItems: table.totalCount,
          onPageChange: table.setPage,
          onPageSizeChange: table.setPageSize,
        }}
      />

      <Drawer
        isOpen={Boolean(detailTrip)}
        onClose={() => setDetailTrip(null)}
        title={detailTrip ? `Chi tiết chuyến: ${detailTrip.tripCode}` : 'Chi tiết chuyến'}
        width="540px"
      >
        {detailTrip && (
          <div className="vdbus-form-stack">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <div className="vdbus-cell__sub">Phương tiện & Tài xế</div>
                <strong>{detailTrip.vehicle?.licensePlate || '—'} · {detailTrip.driver?.fullName || '—'}</strong>
              </div>
              <Badge variant={TRIP_STATUS_META[detailTrip.status]?.variant || 'neutral'}>
                {TRIP_STATUS_META[detailTrip.status]?.label || detailTrip.status}
              </Badge>
            </div>
            <div>
              <strong>Lộ trình điểm dừng</strong>
              <div style={{ marginTop: 8 }}>
                <Timeline steps={buildTripTimeline(detailTrip)} />
              </div>
            </div>
            {detailTrip.orders && detailTrip.orders.length > 0 && (
              <div>
                <strong>Đơn hàng trên chuyến ({detailTrip.orders.length})</strong>
                <ul style={{ margin: '6px 0 0 18px', padding: 0 }}>
                  {detailTrip.orders.map((o) => (
                    <li key={o.id} style={{ marginBottom: 4 }}>
                      <span className="vdbus-cell__mono">{o.orderCode}</span> — {o.pickupAddress} → {o.deliveryAddress} ({formatWeightTons(o.totalWeightKg)})
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </Drawer>

      <Modal
        isOpen={Boolean(statusModalTrip)}
        onClose={() => setStatusModalTrip(null)}
        title={`Cập nhật trạng thái chuyến ${statusModalTrip?.tripCode ?? ''}`}
        footer={
          <>
            <Button variant="ghost" onClick={() => setStatusModalTrip(null)}>Hủy</Button>
            <Button variant="primary" onClick={handleAdvanceStatus} disabled={isAdvancing}>
              {isAdvancing ? 'Đang cập nhật...' : 'Xác nhận chuyển'}
            </Button>
          </>
        }
      >
        <div className="vdbus-form-stack">
          <FormField label="Trạng thái tiếp theo" required>
            <Select
              value={targetOrderStatus}
              onChange={(e) => setTargetOrderStatus(e.target.value)}
              options={ORDER_TARGET_OPTIONS}
            />
          </FormField>
          <FormField label="Ghi chú / Lý do">
            <Input
              value={statusReason}
              onChange={(e) => setStatusReason(e.target.value)}
              placeholder="Ví dụ: Đã giao hàng đủ kiện tại kho đích..."
            />
          </FormField>
        </div>
      </Modal>

      <ConfirmModal
        isOpen={Boolean(deleteTarget)}
        title="Xóa mềm chuyến xe"
        message={`Xác nhận xóa mềm chuyến "${deleteTarget?.tripCode}"? (Chuyến đang chạy sẽ bị chặn xóa)`}
        confirmLabel="Xóa mềm"
        isSubmitting={isDeleting}
        onConfirm={handleSoftDelete}
        onCancel={() => setDeleteTarget(null)}
      />

      <ConfirmModal
        isOpen={bulkDeleteOpen}
        title="Xóa mềm hàng loạt chuyến xe"
        message={`Xác nhận xóa mềm ${table.selectedKeys.length} chuyến đã chọn?`}
        confirmLabel={`Xóa ${table.selectedKeys.length} chuyến`}
        isSubmitting={isDeleting}
        onConfirm={handleBulkDelete}
        onCancel={() => setBulkDeleteOpen(false)}
      />
    </div>
  );
};
