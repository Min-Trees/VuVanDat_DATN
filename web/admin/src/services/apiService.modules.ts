/**
 * VDBus Admin API Service - Phan 2: 10 phan he chuc nang mo rong.
 *
 * Bao gom: Kinh doanh (commerce), Van hanh (operations), Giao nhan (delivery),
 * Doi xe & tai san (fleet), Tai xe & nhan su (driver-management),
 * An toan (safety), Doi tac (partners), Tai chinh (finance), Quan tri (admin).
 */
import { apiClient } from './apiClient';

// ===========================================================================
// 1. COMMERCE - Kinh doanh & quan ly dich vu
// ===========================================================================
export interface Lead {
  id: string;
  companyName: string;
  contactName: string;
  phoneNumber: string;
  email: string;
  taxCode: string;
  address: string;
  source: string;
  status: number;
  priority: number;
  monthlyVolumeTon: number;
  estimatedValueVnd: number;
  ownerUserId: string;
  notes: string;
  lastContactedAtUtc: string | null;
  nextFollowUpAtUtc: string | null;
  isActive: boolean;
  createdAtUtc: string;
}

export interface LeadActivity {
  id: string;
  leadId: string;
  activityType: string;
  title: string;
  description: string;
  outcome: string;
  performedByUserId: string;
  performedAtUtc: string;
  nextFollowUpAtUtc: string | null;
}

export interface TransportRequest {
  id: string;
  requestCode: string;
  customerId: string;
  customerName: string;
  pickupAddress: string;
  deliveryAddress: string;
  requiredPickupAtUtc: string;
  requiredDeliveryAtUtc: string | null;
  weightKg: number;
  volumeCbm: number;
  cargoType: string;
  requiredVehicleType: string;
  requiresRefrigeration: boolean;
  requiresInsurance: boolean;
  requiresCod: boolean;
  codAmountVnd: number;
  status: number;
  notes: string;
  contactPerson: string;
  contactPhone: string;
  createdAtUtc: string;
}

export interface Quotation {
  id: string;
  quotationCode: string;
  customerId: string;
  customerName: string;
  transportRequestId: string | null;
  distanceKm: number;
  weightKg: number;
  volumeCbm: number;
  vehicleType: string;
  cargoType: string;
  freightAmountVnd: number;
  surchargeAmountVnd: number;
  discountAmountVnd: number;
  taxPercent: number;
  taxAmountVnd: number;
  totalAmountVnd: number;
  status: number;
  validUntilUtc: string | null;
  notes: string;
  createdAtUtc: string;
}

export interface TransportContract {
  id: string;
  contractCode: string;
  customerId: string;
  customerName: string;
  type: number;
  status: number;
  effectiveFromUtc: string;
  effectiveToUtc: string;
  rateAmountVnd: number;
  rateUnit: string;
  discountPercent: number;
  creditLimitVnd: number;
  paymentTermDays: number;
  amendmentCount: number;
  signedByName: string;
  signedAtUtc: string | null;
  notes: string;
}

export interface ContractAmendment {
  id: string;
  contractId: string;
  amendmentNumber: number;
  title: string;
  description: string;
  newRateAmountVnd: number;
  effectiveFromUtc: string;
  effectiveToUtc: string | null;
}

export interface ServicePrice {
  id: string;
  priceCode: string;
  name: string;
  customerId: string | null;
  customerName: string;
  routeCode: string;
  routeName: string;
  fromProvince: string;
  toProvince: string;
  vehicleType: string;
  cargoType: string;
  baseAmountVnd: number;
  perKmAmountVnd: number;
  perKgAmountVnd: number;
  perTripAmountVnd: number;
  minChargeAmountVnd: number;
  isActive: boolean;
}

export interface Surcharge {
  id: string;
  surchargeCode: string;
  name: string;
  type: number;
  unit: string;
  rateAmountVnd: number;
  freeThreshold: number;
  status: number;
  tripId: string | null;
  orderId: string | null;
  customerId: string | null;
  occurredAtUtc: string | null;
  quantity: number;
  amountVnd: number;
  reason: string;
}

export interface DiscountPolicy {
  id: string;
  policyCode: string;
  name: string;
  customerId: string | null;
  contractId: string | null;
  type: number;
  discountPercent: number;
  discountAmountVnd: number;
  minVolumeTon: number;
  maxVolumeTon: number;
  status: number;
  effectiveFromUtc: string | null;
  effectiveToUtc: string | null;
  notes: string;
}

export interface ServiceLevelAgreement {
  id: string;
  slaCode: string;
  name: string;
  customerId: string;
  customerName: string;
  deliveryTimeCommitmentHours: number;
  onTimeDeliveryRatePercent: number;
  damageRateCommitmentPercent: number;
  responseTimeMinutes: number;
  status: number;
  effectiveFromUtc: string;
  effectiveToUtc: string | null;
  penaltyAmountVnd: number;
  notes: string;
}

export interface SlaPerformanceMetric {
  id: string;
  slaId: string;
  customerId: string;
  periodStartUtc: string;
  periodEndUtc: string;
  totalOrders: number;
  onTimeOrders: number;
  lateOrders: number;
  damagedOrders: number;
  actualOnTimeRatePercent: number;
  actualDamageRatePercent: number;
  averageResponseMinutes: number;
  averageDelayMinutes: number;
  penaltyAmountVnd: number;
  isBreached: boolean;
}

export const commerceService = {
  // CRM
  async getLeads(): Promise<Lead[]> {
    const { data } = await apiClient.get<Lead[]>('/commerce/leads');
    return data;
  },
  async createLead(payload: Partial<Lead>): Promise<Lead> {
    const { data } = await apiClient.post<Lead>('/commerce/leads', payload);
    return data;
  },
  async updateLeadStatus(id: string, status: number): Promise<Lead> {
    const { data } = await apiClient.put<Lead>(`/commerce/leads/${id}/status`, status);
    return data;
  },
  async getLeadActivities(leadId: string): Promise<LeadActivity[]> {
    const { data } = await apiClient.get<LeadActivity[]>(`/commerce/leads/${leadId}/activities`);
    return data;
  },
  async addLeadActivity(leadId: string, payload: Partial<LeadActivity>): Promise<LeadActivity> {
    const { data } = await apiClient.post<LeadActivity>(
      `/commerce/leads/${leadId}/activities`,
      payload
    );
    return data;
  },

  // Yeu cau van chuyen
  async getTransportRequests(): Promise<TransportRequest[]> {
    const { data } = await apiClient.get<TransportRequest[]>('/commerce/transport-requests');
    return data;
  },
  async createTransportRequest(payload: Partial<TransportRequest>): Promise<TransportRequest> {
    const { data } = await apiClient.post<TransportRequest>('/commerce/transport-requests', payload);
    return data;
  },
  async updateRequestStatus(id: string, status: number): Promise<TransportRequest> {
    const { data } = await apiClient.put<TransportRequest>(
      `/commerce/transport-requests/${id}/status`,
      status
    );
    return data;
  },

  // Bao gia
  async getQuotations(): Promise<Quotation[]> {
    const { data } = await apiClient.get<Quotation[]>('/commerce/quotations');
    return data;
  },
  async calculateQuotation(payload: Partial<Quotation>): Promise<Quotation> {
    const { data } = await apiClient.post<Quotation>('/commerce/quotations/calculate', payload);
    return data;
  },
  async createQuotation(payload: Partial<Quotation>): Promise<Quotation> {
    const { data } = await apiClient.post<Quotation>('/commerce/quotations', payload);
    return data;
  },
  async updateQuotationStatus(id: string, status: number): Promise<Quotation> {
    const { data } = await apiClient.put<Quotation>(`/commerce/quotations/${id}/status`, status);
    return data;
  },

  // Hop dong
  async getContracts(): Promise<TransportContract[]> {
    const { data } = await apiClient.get<TransportContract[]>('/commerce/contracts');
    return data;
  },
  async createContract(payload: Partial<TransportContract>): Promise<TransportContract> {
    const { data } = await apiClient.post<TransportContract>('/commerce/contracts', payload);
    return data;
  },
  async updateContractStatus(id: string, status: number): Promise<TransportContract> {
    const { data } = await apiClient.put<TransportContract>(
      `/commerce/contracts/${id}/status`,
      status
    );
    return data;
  },
  async getAmendments(contractId: string): Promise<ContractAmendment[]> {
    const { data } = await apiClient.get<ContractAmendment[]>(
      `/commerce/contracts/${contractId}/amendments`
    );
    return data;
  },
  async addAmendment(
    contractId: string,
    payload: Partial<ContractAmendment>
  ): Promise<ContractAmendment> {
    const { data } = await apiClient.post<ContractAmendment>(
      `/commerce/contracts/${contractId}/amendments`,
      payload
    );
    return data;
  },

  // Bang gia
  async getServicePrices(): Promise<ServicePrice[]> {
    const { data } = await apiClient.get<ServicePrice[]>('/commerce/service-prices');
    return data;
  },
  async createServicePrice(payload: Partial<ServicePrice>): Promise<ServicePrice> {
    const { data } = await apiClient.post<ServicePrice>('/commerce/service-prices', payload);
    return data;
  },
  async updateServicePrice(id: string, payload: Partial<ServicePrice>): Promise<ServicePrice> {
    const { data } = await apiClient.put<ServicePrice>(`/commerce/service-prices/${id}`, payload);
    return data;
  },

  // Phu phi
  async getSurcharges(): Promise<Surcharge[]> {
    const { data } = await apiClient.get<Surcharge[]>('/commerce/surcharges');
    return data;
  },
  async createSurcharge(payload: Partial<Surcharge>): Promise<Surcharge> {
    const { data } = await apiClient.post<Surcharge>('/commerce/surcharges', payload);
    return data;
  },
  async updateSurchargeStatus(id: string, status: number): Promise<Surcharge> {
    const { data } = await apiClient.put<Surcharge>(`/commerce/surcharges/${id}/status`, status);
    return data;
  },

  // Chiet khau
  async getDiscountPolicies(): Promise<DiscountPolicy[]> {
    const { data } = await apiClient.get<DiscountPolicy[]>('/commerce/discount-policies');
    return data;
  },
  async createDiscountPolicy(payload: Partial<DiscountPolicy>): Promise<DiscountPolicy> {
    const { data } = await apiClient.post<DiscountPolicy>('/commerce/discount-policies', payload);
    return data;
  },

  // SLA
  async getSlas(): Promise<ServiceLevelAgreement[]> {
    const { data } = await apiClient.get<ServiceLevelAgreement[]>('/commerce/slas');
    return data;
  },
  async createSla(payload: Partial<ServiceLevelAgreement>): Promise<ServiceLevelAgreement> {
    const { data } = await apiClient.post<ServiceLevelAgreement>('/commerce/slas', payload);
    return data;
  },
  async getSlaMetrics(slaId: string): Promise<SlaPerformanceMetric[]> {
    const { data } = await apiClient.get<SlaPerformanceMetric[]>(`/commerce/slas/${slaId}/metrics`);
    return data;
  },
  async recalculateSla(
    slaId: string,
    payload: Partial<SlaPerformanceMetric>
  ): Promise<SlaPerformanceMetric> {
    const { data } = await apiClient.post<SlaPerformanceMetric>(
      `/commerce/slas/${slaId}/recalculate`,
      payload
    );
    return data;
  },
};

