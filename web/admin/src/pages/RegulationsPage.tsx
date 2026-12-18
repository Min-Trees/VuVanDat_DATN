import React, { useMemo, useState } from 'react';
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
  IconPlus,
  IconRefresh,
  IconSearch,
  IconEdit,
  IconTrash,
  useToast,
} from '@vdbus/design-system';
import { regulationsService, type RegulationRule } from '../services/apiService';
import { useServerTable } from '../hooks/useServerTable';
import { ConfirmModal } from '../components/ConfirmModal';
import { SavedViewsBar, type ActiveChip } from '../components/SavedViewsBar';
import { formatIntVi, formatNumberVi, formatVnd } from '../utils/vnFormat';
import '../styles/Page.scss';

interface RuleFormState {
  provinceCode: string;
  routeName: string;
  vehicleType: string;
  startTime: string;
  endTime: string;
  maxWeightTons: string;
  estimatedFineVnd: string;
  sourceReference: string;
  isActive: boolean;
}

const emptyRuleForm: RuleFormState = {
  provinceCode: 'HN',
  routeName: '',
  vehicleType: 'Xe tải > 2,5 tấn',
  startTime: '06:00',
  endTime: '09:00',
  maxWeightTons: '2.5',
  estimatedFineVnd: '2500000',
  sourceReference: '',
  isActive: true,
};

const PROVINCE_OPTIONS = [
  { value: 'HN', label: 'Hà Nội' },
  { value: 'HCM', label: 'TP. Hồ Chí Minh' },
  { value: 'DN', label: 'Đà Nẵng' },
  { value: 'HP', label: 'Hải Phòng' },
  { value: 'QN', label: 'Quảng Ninh' },
];

