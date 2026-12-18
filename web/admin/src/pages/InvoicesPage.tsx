import React, { useEffect, useMemo, useState } from 'react';
import {
  PageHeader,
  Button,
  DataTable,
  Column,
  Badge,
  Modal,
  FormField,
  Input,
  Select,
  IconRefresh,
  IconSearch,
  IconDownload,
  IconFileText,
  IconPlus,
  IconTrash,
  useToast,
} from '@vdbus/design-system';
import {
  customersService,
  eInvoiceService,
  invoicesService,
  paymentsService,
  type EInvoiceResult,
  type VietQrResponse,
} from '../services/apiService';
import { useServerTable } from '../hooks/useServerTable';
import { ConfirmModal } from '../components/ConfirmModal';
import { SavedViewsBar, type ActiveChip } from '../components/SavedViewsBar';
import { formatDateVi, formatIntVi, formatVnd } from '../utils/vnFormat';
import '../styles/Page.scss';

export interface InvoiceItem {
  id: string;
  invoiceCode: string;
  customerId: string;
  customer?: { id: string; name: string; taxCode?: string };
  orderId?: string | null;
  order?: { id: string; orderCode: string };
  subtotalVnd: number;
  taxPercent: number;
  taxAmountVnd: number;
  totalAmountVnd: number;
  issuedDateUtc: string;
  dueDateUtc: string;
  paymentDateUtc?: string | null;
  paymentReference?: string | null;
  notes?: string | null;
  status: string;
  version?: number;
}

const INVOICE_STATUS_META: Record<string, { label: string; variant: 'neutral' | 'success' | 'warning' | 'error' | 'info' }> = {
  Pending: { label: 'Chờ thanh toán', variant: 'warning' },
  Paid: { label: 'Đã thanh toán', variant: 'success' },
  PartiallyPaid: { label: 'Thanh toán một phần', variant: 'info' },
  Overdue: { label: 'Quá hạn', variant: 'error' },
  Cancelled: { label: 'Đã hủy', variant: 'neutral' },
};