// ===========================================================================
// 2. OPERATIONS - Van hanh chuyen van tai
// ===========================================================================
export interface TransportPlan {
  id: string;
  planCode: string;
  name: string;
  periodStartUtc: string;
  periodEndUtc: string;
  periodType: string;
  status: number;
  plannedTripCount: number;
  actualTripCount: number;
  plannedDistanceKm: number;
  actualDistanceKm: number;
  plannedRevenueVnd: number;
  plannedCostVnd: number;
  notes: string;
}

export interface RouteOptimization {
  id: string;
  optimizationCode: string;
  tripId: string | null;
  objective: number;
  originalDistanceKm: number;
  optimizedDistanceKm: number;
  savedDistanceKm: number;
  originalDurationMinutes: number;
  optimizedDurationMinutes: number;
  savedDurationMinutes: number;
  originalCostVnd: number;
  optimizedCostVnd: number;
  savedCostVnd: number;
  stopsReordered: number;
  algorithmUsed: string;
  notes: string;
}

export interface DeliveryStop {
  id: string;
  tripId: string;
  orderId: string | null;
  stopCode: string;
  type: number;
  sequenceOrder: number;
  address: string;
  latitude: number;
  longitude: number;
  contactName: string;
  contactPhone: string;
  plannedArrivalUtc: string | null;
  actualArrivalUtc: string | null;
  plannedDepartureUtc: string | null;
  actualDepartureUtc: string | null;
  waitingMinutes: number;
  estimatedArrivalUtc: string | null;
  confidencePercent: number;
  status: string;
  notes: string;
}

export interface ConsolidationGroup {
  id: string;
  groupCode: string;
  name: string;
  tripId: string | null;
  vehicleId: string | null;
  driverId: string | null;
  strategy: number;
  status: number;
  orderCount: number;
  totalWeightKg: number;
  totalVolumeCbm: number;
  totalDistanceKm: number;
  capacityUtilizationPercent: number;
  plannedDepartureUtc: string | null;
  notes: string;
}

export interface ConsolidationItem {
  id: string;
  groupId: string;
  orderId: string;
  orderCode: string;
  weightKg: number;
  volumeCbm: number;
  stopSequence: number;
}

export interface TripHistory {
  id: string;
  tripId: string;
  status: number;
  occurredAtUtc: string;
  latitude: number;
  longitude: number;
  odometerKm: number;
  speedKph: number;
  description: string;
  distanceSinceLastKm: number;
  fuelUsedLitre: number;
}

export interface BackhaulOpportunity {
  id: string;
  vehicleId: string | null;
  licensePlate: string;
  originProvince: string;
  destinationProvince: string;
  distanceKm: number;
  availableFromUtc: string;
  availableToUtc: string;
  estimatedRevenueVnd: number;
  emptyDistanceKm: number;
  emptyCostVnd: number;
  status: string;
  matchedOrderId: string | null;
  matchScore: number;
}

export interface MultiLegShipment {
  id: string;
  shipmentCode: string;
  orderId: string;
  orderCode: string;
  legCount: number;
  currentLegIndex: number;
  status: number;
  cargoDescription: string;
  totalWeightKg: number;
  totalDistanceKm: number;
  startedAtUtc: string | null;
  completedAtUtc: string | null;
}

export interface MultiLegShipmentLeg {
  id: string;
  shipmentId: string;
  legIndex: number;
  tripId: string | null;
  vehicleId: string | null;
  driverId: string | null;
  fromLocation: string;
  toLocation: string;
  distanceKm: number;
  departedAtUtc: string | null;
  arrivedAtUtc: string | null;
  status: number;
}

export interface PlanSummary {
  totalPlans: number;
  published: number;
  inProgress: number;
  completed: number;
  plannedTrips: number;
  actualTrips: number;
  plannedRevenueVnd: number;
  plannedCostVnd: number;
}

export const operationsService = {
  async getPlans(): Promise<TransportPlan[]> {
    const { data } = await apiClient.get<TransportPlan[]>('/operations/plans');
    return data;
  },
  async createPlan(payload: Partial<TransportPlan>): Promise<TransportPlan> {
    const { data } = await apiClient.post<TransportPlan>('/operations/plans', payload);
    return data;
  },
  async updatePlanStatus(id: string, status: number): Promise<TransportPlan> {
    const { data } = await apiClient.put<TransportPlan>(`/operations/plans/${id}/status`, status);
    return data;
  },
  async getPlanSummary(): Promise<PlanSummary> {
    const { data } = await apiClient.get<PlanSummary>('/operations/plans/summary');
    return data;
  },

  async getOptimizations(): Promise<RouteOptimization[]> {
    const { data } = await apiClient.get<RouteOptimization[]>('/operations/optimizations');
    return data;
  },
  async optimizeRoute(
    tripId: string,
    payload: Partial<RouteOptimization>
  ): Promise<RouteOptimization> {
    const { data } = await apiClient.post<RouteOptimization>(
      `/operations/optimizations/${tripId}`,
      payload
    );
    return data;
  },

  async getStops(tripId?: string): Promise<DeliveryStop[]> {
    const { data } = await apiClient.get<DeliveryStop[]>('/operations/stops', {
      params: tripId ? { tripId } : undefined,
    });
    return data;
  },
  async createStop(payload: Partial<DeliveryStop>): Promise<DeliveryStop> {
    const { data } = await apiClient.post<DeliveryStop>('/operations/stops', payload);
    return data;
  },
  async recordArrival(id: string, arrivalUtc: string): Promise<DeliveryStop> {
    const { data } = await apiClient.put<DeliveryStop>(`/operations/stops/${id}/arrival`, arrivalUtc);
    return data;
  },

  async getConsolidations(): Promise<ConsolidationGroup[]> {
    const { data } = await apiClient.get<ConsolidationGroup[]>('/operations/consolidations');
    return data;
  },
  async createConsolidation(payload: Partial<ConsolidationGroup>): Promise<ConsolidationGroup> {
    const { data } = await apiClient.post<ConsolidationGroup>('/operations/consolidations', payload);
    return data;
  },
  async autoGroup(strategy = 1): Promise<ConsolidationGroup[]> {
    const { data } = await apiClient.post<ConsolidationGroup[]>('/operations/consolidations/auto-group', null, {
      params: { strategy },
    });
    return data;
  },
  async getConsolidationItems(groupId: string): Promise<ConsolidationItem[]> {
    const { data } = await apiClient.get<ConsolidationItem[]>(
      `/operations/consolidations/${groupId}/items`
    );
    return data;
  },

  async getTripHistory(tripId?: string): Promise<TripHistory[]> {
    const { data } = await apiClient.get<TripHistory[]>('/operations/trip-history', {
      params: tripId ? { tripId } : undefined,
    });
    return data;
  },
  async addTripHistory(payload: Partial<TripHistory>): Promise<TripHistory> {
    const { data } = await apiClient.post<TripHistory>('/operations/trip-history', payload);
    return data;
  },

  async getBackhaul(): Promise<BackhaulOpportunity[]> {
    const { data } = await apiClient.get<BackhaulOpportunity[]>('/operations/backhaul');
    return data;
  },
  async createBackhaul(payload: Partial<BackhaulOpportunity>): Promise<BackhaulOpportunity> {
    const { data } = await apiClient.post<BackhaulOpportunity>('/operations/backhaul', payload);
    return data;
  },
  async matchBackhaul(id: string, orderId: string): Promise<BackhaulOpportunity> {
    const { data } = await apiClient.put<BackhaulOpportunity>(
      `/operations/backhaul/${id}/match`,
      orderId
    );
    return data;
  },

  async getMultiLegShipments(): Promise<MultiLegShipment[]> {
    const { data } = await apiClient.get<MultiLegShipment[]>('/operations/multi-leg');
    return data;
  },
  async createMultiLegShipment(payload: Partial<MultiLegShipment>): Promise<MultiLegShipment> {
    const { data } = await apiClient.post<MultiLegShipment>('/operations/multi-leg', payload);
    return data;
  },
  async getLegs(shipmentId: string): Promise<MultiLegShipmentLeg[]> {
    const { data } = await apiClient.get<MultiLegShipmentLeg[]>(
      `/operations/multi-leg/${shipmentId}/legs`
    );
    return data;
  },
  async addLeg(shipmentId: string, payload: Partial<MultiLegShipmentLeg>): Promise<MultiLegShipmentLeg> {
    const { data } = await apiClient.post<MultiLegShipmentLeg>(
      `/operations/multi-leg/${shipmentId}/legs`,
      payload
    );
    return data;
  },

  async getEta(tripId: string): Promise<DeliveryStop[]> {
    const { data } = await apiClient.get<DeliveryStop[]>(`/operations/eta/${tripId}`);
    return data;
  },
};

// ===========================================================================
// 3. DELIVERY - Giao nhan & quan ly hang hoa
// ===========================================================================
export interface Waybill {
  id: string;
  waybillCode: string;
  orderId: string | null;
  tripId: string | null;
  senderName: string;
  senderPhone: string;
  senderAddress: string;
  senderTaxCode: string;
  recipientName: string;
  recipientPhone: string;
  recipientAddress: string;
  originProvince: string;
  destinationProvince: string;
  distanceKm: number;
  totalWeightKg: number;
  totalVolumeCbm: number;
  packageCount: number;
  cargoType: string;
  status: number;
  issuedAtUtc: string | null;
  deliveredAtUtc: string | null;
  freightAmountVnd: number;
  codAmountVnd: number;
  notes: string;
}

export interface DeliveryNote {
  id: string;
  noteCode: string;
  waybillId: string | null;
  orderId: string | null;
  tripId: string | null;
  status: number;
  packageCount: number;
  totalWeightKg: number;
  damagedPackageCount: number;
  missingPackageCount: number;
  receiverName: string;
  receiverPhone: string;
  receiverIdNumber: string;
  signedAtUtc: string | null;
  signatureHash: string;
  notes: string;
  discrepancyReason: string;
}

