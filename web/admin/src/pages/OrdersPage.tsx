import React, { useEffect, useMemo, useState } from 'react';
import {
  PageHeader,
  Button,
  DataTable,
  Column,
  Badge,
  Drawer,
  Modal,
  FormField,
  Input,
  Select,
  Timeline,
  TimelineStep,
  IconPlus,
  IconSearch,
  IconRefresh,
  IconEdit,
  IconTrash,
  IconUpload,
  useToast,
} from '@vdbus/design-system';
import { customersService, ordersService } from '../services/apiService';
import { useServerTable } from '../hooks/useServerTable';
import { ConfirmModal } from '../components/ConfirmModal';
import { ImportCsvModal } from '../components/ImportCsvModal';
import { SavedViewsBar, ActiveChip } from '../components/SavedViewsBar';
import { formatDateTimeVi, formatIntVi, formatNumberVi, formatVnd, formatWeightTons } from '../utils/vnFormat';

export interface OrderRecord {
  id: string;
  orderCode: string;
  customerId: string;
  customer?: { id: string; name: string; phoneNumber?: string };
  requiredVehicleType?: number | string;
  pickupAddress: string;
  pickupLat: number;
  pickupLng: number;
  pickupContactName: string;
  pickupContactPhone: string;
  pickupWindowStartUtc: string;
  pickupWindowEndUtc: string;
  deliveryAddress: string;
  deliveryLat: number;
  deliveryLng: number;
  deliveryContactName: string;
  deliveryContactPhone: string;
  deliveryWindowStartUtc: string;
  deliveryWindowEndUtc: string;
  totalWeightKg: number;
  totalVolumeCbm: number;
  freightAmountVnd: number;
  status: string;
  notes?: string;
  trackingToken: string;
  tripId?: string;
  trip?: {
    id: string;
    tripCode: string;
    vehicle?: { licensePlate: string; makeModel: string };
    driver?: { fullName: string; phoneNumber: string };
  };
  podRecord?: {
    id: string;
    recipientName?: string;
    receiverName?: string;
    timestampUtc?: string;
    deliveryTimeUtc?: string;
    hashSha256: string;
    notes?: string;
  };
  createdAtUtc: string;
  version?: number;
}

const ORDER_STATUS_META: Record<string, { label: string; variant: 'neutral' | 'success' | 'warning' | 'error' | 'info' }> = {
  Draft: { label: 'Nháp', variant: 'neutral' },
  PendingDispatch: { label: 'Chờ điều xe', variant: 'warning' },
  Assigned: { label: 'Đã gán xe', variant: 'info' },
  DriverAccepted: { label: 'Tài xế đã nhận', variant: 'info' },
  InTransitToPickup: { label: 'Đang đến kho lấy', variant: 'info' },
  LoadingCargo: { label: 'Đang bốc hàng', variant: 'info' },
  InTransitDelivery: { label: 'Đang vận chuyển', variant: 'info' },
  Delivered: { label: 'Đã giao hàng', variant: 'success' },
  PartiallyDelivered: { label: 'Giao một phần', variant: 'warning' },
  Reconciled: { label: 'Đã đối soát', variant: 'success' },
  Cancelled: { label: 'Đã hủy', variant: 'error' },
};

const NEXT_STATUS: Record<string, string[]> = {
  Draft: ['PendingDispatch', 'Cancelled'],
  PendingDispatch: ['Assigned', 'Cancelled'],
  Assigned: ['DriverAccepted', 'Cancelled'],
  DriverAccepted: ['InTransitToPickup'],
  InTransitToPickup: ['LoadingCargo'],
  LoadingCargo: ['InTransitDelivery'],
  InTransitDelivery: ['Delivered', 'PartiallyDelivered'],
  PartiallyDelivered: ['Delivered', 'Reconciled'],
  Delivered: ['Reconciled'],
};

const defaultWindowStart = () => new Date().toISOString().slice(0, 16);
const defaultWindowEnd = (hoursAhead: number) => new Date(Date.now() + hoursAhead * 3600000).toISOString().slice(0, 16);

