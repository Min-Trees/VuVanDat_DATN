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
import { usersService, type AdminUser } from '../services/apiService';
import { useDataTable } from '../hooks/useDataTable';
import { ALL_PERMISSIONS, getRolePermissions, type UserRole } from '../auth/rbac';
import { toStatusLabel, USER_ROLE_LABELS } from '../utils/statusLabels';
import '../styles/Page.scss';

const ROLES: UserRole[] = [
  'Admin',
  'Dispatcher',
  'FleetManager',
  'Accountant',
  'Driver',
  'Shipper',
];

function normalizeUser(raw: any): AdminUser {
  return {
    id: raw.id ?? raw.Id ?? '',
    email: raw.email ?? raw.Email ?? raw.userName ?? raw.UserName ?? '',
    fullName: raw.fullName ?? raw.FullName ?? raw.displayName ?? raw.DisplayName ?? '',
    role: toStatusLabel(raw.role ?? raw.Role, USER_ROLE_LABELS, 'shipper'),
    tenantId: raw.tenantId ?? raw.TenantId ?? '',
    isActive: raw.isActive ?? raw.IsActive ?? true,
    phone: raw.phone ?? raw.Phone ?? '',
    lastLoginAtUtc: raw.lastLoginAtUtc ?? raw.LastLoginAtUtc ?? null,
    createdAtUtc: raw.createdAtUtc ?? raw.CreatedAtUtc ?? '',
  };
}

