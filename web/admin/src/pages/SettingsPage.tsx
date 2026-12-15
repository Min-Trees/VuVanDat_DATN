import React, { useEffect, useState } from 'react';
import {
  PageHeader,
  Button,
  DataTable,
  Column,
  Badge,
  IconRefresh,
  IconSearch,
  IconPlus,
  Input,
  Select,
  Modal,
  FormField,
  useToast,
} from '@vdbus/design-system';
import { useI18n } from '../i18n/i18nContext';
import { settingsService, type AppSetting } from '../services/apiService';
import { useDataTable } from '../hooks/useDataTable';
import '../styles/Page.scss';

function normalizeSetting(raw: any): AppSetting {
  return {
    id: raw.id ?? raw.Id ?? '',
    key: raw.key ?? raw.Key ?? '',
    value: raw.value ?? raw.Value ?? '',
    category: raw.category ?? raw.Category ?? 'General',
    description: raw.description ?? raw.Description ?? '',
    isEditable: raw.isEditable ?? raw.IsEditable ?? true,
    updatedAtUtc: raw.updatedAtUtc ?? raw.UpdatedAtUtc ?? '',
  };
}

export const SettingsPage: React.FC = () => {
  const { t, formatDateTime } = useI18n();
  const { addToast } = useToast();

  const [settings, setSettings] = useState<AppSetting[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [categoryFilter, setCategoryFilter] = useState('ALL');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingSettingId, setEditingSettingId] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [form, setForm] = useState({ key: '', value: '', category: 'General', description: '' });

  const table = useDataTable<AppSetting>({ initialData: settings, initialPageSize: 10 });

  const fetchSettings = async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const raw = await settingsService.getSettings();
      setSettings(raw.map(normalizeSetting));
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : 'Kh\u00f4ng th\u1ec3 t\u1ea3i c\u1ea5u h\u00ecnh h\u1ec7 th\u1ed1ng.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchSettings();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    table.setFilter(
      categoryFilter === 'ALL' ? null : (s) => s.category === categoryFilter
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [categoryFilter]);

  const categories = Array.from(new Set(settings.map((s) => s.category))).sort();

  const handleSave = async () => {
    setFormError(null);
    if (!form.key.trim()) {
      setFormError(t('validation.required'));
      return;
    }
    setIsSaving(true);
    try {
      if (editingSettingId) {
        await settingsService.updateSetting(editingSettingId, {
          value: form.value.trim(),
          category: form.category,
          description: form.description.trim(),
        });
      } else {
        await settingsService.createSetting({
          key: form.key.trim(),
          value: form.value.trim(),
          category: form.category,
          description: form.description.trim(),
        });
      }
      addToast(t('settings.saved'), 'success');
      setIsModalOpen(false);
      setEditingSettingId(null);
      setForm({ key: '', value: '', category: 'General', description: '' });
      await fetchSettings();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : t('app.error'));
    } finally {
      setIsSaving(false);
    }
  };

  const handleEdit = (setting: AppSetting) => {
    setEditingSettingId(setting.id);
    setForm({
      key: setting.key,
      value: setting.value,
      category: setting.category,
      description: setting.description,
    });
    setFormError(null);
    setIsModalOpen(true);
  };

  const columns: Column<AppSetting>[] = [
    {
      key: 'key',
      header: t('settings.key'),
      width: 260,
      sortable: true,
      render: (val: string) => <span className="vdbus-cell__mono">{val}</span>,
    },
    {
      key: 'value',
      header: t('settings.value'),
      width: 220,
      render: (val: string) => (
        <span className="vdbus-cell__primary vdbus-cell--truncate" title={val}>
          {val || '-'}
        </span>
      ),
    },
    {
      key: 'category',
      header: t('settings.category'),
      width: 160,
      sortable: true,
      render: (val: string) => <Badge variant="info">{val}</Badge>,
    },
    {
      key: 'description',
      header: t('common.description'),
      render: (val: string) => <span className="vdbus-cell__muted">{val || '-'}</span>,
    },
    {
      key: 'isEditable',
      header: t('common.status'),
      width: 120,
      render: (val: boolean) =>
        val ? (
          <Badge variant="success">{t('settings.editable')}</Badge>
        ) : (
          <Badge variant="neutral">{t('settings.readOnly')}</Badge>
        ),
    },
    {
      key: 'updatedAtUtc',
      header: t('common.updatedAt'),
      width: 175,
      sortable: true,
      render: (val: string) => (val ? formatDateTime(val) : '-'),
    },
    {
      key: 'actions',
      header: t('common.actions'),
      width: 120,
      render: (_: unknown, row: AppSetting) => (
        <Button
          variant="outline"
          size="sm"
          disabled={!row.isEditable}
          onClick={() => handleEdit(row)}
        >
          {t('common.save')}
        </Button>
      ),
    },
  ];

  return (
    <div className="vdbus-page">
      <PageHeader
        title={t('settings.title')}
        subtitle={t('settings.subtitle')}
        breadcrumbs={[
          { label: t('nav.group.system') },
          { label: t('nav.settings') },
        ]}
        actions={
          <div className="vdbus-header-actions">
            <Button variant="outline" size="sm" onClick={fetchSettings} disabled={isLoading}>
              <IconRefresh size={14} /> {t('common.refresh')}
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => {
                setEditingSettingId(null);
                setForm({ key: '', value: '', category: 'General', description: '' });
                setFormError(null);
                setIsModalOpen(true);
              }}
            >
              <IconPlus size={14} /> {t('settings.addSetting')}
            </Button>
          </div>
        }
      />

      <div className="vdbus-toolbar">
        <div className="vdbus-toolbar__search">
          <Input
            size="sm"
            placeholder={t('common.search')}
            value={table.searchTerm}
            onChange={(e) => table.setSearchTerm(e.target.value)}
            prefixElement={<IconSearch size={14} />}
            aria-label={t('common.search')}
          />
        </div>
        <div className="vdbus-toolbar__filter">
          <Select
            size="sm"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            options={[
              { value: 'ALL', label: t('common.all') },
              ...categories.map((c) => ({ value: c, label: c })),
            ]}
            aria-label={t('settings.category')}
          />
        </div>
      </div>

      <div className="vdbus-panel">
        <DataTable
          data={table.items}
          columns={columns}
          rowKey={(r) => r.id || r.key}
          isLoading={isLoading}
          isError={Boolean(loadError)}
          errorMessage={loadError ?? undefined}
          onRetry={fetchSettings}
          sortColumn={table.sortColumn}
          sortDirection={table.sortDirection}
          onSort={table.toggleSort}
          csvFileName={`vdbus-settings-${new Date().toISOString().slice(0, 10)}.csv`}
          pagination={{
            pageIndex: table.pageIndex,
            pageSize: table.pageSize,
            totalItems: table.totalItems,
            onPageChange: table.setPageIndex,
            onPageSizeChange: table.setPageSize,
          }}
        />
      </div>

      <Modal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setEditingSettingId(null);
        }}
        title={editingSettingId ? t('common.edit') : t('settings.addSetting')}
        size="base"
        footer={
          <div className="vdbus-modal-footer">
            <Button variant="ghost" size="sm" onClick={() => setIsModalOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button variant="primary" size="sm" onClick={handleSave} disabled={isSaving}>
              {isSaving ? t('common.saving') : t('common.save')}
            </Button>
          </div>
        }
      >
        <div className="vdbus-form-grid">
          {formError && <div className="vdbus-form-error">{formError}</div>}
          <FormField label={t('settings.key')} required>
            <Input
              value={form.key}
              disabled={Boolean(editingSettingId)}
              onChange={(e) => setForm({ ...form, key: e.target.value })}
              placeholder="Dispatch.AutoAssign"
            />
          </FormField>
          <FormField label={t('settings.value')} required>
            <Input
              value={form.value}
              onChange={(e) => setForm({ ...form, value: e.target.value })}
            />
          </FormField>
          <FormField label={t('settings.category')}>
            <Input
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
            />
          </FormField>
          <FormField label={t('common.description')}>
            <Input
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </FormField>
        </div>
      </Modal>
    </div>
  );
};