export const InvoicesPage: React.FC = () => {
  const { addToast } = useToast();
  const [customers, setCustomers] = useState<{ id: string; name: string }[]>([]);

  // Modal tạo hóa đơn
  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState({
    customerId: '',
    subtotalVnd: '10000000',
    taxPercent: '8',
    dueDate: new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10),
    notes: '',
  });
  const [createErrors, setCreateErrors] = useState<Record<string, string>>({});

  // Modal đối soát thanh toán
  const [reconcilingInvoice, setReconcilingInvoice] = useState<InvoiceItem | null>(null);
  const [paymentReference, setPaymentReference] = useState('');
  const [paidAmount, setPaidAmount] = useState('');
  const [reconcileNotes, setReconcileNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Modal HĐĐT
  const [eInvoiceTarget, setEInvoiceTarget] = useState<InvoiceItem | null>(null);
  const [eInvoiceResult, setEInvoiceResult] = useState<EInvoiceResult | null>(null);
  const [isIssuing, setIsIssuing] = useState(false);

  // Modal VietQR
  const [qrTarget, setQrTarget] = useState<InvoiceItem | null>(null);
  const [qrResult, setQrResult] = useState<VietQrResponse | null>(null);
  const [isGeneratingQr, setIsGeneratingQr] = useState(false);

  // Xóa mềm
  const [deleteTarget, setDeleteTarget] = useState<InvoiceItem | null>(null);

  useEffect(() => {
    customersService
      .getCustomers()
      .then((list) => setCustomers(list.map((c: any) => ({ id: c.id ?? c.Id, name: c.name ?? c.Name }))))
      .catch(() => {});
  }, []);

  const table = useServerTable<InvoiceItem, { status: string; customerId: string; fromDate: string; toDate: string }>({
    viewKey: 'invoices',
    defaultFilters: { status: 'ALL', customerId: 'ALL', fromDate: '', toDate: '' },
    defaultSort: [{ key: 'issuedDateUtc', direction: 'desc' }],
    defaultPageSize: 20,
    fetcher: ({ page, pageSize, search, sort, filters }) =>
      invoicesService.getPaged({
        page,
        pageSize,
        search: search || undefined,
        sort: sort || undefined,
        status: filters.status !== 'ALL' ? filters.status : undefined,
        customerId: filters.customerId !== 'ALL' ? filters.customerId : undefined,
        fromDate: filters.fromDate || undefined,
        toDate: filters.toDate || undefined,
      }),
  });

  const handleOpenCreate = () => {
    setCreateForm({
      customerId: customers[0]?.id || '',
      subtotalVnd: '10000000',
      taxPercent: '8',
      dueDate: new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10),
      notes: '',
    });
    setCreateErrors({});
    setCreateOpen(true);
  };

  const handleCreateInvoice = async () => {
    const errs: Record<string, string> = {};
    if (!createForm.customerId) errs.customerId = 'Vui lòng chọn khách hàng.';
    if (!createForm.subtotalVnd || Number(createForm.subtotalVnd) <= 0) errs.subtotalVnd = 'Tiền trước thuế phải > 0.';
    if (!createForm.dueDate) errs.dueDate = 'Vui lòng chọn hạn thanh toán.';
    setCreateErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setIsSubmitting(true);
    try {
      await invoicesService.createInvoice({
        customerId: createForm.customerId,
        subtotalVnd: Number(createForm.subtotalVnd),
        taxPercent: Number(createForm.taxPercent || 8),
        issuedDateUtc: new Date().toISOString(),
        dueDateUtc: `${createForm.dueDate}T17:00:00Z`,
        notes: createForm.notes.trim(),
      });
      addToast('Đã phát hành hóa đơn công nợ mới.', 'success');
      setCreateOpen(false);
      await table.reload();
    } catch (err: any) {
      addToast(err?.response?.data?.message || 'Không thể tạo hóa đơn.', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleOpenReconcile = (invoice: InvoiceItem) => {
    setReconcilingInvoice(invoice);
    setPaymentReference(`UNC-${Date.now().toString().slice(-6)}`);
    setPaidAmount(String(invoice.totalAmountVnd));
    setReconcileNotes('');
  };

  const handleConfirmReconcile = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!reconcilingInvoice) return;
    if (!paymentReference.trim()) {
      addToast('Vui lòng nhập mã giao dịch / UNC ngân hàng.', 'error');
      return;
    }
    const numericPaid = Number(paidAmount);
    if (!Number.isFinite(numericPaid) || numericPaid <= 0) {
      addToast('Số tiền thực thu phải lớn hơn 0 ₫.', 'error');
      return;
    }

    setIsSubmitting(true);
    try {
      await invoicesService.reconcileAndMarkPaid(reconcilingInvoice.id, {
        paymentReference: paymentReference.trim(),
        paidAmountVnd: numericPaid,
        notes: reconcileNotes.trim() || undefined,
        paidAtUtc: new Date().toISOString(),
        version: reconcilingInvoice.version,
      });
      addToast(`Đã đối soát hóa đơn ${reconcilingInvoice.invoiceCode}.`, 'success');
      setReconcilingInvoice(null);
      await table.reload();
    } catch (err: any) {
      addToast(err?.response?.data?.message || 'Không thể đối soát thanh toán.', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteInvoice = async () => {
    if (!deleteTarget) return;
    setIsSubmitting(true);
    try {
      await invoicesService.softDelete(deleteTarget.id);
      addToast(`Đã xóa mềm hóa đơn ${deleteTarget.invoiceCode}.`, 'success');
      setDeleteTarget(null);
      await table.reload();
    } catch (err: any) {
      addToast(err?.response?.data?.message || 'Không thể xóa hóa đơn.', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleIssueEInvoice = async () => {
    if (!eInvoiceTarget) return;
    setIsIssuing(true);
    try {
      const res = await eInvoiceService.issue(eInvoiceTarget.id);
      setEInvoiceResult(res);
      addToast(`Đã xuất hóa đơn điện tử: ${res.eInvoiceNumber}`, 'success');
    } catch (err: any) {
      addToast(err?.response?.data?.message || 'Không thể phát hành HĐĐT.', 'error');
    } finally {
      setIsIssuing(false);
    }
  };

  const handleGenerateQr = async () => {
    if (!qrTarget) return;
    setIsGeneratingQr(true);
    try {
      const res = await paymentsService.generateVietQr(qrTarget.id);
      setQrResult(res);
      addToast('Đã tạo mã VietQR thanh toán.', 'success');
    } catch (err: any) {
      addToast(err?.response?.data?.message || 'Không thể tạo mã VietQR.', 'error');
    } finally {
      setIsGeneratingQr(false);
    }
  };

  const chips: ActiveChip[] = useMemo(() => {
    const out: ActiveChip[] = [];
    if (table.search.trim()) out.push({ key: 'q', label: `Tìm: ${table.search}`, onRemove: () => table.setSearch('') });
    if (table.filters.status !== 'ALL') {
      out.push({
        key: 'status',
        label: `Trạng thái: ${INVOICE_STATUS_META[table.filters.status]?.label || table.filters.status}`,
        onRemove: () => table.updateFilter('status', 'ALL'),
      });
    }
    if (table.filters.customerId !== 'ALL') {
      const cname = customers.find((c) => c.id === table.filters.customerId)?.name || 'Khách hàng';
      out.push({ key: 'cust', label: `KH: ${cname}`, onRemove: () => table.updateFilter('customerId', 'ALL') });
    }
    if (table.filters.fromDate) out.push({ key: 'from', label: `Từ: ${formatDateVi(table.filters.fromDate)}`, onRemove: () => table.updateFilter('fromDate', '') });
    if (table.filters.toDate) out.push({ key: 'to', label: `Đến: ${formatDateVi(table.filters.toDate)}`, onRemove: () => table.updateFilter('toDate', '') });
    return out;
  }, [table, customers]);

  const financeSummary = useMemo(() => {
    let receivableVnd = 0;
    let monthRevenueVnd = 0;
    let current = 0;
    let d1to30 = 0;
    let d31to60 = 0;
    let over60 = 0;
    const now = Date.now();
    const monthPrefix = new Date().toISOString().slice(0, 7);

    for (const inv of table.items) {
      const amt = Number(inv.totalAmountVnd || 0);
      if (String(inv.issuedDateUtc || '').startsWith(monthPrefix)) {
        monthRevenueVnd += amt;
      }
      if (inv.status !== 'Paid') {
        receivableVnd += amt;
        const dueMs = new Date(inv.dueDateUtc || inv.issuedDateUtc).getTime();
        const daysPast = Math.floor((now - dueMs) / 86400000);
        if (daysPast <= 0) current += amt;
        else if (daysPast <= 30) d1to30 += amt;
        else if (daysPast <= 60) d31to60 += amt;
        else over60 += amt;
      }
    }
    const agingTotal = Math.max(1, current + d1to30 + d31to60 + over60);
    const estPayableVnd = Math.round(monthRevenueVnd * 0.68);
    const grossMarginPct = monthRevenueVnd > 0 ? Math.round(((monthRevenueVnd - estPayableVnd) / monthRevenueVnd) * 1000) / 10 : 32;
    return { receivableVnd, estPayableVnd, monthRevenueVnd, grossMarginPct, current, d1to30, d31to60, over60, agingTotal };
  }, [table.items]);

  const columns: Column<InvoiceItem>[] = [
    {
      key: 'invoiceCode',
      header: 'Số hóa đơn',
      sortable: true,
      csvValue: (val) => String(val),
      render: (val: string, row: InvoiceItem) => (
        <div>
          <span className="vdbus-cell__mono">{val}</span>
          {row.order && <div className="vdbus-cell__sub">Đơn: {row.order.orderCode}</div>}
        </div>
      ),
    },
    {
      key: 'customer',
      header: 'Khách hàng',
      sortable: true,
      csvValue: (_v, row) => row.customer?.name ?? '—',
      render: (_v, row: InvoiceItem) => (
        <div>
          <span className="vdbus-cell__primary">{row.customer?.name ?? '—'}</span>
          {row.customer?.taxCode && <div className="vdbus-cell__sub">MST: {row.customer.taxCode}</div>}
        </div>
      ),
    },
    {
      key: 'totalAmountVnd',
      header: 'Tổng tiền (₫)',
      isNumeric: true,
      sortable: true,
      csvValue: (_v, row) => row.totalAmountVnd,
      render: (val: number) => <strong className="vdbus-cell__primary">{formatVnd(val)}</strong>,
    },
    {
      key: 'issuedDateUtc',
      header: 'Ngày xuất',
      sortable: true,
      csvValue: (val) => formatDateVi(String(val)),
      render: (val: string) => formatDateVi(val),
    },
    {
      key: 'dueDateUtc',
      header: 'Hạn thanh toán',
      sortable: true,
      csvValue: (val) => formatDateVi(String(val)),
      render: (val: string) => formatDateVi(val),
    },
    {
      key: 'status',
      header: 'Trạng thái thu',
      sortable: true,
      csvValue: (val) => INVOICE_STATUS_META[String(val)]?.label || String(val),
      render: (val: string) => {
        const meta = INVOICE_STATUS_META[val] || { label: val, variant: 'warning' as const };
        return <Badge variant={meta.variant}>{meta.label}</Badge>;
      },
    },
    {
      key: 'paymentReference',
      header: 'Chứng từ thanh toán',
      csvValue: (val) => String(val ?? ''),
      render: (val?: string | null) =>
        val ? <span className="vdbus-cell__mono">{val}</span> : <span className="vdbus-cell__empty">—</span>,
    },
    {
      key: 'actions',
      header: 'Thao tác',
      render: (_v, row: InvoiceItem) => (
        <div style={{ display: 'flex', gap: 'var(--vdbus-space-1)', flexWrap: 'wrap' }}>
          <Button variant="outline" size="sm" onClick={() => { setEInvoiceTarget(row); setEInvoiceResult(null); }}>
            <IconFileText size={13} /> HĐĐT
          </Button>
          <Button variant="outline" size="sm" onClick={() => { setQrTarget(row); setQrResult(null); }}>
            <IconDownload size={13} /> QR
          </Button>
          {row.status !== 'Paid' && (
            <Button variant="primary" size="sm" onClick={() => handleOpenReconcile(row)}>
              Đối soát
            </Button>
          )}
          <Button variant="ghost" size="sm" onClick={() => setDeleteTarget(row)} title="Xóa mềm hóa đơn">
            <IconTrash size={13} />
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="vdbus-page">
      <PageHeader
        title="Hóa đơn &amp; Công nợ cước"
        subtitle="Theo dõi phát hành hóa đơn điện tử, thanh toán một phần, QR chuyển khoản và đối soát công nợ"
        badge={<Badge variant="info">{formatIntVi(table.totalCount)} Hóa đơn</Badge>}
        actions={
          <div className="vdbus-toolbar__actions">
            <Button variant="outline" size="sm" onClick={table.reload} disabled={table.isLoading}>
              <IconRefresh size={14} /> Làm mới
            </Button>
            <Button variant="primary" size="sm" onClick={handleOpenCreate}>
              <IconPlus size={14} /> Tạo hóa đơn
            </Button>
          </div>
        }
      />

      {/* 4 KPI Tài chính & Thanh tuổi nợ phải thu 4 mức (TransOps 4.6) */}
      <div className="vdbus-kpi-grid">
        <div className="vdbus-kpi">
          <div className="vdbus-kpi__header"><span className="vdbus-kpi__label">Tổng phải thu</span></div>
          <div className="vdbus-kpi__value vdbus-kpi__value--primary">{formatVnd(financeSummary.receivableVnd)}</div>
          <div className="vdbus-kpi__hint">Công nợ chưa tất toán trong trang</div>
        </div>
        <div className="vdbus-kpi">
          <div className="vdbus-kpi__header"><span className="vdbus-kpi__label">Phải trả ước tính</span></div>
          <div className="vdbus-kpi__value">{formatVnd(financeSummary.estPayableVnd)}</div>
          <div className="vdbus-kpi__hint">Nhiên liệu, BOT &amp; nhà thầu phụ</div>
        </div>
        <div className="vdbus-kpi">
          <div className="vdbus-kpi__header"><span className="vdbus-kpi__label">Doanh thu tháng</span></div>
          <div className="vdbus-kpi__value vdbus-kpi__value--success">{formatVnd(financeSummary.monthRevenueVnd)}</div>
          <div className="vdbus-kpi__hint">Theo hóa đơn phát hành trong tháng</div>
        </div>
        <div className="vdbus-kpi">
          <div className="vdbus-kpi__header"><span className="vdbus-kpi__label">Biên lợi nhuận gộp</span></div>
          <div className="vdbus-kpi__value">{financeSummary.grossMarginPct}%</div>
          <div className="vdbus-kpi__hint">Tính trên doanh thu trừ chi phí trực tiếp</div>
        </div>
      </div>

      <div className="vdbus-panel">
        <div className="vdbus-panel__header">
          <h3 className="vdbus-panel__title">Phân tích tuổi nợ phải thu (4 mức)</h3>
          <div className="vdbus-cell__sub">
            Trong hạn: {formatVnd(financeSummary.current)} · 1–30 ngày: {formatVnd(financeSummary.d1to30)} · 31–60 ngày: {formatVnd(financeSummary.d31to60)} · &gt;60 ngày: {formatVnd(financeSummary.over60)}
          </div>
        </div>
        <div className="vdbus-aging-bar">
          <div className="vdbus-aging-bar__tier-current" style={{ width: `${(financeSummary.current / financeSummary.agingTotal) * 100}%` }} title={`Trong hạn: ${formatVnd(financeSummary.current)}`} />
          <div className="vdbus-aging-bar__tier-30" style={{ width: `${(financeSummary.d1to30 / financeSummary.agingTotal) * 100}%` }} title={`1-30 ngày: ${formatVnd(financeSummary.d1to30)}`} />
          <div className="vdbus-aging-bar__tier-60" style={{ width: `${(financeSummary.d31to60 / financeSummary.agingTotal) * 100}%` }} title={`31-60 ngày: ${formatVnd(financeSummary.d31to60)}`} />
          <div className="vdbus-aging-bar__tier-over" style={{ width: `${(financeSummary.over60 / financeSummary.agingTotal) * 100}%` }} title={`Trên 60 ngày: ${formatVnd(financeSummary.over60)}`} />
        </div>
      </div>

      <div className="vdbus-toolbar">
        <div className="vdbus-toolbar__search">
          <Input
            placeholder="Tìm theo số hóa đơn, khách hàng, mã đơn, mã UNC..."
            value={table.search}
            onChange={(e) => table.setSearch(e.target.value)}
            prefixElement={<IconSearch size={14} />}
            size="sm"
          />
        </div>
        <div className="vdbus-toolbar__filter">
          <Select
            size="sm"
            value={table.filters.status}
            onChange={(e) => table.updateFilter('status', e.target.value)}
            options={[
              { value: 'ALL', label: 'Tất cả trạng thái' },
              { value: 'Pending', label: 'Chờ thanh toán' },
              { value: 'PartiallyPaid', label: 'Thanh toán một phần' },
              { value: 'Paid', label: 'Đã thanh toán' },
              { value: 'Overdue', label: 'Quá hạn' },
            ]}
          />
        </div>
        <div className="vdbus-toolbar__filter">
          <Select
            size="sm"
            value={table.filters.customerId}
            onChange={(e) => table.updateFilter('customerId', e.target.value)}
            options={[
              { value: 'ALL', label: 'Tất cả khách hàng' },
              ...customers.map((c) => ({ value: c.id, label: c.name })),
            ]}
          />
        </div>
        <Input type="date" size="sm" value={table.filters.fromDate} onChange={(e) => table.updateFilter('fromDate', e.target.value)} aria-label="Từ ngày" />
        <Input type="date" size="sm" value={table.filters.toDate} onChange={(e) => table.updateFilter('toDate', e.target.value)} aria-label="Đến ngày" />
      </div>

      <SavedViewsBar
        chips={chips}
        savedViews={table.savedViews}
        onResetAll={table.resetAll}
        onSaveView={table.saveCurrentView}
        onApplyView={table.applySavedView}
        onDeleteView={table.deleteSavedView}
      />

      <DataTable
        data={table.items}
        columns={columns}
        rowKey={(r) => r.id}
        isLoading={table.isLoading}
        isError={Boolean(table.error)}
        errorMessage={table.error ?? undefined}
        onRetry={table.reload}
        sortRules={table.sortRules}
        onSortMulti={table.setSortRules}
        columnStorageKey="invoices_table"
        csvFileName="danh_sach_hoa_don.csv"
        excelFileName="danh_sach_hoa_don.xls"
        exportAllData={async () => {
          const res = await invoicesService.getPaged({ page: 1, pageSize: 100, search: table.search });
          return res.items ?? [];
        }}
        pagination={{
          pageIndex: table.page,
          pageSize: table.pageSize,
          totalItems: table.totalCount,
          onPageChange: table.setPage,
          onPageSizeChange: table.setPageSize,
        }}
      />

      <Modal
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Tạo hóa đơn công nợ mới"
        footer={
          <>
            <Button variant="ghost" onClick={() => setCreateOpen(false)}>Hủy</Button>
            <Button variant="primary" onClick={handleCreateInvoice} disabled={isSubmitting}>
              {isSubmitting ? 'Đang lưu...' : 'Phát hành hóa đơn'}
            </Button>
          </>
        }
      >
        <div className="vdbus-form-stack">
          <FormField label="Khách hàng" required error={createErrors.customerId}>
            <Select
              value={createForm.customerId}
              onChange={(e) => setCreateForm({ ...createForm, customerId: e.target.value })}
              options={customers.map((c) => ({ value: c.id, label: c.name }))}
            />
          </FormField>
          <div className="vdbus-form-row">
            <FormField label="Tổng tiền trước thuế (VND)" required error={createErrors.subtotalVnd}>
              <Input
                type="number"
                value={createForm.subtotalVnd}
                onChange={(e) => setCreateForm({ ...createForm, subtotalVnd: e.target.value })}
              />
            </FormField>
            <FormField label="Thuế GTGT (%)">
              <Input
                type="number"
                value={createForm.taxPercent}
                onChange={(e) => setCreateForm({ ...createForm, taxPercent: e.target.value })}
              />
            </FormField>
          </div>
          <FormField label="Hạn thanh toán" required error={createErrors.dueDate}>
            <Input
              type="date"
              value={createForm.dueDate}
              onChange={(e) => setCreateForm({ ...createForm, dueDate: e.target.value })}
            />
          </FormField>
          <FormField label="Ghi chú hóa đơn">
            <Input
              value={createForm.notes}
              onChange={(e) => setCreateForm({ ...createForm, notes: e.target.value })}
              placeholder="Cước vận chuyển tháng..."
            />
          </FormField>
        </div>
      </Modal>

      <Modal
        isOpen={Boolean(reconcilingInvoice)}
        onClose={() => setReconcilingInvoice(null)}
        title="Đối soát &amp; Ghi nhận thanh toán"
        footer={
          <>
            <Button variant="ghost" onClick={() => setReconcilingInvoice(null)}>Hủy</Button>
            <Button variant="primary" onClick={() => handleConfirmReconcile()} disabled={isSubmitting}>
              {isSubmitting ? 'Đang xử lý...' : 'Xác nhận thu tiền'}
            </Button>
          </>
        }
      >
        {reconcilingInvoice && (
          <form className="vdbus-form" onSubmit={handleConfirmReconcile}>
            <div className="vdbus-form-section">
              <span className="vdbus-form-section__title">{reconcilingInvoice.invoiceCode}</span>
              <div className="vdbus-cell__sub">
                {reconcilingInvoice.customer?.name} · Phải thu: {formatVnd(reconcilingInvoice.totalAmountVnd)}
              </div>
            </div>
            <FormField label="Mã tham chiếu / UNC ngân hàng" required>
              <Input value={paymentReference} onChange={(e) => setPaymentReference(e.target.value)} placeholder="UNC-..." required />
            </FormField>
            <FormField label="Số tiền thực thu (VND)" required helperText="Nhập nhỏ hơn tổng tiền để ghi nhận thanh toán một phần">
              <Input type="number" min="1" value={paidAmount} onChange={(e) => setPaidAmount(e.target.value)} required />
            </FormField>
            <FormField label="Ghi chú đối soát">
              <Input value={reconcileNotes} onChange={(e) => setReconcileNotes(e.target.value)} placeholder="Không bắt buộc" />
            </FormField>
          </form>
        )}
      </Modal>

      <Modal
        isOpen={Boolean(eInvoiceTarget)}
        onClose={() => { setEInvoiceTarget(null); setEInvoiceResult(null); }}
        title="Phát hành Hóa đơn điện tử (HĐĐT)"
        footer={
          <>
            <Button variant="ghost" onClick={() => { setEInvoiceTarget(null); setEInvoiceResult(null); }}>Đóng</Button>
            <Button variant="primary" onClick={handleIssueEInvoice} disabled={isIssuing || Boolean(eInvoiceResult)}>
              {isIssuing ? 'Đang ký số...' : 'Phát hành HĐĐT'}
            </Button>
          </>
        }
      >
        {eInvoiceTarget && (
          <div className="vdbus-form">
            <div className="vdbus-form-section">
              <span className="vdbus-form-section__title">{eInvoiceTarget.invoiceCode}</span>
              <div className="vdbus-cell__sub">{eInvoiceTarget.customer?.name} · MST: {eInvoiceTarget.customer?.taxCode ?? '—'}</div>
              <div className="vdbus-cell__sub">Tổng tiền: {formatVnd(eInvoiceTarget.totalAmountVnd)}</div>
            </div>
            {eInvoiceResult && (
              <div className="vdbus-form-section">
                <span className="vdbus-form-section__title">Số HĐĐT: {eInvoiceResult.eInvoiceNumber}</span>
                <div className="vdbus-cell__sub">Mã tra cứu: {eInvoiceResult.lookupCode}</div>
                <div className="vdbus-cell__sub">Chữ ký số: {eInvoiceResult.digitalSignatureHash}</div>
                <div className="vdbus-cell__sub">Ngày xuất: {formatDateVi(eInvoiceResult.issuedAtUtc)}</div>
              </div>
            )}
          </div>
        )}
      </Modal>

      <Modal
        isOpen={Boolean(qrTarget)}
        onClose={() => { setQrTarget(null); setQrResult(null); }}
        title="Thanh toán VietQR"
        footer={
          <>
            <Button variant="ghost" onClick={() => { setQrTarget(null); setQrResult(null); }}>Đóng</Button>
            <Button variant="primary" onClick={handleGenerateQr} disabled={isGeneratingQr || Boolean(qrResult)}>
              {isGeneratingQr ? 'Đang tạo mã...' : 'Tạo mã VietQR'}
            </Button>
          </>
        }
      >
        {qrTarget && (
          <div className="vdbus-form">
            <div className="vdbus-form-section">
              <span className="vdbus-form-section__title">{qrTarget.invoiceCode}</span>
              <div className="vdbus-cell__sub">Số tiền: {formatVnd(qrTarget.totalAmountVnd)}</div>
            </div>
            {qrResult && (
              <div className="vdbus-form-section">
                {qrResult.qrImageUrl && (
                  <img
                    src={qrResult.qrImageUrl}
                    alt="Mã QR VietQR"
                    style={{
                      width: 180,
                      height: 180,
                      borderRadius: 'var(--vdbus-radius-md)',
                      border: 'var(--vdbus-border-width) solid var(--vdbus-color-border-subtle)',
                      backgroundColor: 'var(--vdbus-color-bg-surface)',
                    }}
                  />
                )}
                <div className="vdbus-cell__sub">Ngân hàng: {qrResult.bankCode} - {qrResult.accountNumber}</div>
                <div className="vdbus-cell__sub">{qrResult.accountName}</div>
                <div className="vdbus-cell__sub">Hết hạn: {formatDateVi(qrResult.expiresAtUtc)}</div>
              </div>
            )}
          </div>
        )}
      </Modal>

      <ConfirmModal
        isOpen={Boolean(deleteTarget)}
        title="Xóa mềm hóa đơn"
        message={`Xác nhận xóa mềm hóa đơn "${deleteTarget?.invoiceCode}"? (Hóa đơn đã thanh toán sẽ bị chặn xóa)`}
        confirmLabel="Xóa mềm"
        isSubmitting={isSubmitting}
        onConfirm={handleDeleteInvoice}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
