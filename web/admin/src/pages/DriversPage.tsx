import React, { useEffect, useMemo, useState } from 'react';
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
import { driversService, vehiclesService, Vehicle } from '../services/apiService';
import { useServerTable } from '../hooks/useServerTable';
import { ConfirmModal } from '../components/ConfirmModal';
import { ImportCsvModal } from '../components/ImportCsvModal';
import { SavedViewsBar, ActiveChip } from '../components/SavedViewsBar';
import { formatDateVi, formatIntVi } from '../utils/vnFormat';

export interface DriverItem {
  id: string;
  fullName: string;
  phoneNumber: string;
  email: string;
  licenseNumber: string;
  licenseClass: string;
  licenseExpiryDate: string;
  status: string;
  assignedVehicleId?: string;
  assignedVehicle?: {
    licensePlate: string;
    makeModel: string;
  };
  version?: number;
}

const emptyDriverForm = {
  fullName: '',
  phoneNumber: '',
  email: '',
  licenseNumber: '',
  licenseClass: 'C',
  licenseExpiryDate: '2029-12-31',
  status: 'Available',
  assignedVehicleId: '',
};

export const DriversPage: React.FC = () => {
  const { addToast } = useToast();
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingDriver, setEditingDriver] = useState<DriverItem | null>(null);
  const [formData, setFormData] = useState(emptyDriverForm);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [isDirty, setIsDirty] = useState(false);
  const [confirmExitOpen, setConfirmExitOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<DriverItem | null>(null);
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    vehiclesService.getVehicles().then(setVehicles).catch(() => {});
  }, []);

  const table = useServerTable<DriverItem, { status: string; licenseClass: string }>({
    viewKey: 'drivers',
    defaultFilters: { status: 'ALL', licenseClass: 'ALL' },
    defaultSort: [{ key: 'fullName', direction: 'asc' }],
    fetcher: ({ page, pageSize, search, sort, filters }) =>
      driversService.getPaged({
        page,
        pageSize,
        search,
        sort,
        status: filters.status === 'ALL' ? undefined : filters.status,
        licenseClass: filters.licenseClass === 'ALL' ? undefined : filters.licenseClass,
      }),
  });

  const validate = (): boolean => {
    const errs: Record<string, string> = {};
    if (!formData.fullName.trim()) errs.fullName = 'Họ tên tài xế là bắt buộc.';
    if (!formData.phoneNumber.trim() || !/^0\d{8,10}$/.test(formData.phoneNumber.trim())) {
      errs.phoneNumber = 'Số điện thoại không hợp lệ (bắt đầu bằng 0, 9–11 số).';
    }
    if (!formData.email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())) {
      errs.email = 'Email không đúng định dạng.';
    }
    if (!formData.licenseNumber.trim() || formData.licenseNumber.trim().length < 6) {
      errs.licenseNumber = 'Số GPLX tối thiểu 6 ký tự.';
    }
    if (!formData.licenseExpiryDate) {
      errs.licenseExpiryDate = 'Ngày hết hạn GPLX là bắt buộc.';
    }
    setFormErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const openCreate = () => {
    setEditingDriver(null);
    setFormData(emptyDriverForm);
    setFormErrors({});
    setIsDirty(false);
    setIsModalOpen(true);
  };

  const openEdit = (d: DriverItem) => {
    setEditingDriver(d);
    setFormData({
      fullName: d.fullName,
      phoneNumber: d.phoneNumber,
      email: d.email,
      licenseNumber: d.licenseNumber,
      licenseClass: d.licenseClass,
      licenseExpiryDate: d.licenseExpiryDate ? d.licenseExpiryDate.split('T')[0] : '2029-12-31',
      status: d.status,
      assignedVehicleId: d.assignedVehicleId || '',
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
        licenseExpiryDate: new Date(`${formData.licenseExpiryDate}T00:00:00Z`).toISOString(),
        assignedVehicleId: formData.assignedVehicleId || null,
        version: editingDriver?.version,
      };
      if (editingDriver) {
        await driversService.updateDriver(editingDriver.id, payload, editingDriver.version);
        addToast('Đã cập nhật thông tin tài xế.', 'success');
        setIsModalOpen(false);
      } else {
        await driversService.createDriver(payload);
        addToast('Đã thêm hồ sơ tài xế mới.', 'success');
        if (createAnother) {
          setFormData(emptyDriverForm);
          setIsDirty(false);
        } else {
          setIsModalOpen(false);
        }
      }
      await table.reload();
    } catch (err: any) {
      addToast(err?.response?.data?.message || 'Không thể lưu hồ sơ tài xế.', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setIsSaving(true);
    try {
      await driversService.softDelete(deleteTarget.id);
      addToast(`Đã xóa mềm tài xế ${deleteTarget.fullName}.`, 'success');
      setDeleteTarget(null);
      await table.reload();
    } catch (err: any) {
      addToast(err?.response?.data?.message || 'Không thể xóa tài xế.', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleBulkDelete = async () => {
    setIsSaving(true);
    try {
      await driversService.bulkDelete(table.selectedKeys);
      addToast(`Đã xóa mềm ${table.selectedKeys.length} tài xế.`, 'success');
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
    if (table.filters.status !== 'ALL') out.push({ key: 'st', label: `Trạng thái: ${table.filters.status}`, onRemove: () => table.updateFilter('status', 'ALL') });
    if (table.filters.licenseClass !== 'ALL') out.push({ key: 'lic', label: `Hạng GPLX: ${table.filters.licenseClass}`, onRemove: () => table.updateFilter('licenseClass', 'ALL') });
    return out;
  }, [table]);

  const columns: Column<DriverItem>[] = [
    {
      key: 'fullName',
      header: 'Họ tên Tài xế',
      sortable: true,
      render: (_, row) => (
        <div className="vdbus-cell">
          <div className="vdbus-cell__primary">{row.fullName}</div>
          <div className="vdbus-cell__muted">{row.email}</div>
        </div>
      ),
    },
    {
      key: 'phoneNumber',
      header: 'Số điện thoại',
      sortable: true,
      render: (val) => <span className="vdbus-cell__sub">{val}</span>,
    },
    {
      key: 'licenseClass',
      header: 'Giấy phép lái xe',
      sortable: true,
      render: (_, row) => (
        <div className="vdbus-cell">
          <Badge variant="info">Hạng {row.licenseClass}</Badge>
          <div className="vdbus-cell__muted">Số: {row.licenseNumber}</div>
        </div>
      ),
    },
    {
      key: 'licenseExpiryDate',
      header: 'Hạn GPLX',
      sortable: true,
      align: 'center',
      csvValue: (v) => formatDateVi(v),
      render: (val) => {
        const isExpired = val && new Date(val).getTime() < Date.now();
        return <Badge variant={isExpired ? 'error' : 'neutral'}>{formatDateVi(val)}</Badge>;
      },
    },
    {
      key: 'assignedVehicle',
      header: 'Xe phụ trách',
      csvValue: (_, row) => row.assignedVehicle?.licensePlate ?? '',
      render: (_, row) =>
        row.assignedVehicle ? (
          <div className="vdbus-cell">
            <strong className="vdbus-cell__primary">{row.assignedVehicle.licensePlate}</strong>
            <div className="vdbus-cell__muted">{row.assignedVehicle.makeModel}</div>
          </div>
        ) : (
          <span className="vdbus-cell__muted">Chưa gán xe</span>
        ),
    },
    {
      key: 'status',
      header: 'Trạng thái',
      sortable: true,
      align: 'center',
      render: (val) => {
        if (val === 'Available') return <Badge variant="success">Sẵn sàng</Badge>;
        if (val === 'OnTrip') return <Badge variant="info">Đang chạy</Badge>;
        return <Badge variant="neutral">Nghỉ phép</Badge>;
      },
    },
    {
      key: 'actions',
      header: 'Thao tác',
      align: 'right',
      width: 110,
      render: (_, row) => (
        <div style={{ display: 'inline-flex', gap: '4px' }}>
          <Button variant="ghost" size="sm" onClick={() => openEdit(row)} title="Sửa tài xế">
            <IconEdit size={14} />
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setDeleteTarget(row)} title="Xóa mềm tài xế">
            <IconTrash size={14} />
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="vdbus-page">
      <PageHeader
        title="Hồ sơ Tài xế & Giấy phép Lái xe"
        subtitle="Quản lý đội ngũ lái xe, hạng bằng FC/C/E, thời hạn GPLX và phương tiện phụ trách"
        badge={<Badge variant="info">{formatIntVi(table.totalCount)} Tài xế</Badge>}
        actions={
          <div className="vdbus-toolbar__actions">
            <Button variant="outline" size="sm" onClick={() => setImportOpen(true)}>
              <IconUpload size={14} /> Nhập CSV
            </Button>
            <Button variant="outline" size="sm" onClick={table.reload}>
              <IconRefresh size={14} /> Làm mới
            </Button>
            <Button variant="primary" size="sm" onClick={openCreate}>
              <IconPlus size={14} /> Thêm tài xế
            </Button>
          </div>
        }
      />

      <div className="vdbus-toolbar">
        <div className="vdbus-toolbar__search">
          <Input
            placeholder="Tìm theo tên, SĐT, email, số GPLX (không cần dấu)..."
            value={table.search}
            onChange={(e) => table.setSearch(e.target.value)}
            prefixElement={<IconSearch size={14} />}
            size="sm"
          />
        </div>
        <div className="vdbus-toolbar__filter">
          <Select
            size="sm"
            value={table.filters.licenseClass}
            onChange={(e) => table.updateFilter('licenseClass', e.target.value)}
            options={[
              { value: 'ALL', label: 'Mọi hạng GPLX' },
              { value: 'FC', label: 'Hạng FC' },
              { value: 'C', label: 'Hạng C' },
              { value: 'E', label: 'Hạng E' },
              { value: 'B2', label: 'Hạng B2' },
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
              { value: 'OffDuty', label: 'Nghỉ phép' },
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

      <DataTable
        data={table.items}
        columns={columns}
        rowKey={(d) => d.id}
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
        columnStorageKey="drivers_table"
        csvFileName="danh_sach_tai_xe.csv"
        excelFileName="danh_sach_tai_xe.xls"
        exportAllData={async () => {
          const all = await driversService.getPaged({ page: 1, pageSize: 100, search: table.search });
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

      <Modal
        isOpen={isModalOpen}
        onClose={requestClose}
        title={editingDriver ? `Cập nhật Tài xế (${editingDriver.fullName})` : 'Thêm Hồ sơ Tài xế mới'}
        size="base"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={requestClose}>Hủy</Button>
            {!editingDriver && (
              <Button variant="secondary" size="sm" isLoading={isSaving} onClick={() => handleSave(true)}>
                Lưu và tạo tiếp
              </Button>
            )}
            <Button variant="primary" size="sm" isLoading={isSaving} onClick={() => handleSave(false)}>
              {editingDriver ? 'Cập nhật' : 'Lưu hồ sơ'}
            </Button>
          </>
        }
      >
        <div className="vdbus-form-stack">
          <div className="vdbus-form-row">
            <FormField label="Họ và tên" required error={formErrors.fullName}>
              <Input
                value={formData.fullName}
                onChange={(e) => { setFormData({ ...formData, fullName: e.target.value }); setIsDirty(true); }}
                placeholder="VD: Nguyễn Văn Tuấn"
              />
            </FormField>
            <FormField label="Số điện thoại" required error={formErrors.phoneNumber}>
              <Input
                value={formData.phoneNumber}
                onChange={(e) => { setFormData({ ...formData, phoneNumber: e.target.value }); setIsDirty(true); }}
              />
            </FormField>
          </div>
          <div className="vdbus-form-row">
            <FormField label="Email" required error={formErrors.email}>
              <Input
                value={formData.email}
                onChange={(e) => { setFormData({ ...formData, email: e.target.value }); setIsDirty(true); }}
              />
            </FormField>
            <FormField label="Số GPLX" required error={formErrors.licenseNumber}>
              <Input
                value={formData.licenseNumber}
                onChange={(e) => { setFormData({ ...formData, licenseNumber: e.target.value }); setIsDirty(true); }}
              />
            </FormField>
          </div>
          <div className="vdbus-form-row">
            <FormField label="Hạng bằng" required>
              <Select
                value={formData.licenseClass}
                onChange={(e) => { setFormData({ ...formData, licenseClass: e.target.value }); setIsDirty(true); }}
                options={[
                  { value: 'FC', label: 'Hạng FC (Đầu kéo Container)' },
                  { value: 'C', label: 'Hạng C (Xe tải nặng)' },
                  { value: 'E', label: 'Hạng E (Chở khách & Tải)' },
                  { value: 'B2', label: 'Hạng B2 (Xe tải nhẹ)' },
                ]}
              />
            </FormField>
            <FormField label="Ngày hết hạn GPLX" required error={formErrors.licenseExpiryDate}>
              <Input
                type="date"
                value={formData.licenseExpiryDate}
                onChange={(e) => { setFormData({ ...formData, licenseExpiryDate: e.target.value }); setIsDirty(true); }}
              />
            </FormField>
          </div>
          <FormField label="Xe phụ trách">
            <Select
              value={formData.assignedVehicleId}
              onChange={(e) => { setFormData({ ...formData, assignedVehicleId: e.target.value }); setIsDirty(true); }}
              options={[
                { value: '', label: '— Không gán xe —' },
                ...vehicles.map((v) => ({ value: v.id, label: `${v.licensePlate} — ${v.makeModel}` })),
              ]}
            />
          </FormField>
        </div>
      </Modal>

      <ConfirmModal
        isOpen={confirmExitOpen}
        title="Xác nhận thoát biểu mẫu"
        message="Bạn có thay đổi chưa được lưu. Đóng biểu mẫu này?"
        confirmLabel="Đóng không lưu"
        onConfirm={() => { setConfirmExitOpen(false); setIsModalOpen(false); }}
        onCancel={() => setConfirmExitOpen(false)}
      />

      <ConfirmModal
        isOpen={Boolean(deleteTarget)}
        title="Xóa mềm tài xế"
        message={`Xác nhận xóa mềm tài xế "${deleteTarget?.fullName}"? Hệ thống chặn nếu tài xế đang chạy chuyến.`}
        confirmLabel="Xóa mềm"
        isSubmitting={isSaving}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />

      <ConfirmModal
        isOpen={bulkDeleteOpen}
        title="Xóa mềm hàng loạt"
        message={`Xác nhận xóa mềm ${table.selectedKeys.length} tài xế đã chọn?`}
        confirmLabel={`Xóa ${table.selectedKeys.length} tài xế`}
        isSubmitting={isSaving}
        onConfirm={handleBulkDelete}
        onCancel={() => setBulkDeleteOpen(false)}
      />

      <ImportCsvModal
        isOpen={importOpen}
        onClose={() => setImportOpen(false)}
        title="Nhập danh sách Tài xế từ CSV"
        templateFileName="mau_tai_xe.csv"
        templateHeaders={['HoTen', 'SoDienThoai', 'Email', 'SoGPLX', 'HangBang', 'HanGPLX']}
        sampleRow={['Lê Văn Minh', '0905889900', 'minh.lv@vdbus.vn', '480912345678', 'FC', '2029-12-31']}
        parseRow={(cells, rowIndex) => {
          const fullName = cells[0] || '';
          const phoneNumber = cells[1] || '';
          const licenseNumber = cells[3] || '';
          const error = !fullName ? 'Thiếu họ tên' : !phoneNumber ? 'Thiếu SĐT' : !licenseNumber ? 'Thiếu số GPLX' : undefined;
          return {
            rowIndex,
            error,
            data: {
              fullName,
              phoneNumber,
              email: cells[2] || `${phoneNumber}@vdbus.vn`,
              licenseNumber,
              licenseClass: cells[4] || 'C',
              licenseExpiryDate: `${cells[5] || '2029-12-31'}T00:00:00Z`,
              status: 'Available',
            },
          };
        }}
        onCommit={async (validRows) => {
          await driversService.importRows(validRows, false);
          addToast(`Đã nhập ${validRows.length} tài xế.`, 'success');
          await table.reload();
        }}
      />
    </div>
  );
};
