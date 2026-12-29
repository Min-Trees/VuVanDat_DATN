import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  PageHeader, Button, Badge, FormField, Input, Select, Tabs, useToast,
} from '@vdbus/design-system';
import { driversService } from '../services/apiService';
import { hrService, driverManagementService, type HrDashboard } from '../services/apiService.modules';
import { formatDateVi, formatVnd } from '../utils/vnFormat';
import '../styles/Workspace.scss';

interface DriverOption { id: string; fullName: string }
interface DocRow extends Record<string, unknown> {
  id: string; driverId: string; driverName?: string; documentType: string;
  documentNumber: string; expiryDateUtc?: string; status: string;
}
interface ContractRow extends Record<string, unknown> {
  id: string; contractNumber: string; contractType: string; startDateUtc: string;
  baseSalaryVnd: number; status: string;
}
interface LeaveRow extends Record<string, unknown> {
  id: string; driverId: string; driverName?: string; startDateUtc: string;
  endDateUtc: string; requestedDays?: number; reason?: string; status: string;
}
interface SwapRow extends Record<string, unknown> {
  id: string; fromDriverId: string; toDriverId: string; reason?: string; status: string;
}
interface PayrollRow extends Record<string, unknown> {
  id: string; driverName?: string; periodStartUtc: string;
  grossPayVnd: number; deductionAmountVnd: number; netPayVnd: number; status: string;
}

const DOC_TYPE_LABEL: Record<string, string> = {
  IdentityCard: 'CCCD',
  License: 'Giấy phép lái xe',
  Health: 'Giấy khám sức khỏe',
  Training: 'Chứng chỉ tập huấn',
};

const STATUS_LABEL: Record<string, string> = {
  Active: 'Hiệu lực', Expired: 'Hết hạn', ExpiringSoon: 'Sắp hết hạn',
  Pending: 'Chờ duyệt', Approved: 'Đã duyệt', Rejected: 'Từ chối',
  Draft: 'Nháp', Paid: 'Đã chi trả',
};

const statusVariant = (status: string): 'neutral' | 'success' | 'warning' | 'error' => {
  if (status === 'Approved' || status === 'Active' || status === 'Paid') return 'success';
  if (status === 'Rejected' || status === 'Expired') return 'error';
  if (status === 'Pending' || status === 'ExpiringSoon' || status === 'Draft') return 'warning';
  return 'neutral';
};

