import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  PageHeader, Button, Badge, FormField, Input, Tabs, useToast,
} from '@vdbus/design-system';
import { customersService } from '../services/apiService';
import { customerCrmService, type Customer360 } from '../services/apiService.modules';
import { formatDateVi, formatVnd } from '../utils/vnFormat';
import '../styles/Workspace.scss';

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
  const [activeTab, setActiveTab] = useState('overview');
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
      await customerCrmService.setCreditStatus(customerId, status, holdReason || 'Cập nhật bởi kế toán');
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

  if (loading) return <div className="vdbus-page vdbus-ws"><p>Đang tải hồ sơ khách hàng…</p></div>;
  if (!data) return <div className="vdbus-page vdbus-ws"><p>Không tìm thấy khách hàng.</p></div>;

  const ar = data.ar;
  const meta = CREDIT_META[data.customer.creditStatus] ?? CREDIT_META.Normal;

  return (
    <div className="vdbus-page vdbus-ws">
      <PageHeader
        title={`Hồ sơ khách hàng 360° – ${customerName}`}
        subtitle={`${data.customer.code || ''} · ${data.customer.taxCode || ''} · ${data.customer.address || ''}`}
        breadcrumbs={[{ label: 'Khách hàng' }, { label: 'Hồ sơ 360°' }]}
        badge={<Badge variant={meta.variant}>{meta.label}</Badge>}
        actions={<Button variant="outline" size="sm" onClick={() => void load()}>Làm mới</Button>}
      />

      <div className="vdbus-ws__kpis">
        <div className="vdbus-ws__kpi"><span>Hạn mức tín dụng</span><strong>{formatVnd(ar.creditLimitVnd)}</strong></div>
        <div className="vdbus-ws__kpi"><span>Dư nợ hiện tại</span><strong>{formatVnd(ar.totalOutstandingVnd)}</strong></div>
        <div className="vdbus-ws__kpi vdbus-ws__kpi--error"><span>Quá hạn</span><strong>{formatVnd(ar.overdueVnd)}</strong></div>
        <div className="vdbus-ws__kpi vdbus-ws__kpi--warning"><span>Sử dụng hạn mức</span><strong>{ar.creditUtilizationPercent}%</strong></div>
        <div className="vdbus-ws__kpi"><span>Đơn hoạt động</span><strong>{data.activeOrderCount}</strong></div>
        <div className="vdbus-ws__kpi"><span>Địa điểm giao nhận</span><strong>{data.locationCount}</strong></div>
      </div>

      <Tabs
        activeId={activeTab}
        onChange={setActiveTab}
        items={[
          { id: 'overview', label: 'Tổng quan & Công nợ' },
          { id: 'credit', label: 'Tín dụng & Hạn mức', count: data.creditReviews.length },
          { id: 'contacts', label: 'Lịch sử liên hệ', count: data.recentContacts.length },
        ]}
      />

      {activeTab === 'overview' && (
        <div className="vdbus-ws__grid">
          <section className="vdbus-ws__panel">
            <div className="vdbus-ws__panel__head">
              <div>
                <h3 className="vdbus-ws__panel__title">Kiểm tra hạn mức trước khi nhận đơn</h3>
                <p className="vdbus-ws__panel__subtitle">Đánh giá khả năng duyệt đơn theo dư nợ và hạn mức</p>
              </div>
            </div>
            <div className="vdbus-ws__form">
              <FormField label="Số tiền dự kiến (VND)">
                <Input value={checkAmount} onChange={(e) => setCheckAmount(e.target.value)} placeholder="0" />
              </FormField>
              <div className="vdbus-ws__form-actions">
                <Button onClick={() => void handleCheckCredit()}>Kiểm tra</Button>
              </div>
            </div>
            {creditCheck && (
              <div className={`vdbus-ws__callout${creditCheck.Allowed ? '' : ' vdbus-ws__callout--error'}`}>
                <strong>{creditCheck.Allowed ? 'Được nhận đơn' : 'Không được nhận đơn'}</strong>
                {' · '}{String(creditCheck.Message ?? '')}
                {' · Còn lại: '}{formatVnd(Number(creditCheck.RemainingLimitVnd ?? 0))}
                {creditCheck.RequiresReview ? ' · Cần phê duyệt tín dụng' : ''}
              </div>
            )}
          </section>

          <section className="vdbus-ws__panel">
            <div className="vdbus-ws__panel__head">
              <div>
                <h3 className="vdbus-ws__panel__title">Tuổi nợ công nợ phải thu</h3>
                <p className="vdbus-ws__panel__subtitle">Chi tiết theo nhóm ngày quá hạn</p>
              </div>
            </div>
            <div className="vdbus-ws__table-wrap">
              <table className="vdbus-ws__table">
                <thead><tr><th>Nhóm tuổi nợ</th><th>Số hóa đơn</th><th>Số tiền</th></tr></thead>
                <tbody>
                  {ar.buckets.map((b) => (
                    <tr key={b.bucket}>
                      <td>{b.bucket}</td>
                      <td className="vdbus-ws__num">{b.invoiceCount}</td>
                      <td className="vdbus-ws__num"><strong>{formatVnd(b.amountVnd)}</strong></td>
                    </tr>
                  ))}
                  {!ar.buckets.length && <tr><td colSpan={3} className="vdbus-ws__empty">Không có công nợ quá hạn</td></tr>}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {activeTab === 'credit' && (
        <div className="vdbus-ws__grid">
          <section className="vdbus-ws__panel">
            <div className="vdbus-ws__panel__head">
              <div>
                <h3 className="vdbus-ws__panel__title">Quản lý trạng thái tín dụng</h3>
                <p className="vdbus-ws__panel__subtitle">Tạm giữ, theo dõi hoặc đưa vào danh sách đen</p>
              </div>
            </div>
            <FormField label="Lý do cập nhật">
              <Input value={holdReason} onChange={(e) => setHoldReason(e.target.value)} placeholder="Lý do tạm giữ / danh sách đen" />
            </FormField>
            <div className="vdbus-ws__form-actions">
              <Button variant="secondary" onClick={() => void handleSetStatus('Normal')}>Bỏ giữ</Button>
              <Button variant="secondary" onClick={() => void handleSetStatus('Watchlist')}>Theo dõi</Button>
              <Button variant="danger" onClick={() => void handleSetStatus('Hold')}>Tạm giữ</Button>
              <Button variant="danger" onClick={() => void handleSetStatus('Blacklist')}>Danh sách đen</Button>
            </div>
          </section>

          <section className="vdbus-ws__panel">
            <div className="vdbus-ws__panel__head">
              <div>
                <h3 className="vdbus-ws__panel__title">Xét duyệt hạn mức</h3>
                <p className="vdbus-ws__panel__subtitle">Tạo phiếu đề xuất và xem lịch sử quyết định</p>
              </div>
            </div>
            <div className="vdbus-ws__form">
              <FormField label="Hạn mức đề xuất (VND)">
                <Input value={reviewAmount} onChange={(e) => setReviewAmount(e.target.value)} placeholder="0" />
              </FormField>
              <FormField label="Lý do">
                <Input value={reviewReason} onChange={(e) => setReviewReason(e.target.value)} />
              </FormField>
              <div className="vdbus-ws__form-actions">
                <Button onClick={() => void handleAddReview()}>Tạo phiếu</Button>
              </div>
            </div>
            <div className="vdbus-ws__table-wrap">
              <table className="vdbus-ws__table">
                <thead><tr><th>Ngày</th><th>Hiện tại</th><th>Đề xuất</th><th>Quyết định</th><th>Người duyệt</th></tr></thead>
                <tbody>
                  {data.creditReviews.map((r) => (
                    <tr key={String(r.id)}>
                      <td>{formatDateVi(String(r.reviewedAtUtc))}</td>
                      <td className="vdbus-ws__num">{formatVnd(Number(r.currentLimitVnd))}</td>
                      <td className="vdbus-ws__num">{formatVnd(Number(r.proposedLimitVnd))}</td>
                      <td><Badge variant="neutral">{String(r.decision)}</Badge></td>
                      <td>{String(r.approvedBy || r.reviewerName || '—')}</td>
                    </tr>
                  ))}
                  {!data.creditReviews.length && <tr><td colSpan={5} className="vdbus-ws__empty">Chưa có phiếu xét duyệt</td></tr>}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {activeTab === 'contacts' && (
        <section className="vdbus-ws__panel">
          <div className="vdbus-ws__panel__head">
            <div>
              <h3 className="vdbus-ws__panel__title">Lịch sử liên hệ</h3>
              <p className="vdbus-ws__panel__subtitle">Ghi nhận cuộc gọi, trao đổi và kết quả xử lý</p>
            </div>
          </div>
          <div className="vdbus-ws__form">
            <FormField label="Chủ đề">
              <Input value={contactSubject} onChange={(e) => setContactSubject(e.target.value)} />
            </FormField>
            <FormField label="Nội dung">
              <Input value={contactContent} onChange={(e) => setContactContent(e.target.value)} />
            </FormField>
            <div className="vdbus-ws__form-actions">
              <Button onClick={() => void handleAddContact()}>Thêm liên hệ</Button>
            </div>
          </div>
          <div className="vdbus-ws__table-wrap">
            <table className="vdbus-ws__table">
              <thead><tr><th>Thời gian</th><th>Kênh</th><th>Chủ đề</th><th>Nội dung</th><th>Trạng thái</th></tr></thead>
              <tbody>
                {data.recentContacts.map((c) => (
                  <tr key={String(c.id)}>
                    <td>{formatDateVi(String(c.contactedAtUtc))}</td>
                    <td>{String(c.channel)}</td>
                    <td>{String(c.subject)}</td>
                    <td>{String(c.content)}</td>
                    <td><Badge variant={c.isCompleted ? 'success' : 'warning'}>{c.isCompleted ? String(c.outcome || 'Hoàn tất') : 'Chờ xử lý'}</Badge></td>
                  </tr>
                ))}
                {!data.recentContacts.length && <tr><td colSpan={5} className="vdbus-ws__empty">Chưa có lịch sử liên hệ</td></tr>}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
};

/** Sidebar: chọn khách hàng từ danh sách để xem hồ sơ 360°. */
export const Customer360Workspace: React.FC = () => {
  const [customers, setCustomers] = useState<{ id: string; name: string; code?: string; creditStatus?: string }[]>([]);
  const [selected, setSelected] = useState('');
  const [query, setQuery] = useState('');

  useEffect(() => {
    void customersService.getCustomers().then((list: unknown) => {
      const items = (list as { id: string; name: string; code?: string; creditStatus?: string }[])
        .map((x) => ({ id: x.id, name: x.name, code: x.code, creditStatus: x.creditStatus }));
      setCustomers(items);
      setSelected(items[0]?.id ?? '');
    });
  }, []);

  const filtered = useMemo(() =>
    customers.filter((c) =>
      `${c.name} ${c.code ?? ''}`.toLowerCase().includes(query.trim().toLowerCase())),
    [customers, query]);

  if (!selected) return <div className="vdbus-page vdbus-ws"><p>Đang tải danh sách khách hàng…</p></div>;

  return (
    <div className="vdbus-page vdbus-ws">
      <div className="vdbus-ws__grid vdbus-ws__grid--sidebar">
        <aside className="vdbus-ws__panel">
          <div className="vdbus-ws__panel__head">
            <div>
              <h3 className="vdbus-ws__panel__title">Danh sách khách hàng</h3>
              <p className="vdbus-ws__panel__subtitle">{filtered.length} / {customers.length} khách hàng</p>
            </div>
          </div>
          <FormField label="Tìm nhanh">
            <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Tên hoặc mã khách hàng" />
          </FormField>
          <div className="vdbus-ws__list">
            {filtered.map((c) => (
              <button
                key={c.id}
                type="button"
                className={`vdbus-ws__list-item${c.id === selected ? ' vdbus-ws__list-item--active' : ''}`}
                onClick={() => setSelected(c.id)}
              >
                <strong>{c.name}</strong>
                <small>{c.code || '—'}</small>
              </button>
            ))}
            {!filtered.length && <div className="vdbus-ws__empty">Không tìm thấy khách hàng</div>}
          </div>
        </aside>
        <div className="vdbus-ws__group">
          <Customer360Page customerId={selected} />
        </div>
      </div>
    </div>
  );
};