export interface ElectronicSignature {
  id: string;
  podRecordId: string | null;
  deliveryNoteId: string | null;
  signerName: string;
  signerRole: string;
  signerIdNumber: string;
  signatureData: string;
  hashSha256: string;
  status: number;
  latitude: number;
  longitude: number;
  signedAtUtc: string;
  verifiedAtUtc: string | null;
  certificateNumber: string;
}

export interface PackageItem {
  id: string;
  waybillId: string | null;
  orderId: string | null;
  packageCode: string;
  description: string;
  quantity: number;
  weightKg: number;
  lengthCm: number;
  widthCm: number;
  heightCm: number;
  volumeCbm: number;
  status: number;
  notes: string;
}

export interface PackageCode {
  id: string;
  waybillId: string | null;
  orderbillId: string | null;
  orderId: string | null;
  codeValue: string;
  codeType: string;
  barcodeFormat: string;
  isScanned: boolean;
  scannedAtUtc: string | null;
  scanLocation: string;
}

export interface ReturnGoods {
  id: string;
  returnCode: string;
  orderId: string | null;
  waybillId: string | null;
  status: number;
  reason: string;
  reasonCode: string;
  weightKg: number;
  packageCount: number;
  refundAmountVnd: number;
  requestedAtUtc: string | null;
  approvedAtUtc: string | null;
  receivedAtUtc: string | null;
  notes: string;
}

export interface CargoIncident {
  id: string;
  incidentCode: string;
  orderId: string | null;
  waybillId: string | null;
  tripId: string | null;
  type: number;
  status: number;
  description: string;
  affectedWeightKg: number;
  affectedPackageCount: number;
  affectedValueVnd: number;
  claimAmountVnd: number;
  compensatedAmountVnd: number;
  occurredAtUtc: string;
  resolvedAtUtc: string | null;
  latitude: number;
  longitude: number;
  reportedByUserId: string;
  handlerUserId: string;
  notes: string;
}

export interface CodTransaction {
  id: string;
  transactionCode: string;
  orderId: string | null;
  waybillId: string | null;
  tripId: string | null;
  driverId: string | null;
  amountVnd: number;
  feeAmountVnd: number;
  status: number;
  collectedAtUtc: string | null;
  handedOverAtUtc: string | null;
  reconciledAtUtc: string | null;
  handoverReceiptNumber: string;
  notes: string;
}

export interface TransitWarehouse {
  id: string;
  warehouseCode: string;
  name: string;
  address: string;
  province: string;
  latitude: number;
  longitude: number;
  capacityCbm: number;
  usedCapacityCbm: number;
  isActive: boolean;
  managerName: string;
  managerPhone: string;
}

export interface WarehouseTransaction {
  id: string;
  warehouseId: string;
  orderId: string | null;
  tripId: string | null;
  type: number;
  packageCount: number;
  weightKg: number;
  volumeCbm: number;
  occurredAtUtc: string;
  performedByUserId: string;
  notes: string;
}

export const deliveryService = {
  async getWaybills(): Promise<Waybill[]> {
    const { data } = await apiClient.get<Waybill[]>('/delivery/waybills');
    return data;
  },
  async getWaybill(id: string): Promise<Waybill> {
    const { data } = await apiClient.get<Waybill>(`/delivery/waybills/${id}`);
    return data;
  },
  async createWaybill(payload: Partial<Waybill>): Promise<Waybill> {
    const { data } = await apiClient.post<Waybill>('/delivery/waybills', payload);
    return data;
  },
  async updateWaybillStatus(id: string, status: number): Promise<Waybill> {
    const { data } = await apiClient.put<Waybill>(`/delivery/waybills/${id}/status`, status);
    return data;
  },

  async getDeliveryNotes(): Promise<DeliveryNote[]> {
    const { data } = await apiClient.get<DeliveryNote[]>('/delivery/delivery-notes');
    return data;
  },
  async createDeliveryNote(payload: Partial<DeliveryNote>): Promise<DeliveryNote> {
    const { data } = await apiClient.post<DeliveryNote>('/delivery/delivery-notes', payload);
    return data;
  },
  async updateDeliveryNoteStatus(id: string, status: number): Promise<DeliveryNote> {
    const { data } = await apiClient.put<DeliveryNote>(
      `/delivery/delivery-notes/${id}/status`,
      status
    );
    return data;
  },

  async captureSignature(payload: Partial<ElectronicSignature>): Promise<ElectronicSignature> {
    const { data } = await apiClient.post<ElectronicSignature>('/delivery/signatures', payload);
    return data;
  },
  async getSignatures(): Promise<ElectronicSignature[]> {
    const { data } = await apiClient.get<ElectronicSignature[]>('/delivery/signatures');
    return data;
  },
  async verifySignature(id: string, verifiedByUserId: string): Promise<ElectronicSignature> {
    const { data } = await apiClient.put<ElectronicSignature>(
      `/delivery/signatures/${id}/verify`,
      verifiedByUserId
    );
    return data;
  },

  async getPackageCodes(waybillId?: string): Promise<PackageCode[]> {
    const { data } = await apiClient.get<PackageCode[]>('/delivery/package-codes', {
      params: waybillId ? { waybillId } : undefined,
    });
    return data;
  },
  async generateCodes(payload: {
    waybillId?: string;
    orderId?: string;
    count: number;
    codeType: string;
  }): Promise<PackageCode[]> {
    const { data } = await apiClient.post<PackageCode[]>('/delivery/package-codes', payload);
    return data;
  },
  async scanCode(payload: {
    codeValue: string;
    scannedByUserId: string;
    scanLocation: string;
  }): Promise<PackageCode> {
    const { data } = await apiClient.post<PackageCode>('/delivery/package-codes/scan', payload);
    return data;
  },

  async getPackages(waybillId?: string): Promise<PackageItem[]> {
    const { data } = await apiClient.get<PackageItem[]>('/delivery/packages', {
      params: waybillId ? { waybillId } : undefined,
    });
    return data;
  },
  async createPackage(payload: Partial<PackageItem>): Promise<PackageItem> {
    const { data } = await apiClient.post<PackageItem>('/delivery/packages', payload);
    return data;
  },
  async updatePackageStatus(id: string, status: number): Promise<PackageItem> {
    const { data } = await apiClient.put<PackageItem>(`/delivery/packages/${id}/status`, status);
    return data;
  },

  async getReturns(): Promise<ReturnGoods[]> {
    const { data } = await apiClient.get<ReturnGoods[]>('/delivery/returns');
    return data;
  },
  async createReturn(payload: Partial<ReturnGoods>): Promise<ReturnGoods> {
    const { data } = await apiClient.post<ReturnGoods>('/delivery/returns', payload);
    return data;
  },
  async updateReturnStatus(id: string, status: number): Promise<ReturnGoods> {
    const { data } = await apiClient.put<ReturnGoods>(`/delivery/returns/${id}/status`, status);
    return data;
  },

  async getIncidents(): Promise<CargoIncident[]> {
    const { data } = await apiClient.get<CargoIncident[]>('/delivery/incidents');
    return data;
  },
  async createIncident(payload: Partial<CargoIncident>): Promise<CargoIncident> {
    const { data } = await apiClient.post<CargoIncident>('/delivery/incidents', payload);
    return data;
  },
  async updateIncidentStatus(id: string, status: number): Promise<CargoIncident> {
    const { data } = await apiClient.put<CargoIncident>(`/delivery/incidents/${id}/status`, status);
    return data;
  },

  async getCodTransactions(): Promise<CodTransaction[]> {
    const { data } = await apiClient.get<CodTransaction[]>('/delivery/cod');
    return data;
  },
  async createCod(payload: Partial<CodTransaction>): Promise<CodTransaction> {
    const { data } = await apiClient.post<CodTransaction>('/delivery/cod', payload);
    return data;
  },
  async updateCodStatus(id: string, status: number): Promise<CodTransaction> {
    const { data } = await apiClient.put<CodTransaction>(`/delivery/cod/${id}/status`, status);
    return data;
  },

  async getWarehouses(): Promise<TransitWarehouse[]> {
    const { data } = await apiClient.get<TransitWarehouse[]>('/delivery/warehouses');
    return data;
  },
  async createWarehouse(payload: Partial<TransitWarehouse>): Promise<TransitWarehouse> {
    const { data } = await apiClient.post<TransitWarehouse>('/delivery/warehouses', payload);
    return data;
  },
  async getWarehouseTransactions(warehouseId?: string): Promise<WarehouseTransaction[]> {
    const { data } = await apiClient.get<WarehouseTransaction[]>('/delivery/warehouse-transactions', {
      params: warehouseId ? { warehouseId } : undefined,
    });
    return data;
  },
  async createWarehouseTransaction(
    payload: Partial<WarehouseTransaction>
  ): Promise<WarehouseTransaction> {
    const { data } = await apiClient.post<WarehouseTransaction>(
      '/delivery/warehouse-transactions',
      payload
    );
    return data;
  },
};

// ===========================================================================
// 4. FLEET - Doi xe & tai san nang cao
// ===========================================================================
export interface AssetDocument {
  id: string;
  vehicleId: string;
  licensePlate: string;
  type: number;
  documentNumber: string;
  issuer: string;
  issuedDate: string;
  expiryDate: string;
  premiumAmountVnd: number;
  coverageAmountVnd: number;
  notes: string;
}

export interface TrailerUnit {
  id: string;
  licensePlate: string;
  trailerType: string;
  tractorVehicleId: string | null;
  tractorLicensePlate: string;
  maxPayloadKg: number;
  cargoVolumeCbm: number;
  lengthM: number;
  coupledAtUtc: string | null;
  decoupledAtUtc: string | null;
  isActive: boolean;
}

export interface TireRecord {
  id: string;
  vehicleId: string;
  licensePlate: string;
  axlePosition: string;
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
}

export interface SparePart {
  id: string;
  partCode: string;
  name: string;
  category: string;
  unit: string;
  quantityInStock: number;
  minimumStockLevel: number;
  unitPriceVnd: number;
  warehouseLocation: string;
  status: number;
  supplierName: string;
}

export interface VehicleChecklist {
  id: string;
  vehicleId: string;
  licensePlate: string;
  tripId: string | null;
  driverId: string | null;
  checklistType: string;
  status: number;
  totalItems: number;
  passedItems: number;
  failedItems: number;
  completionPercent: number;
  startedAtUtc: string | null;
  completedAtUtc: string | null;
  inspectorUserId: string;
  notes: string;
}

export interface ChecklistItem {
  id: string;
  checklistId: string;
  itemCode: string;
  title: string;
  category: string;
  isPassed: boolean;
  note: string;
  isCritical: boolean;
}

