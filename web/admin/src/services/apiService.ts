/**
 * VDBus Admin API Service - Lop truy cap API tong hop cho Web Admin.
 *
 * Moi nhom chuc nang deu co method tuong ung voi endpoint backend
 * (`backend/src/VDBus.Api/Controllers`). Frontend KHONG duoc goi truc tiep
 * `apiClient` cho nhung nhom nay - hay dung service de giup nhat tap trung.
 */
import { apiClient } from './apiClient';

// ===========================================================================
// 1. AUTH
// ===========================================================================
export interface UserDto {
  id: string;
  tenantId: string;
  tenantName: string;
  fullName: string;
  email: string;
  role: string;
  roleName: string;
}

export interface LoginResponse {
  accessToken: string;
  refreshToken: string;
  expiresAtUtc: string;
  user: UserDto;
}

export const authService = {
  async login(email: string, password: string): Promise<LoginResponse> {
    const { data } = await apiClient.post<LoginResponse>('/auth/login', { email, password });
    return data;
  },

  async me(): Promise<UserDto> {
    const { data } = await apiClient.get<UserDto>('/auth/me');
    return data;
  },
};

// ===========================================================================
// 2. DISPATCH - Phan bo phuong tien & tai xe
// ===========================================================================
export interface VehicleRecommendationItem {
  vehicleId: string;
  licensePlate: string;
  vehicleType: string;
  driverId: string | null;
  driverName: string;
  totalScore: number;
  capacityScore: number;
  typeScore: number;
  distanceScore: number;
  backhaulScore: number;
  distanceKm: number;
  capacityUtilizationPercent: number;
  isBackhaulCandidate: boolean;
  isOverweight: boolean;
  breakdownReasons: string[];
}

export interface DispatchRecommendation {
  orderId: string;
  orderCode: string;
  orderWeightKg: number;
  requiredVehicleType: string;
  recommendedVehicles: VehicleRecommendationItem[];
}

export interface AssignDispatchRequest {
  orderId: string;
  vehicleId: string;
  driverId: string;
}

export const dispatchService = {
  async getRecommendations(orderId: string): Promise<DispatchRecommendation> {
    const { data } = await apiClient.get<DispatchRecommendation>(
      `/dispatch/recommendations/${orderId}`
    );
    return data;
  },

  async assignVehicleAndDriver(request: AssignDispatchRequest): Promise<void> {
    await apiClient.post('/dispatch/assign', request);
  },
};

// ===========================================================================
// 3. REGULATIONS - Quy dinh phat luong
// ===========================================================================
export interface RegulationRule {
  id: string;
  code: string;
  title: string;
  description: string;
  region: string;
  vehicleType: string;
  maxWeightKg: number;
  maxHeightCm: number;
  maxLengthCm: number;
  restrictStartTime: string | null;
  restrictEndTime: string | null;
  restrictDays: string | null;
  effectiveFrom: string;
  effectiveTo: string | null;
  penaltyAmountVnd: number;
  isActive: boolean;
}

export const regulationsService = {
  async getRules(): Promise<RegulationRule[]> {
    const { data } = await apiClient.get<RegulationRule[]>('/regulations');
    return data;
  },

  async createRule(rule: Partial<RegulationRule>): Promise<void> {
    await apiClient.post('/regulations', rule);
  },
};

// ===========================================================================
// 4. TOLLS - Phi & Bo lao VETC
// ===========================================================================
export interface TollTransaction {
  id: string;
  transactionCode: string;
  stationName: string;
  tollProvider: string;
  amountVnd: number;
  passedAtUtc: string;
  isReconciled: boolean;
  isSimulated: boolean;
}

export interface TollReconciliationResult {
  tripId: string;
  tripCode: string;
  licensePlate: string;
  totalTollAmountVnd: number;
  stationCount: number;
  transactions: TollTransaction[];
  isSimulated: boolean;
}

