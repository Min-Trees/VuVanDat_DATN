import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  PageHeader,
  Button,
  Tabs,
  Badge,
  DataTable,
  Column,
  Banner,
  Modal,
  FormField,
  Input,
  IconRefresh,
  IconPlus,
  useToast,
} from '@vdbus/design-system';
import {
  fuelService,
  maintenanceService,
  vehicleDocumentsService,
  vehiclesService,
  type FuelRecordDto,
  type MaintenanceOrder,
  type VehicleDocumentDto,
  type Vehicle,
} from '../services/apiService';
import '../styles/Page.scss';

/** Ngay het han - trang thai cua ho so ve. */
type DocumentStatus = 'Valid' | 'ExpiringSoon' | 'Expired';

const extractErrorMessage = (error: unknown): string => {
  if (error && typeof error === 'object' && 'response' in error) {
    const response = (error as { response?: { data?: { message?: string } } }).response;
    if (response?.data?.message) return response.data.message;
  }
  if (error instanceof Error) return error.message;
  return 'Không tải được dữ liệu.';
};

const formatVnd = (val: number) =>
  new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(val ?? 0);

const formatDateTime = (value?: string | null) => {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
};

const formatDate = (value?: string | null) => {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(d);
};

/** Tinh so ngay con lai den khi ho so het han. */
const daysRemaining = (expiry?: string | null): number => {
  if (!expiry) return 0;
  const d = new Date(expiry);
  if (Number.isNaN(d.getTime())) return 0;
  return Math.ceil((d.getTime() - Date.now()) / (1000 * 60 * 60 * 24));
};

const documentStatus = (remaining: number): DocumentStatus => {
  if (remaining < 0) return 'Expired';
  if (remaining <= 30) return 'ExpiringSoon';
  return 'Valid';
};

/** Bien the thanh trang thai ho so. */
const DOC_STATUS_LABEL: Record<DocumentStatus, string> = {
  Valid: 'Đủ điều kiện',
  ExpiringSoon: 'Sắp hết hạn',
  Expired: 'Quá hạn',
};

const MAINTENANCE_STATUS_LABEL: Record<string, string> = {
  Scheduled: 'Đã lên lịch',
  InProgress: 'Đang thực hiện',
  Completed: 'Đã hoàn thành',
};