export interface AssetDepreciation {
  id: string;
  vehicleId: string;
  licensePlate: string;
  purchasePriceVnd: number;
  residualValueVnd: number;
  purchaseDateUtc: string;
  usefulLifeMonths: number;
  depreciationMethod: string;
  accumulatedDepreciationVnd: number;
  bookValueVnd: number;
  annualDepreciationVnd: number;
  lastCalculatedAtUtc: string | null;
}

export interface LeasedVehicle {
  id: string;
  vehicleId: string;
  licensePlate: string;
  lessorName: string;
  lessorTaxCode: string;
  contractStatus: number;
  contractStartUtc: string;
  contractEndUtc: string;
  monthlyFeeVnd: number;
  depositAmountVnd: number;
  totalContractValueVnd: number;
  status: number;
}

export interface VehicleAvailabilitySchedule {
  id: string;
  vehicleId: string;
  licensePlate: string;
  status: number;
  availableFromUtc: string;
  availableToUtc: string;
  tripId: string | null;
  driverId: string | null;
  reason: string;
}

export interface AvailabilitySummary {
  running: number;
  idle: number;
  maintenance: number;
  loading: number;
  unloading: number;
  total: number;
}

export const fleetService = {
  async getDocuments(vehicleId?: string): Promise<AssetDocument[]> {
    const { data } = await apiClient.get<AssetDocument[]>('/fleet/documents', {
      params: vehicleId ? { vehicleId } : undefined,
    });
    return data;
  },
  async createDocument(payload: Partial<AssetDocument>): Promise<AssetDocument> {
    const { data } = await apiClient.post<AssetDocument>('/fleet/documents', payload);
    return data;
  },
  async getExpiringDocuments(days = 30): Promise<AssetDocument[]> {
    const { data } = await apiClient.get<AssetDocument[]>('/fleet/documents/expiring', {
      params: { days },
    });
    return data;
  },

  async getTrailers(): Promise<TrailerUnit[]> {
    const { data } = await apiClient.get<TrailerUnit[]>('/fleet/trailers');
    return data;
  },
  async createTrailer(payload: Partial<TrailerUnit>): Promise<TrailerUnit> {
    const { data } = await apiClient.post<TrailerUnit>('/fleet/trailers', payload);
    return data;
  },
  async coupleTrailer(id: string, tractorVehicleId: string): Promise<TrailerUnit> {
    const { data } = await apiClient.post<TrailerUnit>(
      `/fleet/trailers/${id}/couple`,
      tractorVehicleId
    );
    return data;
  },
  async decoupleTrailer(id: string): Promise<TrailerUnit> {
    const { data } = await apiClient.post<TrailerUnit>(`/fleet/trailers/${id}/decouple`);
    return data;
  },

  async getTires(vehicleId?: string): Promise<TireRecord[]> {
    const { data } = await apiClient.get<TireRecord[]>('/fleet/tires', {
      params: vehicleId ? { vehicleId } : undefined,
    });
    return data;
  },
  async createTire(payload: Partial<TireRecord>): Promise<TireRecord> {
    const { data } = await apiClient.post<TireRecord>('/fleet/tires', payload);
    return data;
  },
  async getTiresNeedingReplacement(): Promise<TireRecord[]> {
    const { data } = await apiClient.get<TireRecord[]>('/fleet/tires/needs-replacement');
    return data;
  },

  async getSpareParts(): Promise<SparePart[]> {
    const { data } = await apiClient.get<SparePart[]>('/fleet/spare-parts');
    return data;
  },
  async createSparePart(payload: Partial<SparePart>): Promise<SparePart> {
    const { data } = await apiClient.post<SparePart>('/fleet/spare-parts', payload);
    return data;
  },
  async adjustStock(id: string, delta: number): Promise<SparePart> {
    const { data } = await apiClient.put<SparePart>(`/fleet/spare-parts/${id}/stock`, delta);
    return data;
  },

  async getChecklists(vehicleId?: string): Promise<VehicleChecklist[]> {
    const { data } = await apiClient.get<VehicleChecklist[]>('/fleet/checklists', {
      params: vehicleId ? { vehicleId } : undefined,
    });
    return data;
  },
  async createChecklist(payload: Partial<VehicleChecklist>): Promise<VehicleChecklist> {
    const { data } = await apiClient.post<VehicleChecklist>('/fleet/checklists', payload);
    return data;
  },
  async getChecklistItems(checklistId: string): Promise<ChecklistItem[]> {
    const { data } = await apiClient.get<ChecklistItem[]>(
      `/fleet/checklists/${checklistId}/items`
    );
    return data;
  },
  async addChecklistItem(
    checklistId: string,
    payload: Partial<ChecklistItem>
  ): Promise<ChecklistItem> {
    const { data } = await apiClient.post<ChecklistItem>(
      `/fleet/checklists/${checklistId}/items`,
      payload
    );
    return data;
  },
  async updateChecklistItem(
    checklistId: string,
    itemId: string,
    isPassed: boolean
  ): Promise<VehicleChecklist> {
    const { data } = await apiClient.put<VehicleChecklist>(
      `/fleet/checklists/${checklistId}/items/${itemId}`,
      isPassed
    );
    return data;
  },
  async completeChecklist(
    checklistId: string,
    driverSignatureHash: string
  ): Promise<VehicleChecklist> {
    const { data } = await apiClient.put<VehicleChecklist>(
      `/fleet/checklists/${checklistId}/complete`,
      driverSignatureHash
    );
    return data;
  },

  async getAssets(): Promise<AssetDepreciation[]> {
    const { data } = await apiClient.get<AssetDepreciation[]>('/fleet/assets');
    return data;
  },
  async createAsset(payload: Partial<AssetDepreciation>): Promise<AssetDepreciation> {
    const { data } = await apiClient.post<AssetDepreciation>('/fleet/assets', payload);
    return data;
  },
  async recalculateAsset(id: string): Promise<AssetDepreciation> {
    const { data } = await apiClient.post<AssetDepreciation>(`/fleet/assets/${id}/recalculate`);
    return data;
  },

  async getLeasedVehicles(): Promise<LeasedVehicle[]> {
    const { data } = await apiClient.get<LeasedVehicle[]>('/fleet/leased-vehicles');
    return data;
  },
  async createLease(payload: Partial<LeasedVehicle>): Promise<LeasedVehicle> {
    const { data } = await apiClient.post<LeasedVehicle>('/fleet/leased-vehicles', payload);
    return data;
  },

  async getAvailability(): Promise<VehicleAvailabilitySchedule[]> {
    const { data } = await apiClient.get<VehicleAvailabilitySchedule[]>('/fleet/availability');
    return data;
  },
  async setAvailability(
    payload: Partial<VehicleAvailabilitySchedule>
  ): Promise<VehicleAvailabilitySchedule> {
    const { data } = await apiClient.post<VehicleAvailabilitySchedule>(
      '/fleet/availability',
      payload
    );
    return data;
  },
  async getAvailabilitySummary(): Promise<AvailabilitySummary> {
    const { data } = await apiClient.get<AvailabilitySummary>('/fleet/availability/summary');
    return data;
  },
};

// ===========================================================================
// 5. DRIVER MANAGEMENT - Tai xe & nhan su van tai
// ===========================================================================
export interface DriverShift {
  id: string;
  driverId: string;
  driverName: string;
  shiftStartUtc: string;
  shiftEndUtc: string;
  shiftType: string;
  status: string;
  vehicleId: string | null;
  vehicleLicensePlate: string;
  plannedHours: number;
  actualHours: number;
  notes: string;
}

export interface DriverAttendance {
  id: string;
  driverId: string;
  driverName: string;
  shiftId: string | null;
  tripId: string | null;
  workDate: string;
  status: number;
  checkInAtUtc: string | null;
  checkOutAtUtc: string | null;
  workedHours: number;
  workedMinutes: number;
  drivenKm: number;
  tripCount: number;
  overtimeMinutes: number;
  notes: string;
}

export interface DriverPayroll {
  id: string;
  driverId: string;
  driverName: string;
  periodStartUtc: string;
  periodEndUtc: string;
  status: number;
  tripCount: number;
  totalDistanceKm: number;
  totalRevenueVnd: number;
  baseSalaryVnd: number;
  perTripBonusVnd: number;
  perKmBonusVnd: number;
  revenueBonusVnd: number;
  safetyBonusVnd: number;
  fuelBonusVnd: number;
  overtimeAmountVnd: number;
  deductionAmountVnd: number;
  grossPayVnd: number;
  netPayVnd: number;
  advanceDeductionVnd: number;
  notes: string;
}

export interface DriverAdvance {
  id: string;
  driverId: string;
  driverName: string;
  amountVnd: number;
  status: number;
  purpose: string;
  requestedAtUtc: string | null;
  approvedAtUtc: string | null;
  disbursedAtUtc: string | null;
  settledAtUtc: string | null;
  settledAmountVnd: number;
  tripId: string | null;
  payrollId: string | null;
  notes: string;
}

export interface DriverKpi {
  id: string;
  driverId: string;
  driverName: string;
  periodStartUtc: string;
  periodEndUtc: string;
  onTimeRatePercent: number;
  safetyScore: number;
  fuelEfficiencyScore: number;
  customerRatingScore: number;
  complianceScore: number;
  overallScore: number;
  totalTrips: number;
  onTimeTrips: number;
  violationCount: number;
  accidentCount: number;
  totalKm: number;
  actualFuelLitre: number;
  averageSpeedKph: number;
  rank: string;
  incentiveAmountVnd: number;
}

export interface DriverViolation {
  id: string;
  driverId: string;
  driverName: string;
  vehicleId: string | null;
  tripId: string | null;
  type: number;
  status: number;
  occurredAtUtc: string;
  latitude: number;
  longitude: number;
  fineAmountVnd: number;
  deductionAmountVnd: number;
  points: number;
  description: string;
}

export interface DriverRanking {
  id: string;
  driverId: string;
  driverName: string;
  periodStartUtc: string;
  periodEndUtc: string;
  rankPosition: number;
  totalScore: number;
  previousRankPosition: number;
  onTimeRatePercent: number;
  safetyScore: number;
  customerRatingScore: number;
  totalTrips: number;
  rewardDescription: string;
}