export const tollsService = {
  async getTransactions(tripId?: string): Promise<TollTransaction[]> {
    const { data } = await apiClient.get<TollTransaction[]>('/tolls/transactions', {
      params: tripId ? { tripId } : undefined,
    });
    return data;
  },

  async reconcileTrip(tripId: string): Promise<TollReconciliationResult> {
    const { data } = await apiClient.post<TollReconciliationResult>(
      `/tolls/reconcile-trip/${tripId}`
    );
    return data;
  },
};

// ===========================================================================
// 5. E-INVOICE - Hoa don dien tu
// ===========================================================================
export interface EInvoiceResult {
  invoiceId: string;
  eInvoiceNumber: string;
  invoiceSeries: string;
  taxAuthorityCode: string;
  lookupCode: string;
  lookupPortalUrl: string;
  digitalSignatureHash: string;
  signedXmlPayload: string;
  issuedAtUtc: string;
  isSimulated: boolean;
}

export interface EInvoiceLookup {
  lookupCode: string;
  isFound: boolean;
  invoiceNumber: string;
  totalAmountVnd: number;
  issuedAtUtc: string;
}

export const eInvoiceService = {
  async issue(invoiceId: string): Promise<EInvoiceResult> {
    const { data } = await apiClient.post<EInvoiceResult>(`/einvoice/issue/${invoiceId}`);
    return data;
  },

  async lookup(lookupCode: string): Promise<EInvoiceLookup> {
    const { data } = await apiClient.get<EInvoiceLookup>(`/einvoice/lookup/${lookupCode}`);
    return data;
  },

  async complianceNotice(): Promise<{ title: string; content: string; effectiveDate: string }> {
    const { data } = await apiClient.get('/einvoice/compliance-notice');
    return data;
  },
};

// ===========================================================================
// 6. VIETQR - Thanh toan ngan hang
// ===========================================================================
export interface VietQrResponse {
  invoiceId: string;
  invoiceCode: string;
  bankCode: string;
  accountNumber: string;
  accountName: string;
  amountVnd: number;
  paymentDescription: string;
  qrImageUrl: string;
  qrCodeText: string;
  expiresAtUtc: string;
}

export const paymentsService = {
  async generateVietQr(invoiceId: string): Promise<VietQrResponse> {
    const { data } = await apiClient.post<VietQrResponse>('/payments/vietqr/generate', { invoiceId });
    return data;
  },
};

// ===========================================================================
// 7. METERING - Dinh muc su dung (quota)
// ===========================================================================
export interface TenantUsageMetering {
  tenantId: string;
  tenantName: string;
  planName: string;
  planTier: string;
  activeVehicles: number;
  maxVehicles: number;
  vehicleUsagePercentage: number;
  ordersThisMonth: number;
  maxOrdersPerMonth: number;
  orderUsagePercentage: number;
  ioTEventsToday: number;
  maxIoTEventsPerDay: number;
  ioTUsagePercentage: number;
  storageUsedMb: number;
  maxStorageMb: number;
  storageUsagePercentage: number;
  isQuotaExceeded: boolean;
  warningMessage: string;
}

export interface SubscriptionPlan {
  id: string;
  name: string;
  tier: string;
  monthlyPriceVnd: number;
  maxVehicles: number;
  maxOrdersPerMonth: number;
  maxIoTEventsPerDay: number;
  maxStorageMb: number;
  featureSummary: string;
}

export const meteringService = {
  async getUsage(): Promise<TenantUsageMetering> {
    const { data } = await apiClient.get<TenantUsageMetering>('/metering/usage');
    return data;
  },

  async getPlans(): Promise<SubscriptionPlan[]> {
    const { data } = await apiClient.get<SubscriptionPlan[]>('/metering/plans');
    return data;
  },

  async checkQuota(): Promise<{ allowed: boolean; message: string }> {
    const { data } = await apiClient.get<{ allowed: boolean; message: string }>(
      '/metering/check-quota'
    );
    return data;
  },
};

