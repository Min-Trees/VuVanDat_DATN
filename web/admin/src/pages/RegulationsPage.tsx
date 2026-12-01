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
  IconPlus,
  IconRefresh,
  useToast,
} from '@vdbus/design-system';
import { useI18n } from '../i18n/i18nContext';
import { regulationsService, type RegulationRule } from '../services/apiService';
import { useDataTable } from '../hooks/useDataTable';
import '../styles/Page.scss';

/**
 * Chuẩn hoá quy định từ backend (PascalCase) sang camelCase.
 */
function normalizeRule(raw: any): RegulationRule {
  return {
    id: raw.id ?? raw.Id,
    code: raw.code ?? raw.Code ?? '',
    title: raw.title ?? raw.Title ?? '',
    description: raw.description ?? raw.Description ?? '',
    region: raw.region ?? raw.Region ?? raw.provinceCode ?? raw.ProvinceCode ?? '',
    vehicleType: raw.vehicleType ?? raw.VehicleType ?? '',
    maxWeightKg: raw.maxWeightKg ?? raw.MaxWeightKg ?? 0,
    maxHeightCm: raw.maxHeightCm ?? raw.MaxHeightCm ?? 0,
    maxLengthCm: raw.maxLengthCm ?? raw.MaxLengthCm ?? 0,
    restrictStartTime: raw.restrictStartTime ?? raw.RestrictStartTime ?? null,
    restrictEndTime: raw.restrictEndTime ?? raw.RestrictEndTime ?? null,
    restrictDays: raw.restrictDays ?? raw.RestrictDays ?? null,
    effectiveFrom: raw.effectiveFrom ?? raw.EffectiveFrom ?? '',
    effectiveTo: raw.effectiveTo ?? raw.EffectiveTo ?? null,
    penaltyAmountVnd: raw.penaltyAmountVnd ?? raw.PenaltyAmountVnd ?? 0,
    isActive: raw.isActive ?? raw.IsActive ?? true,
  };
}

