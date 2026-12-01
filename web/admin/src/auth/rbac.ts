/**
 * Phan quyen theo vai tro (RBAC) cho Web Admin.
 *
 * Vai tro backend (.NET `UserRole` enum):
 * - Admin       : Toan quyen
 * - Dispatcher  : Dieu phoi van tai, don hang, tai xe
 * - FleetManager: Quan ly doi xe, tai xe, bao duong
 * - Accountant  : Hoa don, doi soat, P&L, thu phi
 * - Driver      : Ung dung tai xe
 * - Shipper     : Cong he khach hang
 */
export type UserRole = 'Admin' | 'Dispatcher' | 'FleetManager' | 'Accountant' | 'Driver' | 'Shipper';

/** Tat ca mo khoa quyen (permission key) cua he thong. */
export const ALL_PERMISSIONS = [
  'dashboard.view',
  'orders.view',
  'orders.manage',
  'dispatch.view',
  'dispatch.assign',
  'customers.view',
  'customers.manage',
  'vehicles.view',
  'vehicles.manage',
  'drivers.view',
  'drivers.manage',
  'invoices.view',
  'invoices.manage',
  'tolls.view',
  'tolls.reconcile',
  'regulations.view',
  'regulations.manage',
  'subscriptions.view',
  'copilot.query',
  'fleetMap.view',
  'telematics.view',
  'hos.view',
  'axleLoad.calculate',
  'pnl.view',
  'fuel.view',
  'fuel.manage',
  'trips.view',
  'trips.manage',
  'audit.view',
  'settings.view',
  'users.view',
  'users.manage',
] as const;

export type Permission = (typeof ALL_PERMISSIONS)[number];

/** Quyen theo vai tro. `Admin` duoc cap tat ca. */
const ROLE_PERMISSIONS: Record<UserRole, Permission[]> = {
  Admin: [...ALL_PERMISSIONS],
  Dispatcher: [
    'dashboard.view',
    'orders.view',
    'orders.manage',
    'dispatch.view',
    'dispatch.assign',
    'customers.view',
    'vehicles.view',
    'drivers.view',
    'invoices.view',
    'tolls.view',
    'regulations.view',
    'fleetMap.view',
    'telematics.view',
    'hos.view',
    'axleLoad.calculate',
    'trips.view',
    'fuel.view',
    'copilot.query',
    'subscriptions.view',
  ],
  FleetManager: [
    'dashboard.view',
    'orders.view',
    'customers.view',
    'vehicles.view',
    'vehicles.manage',
    'drivers.view',
    'drivers.manage',
    'fleetMap.view',
    'telematics.view',
    'hos.view',
    'fuel.view',
    'fuel.manage',
    'trips.view',
    'axleLoad.calculate',
    'subscriptions.view',
    'copilot.query',
  ],
  Accountant: [
    'dashboard.view',
    'orders.view',
    'customers.view',
    'invoices.view',
    'invoices.manage',
    'tolls.view',
    'tolls.reconcile',
    'pnl.view',
    'fuel.view',
    'trips.view',
    'subscriptions.view',
    'copilot.query',
    'audit.view',
  ],
  Driver: ['dashboard.view', 'orders.view', 'trips.view', 'telematics.view', 'hos.view'],
  Shipper: ['dashboard.view', 'orders.view', 'orders.manage', 'trips.view', 'invoices.view'],
};

/**
 * Chuan hoa ten vai tro tu backend. Backend .NET enum co the tra ve
 * chuoi PascalCase ('FleetManager') hoac kieu numeric.
 */
export function normalizeRole(role: string | number | undefined | null): UserRole {
  if (role === null || role === undefined) return 'Shipper';
  if (typeof role === 'number') {
    // .NET UserRole: 0=Admin, 1=Dispatcher, 2=FleetManager, 3=Accountant, 4=Driver, 5=Shipper
    const byIndex: UserRole[] = [
      'Admin',
      'Dispatcher',
      'FleetManager',
      'Accountant',
      'Driver',
      'Shipper',
    ];
    return byIndex[role] ?? 'Shipper';
  }
  const normalized = role.trim().toLowerCase().replace(/[\s_-]/g, '');
  const match = (Object.keys(ROLE_PERMISSIONS) as UserRole[]).find(
    (r) => r.toLowerCase() === normalized
  );
  return match ?? 'Shipper';
}

/** Tra ve danh sach quyen cua vai tro. */
export function getRolePermissions(role: string | number | undefined | null): Permission[] {
  return ROLE_PERMISSIONS[normalizeRole(role)];
}

/** Kiem tra vai tro co quyen hay khong. */
export function hasPermission(
  role: string | number | undefined | null,
  permission: Permission
): boolean {
  return getRolePermissions(role).includes(permission);
}

/** Kiem tra vai tro co it nhat mot quyen trong danh sach. */
export function hasAnyPermission(
  role: string | number | undefined | null,
  permissions: Permission[]
): boolean {
  const granted = getRolePermissions(role);
  return permissions.some((p) => granted.includes(p));
}
