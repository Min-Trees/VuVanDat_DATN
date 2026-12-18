import React, { useMemo, useState } from 'react';
import {
  PageHeader,
  Button,
  DataTable,
  Column,
  Badge,
  Modal,
  FormField,
  Input,
  Select,
  IconPlus,
  IconSearch,
  IconRefresh,
  IconEdit,
  IconTrash,
  IconUpload,
  useToast,
} from '@vdbus/design-system';
import { vehiclesService } from '../services/apiService';
import { useServerTable } from '../hooks/useServerTable';
import { ConfirmModal } from '../components/ConfirmModal';
import { ImportCsvModal } from '../components/ImportCsvModal';
import { SavedViewsBar, ActiveChip } from '../components/SavedViewsBar';
import { formatIntVi, formatNumberVi, formatWeightTons } from '../utils/vnFormat';

export interface VehicleItem {
  id: string;
  licensePlate: string;
  type: number | string;
  makeModel: string;
  maxPayloadKg: number;
  cargoVolumeCbm: number;
  lengthMm: number;
  widthMm: number;
  heightMm: number;
  axleCount: number;
  fuelConsumptionLitrePer100Km: number;
  status: string;
  currentLocationLat?: number;
  currentLocationLng?: number;
  isSimulated?: boolean;
  version?: number;
}

const VEHICLE_TYPE_LABELS: Record<string, string> = {
  '1': 'Tải nhẹ (<2,5 t)',
  LightTruck: 'Tải nhẹ (<2,5 t)',
  '2': 'Tải trung (2,5–8 t)',
  MediumTruck: 'Tải trung (2,5–8 t)',
  '3': 'Tải nặng (>8 t)',
  HeavyTruck: 'Tải nặng (>8 t)',
  '4': 'Xe đông lạnh',
  Refrigerated: 'Xe đông lạnh',
  '5': 'Xe Container',
  Container: 'Xe Container',
};

const VEHICLE_TYPE_TO_NUM: Record<string, number> = {
  LightTruck: 1,
  MediumTruck: 2,
  HeavyTruck: 3,
  Refrigerated: 4,
  Container: 5,
};

const emptyVehicleForm = {
  licensePlate: '',
  type: '2',
  makeModel: '',
  maxPayloadKg: 8500,
  cargoVolumeCbm: 37.4,
  lengthMm: 7400,
  widthMm: 2350,
  heightMm: 2150,
  axleCount: 2,
  fuelConsumptionLitrePer100Km: 19.5,
  status: 'Available',
};