export const driverManagementService = {
  async getShifts(driverId?: string): Promise<DriverShift[]> {
    const { data } = await apiClient.get<DriverShift[]>('/driver-management/shifts', {
      params: driverId ? { driverId } : undefined,
    });
    return data;
  },
  async createShift(payload: Partial<DriverShift>): Promise<DriverShift> {
    const { data } = await apiClient.post<DriverShift>('/driver-management/shifts', payload);
    return data;
  },
  async updateShiftStatus(id: string, status: string): Promise<DriverShift> {
    const { data } = await apiClient.put<DriverShift>(`/driver-management/shifts/${id}/status`, status);
    return data;
  },

  async getAttendance(driverId?: string): Promise<DriverAttendance[]> {
    const { data } = await apiClient.get<DriverAttendance[]>('/driver-management/attendance', {
      params: driverId ? { driverId } : undefined,
    });
    return data;
  },
  async recordAttendance(payload: Partial<DriverAttendance>): Promise<DriverAttendance> {
    const { data } = await apiClient.post<DriverAttendance>(
      '/driver-management/attendance',
      payload
    );
    return data;
  },
  async checkIn(driverId: string): Promise<DriverAttendance> {
    const { data } = await apiClient.post<DriverAttendance>(
      '/driver-management/attendance/check-in',
      driverId
    );
    return data;
  },
  async checkOut(attendanceId: string): Promise<DriverAttendance> {
    const { data } = await apiClient.post<DriverAttendance>(
      '/driver-management/attendance/check-out',
      attendanceId
    );
    return data;
  },

  async getPayrolls(driverId?: string): Promise<DriverPayroll[]> {
    const { data } = await apiClient.get<DriverPayroll[]>('/driver-management/payrolls', {
      params: driverId ? { driverId } : undefined,
    });
    return data;
  },
  async calculatePayroll(payload: Partial<DriverPayroll>): Promise<DriverPayroll> {
    const { data } = await apiClient.post<DriverPayroll>('/driver-management/payrolls/calculate', payload);
    return data;
  },
  async updatePayrollStatus(id: string, status: number): Promise<DriverPayroll> {
    const { data } = await apiClient.put<DriverPayroll>(
      `/driver-management/payrolls/${id}/status`,
      status
    );
    return data;
  },

  async getAdvances(driverId?: string): Promise<DriverAdvance[]> {
    const { data } = await apiClient.get<DriverAdvance[]>('/driver-management/advances', {
      params: driverId ? { driverId } : undefined,
    });
    return data;
  },
  async createAdvance(payload: Partial<DriverAdvance>): Promise<DriverAdvance> {
    const { data } = await apiClient.post<DriverAdvance>('/driver-management/advances', payload);
    return data;
  },
  async updateAdvanceStatus(id: string, status: number): Promise<DriverAdvance> {
    const { data } = await apiClient.put<DriverAdvance>(
      `/driver-management/advances/${id}/status`,
      status
    );
    return data;
  },

  async getKpis(driverId?: string): Promise<DriverKpi[]> {
    const { data } = await apiClient.get<DriverKpi[]>('/driver-management/kpis', {
      params: driverId ? { driverId } : undefined,
    });
    return data;
  },
  async calculateKpi(payload: Partial<DriverKpi>): Promise<DriverKpi> {
    const { data } = await apiClient.post<DriverKpi>('/driver-management/kpis/calculate', payload);
    return data;
  },

  async getViolations(driverId?: string): Promise<DriverViolation[]> {
    const { data } = await apiClient.get<DriverViolation[]>('/driver-management/violations', {
      params: driverId ? { driverId } : undefined,
    });
    return data;
  },
  async createViolation(payload: Partial<DriverViolation>): Promise<DriverViolation> {
    const { data } = await apiClient.post<DriverViolation>('/driver-management/violations', payload);
    return data;
  },
  async updateViolationStatus(id: string, status: number): Promise<DriverViolation> {
    const { data } = await apiClient.put<DriverViolation>(
      `/driver-management/violations/${id}/status`,
      status
    );
    return data;
  },

  async getRankings(): Promise<DriverRanking[]> {
    const { data } = await apiClient.get<DriverRanking[]>('/driver-management/rankings');
    return data;
  },
  async recalculateRankings(periodStartUtc: string): Promise<DriverRanking[]> {
    const { data } = await apiClient.post<DriverRanking[]>(
      '/driver-management/rankings/recalculate',
      periodStartUtc
    );
    return data;
  },
};

// ===========================================================================
// 6. SAFETY - An toan & su co
// ===========================================================================
export interface SafetyAlert {
  id: string;
  alertCode: string;
  severity: number;
  status: number;
  source: number;
  vehicleId: string | null;
  licensePlate: string;
  tripId: string | null;
  driverId: string | null;
  driverName: string;
  category: string;
  title: string;
  message: string;
  value: number;
  threshold: number;
  unit: string;
  latitude: number;
  longitude: number;
  occurredAtUtc: string;
  acknowledgedAtUtc: string | null;
  resolvedAtUtc: string | null;
  resolutionNote: string;
  requiresDispatch: boolean;
}

export interface AlertSummary {
  total: number;
  active: number;
  acknowledged: number;
  resolved: number;
  info: number;
  warning: number;
  critical: number;
  emergency: number;
  byCategory: { category: string; count: number }[];
}

export interface DrivingBehaviorEvent {
  id: string;
  vehicleId: string;
  licensePlate: string;
  tripId: string | null;
  driverId: string | null;
  type: number;
  value: number;
  threshold: number;
  unit: string;
  latitude: number;
  longitude: number;
  occurredAtUtc: string;
  speedKph: number;
  fineAmountVnd: number;
}

export interface AccidentReport {
  id: string;
  accidentCode: string;
  vehicleId: string | null;
  licensePlate: string;
  tripId: string | null;
  driverId: string | null;
  driverName: string;
  status: number;
  occurredAtUtc: string;
  latitude: number;
  longitude: number;
  address: string;
  injuredCount: number;
  vehicleDamageAmountVnd: number;
  cargoDamageAmountVnd: number;
  thirdPartyDamageAmountVnd: number;
  totalDamageAmountVnd: number;
  policeReportNumber: string;
  description: string;
  handlerUserId: string;
  resolutionNote: string;
}

export interface InsurancePolicy {
  id: string;
  policyNumber: string;
  type: number;
  vehicleId: string | null;
  licensePlate: string;
  customerId: string | null;
  customerName: string;
  insurerName: string;
  effectiveFromUtc: string;
  effectiveToUtc: string;
  premiumAmountVnd: number;
  coverageAmountVnd: number;
  deductibleAmountVnd: number;
  coverageDetails: string;
  isActive: boolean;
}

export interface SosRequest {
  id: string;
  requestCode: string;
  vehicleId: string | null;
  licensePlate: string;
  driverId: string | null;
  driverName: string;
  tripId: string | null;
  status: number;
  triggeredAtUtc: string;
  acknowledgedAtUtc: string | null;
  resolvedAtUtc: string | null;
  latitude: number;
  longitude: number;
  emergencyType: string;
  description: string;
  resolutionNote: string;
}

export interface TripRiskAssessment {
  id: string;
  tripId: string;
  tripCode: string;
  vehicleId: string | null;
  driverId: string | null;
  level: number;
  score: number;
  weatherRiskScore: number;
  routeRiskScore: number;
  driverRiskScore: number;
  cargoRiskScore: number;
  trafficRiskScore: number;
  recommendedActions: string;
  assessedAtUtc: string;
}

export interface IncidentWorkflow {
  id: string;
  workflowCode: string;
  incidentId: string | null;
  tripId: string | null;
  vehicleId: string | null;
  status: number;
  category: string;
  title: string;
  description: string;
  assignedToUserId: string;
  assignedToTeam: string;
  assignedAtUtc: string | null;
  resolvedAtUtc: string | null;
  closedAtUtc: string | null;
  priority: number;
  escalationLevel: number;
  resolutionNote: string;
}

export interface IncidentWorkflowLog {
  id: string;
  workflowId: string;
  occurredAtUtc: string;
  action: string;
  description: string;
  performedByUserId: string;
  statusAfter: number;
}

export const safetyService = {
  async getAlerts(status?: number): Promise<SafetyAlert[]> {
    const { data } = await apiClient.get<SafetyAlert[]>('/safety/alerts', {
      params: status !== undefined ? { status } : undefined,
    });
    return data;
  },
  async createAlert(payload: Partial<SafetyAlert>): Promise<SafetyAlert> {
    const { data } = await apiClient.post<SafetyAlert>('/safety/alerts', payload);
    return data;
  },
  async acknowledgeAlert(id: string, userId: string): Promise<SafetyAlert> {
    const { data } = await apiClient.put<SafetyAlert>(`/safety/alerts/${id}/acknowledge`, userId);
    return data;
  },
  async resolveAlert(id: string, resolutionNote: string): Promise<SafetyAlert> {
    const { data } = await apiClient.put<SafetyAlert>(`/safety/alerts/${id}/resolve`, resolutionNote);
    return data;
  },
  async getAlertSummary(): Promise<AlertSummary> {
    const { data } = await apiClient.get<AlertSummary>('/safety/alerts/summary');
    return data;
  },

  async getBehaviors(vehicleId?: string): Promise<DrivingBehaviorEvent[]> {
    const { data } = await apiClient.get<DrivingBehaviorEvent[]>('/safety/driving-behaviors', {
      params: vehicleId ? { vehicleId } : undefined,
    });
    return data;
  },
  async createBehavior(payload: Partial<DrivingBehaviorEvent>): Promise<DrivingBehaviorEvent> {
    const { data } = await apiClient.post<DrivingBehaviorEvent>('/safety/driving-behaviors', payload);
    return data;
  },

  async getAccidents(): Promise<AccidentReport[]> {
    const { data } = await apiClient.get<AccidentReport[]>('/safety/accidents');
    return data;
  },
  async reportAccident(payload: Partial<AccidentReport>): Promise<AccidentReport> {
    const { data } = await apiClient.post<AccidentReport>('/safety/accidents', payload);
    return data;
  },
  async updateAccidentStatus(id: string, status: number): Promise<AccidentReport> {
    const { data } = await apiClient.put<AccidentReport>(`/safety/accidents/${id}/status`, status);
    return data;
  },

  async getPolicies(): Promise<InsurancePolicy[]> {
    const { data } = await apiClient.get<InsurancePolicy[]>('/safety/insurance-policies');
    return data;
  },
  async createPolicy(payload: Partial<InsurancePolicy>): Promise<InsurancePolicy> {
    const { data } = await apiClient.post<InsurancePolicy>('/safety/insurance-policies', payload);
    return data;
  },
  async getExpiringPolicies(days = 30): Promise<InsurancePolicy[]> {
    const { data } = await apiClient.get<InsurancePolicy[]>('/safety/insurance-policies/expiring', {
      params: { days },
    });
    return data;
  },

  async getSosRequests(): Promise<SosRequest[]> {
    const { data } = await apiClient.get<SosRequest[]>('/safety/sos');
    return data;
  },
  async triggerSos(payload: Partial<SosRequest>): Promise<SosRequest> {
    const { data } = await apiClient.post<SosRequest>('/safety/sos', payload);
    return data;
  },
  async updateSosStatus(id: string, status: number): Promise<SosRequest> {
    const { data } = await apiClient.put<SosRequest>(`/safety/sos/${id}/status`, status);
    return data;
  },

  async getRiskAssessments(): Promise<TripRiskAssessment[]> {
    const { data } = await apiClient.get<TripRiskAssessment[]>('/safety/risk-assessments');
    return data;
  },
  async assessRisk(
    tripId: string,
    payload: Partial<TripRiskAssessment>
  ): Promise<TripRiskAssessment> {
    const { data } = await apiClient.post<TripRiskAssessment>(
      '/safety/risk-assessments',
      payload,
      { params: { tripId } }
    );
    return data;
  },

  async getWorkflows(status?: number): Promise<IncidentWorkflow[]> {
    const { data } = await apiClient.get<IncidentWorkflow[]>('/safety/workflows', {
      params: status !== undefined ? { status } : undefined,
    });
    return data;
  },
  async createWorkflow(payload: Partial<IncidentWorkflow>): Promise<IncidentWorkflow> {
    const { data } = await apiClient.post<IncidentWorkflow>('/safety/workflows', payload);
    return data;
  },
  async assignWorkflow(
    id: string,
    payload: { assignedToUserId: string; assignedToTeam: string }
  ): Promise<IncidentWorkflow> {
    const { data } = await apiClient.put<IncidentWorkflow>(`/safety/workflows/${id}/assign`, payload);
    return data;
  },
  async updateWorkflowStatus(
    id: string,
    payload: { status: number; note: string; performedByUserId: string }
  ): Promise<IncidentWorkflow> {
    const { data } = await apiClient.put<IncidentWorkflow>(
      `/safety/workflows/${id}/status`,
      payload
    );
    return data;
  },
  async getWorkflowLogs(workflowId: string): Promise<IncidentWorkflowLog[]> {
    const { data } = await apiClient.get<IncidentWorkflowLog[]>(
      `/safety/workflows/${workflowId}/logs`
    );
    return data;
  },
};

