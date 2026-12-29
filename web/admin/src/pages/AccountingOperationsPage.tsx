import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  PageHeader, Button, Badge, FormField, Input, Tabs, useToast,
} from '@vdbus/design-system';
import { accountingService, type AccountingPeriod, type ArAgingReport } from '../services/apiService.modules';
import { formatDateVi, formatVnd } from '../utils/vnFormat';
import '../styles/Workspace.scss';

interface JournalRow extends Record<string, unknown> {
  id: string; journalNumber: string; postingDateUtc: string;
  description: string; sourceType: string; status: string;
}

export const AccountingOperationsPage: React.FC = () => {
  const { addToast } = useToast();
  const toast = useMemo(() => ({
    success: (m: string) => addToast(m, 'success'),
    error: (m: string) => addToast(m, 'error'),
  }), [addToast]);
  const [activeTab, setActiveTab] = useState('periods');
  const [periods, setPeriods] = useState<AccountingPeriod[]>([]);
  const [aging, setAging] = useState<ArAgingReport | null>(null);
  const [journal, setJournal] = useState<JournalRow[]>([]);
  const [newPeriod, setNewPeriod] = useState('');
  const [closeNote, setCloseNote] = useState('');
  const [journalFilter, setJournalFilter] = useState('');
  const [entry, setEntry] = useState({ description: '', debitAccount: '1111', creditAccount: '331', amount: '' });

  const load = useCallback(async () => {
    try {
      const [p, a] = await Promise.all([accountingService.getPeriods(), accountingService.getArAging()]);
      setPeriods(p); setAging(a);
      const target = journalFilter || p.find((x) => !x.isClosed)?.periodCode || p[0]?.periodCode;
      if (target) {
        setJournalFilter((prev) => prev || target);
        setJournal(await accountingService.getJournal(target) as JournalRow[]);
      }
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
    <div className="vdbus-page vdbus-ws">
      <PageHeader
        title="Kế toán vận hành – Kỳ & Sổ cái"
        subtitle="Mở/khóa kỳ kế toán, tuổi nợ phải thu (AR Aging) và nhật ký chứng từ"
        breadcrumbs={[{ label: 'Tài chính' }, { label: 'Kỳ & Sổ cái' }]}
        actions={<Button variant="outline" size="sm" onClick={() => void load()}>Làm mới</Button>}
      />

      <div className="vdbus-ws__kpis">
        <div className="vdbus-ws__kpi"><span>Kỳ đang mở</span><strong>{periods.filter((p) => !p.isClosed).length}</strong></div>
        <div className="vdbus-ws__kpi"><span>Tổng dư nợ</span><strong>{formatVnd(aging?.totalOutstandingVnd ?? 0)}</strong></div>
        <div className="vdbus-ws__kpi vdbus-ws__kpi--error"><span>Quá hạn</span><strong>{formatVnd(aging?.totalOverdueVnd ?? 0)}</strong></div>
        <div className="vdbus-ws__kpi vdbus-ws__kpi--warning"><span>Số khách hàng nợ</span><strong>{aging?.customerCount ?? 0}</strong></div>
      </div>

      <Tabs
        activeId={activeTab}
        onChange={setActiveTab}
        items={[
          { id: 'periods', label: 'Kỳ kế toán', count: periods.length },
          { id: 'aging', label: 'Tuổi nợ phải thu', count: aging?.customers.length ?? 0 },
          { id: 'journal', label: 'Sổ nhật ký chứng từ', count: journal.length },
        ]}
      />

      {activeTab === 'periods' && (
        <section className="vdbus-ws__panel">
          <div className="vdbus-ws__panel__head">
            <div>
              <h3 className="vdbus-ws__panel__title">Danh mục kỳ kế toán</h3>
              <p className="vdbus-ws__panel__subtitle">Khóa kỳ sau khi đối soát toàn bộ chứng từ</p>
            </div>
          </div>
          <div className="vdbus-ws__form">
            <FormField label="Mã kỳ mới (yyyy-MM)">
              <Input value={newPeriod} onChange={(e) => setNewPeriod(e.target.value)} placeholder="2026-12" />
            </FormField>
            <FormField label="Ghi chú khóa kỳ">
              <Input value={closeNote} onChange={(e) => setCloseNote(e.target.value)} placeholder="Ghi chú đối soát" />
            </FormField>
            <div className="vdbus-ws__form-actions">
              <Button onClick={() => void handleEnsure()}>Tạo kỳ</Button>
            </div>
          </div>
          <div className="vdbus-ws__table-wrap">
            <table className="vdbus-ws__table">
              <thead><tr><th>Mã kỳ</th><th>Từ ngày</th><th>Đến ngày</th><th>Trạng thái</th><th>Người khóa</th><th>Thao tác</th></tr></thead>
              <tbody>
                {periods.map((p) => (
                  <tr key={p.id}>
                    <td className="vdbus-cell__mono">{p.periodCode}</td>
                    <td>{formatDateVi(p.startDateUtc)}</td>
                    <td>{formatDateVi(p.endDateUtc)}</td>
                    <td><Badge variant={p.isClosed ? 'error' : 'success'}>{p.isClosed ? 'Đã khóa' : 'Đang mở'}</Badge></td>
                    <td>{p.closedBy || '—'}</td>
                    <td>{!p.isClosed && <Button variant="secondary" size="sm" onClick={() => void handleClose(p.periodCode)}>Khóa kỳ</Button>}</td>
                  </tr>
                ))}
                {!periods.length && <tr><td colSpan={6} className="vdbus-ws__empty">Chưa có kỳ kế toán</td></tr>}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {activeTab === 'aging' && (
        <div className="vdbus-ws__grid">
          <section className="vdbus-ws__panel">
            <div className="vdbus-ws__panel__head">
              <div>
                <h3 className="vdbus-ws__panel__title">Phân bổ tuổi nợ</h3>
                <p className="vdbus-ws__panel__subtitle">Theo nhóm số ngày quá hạn</p>
              </div>
            </div>
            <div className="vdbus-ws__table-wrap">
              <table className="vdbus-ws__table">
                <thead><tr><th>Nhóm tuổi nợ</th><th>Số hóa đơn</th><th>Số tiền</th></tr></thead>
                <tbody>
                  {aging?.buckets.map((b) => (
                    <tr key={b.bucket}>
                      <td>{b.bucket}</td>
                      <td className="vdbus-ws__num">{b.invoiceCount}</td>
                      <td className="vdbus-ws__num"><strong>{formatVnd(b.amountVnd)}</strong></td>
                    </tr>
                  ))}
                  {!aging?.buckets.length && <tr><td colSpan={3} className="vdbus-ws__empty">Không có dữ liệu công nợ</td></tr>}
                </tbody>
              </table>
            </div>
          </section>

          <section className="vdbus-ws__panel">
            <div className="vdbus-ws__panel__head">
              <div>
                <h3 className="vdbus-ws__panel__title">Công nợ theo khách hàng</h3>
                <p className="vdbus-ws__panel__subtitle">Dư nợ, quá hạn và tình trạng tín dụng</p>
              </div>
            </div>
            <div className="vdbus-ws__table-wrap">
              <table className="vdbus-ws__table">
                <thead><tr><th>Khách hàng</th><th>Dư nợ</th><th>Quá hạn</th><th>Quá hạn tối đa</th><th>Tín dụng</th></tr></thead>
                <tbody>
                  {aging?.customers.map((c) => (
                    <tr key={c.customerId}>
                      <td>{c.customerName}</td>
                      <td className="vdbus-ws__num">{formatVnd(c.outstandingVnd)}</td>
                      <td className="vdbus-ws__num">{formatVnd(c.overdueVnd)}</td>
                      <td className="vdbus-ws__num">{c.maxOverdueDays}</td>
                      <td><Badge variant={c.creditStatus === 'Normal' ? 'success' : 'warning'}>{c.creditStatus}</Badge></td>
                    </tr>
                  ))}
                  {!aging?.customers.length && <tr><td colSpan={5} className="vdbus-ws__empty">Không có khách hàng nợ</td></tr>}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {activeTab === 'journal' && (
        <section className="vdbus-ws__panel">
          <div className="vdbus-ws__panel__head">
            <div>
              <h3 className="vdbus-ws__panel__title">Sổ nhật ký chứng từ</h3>
              <p className="vdbus-ws__panel__subtitle">Ghi bút toán kép cho kỳ đang chọn</p>
            </div>
            <div className="vdbus-ws__badges">
              <Badge variant="info">Kỳ: {journalFilter || '—'}</Badge>
            </div>
          </div>
          <div className="vdbus-ws__form">
            <FormField label="Kỳ xem sổ">
              <Input value={journalFilter} onChange={(e) => setJournalFilter(e.target.value)} placeholder="2026-12" />
            </FormField>
            <FormField label="Diễn giải">
              <Input value={entry.description} onChange={(e) => setEntry({ ...entry, description: e.target.value })} placeholder="Bút toán thủ công" />
            </FormField>
            <FormField label="TK Nợ">
              <Input value={entry.debitAccount} onChange={(e) => setEntry({ ...entry, debitAccount: e.target.value })} />
            </FormField>
            <FormField label="TK Có">
              <Input value={entry.creditAccount} onChange={(e) => setEntry({ ...entry, creditAccount: e.target.value })} />
            </FormField>
            <FormField label="Số tiền">
              <Input value={entry.amount} onChange={(e) => setEntry({ ...entry, amount: e.target.value })} placeholder="0" />
            </FormField>
            <div className="vdbus-ws__form-actions">
              <Button onClick={() => void handlePost()}>Ghi sổ</Button>
            </div>
          </div>
          <div className="vdbus-ws__table-wrap">
            <table className="vdbus-ws__table">
              <thead><tr><th>Số chứng từ</th><th>Ngày ghi sổ</th><th>Diễn giải</th><th>Nguồn</th><th>Trạng thái</th></tr></thead>
              <tbody>
                {journal.map((j) => (
                  <tr key={j.id}>
                    <td className="vdbus-cell__mono">{j.journalNumber}</td>
                    <td>{formatDateVi(j.postingDateUtc)}</td>
                    <td>{j.description}</td>
                    <td>{j.sourceType}</td>
                    <td><Badge variant="success">{j.status}</Badge></td>
                  </tr>
                ))}
                {!journal.length && <tr><td colSpan={5} className="vdbus-ws__empty">Chưa có chứng từ trong kỳ này</td></tr>}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
};
