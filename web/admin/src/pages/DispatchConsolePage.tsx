import React, { useEffect, useMemo, useState } from 'react';
import {
  PageHeader,
  Button,
  Badge,
  ScoreMeter,
  SplitPane,
  MapPanel,
  VDBusMap,
  EmptyState,
  IconRefresh,
  IconTruck,
  IconMapPin,
  useToast,
} from '@vdbus/design-system';
import { useI18n } from '../i18n/i18nContext';
import {
  dispatchService,
  ordersService,
  type DispatchRecommendation,
  type VehicleRecommendationItem,
  type Order,
} from '../services/apiService';
import './DispatchConsolePage.scss';

/** Đơn hàng đang chờ điều phối - rút gọn từ Order của backend */
interface PendingOrderItem {
  id: string;
  orderCode: string;
  customerName: string;
  pickupAddress: string;
  deliveryAddress: string;
  totalWeightKg: number;
  totalVolumeCbm: number;
  pickupWindow: string;
  deliveryWindow: string;
  freightAmountVnd: number;
  pickupLat: number;
  pickupLng: number;
  deliveryLat: number;
  deliveryLng: number;
}

/**
 * Ánh xạ response `.NET` (PascalCase) sang ký tự camelCase.
 * Backend ASP.NET Core bo qua chinh sach camelCase o cac action cu the,
 * nen frontend phai tu chuan hoa ten truoc khi dung.
 */
function normalizeOrder(raw: any): Order {
  return {
    id: raw.id ?? raw.Id,
    orderCode: raw.orderCode ?? raw.OrderCode ?? '',
    customerId: raw.customerId ?? raw.CustomerId ?? '',
    customerName: raw.customerName ?? raw.CustomerName ?? raw.customer?.name ?? raw.Customer?.Name ?? '',
    pickupAddress: raw.pickupAddress ?? raw.PickupAddress ?? '',
    deliveryAddress: raw.deliveryAddress ?? raw.DeliveryAddress ?? '',
    pickupAtUtc: raw.pickupAtUtc ?? raw.PickupAtUtc ?? raw.pickupWindowStartUtc ?? raw.PickupWindowStartUtc,
    deliveryAtUtc:
      raw.deliveryAtUtc ?? raw.DeliveryAtUtc ?? raw.deliveryWindowStartUtc ?? raw.DeliveryWindowStartUtc,
    weightKg: raw.totalWeightKg ?? raw.TotalWeightKg ?? raw.weightKg ?? raw.WeightKg ?? 0,
    volumeCbm: raw.totalVolumeCbm ?? raw.TotalVolumeCbm ?? raw.volumeCbm ?? raw.VolumeCbm ?? 0,
    requiredVehicleType: raw.requiredVehicleType ?? raw.RequiredVehicleType ?? '',
    status: raw.status ?? raw.Status ?? '',
    assignedVehicleId: raw.assignedVehicleId ?? raw.AssignedVehicleId ?? null,
    assignedDriverId: raw.assignedDriverId ?? raw.AssignedDriverId ?? null,
    createdAtUtc: raw.createdAtUtc ?? raw.CreatedAtUtc ?? '',
  };
}

