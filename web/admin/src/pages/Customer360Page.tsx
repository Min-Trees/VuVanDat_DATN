import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  PageHeader, Button, Badge, FormField, Input, useToast,
} from '@vdbus/design-system';
import { customersService } from '../services/apiService';
import { customerCrmService, type Customer360 } from '../services/apiService.modules';
import { formatDateVi, formatVnd } from '../utils/vnFormat';
import '../styles/Page.scss';

const CREDIT_META: Record<string, { label: string; variant: 'neutral' | 'success' | 'warning' | 'error' }> = {
  Normal: { label: 'Bình thường', variant: 'success' },
  Watchlist: { label: 'Theo dõi', variant: 'warning' },
  Hold: { label: 'Tạm giữ', variant: 'error' },
  Blacklist: { label: 'Danh sách đen', variant: 'error' },
};

export const Customer360Page: React.FC<{ customerId: string }> = ({ customerId }) => {
  const { addToast } = useToast();
  const toast = useMemo(() => ({
    success: (m: string) => addToast(m, 'success'),
    error: (m: string) => addToast(m, 'error'),
  }), [addToast]);
  const [data, setData] = useState<Customer360 | null>(null);
  const [customerName, setCustomerName] = useState('');
  const [loading, setLoading] = useState(true);
  const [contactSubject, setContactSubject] = useState('');
  const [contactContent, setContactContent] = useState('');
  const [reviewAmount, setReviewAmount] = useState('');
  const [reviewReason, setReviewReason] = useState('');
  const [holdReason, setHoldReason] = useState('');
  const [checkAmount, setCheckAmount] = useState('');
  const [creditCheck, setCreditCheck] = useState<Record<string, unknown> | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [d, list] = await Promise.all([
        customerCrmService.get360(customerId),
        customersService.getCustomers(),
      ]);
      setData(d);
      const found = (list as { id: string; name: string }[]).find((c) => c.id === customerId);
      setCustomerName(found?.name ?? d.customer.name);
    } catch (e) {
      toast.error(`Không tải được hồ sơ khách hàng: ${(e as Error).message}`);
    } finally { setLoading(false); }
  }, [customerId, toast]);

  useEffect(() => { void load(); }, [load]);

  const handleSetStatus = async (status: string) => {
    try {
      await customerCrmService.setCreditStatus(customerId, status, holdReason || `Cập nhật bởi kế toán`);
      toast.success(`Đã cập nhật trạng thái tín dụng: ${status}`);
      setHoldReason('');
      await load();
    } catch (e) { toast.error((e as Error).message); }
  };

  const handleAddContact = async () => {
    if (!contactSubject.trim()) return;
    try {
      await customerCrmService.addContact(customerId, {
        contactName: data?.customer.contactPerson || 'Khách hàng',
        channel: 'Phone', subject: contactSubject, content: contactContent,
      });
      setContactSubject(''); setContactContent('');
      toast.success('Đã lưu lịch sử liên hệ');
      await load();
    } catch (e) { toast.error((e as Error).message); }
  };

  const handleAddReview = async () => {
    const amount = Number(reviewAmount);
    if (!(amount > 0)) return;
    try {
      await customerCrmService.addCreditReview(customerId, {
        requestedAmountVnd: amount, proposedLimitVnd: amount, reason: reviewReason,
      });
      setReviewAmount(''); setReviewReason('');
      toast.success('Đã tạo phiếu xét duyệt hạn mức');
      await load();
    } catch (e) { toast.error((e as Error).message); }
  };

  const handleCheckCredit = async () => {
    try {
      const r = await customerCrmService.checkCredit(customerId, Number(checkAmount) || 0);
      setCreditCheck(r);
    } catch (e) { toast.error((e as Error).message); }
  };

  if (loading) return <div className="page-container"><p>Đang tải hồ sơ khách hàng…</p></div>;
  if (!data) return <div className="page-container"><p>Không tìm thấy khách hàng.</p></div>;

  const ar = data.ar;
  const meta = CREDIT_META[data.customer.creditStatus] ?? CREDIT_META.Normal;

  return (
    <div className="page-container">
      <PageHeader
        title={`Hồ sơ khách hàng 360° – ${customerName}`}
        subtitle={`${data.customer.code || ''} · ${data.customer.taxCode || ''} · ${data.customer.address || ''}`}
        badge={<Badge variant={meta.variant}>{meta.label}</Badge>}
      />

      <div className="kpi-grid">
        <div className="kpi-card"><span>Hạn mức tín dụng</span><strong>{formatVnd(ar.creditLimitVnd)}</strong></div>
        <div className="kpi-card"><span>Dư nợ hiện tại</span><strong>{formatVnd(ar.totalOutstandingVnd)}</strong></div>
        <div className="kpi-card"><span>Quá hạn</span><strong>{formatVnd(ar.overdueVnd)}</strong></div>
        <div className="kpi-card"><span>Sử dụng hạn mức</span><strong>{ar.creditUtilizationPercent}%</strong></div>
        <div className="kpi-card"><span>Đơn hoạt động</span><strong>{data.activeOrderCount}</strong></div>
        <div className="kpi-card"><span>Địa điểm giao nhận</span><strong>{data.locationCount}</strong></div>
      </div>

      <section className="page-section">
        <h3>Tuổi nợ công nợ phải thu</h3>
        <table className="data-table">
          <thead><tr><th>Nhóm tuổi nợ</th><th>Số hóa đơn</th><th>Số tiền</th></tr></thead>
          <tbody>
            {ar.buckets.map((b) => (
              <tr key={b.bucket}><td>{b.bucket}</td><td>{b.invoiceCount}</td><td>{formatVnd(b.amountVnd)}</td></tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="page-section">
        <h3>Kiểm tra hạn mức trước khi nhận đơn</h3>
        <div className="filter-row">
          <FormField label="Số tiền dự kiến">
            <Input value={checkAmount} onChange={(e) => setCheckAmount(e.target.value)} placeholder="0" />
          </FormField>
          <Button onClick={() => void handleCheckCredit()}>Kiểm tra</Button>
        </div>
        {creditCheck && (
          <div className="callout">
            <strong>{creditCheck.Allowed ? 'Được nhận đơn' : 'Không được nhận đơn'}</strong>
            {' · '}{String(creditCheck.Message ?? '')}
            {' · Còn lại: '}{formatVnd(Number(creditCheck.RemainingLimitVnd ?? 0))}
            {creditCheck.RequiresReview ? ' · Cần phê duyệt tín dụng' : ''}
          </div>
        )}
      </section>

      <section className="page-section">
        <h3>Quản lý trạng thái tín dụng</h3>
        <div className="filter-row">
          <FormField label="Lý do">
            <Input value={holdReason} onChange={(e) => setHoldReason(e.target.value)} placeholder="Lý do tạm giữ/đưa vào danh sách đen" />
          </FormField>
          <Button variant="secondary" onClick={() => void handleSetStatus('Normal')}>Bỏ giữ</Button>
          <Button variant="secondary" onClick={() => void handleSetStatus('Watchlist')}>Theo dõi</Button>
          <Button variant="danger" onClick={() => void handleSetStatus('Hold')}>Tạm giữ</Button>
          <Button variant="danger" onClick={() => void handleSetStatus('Blacklist')}>Danh sách đen</Button>
        </div>
      </section>

      <section className="page-section">
        <h3>Lịch sử liên hệ</h3>
        <div className="filter-row">
          <FormField label="Chủ đề">
            <Input value={contactSubject} onChange={(e) => setContactSubject(e.target.value)} />
          </FormField>
          <FormField label="Nội dung">
            <Input value={contactContent} onChange={(e) => setContactContent(e.target.value)} />
          </FormField>
          <Button onClick={() => void handleAddContact()}>Thêm liên hệ</Button>
        </div>
        <table className="data-table">
          <thead><tr><th>Thời gian</th><th>Kênh</th><th>Chủ đề</th><th>Nội dung</th><th>Trạng thái</th></tr></thead>
          <tbody>
            {data.recentContacts.map((c) => (
              <tr key={String(c.id)}>
                <td>{formatDateVi(String(c.contactedAtUtc))}</td>
                <td>{String(c.channel)}</td>
                <td>{String(c.subject)}</td>
                <td>{String(c.content)}</td>
                <td>{c.isCompleted ? String(c.outcome || 'Hoàn tất') : 'Chờ xử lý'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="page-section">
        <h3>Xét duyệt hạn mức</h3>
        <div className="filter-row">
          <FormField label="Hạn mức đề xuất">
            <Input value={reviewAmount} onChange={(e) => setReviewAmount(e.target.value)} />
          </FormField>
          <FormField label="Lý do">
            <Input value={reviewReason} onChange={(e) => setReviewReason(e.target.value)} />
          </FormField>
          <Button onClick={() => void handleAddReview()}>Tạo phiếu</Button>
        </div>
        <table className="data-table">
          <thead><tr><th>Ngày</th><th>Hiện tại</th><th>Đề xuất</th><th>Quyết định</th><th>Người duyệt</th></tr></thead>
          <tbody>
            {data.creditReviews.map((r) => (
              <tr key={String(r.id)}>
                <td>{formatDateVi(String(r.reviewedAtUtc))}</td>
                <td>{formatVnd(Number(r.currentLimitVnd))}</td>
                <td>{formatVnd(Number(r.proposedLimitVnd))}</td>
                <td>{String(r.decision)}</td>
                <td>{String(r.approvedBy || r.reviewerName || '')}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
};


/**Wrapper cho sidebar: chon khach hang tu danh sach de xem 360.*/
export const Customer360Workspace: React.FC = () => {
  const [customers, setCustomers] = useState<{ id: string; name: string }[]>([]);
  const [selected, setSelected] = useState('');
  useEffect(() => {
    void customersService.getCustomers().then((list: unknown) => {
      const items = (list as { id: string; name: string }[]).map((x) => ({ id: x.id, name: x.name }));
      setCustomers(items);
      setSelected(items[0]?.id ?? '');
    });
  }, []);
  if (!selected) return <div className="page-container"><p>Đang tải danh sách khách hàng…</p></div>;
  return (
    <div className="page-container">
      <div className="filter-row">
        <FormField label="Chọn khách hàng">
          <select value={selected} onChange={(e) => setSelected(e.target.value)}>
            {customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </FormField>
      </div>
      <Customer360Page customerId={selected} />
    </div>
  );
};