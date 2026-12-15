import React, { useEffect, useState } from 'react';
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
  IconSearch,
  IconRefresh,
  IconFileText,
  IconDownload,
  useToast,
} from '@vdbus/design-system';
import { useI18n } from '../i18n/i18nContext';
import {
  invoicesService,
  eInvoiceService,
  paymentsService,
  type EInvoiceResult,
  type VietQrResponse,
} from '../services/apiService';
import { useDataTable } from '../hooks/useDataTable';
import { toStatusLabel, PAYMENT_STATUS_LABELS } from '../utils/statusLabels';
import '../styles/Page.scss';

export interface InvoiceItem {
  id: string;
  invoiceCode: string;
  orderId?: string;
  order?: {
    orderCode: string;
    pickupAddress: string;
    deliveryAddress: string;
  };
  customerId: string;
  customer?: {
    name: string;
    taxCode: string;
    paymentTermDays: number;
  };
  subTotalVnd: number;
  vatAmountVnd: number;
  totalAmountVnd: number;
  status: string;
  issuedDateUtc: string;
  dueDateUtc: string;
  paymentDateUtc?: string;
  paymentReference?: string;
  notes?: string;
}

/**
 * Chuan hoa hoa don tu backend. ASP.NET Core tra ve PascalCase o
 * cac action cu the, frontend chuan hoa ve camelCase.
 *
 * Luu y: `status` tren backend la enum so (PaymentStatus) nen phai
 * doi sang chuoi truoc khi goi cac ham xu ly chuoi (toLowerCase...).
 */
function normalizeInvoice(raw: any): InvoiceItem {
  const customer = raw.customer ?? raw.Customer;
  const order = raw.order ?? raw.Order;
  return {
    id: raw.id ?? raw.Id,
    invoiceCode: raw.invoiceCode ?? raw.InvoiceCode ?? raw.invoiceNumber ?? raw.InvoiceNumber ?? '',
    orderId: raw.orderId ?? raw.OrderId,
    order: order
      ? {
          orderCode: order.orderCode ?? order.OrderCode ?? '',
          pickupAddress: order.pickupAddress ?? order.PickupAddress ?? '',
          deliveryAddress: order.deliveryAddress ?? order.DeliveryAddress ?? '',
        }
      : undefined,
    customerId: raw.customerId ?? raw.CustomerId ?? '',
    customer: customer
      ? {
          name: customer.name ?? customer.Name ?? '',
          taxCode: customer.taxCode ?? customer.TaxCode ?? '',
          paymentTermDays: customer.paymentTermDays ?? customer.PaymentTermDays ?? 0,
        }
      : undefined,
    subTotalVnd: raw.subTotalVnd ?? raw.SubTotalVnd ?? raw.subtotalVnd ?? raw.SubtotalVnd ?? 0,
    vatAmountVnd: raw.vatAmountVnd ?? raw.VatAmountVnd ?? raw.taxVnd ?? raw.TaxVnd ?? 0,
    totalAmountVnd: raw.totalAmountVnd ?? raw.TotalAmountVnd ?? raw.totalVnd ?? raw.TotalVnd ?? 0,
    status: toStatusLabel(raw.status ?? raw.Status, PAYMENT_STATUS_LABELS, 'pending'),
    issuedDateUtc: raw.issuedDateUtc ?? raw.IssuedDateUtc ?? raw.issuedAtUtc ?? raw.IssuedAtUtc ?? '',
    dueDateUtc: raw.dueDateUtc ?? raw.DueDateUtc ?? raw.dueAtUtc ?? raw.DueAtUtc ?? '',
    paymentDateUtc: raw.paymentDateUtc ?? raw.PaymentDateUtc ?? raw.paidAtUtc ?? raw.PaidAtUtc,
    paymentReference: raw.paymentReference ?? raw.PaymentReference,
    notes: raw.notes ?? raw.Notes,
  };
}