export const OrdersPage: React.FC = () => {
  const { addToast } = useToast();
  const [customers, setCustomers] = useState<{ id: string; name: string }[]>([]);
  const [selectedOrder, setSelectedOrder] = useState<OrderRecord | null>(null);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingOrder, setEditingOrder] = useState<OrderRecord | null>(null);
  const [isDirty, setIsDirty] = useState(false);
  const [confirmExitOpen, setConfirmExitOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<OrderRecord | null>(null);
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});

  const createEmptyForm = (defaultCustId = '') => ({
    customerId: defaultCustId,
    requiredVehicleType: '2',
    pickupAddress: '',
    pickupContactName: '',
    pickupContactPhone: '',
    pickupWindowStart: defaultWindowStart(),
    pickupWindowEnd: defaultWindowEnd(3),
    deliveryAddress: '',
    deliveryContactName: '',
    deliveryContactPhone: '',
    deliveryWindowStart: defaultWindowEnd(4),
    deliveryWindowEnd: defaultWindowEnd(8),
    totalWeightKg: 5000,
    totalVolumeCbm: 15,
    freightAmountVnd: 4500000,
    notes: '',
  });

  const [formData, setFormData] = useState(createEmptyForm());

  useEffect(() => {
    customersService
      .getCustomers()
      .then((list) => {
        setCustomers(list);
        if (list.length > 0) {
          setFormData((prev) => (prev.customerId ? prev : { ...prev, customerId: list[0].id }));
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const handler = () => openCreate();
    window.addEventListener('vdbus:open-create-order', handler);
    return () => window.removeEventListener('vdbus:open-create-order', handler);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [customers]);

  const table = useServerTable<OrderRecord, { status: string; customerId: string; fromDate: string; toDate: string }>({
    viewKey: 'orders',
    defaultFilters: { status: 'ALL', customerId: 'ALL', fromDate: '', toDate: '' },
    defaultSort: [{ key: 'createdAtUtc', direction: 'desc' }],
    fetcher: ({ page, pageSize, search, sort, filters }) =>
      ordersService.getPaged({
        page,
        pageSize,
        search,
        sort,
        status: filters.status === 'ALL' ? undefined : filters.status,
        customerId: filters.customerId === 'ALL' ? undefined : filters.customerId,
        fromDate: filters.fromDate ? new Date(`${filters.fromDate}T00:00:00Z`).toISOString() : undefined,
        toDate: filters.toDate ? new Date(`${filters.toDate}T23:59:59Z`).toISOString() : undefined,
      }),
  });

  const validate = (): boolean => {
    const errs: Record<string, string> = {};
    if (!formData.customerId) errs.customerId = 'Vui lòng chọn khách hàng.';
    if (!formData.pickupAddress.trim()) errs.pickupAddress = 'Địa chỉ lấy hàng là bắt buộc.';
    if (!formData.deliveryAddress.trim()) errs.deliveryAddress = 'Địa chỉ giao hàng là bắt buộc.';
    if (!formData.pickupContactName.trim()) errs.pickupContactName = 'Tên người gửi là bắt buộc.';
    if (!/^0\d{8,10}$/.test(formData.pickupContactPhone.trim())) errs.pickupContactPhone = 'SĐT lấy hàng không hợp lệ.';
    if (!formData.deliveryContactName.trim()) errs.deliveryContactName = 'Tên người nhận là bắt buộc.';
    if (!/^0\d{8,10}$/.test(formData.deliveryContactPhone.trim())) errs.deliveryContactPhone = 'SĐT giao hàng không hợp lệ.';
    if (formData.totalWeightKg <= 0) errs.totalWeightKg = 'Trọng lượng hàng phải > 0 kg.';
    if (formData.freightAmountVnd < 0) errs.freightAmountVnd = 'Cước vận chuyển không được âm.';
    if (new Date(formData.deliveryWindowEnd).getTime() < new Date(formData.pickupWindowStart).getTime()) {
      errs.deliveryWindowEnd = 'Giờ giao hàng phải sau hoặc bằng giờ lấy hàng.';
    }
    setFormErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const openCreate = () => {
    setEditingOrder(null);
    setFormData(createEmptyForm(customers[0]?.id || ''));
    setFormErrors({});
    setIsDirty(false);
    setIsModalOpen(true);
  };

  const openEdit = (o: OrderRecord) => {
    setEditingOrder(o);
    setFormData({
      customerId: o.customerId,
      requiredVehicleType: String(o.requiredVehicleType ?? '2'),
      pickupAddress: o.pickupAddress,
      pickupContactName: o.pickupContactName,
      pickupContactPhone: o.pickupContactPhone,
      pickupWindowStart: o.pickupWindowStartUtc.slice(0, 16),
      pickupWindowEnd: o.pickupWindowEndUtc.slice(0, 16),
      deliveryAddress: o.deliveryAddress,
      deliveryContactName: o.deliveryContactName,
      deliveryContactPhone: o.deliveryContactPhone,
      deliveryWindowStart: o.deliveryWindowStartUtc.slice(0, 16),
      deliveryWindowEnd: o.deliveryWindowEndUtc.slice(0, 16),
      totalWeightKg: o.totalWeightKg,
      totalVolumeCbm: o.totalVolumeCbm,
      freightAmountVnd: o.freightAmountVnd,
      notes: o.notes || '',
    });
    setFormErrors({});
    setIsDirty(false);
    setIsModalOpen(true);
  };

  const requestClose = () => {
    if (isDirty) setConfirmExitOpen(true);
    else setIsModalOpen(false);
  };

  const handleSave = async (opts: { isDraft?: boolean; createAnother?: boolean } = {}) => {
    if (!validate()) return;
    setIsSaving(true);
    try {
      const payload = {
        customerId: formData.customerId,
        requiredVehicleType: Number(formData.requiredVehicleType),
        pickupAddress: formData.pickupAddress,
        pickupLat: 16.0752,
        pickupLng: 108.1524,
        pickupContactName: formData.pickupContactName,
        pickupContactPhone: formData.pickupContactPhone,
        pickupWindowStartUtc: new Date(formData.pickupWindowStart).toISOString(),
        pickupWindowEndUtc: new Date(formData.pickupWindowEnd).toISOString(),
        deliveryAddress: formData.deliveryAddress,
        deliveryLat: 16.0682,
        deliveryLng: 108.2124,
        deliveryContactName: formData.deliveryContactName,
        deliveryContactPhone: formData.deliveryContactPhone,
        deliveryWindowStartUtc: new Date(formData.deliveryWindowStart).toISOString(),
        deliveryWindowEndUtc: new Date(formData.deliveryWindowEnd).toISOString(),
        totalWeightKg: Number(formData.totalWeightKg),
        totalVolumeCbm: Number(formData.totalVolumeCbm),
        freightAmountVnd: Number(formData.freightAmountVnd),
        notes: formData.notes,
        isDraft: Boolean(opts.isDraft),
        version: editingOrder?.version,
      };
      if (editingOrder) {
        await ordersService.updateOrder(editingOrder.id, payload, editingOrder.version);
        addToast('Đã cập nhật đơn hàng.', 'success');
        setIsModalOpen(false);
      } else {
        await ordersService.createOrder(payload);
        addToast(opts.isDraft ? 'Đã lưu đơn nháp.' : 'Đã tạo đơn hàng mới.', 'success');
        if (opts.createAnother) {
          setFormData(createEmptyForm(formData.customerId));
          setIsDirty(false);
        } else {
          setIsModalOpen(false);
        }
      }
      await table.reload();
    } catch (err: any) {
      addToast(err?.response?.data?.message || 'Không thể lưu đơn hàng.', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setIsSaving(true);
    try {
      await ordersService.softDelete(deleteTarget.id);
      addToast(`Đã xóa mềm đơn ${deleteTarget.orderCode}.`, 'success');
      setDeleteTarget(null);
      await table.reload();
    } catch (err: any) {
      addToast(err?.response?.data?.message || 'Không thể xóa đơn hàng.', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleTransition = async (row: OrderRecord) => {
    const options = NEXT_STATUS[row.status] ?? [];
    if (options.length === 0) {
      addToast(`Trạng thái "${row.status}" không có bước tiếp theo.`, 'warning');
      return;
    }
    const choice = window.prompt(
      `Chuyển đơn ${row.orderCode} sang trạng thái:\n${options.map((s, i) => `${i + 1}. ${ORDER_STATUS_META[s]?.label ?? s}`).join('\n')}\n\nNhập số thứ tự:`,
      '1',
    );
    if (choice === null) return;
    const index = Number(choice) - 1;
    const target = options[index];
    if (!target) {
      addToast('Lựa chọn không hợp lệ.', 'error');
      return;
    }
    setIsSaving(true);
    try {
      await ordersService.transition(row.id, target, 'Chuyển trạng thái từ điều vận', row.version);
      addToast(`Đã chuyển đơn ${row.orderCode} sang ${ORDER_STATUS_META[target]?.label ?? target}.`, 'success');
      await table.reload();
    } catch (err: any) {
      addToast(err?.response?.data?.message || 'Không thể chuyển trạng thái.', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleBulkDelete = async () => {
    setIsSaving(true);
    try {
      await ordersService.bulkDelete(table.selectedKeys);
      addToast(`Đã xóa mềm ${table.selectedKeys.length} đơn hàng.`, 'success');
      table.setSelectedKeys([]);
      setBulkDeleteOpen(false);
      await table.reload();
    } catch (err: any) {
      addToast(err?.response?.data?.message || 'Không thể xóa hàng loạt.', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const chips: ActiveChip[] = useMemo(() => {
    const out: ActiveChip[] = [];
    if (table.search.trim()) out.push({ key: 'q', label: `Tìm: ${table.search}`, onRemove: () => table.setSearch('') });
    if (table.filters.status !== 'ALL') out.push({ key: 'st', label: `Trạng thái: ${ORDER_STATUS_META[table.filters.status]?.label ?? table.filters.status}`, onRemove: () => table.updateFilter('status', 'ALL') });
    if (table.filters.customerId !== 'ALL') {
      const cust = customers.find((c) => c.id === table.filters.customerId);
      out.push({ key: 'cust', label: `KH: ${cust?.name ?? '...'}`, onRemove: () => table.updateFilter('customerId', 'ALL') });
    }
    if (table.filters.fromDate || table.filters.toDate) {
      out.push({ key: 'dt', label: `Ngày: ${table.filters.fromDate || '...'} → ${table.filters.toDate || '...'}`, onRemove: () => { table.updateFilter('fromDate', ''); table.updateFilter('toDate', ''); } });
    }
    return out;
  }, [table, customers]);

  const buildOrderTimeline = (o: OrderRecord): TimelineStep[] => {
    const isCompleted = ['Delivered', 'PartiallyDelivered', 'Reconciled'].includes(o.status);
    const isInTransit = ['InTransitToPickup', 'LoadingCargo', 'InTransitDelivery'].includes(o.status) || isCompleted;
    const isAssigned = Boolean(o.tripId) || isInTransit;
    return [
      { title: 'Tiếp nhận đơn hàng', description: `${o.customer?.name || 'Khách hàng'} tạo đơn`, timestamp: formatDateTimeVi(o.createdAtUtc), status: 'completed' },
      { title: 'Điều phối & Gán xe', description: o.trip ? `Xe ${o.trip.vehicle?.licensePlate} (${o.trip.driver?.fullName})` : 'Đang chờ điều độ', status: isAssigned ? 'completed' : 'current' },
      { title: 'Vận chuyển trên tuyến', description: `${o.pickupAddress} → ${o.deliveryAddress}`, status: isCompleted ? 'completed' : isInTransit ? 'current' : 'upcoming' },
      { title: 'Hoàn tất giao nhận (ePOD)', description: o.podRecord ? `Người nhận: ${o.podRecord.recipientName || o.podRecord.receiverName}` : 'Chờ ký nhận', timestamp: o.podRecord ? formatDateTimeVi(o.podRecord.timestampUtc || o.podRecord.deliveryTimeUtc) : undefined, status: isCompleted ? 'completed' : 'upcoming' },
    ];
  };

  const columns: Column<OrderRecord>[] = [
    {
      key: 'orderCode',
      header: 'Mã đơn',
      sortable: true,
      width: 150,
      render: (_, row) => (
        <div className="vdbus-cell">
          <button
            type="button"
            className="vdbus-cell__primary"
            style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', textAlign: 'left', color: 'var(--vdbus-color-primary)', fontWeight: 600 }}
            onClick={() => { setSelectedOrder(row); setIsDrawerOpen(true); }}
          >
            {row.orderCode}
          </button>
          <div className="vdbus-cell__muted">{formatDateTimeVi(row.createdAtUtc)}</div>
        </div>
      ),
    },
    {
      key: 'customer',
      header: 'Khách hàng',
      sortable: true,
      csvValue: (_, row) => row.customer?.name || '',
      render: (_, row) => (
        <div className="vdbus-cell">
          <div className="vdbus-cell__primary">{row.customer?.name || 'Khách hàng B2B'}</div>
          <div className="vdbus-cell__muted">{row.pickupContactPhone}</div>
        </div>
      ),
    },
    {
      key: 'route',
      header: 'Tuyến Lấy → Giao',
      csvValue: (_, row) => `${row.pickupAddress} -> ${row.deliveryAddress}`,
      render: (_, row) => (
        <div className="vdbus-cell">
          <div className="vdbus-cell__sub">{row.pickupAddress}</div>
          <div className="vdbus-cell__muted">→ {row.deliveryAddress}</div>
        </div>
      ),
    },
    {
      key: 'totalWeightKg',
      header: 'Tải trọng / Thể tích',
      sortable: true,
      isNumeric: true,
      render: (_, row) => (
        <div className="vdbus-cell">
          <strong className="vdbus-cell__primary">{formatWeightTons(row.totalWeightKg)}</strong>
          <div className="vdbus-cell__muted">{formatNumberVi(row.totalVolumeCbm, 1)} m³</div>
        </div>
      ),
    },
    {
      key: 'freightAmountVnd',
      header: 'Cước vận chuyển',
      sortable: true,
      isNumeric: true,
      render: (val) => <strong className="vdbus-cell__primary">{formatVnd(val)}</strong>,
    },
    {
      key: 'status',
      header: 'Trạng thái',
      sortable: true,
      align: 'center',
      render: (val) => {
        const meta = ORDER_STATUS_META[val] || { label: val, variant: 'neutral' as const };
        return <Badge variant={meta.variant}>{meta.label}</Badge>;
      },
    },
    {
      key: 'actions',
      header: 'Thao tác',
      align: 'right',
      width: 140,
      render: (_, row) => (
        <div style={{ display: 'inline-flex', gap: '4px' }}>
          <Button variant="outline" size="sm" onClick={() => { setSelectedOrder(row); setIsDrawerOpen(true); }}>
            Chi tiết
          </Button>
          <Button variant="ghost" size="sm" onClick={() => openEdit(row)} title="Sửa đơn"><IconEdit size={14} /></Button>
          <Button variant="outline" size="sm" onClick={() => handleTransition(row)} title="Chuyển trạng thái">Chuyển</Button>
          <Button variant="ghost" size="sm" onClick={() => setDeleteTarget(row)} title="Xóa mềm"><IconTrash size={14} /></Button>
        </div>
      ),
    },
  ];

  return (
    <div className="vdbus-page">
      <PageHeader
        title="Quản lý Đơn hàng Vận tải"
        subtitle="Theo dõi vòng đời đơn hàng, trọng tải, cửa sổ lấy/giao và chứng từ giao nhận"
        badge={<Badge variant="info">{formatIntVi(table.totalCount)} Đơn hàng</Badge>}
        actions={
          <div className="vdbus-toolbar__actions">
            <Button variant="outline" size="sm" onClick={() => setImportOpen(true)}>
              <IconUpload size={14} /> Nhập CSV
            </Button>
            <Button variant="outline" size="sm" onClick={table.reload}>
              <IconRefresh size={14} /> Làm mới
            </Button>
            <Button variant="primary" size="sm" onClick={openCreate}>
              <IconPlus size={14} /> Tạo đơn hàng
            </Button>
          </div>
        }
      />

      <div className="vdbus-toolbar">
        <div className="vdbus-toolbar__search">
          <Input
            placeholder="Tìm theo mã đơn, khách hàng, địa chỉ, SĐT (không cần dấu)..."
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
              ...Object.entries(ORDER_STATUS_META).map(([k, v]) => ({ value: k, label: v.label })),
            ]}
          />
        </div>
        <div className="vdbus-toolbar__filter">
          <Select
            size="sm"
            value={table.filters.customerId}
            onChange={(e) => table.updateFilter('customerId', e.target.value)}
            options={[
              { value: 'ALL', label: 'Tất cả khách hàng' },
              ...customers.map((c) => ({ value: c.id, label: c.name })),
            ]}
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
        data={table.items}
        columns={columns}
        rowKey={(o) => o.id}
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
          table.setSelectedKeys(checked ? table.items.map((x) => x.id) : [])
        }
        bulkActions={
          <Button variant="danger" size="sm" onClick={() => setBulkDeleteOpen(true)}>
            <IconTrash size={13} /> Xóa đã chọn
          </Button>
        }
        columnStorageKey="orders_table"
        csvFileName="danh_sach_don_hang.csv"
        excelFileName="danh_sach_don_hang.xls"
        exportAllData={async () => {
          const all = await ordersService.getPaged({ page: 1, pageSize: 100, search: table.search });
          return all.items ?? [];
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
        isOpen={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
        title={selectedOrder ? `Chi tiết Đơn hàng: ${selectedOrder.orderCode}` : 'Chi tiết Đơn hàng'}
        width="540px"
      >
        {selectedOrder && (
          <div className="vdbus-form-stack">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <div className="vdbus-cell__muted">Khách hàng</div>
                <strong>{selectedOrder.customer?.name || 'Khách hàng B2B'}</strong>
              </div>
              <Badge variant={ORDER_STATUS_META[selectedOrder.status]?.variant || 'neutral'}>
                {ORDER_STATUS_META[selectedOrder.status]?.label || selectedOrder.status}
              </Badge>
            </div>
            <div>
              <strong>Tiến trình vận chuyển</strong>
              <div style={{ marginTop: '8px' }}>
                <Timeline steps={buildOrderTimeline(selectedOrder)} />
              </div>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--vdbus-space-3)', fontSize: 'var(--vdbus-font-size-sm)' }}>
              <div><div className="vdbus-cell__muted">Trọng lượng</div><strong>{formatWeightTons(selectedOrder.totalWeightKg)}</strong></div>
              <div><div className="vdbus-cell__muted">Cước vận chuyển</div><strong>{formatVnd(selectedOrder.freightAmountVnd)}</strong></div>
            </div>
            <div className="vdbus-cell__muted" style={{ wordBreak: 'break-all' }}>
              Token tra cứu chủ hàng: <code>{selectedOrder.trackingToken}</code>
            </div>
          </div>
        )}
      </Drawer>

      <Modal
        isOpen={isModalOpen}
        onClose={requestClose}
        title={editingOrder ? `Cập nhật Đơn ${editingOrder.orderCode}` : 'Tạo Đơn hàng Vận chuyển mới'}
        size="lg"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={requestClose}>Hủy</Button>
            {!editingOrder && (
              <>
                <Button variant="outline" size="sm" isLoading={isSaving} onClick={() => handleSave({ isDraft: true })}>
                  Lưu nháp
                </Button>
                <Button variant="secondary" size="sm" isLoading={isSaving} onClick={() => handleSave({ createAnother: true })}>
                  Lưu và tạo tiếp
                </Button>
              </>
            )}
            <Button variant="primary" size="sm" isLoading={isSaving} onClick={() => handleSave()}>
              {editingOrder ? 'Cập nhật đơn' : 'Phát hành đơn hàng'}
            </Button>
          </>
        }
      >
        <div className="vdbus-form-stack">
          <div className="vdbus-form-row">
            <FormField label="Khách hàng" required error={formErrors.customerId}>
              <Select
                value={formData.customerId}
                onChange={(e) => { setFormData({ ...formData, customerId: e.target.value }); setIsDirty(true); }}
                options={customers.map((c) => ({ value: c.id, label: c.name }))}
              />
            </FormField>
            <FormField label="Loại xe yêu cầu" required>
              <Select
                value={formData.requiredVehicleType}
                onChange={(e) => { setFormData({ ...formData, requiredVehicleType: e.target.value }); setIsDirty(true); }}
                options={[
                  { value: '1', label: 'Tải nhẹ (<2,5 t)' },
                  { value: '2', label: 'Tải trung (2,5–8 t)' },
                  { value: '3', label: 'Tải nặng (>8 t)' },
                  { value: '4', label: 'Xe đông lạnh' },
                  { value: '5', label: 'Xe Container' },
                ]}
              />
            </FormField>
          </div>
          <div className="vdbus-form-row">
            <FormField label="Địa chỉ lấy hàng" required error={formErrors.pickupAddress}>
              <Input value={formData.pickupAddress} onChange={(e) => { setFormData({ ...formData, pickupAddress: e.target.value }); setIsDirty(true); }} />
            </FormField>
            <FormField label="Địa chỉ giao hàng" required error={formErrors.deliveryAddress}>
              <Input value={formData.deliveryAddress} onChange={(e) => { setFormData({ ...formData, deliveryAddress: e.target.value }); setIsDirty(true); }} />
            </FormField>
          </div>
          <div className="vdbus-form-row">
            <FormField label="Người liên hệ lấy hàng" required error={formErrors.pickupContactName}>
              <Input value={formData.pickupContactName} onChange={(e) => { setFormData({ ...formData, pickupContactName: e.target.value }); setIsDirty(true); }} />
            </FormField>
            <FormField label="SĐT lấy hàng" required error={formErrors.pickupContactPhone}>
              <Input value={formData.pickupContactPhone} onChange={(e) => { setFormData({ ...formData, pickupContactPhone: e.target.value }); setIsDirty(true); }} />
            </FormField>
          </div>
          <div className="vdbus-form-row">
            <FormField label="Người nhận hàng" required error={formErrors.deliveryContactName}>
              <Input value={formData.deliveryContactName} onChange={(e) => { setFormData({ ...formData, deliveryContactName: e.target.value }); setIsDirty(true); }} />
            </FormField>
            <FormField label="SĐT người nhận" required error={formErrors.deliveryContactPhone}>
              <Input value={formData.deliveryContactPhone} onChange={(e) => { setFormData({ ...formData, deliveryContactPhone: e.target.value }); setIsDirty(true); }} />
            </FormField>
          </div>
          <div className="vdbus-form-row">
            <FormField label="Giờ lấy hàng từ" required>
              <Input type="datetime-local" value={formData.pickupWindowStart} onChange={(e) => { setFormData({ ...formData, pickupWindowStart: e.target.value }); setIsDirty(true); }} />
            </FormField>
            <FormField label="Hạn giao hàng" required error={formErrors.deliveryWindowEnd}>
              <Input type="datetime-local" value={formData.deliveryWindowEnd} onChange={(e) => { setFormData({ ...formData, deliveryWindowEnd: e.target.value }); setIsDirty(true); }} />
            </FormField>
          </div>
          <div className="vdbus-form-row">
            <FormField label="Trọng lượng (kg)" required error={formErrors.totalWeightKg}>
              <Input type="number" value={String(formData.totalWeightKg)} onChange={(e) => { setFormData({ ...formData, totalWeightKg: Number(e.target.value) }); setIsDirty(true); }} />
            </FormField>
            <FormField label="Cước vận chuyển (VND)" required error={formErrors.freightAmountVnd}>
              <Input type="number" value={String(formData.freightAmountVnd)} onChange={(e) => { setFormData({ ...formData, freightAmountVnd: Number(e.target.value) }); setIsDirty(true); }} />
            </FormField>
          </div>
        </div>
      </Modal>

      <ConfirmModal
        isOpen={confirmExitOpen}
        title="Xác nhận thoát biểu mẫu"
        message="Bạn có thay đổi chưa lưu. Đóng biểu mẫu đơn hàng?"
        confirmLabel="Đóng không lưu"
        onConfirm={() => { setConfirmExitOpen(false); setIsModalOpen(false); }}
        onCancel={() => setConfirmExitOpen(false)}
      />

      <ConfirmModal
        isOpen={Boolean(deleteTarget)}
        title="Xóa mềm đơn hàng"
        message={`Xác nhận xóa mềm đơn "${deleteTarget?.orderCode}"?`}
        confirmLabel="Xóa mềm"
        isSubmitting={isSaving}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />

      <ConfirmModal
        isOpen={bulkDeleteOpen}
        title="Xóa mềm hàng loạt"
        message={`Xác nhận xóa mềm ${table.selectedKeys.length} đơn hàng đã chọn?`}
        confirmLabel={`Xóa ${table.selectedKeys.length} đơn`}
        isSubmitting={isSaving}
        onConfirm={handleBulkDelete}
        onCancel={() => setBulkDeleteOpen(false)}
      />

      <ImportCsvModal
        isOpen={importOpen}
        onClose={() => setImportOpen(false)}
        title="Nhập danh sách Đơn hàng từ CSV"
        templateFileName="mau_don_hang.csv"
        templateHeaders={['DiemLayHang', 'DiemGiaoHang', 'LienHeLay', 'SdtLay', 'LienHeGiao', 'SdtGiao', 'TaiTrongKg', 'CuocVnd']}
        sampleRow={['KCN Hòa Khánh Đà Nẵng', 'KKT Dung Quất Quảng Ngãi', 'Anh Hùng', '0905123456', 'Anh Trọng', '0912345678', '6500', '8500000']}
        parseRow={(cells, rowIndex) => {
          const weight = Number(cells[6] || 0);
          const error = !cells[0] ? 'Thiếu điểm lấy' : !cells[1] ? 'Thiếu điểm giao' : weight <= 0 ? 'Trọng lượng <= 0' : undefined;
          return {
            rowIndex,
            error,
            data: {
              customerId: customers[0]?.id || '',
              requiredVehicleType: 2,
              pickupAddress: cells[0] || '',
              deliveryAddress: cells[1] || '',
              pickupContactName: cells[2] || 'Thủ kho gửi',
              pickupContactPhone: cells[3] || '0905123456',
              deliveryContactName: cells[4] || 'Thủ kho nhận',
              deliveryContactPhone: cells[5] || '0912345678',
              pickupWindowStartUtc: new Date().toISOString(),
              pickupWindowEndUtc: new Date(Date.now() + 3 * 3600000).toISOString(),
              deliveryWindowStartUtc: new Date(Date.now() + 4 * 3600000).toISOString(),
              deliveryWindowEndUtc: new Date(Date.now() + 8 * 3600000).toISOString(),
              totalWeightKg: weight,
              totalVolumeCbm: Math.round(weight / 350),
              freightAmountVnd: Number(cells[7] || 0),
            },
          };
        }}
        onCommit={async (validRows) => {
          await ordersService.importRows(validRows, false);
          addToast(`Đã nhập ${validRows.length} đơn hàng.`, 'success');
          await table.reload();
        }}
      />
    </div>
  );
};