// ===========================================================================
// 8. COPILOT - Tro ly AI van hanh
// ===========================================================================
export interface CopilotQueryResponse {
  question: string;
  answerMarkdown: string;
  dataSourcesCited: string[];
  referencedRecordsCount: number;
  calculatedAtUtc: string;
  isReadOnly: boolean;
}

export const copilotService = {
  async query(question: string): Promise<CopilotQueryResponse> {
    const { data } = await apiClient.post<CopilotQueryResponse>('/copilot/query', { question });
    return data;
  },
};

// ===========================================================================
// 9. AUDIT LOG - Nhat ky thao tac
// ===========================================================================
export interface AuditLogEntry {
  id: string;
  occurredAtUtc: string;
  tenantId: string;
  userId: string;
  userEmail: string;
  action: string;
  entityType: string;
  entityId: string;
  ipAddress: string;
  userAgent: string;
  details: string;
  severity: string;
}

export const auditService = {
  async getLogs(params?: {
    pageIndex?: number;
    pageSize?: number;
    userId?: string;
    action?: string;
  }): Promise<{ items: AuditLogEntry[]; totalCount: number }> {
    const { data } = await apiClient.get<{ items: AuditLogEntry[]; totalCount: number }>(
      '/audit/logs',
      { params }
    );
    return data;
  },
};

// ===========================================================================
// 10. TRIPS / ORDERS / VEHICLES / DRIVERS / INVOICES
// ===========================================================================
export interface Trip {
  id: string;
  tripCode: string;
  orderId: string;
  vehicleId: string;
  licensePlate?: string;
  driverId: string;
  status: string;
  startAtUtc: string | null;
  endAtUtc: string | null;
  totalDistanceKm: number;
  totalDurationMinutes: number;
  tollAmountVnd: number;
  fuelAmountVnd: number;
  driverLaborCostVnd: number;
  createdAtUtc: string;
}

export const tripsService = {
  async getTrips(status?: string): Promise<Trip[]> {
    const { data } = await apiClient.get<Trip[]>('/trips', {
      params: status ? { status } : undefined,
    });
    return data;
  },

  async getActiveTripForDriver(): Promise<Trip | null> {
    const { data } = await apiClient.get<Trip | null>('/trips/driver/active');
    return data;
  },

  async advanceStatus(tripId: string): Promise<void> {
    await apiClient.post(`/trips/${tripId}/advance-status`);
  },
};

export interface Order {
  id: string;
  orderCode: string;
  customerId: string;
  customerName: string;
  pickupAddress: string;
  deliveryAddress: string;
  pickupAtUtc: string;
  deliveryAtUtc: string;
  weightKg: number;
  volumeCbm: number;
  requiredVehicleType: string;
  status: string;
  assignedVehicleId: string | null;
  assignedDriverId: string | null;
  createdAtUtc: string;
}

export const ordersService = {
  async getOrders(): Promise<Order[]> {
    const { data } = await apiClient.get<Order[]>('/orders');
    return data;
  },

  async getOrder(id: string): Promise<Order> {
    const { data } = await apiClient.get<Order>(`/orders/${id}`);
    return data;
  },

  async createOrder(order: Partial<Order>): Promise<void> {
    await apiClient.post('/orders', order);
  },

  async transition(id: string, targetStatus: string): Promise<void> {
    await apiClient.post(`/orders/${id}/transition`, { targetStatus });
  },
};

export interface Vehicle {
  id: string;
  licensePlate: string;
  vehicleType: string;
  capacityKg: number;
  capacityCbm: number;
  status: string;
  currentDriverId: string | null;
  currentLocationLat: number | null;
  currentLocationLng: number | null;
  odometerKm: number;
  fuelType: string;
  lastMaintenanceAtUtc: string | null;
  nextMaintenanceAtUtc: string | null;
}