export const InvoicesPage: React.FC = () => {
  const { t, formatCurrencyVnd, formatDate, translateStatus } = useI18n();
  const { addToast } = useToast();

  const [invoices, setInvoices] = useState<InvoiceItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState('ALL');

  // -------------------------------------------------------------------------
  // Modal doi soat
  // -------------------------------------------------------------------------
  const [reconcilingInvoice, setReconcilingInvoice] = useState<InvoiceItem | null>(null);
  const [paymentReference, setPaymentReference] = useState('');
  const [paidAmount, setPaidAmount] = useState('');
  const [reconcileNotes, setReconcileNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // -------------------------------------------------------------------------
  // Modal hoa don dien tu
  // -------------------------------------------------------------------------
  const [eInvoiceTarget, setEInvoiceTarget] = useState<InvoiceItem | null>(null);
  const [eInvoiceResult, setEInvoiceResult] = useState<EInvoiceResult | null>(null);
  const [isIssuing, setIsIssuing] = useState(false);

  // -------------------------------------------------------------------------
  // Modal VietQR
  // -------------------------------------------------------------------------
  const [qrTarget, setQrTarget] = useState<InvoiceItem | null>(null);
  const [qrResult, setQrResult] = useState<VietQrResponse | null>(null);
  const [isGeneratingQr, setIsGeneratingQr] = useState(false);

  // -------------------------------------------------------------------------
  // Bang du lieu: phan trang + sap xep that
  // -------------------------------------------------------------------------
  const table = useDataTable<InvoiceItem>({ initialData: invoices, initialPageSize: 10 });

  useEffect(() => {
    table.setFilter(
      statusFilter === 'ALL'
        ? null
        : (inv) => inv.status.toLowerCase() === statusFilter.toLowerCase()
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter]);

  const fetchInvoices = async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const raw = await invoicesService.getInvoices();
      setInvoices(raw.map(normalizeInvoice));
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : 'Không thể tải danh sách hóa đơn từ máy chủ.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchInvoices();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Dong bo du lieu vao hook phan trang khi tai lai tu server
  useEffect(() => {
    table.setFilter(
      statusFilter === 'ALL'
        ? null
        : (inv) => inv.status.toLowerCase() === statusFilter.toLowerCase()
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [invoices]);

  const handleOpenReconcile = (invoice: InvoiceItem) => {
    setReconcilingInvoice(invoice);
    setPaymentReference(`UNC-${Date.now().toString().slice(-6)}`);
    setPaidAmount(String(invoice.totalAmountVnd));
    setReconcileNotes('');
  };

  const handleConfirmReconcile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reconcilingInvoice) return;
    if (!paymentReference.trim()) {
      addToast(t('invoices.bankTransactionId'), 'error');
      return;
    }

    setIsSubmitting(true);
    try {
      await invoicesService.reconcileAndMarkPaid(reconcilingInvoice.id, {
        bankTransactionId: paymentReference.trim(),
        paidAmountVnd: Number(paidAmount) || reconcilingInvoice.totalAmountVnd,
        paidAtUtc: new Date().toISOString(),
      });

      setInvoices((prev) =>
        prev.map((i) =>
          i.id === reconcilingInvoice.id
            ? {
                ...i,
                status: 'Paid',
                paymentDateUtc: new Date().toISOString(),
                paymentReference,
                notes: reconcileNotes ? `${i.notes || ''}; ${reconcileNotes}` : i.notes,
              }
            : i
        )
      );

      addToast(`${t('invoices.reconcileSuccess')}: ${reconcilingInvoice.invoiceCode}`, 'success');
      setReconcilingInvoice(null);
    } catch (err) {
      addToast(err instanceof Error ? err.message : t('app.error'), 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  // -------------------------------------------------------------------------
  // Phat hanh hoa don dien tu
  // -------------------------------------------------------------------------
  const handleOpenEInvoice = (invoice: InvoiceItem) => {
    setEInvoiceTarget(invoice);
    setEInvoiceResult(null);
  };

  const handleIssueEInvoice = async () => {
    if (!eInvoiceTarget) return;
    setIsIssuing(true);
    try {
      const res = await eInvoiceService.issue(eInvoiceTarget.id);
      setEInvoiceResult(res);
      addToast(`${t('invoices.einvoiceIssued')}: ${res.eInvoiceNumber}`, 'success');
    } catch (err) {
      addToast(err instanceof Error ? err.message : t('app.error'), 'error');
    } finally {
      setIsIssuing(false);
    }
  };

  // -------------------------------------------------------------------------
  // Tao ma QR VietQR
  // -------------------------------------------------------------------------
  const handleOpenQr = (invoice: InvoiceItem) => {
    setQrTarget(invoice);
    setQrResult(null);
  };

  const handleGenerateQr = async () => {
    if (!qrTarget) return;
    setIsGeneratingQr(true);
    try {
      const res = await paymentsService.generateVietQr(qrTarget.id);
      setQrResult(res);
      addToast(t('invoices.vietqrCreated'), 'success');
    } catch (err) {
      addToast(err instanceof Error ? err.message : t('app.error'), 'error');
    } finally {
      setIsGeneratingQr(false);
    }
  };

  const getStatusBadge = (status: string) => {
    const normalized = status.toLowerCase();
    if (normalized === 'paid') return <Badge variant="success">{translateStatus('paid')}</Badge>;
    if (normalized === 'overdue')
      return <Badge variant="error">{translateStatus('overdue')}</Badge>;
    if (normalized === 'partiallypaid')
      return <Badge variant="warning">{translateStatus('partiallyPaid')}</Badge>;
    return <Badge variant="warning">{translateStatus('unpaid')}</Badge>;
  };

  const columns: Column<InvoiceItem>[] = [
    {
      key: 'invoiceCode',
      header: t('invoices.invoiceCode'),
      sortable: true,
      render: (val: string, row: InvoiceItem) => (
        <div>
          <span className="vdbus-cell__mono">{val}</span>
          {row.order && <div className="vdbus-cell__sub">{t('trips.order')}: {row.order.orderCode}</div>}
        </div>
      ),
    },
    {
      key: 'customer',
      header: t('orders.customer'),
      sortable: true,
      render: (_: string, row: InvoiceItem) => (
        <div>
          <span className="vdbus-cell__primary">{row.customer?.name ?? '-'}</span>
          {row.customer?.taxCode && <div className="vdbus-cell__sub">MST: {row.customer.taxCode}</div>}
        </div>
      ),
    },
    {
      key: 'totalAmountVnd',
      header: t('invoices.total'),
      isNumeric: true,
      sortable: true,
      csvValue: (_v, row) => row.totalAmountVnd,
      render: (val: number) => <span className="vdbus-cell__primary">{formatCurrencyVnd(val)}</span>,
    },
    {
      key: 'issuedDateUtc',
      header: t('common.date'),
      sortable: true,
      render: (val: string) => formatDate(val),
    },
    {
      key: 'dueDateUtc',
      header: t('invoices.dueDate'),
      sortable: true,
      render: (val: string) => formatDate(val),
    },
    {
      key: 'status',
      header: t('common.status'),
      sortable: true,
      render: (val: string) => getStatusBadge(val),
    },
    {
      key: 'paymentReference',
      header: t('invoices.paymentMethod'),
      render: (val?: string) =>
        val ? (
          <span className="vdbus-cell__mono">{val}</span>
        ) : (
          <span className="vdbus-cell__empty">-</span>
        ),
    },
    {
      key: 'actions',
      header: t('common.actions'),
      width: 210,
      render: (_: unknown, row: InvoiceItem) => (
        <div style={{ display: 'flex', gap: 'var(--vdbus-space-1)', flexWrap: 'wrap' }}>
          <Button variant="outline" size="sm" onClick={() => handleOpenEInvoice(row)}>
            <IconFileText size={13} /> HĐĐT
          </Button>
          <Button variant="outline" size="sm" onClick={() => handleOpenQr(row)}>
            <IconDownload size={13} /> QR
          </Button>
          {row.status?.toLowerCase() !== 'paid' && (
            <Button variant="primary" size="sm" onClick={() => handleOpenReconcile(row)}>
              {t('invoices.reconcile')}
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="vdbus-page">
      <PageHeader
        title={t('invoices.title')}
        subtitle={t('invoices.subtitle')}
        breadcrumbs={[
          { label: t('nav.group.finance') },
          { label: t('nav.invoices') },
        ]}
        actions={
          <Button variant="outline" size="sm" onClick={fetchInvoices} disabled={isLoading}>
            <IconRefresh size={14} /> {t('common.refresh')}
          </Button>
        }
      />

      <div className="vdbus-toolbar">
        <div className="vdbus-toolbar__search">
          <Input
            placeholder={t('common.search')}
            value={table.searchTerm}
            onChange={(e) => table.setSearchTerm(e.target.value)}
            prefixElement={<IconSearch size={14} />}
            aria-label={t('common.search')}
          />
        </div>
        <div className="vdbus-toolbar__filter">
          <Select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            options={[
              { value: 'ALL', label: t('common.all') },
              { value: 'Paid', label: translateStatus('paid') },
              { value: 'Pending', label: translateStatus('unpaid') },
              { value: 'Overdue', label: translateStatus('overdue') },
            ]}
            aria-label={t('common.filter')}
          />
        </div>
      </div>

      <div className="vdbus-panel">
        <DataTable
          data={table.items}
          columns={columns}
          rowKey={(r) => r.id}
          isLoading={isLoading}
          isError={Boolean(loadError)}
          errorMessage={loadError ?? undefined}
          onRetry={fetchInvoices}
          sortColumn={table.sortColumn}
          sortDirection={table.sortDirection}
          onSort={table.toggleSort}
          csvFileName={`vdbus-hoa-don-${new Date().toISOString().slice(0, 10)}.csv`}
          pagination={{
            pageIndex: table.pageIndex,
            pageSize: table.pageSize,
            totalItems: table.totalItems,
            onPageChange: table.setPageIndex,
            onPageSizeChange: table.setPageSize,
          }}
        />
      </div>

      {/* ------------------------------------------------------------------ */}
      {/* Modal doi soat & quyet toan hoa don                                 */}
      {/* ------------------------------------------------------------------ */}
      <Modal
        isOpen={Boolean(reconcilingInvoice)}
        onClose={() => setReconcilingInvoice(null)}
        title={t('invoices.reconcile')}
        footer={
          <>
            <Button variant="ghost" onClick={() => setReconcilingInvoice(null)}>
              {t('common.cancel')}
            </Button>
            <Button variant="primary" onClick={handleConfirmReconcile} disabled={isSubmitting}>
              {isSubmitting ? t('app.loading') : t('common.confirm')}
            </Button>
          </>
        }
      >
        {reconcilingInvoice && (
          <form className="vdbus-form" onSubmit={handleConfirmReconcile}>
            <div className="vdbus-form-section">
              <span className="vdbus-form-section__title">{reconcilingInvoice.invoiceCode}</span>
              <div className="vdbus-cell__sub">
                {reconcilingInvoice.customer?.name} &middot;{' '}
                {formatCurrencyVnd(reconcilingInvoice.totalAmountVnd)}
              </div>
            </div>

            <FormField label={t('invoices.bankTransactionId')} required>
              <Input
                value={paymentReference}
                onChange={(e) => setPaymentReference(e.target.value)}
                placeholder="UNC-..."
                required
              />
            </FormField>

            <FormField label={t('invoices.paidAmount')}>
              <Input
                type="number"
                value={paidAmount}
                onChange={(e) => setPaidAmount(e.target.value)}
              />
            </FormField>

            <FormField label={t('common.notes')}>
              <Input
                value={reconcileNotes}
                onChange={(e) => setReconcileNotes(e.target.value)}
                placeholder={t('common.optional')}
              />
            </FormField>
          </form>
        )}
      </Modal>

      {/* ------------------------------------------------------------------ */}
      {/* Modal hoa don dien tu                                                */}
      {/* ------------------------------------------------------------------ */}
      <Modal
        isOpen={Boolean(eInvoiceTarget)}
        onClose={() => {
          setEInvoiceTarget(null);
          setEInvoiceResult(null);
        }}
        title={t('invoices.issueEInvoice')}
        footer={
          <>
            <Button
              variant="ghost"
              onClick={() => {
                setEInvoiceTarget(null);
                setEInvoiceResult(null);
              }}
            >
              {t('common.close')}
            </Button>
            <Button
              variant="primary"
              onClick={handleIssueEInvoice}
              disabled={isIssuing || Boolean(eInvoiceResult)}
            >
              {isIssuing ? t('app.loading') : t('invoices.issueEInvoice')}
            </Button>
          </>
        }
      >
        {eInvoiceTarget && (
          <div className="vdbus-form">
            <div className="vdbus-form-section">
              <span className="vdbus-form-section__title">{eInvoiceTarget.invoiceCode}</span>
              <div className="vdbus-cell__sub">
                {eInvoiceTarget.customer?.name} &middot; MST: {eInvoiceTarget.customer?.taxCode ?? '-'}
              </div>
              <div className="vdbus-cell__sub">
                {t('invoices.total')}: {formatCurrencyVnd(eInvoiceTarget.totalAmountVnd)}
              </div>
            </div>

            {eInvoiceResult ? (
              <div className="vdbus-form-section">
                <span className="vdbus-form-section__title">{t('invoices.einvoiceNumber')}</span>
                <div className="vdbus-cell__mono">{eInvoiceResult.eInvoiceNumber}</div>
                <div className="vdbus-cell__sub">
                  {t('invoices.lookupCode')}: {eInvoiceResult.lookupCode}
                </div>
                <div className="vdbus-cell__sub">
                  {t('invoices.digitalSignature')}: {eInvoiceResult.digitalSignatureHash}
                </div>
                <div className="vdbus-cell__sub">
                  {t('common.date')}: {formatDate(eInvoiceResult.issuedAtUtc)}
                </div>
                {eInvoiceResult.isSimulated && (
                  <div style={{ marginTop: 'var(--vdbus-space-2)' }}>
                    <Badge variant="mock">{t('common.simulatedData')}</Badge>
                  </div>
                )}
              </div>
            ) : (
              <p className="vdbus-cell__muted">{t('invoices.issueEInvoice')}</p>
            )}
          </div>
        )}
      </Modal>

      {/* ------------------------------------------------------------------ */}
      {/* Modal VietQR                                                        */}
      {/* ------------------------------------------------------------------ */}
      <Modal
        isOpen={Boolean(qrTarget)}
        onClose={() => {
          setQrTarget(null);
          setQrResult(null);
        }}
        title={t('invoices.vietqr')}
        footer={
          <>
            <Button
              variant="ghost"
              onClick={() => {
                setQrTarget(null);
                setQrResult(null);
              }}
            >
              {t('common.close')}
            </Button>
            <Button
              variant="primary"
              onClick={handleGenerateQr}
              disabled={isGeneratingQr || Boolean(qrResult)}
            >
              {isGeneratingQr ? t('app.loading') : t('invoices.vietqr')}
            </Button>
          </>
        }
      >
        {qrTarget && (
          <div className="vdbus-form">
            <div className="vdbus-form-section">
              <span className="vdbus-form-section__title">{qrTarget.invoiceCode}</span>
              <div className="vdbus-cell__sub">
                {t('invoices.total')}: {formatCurrencyVnd(qrTarget.totalAmountVnd)}
              </div>
            </div>

            {qrResult ? (
              <div className="vdbus-form-section">
                <span className="vdbus-form-section__title">{t('invoices.qrPreview')}</span>
                {qrResult.qrImageUrl && (
                  <img
                    src={qrResult.qrImageUrl}
                    alt={t('invoices.qrPreview')}
                    style={{
                      width: 180,
                      height: 180,
                      borderRadius: 'var(--vdbus-radius-md)',
                      border: 'var(--vdbus-border-width) solid var(--vdbus-color-border-subtle)',
                      backgroundColor: 'var(--vdbus-color-bg-surface)',
                    }}
                  />
                )}
                <div className="vdbus-cell__sub">
                  {t('invoices.bankAccount')}: {qrResult.bankCode} - {qrResult.accountNumber}
                </div>
                <div className="vdbus-cell__sub">{qrResult.accountName}</div>
                <div className="vdbus-cell__sub">
                  {t('invoices.vietqrExpires')}: {formatDate(qrResult.expiresAtUtc)}
                </div>
              </div>
            ) : (
              <p className="vdbus-cell__muted">{t('invoices.vietqr')}</p>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
};
