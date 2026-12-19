import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { PageHeader, Button, Badge, FormField, Input, useToast } from '@vdbus/design-system';
import { accountingService, type AccountingPeriod, type ArAgingReport } from '../services/apiService.modules';
import { formatDateVi, formatVnd } from '../utils/vnFormat';
import '../styles/Page.scss';

export const AccountingOperationsPage: React.FC = () => {
  const { addToast } = useToast();
  const toast = useMemo(() => ({
    success: (m: string) => addToast(m, 'success'),
    error: (m: string) => addToast(m, 'error'),
  }), [addToast]);
  const [periods, setPeriods] = useState<AccountingPeriod[]>([]);
  const [aging, setAging] = useState<ArAgingReport | null>(null);
  const [journal, setJournal] = useState<Record<string, unknown>[]>([]);
  const [newPeriod, setNewPeriod] = useState('');
  const [closeNote, setCloseNote] = useState('');
  const [journalFilter, setJournalFilter] = useState('');
  const [entry, setEntry] = useState({ description: '', debitAccount: '1111', creditAccount: '331', amount: '' });

  const load = useCallback(async () => {
    try {
      const [p, a] = await Promise.all([accountingService.getPeriods(), accountingService.getArAging()]);
      setPeriods(p); setAging(a);
      const target = journalFilter || p.find((x) => !x.isClosed)?.periodCode || p[0]?.periodCode;
      if (target) setJournal(await accountingService.getJournal(target));
    } catch (e) { toast.error((e as Error).message); }
  }, [journalFilter, toast]);

  useEffect(() => { void load(); }, [load]);

  const handleEnsure = async () => {
    if (!/^\d{4}-\d{2}$/.test(newPeriod)) { toast.error('Mã kỳ phải dạng yyyy-MM'); return; }
    try { await accountingService.ensurePeriod(newPeriod); setNewPeriod(''); await load(); toast.success('Đã tạo kỳ kế toán'); }
    catch (e) { toast.error((e as Error).message); }
  };

  const handleClose = async (code: string) => {
    try { await accountingService.closePeriod(code, closeNote || 'Khóa kỳ bởi kế toán'); setCloseNote(''); await load(); toast.success(`Đã khóa kỳ ${code}`); }
    catch (e) { toast.error((e as Error).message); }
  };

  const handlePost = async () => {
    const amount = Number(entry.amount);
    if (!(amount > 0) || !journalFilter) { toast.error('Chọn kỳ và nhập số tiền hợp lệ'); return; }
    try {
      await accountingService.postJournal({
        periodCode: journalFilter, description: entry.description || 'Bút toán thủ công',
        debitAccount: entry.debitAccount, creditAccount: entry.creditAccount, amount,
      });
      setEntry({ ...entry, description: '', amount: '' });
      await load(); toast.success('Đã ghi sổ bút toán kép');
    } catch (e) { toast.error((e as Error).message); }
  };

  return (
    <div className="page-container">
      <PageHeader title="Kế toán vận hành – Kỳ & Sổ cái" subtitle="Khóa kỳ, tuổi nợ phải thu và nhật ký chứng từ" />

      <section className="page-section">
        <h3>Kỳ kế toán</h3>
        <div className="filter-row">
          <FormField label="Mã kỳ (yyyy-MM)"><Input value={newPeriod} onChange={(e) => setNewPeriod(e.target.value)} placeholder="2026-12" /></FormField>
          <Button onClick={() => void handleEnsure()}>Tạo kỳ</Button>
          <FormField label="Ghi chú khóa kỳ"><Input value={closeNote} onChange={(e) => setCloseNote(e.target.value)} /></FormField>
        </div>
        <table className="data-table">
          <thead><tr><th>Mã kỳ</th><th>Từ ngày</th><th>Đến ngày</th><th>Trạng thái</th><th>Người khóa</th><th></th></tr></thead>
          <tbody>
            {periods.map((p) => (
              <tr key={p.id}>
                <td>{p.periodCode}</td>
                <td>{formatDateVi(p.startDateUtc)}</td>
                <td>{formatDateVi(p.endDateUtc)}</td>
                <td><Badge variant={p.isClosed ? 'error' : 'success'}>{p.isClosed ? 'Đã khóa' : 'Đang mở'}</Badge></td>
                <td>{p.closedBy || ''}</td>
                <td>{!p.isClosed && <Button variant="secondary" onClick={() => void handleClose(p.periodCode)}>Khóa kỳ</Button>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="page-section">
        <h3>Báo cáo tuổi nợ phải thu (AR Aging)</h3>
        <div className="kpi-grid">
          <div className="kpi-card"><span>Tổng dư nợ</span><strong>{formatVnd(aging?.totalOutstandingVnd ?? 0)}</strong></div>
          <div className="kpi-card"><span>Quá hạn</span><strong>{formatVnd(aging?.totalOverdueVnd ?? 0)}</strong></div>
          <div className="kpi-card"><span>Số khách hàng nợ</span><strong>{aging?.customerCount ?? 0}</strong></div>
        </div>
        <table className="data-table">
          <thead><tr><th>Nhóm tuổi nợ</th><th>Số hóa đơn</th><th>Số tiền</th></tr></thead>
          <tbody>{aging?.buckets.map((b) => (
            <tr key={b.bucket}><td>{b.bucket}</td><td>{b.invoiceCount}</td><td>{formatVnd(b.amountVnd)}</td></tr>
          ))}</tbody>
        </table>
        <table className="data-table">
          <thead><tr><th>Khách hàng</th><th>Dư nợ</th><th>Quá hạn</th><th>Ngày quá hạn tối đa</th><th>Tín dụng</th></tr></thead>
          <tbody>{aging?.customers.map((c) => (
            <tr key={c.customerId}>
              <td>{c.customerName}</td>
              <td>{formatVnd(c.outstandingVnd)}</td>
              <td>{formatVnd(c.overdueVnd)}</td>
              <td>{c.maxOverdueDays}</td>
              <td>{c.creditStatus}</td>
            </tr>
          ))}</tbody>
        </table>
      </section>

      <section className="page-section">
        <h3>Sổ nhật ký chứng từ</h3>
        <div className="filter-row">
          <FormField label="Kỳ xem sổ"><Input value={journalFilter} onChange={(e) => setJournalFilter(e.target.value)} placeholder="2026-12" /></FormField>
        </div>
        <div className="filter-row">
          <FormField label="Diễn giải"><Input value={entry.description} onChange={(e) => setEntry({ ...entry, description: e.target.value })} /></FormField>
          <FormField label="TK Nợ"><Input value={entry.debitAccount} onChange={(e) => setEntry({ ...entry, debitAccount: e.target.value })} /></FormField>
          <FormField label="TK Có"><Input value={entry.creditAccount} onChange={(e) => setEntry({ ...entry, creditAccount: e.target.value })} /></FormField>
          <FormField label="Số tiền"><Input value={entry.amount} onChange={(e) => setEntry({ ...entry, amount: e.target.value })} /></FormField>
          <Button onClick={() => void handlePost()}>Ghi sổ</Button>
        </div>
        <table className="data-table">
          <thead><tr><th>Số chứng từ</th><th>Ngày ghi sổ</th><th>Diễn giải</th><th>Nguồn</th><th>Trạng thái</th></tr></thead>
          <tbody>{journal.map((j) => (
            <tr key={String(j.id)}>
              <td>{String(j.journalNumber)}</td>
              <td>{formatDateVi(String(j.postingDateUtc))}</td>
              <td>{String(j.description)}</td>
              <td>{String(j.sourceType)}</td>
              <td>{String(j.status)}</td>
            </tr>
          ))}</tbody>
        </table>
      </section>
    </div>
  );
};