function formatWindow(value?: string): string {
  if (!value) return '-';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return new Intl.DateTimeFormat('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

export const DispatchConsolePage: React.FC = () => {
  const { t, formatCurrencyVnd, formatNumber } = useI18n();
  const { addToast } = useToast();

  const [pendingOrders, setPendingOrders] = useState<PendingOrderItem[]>([]);
  const [selectedOrderId, setSelectedOrderId] = useState<string>('');
  const [recommendations, setRecommendations] = useState<VehicleRecommendationItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingOrders, setIsLoadingOrders] = useState(true);
  const [isAssigning, setIsAssigning] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const selectedOrder = useMemo(
    () => pendingOrders.find((o) => o.id === selectedOrderId),
    [pendingOrders, selectedOrderId]
  );

  // -------------------------------------------------------------------------
  // Tai don hang cho tu phia backend
  // -------------------------------------------------------------------------
  useEffect(() => {
    let cancelled = false;

    const loadOrders = async () => {
      setIsLoadingOrders(true);
      setLoadError(null);
      try {
        const raw = await ordersService.getOrders();
        if (cancelled) return;

        const mapped: PendingOrderItem[] = raw.map((rawOrder) => {
          const o = normalizeOrder(rawOrder);
          return {
            id: o.id,
            orderCode: o.orderCode,
            customerName: o.customerName || t('app.noData'),
            pickupAddress: o.pickupAddress,
            deliveryAddress: o.deliveryAddress,
            totalWeightKg: o.weightKg,
            totalVolumeCbm: o.volumeCbm,
            pickupWindow: formatWindow(o.pickupAtUtc),
            deliveryWindow: formatWindow(o.deliveryAtUtc),
            freightAmountVnd: (rawOrder as any).freightAmountVnd ?? 0,
            pickupLat: (rawOrder as any).pickupLat ?? 16.0752,
            pickupLng: (rawOrder as any).pickupLng ?? 108.1524,
            deliveryLat: (rawOrder as any).deliveryLat ?? 16.064,
            deliveryLng: (rawOrder as any).deliveryLng ?? 108.2045,
          };
        });

        setPendingOrders(mapped);
        if (mapped.length > 0) {
          setSelectedOrderId(mapped[0].id);
        }
      } catch (err) {
        if (cancelled) return;
        setLoadError(
          err instanceof Error ? err.message : 'Không thể tải danh sách đơn hàng từ máy chủ.'
        );
      } finally {
        if (!cancelled) setIsLoadingOrders(false);
      }
    };

    loadOrders();
    return () => {
      cancelled = true;
    };
  }, [t]);

  // -------------------------------------------------------------------------
  // Tai khuyến nghị phương tiện cho đơn đang chọn
  // -------------------------------------------------------------------------
  const fetchRecommendations = async (orderId: string) => {
    setIsLoading(true);
    try {
      const res: DispatchRecommendation = await dispatchService.getRecommendations(orderId);
      setRecommendations(res?.recommendedVehicles ?? []);
    } catch {
      setRecommendations([]);
      addToast(t('dispatch.noRecommendation'), 'warning');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (selectedOrderId) {
      fetchRecommendations(selectedOrderId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedOrderId]);

  // -------------------------------------------------------------------------
  // Phan cong phuong tien + tai xe
  // -------------------------------------------------------------------------
  const handleAssignVehicle = async (rec: VehicleRecommendationItem) => {
    if (!selectedOrder) return;
    setIsAssigning(true);
    try {
      await dispatchService.assignVehicleAndDriver({
        orderId: selectedOrder.id,
        vehicleId: rec.vehicleId,
        driverId: rec.driverId ?? '',
      });

      addToast(
        `${t('dispatch.assignSuccess')}: ${rec.licensePlate} - ${rec.driverName}`,
        'success'
      );

      const remaining = pendingOrders.filter((o) => o.id !== selectedOrder.id);
      setPendingOrders(remaining);
      setSelectedOrderId(remaining.length > 0 ? remaining[0].id : '');
      setRecommendations([]);
    } catch (err) {
      addToast(
        err instanceof Error ? err.message : t('dispatch.assignFailed'),
        'error'
      );
    } finally {
      setIsAssigning(false);
    }
  };

  return (
    <div className="vdbus-dispatch">
      <PageHeader
        title={t('dispatch.title')}
        subtitle={t('dispatch.subtitle')}
        breadcrumbs={[
          { label: t('nav.group.operations') },
          { label: t('nav.dispatch') },
        ]}
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={() => selectedOrderId && fetchRecommendations(selectedOrderId)}
            disabled={isLoading || !selectedOrderId}
          >
            <IconRefresh size={14} /> {t('common.refresh')}
          </Button>
        }
      />

      <SplitPane
        leftWidth="400px"
        left={
          <div className="vdbus-dispatch__queue">
            <div className="vdbus-dispatch__queue-header">
              <strong className="vdbus-dispatch__queue-title">
                {t('dispatch.selectOrder')} ({pendingOrders.length})
              </strong>
              <Badge variant="warning">{t('status.pending')}</Badge>
            </div>

            <div className="vdbus-dispatch__queue-list">
              {isLoadingOrders ? (
                <div style={{ padding: '24px' }}>
                  <EmptyState title={t('app.loading')} description="" />
                </div>
              ) : loadError ? (
                <div style={{ padding: '24px' }}>
                  <EmptyState title={t('app.error')} description={loadError} />
                </div>
              ) : pendingOrders.length === 0 ? (
                <div style={{ padding: '24px' }}>
                  <EmptyState
                    title={t('dispatch.noRecommendation')}
                    description={t('dispatch.selectOrder')}
                  />
                </div>
              ) : (
                pendingOrders.map((order) => {
                  const isSelected = order.id === selectedOrderId;
                  return (
                    <div
                      key={order.id}
                      className={`vdbus-dispatch__order ${isSelected ? 'vdbus-dispatch__order--selected' : ''}`}
                      onClick={() => setSelectedOrderId(order.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setSelectedOrderId(order.id);
                        }
                      }}
                      role="button"
                      tabIndex={0}
                    >
                      <div className="vdbus-dispatch__order-top">
                        <span className="vdbus-dispatch__order-code">{order.orderCode}</span>
                        <span className="vdbus-dispatch__order-weight">
                          {formatNumber(order.totalWeightKg / 1000, 1)} t
                        </span>
                      </div>

                      <div className="vdbus-dispatch__order-customer">{order.customerName}</div>

                      <div className="vdbus-dispatch__order-route">
                        <IconMapPin size={12} />
                        <span>
                          {order.pickupAddress.split(',')[0]} &rarr;{' '}
                          {order.deliveryAddress.split(',')[0]}
                        </span>
                      </div>

                      <div className="vdbus-dispatch__order-window">
                        {order.pickupWindow}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        }
        right={
          <div className="vdbus-dispatch__detail">
            {selectedOrder ? (
              <>
                {/* Thong tin don dang chon */}
                <div className="vdbus-dispatch__summary">
                  <div className="vdbus-dispatch__summary-top">
                    <div>
                      <strong className="vdbus-dispatch__summary-title">
                        {selectedOrder.orderCode} - {selectedOrder.customerName}
                      </strong>
                    </div>
                    <span className="vdbus-dispatch__summary-freight">
                      {formatCurrencyVnd(selectedOrder.freightAmountVnd)}
                    </span>
                  </div>

                  <div className="vdbus-dispatch__summary-stats">
                    <div>
                      <strong>{t('common.weight')}:</strong>{' '}
                      {formatNumber(selectedOrder.totalWeightKg / 1000, 1)} t (
                      {formatNumber(selectedOrder.totalWeightKg)} kg)
                    </div>
                    <div>
                      <strong>{t('common.volume')}:</strong> {selectedOrder.totalVolumeCbm} m&sup3;
                    </div>
                    <div>
                      <strong>{t('orders.pickupTime')}:</strong> {selectedOrder.pickupWindow}
                    </div>
                    <div>
                      <strong>{t('orders.deliveryTime')}:</strong> {selectedOrder.deliveryWindow}
                    </div>
                  </div>

                  <div className="vdbus-dispatch__summary-addresses">
                    <div>
                      <strong>{t('orders.pickup')}:</strong> {selectedOrder.pickupAddress}
                    </div>
                    <div>
                      <strong>{t('orders.delivery')}:</strong> {selectedOrder.deliveryAddress}
                    </div>
                  </div>
                </div>

                {/* Ban do hanh trinh */}
                <MapPanel
                  title={`${t('dispatch.title')} - ${selectedOrder.orderCode}`}
                  height={260}
                  isCollapsible={true}
                  defaultExpanded={true}
                  isSimulated={false}
                >
                  <VDBusMap
                    center={[
                      (selectedOrder.pickupLat + selectedOrder.deliveryLat) / 2,
                      (selectedOrder.pickupLng + selectedOrder.deliveryLng) / 2,
                    ]}
                    zoom={10}
                    height={260}
                    markers={[
                      {
                        id: 'pickup',
                        lat: selectedOrder.pickupLat,
                        lng: selectedOrder.pickupLng,
                        title: t('orders.pickup'),
                        subtitle: selectedOrder.pickupAddress,
                        status: 'Pickup',
                      },
                      {
                        id: 'delivery',
                        lat: selectedOrder.deliveryLat,
                        lng: selectedOrder.deliveryLng,
                        title: t('orders.delivery'),
                        subtitle: selectedOrder.deliveryAddress,
                        status: 'Delivery',
                      },
                    ]}
                    polylines={[
                      {
                        id: 'route',
                        points: [
                          [selectedOrder.pickupLat, selectedOrder.pickupLng],
                          [selectedOrder.deliveryLat, selectedOrder.deliveryLng],
                        ],
                        color: 'var(--vdbus-color-primary)',
                        weight: 4,
                      },
                    ]}
                  />
                </MapPanel>

                {/* Bang xep hang phuong tien khuyen nghi */}
                <div>
                  <div className="vdbus-dispatch__ranking-header">
                    <h3 className="vdbus-dispatch__ranking-title">
                      {t('dispatch.recommendations')}
                    </h3>
                    <span className="vdbus-cell__muted">{t('dispatch.subtitle')}</span>
                  </div>

                  <div className="vdbus-dispatch__ranking-list">
                    {isLoading ? (
                      <EmptyState title={t('app.loading')} description="" />
                    ) : recommendations.length === 0 ? (
                      <EmptyState
                        title={t('dispatch.noRecommendation')}
                        description={t('dispatch.noRecommendation')}
                      />
                    ) : (
                      recommendations.map((rec, index) => {
                        const isOverloaded = rec.isOverweight || rec.totalScore < 40;
                        return (
                          <div
                            key={rec.vehicleId}
                            className={`vdbus-dispatch__vehicle ${isOverloaded ? 'vdbus-dispatch__vehicle--overloaded' : ''}`}
                          >
                            <div className="vdbus-dispatch__vehicle-top">
                              <div>
                                <div className="vdbus-dispatch__vehicle-identity">
                                  <Badge
                                    variant={index === 0 && !isOverloaded ? 'success' : 'neutral'}
                                  >
                                    #{index + 1}
                                  </Badge>
                                  <span className="vdbus-dispatch__vehicle-plate">
                                    {rec.licensePlate}
                                  </span>
                                  {rec.isBackhaulCandidate && (
                                    <Badge variant="info">{t('dispatch.backhaulCandidate')}</Badge>
                                  )}
                                  {rec.isOverweight && (
                                    <Badge variant="error">{t('dispatch.overweight')}</Badge>
                                  )}
                                </div>
                                <div className="vdbus-dispatch__vehicle-meta">
                                  {t('drivers.fullName')}: <strong>{rec.driverName}</strong> |{' '}
                                  {rec.vehicleType} | {t('dispatch.distanceKm')}:{' '}
                                  {formatNumber(rec.distanceKm, 1)} km |{' '}
                                  {t('dispatch.capacityUtilization')}:{' '}
                                  {formatNumber(rec.capacityUtilizationPercent, 1)}%
                                </div>
                              </div>

                              <div className="vdbus-dispatch__vehicle-score">
                                <ScoreMeter score={rec.totalScore} label={t('dispatch.totalScore')} />
                              </div>
                            </div>

                            {/* Chi tiet 4 thanh phan diem minh bach */}
                            <div className="vdbus-dispatch__score-grid">
                              <div>
                                <span className="vdbus-dispatch__score-label">
                                  {t('dispatch.capacityScore')} (35%)
                                </span>
                                <strong className="vdbus-dispatch__score-value">
                                  {formatNumber(rec.capacityScore, 1)}/35
                                </strong>
                              </div>
                              <div>
                                <span className="vdbus-dispatch__score-label">
                                  {t('dispatch.typeScore')} (25%)
                                </span>
                                <strong className="vdbus-dispatch__score-value">
                                  {formatNumber(rec.typeScore, 1)}/25
                                </strong>
                              </div>
                              <div>
                                <span className="vdbus-dispatch__score-label">
                                  {t('dispatch.distanceScore')} (20%)
                                </span>
                                <strong className="vdbus-dispatch__score-value">
                                  {formatNumber(rec.distanceScore, 1)}/20
                                </strong>
                              </div>
                              <div>
                                <span className="vdbus-dispatch__score-label">
                                  {t('dispatch.backhaulScore')} (20%)
                                </span>
                                <strong className="vdbus-dispatch__score-value">
                                  {formatNumber(rec.backhaulScore, 1)}/20
                                </strong>
                              </div>
                            </div>

                            {/* Ly do minh bach */}
                            {rec.breakdownReasons?.length > 0 && (
                              <div className="vdbus-dispatch__reasons">
                                {rec.breakdownReasons.map((reason, rIdx) => (
                                  <div
                                    key={rIdx}
                                    className={`vdbus-dispatch__reason ${reason.toLowerCase().includes('không') ? 'vdbus-dispatch__reason--negative' : ''}`}
                                  >
                                    <span className="vdbus-dispatch__reason__bullet">&bull;</span>
                                    <span>{reason}</span>
                                  </div>
                                ))}
                              </div>
                            )}

                            <div className="vdbus-dispatch__vehicle-actions">
                              <Button
                                variant={index === 0 && !isOverloaded ? 'primary' : 'outline'}
                                size="sm"
                                disabled={isAssigning || isOverloaded}
                                onClick={() => handleAssignVehicle(rec)}
                              >
                                <IconTruck size={14} /> {t('common.assignVehicle')}
                              </Button>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              </>
            ) : (
              <EmptyState
                title={t('dispatch.selectOrder')}
                description={t('dispatch.subtitle')}
              />
            )}
          </div>
        }
      />
    </div>
  );
};