export const FuelMaintenancePage: React.FC = () => {
  const toast = useToast();
  const [activeTab, setActiveTab] = useState<'fuel' | 'maintenance' | 'documents'>('fuel');
  const [fuelRecords, setFuelRecords] = useState<FuelRecordDto[]>([]);
  const [maintenanceOrders, setMaintenanceOrders] = useState<MaintenanceOrder[]>([]);
  const [documents, setDocuments] = useState<VehicleDocumentDto[]>([]);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [selectedVehicleId, setSelectedVehicleId] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fuelModalOpen, setFuelModalOpen] = useState(false);
  const [fuelSaving, setFuelSaving] = useState(false);
  const [fuelForm, setFuelForm] = useState({
    vehicleId: '',
    odometerKm: '143200',
    fuelLitre: '60',
    unitPriceVnd: '20850',
    stationName: 'CHXD Petrolimex Số 12 Hòa Cầm (Đà Nẵng)',
    notes: '',
  });

  /** Tai du lieu theo tab dang xem + danh muc xe. */
  const loadData = useCallback(
    async (tab: 'fuel' | 'maintenance' | 'documents', vehicleId?: string) => {
      setLoading(true);
      setError(null);
      try {
        if (tab === 'fuel') {
          const records = await fuelService.getRecords(
            vehicleId ? { vehicleId } : undefined
          );
          setFuelRecords(records ?? []);
        } else if (tab === 'maintenance') {
          const orders = await maintenanceService.getOrders(
            vehicleId ? vehicleId : undefined
          );
          setMaintenanceOrders(orders ?? []);
        } else {
          const docs = await vehicleDocumentsService.getDocuments(
            vehicleId ? { vehicleId } : undefined
          );
          setDocuments(docs ?? []);
        }
      } catch (e) {
        setError(extractErrorMessage(e));
      } finally {
        setLoading(false);
      }
    },
    []
  );

  // Tai danh muc phuong tien.
  useEffect(() => {
    const load = async () => {
      try {
        const list = await vehiclesService.getVehicles();
        setVehicles(list);
      } catch (e) {
        setError(extractErrorMessage(e));
      }
    };
    void load();
  }, []);

  // Tai du lieu theo tab va theo xe duoc chon.
  useEffect(() => {
    void loadData(activeTab, selectedVehicleId || undefined);
  }, [activeTab, selectedVehicleId, loadData]);

  /** Ban do bien so xe de hien thi ten xe trong cac bang. */
  const vehicleById = useMemo(() => {
    const map = new Map<string, Vehicle>();
    vehicles.forEach((v) => map.set(v.id, v));
    return map;
  }, [vehicles]);

  const plateOf = (vehicleId: string) => vehicleById.get(vehicleId)?.licensePlate ?? '—';

  // ---- Fuel columns ----
  const fuelColumns: Column<FuelRecordDto>[] = [
    {
      key: 'vehiclePlate',
      header: 'Biển số',
      width: 120,
      render: (val, row) => (
        <strong className="vdbus-cell__primary">{val || plateOf(row.vehicleId)}</strong>
      ),
    },
    {
      key: 'driverName',
      header: 'Tài xế & Thời gian',
      render: (val, row) => (
        <div>
          <div>{val || '—'}</div>
          <div className="vdbus-cell__muted">{formatDateTime(row.purchasedAtUtc)}</div>
        </div>
      ),
    },
    {
      key: 'stationName',
      header: 'Trạm xăng dầu',
      render: (val) => <span className="vdbus-cell__sub">{val || '—'}</span>,
    },
    {
      key: 'fuelLitre',
      header: 'Lít',
      isNumeric: true,
      width: 90,
      render: (val) => <strong>{Number(val).toLocaleString('vi-VN')} L</strong>,
    },
    {
      key: 'totalAmountVnd',
      header: 'Thành tiền',
      isNumeric: true,
      width: 130,
      render: (val) => <strong>{formatVnd(Number(val))}</strong>,
    },
    {
      key: 'unitPriceVnd',
      header: 'Đơn giá',
      isNumeric: true,
      width: 110,
      render: (val) => `${Number(val).toLocaleString('vi-VN')} đ/l`,
    },
    {
      key: 'odometerKm',
      header: 'Odometer',
      isNumeric: true,
      width: 110,
      render: (val) => `${Number(val).toLocaleString('vi-VN')} km`,
    },
    {
      key: 'abnormalityScore',
      header: 'Đánh giá rủi ro',
      align: 'center',
      width: 140,
      render: (val) => {
        const score = Number(val ?? 0);
        return (
          <Badge variant={score > 0.5 ? 'error' : score > 0.2 ? 'warning' : 'success'}>
            {score > 0.5 ? 'Cần đối soát' : score > 0.2 ? 'Lệch nhẹ' : 'Bình thường'}
          </Badge>
        );
      },
    },
    {
      key: 'abnormalityReason',
      header: 'Nhận định hệ thống',
      render: (val) => <span className="vdbus-cell__sub">{val || '—'}</span>,
    },
  ];

  // ---- Maintenance columns ----
  const maintenanceColumns: Column<MaintenanceOrder>[] = [
    { key: 'orderCode', header: 'Mã lệnh', width: 140 },
    {
      key: 'vehicleId',
      header: 'Biển số',
      width: 120,
      render: (val) => <strong className="vdbus-cell__primary">{plateOf(val)}</strong>,
    },
    {
      key: 'maintenanceType',
      header: 'Nội dung bảo dưỡng',
      render: (val) => <span className="vdbus-cell__sub">{val || '—'}</span>,
    },
    {
      key: 'garageName',
      header: 'Đơn vị thực hiện',
      render: (val) => <span className="vdbus-cell__sub">{val || '—'}</span>,
    },
    {
      key: 'partsReplaced',
      header: 'Vật tư / Phụ tùng thay thế',
      render: (val) => <span className="vdbus-cell__sub">{val || '—'}</span>,
    },
    {
      key: 'odometerKm',
      header: 'Odometer',
      isNumeric: true,
      width: 110,
      render: (val) => `${Number(val).toLocaleString('vi-VN')} km`,
    },
    {
      key: 'totalCostVnd',
      header: 'Chi phí',
      isNumeric: true,
      width: 130,
      render: (val) => <strong>{formatVnd(Number(val))}</strong>,
    },
    {
      key: 'scheduledDateUtc',
      header: 'Ngày lịch',
      width: 120,
      render: (val) => formatDate(val),
    },
    {
      key: 'status',
      header: 'Trạng thái',
      align: 'center',
      width: 130,
      render: (val) => (
        <Badge
          variant={
            val === 'Completed' ? 'success' : val === 'InProgress' ? 'warning' : 'neutral'
          }
        >
          {MAINTENANCE_STATUS_LABEL[val] ?? val}
        </Badge>
      ),
    },
  ];

  // ---- Vehicle documents columns ----
  const documentColumns: Column<VehicleDocumentDto>[] = [
    {
      key: 'vehicleId',
      header: 'Biển số',
      width: 120,
      render: (val) => <strong className="vdbus-cell__primary">{plateOf(val)}</strong>,
    },
    {
      key: 'documentType',
      header: 'Hạng mục hồ sơ',
      render: (val) => <span className="vdbus-cell__sub">{val || '—'}</span>,
    },
    {
      key: 'documentNumber',
      header: 'Số hiệu văn bản',
      width: 160,
      render: (val) => <span className="vdbus-cell__mono">{val || '—'}</span>,
    },
    {
      key: 'issuer',
      header: 'Cơ quan cấp',
      render: (val) => <span className="vdbus-cell__sub">{val || '—'}</span>,
    },
    {
      key: 'issuedDateUtc',
      header: 'Ngày hiệu lực',
      width: 120,
      render: (val) => formatDate(val),
    },
    {
      key: 'expiryDateUtc',
      header: 'Ngày hết hạn',
      width: 120,
      render: (val) => <strong>{formatDate(val)}</strong>,
    },
    {
      key: 'daysRemaining',
      header: 'Thời hạn còn lại',
      align: 'center',
      width: 130,
      render: (_val, row) => {
        const remaining = daysRemaining(row.expiryDateUtc);
        return remaining > 0 ? `${remaining} ngày` : `Quá hạn ${Math.abs(remaining)} ngày`;
      },
    },
    {
      key: 'status',
      header: 'Tình trạng',
      align: 'center',
      width: 120,
      render: (_val, row) => {
        const status = documentStatus(daysRemaining(row.expiryDateUtc));
        return (
          <Badge
            variant={
              status === 'Valid' ? 'success' : status === 'ExpiringSoon' ? 'warning' : 'error'
            }
          >
            {DOC_STATUS_LABEL[status]}
          </Badge>
        );
      },
    },
  ];

  return (
    <div className="vdbus-page">
      <PageHeader
        title="Quản lý Nhiên liệu & Bảo dưỡng Đội xe"
        subtitle="Giám sát tiêu hao định mức, đối chiếu cảm biến bình dầu và theo dõi hạn kiểm định phương tiện"
        actions={
          <div style={{ display: 'flex', gap: 'var(--vdbus-space-2)', alignItems: 'center' }}>
            <Button
              variant="outline"
              size="sm"
              onClick={() => void loadData(activeTab, selectedVehicleId || undefined)}
              disabled={loading}
            >
              <IconRefresh size={14} />
              {loading ? 'Đang tải...' : 'Làm mới'}
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => {
                setFuelForm((prev) => ({
                  ...prev,
                  vehicleId: selectedVehicleId || vehicles[0]?.id || prev.vehicleId,
                }));
                setFuelModalOpen(true);
              }}
            >
              <IconPlus size={14} />
              Ghi nhận đổ dầu mới
            </Button>
          </div>
        }
      />

      {error && (
        <Banner variant="error" title="Không tải được dữ liệu">
          {error}
        </Banner>
      )}

      {/* Loc theo phuong tien */}
      <div className="vdbus-toolbar">
        <span
          style={{
            fontSize: 'var(--vdbus-font-size-sm)',
            fontWeight: 'var(--vdbus-font-weight-semibold)',
            color: 'var(--vdbus-color-text-primary)',
          }}
        >
          Phương tiện:
        </span>
        <div style={{ width: '280px', maxWidth: '100%' }}>
          <select
            value={selectedVehicleId}
            onChange={(e) => setSelectedVehicleId(e.target.value)}
            style={{
              width: '100%',
              height: '32px',
              padding: '0 var(--vdbus-space-2)',
              borderRadius: 'var(--vdbus-radius-base)',
              border: 'var(--vdbus-border-width) solid var(--vdbus-color-border-default)',
              backgroundColor: 'var(--vdbus-color-bg-surface)',
              color: 'var(--vdbus-color-text-primary)',
              fontSize: 'var(--vdbus-font-size-sm)',
            }}
          >
            <option value="">Tất cả phương tiện</option>
            {vehicles.map((v) => (
              <option key={v.id} value={v.id}>
                {v.licensePlate} - {v.makeModel}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Tabs */}
      <Tabs
        activeId={activeTab}
        onChange={(id) => setActiveTab(id as 'fuel' | 'maintenance' | 'documents')}
        items={[
          {
            id: 'fuel',
            label: 'Nhật ký Nhiên liệu & Bất thường',
            count: fuelRecords.length,
          },
          {
            id: 'maintenance',
            label: 'Lịch Bảo dưỡng Phương tiện',
            count: maintenanceOrders.length,
          },
          {
            id: 'documents',
            label: 'Ví Hồ sơ & Hạn Đăng kiểm',
            count: documents.length,
          },
        ]}
      />

      {/* Content Rendering */}
      {activeTab === 'fuel' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--vdbus-space-3)' }}>
          <div className="vdbus-panel">
            <DataTable
              data={fuelRecords}
              columns={fuelColumns}
              rowKey={(item) => item.id}
              isLoading={loading}
              csvFileName="nhat-ky-nhien-lieu.csv"
              emptyText="Chưa có bản ghi nhiên liệu nào trong khoảng thời gian đã chọn."
            />
          </div>

          <Banner variant="info" title="Quy tắc đánh giá tiêu hao nhiên liệu">
            Thuật toán đối chiếu tự động giữa số lít trên hóa đơn tài xế nộp và biến thiên
            mức nhiên liệu thực tế từ cảm biến phao dầu IoT trên bình xe tại thời điểm bơm.
            Không quy kết tiêu cực mà đưa ra chỉ số rủi ro (Abnormality Score) để quản lý đội
            xe xem xét.
          </Banner>
        </div>
      )}

      {activeTab === 'maintenance' && (
        <div className="vdbus-panel">
          <DataTable
            data={maintenanceOrders}
            columns={maintenanceColumns}
            rowKey={(item) => item.id}
            isLoading={loading}
            csvFileName="lich-bao-duong-phuong-tien.csv"
            emptyText="Chưa có lệnh bảo dưỡng nào được ghi nhận."
          />
        </div>
      )}

      {activeTab === 'documents' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--vdbus-space-3)' }}>
          <div className="vdbus-panel">
            <DataTable
              data={documents}
              columns={documentColumns}
              rowKey={(item) => item.id}
              isLoading={loading}
              csvFileName="ho-so-phuong-tien.csv"
              emptyText="Chưa có hồ sơ phương tiện nào được ghi nhận."
            />
          </div>

          <Banner variant="warning" title="Cảnh báo pháp lý lưu hành đường bộ">
            Phương tiện có Giấy kiểm định hoặc Phù hiệu quá hạn bị hệ thống tự động khóa khỏi
            bàn điều phối theo quy định tại Nghị định 10/2020/NĐ-CP và Luật Trật tự an toàn giao
            thông đường bộ 2024. Cần bộ phận pháp chế và đăng kiểm viên xác nhận gia hạn.
          </Banner>
        </div>
      )}

      <Modal
        isOpen={fuelModalOpen}
        onClose={() => setFuelModalOpen(false)}
        title="Ghi nhận phiếu đổ dầu Diesel"
        size="base"
        footer={
          <div style={{ display: 'flex', gap: 'var(--vdbus-space-2)', justifyContent: 'flex-end' }}>
            <Button variant="ghost" size="sm" onClick={() => setFuelModalOpen(false)}>
              Hủy
            </Button>
            <Button
              variant="primary"
              size="sm"
              disabled={fuelSaving}
              onClick={async () => {
                if (!fuelForm.vehicleId || !fuelForm.stationName.trim()) {
                  toast.addToast('Vui lòng chọn phương tiện và trạm xăng dầu.', 'error');
                  return;
                }
                setFuelSaving(true);
                try {
                  await fuelService.createRecord({
                    vehicleId: fuelForm.vehicleId,
                    odometerKm: Number(fuelForm.odometerKm) || 0,
                    fuelLitre: Number(fuelForm.fuelLitre) || 0,
                    unitPriceVnd: Number(fuelForm.unitPriceVnd) || 0,
                    stationName: fuelForm.stationName.trim(),
                    notes: fuelForm.notes.trim(),
                  });
                  toast.addToast('Đã lưu phiếu đổ dầu vào hệ thống.', 'success');
                  setFuelModalOpen(false);
                  await loadData(activeTab, selectedVehicleId || undefined);
                } catch (err) {
                  toast.addToast(extractErrorMessage(err), 'error');
                } finally {
                  setFuelSaving(false);
                }
              }}
            >
              {fuelSaving ? 'Đang lưu...' : 'Lưu phiếu'}
            </Button>
          </div>
        }
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--vdbus-space-3)' }}>
          <FormField label="Phương tiện" required>
            <select
              value={fuelForm.vehicleId}
              onChange={(e) => setFuelForm({ ...fuelForm, vehicleId: e.target.value })}
              style={{
                width: '100%',
                height: '36px',
                padding: '0 var(--vdbus-space-2)',
                borderRadius: 'var(--vdbus-radius-base)',
                border: 'var(--vdbus-border-width) solid var(--vdbus-color-border-default)',
                backgroundColor: 'var(--vdbus-color-bg-surface)',
              }}
            >
              <option value="">-- Chọn xe --</option>
              {vehicles.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.licensePlate} - {v.makeModel}
                </option>
              ))}
            </select>
          </FormField>
          <FormField label="Trạm xăng dầu" required>
            <Input
              value={fuelForm.stationName}
              onChange={(e) => setFuelForm({ ...fuelForm, stationName: e.target.value })}
            />
          </FormField>
          <FormField label="Số Odometer (km)">
            <Input
              type="number"
              value={fuelForm.odometerKm}
              onChange={(e) => setFuelForm({ ...fuelForm, odometerKm: e.target.value })}
            />
          </FormField>
          <FormField label="Số lít dầu (Lít)">
            <Input
              type="number"
              value={fuelForm.fuelLitre}
              onChange={(e) => setFuelForm({ ...fuelForm, fuelLitre: e.target.value })}
            />
          </FormField>
          <FormField label="Đơn giá (VNĐ/Lít)">
            <Input
              type="number"
              value={fuelForm.unitPriceVnd}
              onChange={(e) => setFuelForm({ ...fuelForm, unitPriceVnd: e.target.value })}
            />
          </FormField>
        </div>
      </Modal>
    </div>
  );
};