export const HrOperationsPage: React.FC = () => {
  const { addToast } = useToast();
  const toast = useMemo(() => ({
    success: (m: string) => addToast(m, 'success'),
    error: (m: string) => addToast(m, 'error'),
  }), [addToast]);
  const [activeTab, setActiveTab] = useState('contracts');
  const [dashboard, setDashboard] = useState<HrDashboard | null>(null);
  const [drivers, setDrivers] = useState<DriverOption[]>([]);
  const [docs, setDocs] = useState<DocRow[]>([]);
  const [contracts, setContracts] = useState<ContractRow[]>([]);
  const [leaves, setLeaves] = useState<LeaveRow[]>([]);
  const [swaps, setSwaps] = useState<SwapRow[]>([]);
  const [payrolls, setPayrolls] = useState<PayrollRow[]>([]);

  const [driverId, setDriverId] = useState('');
  const [contractNo, setContractNo] = useState('');
  const [salary, setSalary] = useState('');
  const [docType, setDocType] = useState('IdentityCard');
  const [docNo, setDocNo] = useState('');
  const [docExpiry, setDocExpiry] = useState('');
  const [leaveStart, setLeaveStart] = useState('');
  const [leaveEnd, setLeaveEnd] = useState('');
  const [leaveReason, setLeaveReason] = useState('');

  const load = useCallback(async () => {
    try {
      const [d, lst, documents, cs, lv, sw, pr] = await Promise.all([
        hrService.getDashboard(), driversService.getDrivers(), hrService.getExpiringDocuments(60),
        hrService.getContracts(), hrService.getLeaves(), hrService.getSwaps(),
        driverManagementService.getPayrolls(),
      ]);
      setDashboard(d);
      const options = (lst as DriverOption[]).map((x) => ({ id: x.id, fullName: x.fullName }));
      setDrivers(options);
      setDocs(documents as DocRow[]);
      setContracts(cs as ContractRow[]);
      setLeaves(lv as LeaveRow[]);
      setSwaps(sw as SwapRow[]);
      setPayrolls(pr as unknown as PayrollRow[]);
      setDriverId((prev) => prev || options[0]?.id || '');
    } catch (e) { toast.error((e as Error).message); }
  }, [toast]);

  useEffect(() => { void load(); }, [load]);

  const driverName = useCallback((id: string) =>
    drivers.find((x) => x.id === id)?.fullName ?? `${String(id).slice(0, 8)}…`, [drivers]);

  const handleCreateContract = async () => {
    if (!driverId) { toast.error('Chọn tài xế trước khi ký hợp đồng'); return; }
    try {
      await hrService.createContract({
        driverId, contractNumber: contractNo || `HĐLD-${Date.now()}`, contractType: 'Permanent',
        startDateUtc: new Date().toISOString(), baseSalaryVnd: Number(salary) || 0,
      });
      setContractNo(''); setSalary(''); toast.success('Đã ký hợp đồng lao động'); await load();
    } catch (e) { toast.error((e as Error).message); }
  };

  const handleAddDocument = async () => {
    if (!driverId) { toast.error('Chọn tài xế trước khi thêm giấy tờ'); return; }
    try {
      await hrService.addDocument({
        driverId, documentType: docType, documentNumber: docNo,
        expiryDateUtc: docExpiry ? new Date(docExpiry).toISOString() : null,
      });
      setDocNo(''); setDocExpiry(''); toast.success('Đã lưu giấy tờ tài xế'); await load();
    } catch (e) { toast.error((e as Error).message); }
  };

  const handleCreateLeave = async () => {
    if (!driverId || !leaveStart || !leaveEnd) { toast.error('Chọn tài xế và khoảng thời gian nghỉ'); return; }
    try {
      await hrService.createLeave({
        driverId, leaveType: 'Annual', startDateUtc: new Date(leaveStart).toISOString(),
        endDateUtc: new Date(leaveEnd).toISOString(), reason: leaveReason,
      });
      setLeaveStart(''); setLeaveEnd(''); setLeaveReason(''); toast.success('Đã gửi đề nghị nghỉ phép'); await load();
    } catch (e) { toast.error((e as Error).message); }
  };

  const decide = async (kind: 'leave' | 'swap', id: string, decision: string) => {
    try {
      if (kind === 'leave') await hrService.decideLeave(id, decision);
      else await hrService.decideSwap(id, decision);
      toast.success(`Đã ${decision === 'Approved' ? 'duyệt' : 'từ chối'}`); await load();
    } catch (e) { toast.error((e as Error).message); }
  };

  const approvePayroll = async (id: string) => {
    try { await hrService.approvePayroll(id); toast.success('Đã duyệt lương và khấu trừ tạm ứng'); await load(); }
    catch (e) { toast.error((e as Error).message); }
  };

  return (
    <div className="vdbus-page vdbus-ws">
      <PageHeader
        title="Nhân sự – Hợp đồng & Hồ sơ lao động"
        subtitle="Quản lý hợp đồng, giấy tờ tài xế, nghỉ phép, đổi ca và phê duyệt bảng lương"
        breadcrumbs={[{ label: 'Nhân sự' }, { label: 'Hợp đồng & Phép' }]}
        actions={<Button variant="outline" size="sm" onClick={() => void load()}>Làm mới</Button>}
      />

      <div className="vdbus-ws__kpis">
        <div className="vdbus-ws__kpi"><span>Tài xế</span><strong>{dashboard?.totalDrivers ?? 0}</strong></div>
        <div className="vdbus-ws__kpi vdbus-ws__kpi--warning"><span>Giấy tờ sắp hết hạn</span><strong>{dashboard?.expiringDocuments ?? 0}</strong></div>
        <div className="vdbus-ws__kpi vdbus-ws__kpi--error"><span>Giấy tờ đã hết hạn</span><strong>{dashboard?.expiredDocuments ?? 0}</strong></div>
        <div className="vdbus-ws__kpi vdbus-ws__kpi--warning"><span>Phép chờ duyệt</span><strong>{dashboard?.pendingLeaves ?? 0}</strong></div>
        <div className="vdbus-ws__kpi vdbus-ws__kpi--warning"><span>Đổi ca chờ duyệt</span><strong>{dashboard?.pendingSwaps ?? 0}</strong></div>
        <div className="vdbus-ws__kpi"><span>Bảng lương nháp</span><strong>{dashboard?.draftPayrolls ?? 0}</strong></div>
      </div>

      <Tabs
        activeId={activeTab}
        onChange={setActiveTab}
        items={[
          { id: 'contracts', label: 'Hợp đồng & Giấy tờ', count: contracts.length + docs.length },
          { id: 'leaves', label: 'Nghỉ phép', count: leaves.length },
          { id: 'swaps', label: 'Đổi ca', count: swaps.length },
          { id: 'payroll', label: 'Bảng lương', count: payrolls.length },
        ]}
      />

      {activeTab === 'contracts' && (
        <div className="vdbus-ws__grid">
          <section className="vdbus-ws__panel">
            <div className="vdbus-ws__panel__head">
              <div>
                <h3 className="vdbus-ws__panel__title">Ký hợp đồng lao động</h3>
                <p className="vdbus-ws__panel__subtitle">Tạo hồ sơ hợp đồng mới cho tài xế</p>
              </div>
            </div>
            <div className="vdbus-ws__form">
              <FormField label="Tài xế">
                <Select value={driverId} options={drivers.map((d) => ({ value: d.id, label: d.fullName }))} onChange={(e) => setDriverId(e.target.value)} />
              </FormField>
              <FormField label="Số hợp đồng">
                <Input value={contractNo} onChange={(e) => setContractNo(e.target.value)} placeholder="HĐLD-..." />
              </FormField>
              <FormField label="Lương cơ bản (VND)">
                <Input value={salary} onChange={(e) => setSalary(e.target.value)} placeholder="0" />
              </FormField>
              <div className="vdbus-ws__form-actions">
                <Button onClick={() => void handleCreateContract()}>Ký hợp đồng</Button>
              </div>
            </div>

            <div className="vdbus-ws__panel__head" style={{ marginTop: 12 }}>
              <div>
                <h3 className="vdbus-ws__panel__title">Bổ sung giấy tờ</h3>
                <p className="vdbus-ws__panel__subtitle">CCCD, GPLX, khám sức khỏe, tập huấn</p>
              </div>
            </div>
            <div className="vdbus-ws__form">
              <FormField label="Loại giấy tờ">
                <Select value={docType} options={Object.entries(DOC_TYPE_LABEL).map(([value, label]) => ({ value, label }))} onChange={(e) => setDocType(e.target.value)} />
              </FormField>
              <FormField label="Số giấy tờ">
                <Input value={docNo} onChange={(e) => setDocNo(e.target.value)} />
              </FormField>
              <FormField label="Hạn hiệu lực">
                <Input type="date" value={docExpiry} onChange={(e) => setDocExpiry(e.target.value)} />
              </FormField>
              <div className="vdbus-ws__form-actions">
                <Button variant="secondary" onClick={() => void handleAddDocument()}>Thêm giấy tờ</Button>
              </div>
            </div>
          </section>

          <section className="vdbus-ws__panel">
            <div className="vdbus-ws__panel__head">
              <div>
                <h3 className="vdbus-ws__panel__title">Danh sách hợp đồng</h3>
                <p className="vdbus-ws__panel__subtitle">{contracts.length} hợp đồng đang quản lý</p>
              </div>
            </div>
            <div className="vdbus-ws__table-wrap">
              <table className="vdbus-ws__table">
                <thead><tr><th>Số HĐ</th><th>Loại</th><th>Từ ngày</th><th>Lương</th><th>Trạng thái</th></tr></thead>
                <tbody>
                  {contracts.map((c) => (
                    <tr key={c.id}>
                      <td className="vdbus-cell__mono">{c.contractNumber}</td>
                      <td>{c.contractType}</td>
                      <td>{formatDateVi(c.startDateUtc)}</td>
                      <td className="vdbus-ws__num">{formatVnd(Number(c.baseSalaryVnd))}</td>
                      <td><Badge variant={statusVariant(c.status)}>{STATUS_LABEL[c.status] ?? c.status}</Badge></td>
                    </tr>
                  ))}
                  {!contracts.length && <tr><td colSpan={5} className="vdbus-ws__empty">Chưa có hợp đồng</td></tr>}
                </tbody>
              </table>
            </div>

            <div className="vdbus-ws__panel__head" style={{ marginTop: 12 }}>
              <div>
                <h3 className="vdbus-ws__panel__title">Giấy tờ sắp / đã hết hạn (60 ngày)</h3>
                <p className="vdbus-ws__panel__subtitle">{docs.length} giấy tờ cần kiểm tra</p>
              </div>
            </div>
            <div className="vdbus-ws__table-wrap">
              <table className="vdbus-ws__table">
                <thead><tr><th>Tài xế</th><th>Loại</th><th>Số</th><th>Hạn</th><th>Trạng thái</th></tr></thead>
                <tbody>
                  {docs.map((d) => (
                    <tr key={d.id}>
                      <td>{d.driverName || driverName(d.driverId)}</td>
                      <td>{DOC_TYPE_LABEL[d.documentType] ?? d.documentType}</td>
                      <td className="vdbus-cell__mono">{d.documentNumber}</td>
                      <td>{d.expiryDateUtc ? formatDateVi(d.expiryDateUtc) : ''}</td>
                      <td><Badge variant={statusVariant(d.status)}>{STATUS_LABEL[d.status] ?? d.status}</Badge></td>
                    </tr>
                  ))}
                  {!docs.length && <tr><td colSpan={5} className="vdbus-ws__empty">Không có giấy tờ hết hạn</td></tr>}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {activeTab === 'leaves' && (
        <section className="vdbus-ws__panel">
          <div className="vdbus-ws__panel__head">
            <div>
              <h3 className="vdbus-ws__panel__title">Đề nghị nghỉ phép</h3>
              <p className="vdbus-ws__panel__subtitle">Gửi mới và phê duyệt phép của tài xế</p>
            </div>
          </div>
          <div className="vdbus-ws__form">
            <FormField label="Từ ngày"><Input type="date" value={leaveStart} onChange={(e) => setLeaveStart(e.target.value)} /></FormField>
            <FormField label="Đến ngày"><Input type="date" value={leaveEnd} onChange={(e) => setLeaveEnd(e.target.value)} /></FormField>
            <FormField label="Lý do"><Input value={leaveReason} onChange={(e) => setLeaveReason(e.target.value)} placeholder="Lý do nghỉ" /></FormField>
            <div className="vdbus-ws__form-actions"><Button onClick={() => void handleCreateLeave()}>Gửi phép</Button></div>
          </div>
          <div className="vdbus-ws__table-wrap">
            <table className="vdbus-ws__table">
              <thead><tr><th>Tài xế</th><th>Từ</th><th>Đến</th><th>Số ngày</th><th>Lý do</th><th>Trạng thái</th><th>Thao tác</th></tr></thead>
              <tbody>
                {leaves.map((l) => (
                  <tr key={l.id}>
                    <td>{l.driverName || driverName(l.driverId)}</td>
                    <td>{formatDateVi(l.startDateUtc)}</td>
                    <td>{formatDateVi(l.endDateUtc)}</td>
                    <td className="vdbus-ws__num">{l.requestedDays ?? ''}</td>
                    <td>{l.reason}</td>
                    <td><Badge variant={statusVariant(l.status)}>{STATUS_LABEL[l.status] ?? l.status}</Badge></td>
                    <td>
                      {l.status === 'Pending' && (
                        <div className="vdbus-ws__table__actions">
                          <Button variant="secondary" size="sm" onClick={() => void decide('leave', l.id, 'Approved')}>Duyệt</Button>
                          <Button variant="danger" size="sm" onClick={() => void decide('leave', l.id, 'Rejected')}>Từ chối</Button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
                {!leaves.length && <tr><td colSpan={7} className="vdbus-ws__empty">Chưa có đề nghị nghỉ phép</td></tr>}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {activeTab === 'swaps' && (
        <section className="vdbus-ws__panel">
          <div className="vdbus-ws__panel__head">
            <div>
              <h3 className="vdbus-ws__panel__title">Đổi ca tài xế</h3>
              <p className="vdbus-ws__panel__subtitle">Phê duyệt yêu cầu hoán đổi ca trực tiếp</p>
            </div>
          </div>
          <div className="vdbus-ws__table-wrap">
            <table className="vdbus-ws__table">
              <thead><tr><th>Từ tài xế</th><th>Sang tài xế</th><th>Lý do</th><th>Trạng thái</th><th>Thao tác</th></tr></thead>
              <tbody>
                {swaps.map((s) => (
                  <tr key={s.id}>
                    <td>{driverName(s.fromDriverId)}</td>
                    <td>{driverName(s.toDriverId)}</td>
                    <td>{s.reason}</td>
                    <td><Badge variant={statusVariant(s.status)}>{STATUS_LABEL[s.status] ?? s.status}</Badge></td>
                    <td>
                      {s.status === 'Pending' && (
                        <div className="vdbus-ws__table__actions">
                          <Button variant="secondary" size="sm" onClick={() => void decide('swap', s.id, 'Approved')}>Duyệt</Button>
                          <Button variant="danger" size="sm" onClick={() => void decide('swap', s.id, 'Rejected')}>Từ chối</Button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
                {!swaps.length && <tr><td colSpan={5} className="vdbus-ws__empty">Chưa có yêu cầu đổi ca</td></tr>}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {activeTab === 'payroll' && (
        <section className="vdbus-ws__panel">
          <div className="vdbus-ws__panel__head">
            <div>
              <h3 className="vdbus-ws__panel__title">Phê duyệt bảng lương & khấu trừ tạm ứng</h3>
              <p className="vdbus-ws__panel__subtitle">{payrolls.length} kỳ lương tài xế</p>
            </div>
          </div>
          <div className="vdbus-ws__table-wrap">
            <table className="vdbus-ws__table">
              <thead><tr><th>Tài xế</th><th>Kỳ</th><th>Gross</th><th>Khấu trừ</th><th>Net</th><th>Trạng thái</th><th>Thao tác</th></tr></thead>
              <tbody>
                {payrolls.map((p) => (
                  <tr key={p.id}>
                    <td>{p.driverName}</td>
                    <td>{formatDateVi(p.periodStartUtc)}</td>
                    <td className="vdbus-ws__num">{formatVnd(Number(p.grossPayVnd))}</td>
                    <td className="vdbus-ws__num">{formatVnd(Number(p.deductionAmountVnd))}</td>
                    <td className="vdbus-ws__num"><strong>{formatVnd(Number(p.netPayVnd))}</strong></td>
                    <td><Badge variant={statusVariant(p.status)}>{STATUS_LABEL[p.status] ?? p.status}</Badge></td>
                    <td>
                      {p.status !== 'Paid' && (
                        <Button variant="secondary" size="sm" onClick={() => void approvePayroll(p.id)}>Duyệt</Button>
                      )}
                    </td>
                  </tr>
                ))}
                {!payrolls.length && <tr><td colSpan={7} className="vdbus-ws__empty">Chưa có bảng lương</td></tr>}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
};
