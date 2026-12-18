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
  Tabs,
  IconPlus,
  IconRefresh,
  useToast,
} from '@vdbus/design-system';
import { useI18n } from '../i18n/i18nContext';
import {
  adminService,
  type OrganizationUnit,
  type ApprovalWorkflow,
  type ApprovalRequest,
  type CommonCatalog,
  type NotificationMessage,
  type ApiKeyInfo,
  type WebhookEndpoint,
  type IntegrationConfig,
  type BackupRecord,
  type BusinessRule,
  type DataScopeAssignment,
  type TenantSummary,
} from '../services/apiService.modules';
import { useDataTable } from '../hooks/useDataTable';
import { useAuth } from '../auth/AuthContext';
import '../styles/Page.scss';

const WORKFLOW_STATUS: Record<number, { label: string; variant: 'neutral' | 'info' | 'success' | 'warning' | 'error' }> = {
  1: { label: 'Nháp', variant: 'neutral' },
  2: { label: 'Đang hiệu lực', variant: 'success' },
  3: { label: 'Tạm dừng', variant: 'warning' },
  4: { label: 'Đã hủy', variant: 'error' },
};

const REQUEST_STATUS: Record<number, { label: string; variant: 'neutral' | 'info' | 'success' | 'warning' | 'error' }> = {
  1: { label: 'Chờ duyệt', variant: 'warning' },
  2: { label: 'Đang duyệt', variant: 'info' },
  3: { label: 'Đã duyệt', variant: 'success' },
  4: { label: 'Từ chối', variant: 'error' },
  5: { label: 'Đã hủy', variant: 'neutral' },
};

const NOTIFICATION_STATUS: Record<number, { label: string; variant: 'neutral' | 'info' | 'success' | 'warning' | 'error' }> = {
  1: { label: 'Chờ gửi', variant: 'warning' },
  2: { label: 'Đang gửi', variant: 'info' },
  3: { label: 'Đã gửi', variant: 'success' },
  4: { label: 'Thất bại', variant: 'error' },
};

const BACKUP_STATUS: Record<number, { label: string; variant: 'neutral' | 'info' | 'success' | 'warning' | 'error' }> = {
  1: { label: 'Đang chạy', variant: 'info' },
  2: { label: 'Thành công', variant: 'success' },
  3: { label: 'Thất bại', variant: 'error' },
  4: { label: 'Đang khôi phục', variant: 'warning' },
};

const INTEGRATION_STATUS: Record<number, { label: string; variant: 'neutral' | 'info' | 'success' | 'warning' | 'error' }> = {
  1: { label: 'Chưa cấu hình', variant: 'neutral' },
  2: { label: 'Đang hoạt động', variant: 'success' },
  3: { label: 'Lỗi', variant: 'error' },
  4: { label: 'Tạm dừng', variant: 'warning' },
};