// ===========================================================================
// 7. PARTNERS - Nha cung cap & doi tac van tai
// ===========================================================================
export interface TransportPartner {
  id: string;
  partnerCode: string;
  name: string;
  type: number;
  taxCode: string;
  address: string;
  province: string;
  contactName: string;
  contactPhone: string;
  email: string;
  vehicleCount: number;
  driverCount: number;
  creditLimitVnd: number;
  paymentTermDays: number;
  isActive: boolean;
  notes: string;
}

export interface PartnerContract {
  id: string;
  contractCode: string;
  partnerId: string;
  partnerName: string;
  status: number;
  effectiveFromUtc: string;
  effectiveToUtc: string;
  rateAmountVnd: number;
  rateUnit: string;
  minimumCommitmentVnd: number;
  fuelSurchargePercent: number;
  tollsIncluded: boolean;
}

export interface SubcontractOrder {
  id: string;
  subcontractCode: string;
  partnerId: string;
  partnerName: string;
  orderId: string | null;
  orderCode: string;
  tripId: string | null;
  status: number;
  fromLocation: string;
  toLocation: string;
  distanceKm: number;
  weightKg: number;
  vehicleType: string;
  quotedAmountVnd: number;
  actualAmountVnd: number;
  requestedAtUtc: string | null;
  acceptedAtUtc: string | null;
  completedAtUtc: string | null;
}

export interface PartnerCapability {
  id: string;
  partnerId: string;
  partnerName: string;
  vehicleType: string;
  province: string;
  routeCode: string;
  vehicleCount: number;
  maxPayloadKg: number;
  supportsRefrigeration: boolean;
  supportsOversize: boolean;
  supportsHazmat: boolean;
  pricePerKmVnd: number;
}

export interface PartnerReconciliation {
  id: string;
  reconciliationCode: string;
  partnerId: string;
  partnerName: string;
  periodStartUtc: string;
  periodEndUtc: string;
  subcontractCount: number;
  totalDistanceKm: number;
  freightAmountVnd: number;
  fuelSurchargeVnd: number;
  tollAmountVnd: number;
  deductionAmountVnd: number;
  totalAmountVnd: number;
  paidAmountVnd: number;
  outstandingAmountVnd: number;
  status: string;
  reconciledAtUtc: string | null;
}

export interface PartnerPayable {
  id: string;
  partnerId: string;
  partnerName: string;
  reconciliationId: string | null;
  amountVnd: number;
  paidAmountVnd: number;
  outstandingAmountVnd: number;
  status: number;
  dueDateUtc: string;
  paymentReference: string;
  paidAtUtc: string | null;
}

export interface PartnerEvaluation {
  id: string;
  partnerId: string;
  partnerName: string;
  periodStartUtc: string;
  periodEndUtc: string;
  status: number;
  totalSubcontracts: number;
  onTimeSubcontracts: number;
  lateSubcontracts: number;
  incidentCount: number;
  onTimeRatePercent: number;
  slaScore: number;
  qualityScore: number;
  priceCompetitivenessScore: number;
  overallScore: number;
  grade: string;
  notes: string;
}

export const partnersService = {
  async getPartners(): Promise<TransportPartner[]> {
    const { data } = await apiClient.get<TransportPartner[]>('/partners/partners');
    return data;
  },
  async createPartner(payload: Partial<TransportPartner>): Promise<TransportPartner> {
    const { data } = await apiClient.post<TransportPartner>('/partners/partners', payload);
    return data;
  },
  async updatePartner(id: string, payload: Partial<TransportPartner>): Promise<TransportPartner> {
    const { data } = await apiClient.put<TransportPartner>(`/partners/partners/${id}`, payload);
    return data;
  },

  async getContracts(): Promise<PartnerContract[]> {
    const { data } = await apiClient.get<PartnerContract[]>('/partners/contracts');
    return data;
  },
  async createContract(payload: Partial<PartnerContract>): Promise<PartnerContract> {
    const { data } = await apiClient.post<PartnerContract>('/partners/contracts', payload);
    return data;
  },

  async getSubcontracts(): Promise<SubcontractOrder[]> {
    const { data } = await apiClient.get<SubcontractOrder[]>('/partners/subcontracts');
    return data;
  },
  async createSubcontract(payload: Partial<SubcontractOrder>): Promise<SubcontractOrder> {
    const { data } = await apiClient.post<SubcontractOrder>('/partners/subcontracts', payload);
    return data;
  },
  async updateSubcontractStatus(id: string, status: number): Promise<SubcontractOrder> {
    const { data } = await apiClient.put<SubcontractOrder>(
      `/partners/subcontracts/${id}/status`,
      status
    );
    return data;
  },

  async getCapabilities(partnerId?: string): Promise<PartnerCapability[]> {
    const { data } = await apiClient.get<PartnerCapability[]>('/partners/capabilities', {
      params: partnerId ? { partnerId } : undefined,
    });
    return data;
  },
  async createCapability(payload: Partial<PartnerCapability>): Promise<PartnerCapability> {
    const { data } = await apiClient.post<PartnerCapability>('/partners/capabilities', payload);
    return data;
  },

  async getReconciliations(): Promise<PartnerReconciliation[]> {
    const { data } = await apiClient.get<PartnerReconciliation[]>('/partners/reconciliations');
    return data;
  },
  async createReconciliation(
    payload: Partial<PartnerReconciliation>
  ): Promise<PartnerReconciliation> {
    const { data } = await apiClient.post<PartnerReconciliation>(
      '/partners/reconciliations',
      payload
    );
    return data;
  },

  async getPayables(partnerId?: string): Promise<PartnerPayable[]> {
    const { data } = await apiClient.get<PartnerPayable[]>('/partners/payables', {
      params: partnerId ? { partnerId } : undefined,
    });
    return data;
  },
  async createPayable(payload: Partial<PartnerPayable>): Promise<PartnerPayable> {
    const { data } = await apiClient.post<PartnerPayable>('/partners/payables', payload);
    return data;
  },
  async payPayable(id: string, amount: number): Promise<PartnerPayable> {
    const { data } = await apiClient.post<PartnerPayable>(`/partners/payables/${id}/pay`, amount);
    return data;
  },

  async getEvaluations(): Promise<PartnerEvaluation[]> {
    const { data } = await apiClient.get<PartnerEvaluation[]>('/partners/evaluations');
    return data;
  },
  async evaluatePartner(payload: Partial<PartnerEvaluation>): Promise<PartnerEvaluation> {
    const { data } = await apiClient.post<PartnerEvaluation>('/partners/evaluations', payload);
    return data;
  },
};

// ===========================================================================
// 8. FINANCE - Tai chinh van tai
// ===========================================================================
export interface Receivable {
  id: string;
  customerId: string;
  customerName: string;
  invoiceId: string | null;
  invoiceCode: string;
  amountVnd: number;
  paidAmountVnd: number;
  outstandingAmountVnd: number;
  status: number;
  dueDateUtc: string;
  overdueDays: number;
  interestAmountVnd: number;
  notes: string;
}

export interface CashVoucher {
  id: string;
  voucherCode: string;
  type: number;
  status: number;
  customerId: string | null;
  customerName: string;
  partnerId: string | null;
  partnerName: string;
  amountVnd: number;
  paymentMethod: string;
  referenceNumber: string;
  voucherDateUtc: string;
  description: string;
  postedAtUtc: string | null;
}

export interface TripSettlement {
  id: string;
  settlementCode: string;
  tripId: string;
  tripCode: string;
  vehicleId: string | null;
  driverId: string | null;
  driverName: string;
  status: number;
  revenueVnd: number;
  fuelCostVnd: number;
  tollCostVnd: number;
  loadingCostVnd: number;
  waitingCostVnd: number;
  subcontractCostVnd: number;
  driverLaborCostVnd: number;
  maintenanceCostVnd: number;
  otherCostVnd: number;
  totalCostVnd: number;
  grossProfitVnd: number;
  grossMarginPercent: number;
  settledAtUtc: string | null;
}

export interface CostNorm {
  id: string;
  normCode: string;
  name: string;
  type: number;
  vehicleType: string;
  routeCode: string;
  cargoType: string;
  fromProvince: string;
  toProvince: string;
  amountVnd: number;
  fuelLitrePer100Km: number;
  fuelPriceVnd: number;
  tollAmountVnd: number;
  loadingAmountVnd: number;
  driverLaborAmountVnd: number;
  isActive: boolean;
}

