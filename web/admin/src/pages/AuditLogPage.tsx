import React, { useEffect, useState } from 'react';
import {
  PageHeader,
  Button,
  DataTable,
  Column,
  Badge,
  IconRefresh,
  IconSearch,
  Input,
  Select,
} from '@vdbus/design-system';
import { useI18n } from '../i18n/i18nContext';
import { auditService, type AuditLogEntry } from '../services/apiService';
import { useDataTable } from '../hooks/useDataTable';
import '../styles/Page.scss';

/** Chuẩn hoá nhật ký kiểm toán từ backend (PascalCase -> camelCase). */
function normalizeAudit(raw: any): AuditLogEntry {
  return {
    id: raw.id ?? raw.Id ?? '',
    occurredAtUtc: raw.occurredAtUtc ?? raw.OccurredAtUtc ?? raw.timestamp ?? raw.Timestamp ?? '',
    tenantId: raw.tenantId ?? raw.TenantId ?? '',
    userId: raw.userId ?? raw.UserId ?? '',
    userEmail: raw.userEmail ?? raw.UserEmail ?? raw.user?.email ?? raw.User?.Email ?? '',
    action: raw.action ?? raw.Action ?? '',
    entityType: raw.entityType ?? raw.EntityType ?? '',
    entityId: raw.entityId ?? raw.EntityId ?? '',
    ipAddress: raw.ipAddress ?? raw.IpAddress ?? '',
    userAgent: raw.userAgent ?? raw.UserAgent ?? '',
    details: raw.details ?? raw.Details ?? '',
    severity: raw.severity ?? raw.Severity ?? 'Info',
  };
}

export const AuditLogPage: React.FC = () => {
  const { t, formatDateTime } = useI18n();

  const [entries, setEntries] = useState<AuditLogEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [severityFilter, setSeverityFilter] = useState('ALL');

  const table = useDataTable<AuditLogEntry>({ initialData: entries, initialPageSize: 15 });

  const fetchLogs = async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const res = await auditService.getLogs({ pageSize: 200 });
      setEntries((res.items ?? []).map(normalizeAudit));
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : 'Kh\u00f4ng th\u1ec3 t\u1ea3i nh\u1eadt k\u00fd ki\u1ec3m to\u00e1n.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Loc theo muc do
  useEffect(() => {
    table.setFilter(
      severityFilter === 'ALL'
        ? null
        : (entry) => entry.severity.toLowerCase() === severityFilter.toLowerCase()
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [severityFilter]);

  const columns: Column<AuditLogEntry>[] = [
    {
      key: 'occurredAtUtc',
      header: t('audit.occurredAt'),
      width: 175,
      sortable: true,
      render: (val: string) => formatDateTime(val),
    },
    {
      key: 'userEmail',
      header: t('audit.user'),
      width: 220,
      sortable: true,
      render: (val: string) => <span className="vdbus-cell__primary">{val || '-'}</span>,
    },
    {
      key: 'action',
      header: t('audit.action'),
      width: 180,
      sortable: true,
      render: (val: string) => <span className="vdbus-cell__mono">{val}</span>,
    },
    {
      key: 'entityType',
      header: t('audit.entity'),
      width: 160,
      render: (val: string, row: AuditLogEntry) => (
        <div>
          <span className="vdbus-cell__primary">{val}</span>
          {row.entityId && (
            <div className="vdbus-cell__sub" style={{ fontFamily: 'var(--vdbus-font-mono)' }}>
              {row.entityId.slice(0, 12)}
            </div>
          )}
        </div>
      ),
    },
    {
      key: 'details',
      header: t('common.description'),
      render: (val: string) => <span className="vdbus-cell__muted">{val}</span>,
    },
    {
      key: 'ipAddress',
      header: t('audit.ipAddress'),
      width: 140,
      render: (val: string) => (
        <span className="vdbus-cell__mono" style={{ fontSize: 'var(--vdbus-font-size-xs)' }}>
          {val || '-'}
        </span>
      ),
    },
    {
      key: 'severity',
      header: t('audit.severity'),
      width: 120,
      sortable: true,
      render: (val: string) => {
        const normalized = val.toLowerCase();
        if (normalized === 'error' || normalized === 'critical') {
          return <Badge variant="error">{val}</Badge>;
        }
        if (normalized === 'warning') return <Badge variant="warning">{val}</Badge>;
        return <Badge variant="info">{val}</Badge>;
      },
    },
  ];

  return (
    <div className="vdbus-page">
      <PageHeader
        title={t('audit.title')}
        subtitle={t('audit.subtitle')}
        breadcrumbs={[
          { label: t('nav.group.system') },
          { label: t('nav.audit') },
        ]}
        actions={
          <Button variant="outline" size="sm" onClick={fetchLogs} disabled={isLoading}>
            <IconRefresh size={14} /> {t('common.refresh')}
          </Button>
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
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value)}
            options={[
              { value: 'ALL', label: t('common.all') },
              { value: 'Info', label: t('status.info') },
              { value: 'Warning', label: t('status.warning') },
              { value: 'Error', label: t('status.alert') },
              { value: 'Critical', label: t('status.alert') },
            ]}
            aria-label={t('audit.severity')}
          />
        </div>
      </div>

      <div className="vdbus-panel">
        <DataTable
          data={table.items}
          columns={columns}
          rowKey={(r) => r.id || `${r.occurredAtUtc}-${r.userEmail}-${r.action}`}
          isLoading={isLoading}
          isError={Boolean(loadError)}
          errorMessage={loadError ?? undefined}
          onRetry={fetchLogs}
          sortColumn={table.sortColumn}
          sortDirection={table.sortDirection}
          onSort={table.toggleSort}
          csvFileName={`vdbus-audit-log-${new Date().toISOString().slice(0, 10)}.csv`}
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
