import React, { useCallback, useEffect, useState } from 'react';
import {
  PageHeader,
  Button,
  Badge,
  Banner,
  Modal,
  FormField,
  Input,
  Select,
  Timeline,
  TimelineStep,
  IconArrowLeft,
  IconEdit,
  IconFileText,
  IconAlertTriangle,
  IconRefresh,
  useToast,
} from '@vdbus/design-system';
import { tripsService, hosFleetService, type HosFleetOverviewDto } from '../services/apiService';
import { safetyService } from '../services/apiService.modules';
import { apiClient } from '../services/apiClient';
import { formatDateTimeVi, formatIntVi, formatVnd, formatWeightTons } from '../utils/vnFormat';
import '../styles/Page.scss';

interface TripDetailPageProps {
  tripId: string;
  onBack: () => void;
}

const SIX_STEPS = [
  'Khởi tạo',
  'Đã gán xe',
  'Tài xế nhận lệnh',
  'Đang lấy hàng',
  'Đang vận chuyển',
  'Đã giao (POD)',
];

const ORDER_STATUS_TARGETS = [
  { value: '4', label: 'Tài xế đã nhận lệnh' },
  { value: '5', label: 'Đang đến kho lấy hàng' },
  { value: '6', label: 'Đang bốc hàng' },
  { value: '7', label: 'Đang vận chuyển giao hàng' },
  { value: '8', label: 'Đã giao hàng (có POD)' },
  { value: '9', label: 'Giao hàng một phần' },
  { value: '11', label: 'Hủy chuyến' },
];