export const vehiclesService = {
  async getVehicles(status?: string): Promise<Vehicle[]> {
    const { data } = await apiClient.get<Vehicle[]>('/vehicles', {
      params: status ? { status } : undefined,
    });
    return data;
  },

  async updateVehicle(id: string, vehicle: Partial<Vehicle>): Promise<void> {
    await apiClient.put(`/vehicles/${id}`, vehicle);
  },
};

export interface Driver {
  id: string;
  fullName: string;
  licenseNumber: string;
  phoneNumber: string;
  status: string;
  currentVehicleId: string | null;
  hosRemainingMinutes: number;
  certificateExpiry: string | null;
}

export const driversService = {
  async getDrivers(status?: string): Promise<Driver[]> {
    const { data } = await apiClient.get<Driver[]>('/drivers', {
      params: status ? { status } : undefined,
    });
    return data;
  },
};

export interface Invoice {
  id: string;
  invoiceCode: string;
  customerId: string;
  customerName: string;
  subtotalVnd: number;
  taxVnd: number;
  totalVnd: number;
  status: string;
  issuedAtUtc: string;
  dueAtUtc: string;
  paidAtUtc: string | null;
  currency: string;
  isReconciled: boolean;
}

export const invoicesService = {
  async getInvoices(status?: string): Promise<Invoice[]> {
    const { data } = await apiClient.get<Invoice[]>('/invoices', {
      params: status ? { status } : undefined,
    });
    return data;
  },

  async reconcileAndMarkPaid(invoiceId: string, request: {
    bankTransactionId: string;
    paidAmountVnd: number;
    paidAtUtc?: string;
  }): Promise<void> {
    await apiClient.post(`/invoices/${invoiceId}/reconcile`, request);
  },
};

// ===========================================================================
// 11. TELEMATICS - Dinh vi & IoT
// ===========================================================================
export interface Telemetry {
  vehicleId: string;
  tripId: string | null;
  latitude: number;
  longitude: number;
  speedKph: number;
  heading: number;
  engineTempC: number;
  cargoTempC: number | null;
  fuelLevelPercent: number | null;
  recordedAtUtc: string;
}

export const telematicsService = {
  async getFleetLiveLocations(): Promise<Telemetry[]> {
    const { data } = await apiClient.get<Telemetry[]>('/telematics/fleet-live');
    return data;
  },

  async getVehicleHistory(vehicleId: string): Promise<Telemetry[]> {
    const { data } = await apiClient.get<Telemetry[]>(`/telematics/vehicle/${vehicleId}/history`);
    return data;
  },
};

// ===========================================================================
// 12. HOS - Thoi gian nghi
// ===========================================================================
export interface HosStatus {
  driverId: string;
  driverName: string;
  remainingDriveMinutes: number;
  remainingRestMinutes: number;
  lastRestEndUtc: string | null;
  nextRestDueUtc: string | null;
  violations: string[];
  isDetained: boolean;
}

export const hosService = {
  async getFleetOverview(): Promise<HosStatus[]> {
    const { data } = await apiClient.get<HosStatus[]>('/hos/fleet-overview');
    return data;
  },

  async getDriverStatus(driverId: string): Promise<HosStatus> {
    const { data } = await apiClient.get<HosStatus>(`/hos/driver/${driverId}`);
    return data;
  },
};

// ===========================================================================
// 13. PNL - Hieu qua hoat dong
// ===========================================================================
export interface PnLSummary {
  totalRevenueVnd: number;
  totalCostVnd: number;
  grossProfitVnd: number;
  grossMarginPercent: number;
  revenuePerVehicleVnd: number;
  averageTripMarginVnd: number;
  periodStartUtc: string;
  periodEndUtc: string;
}

export const pnlService = {
  async getSummary(from?: string, to?: string): Promise<PnLSummary> {
    const { data } = await apiClient.get<PnLSummary>('/pnl/summary', {
      params: { from, to },
    });
    return data;
  },
};

