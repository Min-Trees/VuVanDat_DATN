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
  provinceCode: string;
  routeName: string;
  vehicleType: string;
  startTime: string | null;
  endTime: string | null;
  maxWeightTons: number | null;
  estimatedFineVnd: number | null;
  sourceReference: string;
  legalNote: string;
  isActive: boolean;
  version?: number;
  // Legacy optional aliases
  code?: string;
  title?: string;
  description?: string;
  region?: string;
  maxWeightKg?: number;
  restrictStartTime?: string | null;
  restrictEndTime?: string | null;
  effectiveFrom?: string;
}

export const regulationsService = {
  async getRules(): Promise<RegulationRule[]> {
    const { data } = await apiClient.get<RegulationRule[]>('/regulations');
    return data;
  },

  async getPaged(params: {
    page: number;
    pageSize: number;
    search?: string;
    sort?: string;
    provinceCode?: string;
    isActive?: boolean;
  }) {
    const { data } = await apiClient.get('/regulations/paged', { params });
    return data;
  },

  async createRule(rule: Partial<RegulationRule>): Promise<RegulationRule> {
    const { data } = await apiClient.post<RegulationRule>('/regulations', rule);
    return data;
  },

  async updateRule(id: string, rule: Partial<RegulationRule>, version?: number): Promise<RegulationRule> {
    const { data } = await apiClient.put<RegulationRule>(`/regulations/${id}`, rule, {
      headers: version ? { 'If-Match': String(version) } : undefined,
    });
    return data;
  },

  async softDelete(id: string): Promise<void> {
    await apiClient.delete(`/regulations/${id}`);
  },

  async restore(id: string): Promise<void> {
    await apiClient.post(`/regulations/${id}/restore`);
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
    const { data } = await apiClient.get<TollTransaction[]>('/tolls', {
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

  async requestUpgrade(planCode: string): Promise<{ success: boolean; planCode: string; message: string }> {
    const { data } = await apiClient.post<{ success: boolean; planCode: string; message: string }>(
      '/metering/plans/request-upgrade',
      { planCode }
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

/**
 * DTO chuyen xe day du theo entity `Trip` cua backend (co Include Vehicle/Driver/Orders/Stops).
 * Backend serialize enum `TripStatus` thanh so nguyen, nen `status` la number.
 */
export interface TripStopDto {
  id: string;
  tripId: string;
  stopOrder: number;
  stopType: string; // Pickup, Delivery, Rest, Fuel
  address: string;
  latitude: number;
  longitude: number;
  scheduledArrivalUtc: string;
  actualArrivalUtc: string | null;
  actualDepartureUtc: string | null;
  contactPerson: string;
  contactPhone: string;
  status: string;
  notes: string;
}

export interface TripOrderDto {
  id: string;
  orderCode: string;
  customerId: string;
  customer?: { id: string; name: string };
  status: number | string;
  requiredVehicleType: number;
  totalWeightKg: number;
  totalVolumeCbm: number;
  freightAmountVnd?: number;
  pickupAddress: string;
  deliveryAddress: string;
}

export interface Customer {
  id: string;
  name: string;
  taxCode?: string;
  phoneNumber?: string;
  email?: string;
  address?: string;
}

export interface TripVehicleDto {
  id: string;
  licensePlate: string;
  makeModel: string;
  type: number;
  axleCount: number;
  lengthMm: number;
  widthMm: number;
  heightMm: number;
  maxPayloadKg: number;
  status: string;
}

export interface TripDriverDto {
  id: string;
  fullName: string;
  licenseNumber: string;
  phoneNumber: string;
  status: string;
  currentVehicleId: string | null;
}

export interface TripDto {
  id: string;
  tenantId: string;
  tripCode: string;
  vehicleId: string;
  driverId: string;
  status: number; // TripStatus: 0=Scheduled,1=AtPickup,2=Loading,3=InTransit,4=AtDelivery,5=Completed
  startTimeUtc: string | null;
  endTimeUtc: string | null;
  totalDistanceKm: number;
  estimatedFuelLitre: number;
  totalTollAmountVnd: number;
  notes: string;
  createdAtUtc: string;
  vehicle?: TripVehicleDto | null;
  driver?: TripDriverDto | null;
  orders?: TripOrderDto[];
  stops?: TripStopDto[];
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

  /** Danh sach chuyen co Include Vehicle/Driver/Orders/Stops - dung cho bang dieu hanh. */
  async getTripsDetailed(status?: number): Promise<TripDto[]> {
    const { data } = await apiClient.get<TripDto[]>('/trips', {
      params: status !== undefined ? { status } : undefined,
    });
    return data;
  },

  async getPaged(params: {
    page: number;
    pageSize: number;
    search?: string;
    sort?: string;
    status?: string;
    fromDate?: string;
    toDate?: string;
  }) {
    const { data } = await apiClient.get('/trips/paged', { params });
    return data;
  },

  async advanceStatus(
    tripId: string,
    targetStatus = 8,
    reason = 'Cập nhật tiến độ chuyến từ Web Admin',
    version?: number
  ): Promise<void> {
    await apiClient.post(
      `/trips/${tripId}/advance-status`,
      { targetStatus, reason, version },
      { headers: version ? { 'If-Match': String(version) } : undefined }
    );
  },

  async softDelete(id: string): Promise<void> {
    await apiClient.delete(`/trips/${id}`);
  },

  async restore(id: string): Promise<void> {
    await apiClient.post(`/trips/${id}/restore`);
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

  async getPaged(params: {
    page: number;
    pageSize: number;
    search?: string;
    sort?: string;
    status?: string;
    customerId?: string;
    fromDate?: string;
    toDate?: string;
    includeDeleted?: boolean;
  }) {
    const { data } = await apiClient.get('/orders/paged', { params });
    return data;
  },

  async getOrder(id: string): Promise<Order> {
    const { data } = await apiClient.get<Order>(`/orders/${id}`);
    return data;
  },

  async createOrder(order: any): Promise<any> {
    const { data } = await apiClient.post('/orders', order);
    return data;
  },

  async updateOrder(id: string, order: any, version?: number): Promise<any> {
    const { data } = await apiClient.put(`/orders/${id}`, order, {
      headers: version ? { 'If-Match': String(version) } : undefined,
    });
    return data;
  },

  async softDelete(id: string): Promise<void> {
    await apiClient.delete(`/orders/${id}`);
  },

  async restore(id: string): Promise<void> {
    await apiClient.post(`/orders/${id}/restore`);
  },

  async bulkDelete(ids: string[]): Promise<void> {
    await apiClient.post('/orders/bulk-delete', { ids });
  },

  async importRows(rows: any[], dryRun = false): Promise<any> {
    const { data } = await apiClient.post('/orders/import', rows, { params: { dryRun } });
    return data;
  },

  async transition(id: string, targetStatus: string | number, reason?: string, version?: number): Promise<void> {
    await apiClient.post(`/orders/${id}/transition`, { targetStatus, reason, version });
  },
};

export interface Vehicle {
  id: string;
  tenantId: string;
  licensePlate: string;
  type: number; // VehicleType enum
  makeModel: string;
  maxPayloadKg: number;
  cargoVolumeCbm: number;
  lengthMm: number;
  widthMm: number;
  heightMm: number;
  axleCount: number;
  fuelConsumptionLitrePer100Km: number;
  status: string; // Available, OnTrip, Maintenance, Inactive
  currentLocationLat: number | null;
  currentLocationLng: number | null;
  lastLocationUpdateUtc: string | null;
  isSimulated: boolean;
}

export const vehiclesService = {
  async getVehicles(status?: string): Promise<Vehicle[]> {
    const { data } = await apiClient.get<Vehicle[]>('/vehicles', {
      params: status ? { status } : undefined,
    });
    return data;
  },

  async getPaged(params: {
    page: number;
    pageSize: number;
    search?: string;
    sort?: string;
    status?: string;
    type?: number;
  }) {
    const { data } = await apiClient.get('/vehicles/paged', { params });
    return data;
  },

  async createVehicle(vehicle: any): Promise<any> {
    const { data } = await apiClient.post('/vehicles', vehicle);
    return data;
  },

  async updateVehicle(id: string, vehicle: any, version?: number): Promise<void> {
    await apiClient.put(`/vehicles/${id}`, vehicle, {
      headers: version ? { 'If-Match': String(version) } : undefined,
    });
  },

  async softDelete(id: string): Promise<void> {
    await apiClient.delete(`/vehicles/${id}`);
  },

  async restore(id: string): Promise<void> {
    await apiClient.post(`/vehicles/${id}/restore`);
  },

  async bulkDelete(ids: string[]): Promise<void> {
    await apiClient.post('/vehicles/bulk-delete', { ids });
  },

  async importRows(rows: any[], dryRun = false): Promise<any> {
    const { data } = await apiClient.post('/vehicles/import', rows, { params: { dryRun } });
    return data;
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

  async getPaged(params: {
    page: number;
    pageSize: number;
    search?: string;
    sort?: string;
    status?: string;
    licenseClass?: string;
  }) {
    const { data } = await apiClient.get('/drivers/paged', { params });
    return data;
  },

  async createDriver(driver: any): Promise<any> {
    const { data } = await apiClient.post('/drivers', driver);
    return data;
  },

  async updateDriver(id: string, driver: any, version?: number): Promise<any> {
    const { data } = await apiClient.put(`/drivers/${id}`, driver, {
      headers: version ? { 'If-Match': String(version) } : undefined,
    });
    return data;
  },

  async softDelete(id: string): Promise<void> {
    await apiClient.delete(`/drivers/${id}`);
  },

  async restore(id: string): Promise<void> {
    await apiClient.post(`/drivers/${id}/restore`);
  },

  async bulkDelete(ids: string[]): Promise<void> {
    await apiClient.post('/drivers/bulk-delete', { ids });
  },

  async importRows(rows: any[], dryRun = false): Promise<any> {
    const { data } = await apiClient.post('/drivers/import', rows, { params: { dryRun } });
    return data;
  },
};

export const customersService = {
  async getCustomers(): Promise<any[]> {
    const { data } = await apiClient.get('/customers');
    return data;
  },

  async getPaged(params: {
    page: number;
    pageSize: number;
    search?: string;
    sort?: string;
    isActive?: boolean;
  }) {
    const { data } = await apiClient.get('/customers/paged', { params });
    return data;
  },

  async createCustomer(customer: any): Promise<any> {
    const { data } = await apiClient.post('/customers', customer);
    return data;
  },

  async updateCustomer(id: string, customer: any, version?: number): Promise<any> {
    const { data } = await apiClient.put(`/customers/${id}`, customer, {
      headers: version ? { 'If-Match': String(version) } : undefined,
    });
    return data;
  },

  async softDelete(id: string): Promise<void> {
    await apiClient.delete(`/customers/${id}`);
  },

  async restore(id: string): Promise<void> {
    await apiClient.post(`/customers/${id}/restore`);
  },

  async bulkDelete(ids: string[]): Promise<void> {
    await apiClient.post('/customers/bulk-delete', { ids });
  },

  async importRows(rows: any[], dryRun = false): Promise<any> {
    const { data } = await apiClient.post('/customers/import', rows, { params: { dryRun } });
    return data;
  },
};

export interface GlobalSearchResultGroup {
  id: string;
  code: string;
  title: string;
  subtitle: string;
  status: string;
  tab: string;
}

export const searchService = {
  async globalSearch(q: string): Promise<{
    orders: GlobalSearchResultGroup[];
    trips: GlobalSearchResultGroup[];
    vehicles: GlobalSearchResultGroup[];
    drivers: GlobalSearchResultGroup[];
    customers: GlobalSearchResultGroup[];
  }> {
    const { data } = await apiClient.get('/search', { params: { q } });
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

  async getPaged(params: {
    page: number;
    pageSize: number;
    search?: string;
    sort?: string;
    status?: string;
    customerId?: string;
    fromDate?: string;
    toDate?: string;
  }) {
    const { data } = await apiClient.get('/invoices/paged', { params });
    return data;
  },

  async createInvoice(invoice: any): Promise<any> {
    const { data } = await apiClient.post('/invoices', invoice);
    return data;
  },

  async reconcileAndMarkPaid(invoiceId: string, request: {
    bankTransactionId?: string;
    paymentReference?: string;
    notes?: string;
    paidAmountVnd?: number;
    paidAtUtc?: string;
    version?: number;
  }): Promise<void> {
    await apiClient.post(
      `/invoices/${invoiceId}/reconcile`,
      {
        paymentReference: request.paymentReference ?? request.bankTransactionId ?? '',
        paidAmountVnd: request.paidAmountVnd,
        notes: request.notes ?? `Xác nhận thanh toán ${request.paidAmountVnd ?? ''}`,
        version: request.version,
      },
      { headers: request.version ? { 'If-Match': String(request.version) } : undefined }
    );
  },

  async softDelete(id: string): Promise<void> {
    await apiClient.delete(`/invoices/${id}`);
  },
};

// ===========================================================================
// 11. TELEMATICS - Dinh vi & IoT
// ===========================================================================
export interface TirePressureItemDto {
  position: string; // FrontLeft, FrontRight, RearAxle1LeftOuter...
  pressurePsi: number;
  temperatureCelsius: number;
  status: string; // Normal, LowPressure, HighPressure, HighTemp
}

export interface Telemetry {
  tenantId: string;
  vehicleId: string;
  licensePlate: string;
  deviceId: string | null;
  latitude: number;
  longitude: number;
  speedKmh: number;
  headingDegrees: number;
  temperatureCelsius: number | null; // Nhiet do thung hang (chuoi lanh)
  humidityPercentage: number | null;
  fuelLevelPercentage: number | null;
  tirePressures: TirePressureItemDto[];
  tirePressuresJson: string | null;
  isDoorOpen: boolean | null;
  recordedAtUtc: string;
  isSimulated: boolean;
}

export const telematicsService = {
  async getFleetLiveLocations(): Promise<Telemetry[]> {
    const { data } = await apiClient.get<Telemetry[]>('/telematics/fleet-live');
    return data;
  },

  async getVehicleHistory(
    vehicleId: string,
    fromUtc?: string,
    toUtc?: string
  ): Promise<Telemetry[]> {
    const { data } = await apiClient.get<Telemetry[]>(`/telematics/vehicle/${vehicleId}/history`, {
      params: {
        ...(fromUtc ? { fromUtc } : {}),
        ...(toUtc ? { toUtc } : {}),
      },
    });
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
// Xem `pnlService` (muc 25) de lay day du phuong vien theo xe/chuyen/KH/tuyen.

// ===========================================================================
// 14. MAINTENANCE / FUEL / GEOFENCE / POD
// ===========================================================================
export interface MaintenanceOrder {
  id: string;
  tenantId: string;
  vehicleId: string;
  orderCode: string;
  maintenanceType: string;
  odometerKm: number;
  totalCostVnd: number;
  garageName: string;
  description: string;
  partsReplaced: string;
  scheduledDateUtc: string;
  completedDateUtc: string | null;
  status: string; // Scheduled, InProgress, Completed
  invoiceDocumentUrl: string;
  isSimulated: boolean;
}

export const maintenanceService = {
  async getOrders(vehicleId?: string): Promise<MaintenanceOrder[]> {
    const { data } = await apiClient.get<MaintenanceOrder[]>('/maintenance/orders', {
      params: vehicleId ? { vehicleId } : undefined,
    });
    return data;
  },

  async completeOrder(
    id: string,
    payload:
      | string
      | {
          totalCostVnd?: number;
          description?: string;
          partsReplaced?: string;
          invoiceDocumentUrl?: string;
          odometerKm?: number;
        } = {}
  ): Promise<void> {
    const req =
      typeof payload === 'string'
        ? { description: payload, totalCostVnd: 0, partsReplaced: '', invoiceDocumentUrl: '', odometerKm: 0 }
        : {
            totalCostVnd: payload.totalCostVnd ?? 0,
            description: payload.description ?? '',
            partsReplaced: payload.partsReplaced ?? '',
            invoiceDocumentUrl: payload.invoiceDocumentUrl ?? '',
            odometerKm: payload.odometerKm ?? 0,
          };
    await apiClient.put(`/maintenance/orders/${id}/complete`, req);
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

// ===========================================================================
// 25. PNL - Báo cáo lãi lỗ đa chiều (summary + theo xe/chuyến/KH/tuyến)
// ===========================================================================
export interface PnLSummaryDto {
  fromUtc: string;
  toUtc: string;
  freightRevenueVnd: number;
  detentionRevenueVnd: number;
  totalRevenueVnd: number;
  fuelCostVnd: number;
  tollCostVnd: number;
  driverWageCostVnd: number;
  maintenanceCostVnd: number;
  totalCostVnd: number;
  grossProfitVnd: number;
  grossMarginPercentage: number;
  totalTripsCompleted: number;
  totalDistanceKm: number;
}

export interface PnLByVehicleDto {
  vehicleId: string;
  licensePlate: string;
  makeModel: string;
  tripCount: number;
  totalDistanceKm: number;
  revenueVnd: number;
  fuelCostVnd: number;
  tollCostVnd: number;
  driverWageVnd: number;
  maintenanceCostVnd: number;
  totalCostVnd: number;
  netProfitVnd: number;
  marginPercentage: number;
}

export interface PnLByTripDto {
  tripId: string;
  tripCode: string;
  vehiclePlate: string;
  driverName: string;
  distanceKm: number;
  revenueVnd: number;
  fuelCostVnd: number;
  tollCostVnd: number;
  driverWageVnd: number;
  totalCostVnd: number;
  netProfitVnd: number;
  marginPercentage: number;
}
export interface PnLByCustomerDto {
  customerId: string;
  customerName: string;
  customerCode: string;
  totalOrders: number;
  freightRevenueVnd: number;
  detentionRevenueVnd: number;
  totalRevenueVnd: number;
  estimatedDirectCostVnd: number;
  netProfitVnd: number;
  marginPercentage: number;
}

export interface PnLByRouteDto {
  routeName: string;
  totalTrips: number;
  totalDistanceKm: number;
  revenueVnd: number;
  totalCostVnd: number;
  netProfitVnd: number;
  marginPercentage: number;
}

export const pnlService = {
  async getSummary(from?: string, to?: string): Promise<PnLSummaryDto> {
    const { data } = await apiClient.get<PnLSummaryDto>('/pnl/summary', {
      params: { from, to },
    });
    return data;
  },

  async getByVehicle(from?: string, to?: string): Promise<PnLByVehicleDto[]> {
    const { data } = await apiClient.get<PnLByVehicleDto[]>('/pnl/by-vehicle', {
      params: { from, to },
    });
    return data;
  },

  async getByTrip(from?: string, to?: string): Promise<PnLByTripDto[]> {
    const { data } = await apiClient.get<PnLByTripDto[]>('/pnl/by-trip', {
      params: { from, to },
    });
    return data;
  },

  async getByCustomer(from?: string, to?: string): Promise<PnLByCustomerDto[]> {
    const { data } = await apiClient.get<PnLByCustomerDto[]>('/pnl/by-customer', {
      params: { from, to },
    });
    return data;
  },

  async getByRoute(from?: string, to?: string): Promise<PnLByRouteDto[]> {
    const { data } = await apiClient.get<PnLByRouteDto[]>('/pnl/by-route', {
      params: { from, to },
    });
    return data;
  },
};

// ===========================================================================
// 26. HOS - Thời gian lái & giai đoạn cho tài xế (fleet overview)
// ===========================================================================
export interface HosFleetOverviewDto {
  driverId: string;
  driverName: string;
  vehiclePlate: string;
  continuousDrivingMinutes: number;
  remainingContinuousMinutes: number;
  dailyDrivingMinutes: number;
  remainingDailyMinutes: number;
  alertLevel: number;
  alertMessage: string;
  nextRequiredRestMinutes: number;
  legalNotice: string;
}

export const hosFleetService = {
  async getFleetOverview(): Promise<HosFleetOverviewDto[]> {
    const { data } = await apiClient.get<HosFleetOverviewDto[]>('/hos/fleet-overview');
    return data;
  },

  async getDriverStatus(driverId: string): Promise<HosFleetOverviewDto> {
    const { data } = await apiClient.get<HosFleetOverviewDto>(`/hos/driver/${driverId}`);
    return data;
  },
};

// ===========================================================================
// 27. DETENTION - Phi neo xe kho hang
// ===========================================================================
export interface DetentionRecordDto {
  id: string;
  geofenceId: string;
  vehicleId: string;
  tripId: string | null;
  customerId: string | null;
  arrivedAtUtc: string;
  departedAtUtc: string | null;
  freeTimeMinutes: number;
  detentionMinutes: number;
  detentionFeeVnd: number;
  status: string;
  notes: string | null;
  geofence?: { id: string; name: string } | null;
  vehicle?: { id: string; licensePlate: string } | null;
  customer?: { id: string; name: string } | null;
}

export const detentionService = {
  async getRecords(status?: string): Promise<DetentionRecordDto[]> {
    const { data } = await apiClient.get<DetentionRecordDto[]>('/geofences/detention-records', {
      params: status ? { status } : undefined,
    });
    return data;
  },
};

// ===========================================================================
// 27. AXLE LOAD - Phân bổ tải trọng trên trục
// ===========================================================================
export interface PalletItemDto {
  palletCode: string;
  weightKg: number;
  positionMmFromFront: number; // Khoang cach tu dau thung xe (mm)
  lengthMm: number; // Chuan pallet 1200 x 1000 mm
  widthMm: number;
}

export interface AxleLoadResultDto {
  vehicleId: string;
  licensePlate: string;
  axleCount: number;
  totalGrossWeightKg: number;
  totalCargoWeightKg: number;
  centerOfGravityMmFromFront: number;
  frontAxleLoadKg: number;
  frontAxleLimitKg: number;
  frontAxleUtilizationPct: number;
  isFrontOverloaded: boolean;
  rearAxleLoadKg: number;
  rearAxleLimitKg: number;
  rearAxleUtilizationPct: number;
  isRearOverloaded: boolean;
  marginOfErrorPercentage: number;
  status: string;
  recommendation: string;
  formulaSummary: string;
  disclaimer: string;
}

export const axleLoadService = {
  async calculate(payload: {
    vehicleId: string;
    orderId?: string;
    pallets: PalletItemDto[];
    totalCargoWeightKg?: number;
    customCenterOfGravityMm?: number;
  }): Promise<AxleLoadResultDto> {
    const { data } = await apiClient.post<AxleLoadResultDto>('/axleload/calculate', payload);
    return data;
  },
};

// ===========================================================================
// 28. FUEL - Hóa đơn nhiên liệu & đánh giá tiêu hao
// ===========================================================================
export interface FuelRecordDto {
  id: string;
  tenantId: string;
  vehicleId: string;
  vehiclePlate: string;
  driverId: string | null;
  driverName: string;
  tripId: string | null;
  odometerKm: number;
  fuelLitre: number;
  unitPriceVnd: number;
  totalAmountVnd: number;
  stationName: string;
  sensorLitreBeforeRefuel: number | null;
  sensorLitreAfterRefuel: number | null;
  abnormalityScore: number;
  abnormalityReason: string;
  confidenceRating: number;
  purchasedAtUtc: string;
  isSimulated: boolean;
}

export interface FuelEvaluationDto {
  vehicleId: string;
  licensePlate: string;
  makeModel: string;
  standardConsumptionLitrePer100Km: number;
  actualConsumptionLitrePer100Km: number;
  totalFuelLitre: number;
  totalDistanceKm: number;
  totalFuelCostVnd: number;
  variancePercentage: number;
  abnormalEventsCount: number;
  evaluationStatus: string;
  evaluationSummary: string;
}

export const fuelService = {
  async getRecords(params?: {
    vehicleId?: string;
    fromDate?: string;
    toDate?: string;
    onlyAnomalies?: boolean;
  }): Promise<FuelRecordDto[]> {
    const { data } = await apiClient.get<FuelRecordDto[]>('/fuel', { params });
    return data;
  },

  async getEvaluation(vehicleId: string, fromDate: string, toDate: string): Promise<FuelEvaluationDto> {
    const { data } = await apiClient.get<FuelEvaluationDto>('/fuel/summary', {
      params: { vehicleId, fromDate, toDate },
    });
    return data;
  },

  async createRecord(request: {
    vehicleId: string;
    driverId?: string | null;
    tripId?: string | null;
    odometerKm: number;
    fuelLitre: number;
    unitPriceVnd: number;
    stationName: string;
    sensorLitreBeforeRefuel?: number | null;
    sensorLitreAfterRefuel?: number | null;
    purchasedAtUtc?: string | null;
    receiptPhotoUrl?: string;
    notes?: string;
  }): Promise<FuelRecordDto> {
    const { data } = await apiClient.post<FuelRecordDto>('/fuel', request);
    return data;
  },
};

// ===========================================================================
// 29. FLEET TIRES - Quản lý lốp & cảnh báo TPMS
// ===========================================================================
export interface TireRecordDto {
  id: string;
  tenantId: string;
  vehicleId: string;
  licensePlate: string;
  axlePosition: string; // Front, Rear, Spare
  tireBrand: string;
  tireSize: string;
  treadDepthMm: number;
  manufactureYear: number;
  totalKmDriven: number;
  installedAtUtc: string | null;
  lastRotationAtUtc: string | null;
  nextRotationDueUtc: string | null;
  minTreadDepthMm: number;
  needsReplacement: boolean;
  notes: string;
}

export const tiresService = {
  async getAll(vehicleId?: string): Promise<TireRecordDto[]> {
    const { data } = await apiClient.get<TireRecordDto[]>('/fleet/tires', {
      params: vehicleId ? { vehicleId } : undefined,
    });
    return data;
  },

  async getNeedsReplacement(): Promise<TireRecordDto[]> {
    const { data } = await apiClient.get<TireRecordDto[]>('/fleet/tires/needs-replacement');
    return data;
  },
};

// ===========================================================================
// 30. DASHBOARD - Tổng quan vận hành
// ===========================================================================
export interface DashboardSnapshotDto {
  activeTrips: number;
  totalVehicles: number;
  availableVehicles: number;
  onTripVehicles: number;
  maintenanceVehicles: number;
  totalDrivers: number;
  activeDrivers: number;
  driversOnTrip: number;
  pendingOrders: number;
  openAlerts: number;
  totalFuelCostVnd: number;
  totalDistanceKm: number;
  revenueTodayVnd: number;
}

/**
 * Backend chưa có endpoint dashboard tổng hợp, nên snapshot được ghép từ
 * các endpoint nghiệp vụ có sẵn (chuyến, xe, tài xế, đơn hàng, P&L, cảnh báo).
 */
export const dashboardService = {
  async getSnapshot(): Promise<DashboardSnapshotDto> {
    const [trips, vehicles, drivers, orders, pnl, hos] = await Promise.all([
      apiClient.get<unknown[]>('/trips').then((r) => r.data).catch(() => []),
      apiClient.get<unknown[]>('/vehicles').then((r) => r.data).catch(() => []),
      apiClient.get<unknown[]>('/drivers').then((r) => r.data).catch(() => []),
      apiClient.get<unknown[]>('/orders').then((r) => r.data).catch(() => []),
      apiClient.get<PnLSummaryDto>('/pnl/summary').then((r) => r.data).catch(() => null),
      apiClient.get<HosFleetOverviewDto[]>('/hos/fleet-overview').then((r) => r.data).catch(() => []),
    ]);

    const asArray = <T>(value: unknown): T[] =>
      Array.isArray(value) ? (value as T[]) : [];

    const tripList = asArray<Record<string, unknown>>(trips);
    const vehicleList = asArray<Record<string, unknown>>(vehicles);
    const driverList = asArray<Record<string, unknown>>(drivers);
    const orderList = asArray<Record<string, unknown>>(orders);
    const hosList = asArray<HosFleetOverviewDto>(hos);

    const vehicleByStatus = (status: string) =>
      vehicleList.filter((v) => String(v.status ?? '').toLowerCase() === status).length;

    const orderByStatus = (status: number) =>
      orderList.filter((o) => o.status === status).length;

    // TripStatus: 1=Scheduled, 2=InProgress, 3=Completed, 4=Cancelled
    const activeTripCount = tripList.filter((t) => {
      const status = typeof t.status === 'number' ? t.status : Number(t.status);
      return status === 1 || status === 2;
    }).length;

    const driverOnTrip = driverList.filter((d) => {
      const status = String(d.status ?? '').toLowerCase();
      return status === 'ontrip' || status === 'on trip';
    }).length;

    return {
      activeTrips: activeTripCount,
      totalVehicles: vehicleList.length,
      availableVehicles: vehicleByStatus('available'),
      onTripVehicles: vehicleByStatus('ontrip'),
      maintenanceVehicles: vehicleByStatus('maintenance'),
      totalDrivers: driverList.length,
      activeDrivers: driverList.filter((d) => d.isActive !== false).length,
      // OrderStatus: 1=Draft, 2=PendingDispatch, 3=Assigned
      pendingOrders: orderByStatus(1) + orderByStatus(2),
      openAlerts: hosList.filter((h) => h.alertLevel > 0).length,
      totalFuelCostVnd: pnl?.fuelCostVnd ?? 0,
      totalDistanceKm: pnl?.totalDistanceKm ?? 0,
      revenueTodayVnd: pnl?.totalRevenueVnd ?? 0,
      // Tài xế đang chạy chuyến (dùng cho thẻ "Tài xế đang hoạt động").
      driversOnTrip: driverOnTrip,
    };
  },
};

// ===========================================================================
// 31. AXLE LOAD - Tinh toan phan bo tai trong truc
// ===========================================================================
// ===========================================================================
// 32. VEHICLE DOCUMENTS - Ho so ve / han kiem dinh
// ===========================================================================
export interface VehicleDocumentDto {
  id: string;
  tenantId: string;
  vehicleId: string;
  documentType: string; // InspectionCertificate, Insurance, Registration, ...
  documentNumber: string;
  issuer: string;
  issuedDateUtc: string;
  expiryDateUtc: string;
  alertBeforeDays: number;
  isAlertActive: boolean;
  fileScanUrl: string;
  notes: string;
  isSimulated: boolean;
}

export const vehicleDocumentsService = {
  async getDocuments(params?: {
    vehicleId?: string;
    onlyExpiringSoon?: boolean;
  }): Promise<VehicleDocumentDto[]> {
    const { data } = await apiClient.get<VehicleDocumentDto[]>('/maintenance/documents', { params });
    return data;
  },

  async createDocument(request: {
    vehicleId: string;
    documentType: string;
    documentNumber: string;
    issuer: string;
    issuedDateUtc: string;
    expiryDateUtc: string;
    alertBeforeDays?: number;
    fileScanUrl?: string;
    notes?: string;
  }): Promise<VehicleDocumentDto> {
    const { data } = await apiClient.post<VehicleDocumentDto>('/maintenance/documents', request);
    return data;
  },
};