export const VehiclesPage: React.FC = () => {
  const { addToast } = useToast();
  const [viewMode, setViewMode] = useState<'table' | 'cards'>('table');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingVehicle, setEditingVehicle] = useState<VehicleItem | null>(null);
  const [formData, setFormData] = useState(emptyVehicleForm);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [isDirty, setIsDirty] = useState(false);
  const [confirmExitOpen, setConfirmExitOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<VehicleItem | null>(null);
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const table = useServerTable<VehicleItem, { status: string; type: string }>({
    viewKey: 'vehicles',
    defaultFilters: { status: 'ALL', type: 'ALL' },
    defaultSort: [{ key: 'licensePlate', direction: 'asc' }],
    fetcher: ({ page, pageSize, search, sort, filters }) =>
      vehiclesService.getPaged({
        page,
        pageSize,
        search,
        sort,
        status: filters.status === 'ALL' ? undefined : filters.status,
        type: filters.type === 'ALL' ? undefined : Number(filters.type),
      }),
  });

  const validate = (): boolean => {
    const errs: Record<string, string> = {};
    if (!formData.licensePlate.trim()) errs.licensePlate = 'Biển số xe là bắt buộc.';
    if (!formData.makeModel.trim()) errs.makeModel = 'Nhãn hiệu & kiểu loại là bắt buộc.';
    if (formData.maxPayloadKg <= 0) errs.maxPayloadKg = 'Tải trọng phải > 0 kg.';
    if (formData.cargoVolumeCbm < 0) errs.cargoVolumeCbm = 'Thể tích không được âm.';
    if (formData.axleCount <= 0) errs.axleCount = 'Số trục phải >= 1.';
    if (formData.fuelConsumptionLitrePer100Km <= 0) errs.fuelConsumptionLitrePer100Km = 'Định mức dầu phải > 0.';
    setFormErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const openCreate = () => {
    setEditingVehicle(null);
    setFormData(emptyVehicleForm);
    setFormErrors({});
    setIsDirty(false);
    setIsModalOpen(true);
  };

  const openEdit = (v: VehicleItem) => {
    setEditingVehicle(v);
    const typeNum = typeof v.type === 'number' ? String(v.type) : String(VEHICLE_TYPE_TO_NUM[v.type] ?? 2);
    setFormData({
      licensePlate: v.licensePlate,
      type: typeNum,
      makeModel: v.makeModel,
      maxPayloadKg: v.maxPayloadKg,
      cargoVolumeCbm: v.cargoVolumeCbm,
      lengthMm: v.lengthMm,
      widthMm: v.widthMm,
      heightMm: v.heightMm,
      axleCount: v.axleCount,
      fuelConsumptionLitrePer100Km: v.fuelConsumptionLitrePer100Km,
      status: v.status,
    });
    setFormErrors({});
    setIsDirty(false);
    setIsModalOpen(true);
  };

  const requestClose = () => {
    if (isDirty) setConfirmExitOpen(true);
    else setIsModalOpen(false);
  };

  const handleSave = async (createAnother = false) => {
    if (!validate()) return;
    setIsSaving(true);
    try {
      const payload = {
        ...formData,
        type: Number(formData.type),
        isSimulated: false,
        version: editingVehicle?.version,
      };
      if (editingVehicle) {
        await vehiclesService.updateVehicle(editingVehicle.id, payload, editingVehicle.version);
        addToast('Đã cập nhật thông số phương tiện.', 'success');
        setIsModalOpen(false);
      } else {
        await vehiclesService.createVehicle(payload);
        addToast('Đã thêm phương tiện mới vào đội xe.', 'success');
        if (createAnother) {
          setFormData(emptyVehicleForm);
          setIsDirty(false);
        } else {
          setIsModalOpen(false);
        }
      }
      await table.reload();
    } catch (err: any) {
      addToast(err?.response?.data?.message || 'Không thể lưu thông tin phương tiện.', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setIsSaving(true);
    try {
      await vehiclesService.softDelete(deleteTarget.id);
      addToast(`Đã xóa mềm xe ${deleteTarget.licensePlate}.`, 'success');
      setDeleteTarget(null);
      await table.reload();
    } catch (err: any) {
      addToast(err?.response?.data?.message || 'Không thể xóa xe.', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleBulkDelete = async () => {
    setIsSaving(true);
    try {
      await vehiclesService.bulkDelete(table.selectedKeys);
      addToast(`Đã xóa mềm ${table.selectedKeys.length} phương tiện.`, 'success');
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
    if (table.filters.type !== 'ALL') out.push({ key: 'tp', label: `Loại: ${VEHICLE_TYPE_LABELS[table.filters.type]}`, onRemove: () => table.updateFilter('type', 'ALL') });
    if (table.filters.status !== 'ALL') out.push({ key: 'st', label: `Trạng thái: ${table.filters.status}`, onRemove: () => table.updateFilter('status', 'ALL') });
    return out;
  }, [table]);

  const columns: Column<VehicleItem>[] = [
    {
      key: 'licensePlate',
      header: 'Biển kiểm soát',
      sortable: true,
      width: 140,
      render: (val) => <strong className="vdbus-cell__primary">{val}</strong>,
    },
    {
      key: 'makeModel',
      header: 'Loại & Dòng xe',
      sortable: true,
      render: (_, row) => (
        <div className="vdbus-cell">
          <div className="vdbus-cell__primary">{row.makeModel}</div>
          <div className="vdbus-cell__muted">{VEHICLE_TYPE_LABELS[String(row.type)] || String(row.type)}</div>
        </div>
      ),
    },
    {
      key: 'maxPayloadKg',
      header: 'Tải trọng / Thể tích',
      sortable: true,
      isNumeric: true,
      csvValue: (v) => v,
      render: (_, row) => (
        <div className="vdbus-cell">
          <strong className="vdbus-cell__primary">{formatWeightTons(row.maxPayloadKg)}</strong>
          <div className="vdbus-cell__muted">{formatNumberVi(row.cargoVolumeCbm, 1)} m³</div>
        </div>
      ),
    },
    {
      key: 'dimensions',
      header: 'Kích thước thùng (mm)',
      csvValue: (_, row) => `${row.lengthMm}x${row.widthMm}x${row.heightMm}`,
      render: (_, row) => (
        <span className="vdbus-cell__sub">
          {formatIntVi(row.lengthMm)} × {formatIntVi(row.widthMm)} × {formatIntVi(row.heightMm)} ({row.axleCount} trục)
        </span>
      ),
    },
    {
      key: 'fuelConsumptionLitrePer100Km',
      header: 'Định mức dầu',
      sortable: true,
      isNumeric: true,
      render: (val) => <span className="vdbus-cell__sub">{formatNumberVi(val, 1)} L/100km</span>,
    },
    {
      key: 'status',
      header: 'Trạng thái',
      sortable: true,
      align: 'center',
      render: (val) => {
        if (val === 'Available') return <Badge variant="success">Sẵn sàng</Badge>;
        if (val === 'OnTrip') return <Badge variant="info">Đang chạy</Badge>;
        if (val === 'Maintenance') return <Badge variant="warning">Bảo dưỡng</Badge>;
        return <Badge variant="neutral">Ngừng HĐ</Badge>;
      },
    },
    {
      key: 'actions',
      header: 'Thao tác',
      align: 'right',
      width: 110,
      render: (_, row) => (
        <div style={{ display: 'inline-flex', gap: '4px' }}>
          <Button variant="ghost" size="sm" onClick={() => openEdit(row)} title="Sửa xe">
            <IconEdit size={14} />
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setDeleteTarget(row)} title="Xóa mềm xe">
            <IconTrash size={14} />
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="vdbus-page">
      <PageHeader
        title="Hồ sơ Đội xe & Phương tiện"
        subtitle="Quản lý thông số kỹ thuật đăng kiểm, thể tích thùng, số trục và định mức nhiên liệu"
        badge={<Badge variant="info">{formatIntVi(table.totalCount)} Phương tiện</Badge>}
        actions={
          <div className="vdbus-toolbar__actions">
            <Button
              variant={viewMode === 'cards' ? 'secondary' : 'outline'}
              size="sm"
              onClick={() => setViewMode((m) => (m === 'table' ? 'cards' : 'table'))}
            >
              {viewMode === 'table' ? 'Xem dạng thẻ' : 'Xem dạng bảng'}
            </Button>
            <Button variant="outline" size="sm" onClick={() => table.updateFilter('status', 'Maintenance')}>
              Cần bảo dưỡng
            </Button>
            <Button variant="outline" size="sm" onClick={() => setImportOpen(true)}>
              <IconUpload size={14} /> Nhập CSV
            </Button>
            <Button variant="outline" size="sm" onClick={table.reload}>
              <IconRefresh size={14} /> Làm mới
            </Button>
            <Button variant="primary" size="sm" onClick={openCreate}>
              <IconPlus size={14} /> Thêm phương tiện
            </Button>
          </div>
        }
      />

      <div className="vdbus-toolbar">
        <div className="vdbus-toolbar__search">
          <Input
            placeholder="Tìm theo biển số, dòng xe (không cần dấu)..."
            value={table.search}
            onChange={(e) => table.setSearch(e.target.value)}
            prefixElement={<IconSearch size={14} />}
            size="sm"
          />
        </div>
        <div className="vdbus-toolbar__filter">
          <Select
            size="sm"
            value={table.filters.type}
            onChange={(e) => table.updateFilter('type', e.target.value)}
            options={[
              { value: 'ALL', label: 'Mọi loại xe' },
              { value: '1', label: 'Tải nhẹ (<2,5 t)' },
              { value: '2', label: 'Tải trung (2,5–8 t)' },
              { value: '3', label: 'Tải nặng (>8 t)' },
              { value: '4', label: 'Xe đông lạnh' },
              { value: '5', label: 'Xe Container' },
            ]}
          />
        </div>
        <div className="vdbus-toolbar__filter">
          <Select
            size="sm"
            value={table.filters.status}
            onChange={(e) => table.updateFilter('status', e.target.value)}
            options={[
              { value: 'ALL', label: 'Tất cả trạng thái' },
              { value: 'Available', label: 'Sẵn sàng' },
              { value: 'OnTrip', label: 'Đang chạy' },
              { value: 'Maintenance', label: 'Đang bảo dưỡng' },
            ]}
          />
        </div>
      </div>

      <SavedViewsBar
        chips={chips}
        savedViews={table.savedViews}
        onResetAll={table.resetAll}
        onSaveView={table.saveCurrentView}
        onApplyView={table.applySavedView}
        onDeleteView={table.deleteSavedView}
      />

      {viewMode === 'cards' ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(270px, 1fr))', gap: 'var(--vdbus-space-4)' }}>
          {table.items.map((v, idx) => {
            const estimatedFuelPct = v.status === 'Maintenance' ? 24 : 45 + ((idx * 17) % 50);
            const lowFuel = estimatedFuelPct < 30;
            return (
              <div
                key={v.id}
                style={{
                  backgroundColor: 'var(--vdbus-color-bg-surface)',
                  border: '1px solid var(--vdbus-color-border-subtle)',
                  borderRadius: 'var(--vdbus-radius-card)',
                  padding: 'var(--vdbus-space-4)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 'var(--vdbus-space-2)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <strong style={{ fontSize: 'var(--vdbus-font-size-md)', color: 'var(--vdbus-color-primary)' }}>
                    {v.licensePlate}
                  </strong>
                  <Badge variant={v.status === 'Available' ? 'success' : v.status === 'OnTrip' ? 'info' : 'warning'}>
                    {v.status === 'Available' ? 'Sẵn sàng' : v.status === 'OnTrip' ? 'Đang chạy' : 'Bảo dưỡng'}
                  </Badge>
                </div>
                <div style={{ fontSize: 'var(--vdbus-font-size-xs)', color: 'var(--vdbus-color-text-secondary)' }}>
                  {VEHICLE_TYPE_LABELS[String(v.type)]} • {v.makeModel}
                </div>
                <div style={{ fontSize: 'var(--vdbus-font-size-xs)', color: 'var(--vdbus-color-text-muted)' }}>
                  Tải trọng: <strong>{formatWeightTons(v.maxPayloadKg)}</strong> • {v.axleCount} trục
                </div>
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 'var(--vdbus-font-size-2xs)', marginBottom: '4px' }}>
                    <span>Mức nhiên liệu ước tính</span>
                    <strong style={{ color: lowFuel ? 'var(--vdbus-color-error-text)' : 'var(--vdbus-color-text-primary)' }}>
                      {estimatedFuelPct}%
                    </strong>
                  </div>
                  <div style={{ height: '6px', backgroundColor: 'var(--vdbus-color-bg-subtle)', borderRadius: 'var(--vdbus-radius-full)', overflow: 'hidden' }}>
                    <div
                      style={{
                        width: `${estimatedFuelPct}%`,
                        height: '100%',
                        backgroundColor: lowFuel ? 'var(--vdbus-color-error-text)' : 'var(--vdbus-color-primary)',
                      }}
                    />
                  </div>
                </div>
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '4px', marginTop: '4px' }}>
                  <Button variant="ghost" size="sm" onClick={() => openEdit(v)}><IconEdit size={14} /></Button>
                  <Button variant="ghost" size="sm" onClick={() => setDeleteTarget(v)}><IconTrash size={14} /></Button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <DataTable
          data={table.items}
          columns={columns}
          rowKey={(v) => v.id}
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
          columnStorageKey="vehicles_table"
          csvFileName="danh_sach_phuong_tien.csv"
          excelFileName="danh_sach_phuong_tien.xls"
          exportAllData={async () => {
            const all = await vehiclesService.getPaged({ page: 1, pageSize: 100, search: table.search });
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
      )}

      <Modal
        isOpen={isModalOpen}
        onClose={requestClose}
        title={editingVehicle ? `Cập nhật Xe ${editingVehicle.licensePlate}` : 'Thêm Phương tiện mới'}
        size="base"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={requestClose}>Hủy</Button>
            {!editingVehicle && (
              <Button variant="secondary" size="sm" isLoading={isSaving} onClick={() => handleSave(true)}>
                Lưu và tạo tiếp
              </Button>
            )}
            <Button variant="primary" size="sm" isLoading={isSaving} onClick={() => handleSave(false)}>
              {editingVehicle ? 'Cập nhật' : 'Lưu phương tiện'}
            </Button>
          </>
        }
      >
        <div className="vdbus-form-stack">
          <div className="vdbus-form-row">
            <FormField label="Biển kiểm soát" required error={formErrors.licensePlate}>
              <Input
                value={formData.licensePlate}
                onChange={(e) => { setFormData({ ...formData, licensePlate: e.target.value.toUpperCase() }); setIsDirty(true); }}
                placeholder="VD: 43C-189.24"
              />
            </FormField>
            <FormField label="Loại xe" required>
              <Select
                value={formData.type}
                onChange={(e) => { setFormData({ ...formData, type: e.target.value }); setIsDirty(true); }}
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
            <FormField label="Nhãn hiệu & Kiểu xe" required error={formErrors.makeModel}>
              <Input
                value={formData.makeModel}
                onChange={(e) => { setFormData({ ...formData, makeModel: e.target.value }); setIsDirty(true); }}
                placeholder="VD: Hino 500 FG8JJ7A"
              />
            </FormField>
            <FormField label="Trạng thái">
              <Select
                value={formData.status}
                onChange={(e) => { setFormData({ ...formData, status: e.target.value }); setIsDirty(true); }}
                options={[
                  { value: 'Available', label: 'Sẵn sàng' },
                  { value: 'OnTrip', label: 'Đang chạy' },
                  { value: 'Maintenance', label: 'Bảo dưỡng' },
                  { value: 'Inactive', label: 'Ngừng hoạt động' },
                ]}
              />
            </FormField>
          </div>
          <div className="vdbus-form-row">
            <FormField label="Tải trọng tối đa (kg)" required error={formErrors.maxPayloadKg}>
              <Input
                type="number"
                value={String(formData.maxPayloadKg)}
                onChange={(e) => { setFormData({ ...formData, maxPayloadKg: Number(e.target.value) }); setIsDirty(true); }}
              />
            </FormField>
            <FormField label="Thể tích thùng (m³)" required error={formErrors.cargoVolumeCbm}>
              <Input
                type="number"
                value={String(formData.cargoVolumeCbm)}
                onChange={(e) => { setFormData({ ...formData, cargoVolumeCbm: Number(e.target.value) }); setIsDirty(true); }}
              />
            </FormField>
          </div>
          <div className="vdbus-form-row">
            <FormField label="Số trục" required error={formErrors.axleCount}>
              <Input
                type="number"
                value={String(formData.axleCount)}
                onChange={(e) => { setFormData({ ...formData, axleCount: Number(e.target.value) }); setIsDirty(true); }}
              />
            </FormField>
            <FormField label="Định mức dầu (L/100km)" required error={formErrors.fuelConsumptionLitrePer100Km}>
              <Input
                type="number"
                value={String(formData.fuelConsumptionLitrePer100Km)}
                onChange={(e) => { setFormData({ ...formData, fuelConsumptionLitrePer100Km: Number(e.target.value) }); setIsDirty(true); }}
              />
            </FormField>
          </div>
        </div>
      </Modal>

      <ConfirmModal
        isOpen={confirmExitOpen}
        title="Xác nhận thoát biểu mẫu"
        message="Bạn có thay đổi chưa lưu. Đóng biểu mẫu này?"
        confirmLabel="Đóng không lưu"
        onConfirm={() => { setConfirmExitOpen(false); setIsModalOpen(false); }}
        onCancel={() => setConfirmExitOpen(false)}
      />

      <ConfirmModal
        isOpen={Boolean(deleteTarget)}
        title="Xóa mềm phương tiện"
        message={`Xác nhận xóa mềm xe "${deleteTarget?.licensePlate}"? Hệ thống chặn nếu xe đang chạy chuyến.`}
        confirmLabel="Xóa mềm"
        isSubmitting={isSaving}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />

      <ConfirmModal
        isOpen={bulkDeleteOpen}
        title="Xóa mềm hàng loạt"
        message={`Xác nhận xóa mềm ${table.selectedKeys.length} phương tiện đã chọn?`}
        confirmLabel={`Xóa ${table.selectedKeys.length} xe`}
        isSubmitting={isSaving}
        onConfirm={handleBulkDelete}
        onCancel={() => setBulkDeleteOpen(false)}
      />

      <ImportCsvModal
        isOpen={importOpen}
        onClose={() => setImportOpen(false)}
        title="Nhập danh sách Phương tiện từ CSV"
        templateFileName="mau_phuong_tien.csv"
        templateHeaders={['BienSo', 'LoaiXeSo(1-5)', 'NhanHieu', 'TaiTrongKg', 'TheTichM3', 'SoTruc', 'DinhMucDau']}
        sampleRow={['43C-889.12', '2', 'Hino 500 FG8JJ7A', '8500', '37.4', '2', '19.5']}
        parseRow={(cells, rowIndex) => {
          const plate = (cells[0] || '').toUpperCase();
          const payload = Number(cells[3] || 0);
          const error = !plate ? 'Thiếu biển số' : payload <= 0 ? 'Tải trọng phải > 0' : undefined;
          return {
            rowIndex,
            error,
            data: {
              licensePlate: plate,
              type: Number(cells[1] || 2),
              makeModel: cells[2] || 'Xe tải tiêu chuẩn',
              maxPayloadKg: payload,
              cargoVolumeCbm: Number(cells[4] || 30),
              lengthMm: 7400,
              widthMm: 2350,
              heightMm: 2150,
              axleCount: Number(cells[5] || 2),
              fuelConsumptionLitrePer100Km: Number(cells[6] || 18),
              status: 'Available',
              isSimulated: false,
            },
          };
        }}
        onCommit={async (validRows) => {
          await vehiclesService.importRows(validRows, false);
          addToast(`Đã nhập ${validRows.length} phương tiện.`, 'success');
          await table.reload();
        }}
      />
    </div>
  );
};
