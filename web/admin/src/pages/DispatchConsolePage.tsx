import React, { useEffect, useMemo, useState } from 'react';
import {
  PageHeader,
  Button,
  Badge,
  ScoreMeter,
  MapPanel,
  VDBusMap,
  EmptyState,
  IconRefresh,
  IconTruck,
  IconMapPin,
  useToast,
} from '@vdbus/design-system';
import {
  dispatchService,
  ordersService,
  telematicsService,
  type DispatchRecommendation,
  type VehicleRecommendationItem,
  type Telemetry,
} from '../services/apiService';
import { formatDateTimeVi, formatNumberVi, formatVnd, formatWeightTons } from '../utils/vnFormat';
import './DispatchConsolePage.scss';
import '../styles/Page.scss';

interface PendingOrderItem {
  id: string;
  orderCode: string;
  customerName: string;
  pickupAddress: string;
  deliveryAddress: string;
  totalWeightKg: number;
  totalVolumeCbm: number;
  pickupWindowStartUtc: string;
  pickupWindow: string;
  deliveryWindow: string;
  freightAmountVnd: number;
  pickupLat: number;
  pickupLng: number;
  deliveryLat: number;
  deliveryLng: number;
  urgency: 'urgent' | 'soon' | 'normal';
}

function classifyUrgency(pickupIso: string): 'urgent' | 'soon' | 'normal' {
  const diffHours = (new Date(pickupIso).getTime() - Date.now()) / 3600000;
  if (Number.isNaN(diffHours) || diffHours <= 4) return 'urgent';
  if (diffHours <= 24) return 'soon';
  return 'normal';
}

