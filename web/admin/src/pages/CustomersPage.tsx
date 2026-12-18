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
import { customersService } from '../services/apiService';
import { useServerTable } from '../hooks/useServerTable';
import { ConfirmModal } from '../components/ConfirmModal';
import { ImportCsvModal } from '../components/ImportCsvModal';
import { SavedViewsBar, ActiveChip } from '../components/SavedViewsBar';
import { formatVnd, formatIntVi } from '../utils/vnFormat';

export interface CustomerItem {
  id: string;
  code?: string;
  name: string;
  taxCode: string;
  contactPerson: string;
  phoneNumber: string;
  email: string;
  address: string;
  creditLimitVnd: number;
  paymentTermDays: number;
  isActive: boolean;
  version?: number;
}

const emptyForm = {
  code: '',
  name: '',
  taxCode: '',
  contactPerson: '',
  phoneNumber: '',
  email: '',
  address: '',
  creditLimitVnd: 200000000,
  paymentTermDays: 30,
  isActive: true,
};

export const CustomersPage: React.FC = () => {
  const { addToast } = useToast();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<CustomerItem | null>(null);
  const [formData, setFormData] = useState(emptyForm);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [isDirty, setIsDirty] = useState(false);
  const [confirmExitOpen, setConfirmExitOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<CustomerItem | null>(null);
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const table = useServerTable<CustomerItem, { activeFilter: string }>({
    viewKey: 'customers',
    defaultFilters: { activeFilter: 'ALL' },
    defaultSort: [{ key: 'name', direction: 'asc' }],
    fetcher: ({ page, pageSize, search, sort, filters }) =>
      customersService.getPaged({
        page,
        pageSize,
        search,
        sort,
        isActive: filters.activeFilter === 'ALL' ? undefined : filters.activeFilter === 'ACTIVE',
      }),
  });

  const validate = (): boolean => {
    const errs: Record<string, string> = {};
    if (!formData.name.trim()) errs.name = 'Tên doanh nghiệp là bắt buộc.';
    if (formData.taxCode && !/^\d{10}(\d{3}|-\d{3})?$/.test(formData.taxCode.trim())) {
      errs.taxCode = 'Mã số thuế gồm 10 hoặc 13 chữ số.';
    }
    if (!formData.contactPerson.trim()) errs.contactPerson = 'Người liên hệ là bắt buộc.';
    if (!formData.phoneNumber.trim() || !/^0\d{8,10}$/.test(formData.phoneNumber.trim())) {
      errs.phoneNumber = 'Số điện thoại không hợp lệ (bắt đầu bằng 0, 9–11 số).';
    }
    if (formData.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())) {
      errs.email = 'Email không đúng định dạng.';
    }
    if (!formData.address.trim()) errs.address = 'Địa chỉ trụ sở là bắt buộc.';
    if (formData.creditLimitVnd < 0) errs.creditLimitVnd = 'Hạn mức công nợ không được âm.';
    if (formData.paymentTermDays < 0) errs.paymentTermDays = 'Số ngày thanh toán phải >= 0.';
    setFormErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const openCreate = () => {
    setEditingCustomer(null);
    setFormData(emptyForm);
    setFormErrors({});
    setIsDirty(false);
    setIsModalOpen(true);
  };

  const openEdit = (c: CustomerItem) => {
    setEditingCustomer(c);
    setFormData({
      code: c.code || '',
      name: c.name,
      taxCode: c.taxCode || '',
      contactPerson: c.contactPerson || '',
      phoneNumber: c.phoneNumber || '',
      email: c.email || '',
      address: c.address || '',
      creditLimitVnd: c.creditLimitVnd,
      paymentTermDays: c.paymentTermDays,
      isActive: c.isActive,
    });
    setFormErrors({});
    setIsDirty(false);
    setIsModalOpen(true);
  };

  const requestCloseModal = () => {
    if (isDirty) setConfirmExitOpen(true);
    else setIsModalOpen(false);
  };

  const handleSave = async (createAnother = false) => {
    if (!validate()) return;
    setIsSaving(true);
    try {
      if (editingCustomer) {
        await customersService.updateCustomer(
          editingCustomer.id,
          { ...formData, version: editingCustomer.version },
          editingCustomer.version
        );
        addToast('Đã cập nhật thông tin khách hàng.', 'success');
        setIsModalOpen(false);
      } else {
        await customersService.createCustomer(formData);
        addToast('Đã tạo khách hàng mới thành công.', 'success');
        if (createAnother) {
          setFormData(emptyForm);
          setIsDirty(false);
        } else {
          setIsModalOpen(false);
        }
      }
      await table.reload();
    } catch (err: any) {
      addToast(err?.response?.data?.message || 'Không thể lưu thông tin khách hàng.', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleSoftDelete = async () => {
    if (!deleteTarget) return;
    setIsSaving(true);
    try {
      await customersService.softDelete(deleteTarget.id);
      addToast(`Đã xóa mềm khách hàng ${deleteTarget.name}.`, 'success');
      setDeleteTarget(null);
      await table.reload();
    } catch (err: any) {
      addToast(err?.response?.data?.message || 'Không thể xóa khách hàng.', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleBulkDelete = async () => {
    setIsSaving(true);
    try {
      await customersService.bulkDelete(table.selectedKeys);
      addToast(`Đã xóa mềm ${table.selectedKeys.length} khách hàng.`, 'success');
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
    if (table.search.trim()) {
      out.push({ key: 'q', label: `Tìm: ${table.search}`, onRemove: () => table.setSearch('') });
    }
    if (table.filters.activeFilter !== 'ALL') {
      out.push({
        key: 'active',
        label: table.filters.activeFilter === 'ACTIVE' ? 'Đang hoạt động' : 'Ngừng hoạt động',
        onRemove: () => table.updateFilter('activeFilter', 'ALL'),
      });
    }
    return out;
  }, [table]);

  const columns: Column<CustomerItem>[] = [
    {
      key: 'code',
      header: 'Mã KH',
      sortable: true,
      width: 130,
      render: (val) => <strong className="vdbus-cell__primary">{val || '—'}</strong>,
    },
    {
      key: 'name',
      header: 'Doanh nghiệp / Chủ hàng',
      sortable: true,
      render: (_, row) => (
        <div className="vdbus-cell">
          <div className="vdbus-cell__primary">{row.name}</div>
          <div className="vdbus-cell__muted">MST: {row.taxCode || '—'} | {row.address}</div>
        </div>
      ),
    },
    {
      key: 'contactPerson',
      header: 'Liên hệ chính',
      render: (_, row) => (
        <div className="vdbus-cell">
          <div className="vdbus-cell__sub">{row.contactPerson}</div>
          <div className="vdbus-cell__muted">{row.phoneNumber}</div>
        </div>
      ),
    },
    {
      key: 'creditLimitVnd',
      header: 'Hạn mức công nợ',
      sortable: true,
      isNumeric: true,
      csvValue: (v) => v,
      render: (val) => <strong className="vdbus-cell__primary">{formatVnd(val)}</strong>,
    },
    {
      key: 'paymentTermDays',
      header: 'Hạn thanh toán',
      sortable: true,
      align: 'center',
      render: (val) => `${formatIntVi(val)} ngày`,
    },
    {
      key: 'isActive',
      header: 'Trạng thái',
      sortable: true,
      align: 'center',
      render: (val) => (
        <Badge variant={val ? 'success' : 'neutral'}>{val ? 'Hoạt động' : 'Ngừng'}</Badge>
      ),
    },
    {
      key: 'actions',
      header: 'Thao tác',
      align: 'right',
      width: 120,
      render: (_, row) => (
        <div style={{ display: 'inline-flex', gap: '4px' }}>
          <Button variant="ghost" size="sm" onClick={() => openEdit(row)} title="Sửa khách hàng">
            <IconEdit size={14} />
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setDeleteTarget(row)} title="Xóa mềm khách hàng">
            <IconTrash size={14} />
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="vdbus-page">
      <PageHeader
        title="Khách hàng & Hạn mức Công nợ"
        subtitle="Quản lý danh bạ chủ hàng B2B, địa chỉ, hạn mức tín dụng và điều khoản thanh toán"
        badge={<Badge variant="info">{formatIntVi(table.totalCount)} Khách hàng</Badge>}
        actions={
          <div className="vdbus-toolbar__actions">
            <Button variant="outline" size="sm" onClick={() => setImportOpen(true)}>
              <IconUpload size={14} /> Nhập CSV
            </Button>
            <Button variant="outline" size="sm" onClick={table.reload}>
              <IconRefresh size={14} /> Làm mới
            </Button>
            <Button variant="primary" size="sm" onClick={openCreate}>
              <IconPlus size={14} /> Thêm khách hàng
            </Button>
          </div>
        }
      />

      <div className="vdbus-toolbar">
        <div className="vdbus-toolbar__search">
          <Input
            placeholder="Tìm theo tên, mã KH, MST, SĐT (không cần dấu)..."
            value={table.search}
            onChange={(e) => table.setSearch(e.target.value)}
            prefixElement={<IconSearch size={14} />}
            size="sm"
          />
        </div>
        <div className="vdbus-toolbar__filter">
          <Select
            size="sm"
            value={table.filters.activeFilter}
            onChange={(e) => table.updateFilter('activeFilter', e.target.value)}
            options={[
              { value: 'ALL', label: 'Tất cả trạng thái' },
              { value: 'ACTIVE', label: 'Đang hoạt động' },
              { value: 'INACTIVE', label: 'Ngừng hoạt động' },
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
        rowKey={(c) => c.id}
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
        columnStorageKey="customers_table"
        csvFileName="danh_sach_khach_hang.csv"
        excelFileName="danh_sach_khach_hang.xls"
        exportAllData={async () => {
          const all = await customersService.getPaged({
            page: 1,
            pageSize: 100,
            search: table.search,
            sort: table.sortRules.map((r) => `${r.key}:${r.direction}`).join(','),
          });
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
        onClose={requestCloseModal}
        title={editingCustomer ? `Cập nhật khách hàng (${editingCustomer.name})` : 'Thêm Khách hàng B2B mới'}
        size="base"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={requestCloseModal}>Hủy</Button>
            {!editingCustomer && (
              <Button variant="secondary" size="sm" isLoading={isSaving} onClick={() => handleSave(true)}>
                Lưu và tạo tiếp
              </Button>
            )}
            <Button variant="primary" size="sm" isLoading={isSaving} onClick={() => handleSave(false)}>
              {editingCustomer ? 'Cập nhật' : 'Lưu khách hàng'}
            </Button>
          </>
        }
      >
        <div className="vdbus-form-stack">
          <div className="vdbus-form-row">
            <FormField label="Tên pháp nhân doanh nghiệp" required error={formErrors.name}>
              <Input
                value={formData.name}
                onChange={(e) => { setFormData({ ...formData, name: e.target.value }); setIsDirty(true); }}
                placeholder="VD: Công ty CP Sữa Việt Nam"
              />
            </FormField>
            <FormField label="Mã số thuế" error={formErrors.taxCode}>
              <Input
                value={formData.taxCode}
                onChange={(e) => { setFormData({ ...formData, taxCode: e.target.value }); setIsDirty(true); }}
                placeholder="0300588569"
              />
            </FormField>
          </div>
          <div className="vdbus-form-row">
            <FormField label="Người liên hệ chính" required error={formErrors.contactPerson}>
              <Input
                value={formData.contactPerson}
                onChange={(e) => { setFormData({ ...formData, contactPerson: e.target.value }); setIsDirty(true); }}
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
            <FormField label="Email" error={formErrors.email}>
              <Input
                value={formData.email}
                onChange={(e) => { setFormData({ ...formData, email: e.target.value }); setIsDirty(true); }}
              />
            </FormField>
            <FormField label="Địa chỉ" required error={formErrors.address}>
              <Input
                value={formData.address}
                onChange={(e) => { setFormData({ ...formData, address: e.target.value }); setIsDirty(true); }}
              />
            </FormField>
          </div>
          <div className="vdbus-form-row">
            <FormField label="Hạn mức công nợ (VND)" required error={formErrors.creditLimitVnd}>
              <Input
                type="number"
                value={String(formData.creditLimitVnd)}
                onChange={(e) => { setFormData({ ...formData, creditLimitVnd: Number(e.target.value) }); setIsDirty(true); }}
              />
            </FormField>
            <FormField label="Hạn thanh toán (Ngày)" required error={formErrors.paymentTermDays}>
              <Input
                type="number"
                value={String(formData.paymentTermDays)}
                onChange={(e) => { setFormData({ ...formData, paymentTermDays: Number(e.target.value) }); setIsDirty(true); }}
              />
            </FormField>
          </div>
        </div>
      </Modal>

      <ConfirmModal
        isOpen={confirmExitOpen}
        title="Xác nhận thoát biểu mẫu"
        message="Bạn có thay đổi chưa được lưu. Bạn có chắc muốn đóng biểu mẫu này?"
        confirmLabel="Đóng không lưu"
        onConfirm={() => { setConfirmExitOpen(false); setIsModalOpen(false); }}
        onCancel={() => setConfirmExitOpen(false)}
      />

      <ConfirmModal
        isOpen={Boolean(deleteTarget)}
        title="Xóa mềm khách hàng"
        message={`Xác nhận xóa mềm khách hàng "${deleteTarget?.name}"? Hệ thống sẽ chặn nếu còn hóa đơn chưa thu hoặc đơn đang chạy.`}
        confirmLabel="Xóa mềm"
        isSubmitting={isSaving}
        onConfirm={handleSoftDelete}
        onCancel={() => setDeleteTarget(null)}
      />

      <ConfirmModal
        isOpen={bulkDeleteOpen}
        title="Xóa mềm hàng loạt"
        message={`Bạn đang chọn xóa ${table.selectedKeys.length} khách hàng. Xác nhận tiếp tục?`}
        confirmLabel={`Xóa ${table.selectedKeys.length} bản ghi`}
        isSubmitting={isSaving}
        onConfirm={handleBulkDelete}
        onCancel={() => setBulkDeleteOpen(false)}
      />

      <ImportCsvModal
        isOpen={importOpen}
        onClose={() => setImportOpen(false)}
        title="Nhập danh sách Khách hàng từ CSV"
        templateFileName="mau_khach_hang.csv"
        templateHeaders={['MaKH', 'TenDoanhNghiep', 'MaSoThue', 'NguoiLienHe', 'SoDienThoai', 'Email', 'DiaChi', 'HanMucVND', 'HanThanhToanNgay']}
        sampleRow={['KH-2026-000101', 'Công ty CP Logistics Miền Trung', '0401234567', 'Nguyễn An', '0905123456', 'an@mtlog.vn', 'KCN Hòa Khánh Đà Nẵng', '300000000', '30']}
        parseRow={(cells, rowIndex) => {
          const name = cells[1] || '';
          const phone = cells[4] || '';
          const error = !name ? 'Thiếu tên doanh nghiệp' : !phone ? 'Thiếu SĐT' : undefined;
          return {
            rowIndex,
            error,
            data: {
              code: cells[0] || '',
              name,
              taxCode: cells[2] || '',
              contactPerson: cells[3] || 'Phụ trách vận chuyển',
              phoneNumber: phone,
              email: cells[5] || '',
              address: cells[6] || 'Đà Nẵng',
              creditLimitVnd: Number(cells[7] || 200000000),
              paymentTermDays: Number(cells[8] || 30),
              isActive: true,
            },
          };
        }}
        onCommit={async (validRows) => {
          await customersService.importRows(validRows, false);
          addToast(`Đã nhập ${validRows.length} khách hàng.`, 'success');
          await table.reload();
        }}
      />
    </div>
  );
};