export const RegulationsPage: React.FC = () => {
  const { addToast } = useToast();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingRule, setEditingRule] = useState<RegulationRule | null>(null);
  const [formData, setFormData] = useState<RuleFormState>(emptyRuleForm);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [isDirty, setIsDirty] = useState(false);
  const [confirmExitOpen, setConfirmExitOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<RegulationRule | null>(null);

  const table = useServerTable<RegulationRule, { provinceCode: string; isActive: string }>({
    viewKey: 'regulations',
    defaultFilters: { provinceCode: 'ALL', isActive: 'ALL' },
    defaultSort: [{ key: 'provinceCode', direction: 'asc' }],
    defaultPageSize: 20,
    fetcher: ({ page, pageSize, search, sort, filters }) =>
      regulationsService.getPaged({
        page,
        pageSize,
        search: search || undefined,
        sort: sort || undefined,
        provinceCode: filters.provinceCode !== 'ALL' ? filters.provinceCode : undefined,
        isActive: filters.isActive === 'ALL' ? undefined : filters.isActive === 'true',
      }),
  });

  const openCreate = () => {
    setEditingRule(null);
    setFormData(emptyRuleForm);
    setFormErrors({});
    setIsDirty(false);
    setIsModalOpen(true);
  };

  const openEdit = (row: RegulationRule) => {
    setEditingRule(row);
    setFormData({
      provinceCode: row.provinceCode || 'HN',
      routeName: row.routeName || '',
      vehicleType: row.vehicleType || '',
      startTime: row.startTime || '',
      endTime: row.endTime || '',
      maxWeightTons: row.maxWeightTons != null ? String(row.maxWeightTons) : '',
      estimatedFineVnd: row.estimatedFineVnd != null ? String(row.estimatedFineVnd) : '',
      sourceReference: row.sourceReference || '',
      isActive: row.isActive ?? true,
    });
    setFormErrors({});
    setIsDirty(false);
    setIsModalOpen(true);
  };

  const validate = () => {
    const errs: Record<string, string> = {};
    if (!formData.provinceCode.trim()) errs.provinceCode = 'Vui lòng chọn tỉnh/thành.';
    if (!formData.routeName.trim()) errs.routeName = 'Tên tuyến đường / khu vực là bắt buộc.';
    if (formData.maxWeightTons && Number(formData.maxWeightTons) < 0) errs.maxWeightTons = 'Tải trọng không được âm.';
    if (formData.estimatedFineVnd && Number(formData.estimatedFineVnd) < 0) errs.estimatedFineVnd = 'Mức phạt không được âm.';
    setFormErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSave = async (createAnother = false) => {
    if (!validate()) return;
    setIsSaving(true);
    try {
      const payload: Partial<RegulationRule> = {
        provinceCode: formData.provinceCode.trim(),
        routeName: formData.routeName.trim(),
        vehicleType: formData.vehicleType.trim(),
        startTime: formData.startTime.trim() || null,
        endTime: formData.endTime.trim() || null,
        maxWeightTons: formData.maxWeightTons ? Number(formData.maxWeightTons) : null,
        estimatedFineVnd: formData.estimatedFineVnd ? Number(formData.estimatedFineVnd) : null,
        sourceReference: formData.sourceReference.trim(),
        isActive: formData.isActive,
        version: editingRule?.version,
      };
      if (editingRule) {
        await regulationsService.updateRule(editingRule.id, payload, editingRule.version);
        addToast('Đã cập nhật quy định cấm đường / giờ tải.', 'success');
        setIsModalOpen(false);
      } else {
        await regulationsService.createRule(payload);
        addToast('Đã tạo quy định phạt luồng mới.', 'success');
        if (createAnother) {
          setFormData(emptyRuleForm);
          setIsDirty(false);
        } else {
          setIsModalOpen(false);
        }
      }
      await table.reload();
    } catch (err: any) {
      addToast(err?.response?.data?.message || 'Không thể lưu quy định.', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setIsSaving(true);
    try {
      await regulationsService.softDelete(deleteTarget.id);
      addToast(`Đã xóa mềm quy định tại ${deleteTarget.routeName}.`, 'success');
      setDeleteTarget(null);
      await table.reload();
    } catch (err: any) {
      addToast(err?.response?.data?.message || 'Không thể xóa quy định.', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const chips: ActiveChip[] = useMemo(() => {
    const out: ActiveChip[] = [];
    if (table.search.trim()) out.push({ key: 'q', label: `Tìm: ${table.search}`, onRemove: () => table.setSearch('') });
    if (table.filters.provinceCode !== 'ALL') {
      out.push({
        key: 'prov',
        label: `Tỉnh: ${table.filters.provinceCode}`,
        onRemove: () => table.updateFilter('provinceCode', 'ALL'),
      });
    }
    if (table.filters.isActive !== 'ALL') {
      out.push({
        key: 'active',
        label: table.filters.isActive === 'true' ? 'Đang hiệu lực' : 'Ngưng áp dụng',
        onRemove: () => table.updateFilter('isActive', 'ALL'),
      });
    }
    return out;
  }, [table]);

  const columns: Column<RegulationRule>[] = [
    {
      key: 'provinceCode',
      header: 'Địa bàn',
      sortable: true,
      csvValue: (val) => String(val),
      render: (val: string) => <span className="vdbus-cell__mono">{val}</span>,
    },
    {
      key: 'routeName',
      header: 'Tuyến / Khu vực áp dụng',
      sortable: true,
      csvValue: (val) => String(val),
      render: (val: string, row: RegulationRule) => (
        <div>
          <div className="vdbus-cell__primary">{val}</div>
          {row.sourceReference && <div className="vdbus-cell__sub">{row.sourceReference}</div>}
        </div>
      ),
    },
    {
      key: 'vehicleType',
      header: 'Loại xe bị giới hạn',
      csvValue: (val) => String(val),
    },
    {
      key: 'startTime',
      header: 'Khung giờ cấm',
      csvValue: (_v, r) => (r.startTime && r.endTime ? `${r.startTime} - ${r.endTime}` : 'Cấm 24/24'),
      render: (_v, row) =>
        row.startTime && row.endTime ? (
          <span>{row.startTime} - {row.endTime}</span>
        ) : (
          <Badge variant="warning">Cả ngày</Badge>
        ),
    },
    {
      key: 'maxWeightTons',
      header: 'Tải trọng giới hạn',
      isNumeric: true,
      sortable: true,
      csvValue: (val) => (val != null ? val : ''),
      render: (val: number | null) => (val != null ? `${formatNumberVi(val, 1)} t` : '—'),
    },
    {
      key: 'estimatedFineVnd',
      header: 'Mức phạt dự kiến',
      isNumeric: true,
      sortable: true,
      csvValue: (val) => (val != null ? val : 0),
      render: (val: number | null) => (val != null ? formatVnd(val) : '—'),
    },
    {
      key: 'isActive',
      header: 'Hiệu lực',
      sortable: true,
      csvValue: (val) => (val ? 'Đang hiệu lực' : 'Ngưng áp dụng'),
      render: (val: boolean) =>
        val ? <Badge variant="success">Đang hiệu lực</Badge> : <Badge variant="neutral">Ngưng áp dụng</Badge>,
    },
    {
      key: 'actions',
      header: 'Thao tác',
      render: (_v, row) => (
        <div style={{ display: 'flex', gap: 6 }}>
          <Button variant="ghost" size="sm" onClick={() => openEdit(row)} title="Sửa quy định">
            <IconEdit size={13} />
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setDeleteTarget(row)} title="Xóa mềm">
            <IconTrash size={13} />
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="vdbus-page">
      <PageHeader
        title="Quy định Giờ cấm & Phân luồng"
        subtitle="Danh mục khung giờ cấm tải nội đô và tải trọng tối đa theo Quyết định UBND các tỉnh/thành"
        badge={<Badge variant="info">{formatIntVi(table.totalCount)} Quy định</Badge>}
        actions={
          <div className="vdbus-toolbar__actions">
            <Button variant="outline" size="sm" onClick={table.reload} disabled={table.isLoading}>
              <IconRefresh size={14} /> Làm mới
            </Button>
            <Button variant="primary" size="sm" onClick={openCreate}>
              <IconPlus size={14} /> Thêm quy định
            </Button>
          </div>
        }
      />

      <Banner variant="info" title="Lưu ý tuân thủ phân luồng">
        Mọi quy định cần đối chiếu văn bản UBND tỉnh trước khi áp dụng tự động chặn điều xe.
      </Banner>

      <div className="vdbus-toolbar">
        <div className="vdbus-toolbar__search">
          <Input
            placeholder="Tìm theo tuyến đường, loại xe, văn bản (không cần dấu)..."
            value={table.search}
            onChange={(e) => table.setSearch(e.target.value)}
            prefixElement={<IconSearch size={14} />}
            size="sm"
          />
        </div>
        <div className="vdbus-toolbar__filter">
          <Select
            size="sm"
            value={table.filters.provinceCode}
            onChange={(e) => table.updateFilter('provinceCode', e.target.value)}
            options={[{ value: 'ALL', label: 'Tất cả tỉnh/thành' }, ...PROVINCE_OPTIONS]}
          />
        </div>
        <div className="vdbus-toolbar__filter">
          <Select
            size="sm"
            value={table.filters.isActive}
            onChange={(e) => table.updateFilter('isActive', e.target.value)}
            options={[
              { value: 'ALL', label: 'Tất cả hiệu lực' },
              { value: 'true', label: 'Đang hiệu lực' },
              { value: 'false', label: 'Ngưng áp dụng' },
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
        rowKey={(r) => r.id}
        isLoading={table.isLoading}
        isError={Boolean(table.error)}
        errorMessage={table.error ?? undefined}
        onRetry={table.reload}
        sortRules={table.sortRules}
        onSortMulti={table.setSortRules}
        columnStorageKey="regulations_table"
        csvFileName="danh_sach_quy_dinh.csv"
        excelFileName="danh_sach_quy_dinh.xls"
        exportAllData={async () => {
          const res = await regulationsService.getPaged({ page: 1, pageSize: 100, search: table.search });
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

      <Modal
        isOpen={isModalOpen}
        onClose={() => (isDirty ? setConfirmExitOpen(true) : setIsModalOpen(false))}
        title={editingRule ? `Sửa quy định: ${editingRule.routeName}` : 'Thêm quy định giờ cấm / tải trọng'}
        footer={
          <>
            <Button variant="ghost" onClick={() => (isDirty ? setConfirmExitOpen(true) : setIsModalOpen(false))}>Hủy</Button>
            {!editingRule && (
              <Button variant="outline" onClick={() => handleSave(true)} disabled={isSaving}>
                Lưu &amp; Tạo tiếp
              </Button>
            )}
            <Button variant="primary" onClick={() => handleSave(false)} disabled={isSaving}>
              {isSaving ? 'Đang lưu...' : 'Lưu quy định'}
            </Button>
          </>
        }
      >
        <div className="vdbus-form-stack">
          <FormField label="Tỉnh / Thành phố" required error={formErrors.provinceCode}>
            <Select
              value={formData.provinceCode}
              onChange={(e) => { setFormData({ ...formData, provinceCode: e.target.value }); setIsDirty(true); }}
              options={PROVINCE_OPTIONS}
            />
          </FormField>
          <FormField label="Tên tuyến đường / Khu vực" required error={formErrors.routeName}>
            <Input
              value={formData.routeName}
              onChange={(e) => { setFormData({ ...formData, routeName: e.target.value }); setIsDirty(true); }}
              placeholder="Vành đai 3 / Nội đô Hà Nội"
            />
          </FormField>
          <FormField label="Loại xe áp dụng">
            <Input
              value={formData.vehicleType}
              onChange={(e) => { setFormData({ ...formData, vehicleType: e.target.value }); setIsDirty(true); }}
              placeholder="Xe tải trên 2,5 tấn"
            />
          </FormField>
          <div className="vdbus-form-row">
            <FormField label="Giờ bắt đầu cấm (HH:mm)">
              <Input
                value={formData.startTime}
                onChange={(e) => { setFormData({ ...formData, startTime: e.target.value }); setIsDirty(true); }}
                placeholder="06:00"
              />
            </FormField>
            <FormField label="Giờ kết thúc cấm (HH:mm)">
              <Input
                value={formData.endTime}
                onChange={(e) => { setFormData({ ...formData, endTime: e.target.value }); setIsDirty(true); }}
                placeholder="09:00"
              />
            </FormField>
          </div>
          <div className="vdbus-form-row">
            <FormField label="Tải trọng tối đa (tấn)" error={formErrors.maxWeightTons}>
              <Input
                type="number"
                step="0.5"
                value={formData.maxWeightTons}
                onChange={(e) => { setFormData({ ...formData, maxWeightTons: e.target.value }); setIsDirty(true); }}
              />
            </FormField>
            <FormField label="Mức phạt dự kiến (VND)" error={formErrors.estimatedFineVnd}>
              <Input
                type="number"
                value={formData.estimatedFineVnd}
                onChange={(e) => { setFormData({ ...formData, estimatedFineVnd: e.target.value }); setIsDirty(true); }}
              />
            </FormField>
          </div>
          <FormField label="Văn bản tham chiếu">
            <Input
              value={formData.sourceReference}
              onChange={(e) => { setFormData({ ...formData, sourceReference: e.target.value }); setIsDirty(true); }}
              placeholder="Quyết định 24/2020/QĐ-UBND"
            />
          </FormField>
          <FormField label="Trạng thái hiệu lực">
            <Select
              value={String(formData.isActive)}
              onChange={(e) => { setFormData({ ...formData, isActive: e.target.value === 'true' }); setIsDirty(true); }}
              options={[
                { value: 'true', label: 'Đang hiệu lực' },
                { value: 'false', label: 'Ngưng áp dụng' },
              ]}
            />
          </FormField>
        </div>
      </Modal>

      <ConfirmModal
        isOpen={confirmExitOpen}
        title="Xác nhận thoát biểu mẫu"
        message="Bạn có thay đổi chưa lưu. Đóng biểu mẫu quy định?"
        confirmLabel="Đóng không lưu"
        onConfirm={() => { setConfirmExitOpen(false); setIsModalOpen(false); }}
        onCancel={() => setConfirmExitOpen(false)}
      />

      <ConfirmModal
        isOpen={Boolean(deleteTarget)}
        title="Xóa mềm quy định"
        message={`Xác nhận xóa mềm quy định tuyến "${deleteTarget?.routeName}"?`}
        confirmLabel="Xóa mềm"
        isSubmitting={isSaving}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