export interface OperatingBudget {
  id: string;
  budgetCode: string;
  name: string;
  status: number;
  periodStartUtc: string;
  periodEndUtc: string;
  costCategory: string;
  plannedAmountVnd: number;
  actualAmountVnd: number;
  committedAmountVnd: number;
  varianceAmountVnd: number;
  variancePercent: number;
}

export interface ProfitAnalysis {
  id: string;
  dimension: number;
  dimensionKey: string;
  dimensionName: string;
  periodStartUtc: string;
  periodEndUtc: string;
  tripCount: number;
  totalDistanceKm: number;
  revenueVnd: number;
  totalCostVnd: number;
  grossProfitVnd: number;
  grossMarginPercent: number;
  revenuePerTripVnd: number;
  costPerKmVnd: number;
}

export const financeService = {
  async getReceivables(status?: number): Promise<Receivable[]> {
    const { data } = await apiClient.get<Receivable[]>('/finance/receivables', {
      params: status !== undefined ? { status } : undefined,
    });
    return data;
  },
  async createReceivable(payload: Partial<Receivable>): Promise<Receivable> {
    const { data } = await apiClient.post<Receivable>('/finance/receivables', payload);
    return data;
  },
  async payReceivable(id: string, amount: number): Promise<Receivable> {
    const { data } = await apiClient.post<Receivable>(`/finance/receivables/${id}/pay`, amount);
    return data;
  },

  async getVouchers(type?: number): Promise<CashVoucher[]> {
    const { data } = await apiClient.get<CashVoucher[]>('/finance/vouchers', {
      params: type !== undefined ? { type } : undefined,
    });
    return data;
  },
  async createVoucher(payload: Partial<CashVoucher>): Promise<CashVoucher> {
    const { data } = await apiClient.post<CashVoucher>('/finance/vouchers', payload);
    return data;
  },
  async postVoucher(id: string): Promise<CashVoucher> {
    const { data } = await apiClient.put<CashVoucher>(`/finance/vouchers/${id}/post`);
    return data;
  },

  async getSettlements(): Promise<TripSettlement[]> {
    const { data } = await apiClient.get<TripSettlement[]>('/finance/settlements');
    return data;
  },
  async settleTrip(payload: Partial<TripSettlement>): Promise<TripSettlement> {
    const { data } = await apiClient.post<TripSettlement>('/finance/settlements', payload);
    return data;
  },
  async updateSettlementStatus(id: string, status: number): Promise<TripSettlement> {
    const { data } = await apiClient.put<TripSettlement>(
      `/finance/settlements/${id}/status`,
      status
    );
    return data;
  },

  async getCostNorms(): Promise<CostNorm[]> {
    const { data } = await apiClient.get<CostNorm[]>('/finance/cost-norms');
    return data;
  },
  async createCostNorm(payload: Partial<CostNorm>): Promise<CostNorm> {
    const { data } = await apiClient.post<CostNorm>('/finance/cost-norms', payload);
    return data;
  },

  async getBudgets(): Promise<OperatingBudget[]> {
    const { data } = await apiClient.get<OperatingBudget[]>('/finance/budgets');
    return data;
  },
  async createBudget(payload: Partial<OperatingBudget>): Promise<OperatingBudget> {
    const { data } = await apiClient.post<OperatingBudget>('/finance/budgets', payload);
    return data;
  },
  async updateActualAmount(id: string, actualAmount: number): Promise<OperatingBudget> {
    const { data } = await apiClient.post<OperatingBudget>(
      `/finance/budgets/${id}/actual`,
      actualAmount
    );
    return data;
  },

  async getProfitAnalysis(
    dimension = 1,
    from?: string,
    to?: string
  ): Promise<ProfitAnalysis[]> {
    const { data } = await apiClient.get<ProfitAnalysis[]>('/finance/profit-analysis', {
      params: { dimension, from, to },
    });
    return data;
  },
};

// ===========================================================================
// 9. ADMIN - Quan tri he thong
// ===========================================================================
export interface OrganizationUnit {
  id: string;
  code: string;
  name: string;
  level: number;
  parentId: string | null;
  parentName: string;
  address: string;
  province: string;
  managerUserId: string;
  managerName: string;
  managerPhone: string;
  headcount: number;
  isActive: boolean;
  notes: string;
}

export interface ApprovalWorkflow {
  id: string;
  workflowCode: string;
  name: string;
  type: number;
  status: number;
  requiredLevelCount: number;
  requiredRolesCsv: string;
  amountThresholdVnd: number;
  requireAllLevels: boolean;
}

export interface ApprovalRequest {
  id: string;
  requestCode: string;
  workflowId: string | null;
  type: number;
  status: number;
  referenceId: string;
  referenceCode: string;
  title: string;
  amountVnd: number;
  requestedByUserId: string;
  requestedByName: string;
  requestedAtUtc: string;
  decidedAtUtc: string | null;
  decidedByUserId: string;
  decisionNote: string;
  currentLevel: number;
}

export interface CommonCatalog {
  id: string;
  type: number;
  code: string;
  name: string;
  parentCode: string;
  description: string;
  sortOrder: number;
  isActive: boolean;
}

export interface NotificationMessage {
  id: string;
  title: string;
  body: string;
  channel: number;
  status: number;
  recipientUserId: string;
  recipientAddress: string;
  category: string;
  referenceType: string;
  referenceId: string;
  priority: number;
  sentAtUtc: string | null;
  readAtUtc: string | null;
  errorMessage: string;
}

export interface ApiKeyInfo {
  id: string;
  keyName: string;
  keyValue: string;
  keyPrefix: string;
  allowedEndpoints: string[];
  rateLimitPerMinute: number;
  expiresAtUtc: string | null;
  isActive: boolean;
  createdByUserId: string;
}

export interface WebhookEndpoint {
  id: string;
  name: string;
  url: string;
  secret: string;
  events: string[];
  isActive: boolean;
  failureCount: number;
  lastTriggeredAtUtc: string | null;
}

export interface IntegrationConfig {
  id: string;
  name: string;
  type: number;
  status: number;
  baseUrl: string;
  apiKey: string;
  configJson: string;
  supportedFeatures: string[];
  isSandbox: boolean;
  lastSyncAtUtc: string | null;
  lastErrorMessage: string;
}

export interface BackupRecord {
  id: string;
  backupCode: string;
  type: number;
  status: number;
  startedAtUtc: string;
  completedAtUtc: string | null;
  sizeBytes: number;
  filePath: string;
  storageLocation: string;
  checksum: string;
  errorMessage: string;
}

export interface BusinessRule {
  id: string;
  ruleCode: string;
  name: string;
  type: number;
  scope: number;
  conditionExpression: string;
  actionExpression: string;
  thresholdValue: number;
  isActive: boolean;
  priority: number;
  effectiveFromUtc: string | null;
  effectiveToUtc: string | null;
  description: string;
}

export interface DataScopeAssignment {
  id: string;
  userId: string;
  orgUnitId: string | null;
  orgUnitName: string;
  scope: number;
  allowedEntities: string[];
  canRead: boolean;
  canWrite: boolean;
  canApprove: boolean;
}

export interface TenantSummary {
  id: string;
  name: string;
  code: string;
  taxCode: string;
  isActive: boolean;
  createdAtUtc: string;
}

export const adminService = {
  async getOrgUnits(): Promise<OrganizationUnit[]> {
    const { data } = await apiClient.get<OrganizationUnit[]>('/admin/organization-units');
    return data;
  },
  async createOrgUnit(payload: Partial<OrganizationUnit>): Promise<OrganizationUnit> {
    const { data } = await apiClient.post<OrganizationUnit>('/admin/organization-units', payload);
    return data;
  },
  async updateOrgUnit(id: string, payload: Partial<OrganizationUnit>): Promise<OrganizationUnit> {
    const { data } = await apiClient.put<OrganizationUnit>(`/admin/organization-units/${id}`, payload);
    return data;
  },

  async getApprovalWorkflows(): Promise<ApprovalWorkflow[]> {
    const { data } = await apiClient.get<ApprovalWorkflow[]>('/admin/approval-workflows');
    return data;
  },
  async createApprovalWorkflow(payload: Partial<ApprovalWorkflow>): Promise<ApprovalWorkflow> {
    const { data } = await apiClient.post<ApprovalWorkflow>('/admin/approval-workflows', payload);
    return data;
  },
  async getApprovalRequests(status?: number): Promise<ApprovalRequest[]> {
    const { data } = await apiClient.get<ApprovalRequest[]>('/admin/approval-requests', {
      params: status !== undefined ? { status } : undefined,
    });
    return data;
  },
  async createApprovalRequest(payload: Partial<ApprovalRequest>): Promise<ApprovalRequest> {
    const { data } = await apiClient.post<ApprovalRequest>('/admin/approval-requests', payload);
    return data;
  },
  async decideApprovalRequest(
    id: string,
    payload: { approve: boolean; decidedByUserId: string; note: string }
  ): Promise<ApprovalRequest> {
    const { data } = await apiClient.put<ApprovalRequest>(
      `/admin/approval-requests/${id}/decide`,
      payload
    );
    return data;
  },

  async getCatalogs(type?: number): Promise<CommonCatalog[]> {
    const { data } = await apiClient.get<CommonCatalog[]>('/admin/catalogs', {
      params: type !== undefined ? { type } : undefined,
    });
    return data;
  },
  async createCatalog(payload: Partial<CommonCatalog>): Promise<CommonCatalog> {
    const { data } = await apiClient.post<CommonCatalog>('/admin/catalogs', payload);
    return data;
  },

  async getNotifications(status?: number): Promise<NotificationMessage[]> {
    const { data } = await apiClient.get<NotificationMessage[]>('/admin/notifications', {
      params: status !== undefined ? { status } : undefined,
    });
    return data;
  },
  async sendNotification(payload: Partial<NotificationMessage>): Promise<NotificationMessage> {
    const { data } = await apiClient.post<NotificationMessage>('/admin/notifications', payload);
    return data;
  },
  async markNotificationRead(id: string): Promise<NotificationMessage> {
    const { data } = await apiClient.put<NotificationMessage>(`/admin/notifications/${id}/read`);
    return data;
  },

  async getApiKeys(): Promise<ApiKeyInfo[]> {
    const { data } = await apiClient.get<ApiKeyInfo[]>('/admin/api-keys');
    return data;
  },
  async createApiKey(payload: Partial<ApiKeyInfo>): Promise<ApiKeyInfo> {
    const { data } = await apiClient.post<ApiKeyInfo>('/admin/api-keys', payload);
    return data;
  },
  async revokeApiKey(id: string): Promise<void> {
    await apiClient.delete(`/admin/api-keys/${id}`);
  },

  async getWebhooks(): Promise<WebhookEndpoint[]> {
    const { data } = await apiClient.get<WebhookEndpoint[]>('/admin/webhooks');
    return data;
  },
  async createWebhook(payload: Partial<WebhookEndpoint>): Promise<WebhookEndpoint> {
    const { data } = await apiClient.post<WebhookEndpoint>('/admin/webhooks', payload);
    return data;
  },

  async getIntegrations(): Promise<IntegrationConfig[]> {
    const { data } = await apiClient.get<IntegrationConfig[]>('/admin/integrations');
    return data;
  },
  async createIntegration(payload: Partial<IntegrationConfig>): Promise<IntegrationConfig> {
    const { data } = await apiClient.post<IntegrationConfig>('/admin/integrations', payload);
    return data;
  },
  async updateIntegrationStatus(id: string, status: number): Promise<IntegrationConfig> {
    const { data } = await apiClient.put<IntegrationConfig>(
      `/admin/integrations/${id}/status`,
      status
    );
    return data;
  },

  async getBackups(): Promise<BackupRecord[]> {
    const { data } = await apiClient.get<BackupRecord[]>('/admin/backups');
    return data;
  },
  async createBackup(payload: Partial<BackupRecord>): Promise<BackupRecord> {
    const { data } = await apiClient.post<BackupRecord>('/admin/backups', payload);
    return data;
  },
  async updateBackupStatus(id: string, status: number): Promise<BackupRecord> {
    const { data } = await apiClient.put<BackupRecord>(`/admin/backups/${id}/status`, status);
    return data;
  },

  async getBusinessRules(): Promise<BusinessRule[]> {
    const { data } = await apiClient.get<BusinessRule[]>('/admin/business-rules');
    return data;
  },
  async createBusinessRule(payload: Partial<BusinessRule>): Promise<BusinessRule> {
    const { data } = await apiClient.post<BusinessRule>('/admin/business-rules', payload);
    return data;
  },
  async toggleBusinessRule(id: string): Promise<BusinessRule> {
    const { data } = await apiClient.put<BusinessRule>(`/admin/business-rules/${id}/toggle`);
    return data;
  },

  async getDataScopes(): Promise<DataScopeAssignment[]> {
    const { data } = await apiClient.get<DataScopeAssignment[]>('/admin/data-scopes');
    return data;
  },
  async createDataScope(payload: Partial<DataScopeAssignment>): Promise<DataScopeAssignment> {
    const { data } = await apiClient.post<DataScopeAssignment>('/admin/data-scopes', payload);
    return data;
  },

  async getTenants(): Promise<TenantSummary[]> {
    const { data } = await apiClient.get<TenantSummary[]>('/admin/tenants');
    return data;
  },
  async getTenantUsage(): Promise<Record<string, unknown>[]> {
    const { data } = await apiClient.get<Record<string, unknown>[]>('/admin/tenants/usage');
    return data;
  },
};