export const RegulationsPage: React.FC = () => {
  const { t, formatNumber, formatDate } = useI18n();
  const { addToast } = useToast();

  const [rules, setRules] = useState<RegulationRule[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // Form state
  const [formCode, setFormCode] = useState('');
  const [formTitle, setFormTitle] = useState('');
  const [formRegion, setFormRegion] = useState('HN');
  const [formVehicleType, setFormVehicleType] = useState('');
  const [formMaxWeightTons, setFormMaxWeightTons] = useState('');
  const [formRestrictWindow, setFormRestrictWindow] = useState('');
  const [formSourceReference, setFormSourceReference] = useState('');

  const table = useDataTable<RegulationRule>({ initialData: rules, initialPageSize: 10 });

  const fetchRules = async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const raw = await regulationsService.getRules();
      setRules(raw.map(normalizeRule));
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : 'Không thể tải quy định từ máy chủ.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchRules();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const resetForm = () => {
    setFormCode('');
    setFormTitle('');
    setFormRegion('HN');
    setFormVehicleType('');
    setFormMaxWeightTons('');
    setFormRestrictWindow('');
    setFormSourceReference('');
  };

  const handleCreateRule = async () => {
    if (!formTitle.trim() || !formRegion) {
      addToast(t('common.required'), 'error');
      return;
    }
    setIsSaving(true);
    try {
      await regulationsService.createRule({
        code: formCode || `RULE-${Date.now().toString().slice(-6)}`,
        title: formTitle,
        description: formSourceReference,
        region: formRegion,
        vehicleType: formVehicleType,
        maxWeightKg: Number(formMaxWeightTons || 0) * 1000,
        restrictStartTime: formRestrictWindow.split('-')[0]?.trim() || null,
        restrictEndTime: formRestrictWindow.split('-')[1]?.trim() || null,
        isActive: true,
      } as Partial<RegulationRule>);

      addToast(t('regulations.ruleSaved'), 'success');
      setIsModalOpen(false);
      resetForm();
      await fetchRules();
    } catch (err) {
      addToast(err instanceof Error ? err.message : t('app.error'), 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const columns: Column<RegulationRule>[] = [
    {
      key: 'code',
      header: t('regulations.ruleCode'),
      width: 130,
      sortable: true,
      render: (val: string) => <span className="vdbus-cell__mono">{val}</span>,
    },
    {
      key: 'region',
      header: t('regulations.region'),
      width: 120,
      sortable: true,
    },
    {
      key: 'title',
      header: t('regulations.title2'),
      render: (val: string, row: RegulationRule) => (
        <div>
          <span className="vdbus-cell__primary">{val}</span>
          {row.description && <div className="vdbus-cell__sub">{row.description}</div>}
        </div>
      ),
    },
    {
      key: 'vehicleType',
      header: t('regulations.vehicleType'),
      width: 160,
    },
    {
      key: 'restrictStartTime',
      header: t('regulations.restrictWindow'),
      width: 170,
      sortable: true,
      render: (_: string | null, row: RegulationRule) =>
        row.restrictStartTime && row.restrictEndTime ? (
          `${row.restrictStartTime} - ${row.restrictEndTime}`
        ) : (
          <span className="vdbus-cell__empty">-</span>
        ),
    },
    {
      key: 'maxWeightKg',
      header: t('regulations.maxWeight'),
      isNumeric: true,
      sortable: true,
      width: 130,
      csvValue: (_v, row) => row.maxWeightKg / 1000,
      render: (val: number) => `${formatNumber(val / 1000, 1)} t`,
    },
    {
      key: 'effectiveFrom',
      header: t('regulations.effectiveFrom'),
      width: 120,
      sortable: true,
      render: (val: string) => formatDate(val),
    },
    {
      key: 'isActive',
      header: t('common.status'),
      width: 110,
      render: (val: boolean) =>
        val ? (
          <Badge variant="success">{t('status.active')}</Badge>
        ) : (
          <Badge variant="neutral">{t('status.inactive')}</Badge>
        ),
    },
  ];

  return (
    <div className="vdbus-page">
      <PageHeader
        title={t('regulations.title')}
        subtitle={t('regulations.subtitle')}
        breadcrumbs={[
          { label: t('nav.group.compliance') },
          { label: t('nav.regulations') },
        ]}
        actions={
          <>
            <Button variant="outline" size="sm" onClick={fetchRules} disabled={isLoading}>
              <IconRefresh size={14} /> {t('common.refresh')}
            </Button>
            <Button variant="primary" size="sm" onClick={() => setIsModalOpen(true)}>
              <IconPlus size={14} /> {t('regulations.createRule')}
            </Button>
          </>
        }
      />

      <Banner variant="info" title={t('regulations.title')}>
        {t('regulations.subtitle')}
      </Banner>

      <div className="vdbus-panel">
        <DataTable
          data={table.items}
          columns={columns}
          rowKey={(r) => r.id}
          isLoading={isLoading}
          isError={Boolean(loadError)}
          errorMessage={loadError ?? undefined}
          onRetry={fetchRules}
          sortColumn={table.sortColumn}
          sortDirection={table.sortDirection}
          onSort={table.toggleSort}
          emptyText={t('regulations.noRule')}
          csvFileName={`vdbus-quy-dinh-${new Date().toISOString().slice(0, 10)}.csv`}
          pagination={{
            pageIndex: table.pageIndex,
            pageSize: table.pageSize,
            totalItems: table.totalItems,
            onPageChange: table.setPageIndex,
            onPageSizeChange: table.setPageSize,
          }}
        />
      </div>

      {/* Modal thêm quy định */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={t('regulations.createRule')}
        footer={
          <>
            <Button variant="ghost" onClick={() => setIsModalOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button variant="primary" onClick={handleCreateRule} disabled={isSaving}>
              {isSaving ? t('app.loading') : t('common.save')}
            </Button>
          </>
        }
      >
        <div className="vdbus-form">
          <FormField label={t('regulations.ruleCode')}>
            <Input
              value={formCode}
              onChange={(e) => setFormCode(e.target.value)}
              placeholder="RULE-2026-001"
            />
          </FormField>

          <FormField label={t('regulations.title2')} required>
            <Input
              value={formTitle}
              onChange={(e) => setFormTitle(e.target.value)}
              placeholder={t('common.required')}
            />
          </FormField>

          <FormField label={t('regulations.region')} required>
            <Select
              value={formRegion}
              onChange={(e) => setFormRegion(e.target.value)}
              options={[
                { value: 'HN', label: 'Hà Nội' },
                { value: 'HCM', label: 'TP. Hồ Chí Minh' },
                { value: 'DN', label: 'Đà Nẵng' },
                { value: 'HP', label: 'Hải Phòng' },
                { value: 'QN', label: 'Quảng Ninh' },
              ]}
            />
          </FormField>

          <FormField label={t('regulations.vehicleType')}>
            <Input
              value={formVehicleType}
              onChange={(e) => setFormVehicleType(e.target.value)}
              placeholder="Xe tải trên 2.5 tấn"
            />
          </FormField>

          <FormField label={t('regulations.maxWeight')}>
            <Input
              type="number"
              step="0.5"
              value={formMaxWeightTons}
              onChange={(e) => setFormMaxWeightTons(e.target.value)}
              placeholder="2.5"
              isTabular
            />
          </FormField>

          <FormField label={t('regulations.restrictWindow')}>
            <Input
              value={formRestrictWindow}
              onChange={(e) => setFormRestrictWindow(e.target.value)}
              placeholder="06:00 - 09:00, 16:30 - 19:30"
            />
          </FormField>

          <FormField
            label={t('common.description')}
            helperText={t('regulations.subtitle')}
          >
            <Input
              value={formSourceReference}
              onChange={(e) => setFormSourceReference(e.target.value)}
              placeholder="Quyet dinh so 24/2020/QD-UBND"
            />
          </FormField>
        </div>
      </Modal>
    </div>
  );
};