export const AdminSystemPage: React.FC = () => {
  const { t, formatNumber, formatCurrencyVnd, formatDate } = useI18n();
  const { addToast } = useToast();
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState('org-units');

  const [orgUnits, setOrgUnits] = useState<OrganizationUnit[]>([]);
  const [workflows, setWorkflows] = useState<ApprovalWorkflow[]>([]);
  const [requests, setRequests] = useState<ApprovalRequest[]>([]);
  const [catalogs, setCatalogs] = useState<CommonCatalog[]>([]);
  const [notifications, setNotifications] = useState<NotificationMessage[]>([]);
  const [apiKeys, setApiKeys] = useState<ApiKeyInfo[]>([]);
  const [webhooks, setWebhooks] = useState<WebhookEndpoint[]>([]);
  const [integrations, setIntegrations] = useState<IntegrationConfig[]>([]);
  const [backups, setBackups] = useState<BackupRecord[]>([]);
  const [businessRules, setBusinessRules] = useState<BusinessRule[]>([]);
  const [dataScopes, setDataScopes] = useState<DataScopeAssignment[]>([]);
  const [tenants, setTenants] = useState<TenantSummary[]>([]);

  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // Form state - tạo đơn vị tổ chức
  const [formCode, setFormCode] = useState('');
  const [formName, setFormName] = useState('');
  const [formLevel, setFormLevel] = useState('2');
  const [formParentId, setFormParentId] = useState('');
  const [formAddress, setFormAddress] = useState('');
  const [formProvince, setFormProvince] = useState('HN');
  const [formManagerName, setFormManagerName] = useState('');
  const [formManagerPhone, setFormManagerPhone] = useState('');
  const [formHeadcount, setFormHeadcount] = useState('0');

  const orgUnitTable = useDataTable<OrganizationUnit>({ initialData: orgUnits, initialPageSize: 10 });
  const workflowTable = useDataTable<ApprovalWorkflow>({ initialData: workflows, initialPageSize: 10 });
  const requestTable = useDataTable<ApprovalRequest>({ initialData: requests, initialPageSize: 10 });
  const catalogTable = useDataTable<CommonCatalog>({ initialData: catalogs, initialPageSize: 10 });
  const notificationTable = useDataTable<NotificationMessage>({ initialData: notifications, initialPageSize: 10 });
  const apiKeyTable = useDataTable<ApiKeyInfo>({ initialData: apiKeys, initialPageSize: 10 });
  const webhookTable = useDataTable<WebhookEndpoint>({ initialData: webhooks, initialPageSize: 10 });
  const integrationTable = useDataTable<IntegrationConfig>({ initialData: integrations, initialPageSize: 10 });
  const backupTable = useDataTable<BackupRecord>({ initialData: backups, initialPageSize: 10 });
  const ruleTable = useDataTable<BusinessRule>({ initialData: businessRules, initialPageSize: 10 });
  const scopeTable = useDataTable<DataScopeAssignment>({ initialData: dataScopes, initialPageSize: 10 });
  const tenantTable = useDataTable<TenantSummary>({ initialData: tenants, initialPageSize: 10 });

  const fetchAll = async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const [ou, wf, rq, ct, nt, ak, wh, ig, bk, br, ds, tn] = await Promise.all([
        adminService.getOrgUnits(),
        adminService.getApprovalWorkflows(),
        adminService.getApprovalRequests(),
        adminService.getCatalogs(),
        adminService.getNotifications(),
        adminService.getApiKeys(),
        adminService.getWebhooks(),
        adminService.getIntegrations(),
        adminService.getBackups(),
        adminService.getBusinessRules(),
        adminService.getDataScopes(),
        adminService.getTenants(),
      ]);
      setOrgUnits(ou);
      setWorkflows(wf);
      setRequests(rq);
      setCatalogs(ct);
      setNotifications(nt);
      setApiKeys(ak);
      setWebhooks(wh);
      setIntegrations(ig);
      setBackups(bk);
      setBusinessRules(br);
      setDataScopes(ds);
      setTenants(tn);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Không thể tải dữ liệu quản trị.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const resetForm = () => {
    setFormCode('');
    setFormName('');
    setFormLevel('2');
    setFormParentId('');
    setFormAddress('');
    setFormProvince('HN');
    setFormManagerName('');
    setFormManagerPhone('');
    setFormHeadcount('0');
  };

  const handleCreateOrgUnit = async () => {
    if (!formName.trim()) {
      addToast(t('common.required'), 'error');
      return;
    }
    setIsSaving(true);
    try {
      await adminService.createOrgUnit({
        code: formCode || `OU-${Date.now().toString().slice(-4)}`,
        name: formName,
        level: Number(formLevel),
        parentId: formParentId || null,
        parentName: '',
        address: formAddress,
        province: formProvince,
        managerUserId: user?.id ?? '',
        managerName: formManagerName || user?.fullName || '',
        managerPhone: formManagerPhone,
        headcount: Number(formHeadcount || 0),
        isActive: true,
      });
      addToast(t('admin.orgUnitCreated'), 'success');
      setIsModalOpen(false);
      resetForm();
      await fetchAll();
    } catch (err) {
      addToast(err instanceof Error ? err.message : t('app.error'), 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDecide = async (requestId: string, approve: boolean) => {
    try {
      await adminService.decideApprovalRequest(requestId, {
        approve,
        decidedByUserId: user?.id ?? '',
        note: approve ? t('admin.approved') : t('admin.rejected'),
      });
      addToast(t('common.success'), 'success');
      await fetchAll();
    } catch (err) {
      addToast(err instanceof Error ? err.message : t('app.error'), 'error');
    }
  };

  const handleSendNotification = async () => {
    try {
      await adminService.sendNotification({
        title: t('admin.notificationSample'),
        body: t('admin.notificationSampleBody'),
        channel: 1,
        status: 1,
        recipientUserId: user?.id ?? '',
        recipientAddress: user?.email ?? 'admin@vdbus.vn',
        category: 'System',
        priority: 2,
      });
      addToast(t('admin.notificationSent'), 'success');
      await fetchAll();
    } catch (err) {
      addToast(err instanceof Error ? err.message : t('app.error'), 'error');
    }
  };

  const handleCreateBackup = async () => {
    try {
      await adminService.createBackup({
        backupCode: `BK-${Date.now().toString().slice(-6)}`,
        type: 1,
        status: 1,
        startedAtUtc: new Date().toISOString(),
      });
      addToast(t('admin.backupCreated'), 'success');
      await fetchAll();
    } catch (err) {
      addToast(err instanceof Error ? err.message : t('app.error'), 'error');
    }
  };

  const handleToggleRule = async (ruleId: string) => {
    try {
      await adminService.toggleBusinessRule(ruleId);
      addToast(t('common.success'), 'success');
      await fetchAll();
    } catch (err) {
      addToast(err instanceof Error ? err.message : t('app.error'), 'error');
    }
  };

  const orgUnitColumns: Column<OrganizationUnit>[] = [
    { key: 'code', header: t('admin.unitCode'), width: 130, sortable: true },
    { key: 'name', header: t('admin.unitName'), width: 220 },
    {
      key: 'level',
      header: t('admin.level'),
      isNumeric: true,
      width: 100,
      render: (val: number) => formatNumber(val),
    },
    { key: 'parentName', header: t('admin.parentUnit'), width: 200 },
    { key: 'province', header: t('admin.province'), width: 110 },
    {
      key: 'managerName',
      header: t('admin.manager'),
      width: 170,
      render: (val: string, row: OrganizationUnit) => (
        <div>
          <span className="vdbus-cell__primary">{val || '-'}</span>
          {row.managerPhone && <div className="vdbus-cell__sub">{row.managerPhone}</div>}
        </div>
      ),
    },
    {
      key: 'headcount',
      header: t('admin.headcount'),
      isNumeric: true,
      sortable: true,
      width: 120,
      render: (val: number) => formatNumber(val),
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

  const workflowColumns: Column<ApprovalWorkflow>[] = [
    { key: 'workflowCode', header: t('admin.workflowCode'), width: 160, sortable: true },
    { key: 'name', header: t('admin.workflowName'), width: 230 },
    {
      key: 'type',
      header: t('admin.workflowType'),
      width: 170,
      render: (val: number) => {
        if (val === 1) return t('admin.workflowType.quotation');
        if (val === 2) return t('admin.workflowType.expense');
        if (val === 3) return t('admin.workflowType.contract');
        if (val === 4) return t('admin.workflowType.repair');
        return t('admin.workflowType.other');
      },
    },
    {
      key: 'status',
      header: t('common.status'),
      width: 140,
      render: (val: number) => {
        const cfg = WORKFLOW_STATUS[val] ?? { label: 'N/A', variant: 'neutral' as const };
        return <Badge variant={cfg.variant}>{cfg.label}</Badge>;
      },
    },
    {
      key: 'requiredLevelCount',
      header: t('admin.levels'),
      isNumeric: true,
      width: 110,
      render: (val: number) => formatNumber(val),
    },
    {
      key: 'amountThresholdVnd',
      header: t('admin.threshold'),
      isNumeric: true,
      sortable: true,
      width: 160,
      render: (val: number) => formatCurrencyVnd(val),
    },
    { key: 'requiredRolesCsv', header: t('admin.roles'), width: 200 },
  ];

  const requestColumns: Column<ApprovalRequest>[] = [
    { key: 'requestCode', header: t('admin.requestCode'), width: 160, sortable: true },
    { key: 'title', header: t('admin.requestTitle'), width: 220 },
    { key: 'referenceCode', header: t('admin.reference'), width: 160 },
    {
      key: 'status',
      header: t('common.status'),
      width: 130,
      render: (val: number) => {
        const cfg = REQUEST_STATUS[val] ?? { label: 'N/A', variant: 'neutral' as const };
        return <Badge variant={cfg.variant}>{cfg.label}</Badge>;
      },
    },
    {
      key: 'amountVnd',
      header: t('finance.amount'),
      isNumeric: true,
      sortable: true,
      width: 160,
      render: (val: number) => formatCurrencyVnd(val),
    },
    { key: 'requestedByName', header: t('admin.requestedBy'), width: 170 },
    {
      key: 'requestedAtUtc',
      header: t('admin.requestedAt'),
      width: 150,
      sortable: true,
      render: (val: string) => formatDate(val),
    },
    {
      key: 'currentLevel',
      header: t('admin.currentLevel'),
      isNumeric: true,
      width: 130,
      render: (val: number) => formatNumber(val),
    },
    {
      key: 'actions',
      header: t('common.actions'),
      width: 180,
      render: (_: unknown, row: ApprovalRequest) => (
        <div className="vdbus-cell__actions">
          {row.status === 1 && (
            <>
              <Button variant="ghost" size="sm" onClick={() => handleDecide(row.id, true)}>
                {t('admin.approve')}
              </Button>
              <Button variant="ghost" size="sm" onClick={() => handleDecide(row.id, false)}>
                {t('admin.reject')}
              </Button>
            </>
          )}
        </div>
      ),
    },
  ];

  const catalogColumns: Column<CommonCatalog>[] = [
    { key: 'code', header: t('admin.catalogCode'), width: 150, sortable: true },
    { key: 'name', header: t('admin.catalogName'), width: 240 },
    {
      key: 'type',
      header: t('admin.catalogType'),
      width: 160,
      render: (val: number) => {
        if (val === 1) return t('admin.catalogType.route');
        if (val === 2) return t('admin.catalogType.region');
        if (val === 3) return t('admin.catalogType.vehicleType');
        if (val === 4) return t('admin.catalogType.cargoType');
        return t('admin.catalogType.other');
      },
    },
    { key: 'parentCode', header: t('admin.parentCode'), width: 150 },
    { key: 'description', header: t('common.description'), width: 220 },
    {
      key: 'sortOrder',
      header: t('admin.sortOrder'),
      isNumeric: true,
      width: 110,
      render: (val: number) => formatNumber(val),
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

  const notificationColumns: Column<NotificationMessage>[] = [
    { key: 'title', header: t('admin.notificationTitle'), width: 220 },
    { key: 'body', header: t('admin.notificationBody'), width: 280 },
    {
      key: 'channel',
      header: t('admin.channel'),
      width: 120,
      render: (val: number) => {
        if (val === 1) return 'Email';
        if (val === 2) return 'SMS';
        if (val === 3) return 'Zalo';
        return t('admin.channel.internal');
      },
    },
    {
      key: 'status',
      header: t('common.status'),
      width: 130,
      render: (val: number) => {
        const cfg = NOTIFICATION_STATUS[val] ?? { label: 'N/A', variant: 'neutral' as const };
        return <Badge variant={cfg.variant}>{cfg.label}</Badge>;
      },
    },
    { key: 'recipientAddress', header: t('admin.recipient'), width: 190 },
    { key: 'category', header: t('admin.category'), width: 140 },
    {
      key: 'priority',
      header: t('admin.priority'),
      isNumeric: true,
      width: 100,
      render: (val: number) => formatNumber(val),
    },
    {
      key: 'sentAtUtc',
      header: t('admin.sentAt'),
      width: 150,
      sortable: true,
      render: (val: string | null) => (val ? formatDate(val) : '-'),
    },
  ];

  const apiKeyColumns: Column<ApiKeyInfo>[] = [
    { key: 'keyName', header: t('admin.keyName'), width: 200, sortable: true },
    { key: 'keyPrefix', header: t('admin.keyPrefix'), width: 140 },
    {
      key: 'rateLimitPerMinute',
      header: t('admin.rateLimit'),
      isNumeric: true,
      width: 130,
      render: (val: number) => `${formatNumber(val)}/phút`,
    },
    {
      key: 'expiresAtUtc',
      header: t('admin.expiresAt'),
      width: 150,
      sortable: true,
      render: (val: string | null) => (val ? formatDate(val) : '-'),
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

  const webhookColumns: Column<WebhookEndpoint>[] = [
    { key: 'name', header: t('admin.webhookName'), width: 200, sortable: true },
    { key: 'url', header: t('admin.webhookUrl'), width: 280 },
    {
      key: 'events',
      header: t('admin.events'),
      width: 220,
      render: (val: string[]) => (val ?? []).join(', '),
    },
    {
      key: 'failureCount',
      header: t('admin.failureCount'),
      isNumeric: true,
      width: 130,
      render: (val: number) => formatNumber(val),
    },
    {
      key: 'lastTriggeredAtUtc',
      header: t('admin.lastTriggered'),
      width: 150,
      sortable: true,
      render: (val: string | null) => (val ? formatDate(val) : '-'),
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

  const integrationColumns: Column<IntegrationConfig>[] = [
    { key: 'name', header: t('admin.integrationName'), width: 200, sortable: true },
    {
      key: 'type',
      header: t('admin.integrationType'),
      width: 150,
      render: (val: number) => {
        if (val === 1) return 'GPS';
        if (val === 2) return 'IoT';
        if (val === 3) return 'VETC';
        if (val === 4) return 'ERP';
        if (val === 5) return t('admin.accounting');
        return t('admin.integrationType.other');
      },
    },
    {
      key: 'status',
      header: t('common.status'),
      width: 150,
      render: (val: number) => {
        const cfg = INTEGRATION_STATUS[val] ?? { label: 'N/A', variant: 'neutral' as const };
        return <Badge variant={cfg.variant}>{cfg.label}</Badge>;
      },
    },
    { key: 'baseUrl', header: t('admin.baseUrl'), width: 240 },
    {
      key: 'supportedFeatures',
      header: t('admin.features'),
      width: 220,
      render: (val: string[]) => (val ?? []).join(', '),
    },
    {
      key: 'isSandbox',
      header: t('admin.sandbox'),
      width: 120,
      render: (val: boolean) =>
        val ? <Badge variant="warning">{t('admin.yes')}</Badge> : <Badge variant="neutral">{t('admin.no')}</Badge>,
    },
    {
      key: 'lastSyncAtUtc',
      header: t('admin.lastSync'),
      width: 150,
      sortable: true,
      render: (val: string | null) => (val ? formatDate(val) : '-'),
    },
  ];

  const backupColumns: Column<BackupRecord>[] = [
    { key: 'backupCode', header: t('admin.backupCode'), width: 170, sortable: true },
    {
      key: 'type',
      header: t('admin.backupType'),
      width: 130,
      render: (val: number) =>
        val === 1 ? t('admin.backupType.full') : val === 2 ? t('admin.backupType.incremental') : t('admin.backupType.manual'),
    },
    {
      key: 'status',
      header: t('common.status'),
      width: 140,
      render: (val: number) => {
        const cfg = BACKUP_STATUS[val] ?? { label: 'N/A', variant: 'neutral' as const };
        return <Badge variant={cfg.variant}>{cfg.label}</Badge>;
      },
    },
    {
      key: 'startedAtUtc',
      header: t('admin.startedAt'),
      width: 150,
      sortable: true,
      render: (val: string) => formatDate(val),
    },
    {
      key: 'sizeBytes',
      header: t('admin.size'),
      isNumeric: true,
      width: 140,
      render: (val: number) => `${formatNumber(val / 1024 / 1024, 1)} MB`,
    },
    { key: 'storageLocation', header: t('admin.storage'), width: 200 },
    { key: 'checksum', header: t('admin.checksum'), width: 180 },
  ];

  const ruleColumns: Column<BusinessRule>[] = [
    { key: 'ruleCode', header: t('admin.ruleCode'), width: 160, sortable: true },
    { key: 'name', header: t('admin.ruleName'), width: 220 },
    {
      key: 'type',
      header: t('admin.ruleType'),
      width: 150,
      render: (val: number) => formatNumber(val),
    },
    {
      key: 'scope',
      header: t('admin.ruleScope'),
      width: 150,
      render: (val: number) => formatNumber(val),
    },
    { key: 'conditionExpression', header: t('admin.condition'), width: 220 },
    { key: 'actionExpression', header: t('admin.action'), width: 220 },
    {
      key: 'thresholdValue',
      header: t('admin.threshold'),
      isNumeric: true,
      width: 130,
      render: (val: number) => formatNumber(val),
    },
    {
      key: 'priority',
      header: t('admin.priority'),
      isNumeric: true,
      width: 110,
      render: (val: number) => formatNumber(val),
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
    {
      key: 'actions',
      header: t('common.actions'),
      width: 120,
      render: (_: unknown, row: BusinessRule) => (
        <Button variant="ghost" size="sm" onClick={() => handleToggleRule(row.id)}>
          {row.isActive ? t('admin.deactivate') : t('admin.activate')}
        </Button>
      ),
    },
  ];

  const scopeColumns: Column<DataScopeAssignment>[] = [
    { key: 'orgUnitName', header: t('admin.unitName'), width: 220, sortable: true },
    {
      key: 'scope',
      header: t('admin.scope'),
      width: 150,
      render: (val: number) => {
        if (val === 1) return t('admin.scope.all');
        if (val === 2) return t('admin.scope.unit');
        if (val === 3) return t('admin.scope.self');
        return t('admin.scope.custom');
      },
    },
    {
      key: 'allowedEntities',
      header: t('admin.allowedEntities'),
      width: 240,
      render: (val: string[]) => (val ?? []).join(', '),
    },
    {
      key: 'canRead',
      header: t('admin.canRead'),
      width: 110,
      render: (val: boolean) =>
        val ? <Badge variant="success">{t('admin.yes')}</Badge> : <Badge variant="neutral">{t('admin.no')}</Badge>,
    },
    {
      key: 'canWrite',
      header: t('admin.canWrite'),
      width: 110,
      render: (val: boolean) =>
        val ? <Badge variant="success">{t('admin.yes')}</Badge> : <Badge variant="neutral">{t('admin.no')}</Badge>,
    },
    {
      key: 'canApprove',
      header: t('admin.canApprove'),
      width: 120,
      render: (val: boolean) =>
        val ? <Badge variant="success">{t('admin.yes')}</Badge> : <Badge variant="neutral">{t('admin.no')}</Badge>,
    },
  ];

  const tenantColumns: Column<TenantSummary>[] = [
    { key: 'code', header: t('admin.tenantCode'), width: 140, sortable: true },
    { key: 'name', header: t('admin.tenantName'), width: 240 },
    { key: 'taxCode', header: t('admin.taxCode'), width: 160 },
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
    {
      key: 'createdAtUtc',
      header: t('common.createdAt'),
      width: 150,
      sortable: true,
      render: (val: string) => formatDate(val),
    },
  ];

  const tabs = [
    { id: 'org-units', label: t('admin.tab.orgUnits'), count: orgUnits.length },
    { id: 'workflows', label: t('admin.tab.workflows'), count: workflows.length },
    { id: 'requests', label: t('admin.tab.requests'), count: requests.length },
    { id: 'catalogs', label: t('admin.tab.catalogs'), count: catalogs.length },
    { id: 'notifications', label: t('admin.tab.notifications'), count: notifications.length },
    { id: 'api-keys', label: t('admin.tab.apiKeys'), count: apiKeys.length },
    { id: 'webhooks', label: t('admin.tab.webhooks'), count: webhooks.length },
    { id: 'integrations', label: t('admin.tab.integrations'), count: integrations.length },
    { id: 'backups', label: t('admin.tab.backups'), count: backups.length },
    { id: 'rules', label: t('admin.tab.rules'), count: businessRules.length },
    { id: 'scopes', label: t('admin.tab.scopes'), count: dataScopes.length },
    { id: 'tenants', label: t('admin.tab.tenants'), count: tenants.length },
  ];

  const renderTable = () => {
    const common = {
      isLoading,
      isError: Boolean(loadError),
      errorMessage: loadError ?? undefined,
      onRetry: fetchAll,
    };

    switch (activeTab) {
      case 'workflows':
        return (
          <DataTable
            data={workflowTable.items}
            columns={workflowColumns}
            rowKey={(r) => r.id}
            {...common}
            sortColumn={workflowTable.sortColumn}
            sortDirection={workflowTable.sortDirection}
            onSort={workflowTable.toggleSort}
            emptyText={t('admin.noWorkflow')}
            csvFileName={`vdbus-quy-trinh-phe-duyet-${new Date().toISOString().slice(0, 10)}.csv`}
            pagination={{
              pageIndex: workflowTable.pageIndex,
              pageSize: workflowTable.pageSize,
              totalItems: workflowTable.totalItems,
              onPageChange: workflowTable.setPageIndex,
              onPageSizeChange: workflowTable.setPageSize,
            }}
          />
        );
      case 'requests':
        return (
          <DataTable
            data={requestTable.items}
            columns={requestColumns}
            rowKey={(r) => r.id}
            {...common}
            sortColumn={requestTable.sortColumn}
            sortDirection={requestTable.sortDirection}
            onSort={requestTable.toggleSort}
            emptyText={t('admin.noRequest')}
            csvFileName={`vdbus-yeu-cau-phe-duyet-${new Date().toISOString().slice(0, 10)}.csv`}
            pagination={{
              pageIndex: requestTable.pageIndex,
              pageSize: requestTable.pageSize,
              totalItems: requestTable.totalItems,
              onPageChange: requestTable.setPageIndex,
              onPageSizeChange: requestTable.setPageSize,
            }}
          />
        );
      case 'catalogs':
        return (
          <DataTable
            data={catalogTable.items}
            columns={catalogColumns}
            rowKey={(r) => r.id}
            {...common}
            sortColumn={catalogTable.sortColumn}
            sortDirection={catalogTable.sortDirection}
            onSort={catalogTable.toggleSort}
            emptyText={t('admin.noCatalog')}
            csvFileName={`vdbus-danh-muc-${new Date().toISOString().slice(0, 10)}.csv`}
            pagination={{
              pageIndex: catalogTable.pageIndex,
              pageSize: catalogTable.pageSize,
              totalItems: catalogTable.totalItems,
              onPageChange: catalogTable.setPageIndex,
              onPageSizeChange: catalogTable.setPageSize,
            }}
          />
        );
      case 'notifications':
        return (
          <DataTable
            data={notificationTable.items}
            columns={notificationColumns}
            rowKey={(r) => r.id}
            {...common}
            sortColumn={notificationTable.sortColumn}
            sortDirection={notificationTable.sortDirection}
            onSort={notificationTable.toggleSort}
            emptyText={t('admin.noNotification')}
            csvFileName={`vdbus-thong-bao-${new Date().toISOString().slice(0, 10)}.csv`}
            pagination={{
              pageIndex: notificationTable.pageIndex,
              pageSize: notificationTable.pageSize,
              totalItems: notificationTable.totalItems,
              onPageChange: notificationTable.setPageIndex,
              onPageSizeChange: notificationTable.setPageSize,
            }}
          />
        );
      case 'api-keys':
        return (
          <DataTable
            data={apiKeyTable.items}
            columns={apiKeyColumns}
            rowKey={(r) => r.id}
            {...common}
            sortColumn={apiKeyTable.sortColumn}
            sortDirection={apiKeyTable.sortDirection}
            onSort={apiKeyTable.toggleSort}
            emptyText={t('admin.noApiKey')}
            csvFileName={`vdbus-api-key-${new Date().toISOString().slice(0, 10)}.csv`}
            pagination={{
              pageIndex: apiKeyTable.pageIndex,
              pageSize: apiKeyTable.pageSize,
              totalItems: apiKeyTable.totalItems,
              onPageChange: apiKeyTable.setPageIndex,
              onPageSizeChange: apiKeyTable.setPageSize,
            }}
          />
        );
      case 'webhooks':
        return (
          <DataTable
            data={webhookTable.items}
            columns={webhookColumns}
            rowKey={(r) => r.id}
            {...common}
            sortColumn={webhookTable.sortColumn}
            sortDirection={webhookTable.sortDirection}
            onSort={webhookTable.toggleSort}
            emptyText={t('admin.noWebhook')}
            csvFileName={`vdbus-webhook-${new Date().toISOString().slice(0, 10)}.csv`}
            pagination={{
              pageIndex: webhookTable.pageIndex,
              pageSize: webhookTable.pageSize,
              totalItems: webhookTable.totalItems,
              onPageChange: webhookTable.setPageIndex,
              onPageSizeChange: webhookTable.setPageSize,
            }}
          />
        );
      case 'integrations':
        return (
          <DataTable
            data={integrationTable.items}
            columns={integrationColumns}
            rowKey={(r) => r.id}
            {...common}
            sortColumn={integrationTable.sortColumn}
            sortDirection={integrationTable.sortDirection}
            onSort={integrationTable.toggleSort}
            emptyText={t('admin.noIntegration')}
            csvFileName={`vdbus-tich-hop-${new Date().toISOString().slice(0, 10)}.csv`}
            pagination={{
              pageIndex: integrationTable.pageIndex,
              pageSize: integrationTable.pageSize,
              totalItems: integrationTable.totalItems,
              onPageChange: integrationTable.setPageIndex,
              onPageSizeChange: integrationTable.setPageSize,
            }}
          />
        );
      case 'backups':
        return (
          <DataTable
            data={backupTable.items}
            columns={backupColumns}
            rowKey={(r) => r.id}
            {...common}
            sortColumn={backupTable.sortColumn}
            sortDirection={backupTable.sortDirection}
            onSort={backupTable.toggleSort}
            emptyText={t('admin.noBackup')}
            csvFileName={`vdbus-sao-luu-${new Date().toISOString().slice(0, 10)}.csv`}
            pagination={{
              pageIndex: backupTable.pageIndex,
              pageSize: backupTable.pageSize,
              totalItems: backupTable.totalItems,
              onPageChange: backupTable.setPageIndex,
              onPageSizeChange: backupTable.setPageSize,
            }}
          />
        );
      case 'rules':
        return (
          <DataTable
            data={ruleTable.items}
            columns={ruleColumns}
            rowKey={(r) => r.id}
            {...common}
            sortColumn={ruleTable.sortColumn}
            sortDirection={ruleTable.sortDirection}
            onSort={ruleTable.toggleSort}
            emptyText={t('admin.noRule')}
            csvFileName={`vdbus-quy-tac-${new Date().toISOString().slice(0, 10)}.csv`}
            pagination={{
              pageIndex: ruleTable.pageIndex,
              pageSize: ruleTable.pageSize,
              totalItems: ruleTable.totalItems,
              onPageChange: ruleTable.setPageIndex,
              onPageSizeChange: ruleTable.setPageSize,
            }}
          />
        );
      case 'scopes':
        return (
          <DataTable
            data={scopeTable.items}
            columns={scopeColumns}
            rowKey={(r) => r.id}
            {...common}
            sortColumn={scopeTable.sortColumn}
            sortDirection={scopeTable.sortDirection}
            onSort={scopeTable.toggleSort}
            emptyText={t('admin.noScope')}
            csvFileName={`vdbus-phan-quyen-du-lieu-${new Date().toISOString().slice(0, 10)}.csv`}
            pagination={{
              pageIndex: scopeTable.pageIndex,
              pageSize: scopeTable.pageSize,
              totalItems: scopeTable.totalItems,
              onPageChange: scopeTable.setPageIndex,
              onPageSizeChange: scopeTable.setPageSize,
            }}
          />
        );
      case 'tenants':
        return (
          <DataTable
            data={tenantTable.items}
            columns={tenantColumns}
            rowKey={(r) => r.id}
            {...common}
            sortColumn={tenantTable.sortColumn}
            sortDirection={tenantTable.sortDirection}
            onSort={tenantTable.toggleSort}
            emptyText={t('admin.noTenant')}
            csvFileName={`vdbus-doanh-nghiep-${new Date().toISOString().slice(0, 10)}.csv`}
            pagination={{
              pageIndex: tenantTable.pageIndex,
              pageSize: tenantTable.pageSize,
              totalItems: tenantTable.totalItems,
              onPageChange: tenantTable.setPageIndex,
              onPageSizeChange: tenantTable.setPageSize,
            }}
          />
        );
      default:
        return (
          <DataTable
            data={orgUnitTable.items}
            columns={orgUnitColumns}
            rowKey={(r) => r.id}
            {...common}
            sortColumn={orgUnitTable.sortColumn}
            sortDirection={orgUnitTable.sortDirection}
            onSort={orgUnitTable.toggleSort}
            emptyText={t('admin.noOrgUnit')}
            csvFileName={`vdbus-co-cau-to-chuc-${new Date().toISOString().slice(0, 10)}.csv`}
            pagination={{
              pageIndex: orgUnitTable.pageIndex,
              pageSize: orgUnitTable.pageSize,
              totalItems: orgUnitTable.totalItems,
              onPageChange: orgUnitTable.setPageIndex,
              onPageSizeChange: orgUnitTable.setPageSize,
            }}
          />
        );
    }
  };

  return (
    <div className="vdbus-page">
      <PageHeader
        title={t('admin.title')}
        subtitle={t('admin.subtitle')}
        breadcrumbs={[{ label: t('nav.group.admin') }, { label: t('nav.admin') }]}
        actions={
          <>
            <Button variant="outline" size="sm" onClick={fetchAll} disabled={isLoading}>
              <IconRefresh size={14} /> {t('common.refresh')}
            </Button>
            {activeTab === 'org-units' && (
              <Button variant="primary" size="sm" onClick={() => setIsModalOpen(true)}>
                <IconPlus size={14} /> {t('admin.createOrgUnit')}
              </Button>
            )}
            {activeTab === 'notifications' && (
              <Button variant="primary" size="sm" onClick={handleSendNotification}>
                <IconPlus size={14} /> {t('admin.sendNotification')}
              </Button>
            )}
            {activeTab === 'backups' && (
              <Button variant="primary" size="sm" onClick={handleCreateBackup}>
                <IconPlus size={14} /> {t('admin.createBackup')}
              </Button>
            )}
          </>
        }
      />

      <Banner variant="info" title={t('admin.title')}>
        {t('admin.subtitle')}
      </Banner>

      <Tabs
        items={tabs}
        activeId={activeTab}
        onChange={(id) => setActiveTab(id)}
        className="vdbus-page__tabs"
      />

      <div className="vdbus-panel">{renderTable()}</div>

      {/* Modal tạo đơn vị tổ chức */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={t('admin.createOrgUnit')}
        footer={
          <>
            <Button variant="ghost" onClick={() => setIsModalOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button variant="primary" onClick={handleCreateOrgUnit} disabled={isSaving}>
              {isSaving ? t('app.loading') : t('common.save')}
            </Button>
          </>
        }
      >
        <div className="vdbus-form">
          <FormField label={t('admin.unitCode')}>
            <Input
              value={formCode}
              onChange={(e) => setFormCode(e.target.value)}
              placeholder="VP-HN-01"
            />
          </FormField>

          <FormField label={t('admin.unitName')} required>
            <Input
              value={formName}
              onChange={(e) => setFormName(e.target.value)}
              placeholder={t('admin.unitName')}
            />
          </FormField>

          <FormField label={t('admin.level')}>
            <Select
              value={formLevel}
              onChange={(e) => setFormLevel(e.target.value)}
              options={[
                { value: '1', label: t('admin.level.company') },
                { value: '2', label: t('admin.level.branch') },
                { value: '3', label: t('admin.level.department') },
              ]}
            />
          </FormField>

          <FormField label={t('admin.parentUnit')}>
            <Select
              value={formParentId}
              onChange={(e) => setFormParentId(e.target.value)}
              options={[
                { value: '', label: t('common.none') },
                ...orgUnits.map((u) => ({ value: u.id, label: u.name })),
              ]}
            />
          </FormField>

          <FormField label={t('common.address')}>
            <Input
              value={formAddress}
              onChange={(e) => setFormAddress(e.target.value)}
              placeholder="Số 1 Đường Lê Lợi, Hà Nội"
            />
          </FormField>

          <FormField label={t('admin.province')}>
            <Select
              value={formProvince}
              onChange={(e) => setFormProvince(e.target.value)}
              options={[
                { value: 'HN', label: 'Hà Nội' },
                { value: 'HCM', label: 'TP. Hồ Chí Minh' },
                { value: 'DN', label: 'Đà Nẵng' },
              ]}
            />
          </FormField>

          <FormField label={t('admin.manager')}>
            <Input
              value={formManagerName}
              onChange={(e) => setFormManagerName(e.target.value)}
              placeholder="Nguyễn Văn C"
            />
          </FormField>

          <FormField label={t('common.phone')}>
            <Input
              value={formManagerPhone}
              onChange={(e) => setFormManagerPhone(e.target.value)}
              placeholder="0912345678"
            />
          </FormField>

          <FormField label={t('admin.headcount')}>
            <Input
              type="number"
              value={formHeadcount}
              onChange={(e) => setFormHeadcount(e.target.value)}
              isTabular
            />
          </FormField>
        </div>
      </Modal>
    </div>
  );
};