// ===========================================================================
// 14. MAINTENANCE / FUEL / GEOFENCE / POD
// ===========================================================================
export interface MaintenanceOrder {
  id: string;
  vehicleId: string;
  licensePlate: string;
  serviceType: string;
  scheduledAtUtc: string;
  completedAtUtc: string | null;
  status: string;
  costVnd: number;
  workshopName: string;
}

export const maintenanceService = {
  async getOrders(vehicleId?: string): Promise<MaintenanceOrder[]> {
    const { data } = await apiClient.get<MaintenanceOrder[]>('/maintenance/orders', {
      params: vehicleId ? { vehicleId } : undefined,
    });
    return data;
  },

  async completeOrder(id: string, notes?: string): Promise<void> {
    await apiClient.put(`/maintenance/orders/${id}/complete`, { notes });
  },
};

export interface Geofence {
  id: string;
  name: string;
  type: string;
  latitude: number;
  longitude: number;
  radiusMeters: number;
  restrictHoursStart: string | null;
  restrictHoursEnd: string | null;
  maxWeightKg: number | null;
  isActive: boolean;
}

export const geofencesService = {
  async getGeofences(): Promise<Geofence[]> {
    const { data } = await apiClient.get<Geofence[]>('/geofences');
    return data;
  },
};

export interface PodResult {
  orderId: string;
  signatureHash: string;
  receivedAtUtc: string;
  isValid: boolean;
  signedXmlPayload: string;
}

export const podService = {
  async submit(payload: {
    orderId: string;
    driverId: string;
    signatureData: string;
    signerName: string;
    signedAtUtc: string;
    latitude?: number;
    longitude?: number;
  }): Promise<PodResult> {
    const { data } = await apiClient.post<PodResult>('/pod/submit', payload);
    return data;
  },

  async verify(orderId: string): Promise<{ isValid: boolean; signedAtUtc: string; hash: string }> {
    const { data } = await apiClient.get(`/pod/verify/${orderId}`);
    return data;
  },
};

// ===========================================================================
// 15. SETTINGS - Cau hinh he thong
// ===========================================================================
export interface AppSetting {
  id: string;
  key: string;
  value: string;
  category: string;
  description: string;
  isEditable: boolean;
  updatedAtUtc: string;
}

export const settingsService = {
  async getSettings(): Promise<AppSetting[]> {
    const { data } = await apiClient.get<AppSetting[]>('/admin/settings');
    return data;
  },

  async createSetting(payload: {
    key: string;
    value: string;
    category: string;
    description: string;
  }): Promise<AppSetting> {
    const { data } = await apiClient.post<AppSetting>('/admin/settings', payload);
    return data;
  },

  async updateSetting(id: string, payload: {
    value: string;
    category: string;
    description: string;
  }): Promise<AppSetting> {
    const { data } = await apiClient.put<AppSetting>(`/admin/settings/${id}`, payload);
    return data;
  },

  async deleteSetting(id: string): Promise<void> {
    await apiClient.delete(`/admin/settings/${id}`);
  },
};

// ===========================================================================
// 16. USERS - Quan ly tai khoan nguoi dung
// ===========================================================================
export interface AdminUser {
  id: string;
  email: string;
  fullName: string;
  role: string;
  tenantId: string;
  isActive: boolean;
  phone: string;
  lastLoginAtUtc: string | null;
  createdAtUtc: string;
}

export const usersService = {
  async getUsers(): Promise<AdminUser[]> {
    const { data } = await apiClient.get<AdminUser[]>('/admin/users');
    return data;
  },

  async createUser(payload: {
    email: string;
    password: string;
    fullName: string;
    phone: string;
    role: string;
  }): Promise<AdminUser> {
    const { data } = await apiClient.post<AdminUser>('/admin/users', payload);
    return data;
  },

  async setUserActive(id: string, isActive: boolean): Promise<{ id: string; isActive: boolean }> {
    const { data } = await apiClient.put<{ id: string; isActive: boolean }>(
      `/admin/users/${id}/status`,
      { isActive }
    );
    return data;
  },
};