export const DispatchConsolePage: React.FC = () => {
  const { addToast } = useToast();

  const [pendingOrders, setPendingOrders] = useState<PendingOrderItem[]>([]);
  const [selectedOrderId, setSelectedOrderId] = useState<string>('');
  const [recommendations, setRecommendations] = useState<VehicleRecommendationItem[]>([]);
  const [selectedRecId, setSelectedRecId] = useState<string>('');
  const [fleetTelemetry, setFleetTelemetry] = useState<Telemetry[]>([]);
  const [layerShowVehicles, setLayerShowVehicles] = useState(true);
  const [layerShowRoute, setLayerShowRoute] = useState(true);
  const [isLoadingRecs, setIsLoadingRecs] = useState(false);
  const [isLoadingOrders, setIsLoadingOrders] = useState(true);
  const [isAssigning, setIsAssigning] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const selectedOrder = useMemo(
    () => pendingOrders.find((o) => o.id === selectedOrderId) ?? null,
    [pendingOrders, selectedOrderId]
  );

  const loadOrders = async () => {
    setIsLoadingOrders(true);
    setLoadError(null);
    try {
      const [raw, telem] = await Promise.all([
        ordersService.getOrders(),
        telematicsService.getFleetLiveLocations().catch(() => []),
      ]);
      setFleetTelemetry(telem ?? []);

      const assignableStatuses = new Set(['Draft', 'PendingDispatch', '1', '2']);
      const filtered = (raw as any[]).filter((r) => assignableStatuses.has(String(r.status ?? r.Status ?? 'PendingDispatch')));
      const source = filtered.length > 0 ? filtered : (raw as any[]).slice(0, 15);

      const mapped: PendingOrderItem[] = source.map((o: any) => {
        const pickupIso = o.pickupWindowStartUtc ?? o.createdAtUtc ?? new Date().toISOString();
        const deliveryIso = o.deliveryWindowEndUtc ?? o.deliveryWindowStartUtc ?? new Date().toISOString();
        return {
          id: o.id,
          orderCode: o.orderCode ?? '',
          customerName: o.customer?.name ?? o.customerName ?? 'Khách hàng B2B',
          pickupAddress: o.pickupAddress ?? '',
          deliveryAddress: o.deliveryAddress ?? '',
          totalWeightKg: Number(o.totalWeightKg ?? 0),
          totalVolumeCbm: Number(o.totalVolumeCbm ?? 0),
          pickupWindowStartUtc: pickupIso,
          pickupWindow: formatDateTimeVi(pickupIso),
          deliveryWindow: formatDateTimeVi(deliveryIso),
          freightAmountVnd: Number(o.freightAmountVnd ?? 0),
          pickupLat: Number(o.pickupLat || 16.0752),
          pickupLng: Number(o.pickupLng || 108.1524),
          deliveryLat: Number(o.deliveryLat || 15.8801),
          deliveryLng: Number(o.deliveryLng || 108.338),
          urgency: classifyUrgency(pickupIso),
        };
      });

      setPendingOrders(mapped);
      if (mapped.length > 0) setSelectedOrderId(mapped[0].id);
    } catch (err: any) {
      setLoadError(err?.response?.data?.message || 'Không thể tải danh sách đơn chờ điều phối.');
    } finally {
      setIsLoadingOrders(false);
    }
  };

  useEffect(() => {
    void loadOrders();
  }, []);

  const fetchRecommendations = async (orderId: string) => {
    setIsLoadingRecs(true);
    try {
      const res: DispatchRecommendation = await dispatchService.getRecommendations(orderId);
      const list = res?.recommendedVehicles ?? [];
      setRecommendations(list);
      const firstValid = list.find((v) => !v.isOverweight);
      setSelectedRecId(firstValid?.vehicleId ?? list[0]?.vehicleId ?? '');
    } catch {
      setRecommendations([]);
      setSelectedRecId('');
    } finally {
      setIsLoadingRecs(false);
    }
  };

  useEffect(() => {
    if (selectedOrderId) void fetchRecommendations(selectedOrderId);
  }, [selectedOrderId]);

  const selectedRec = useMemo(
    () => recommendations.find((r) => r.vehicleId === selectedRecId) ?? recommendations[0] ?? null,
    [recommendations, selectedRecId]
  );

  const handleAssignSelected = async () => {
    if (!selectedOrder || !selectedRec) return;
    setIsAssigning(true);
    try {
      await dispatchService.assignVehicleAndDriver({
        orderId: selectedOrder.id,
        vehicleId: selectedRec.vehicleId,
        driverId: selectedRec.driverId ?? '',
      });
      addToast(`Đã gán xe ${selectedRec.licensePlate} (${selectedRec.driverName}) cho đơn ${selectedOrder.orderCode}.`, 'success');
      const remaining = pendingOrders.filter((o) => o.id !== selectedOrder.id);
      setPendingOrders(remaining);
      setSelectedOrderId(remaining[0]?.id ?? '');
      setRecommendations([]);
    } catch (err: any) {
      addToast(err?.response?.data?.message || 'Không thể gán xe cho đơn hàng này.', 'error');
    } finally {
      setIsAssigning(false);
    }
  };

  const mapMarkers = useMemo(() => {
    const out: any[] = [];
    if (selectedOrder) {
      out.push(
        { id: 'pickup', lat: selectedOrder.pickupLat, lng: selectedOrder.pickupLng, title: 'Điểm lấy hàng', subtitle: selectedOrder.pickupAddress, status: 'Pickup' },
        { id: 'delivery', lat: selectedOrder.deliveryLat, lng: selectedOrder.deliveryLng, title: 'Điểm giao hàng', subtitle: selectedOrder.deliveryAddress, status: 'Delivery' }
      );
    }
    if (layerShowVehicles) {
      for (const v of fleetTelemetry) {
        out.push({
          id: `veh-${v.vehicleId}`,
          lat: v.latitude,
          lng: v.longitude,
          title: `${v.licensePlate} (${Math.round(v.speedKmh ?? 0)} km/h)`,
          subtitle: v.speedKmh > 3 ? 'Đang chạy trên tuyến' : 'Đang dừng / Sẵn sàng',
          status: v.speedKmh > 3 ? 'Moving' : 'Stopped',
        });
      }
    }
    return out;
  }, [selectedOrder, fleetTelemetry, layerShowVehicles]);

  return (
    <div className="vdbus-page">
      <PageHeader
        title="Điều phối &amp; Bản đồ 3 cột"
        subtitle="Chọn đơn chờ bên trái, quan sát xe theo thời gian thực ở giữa và gán xe phù hợp nhất bên phải"
        breadcrumbs={[{ label: 'Vận hành' }, { label: 'Điều phối' }]}
        actions={
          <Button variant="outline" size="sm" onClick={() => { void loadOrders(); if (selectedOrderId) void fetchRecommendations(selectedOrderId); }}>
            <IconRefresh size={14} /> Làm mới
          </Button>
        }
      />

      <div className="vdbus-dispatch-3col">
        {/* Cột trái: Danh sách đơn chờ điều xe kèm nhãn mức gấp */}
        <div className="vdbus-panel vdbus-dispatch__queue">
          <div className="vdbus-dispatch__queue-header">
            <strong className="vdbus-dispatch__queue-title">Đơn chờ điều xe ({pendingOrders.length})</strong>
            <Badge variant="warning">Cần gán xe</Badge>
          </div>
          <div className="vdbus-dispatch__queue-list">
            {isLoadingOrders ? (
              <EmptyState title="Đang tải đơn..." description="" />
            ) : loadError ? (
              <EmptyState title="Lỗi tải dữ liệu" description={loadError} />
            ) : pendingOrders.length === 0 ? (
              <EmptyState title="Không còn đơn chờ" description="Tất cả đơn đã được điều phối." />
            ) : (
              pendingOrders.map((order) => (
                <div
                  key={order.id}
                  className={`vdbus-dispatch__order ${order.id === selectedOrderId ? 'vdbus-dispatch__order--selected' : ''}`}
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
                    <Badge variant={order.urgency === 'urgent' ? 'error' : order.urgency === 'soon' ? 'warning' : 'neutral'}>
                      {order.urgency === 'urgent' ? 'Gấp' : order.urgency === 'soon' ? 'Trong ngày' : 'Tiêu chuẩn'}
                    </Badge>
                  </div>
                  <div className="vdbus-dispatch__order-customer">{order.customerName}</div>
                  <div className="vdbus-dispatch__order-route">
                    <IconMapPin size={12} />
                    <span>{order.pickupAddress.split(',')[0]} → {order.deliveryAddress.split(',')[0]}</span>
                  </div>
                  <div className="vdbus-dispatch__order-window">
                    {formatWeightTons(order.totalWeightKg)} · Lấy: {order.pickupWindow}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Cột giữa: Bản đồ ghim xe đổi màu + đường đi nét đứt + bật/tắt lớp bản đồ */}
        <div className="vdbus-panel" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
            <strong style={{ fontSize: 'var(--vdbus-font-size-sm)' }}>Bản đồ điều phối trực quan</strong>
            <div style={{ display: 'flex', gap: 6 }}>
              <Button variant={layerShowVehicles ? 'secondary' : 'outline'} size="sm" onClick={() => setLayerShowVehicles((v) => !v)}>
                Lớp đội xe ({fleetTelemetry.length})
              </Button>
              <Button variant={layerShowRoute ? 'secondary' : 'outline'} size="sm" onClick={() => setLayerShowRoute((v) => !v)}>
                Tuyến nét đứt
              </Button>
            </div>
          </div>
          <MapPanel title={selectedOrder ? `Tuyến ${selectedOrder.orderCode}` : 'Toàn cảnh đội xe'} height={520}>
            <VDBusMap
              center={selectedOrder ? [(selectedOrder.pickupLat + selectedOrder.deliveryLat) / 2, (selectedOrder.pickupLng + selectedOrder.deliveryLng) / 2] : [16.074, 108.182]}
              zoom={9}
              height={520}
              markers={mapMarkers}
              polylines={
                selectedOrder && layerShowRoute
                  ? [{
                      id: 'dispatch-route',
                      points: [[selectedOrder.pickupLat, selectedOrder.pickupLng], [selectedOrder.deliveryLat, selectedOrder.deliveryLng]],
                      color: 'var(--vdbus-color-primary)',
                      weight: 4,
                      dashArray: '8 6',
                    }]
                  : []
              }
            />
          </MapPanel>
        </div>

        {/* Cột phải: Chi tiết đơn + Xe gợi ý % khớp + Lộ trình điểm dừng + Nút xanh chính */}
        <div className="vdbus-panel" style={{ display: 'flex', flexDirection: 'column', gap: 12, overflowY: 'auto' }}>
          {selectedOrder ? (
            <>
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <strong>{selectedOrder.orderCode}</strong>
                  <strong>{formatVnd(selectedOrder.freightAmountVnd)}</strong>
                </div>
                <div className="vdbus-cell__sub" style={{ marginTop: 4 }}>{selectedOrder.customerName}</div>
                <div style={{ marginTop: 8, fontSize: 'var(--vdbus-font-size-xs)' }}>
                  <div><strong>Điểm 1 (Lấy hàng):</strong> {selectedOrder.pickupAddress} ({selectedOrder.pickupWindow})</div>
                  <div style={{ marginTop: 4 }}><strong>Điểm 2 (Giao hàng):</strong> {selectedOrder.deliveryAddress} ({selectedOrder.deliveryWindow})</div>
                  <div style={{ marginTop: 4 }}><strong>Tải trọng:</strong> {formatWeightTons(selectedOrder.totalWeightKg)} · {formatNumberVi(selectedOrder.totalVolumeCbm, 1)} m³</div>
                </div>
              </div>

              <div style={{ borderTop: '1px solid var(--vdbus-color-border-subtle)', paddingTop: 10, flex: 1 }}>
                <strong style={{ fontSize: 'var(--vdbus-font-size-sm)' }}>Xe gợi ý (% khớp tải trọng &amp; khoảng cách)</strong>
                <div className="vdbus-form-stack" style={{ marginTop: 8 }}>
                  {isLoadingRecs ? (
                    <EmptyState title="Đang tính điểm ghép xe..." description="" />
                  ) : recommendations.length === 0 ? (
                    <EmptyState title="Không có xe phù hợp" description="Kiểm tra lại tải trọng hoặc trạng thái xe." />
                  ) : (
                    recommendations.map((rec, idx) => {
                      const isOverloaded = rec.isOverweight || rec.totalScore < 40;
                      const isSelected = (selectedRec?.vehicleId ?? '') === rec.vehicleId;
                      return (
                        <div
                          key={rec.vehicleId}
                          onClick={() => !isOverloaded && setSelectedRecId(rec.vehicleId)}
                          style={{
                            padding: 10,
                            borderRadius: 'var(--vdbus-radius-base)',
                            border: `1px solid ${isSelected ? 'var(--vdbus-color-primary)' : 'var(--vdbus-color-border-subtle)'}`,
                            backgroundColor: isSelected ? 'var(--vdbus-color-primary-subtle)' : 'var(--vdbus-color-bg-surface)',
                            opacity: isOverloaded ? 0.6 : 1,
                            cursor: isOverloaded ? 'not-allowed' : 'pointer',
                          }}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <div>
                              <Badge variant={idx === 0 && !isOverloaded ? 'success' : 'neutral'}>#{idx + 1}</Badge>{' '}
                              <span className="vdbus-cell__mono">{rec.licensePlate}</span>
                            </div>
                            <ScoreMeter score={rec.totalScore} label="Khớp" />
                          </div>
                          <div className="vdbus-cell__sub" style={{ marginTop: 4 }}>
                            Tài xế: <strong>{rec.driverName}</strong> · Cách {formatNumberVi(rec.distanceKm, 1)} km · Tải {formatNumberVi(rec.capacityUtilizationPercent, 0)}%
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              <Button
                variant="primary"
                size="md"
                disabled={!selectedRec || selectedRec.isOverweight || isAssigning}
                onClick={handleAssignSelected}
                style={{ width: '100%' }}
              >
                <IconTruck size={15} /> {isAssigning ? 'Đang điều phối...' : 'Gán xe và gửi tài xế'}
              </Button>
            </>
          ) : (
            <EmptyState title="Chọn đơn hàng" description="Chọn một đơn bên trái để bắt đầu điều phối." />
          )}
        </div>
      </div>
    </div>
  );
};