export const UsersPage: React.FC = () => {
  const { t, formatDateTime, formatNumber } = useI18n();
  const { addToast } = useToast();

  const [users, setUsers] = useState<AdminUser[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [roleFilter, setRoleFilter] = useState('ALL');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [form, setForm] = useState({
    email: '',
    password: '',
    fullName: '',
    role: 'Dispatcher' as UserRole,
    phone: '',
  });

  const table = useDataTable<AdminUser>({ initialData: users, initialPageSize: 10 });

  const fetchUsers = async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const raw = await usersService.getUsers();
      setUsers(raw.map(normalizeUser));
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Kh\u00f4ng th\u1ec3 t\u1ea3i danh s\u00e1ch ng\u01b0\u1eddng d\u00f9ng.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    table.setFilter(
      roleFilter === 'ALL'
        ? null
        : (user) => String(user.role).toLowerCase() === roleFilter.toLowerCase()
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roleFilter]);

  const handleCreate = async () => {
    setFormError(null);
    if (!form.email.trim()) {
      setFormError('Email đăng nhập là bắt buộc.');
      return;
    }
    if (!form.fullName.trim()) {
      setFormError('Họ và tên người dùng là bắt buộc.');
      return;
    }
    if (!form.password.trim()) {
      setFormError('Mật khẩu khởi tạo là bắt buộc.');
      return;
    }
    setIsSaving(true);
    try {
      await usersService.createUser({
        email: form.email.trim(),
        password: form.password,
        fullName: form.fullName.trim(),
        role: form.role,
        phone: form.phone.trim(),
      });
      addToast(t('users.created'), 'success');
      setIsModalOpen(false);
      setForm({ email: '', password: '', fullName: '', role: 'Dispatcher', phone: '' });
      await fetchUsers();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : t('app.error'));
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleActive = async (user: AdminUser) => {
    try {
      await usersService.setUserActive(user.id, !user.isActive);
      addToast(
        user.isActive ? t('users.deactivated') : t('users.activated'),
        'success'
      );
      await fetchUsers();
    } catch (err) {
      addToast(err instanceof Error ? err.message : t('app.error'), 'error');
    }
  };

  const columns: Column<AdminUser>[] = [
    {
      key: 'fullName',
      header: t('users.fullName'),
      width: 200,
      sortable: true,
      render: (val: string, row: AdminUser) => (
        <div>
          <span className="vdbus-cell__primary">{val || row.email}</span>
          {row.email && <div className="vdbus-cell__sub">{row.email}</div>}
        </div>
      ),
    },
    {
      key: 'role',
      header: t('users.role'),
      width: 150,
      sortable: true,
      render: (val: string) => {
        const normalized = val.toLowerCase();
        const variant =
          normalized === 'admin'
            ? 'error'
            : normalized === 'dispatcher'
              ? 'info'
              : normalized === 'fleetmanager'
                ? 'success'
                : normalized === 'accountant'
                  ? 'warning'
                  : 'neutral';
        return <Badge variant={variant as any}>{val}</Badge>;
      },
    },
    {
      key: 'permissions',
      header: t('users.role'),
      width: 150,
      render: (_val: unknown, row: AdminUser) => {
        const granted = getRolePermissions(row.role).length;
        return (
          <span className="vdbus-cell__mono">
            {formatNumber(granted)}/{formatNumber(ALL_PERMISSIONS.length)}
          </span>
        );
      },
    },
    {
      key: 'phone',
      header: t('users.phone'),
      width: 140,
      render: (val: string) => <span className="vdbus-cell__mono">{val || '-'}</span>,
    },
    {
      key: 'isActive',
      header: t('common.status'),
      width: 120,
      sortable: true,
      render: (val: boolean) =>
        val ? (
          <Badge variant="success">{t('users.active')}</Badge>
        ) : (
          <Badge variant="error">{t('users.inactive')}</Badge>
        ),
    },
    {
      key: 'lastLoginAtUtc',
      header: t('users.lastLogin'),
      width: 175,
      sortable: true,
      render: (val: string | null) => (val ? formatDateTime(val) : t('users.never')),
    },
    {
      key: 'actions',
      header: t('common.actions'),
      width: 140,
      render: (_: unknown, row: AdminUser) => (
        <Button variant="outline" size="sm" onClick={() => handleToggleActive(row)}>
          {row.isActive ? t('users.deactivate') : t('users.activate')}
        </Button>
      ),
    },
  ];

  return (
    <div className="vdbus-page">
      <PageHeader
        title={t('users.title')}
        subtitle={t('users.subtitle')}
        breadcrumbs={[
          { label: t('nav.group.system') },
          { label: t('nav.users') },
        ]}
        actions={
          <div className="vdbus-header-actions">
            <Button variant="outline" size="sm" onClick={fetchUsers} disabled={isLoading}>
              <IconRefresh size={14} /> {t('common.refresh')}
            </Button>
            <Button variant="primary" size="sm" onClick={() => setIsModalOpen(true)}>
              <IconPlus size={14} /> {t('users.addUser')}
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
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            options={[
              { value: 'ALL', label: t('common.all') },
              ...ROLES.map((r) => ({ value: r, label: r })),
            ]}
            aria-label={t('users.role')}
          />
        </div>
      </div>

      <div className="vdbus-panel">
        <DataTable
          data={table.items}
          columns={columns}
          rowKey={(r) => r.id || r.email}
          isLoading={isLoading}
          isError={Boolean(loadError)}
          errorMessage={loadError ?? undefined}
          onRetry={fetchUsers}
          sortColumn={table.sortColumn}
          sortDirection={table.sortDirection}
          onSort={table.toggleSort}
          csvFileName={`vdbus-users-${new Date().toISOString().slice(0, 10)}.csv`}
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
        onClose={() => setIsModalOpen(false)}
        title={t('users.addUser')}
        size="base"
        footer={
          <div className="vdbus-modal-footer">
            <Button variant="ghost" size="sm" onClick={() => setIsModalOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button variant="primary" size="sm" onClick={handleCreate} disabled={isSaving}>
              {isSaving ? t('common.saving') : t('common.save')}
            </Button>
          </div>
        }
      >
        <div className="vdbus-form-grid">
          {formError && <div className="vdbus-form-error">{formError}</div>}
          <FormField label={t('users.email')} required>
            <Input
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="email@company.vn"
            />
          </FormField>
          <FormField label={t('users.fullName')} required>
            <Input
              value={form.fullName}
              onChange={(e) => setForm({ ...form, fullName: e.target.value })}
            />
          </FormField>
          <FormField label={t('auth.password')} required>
            <Input
              type="password"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              placeholder="••••••••"
            />
          </FormField>
          <FormField label={t('users.phone')}>
            <Input
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              placeholder="09xx xxx xxx"
            />
          </FormField>
          <FormField label={t('users.role')} required>
            <Select
              value={form.role}
              onChange={(e) => setForm({ ...form, role: e.target.value as UserRole })}
              options={ROLES.map((r) => ({ value: r, label: r }))}
            />
          </FormField>
        </div>
      </Modal>
    </div>
  );
};