export const TripDetailPage: React.FC<TripDetailPageProps> = ({ tripId, onBack }) => {
  const { addToast } = useToast();
  const [trip, setTrip] = useState<any | null>(null);
  const [hos, setHos] = useState<HosFleetOverviewDto | null>(null);
  const [gpsLogs, setGpsLogs] = useState<any[]>([]);
  const [expenses, setExpenses] = useState<any[]>([]);
  const [chatMessages, setChatMessages] = useState<any[]>([]);
  const [chatText, setChatText] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [statusModalOpen, setStatusModalOpen] = useState(false);
  const [targetStatus, setTargetStatus] = useState('7');
  const [statusReason, setStatusReason] = useState('');
  const [incidentOpen, setIncidentOpen] = useState(false);
  const [incidentDesc, setIncidentDesc] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const loadDetail = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const { data } = await apiClient.get(`/trips/${tripId}`);
      setTrip(data);
      const [hosOverview, pings, expList, chatList] = await Promise.all([
        hosFleetService.getFleetOverview().catch(() => []),
        apiClient.get(`/telematics/vehicle/${data.vehicleId}/history`, { params: { take: 15 } }).then((r) => r.data).catch(() => []),
        apiClient.get('/transops/trip-expenses', { params: { tripId } }).then((r) => r.data).catch(() => []),
        apiClient.get(`/transops/chat/${tripId}`).then((r) => r.data).catch(() => []),
      ]);
      const matchedHos = hosOverview.find((h) => h.driverId === data.driverId) ?? null;
      setHos(matchedHos);
      setGpsLogs(Array.isArray(pings) ? pings : []);
      setExpenses(Array.isArray(expList) ? expList : []);
      setChatMessages(Array.isArray(chatList) ? chatList : []);
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Không tải được chi tiết chuyến xe.');
    } finally {
      setIsLoading(false);
    }
  }, [tripId]);

  useEffect(() => {
    void loadDetail();
  }, [loadDetail]);

  const activeStepIdx = (() => {
    if (!trip) return 0;
    const st = String(trip.status);
    if (st === 'Completed' || st === '3') return 5;
    if (st === 'InProgress' || st === '2') {
      const hasPickupArrived = (trip.stops ?? []).some((s: any) => s.actualArrivalUtc);
      return hasPickupArrived ? 4 : 3;
    }
    return trip.driverId ? 1 : 0;
  })();

  const handleAdvanceStatus = async () => {
    if (!trip) return;
    setIsSaving(true);
    try {
      await tripsService.advanceStatus(trip.id, Number(targetStatus), statusReason.trim() || 'Cập nhật từ trang Chi tiết chuyến', trip.version);
      addToast('Đã cập nhật trạng thái chuyến xe.', 'success');
      setStatusModalOpen(false);
      await loadDetail();
    } catch (err: any) {
      addToast(err?.response?.data?.message || 'Không thể cập nhật trạng thái.', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleReportIncident = async () => {
    if (!trip || !incidentDesc.trim()) {
      addToast('Vui lòng mô tả sự cố.', 'error');
      return;
    }
    setIsSaving(true);
    try {
      await safetyService.createAlert({
        category: 'TripIncident',
        severity: 3,
        tripId: trip.id,
        vehicleId: trip.vehicleId,
        licensePlate: trip.vehicle?.licensePlate || '',
        driverId: trip.driverId,
        driverName: trip.driver?.fullName || '',
        title: `Sự cố chuyến ${trip.tripCode}`,
        message: incidentDesc.trim(),
        occurredAtUtc: new Date().toISOString(),
        requiresDispatch: true,
      });
      addToast('Đã ghi nhận sự cố & gửi cảnh báo điều phối.', 'success');
      setIncidentOpen(false);
      setIncidentDesc('');
    } catch (err: any) {
      addToast(err?.response?.data?.message || 'Không thể báo sự cố.', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <div className="vdbus-page">
        <PageHeader title="Chi tiết Chuyến xe" subtitle="Đang tải dữ liệu hành trình..." />
      </div>
    );
  }

  if (error || !trip) {
    return (
      <div className="vdbus-page">
        <PageHeader
          title="Chi tiết Chuyến xe"
          actions={<Button variant="outline" size="sm" onClick={onBack}><IconArrowLeft size={14} /> Quay lại danh sách</Button>}
        />
        <Banner variant="error" title="Lỗi tải chuyến">{error || 'Không tìm thấy chuyến xe'}</Banner>
      </div>
    );
  }

  const orders: any[] = trip.orders ?? [];
  const totalWeightKg = orders.reduce((s, o) => s + (o.totalWeightKg ?? 0), 0);
  const totalRevenue = orders.reduce((s, o) => s + (o.freightAmountVnd ?? 0), 0);
  const plannedDistanceKm = Number(trip.totalDistanceKm || 120);
  const estimatedFuel = Math.round(plannedDistanceKm * ((trip.vehicle?.fuelConsumptionLitrePer100Km ?? 18) / 100) * 21500);
  const actualFuel = Number(trip.fuelCostVnd || Math.round(estimatedFuel * 1.03));
  const estimatedToll = Math.round(plannedDistanceKm * 1800);
  const actualToll = Number(trip.tollCostVnd || estimatedToll);
  const estimatedLabor = Math.round(plannedDistanceKm * 3200);
  const actualLabor = Number(trip.driverAllowanceVnd || estimatedLabor);

  const costRows = [
    { item: 'Nhiên liệu (Dầu DO)', budget: estimatedFuel, actual: actualFuel },
    { item: 'Phí cầu đường VETC / BOT', budget: estimatedToll, actual: actualToll },
    { item: 'Công tài xế & Phụ cấp chuyến', budget: estimatedLabor, actual: actualLabor },
  ];

  const stopTimeline: TimelineStep[] = (trip.stops ?? [])
    .slice()
    .sort((a: any, b: any) => a.stopOrder - b.stopOrder)
    .map((s: any) => ({
      title: `Điểm #${s.stopOrder} (${s.stopType === 'Pickup' ? 'Lấy hàng' : s.stopType === 'Delivery' ? 'Giao hàng' : 'Trạm'}) — ${s.address}`,
      description: `${s.actualArrivalUtc ? `Đã đến: ${formatDateTimeVi(s.actualArrivalUtc)}` : `Dự kiến: ${formatDateTimeVi(s.scheduledArrivalUtc)}`} ${s.notes ? `• ${s.notes}` : ''}`,
      status: s.actualArrivalUtc ? 'completed' : 'upcoming',
    }));

  return (
    <div className="vdbus-page">
      <PageHeader
        title={`Chi tiết chuyến ${trip.tripCode}`}
        subtitle={`Xe ${trip.vehicle?.licensePlate || '—'} · Tài xế ${trip.driver?.fullName || '—'} · Tạo lúc ${formatDateTimeVi(trip.createdAtUtc)}`}
        breadcrumbs={[
          { label: 'Vận hành' },
          { label: 'Chuyến xe' },
          { label: trip.tripCode },
        ]}
        badge={
          <Badge variant={trip.status === 'Completed' ? 'success' : trip.status === 'InProgress' ? 'info' : 'warning'}>
            {String(trip.status)}
          </Badge>
        }
        actions={
          <div className="vdbus-toolbar__actions">
            <Button variant="outline" size="sm" onClick={onBack}>
              <IconArrowLeft size={14} /> Danh sách
            </Button>
            <Button variant="outline" size="sm" onClick={() => window.print()}>
              <IconFileText size={14} /> In phiếu điều xe
            </Button>
            <Button variant="outline" size="sm" onClick={() => setIncidentOpen(true)}>
              <IconAlertTriangle size={14} /> Báo sự cố
            </Button>
            <Button variant="primary" size="sm" onClick={() => setStatusModalOpen(true)}>
              <IconEdit size={14} /> Cập nhật trạng thái
            </Button>
          </div>
        }
      />

      {/* Thanh tiến trình 6 bước */}
      <div className="vdbus-panel">
        <div className="vdbus-stepper-6">
          {SIX_STEPS.map((label, idx) => {
            const done = idx < activeStepIdx;
            const current = idx === activeStepIdx;
            return (
              <div
                key={label}
                style={{
                  padding: 'var(--vdbus-space-2) var(--vdbus-space-3)',
                  borderRadius: 'var(--vdbus-radius-base)',
                  border: `1px solid ${current ? 'var(--vdbus-color-primary)' : done ? 'var(--vdbus-color-success-border)' : 'var(--vdbus-color-border-subtle)'}`,
                  backgroundColor: current
                    ? 'var(--vdbus-color-primary-subtle)'
                    : done
                      ? 'var(--vdbus-color-success-bg)'
                      : 'var(--vdbus-color-bg-subtle)',
                  fontSize: 'var(--vdbus-font-size-xs)',
                  fontWeight: current || done ? 600 : 400,
                }}
              >
                <div>Bước {idx + 1}/6</div>
                <div>{label}</div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Cột chính + Cột phụ */}
      <div className="vdbus-grid-2">
        <div className="vdbus-form-stack">
          <div className="vdbus-panel">
            <div className="vdbus-panel__header">
              <div>
                <h3 className="vdbus-panel__title">Nhật ký hành trình &amp; Tín hiệu GPS</h3>
                <div className="vdbus-panel__subtitle">Điểm dừng theo kế hoạch, giờ thực tế và ghi chú tài xế</div>
              </div>
              <Button variant="ghost" size="sm" onClick={loadDetail}><IconRefresh size={14} /></Button>
            </div>
            <Timeline steps={stopTimeline} />
            {gpsLogs.length > 0 && (
              <div style={{ marginTop: 14, borderTop: '1px solid var(--vdbus-color-border-subtle)', paddingTop: 10 }}>
                <strong style={{ fontSize: 'var(--vdbus-font-size-xs)' }}>Lịch sử GPS gần nhất ({gpsLogs.length} điểm)</strong>
                {gpsLogs.slice(0, 5).map((g: any, i: number) => (
                  <div key={i} className="vdbus-cell__sub" style={{ marginTop: 4 }}>
                    {formatDateTimeVi(g.timestampUtc || g.recordedAtUtc)} — ({Number(g.latitude).toFixed(4)}, {Number(g.longitude).toFixed(4)}) · {Math.round(g.speedKmh ?? 0)} km/h
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="vdbus-panel">
            <div className="vdbus-panel__header">
              <div>
                <h3 className="vdbus-panel__title">Chi phí dự toán so với thực tế</h3>
                <div className="vdbus-panel__subtitle">Tổng doanh thu đơn: {formatVnd(totalRevenue)}</div>
              </div>
            </div>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 'var(--vdbus-font-size-sm)' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--vdbus-color-border-subtle)', textAlign: 'left', fontSize: 'var(--vdbus-font-size-2xs)', textTransform: 'uppercase' }}>
                  <th style={{ padding: '8px 4px' }}>Hạng mục</th>
                  <th style={{ padding: '8px 4px', textAlign: 'right' }}>Dự toán</th>
                  <th style={{ padding: '8px 4px', textAlign: 'right' }}>Thực tế</th>
                  <th style={{ padding: '8px 4px', textAlign: 'right' }}>Độ lệch</th>
                </tr>
              </thead>
              <tbody>
                {costRows.map((c) => {
                  const diff = c.actual - c.budget;
                  const diffPct = c.budget > 0 ? Math.round((diff / c.budget) * 100) : 0;
                  return (
                    <tr key={c.item} style={{ borderBottom: '1px solid var(--vdbus-color-border-subtle)' }}>
                      <td style={{ padding: '8px 4px' }}>{c.item}</td>
                      <td style={{ padding: '8px 4px', textAlign: 'right' }}>{formatVnd(c.budget)}</td>
                      <td style={{ padding: '8px 4px', textAlign: 'right', fontWeight: 600 }}>{formatVnd(c.actual)}</td>
                      <td style={{ padding: '8px 4px', textAlign: 'right', color: diff > 0 ? 'var(--vdbus-color-error-text)' : 'var(--vdbus-color-success-text)' }}>
                        {diff > 0 ? '+' : ''}{formatVnd(diff)} ({diffPct > 0 ? '+' : ''}{diffPct}%)
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        <div className="vdbus-form-stack">
          <div className="vdbus-panel">
            <h3 className="vdbus-panel__title">Tài xế &amp; Giờ lái an toàn (HOS)</h3>
            <div style={{ marginTop: 10, fontSize: 'var(--vdbus-font-size-sm)' }}>
              <div><strong>Tài xế:</strong> {trip.driver?.fullName || 'Chưa phân công'}</div>
              <div><strong>SĐT:</strong> {trip.driver?.phoneNumber || '—'} · <strong>GPLX:</strong> {trip.driver?.licenseNumber || '—'}</div>
              <div><strong>Biển số:</strong> {trip.vehicle?.licensePlate || '—'} ({trip.vehicle?.makeModel || 'Xe tải'})</div>
              {hos ? (
                <div style={{ marginTop: 8 }}>
                  <Badge variant={hos.alertLevel > 1 ? 'warning' : 'success'}>
                    Còn lại hôm nay: {formatIntVi(hos.remainingDailyMinutes)} phút
                  </Badge>
                </div>
              ) : (
                <div className="vdbus-cell__sub" style={{ marginTop: 6 }}>Định mức HOS: tối đa 4 giờ liên tục / 10 giờ ngày.</div>
              )}
            </div>
          </div>

          <div className="vdbus-panel">
            <h3 className="vdbus-panel__title">Thông tin hàng hóa ({orders.length} đơn)</h3>
            <div style={{ marginTop: 8, fontSize: 'var(--vdbus-font-size-sm)' }}>
              <div><strong>Tổng khối lượng:</strong> {formatWeightTons(totalWeightKg)} · <strong>Quãng đường:</strong> {formatIntVi(plannedDistanceKm)} km</div>
              {orders.map((o) => (
                <div key={o.id} style={{ padding: '8px 0', borderBottom: '1px solid var(--vdbus-color-border-subtle)' }}>
                  <div><span className="vdbus-cell__mono">{o.orderCode}</span> — {o.customer?.name || 'Khách hàng B2B'}</div>
                  <div className="vdbus-cell__sub">{o.pickupAddress} → {o.deliveryAddress}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="vdbus-panel">
            <h3 className="vdbus-panel__title">Chứng từ &amp; Biên bản (POD)</h3>
            <div style={{ marginTop: 8, fontSize: 'var(--vdbus-font-size-sm)' }}>
              {orders.some((o) => o.podRecord) ? (
                orders
                  .filter((o) => o.podRecord)
                  .map((o) => (
                    <div key={o.id}>
                      <strong>ePOD đơn {o.orderCode}:</strong> Người nhận {o.podRecord.recipientName} — Hash{' '}
                      <span className="vdbus-cell__mono">{o.podRecord.hashSha256?.slice(0, 16)}...</span>
                    </div>
                  ))
              ) : (
                <div className="vdbus-cell__sub">Chưa có biên bản ePOD ký nhận. Có thể in Lệnh điều xe bằng nút "In phiếu điều xe" ở góc trên.</div>
              )}
            </div>
          </div>

          {/* Phiếu chi chuyến & Duyệt / Khóa */}
          <div className="vdbus-panel">
            <h3 className="vdbus-panel__title">Phiếu chi từ tài xế ({expenses.length})</h3>
            <div style={{ marginTop: 8 }} className="vdbus-form-stack">
              {expenses.length === 0 ? (
                <div className="vdbus-cell__sub">Chưa có phiếu chi phát sinh trên chuyến này.</div>
              ) : (
                expenses.slice(0, 6).map((exp: any) => (
                  <div key={exp.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 'var(--vdbus-font-size-xs)', padding: '6px 0', borderBottom: '1px solid var(--vdbus-color-border-subtle)' }}>
                    <div>
                      <strong>{exp.expenseCode}</strong> ({exp.category}) · {formatVnd(exp.amountVnd)}
                      <div className="vdbus-cell__sub">{exp.description || '—'}</div>
                    </div>
                    {exp.approvalStatus === 'Pending' ? (
                      <div style={{ display: 'flex', gap: 4 }}>
                        <Button variant="primary" size="sm" onClick={async () => {
                          await apiClient.post(`/transops/trip-expenses/${exp.id}/approve`, true, { headers: { 'Content-Type': 'application/json' } });
                          addToast(`Đã duyệt phiếu ${exp.expenseCode}.`, 'success');
                          await loadDetail();
                        }}>Duyệt</Button>
                      </div>
                    ) : (
                      <Badge variant={exp.approvalStatus === 'Approved' ? 'success' : 'error'}>
                        {exp.approvalStatus === 'Approved' ? 'Đã duyệt & chốt' : 'Từ chối'}
                      </Badge>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Kênh chat hai chiều Điều phối <-> Tài xế */}
          <div className="vdbus-panel">
            <h3 className="vdbus-panel__title">Trao đổi với Tài xế (Đồng bộ App)</h3>
            <div style={{ maxHeight: 180, overflowY: 'auto', margin: '8px 0', display: 'flex', flexDirection: 'column', gap: 6 }}>
              {chatMessages.length === 0 ? (
                <div className="vdbus-cell__sub">Chưa có tin nhắn nào cho chuyến này.</div>
              ) : (
                chatMessages.map((m: any) => (
                  <div key={m.id} style={{ padding: '6px 8px', borderRadius: 6, backgroundColor: 'var(--vdbus-color-bg-subtle)', fontSize: 'var(--vdbus-font-size-xs)' }}>
                    <strong>{m.senderName || m.senderRole}:</strong> {m.message}
                    <div className="vdbus-cell__sub">{formatDateTimeVi(m.sentAtUtc)}</div>
                  </div>
                ))
              )}
            </div>
            <div style={{ display: 'flex', gap: 6 }}>
              <Input
                size="sm"
                placeholder="Nhắn tin chỉ đạo nhanh cho tài xế..."
                value={chatText}
                onChange={(e) => setChatText(e.target.value)}
              />
              <Button
                variant="primary"
                size="sm"
                onClick={async () => {
                  if (!chatText.trim()) return;
                  await apiClient.post(`/transops/chat/${tripId}`, { message: chatText.trim() });
                  setChatText('');
                  await loadDetail();
                }}
              >
                Gửi
              </Button>
            </div>
          </div>
        </div>
      </div>

      <Modal
        isOpen={statusModalOpen}
        onClose={() => setStatusModalOpen(false)}
        title={`Chuyển trạng thái chuyến ${trip.tripCode}`}
        footer={
          <>
            <Button variant="ghost" onClick={() => setStatusModalOpen(false)}>Hủy</Button>
            <Button variant="primary" onClick={handleAdvanceStatus} disabled={isSaving}>Xác nhận</Button>
          </>
        }
      >
        <div className="vdbus-form-stack">
          <FormField label="Trạng thái mới" required>
            <Select value={targetStatus} onChange={(e) => setTargetStatus(e.target.value)} options={ORDER_STATUS_TARGETS} />
          </FormField>
          <FormField label="Ghi chú chuyển trạng thái">
            <Input value={statusReason} onChange={(e) => setStatusReason(e.target.value)} placeholder="Lý do cập nhật..." />
          </FormField>
        </div>
      </Modal>

      <Modal
        isOpen={incidentOpen}
        onClose={() => setIncidentOpen(false)}
        title={`Báo sự cố chuyến ${trip.tripCode}`}
        footer={
          <>
            <Button variant="ghost" onClick={() => setIncidentOpen(false)}>Hủy</Button>
            <Button variant="primary" onClick={handleReportIncident} disabled={isSaving}>Gửi báo cáo</Button>
          </>
        }
      >
        <FormField label="Mô tả chi tiết sự cố" required>
          <Input value={incidentDesc} onChange={(e) => setIncidentDesc(e.target.value)} placeholder="Kẹt xe, sự cố kỹ thuật, hư hỏng hàng hóa..." />
        </FormField>
      </Modal>
    </div>
  );
};