// ===========================================================================
// 12. CRM / ACCOUNTING / HR - Nang cap nghiep vu
// ===========================================================================
export interface CustomerArSummary {
  customerId: string;
  creditLimitVnd: number;
  totalOutstandingVnd: number;
  overdueVnd: number;
  paidAmountVnd: number;
  invoiceCount: number;
  overdueInvoiceCount: number;
  creditUtilizationPercent: number;
  maxOverdueDays: number;
  buckets: { bucket: string; amountVnd: number; invoiceCount: number }[];
}

export interface Customer360 {
  customer: Record<string, unknown> & { id: string; name: string; creditStatus: string };
  ar: CustomerArSummary;
  activeOrderCount: number;
  locationCount: number;
  recentContacts: Record<string, unknown>[];
  creditReviews: Record<string, unknown>[];
  openInvoices: Record<string, unknown>[];
}

export const customerCrmService = {
  async get360(customerId: string): Promise<Customer360> {
    const { data } = await apiClient.get<Customer360>(`/customers/${customerId}/360`);
    return data;
  },
  async getArSummary(customerId: string): Promise<CustomerArSummary> {
    const { data } = await apiClient.get<CustomerArSummary>(`/customers/${customerId}/ar-summary`);
    return data;
  },
  async checkCredit(customerId: string, amount = 0): Promise<Record<string, unknown>> {
    const { data } = await apiClient.get(`/customers/${customerId}/credit-check`, { params: { amount } });
    return data;
  },
  async getContacts(customerId: string): Promise<Record<string, unknown>[]> {
    const { data } = await apiClient.get<Record<string, unknown>[]>(`/customers/${customerId}/contacts`);
    return data;
  },
  async addContact(customerId: string, payload: Record<string, unknown>): Promise<Record<string, unknown>> {
    const { data } = await apiClient.post(`/customers/${customerId}/contacts`, payload);
    return data;
  },
  async completeContact(contactId: string, outcome: string): Promise<Record<string, unknown>> {
    const { data } = await apiClient.post(`/customers/contacts/${contactId}/complete`, null, { params: { outcome } });
    return data;
  },
  async getCreditReviews(customerId: string): Promise<Record<string, unknown>[]> {
    const { data } = await apiClient.get<Record<string, unknown>[]>(`/customers/${customerId}/credit-reviews`);
    return data;
  },
  async addCreditReview(customerId: string, payload: Record<string, unknown>): Promise<Record<string, unknown>> {
    const { data } = await apiClient.post(`/customers/${customerId}/credit-reviews`, payload);
    return data;
  },
  async decideCreditReview(reviewId: string, decision: string): Promise<Record<string, unknown>> {
    const { data } = await apiClient.post(`/customers/credit-reviews/${reviewId}/decide`, null, { params: { decision } });
    return data;
  },
  async setCreditStatus(customerId: string, status: string, reason: string): Promise<Record<string, unknown>> {
    const { data } = await apiClient.post(`/customers/${customerId}/credit-status`, { status, reason });
    return data;
  },
};

export interface AccountingPeriod {
  id: string;
  periodCode: string;
  startDateUtc: string;
  endDateUtc: string;
  isClosed: boolean;
  closedAtUtc: string | null;
  closedBy: string | null;
  notes: string;
}

export interface ArAgingReport {
  asOfUtc: string;
  totalOutstandingVnd: number;
  totalOverdueVnd: number;
  customerCount: number;
  buckets: { bucket: string; amountVnd: number; invoiceCount: number }[];
  customers: { customerId: string; customerName: string; outstandingVnd: number; overdueVnd: number; maxOverdueDays: number; creditStatus: string }[];
}

export const accountingService = {
  async getPeriods(): Promise<AccountingPeriod[]> {
    const { data } = await apiClient.get<AccountingPeriod[]>('/accounting/periods');
    return data;
  },
  async ensurePeriod(periodCode: string): Promise<AccountingPeriod> {
    const { data } = await apiClient.post<AccountingPeriod>('/accounting/periods/ensure', { periodCode, notes: '' });
    return data;
  },
  async closePeriod(periodCode: string, notes: string): Promise<AccountingPeriod> {
    const { data } = await apiClient.post<AccountingPeriod>('/accounting/periods/close', { periodCode, notes });
    return data;
  },
  async getArAging(asOf?: string): Promise<ArAgingReport> {
    const { data } = await apiClient.get<ArAgingReport>('/accounting/ar-aging', { params: asOf ? { asOf } : {} });
    return data;
  },
  async getJournal(periodCode: string): Promise<Record<string, unknown>[]> {
    const { data } = await apiClient.get<Record<string, unknown>[]>('/accounting/journal', { params: { periodCode } });
    return data;
  },
  async postJournal(payload: { periodCode: string; description: string; debitAccount: string; creditAccount: string; amount: number }): Promise<Record<string, unknown>> {
    const { data } = await apiClient.post('/accounting/journal', null, { params: payload });
    return data;
  },
};

export interface HrDashboard {
  totalDrivers: number;
  expiringDocuments: number;
  expiredDocuments: number;
  pendingLeaves: number;
  pendingSwaps: number;
  draftPayrolls: number;
  openViolations: number;
}

export const hrService = {
  async getDashboard(): Promise<HrDashboard> {
    const { data } = await apiClient.get<HrDashboard>('/hr/dashboard');
    return data;
  },
  async getExpiringDocuments(withinDays = 30): Promise<Record<string, unknown>[]> {
    const { data } = await apiClient.get<Record<string, unknown>[]>('/hr/documents/expiring', { params: { withinDays } });
    return data;
  },
  async getContracts(driverId?: string): Promise<Record<string, unknown>[]> {
    const { data } = await apiClient.get<Record<string, unknown>[]>('/hr/contracts', { params: driverId ? { driverId } : {} });
    return data;
  },
  async createContract(payload: Record<string, unknown>): Promise<Record<string, unknown>> {
    const { data } = await apiClient.post('/hr/contracts', payload);
    return data;
  },
  async getDocuments(driverId?: string): Promise<Record<string, unknown>[]> {
    const { data } = await apiClient.get<Record<string, unknown>[]>('/hr/documents', { params: driverId ? { driverId } : {} });
    return data;
  },
  async addDocument(payload: Record<string, unknown>): Promise<Record<string, unknown>> {
    const { data } = await apiClient.post('/hr/documents', payload);
    return data;
  },
  async getLeaves(driverId?: string, status?: string): Promise<Record<string, unknown>[]> {
    const { data } = await apiClient.get<Record<string, unknown>[]>('/hr/leaves', { params: { ...(driverId ? { driverId } : {}), ...(status ? { status } : {}) } });
    return data;
  },
  async createLeave(payload: Record<string, unknown>): Promise<Record<string, unknown>> {
    const { data } = await apiClient.post('/hr/leaves', payload);
    return data;
  },
  async decideLeave(id: string, decision: string): Promise<Record<string, unknown>> {
    const { data } = await apiClient.post(`/hr/leaves/${id}/decide`, null, { params: { decision } });
    return data;
  },
  async getSwaps(): Promise<Record<string, unknown>[]> {
    const { data } = await apiClient.get<Record<string, unknown>[]>('/hr/shift-swaps');
    return data;
  },
  async createSwap(payload: Record<string, unknown>): Promise<Record<string, unknown>> {
    const { data } = await apiClient.post('/hr/shift-swaps', payload);
    return data;
  },
  async decideSwap(id: string, decision: string): Promise<Record<string, unknown>> {
    const { data } = await apiClient.post(`/hr/shift-swaps/${id}/decide`, null, { params: { decision } });
    return data;
  },
  async approvePayroll(id: string): Promise<Record<string, unknown>> {
    const { data } = await apiClient.post(`/hr/payrolls/${id}/approve`);
    return data;
  },
};