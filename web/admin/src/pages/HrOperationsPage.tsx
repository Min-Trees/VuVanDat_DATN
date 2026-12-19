import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { PageHeader, Button, Badge, FormField, Input, Select, useToast } from '@vdbus/design-system';
import { driversService } from '../services/apiService';
import { hrService, driverManagementService, type HrDashboard } from '../services/apiService.modules';
import { formatDateVi, formatVnd } from '../utils/vnFormat';
import '../styles/Page.scss';

export const HrOperationsPage: React.FC = () => {
  const { addToast } = useToast();
  const toast = useMemo(() => ({
    success: (m: string) => addToast(m, 'success'),
    error: (m: string) => addToast(m, 'error'),
  }), [addToast]);
  const [dashboard, setDashboard] = useState<HrDashboard | null>(null);
  const [drivers, setDrivers] = useState<{ id: string; fullName: string }[]>([]);
  const [docs, setDocs] = useState<Record<string, unknown>[]>([]);
  const [contracts, setContracts] = useState<Record<string, unknown>[]>([]);
  const [leaves, setLeaves] = useState<Record<string, unknown>[]>([]);
  const [swaps, setSwaps] = useState<Record<string, unknown>[]>([]);
  const [payrolls, setPayrolls] = useState<Record<string, unknown>[]>([]);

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
      setDrivers((lst as { id: string; fullName: string }[]).map((x) => ({ id: x.id, fullName: x.fullName })));
      setDocs(documents); setContracts(cs); setLeaves(lv); setSwaps(sw);
      setPayrolls(pr as unknown as Record<string, unknown>[]);
      if (!driverId && drivers.length) setDriverId((lst as { id: string }[])[0].id);
    } catch (e) { toast.error((e as Error).message); }
  }, [driverId, drivers.length, toast]);

  useEffect(() => { void load(); }, [load]);

  const handleCreateContract = async () => {
    try {
      await hrService.createContract({
        driverId, contractNumber: contractNo || `HĐLD-${Date.now()}`, contractType: 'Permanent',
        startDateUtc: new Date().toISOString(), baseSalaryVnd: Number(salary) || 0,
      });
      setContractNo(''); setSalary(''); toast.success('Đã ký hợp đồng lao động'); await load();
    } catch (e) { toast.error((e as Error).message); }
  };

  const handleAddDocument = async () => {
    try {
      await hrService.addDocument({
        driverId, documentType: docType, documentNumber: docNo,
        expiryDateUtc: docExpiry ? new Date(docExpiry).toISOString() : null,
      });
      setDocNo(''); setDocExpiry(''); toast.success('Đã lưu giấy tờ tài xế'); await load();
    } catch (e) { toast.error((e as Error).message); }
  };

  const handleCreateLeave = async () => {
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
    <div className="page-container">
      <PageHeader title="Nhân sự vận hành – Hồ sơ & Lao động" subtitle="Hợp đồng, giấy tờ, phép, đổi ca và phê duyệt bảng lương" />

      <div className="kpi-grid">
        <div className="kpi-card"><span>Tài xế</span><strong>{dashboard?.totalDrivers ?? 0}</strong></div>
        <div className="kpi-card"><span>Giấy tờ sắp hết hạn</span><strong>{dashboard?.expiringDocuments ?? 0}</strong></div>
        <div className="kpi-card"><span>Giấy tờ đã hết hạn</span><strong>{dashboard?.expiredDocuments ?? 0}</strong></div>
        <div className="kpi-card"><span>Phép chờ duyệt</span><strong>{dashboard?.pendingLeaves ?? 0}</strong></div>
        <div className="kpi-card"><span>Đổi ca chờ duyệt</span><strong>{dashboard?.pendingSwaps ?? 0}</strong></div>
        <div className="kpi-card"><span>Bảng lương nháp</span><strong>{dashboard?.draftPayrolls ?? 0}</strong></div>
      </div>

      <section className="page-section">
        <h3>Hợp đồng & giấy tờ</h3>
        <div className="filter-row">
          <FormField label="Tài xế">
            <Select value={driverId} options={drivers.map((d) => ({ value: d.id, label: d.fullName }))} onChange={(e) => setDriverId(e.target.value)} />
          </FormField>
          <FormField label="Số hợp đồng"><Input value={contractNo} onChange={(e) => setContractNo(e.target.value)} /></FormField>
          <FormField label="Lương cơ bản"><Input value={salary} onChange={(e) => setSalary(e.target.value)} /></FormField>
          <Button onClick={() => void handleCreateContract()}>Ký hợp đồng</Button>
        </div>
        <div className="filter-row">
          <FormField label="Loại giấy tờ">
            <Select value={docType} options={[
              { value: 'IdentityCard', label: 'CCCD' },
              { value: 'License', label: 'Giấy phép lái xe' },
              { value: 'Health', label: 'Giấy khám sức khỏe' },
              { value: 'Training', label: 'Chứng chỉ tập huấn' },
            ]} onChange={(e) => setDocType(e.target.value)} />
          </FormField>
          <FormField label="Số giấy tờ"><Input value={docNo} onChange={(e) => setDocNo(e.target.value)} /></FormField>
          <FormField label="Hạn hiệu lực"><Input type="date" value={docExpiry} onChange={(e) => setDocExpiry(e.target.value)} /></FormField>
          <Button onClick={() => void handleAddDocument()}>Thêm giấy tờ</Button>
        </div>
        <table className="data-table">
          <thead><tr><th>Tài xế</th><th>Loại</th><th>Số</th><th>Hạn</th><th>Trạng thái</th></tr></thead>
          <tbody>{docs.map((d) => (
            <tr key={String(d.id)}>
              <td>{String(d.driverId).slice(0, 8)}…</td>
              <td>{String(d.documentType)}</td><td>{String(d.documentNumber)}</td>
              <td>{d.expiryDateUtc ? formatDateVi(String(d.expiryDateUtc)) : ''}</td>
              <td><Badge variant={d.status === 'Expired' ? 'error' : 'warning'}>{String(d.status)}</Badge></td>
            </tr>
          ))}</tbody>
        </table>
        <table className="data-table">
          <thead><tr><th>Số HĐ</th><th>Loại</th><th>Từ ngày</th><th>Lương</th><th>Trạng thái</th></tr></thead>
          <tbody>{contracts.map((c) => (
            <tr key={String(c.id)}>
              <td>{String(c.contractNumber)}</td><td>{String(c.contractType)}</td>
              <td>{formatDateVi(String(c.startDateUtc))}</td>
              <td>{formatVnd(Number(c.baseSalaryVnd))}</td><td>{String(c.status)}</td>
            </tr>
          ))}</tbody>
        </table>
      </section>

      <section className="page-section">
        <h3>Nghỉ phép</h3>
        <div className="filter-row">
          <FormField label="Từ ngày"><Input type="date" value={leaveStart} onChange={(e) => setLeaveStart(e.target.value)} /></FormField>
          <FormField label="Đến ngày"><Input type="date" value={leaveEnd} onChange={(e) => setLeaveEnd(e.target.value)} /></FormField>
          <FormField label="Lý do"><Input value={leaveReason} onChange={(e) => setLeaveReason(e.target.value)} /></FormField>
          <Button onClick={() => void handleCreateLeave()}>Gửi phép</Button>
        </div>
        <table className="data-table">
          <thead><tr><th>Tài xế</th><th>Từ</th><th>Đến</th><th>Số ngày</th><th>Lý do</th><th>Trạng thái</th><th></th></tr></thead>
          <tbody>{leaves.map((l) => (
            <tr key={String(l.id)}>
              <td>{String(l.driverId).slice(0, 8)}…</td>
              <td>{formatDateVi(String(l.startDateUtc))}</td><td>{formatDateVi(String(l.endDateUtc))}</td>
              <td>{String(l.requestedDays)}</td><td>{String(l.reason)}</td>
              <td><Badge variant={l.status === 'Approved' ? 'success' : l.status === 'Rejected' ? 'error' : 'warning'}>{String(l.status)}</Badge></td>
              <td>{l.status === 'Pending' && <>
                <Button variant="secondary" onClick={() => void decide('leave', String(l.id), 'Approved')}>Duyệt</Button>
                <Button variant="danger" onClick={() => void decide('leave', String(l.id), 'Rejected')}>Từ chối</Button>
              </>}</td>
            </tr>
          ))}</tbody>
        </table>
      </section>

      <section className="page-section">
        <h3>Đổi ca</h3>
        <table className="data-table">
          <thead><tr><th>Từ tài xế</th><th>Sang tài xế</th><th>Lý do</th><th>Trạng thái</th><th></th></tr></thead>
          <tbody>{swaps.map((s) => (
            <tr key={String(s.id)}>
              <td>{String(s.fromDriverId).slice(0, 8)}…</td><td>{String(s.toDriverId).slice(0, 8)}…</td>
              <td>{String(s.reason)}</td><td>{String(s.status)}</td>
              <td>{s.status === 'Pending' && <>
                <Button variant="secondary" onClick={() => void decide('swap', String(s.id), 'Approved')}>Duyệt</Button>
                <Button variant="danger" onClick={() => void decide('swap', String(s.id), 'Rejected')}>Từ chối</Button>
              </>}</td>
            </tr>
          ))}</tbody>
        </table>
      </section>

      <section className="page-section">
        <h3>Phê duyệt bảng lương & khấu trừ tạm ứng</h3>
        <table className="data-table">
          <thead><tr><th>Tài xế</th><th>Kỳ</th><th>Gross</th><th>Khấu trừ</th><th>Net</th><th>Trạng thái</th><th></th></tr></thead>
          <tbody>{payrolls.map((p) => (
            <tr key={String(p.id)}>
              <td>{String(p.driverName)}</td>
              <td>{formatDateVi(String(p.periodStartUtc))}</td>
              <td>{formatVnd(Number(p.grossPayVnd))}</td>
              <td>{formatVnd(Number(p.deductionAmountVnd))}</td>
              <td>{formatVnd(Number(p.netPayVnd))}</td>
              <td>{String(p.status)}</td>
              <td>{String(p.status) !== 'Paid' && <Button variant="secondary" onClick={() => void approvePayroll(String(p.id))}>Duyệt</Button>}</td>
            </tr>
          ))}</tbody>
        </table>
      </section>
    </div>
  );
};
