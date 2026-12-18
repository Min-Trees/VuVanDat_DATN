import React, { useEffect, useState } from 'react';
import {
  PageHeader,
  Button,
  DataTable,
  Column,
  Badge,
  Banner,
  Modal,
  FormField,
  Input,
  Select,
  Tabs,
  IconPlus,
  IconRefresh,
  useToast,
} from '@vdbus/design-system';
import { useI18n } from '../i18n/i18nContext';
import {
  financeService,
  type Receivable,
  type CashVoucher,
  type TripSettlement,
  type CostNorm,
  type OperatingBudget,
  type ProfitAnalysis,
} from '../services/apiService.modules';
import { useDataTable } from '../hooks/useDataTable';
import { customersService, tripsService, type Customer, type Trip } from '../services/apiService';
import '../styles/Page.scss';

const RECEIVABLE_STATUS: Record<number, { label: string; variant: 'neutral' | 'info' | 'success' | 'warning' | 'error' }> = {
  1: { label: 'Chưa thanh toán', variant: 'warning' },
  2: { label: 'Thanh toán một phần', variant: 'info' },
  3: { label: 'Đã thanh toán', variant: 'success' },
  4: { label: 'Quá hạn', variant: 'error' },
};

const VOUCHER_STATUS: Record<number, { label: string; variant: 'neutral' | 'info' | 'success' | 'warning' | 'error' }> = {
  1: { label: 'Nháp', variant: 'neutral' },
  2: { label: 'Chờ duyệt', variant: 'warning' },
  3: { label: 'Đã ghi sổ', variant: 'success' },
  4: { label: 'Đã hủy', variant: 'error' },
};

const SETTLEMENT_STATUS: Record<number, { label: string; variant: 'neutral' | 'info' | 'success' | 'warning' | 'error' }> = {
  1: { label: 'Nháp', variant: 'neutral' },
  2: { label: 'Đang tính', variant: 'info' },
  3: { label: 'Đã duyệt', variant: 'success' },
  4: { label: 'Đã quyết toán', variant: 'success' },
  5: { label: 'Từ chối', variant: 'error' },
};

const BUDGET_STATUS: Record<number, { label: string; variant: 'neutral' | 'info' | 'success' | 'warning' | 'error' }> = {
  1: { label: 'Nháp', variant: 'neutral' },
  2: { label: 'Đã phê duyệt', variant: 'success' },
  3: { label: 'Đang thực hiện', variant: 'info' },
  4: { label: 'Đã hoàn thành', variant: 'neutral' },
};

const DIMENSIONS: Record<number, string> = {
  1: 'finance.dimension.vehicle',
  2: 'finance.dimension.trip',
  3: 'finance.dimension.route',
  4: 'finance.dimension.customer',
};

export const FinancePage: React.FC = () => {
  const { t, formatNumber, formatCurrencyVnd, formatDate } = useI18n();
  const { addToast } = useToast();
  const [activeTab, setActiveTab] = useState('receivables');

  const [receivables, setReceivables] = useState<Receivable[]>([]);
  const [vouchers, setVouchers] = useState<CashVoucher[]>([]);
  const [settlements, setSettlements] = useState<TripSettlement[]>([]);
  const [costNorms, setCostNorms] = useState<CostNorm[]>([]);
  const [budgets, setBudgets] = useState<OperatingBudget[]>([]);
  const [profitAnalysis, setProfitAnalysis] = useState<ProfitAnalysis[]>([]);
  const [profitDimension, setProfitDimension] = useState('1');
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [trips, setTrips] = useState<Trip[]>([]);

  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // Form state - tạo phiếu thu
  const [formCustomerName, setFormCustomerName] = useState('');
  const [formInvoiceCode, setFormInvoiceCode] = useState('');
  const [formAmount, setFormAmount] = useState('0');
  const [formDueDate, setFormDueDate] = useState('');
  const [formPaymentMethod, setFormPaymentMethod] = useState('Transfer');
  const [formReference, setFormReference] = useState('');
  const [formDescription, setFormDescription] = useState('');

  const receivableTable = useDataTable<Receivable>({ initialData: receivables, initialPageSize: 10 });
  const voucherTable = useDataTable<CashVoucher>({ initialData: vouchers, initialPageSize: 10 });
  const settlementTable = useDataTable<TripSettlement>({ initialData: settlements, initialPageSize: 10 });
  const costNormTable = useDataTable<CostNorm>({ initialData: costNorms, initialPageSize: 10 });
  const budgetTable = useDataTable<OperatingBudget>({ initialData: budgets, initialPageSize: 10 });
  const profitTable = useDataTable<ProfitAnalysis>({ initialData: profitAnalysis, initialPageSize: 10 });

  const fetchAll = async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const [rc, vc, st, cn, bg, custs, trps] = await Promise.all([
        financeService.getReceivables(),
        financeService.getVouchers(),
        financeService.getSettlements(),
        financeService.getCostNorms(),
        financeService.getBudgets(),
        customersService.getCustomers().catch(() => []),
        tripsService.getTrips().catch(() => []),
      ]);
      setReceivables(rc);
      setVouchers(vc);
      setSettlements(st);
      setCostNorms(cn);
      setBudgets(bg);
      setCustomers(custs);
      setTrips(trps);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Không thể tải dữ liệu tài chính.');
    } finally {
      setIsLoading(false);
    }
  };

  const fetchProfit = async (dimension: number) => {
    try {
      const data = await financeService.getProfitAnalysis(
        dimension,
        new Date(Date.now() - 30 * 86400000).toISOString(),
        new Date().toISOString()
      );
      setProfitAnalysis(data);
    } catch {
      setProfitAnalysis([]);
    }
  };

  useEffect(() => {
    fetchAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (activeTab === 'profit') {
      void fetchProfit(Number(profitDimension));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, profitDimension]);

  const resetForm = () => {
    setFormCustomerName('');
    setFormInvoiceCode('');
    setFormAmount('0');
    setFormDueDate('');
    setFormPaymentMethod('Transfer');
    setFormReference('');
    setFormDescription('');
  };

  const handleCreateVoucher = async () => {
    if (!formCustomerName.trim() || !formAmount) {
      addToast(t('common.required'), 'error');
      return;
    }
    setIsSaving(true);
    try {
      const matchedCust = customers.find(
        (c) => c.name.toLowerCase() === formCustomerName.trim().toLowerCase()
      ) ?? customers[0];
      if (!matchedCust) {
        addToast('Chưa có khách hàng hợp lệ để lập phiếu thu.', 'error');
        setIsSaving(false);
        return;
      }
      await financeService.createVoucher({
        voucherCode: `CV-${Date.now().toString().slice(-6)}`,
        type: 1,
        status: 1,
        customerId: matchedCust.id,
        customerName: formCustomerName.trim() || matchedCust.name,
        amountVnd: Number(formAmount || 0),
        paymentMethod: formPaymentMethod,
        referenceNumber: formReference,
        voucherDateUtc: new Date().toISOString(),
        description: formDescription,
      });
      addToast(t('finance.voucherCreated'), 'success');
      setIsModalOpen(false);
      resetForm();
      await fetchAll();
    } catch (err) {
      addToast(err instanceof Error ? err.message : t('app.error'), 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handlePayReceivable = async (receivableId: string, amount: number) => {
    try {
      await financeService.payReceivable(receivableId, amount);
      addToast(t('finance.paid'), 'success');
      await fetchAll();
    } catch (err) {
      addToast(err instanceof Error ? err.message : t('app.error'), 'error');
    }
  };

  const handleSettleTrip = async () => {
    try {
      const targetTrip = trips[0];
      if (!targetTrip) {
        addToast('Chưa có chuyến xe nào để quyết toán.', 'warning');
        return;
      }
      await financeService.settleTrip({
        settlementCode: `ST-${Date.now().toString().slice(-6)}`,
        tripId: targetTrip.id,
        tripCode: targetTrip.tripCode,
        status: 1,
        revenueVnd: 5000000,
      });
      addToast(t('finance.settlementCreated'), 'success');
      await fetchAll();
    } catch (err) {
      addToast(err instanceof Error ? err.message : t('app.error'), 'error');
    }
  };

  const handleUpdateBudgetActual = async (budgetId: string, amount: number) => {
    try {
      await financeService.updateActualAmount(budgetId, amount);
      addToast(t('finance.budgetUpdated'), 'success');
      await fetchAll();
    } catch (err) {
      addToast(err instanceof Error ? err.message : t('app.error'), 'error');
    }
  };

  const receivableColumns: Column<Receivable>[] = [
    { key: 'invoiceCode', header: t('finance.invoiceCode'), width: 160, sortable: true },
    { key: 'customerName', header: t('finance.customer'), width: 190 },
    {
      key: 'status',
      header: t('common.status'),
      width: 150,
      render: (val: number) => {
        const cfg = RECEIVABLE_STATUS[val] ?? { label: 'N/A', variant: 'neutral' as const };
        return <Badge variant={cfg.variant}>{cfg.label}</Badge>;
      },
    },
    {
      key: 'amountVnd',
      header: t('finance.amount'),
      isNumeric: true,
      sortable: true,
      width: 160,
      render: (val: number) => formatCurrencyVnd(val),
    },
    {
      key: 'paidAmountVnd',
      header: t('finance.paidAmount'),
      isNumeric: true,
      width: 150,
      render: (val: number) => formatCurrencyVnd(val),
    },
    {
      key: 'outstandingAmountVnd',
      header: t('finance.outstanding'),
      isNumeric: true,
      sortable: true,
      width: 160,
      render: (val: number) => <strong>{formatCurrencyVnd(val)}</strong>,
    },
    {
      key: 'dueDateUtc',
      header: t('finance.dueDate'),
      width: 140,
      sortable: true,
      render: (val: string) => formatDate(val),
    },
    {
      key: 'overdueDays',
      header: t('finance.overdueDays'),
      isNumeric: true,
      width: 140,
      render: (val: number) => (val > 0 ? `${formatNumber(val)} ngày` : '-'),
    },
    {
      key: 'actions',
      header: t('common.actions'),
      width: 120,
      render: (_: unknown, row: Receivable) => (
        <Button variant="ghost" size="sm" onClick={() => handlePayReceivable(row.id, row.outstandingAmountVnd)}>
          {t('finance.pay')}
        </Button>
      ),
    },
  ];

  const voucherColumns: Column<CashVoucher>[] = [
    { key: 'voucherCode', header: t('finance.voucherCode'), width: 170, sortable: true },
    {
      key: 'type',
      header: t('finance.voucherType'),
      width: 140,
      render: (val: number) =>
        val === 1 ? t('finance.voucherType.receipt') : t('finance.voucherType.payment'),
    },
    {
      key: 'status',
      header: t('common.status'),
      width: 130,
      render: (val: number) => {
        const cfg = VOUCHER_STATUS[val] ?? { label: 'N/A', variant: 'neutral' as const };
        return <Badge variant={cfg.variant}>{cfg.label}</Badge>;
      },
    },
    { key: 'customerName', header: t('finance.customer'), width: 180 },
    { key: 'partnerName', header: t('finance.partner'), width: 170 },
    {
      key: 'amountVnd',
      header: t('finance.amount'),
      isNumeric: true,
      sortable: true,
      width: 160,
      render: (val: number) => formatCurrencyVnd(val),
    },
    { key: 'paymentMethod', header: t('finance.paymentMethod'), width: 140 },
    { key: 'referenceNumber', header: t('finance.reference'), width: 160 },
    {
      key: 'voucherDateUtc',
      header: t('finance.voucherDate'),
      width: 140,
      sortable: true,
      render: (val: string) => formatDate(val),
    },
  ];

  const settlementColumns: Column<TripSettlement>[] = [
    { key: 'settlementCode', header: t('finance.settlementCode'), width: 170, sortable: true },
    { key: 'tripCode', header: t('finance.tripCode'), width: 150 },
    { key: 'driverName', header: t('finance.driverName'), width: 160 },
    {
      key: 'status',
      header: t('common.status'),
      width: 140,
      render: (val: number) => {
        const cfg = SETTLEMENT_STATUS[val] ?? { label: 'N/A', variant: 'neutral' as const };
        return <Badge variant={cfg.variant}>{cfg.label}</Badge>;
      },
    },
    {
      key: 'revenueVnd',
      header: t('finance.revenue'),
      isNumeric: true,
      sortable: true,
      width: 150,
      render: (val: number) => formatCurrencyVnd(val),
    },
    {
      key: 'fuelCostVnd',
      header: t('finance.fuelCost'),
      isNumeric: true,
      width: 130,
      render: (val: number) => formatCurrencyVnd(val),
    },
    {
      key: 'tollCostVnd',
      header: t('finance.tollCost'),
      isNumeric: true,
      width: 130,
      render: (val: number) => formatCurrencyVnd(val),
    },
    {
      key: 'totalCostVnd',
      header: t('finance.totalCost'),
      isNumeric: true,
      sortable: true,
      width: 150,
      render: (val: number) => formatCurrencyVnd(val),
    },
    {
      key: 'grossProfitVnd',
      header: t('finance.grossProfit'),
      isNumeric: true,
      sortable: true,
      width: 160,
      render: (val: number) => <strong>{formatCurrencyVnd(val)}</strong>,
    },
    {
      key: 'grossMarginPercent',
      header: t('finance.margin'),
      isNumeric: true,
      sortable: true,
      width: 120,
      render: (val: number) => `${formatNumber(val, 1)}%`,
    },
  ];

  const costNormColumns: Column<CostNorm>[] = [
    { key: 'normCode', header: t('finance.normCode'), width: 150, sortable: true },
    { key: 'name', header: t('finance.normName'), width: 220 },
    { key: 'vehicleType', header: t('finance.vehicleType'), width: 150 },
    { key: 'fromProvince', header: t('finance.origin'), width: 100 },
    { key: 'toProvince', header: t('finance.destination'), width: 110 },
    {
      key: 'amountVnd',
      header: t('finance.amount'),
      isNumeric: true,
      sortable: true,
      width: 150,
      render: (val: number) => formatCurrencyVnd(val),
    },
    {
      key: 'fuelLitrePer100Km',
      header: t('finance.fuelConsumption'),
      isNumeric: true,
      width: 160,
      render: (val: number) => `${formatNumber(val, 1)} L/100km`,
    },
    {
      key: 'fuelPriceVnd',
      header: t('finance.fuelPrice'),
      isNumeric: true,
      width: 140,
      render: (val: number) => formatCurrencyVnd(val),
    },
    {
      key: 'isActive',
      header: t('common.status'),
      width: 110,
      render: (val: boolean) =>
        val ? (
          <Badge variant="success">{t('status.active')}</Badge>
        ) : (
          <Badge variant="neutral">{t('status.inactive')}</Badge>
        ),
    },
  ];

  const budgetColumns: Column<OperatingBudget>[] = [
    { key: 'budgetCode', header: t('finance.budgetCode'), width: 160, sortable: true },
    { key: 'name', header: t('finance.budgetName'), width: 220 },
    { key: 'costCategory', header: t('finance.costCategory'), width: 170 },
    {
      key: 'status',
      header: t('common.status'),
      width: 140,
      render: (val: number) => {
        const cfg = BUDGET_STATUS[val] ?? { label: 'N/A', variant: 'neutral' as const };
        return <Badge variant={cfg.variant}>{cfg.label}</Badge>;
      },
    },
    {
      key: 'plannedAmountVnd',
      header: t('finance.planned'),
      isNumeric: true,
      sortable: true,
      width: 160,
      render: (val: number) => formatCurrencyVnd(val),
    },
    {
      key: 'actualAmountVnd',
      header: t('finance.actual'),
      isNumeric: true,
      sortable: true,
      width: 160,
      render: (val: number) => formatCurrencyVnd(val),
    },
    {
      key: 'committedAmountVnd',
      header: t('finance.committed'),
      isNumeric: true,
      width: 160,
      render: (val: number) => formatCurrencyVnd(val),
    },
    {
      key: 'varianceAmountVnd',
      header: t('finance.variance'),
      isNumeric: true,
      sortable: true,
      width: 150,
      render: (val: number) => formatCurrencyVnd(val),
    },
    {
      key: 'variancePercent',
      header: t('finance.variancePercent'),
      isNumeric: true,
      width: 160,
      render: (val: number) => `${formatNumber(val, 1)}%`,
    },
    {
      key: 'actions',
      header: t('common.actions'),
      width: 130,
      render: (_: unknown, row: OperatingBudget) => (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => handleUpdateBudgetActual(row.id, row.actualAmountVnd + 1000000)}
        >
          {t('finance.updateActual')}
        </Button>
      ),
    },
  ];

  const profitColumns: Column<ProfitAnalysis>[] = [
    {
      key: 'dimensionKey',
      header: t('finance.dimensionKey'),
      width: 170,
      sortable: true,
      render: (val: string, row: ProfitAnalysis) => (
        <div>
          <span className="vdbus-cell__primary">{val}</span>
          {row.dimensionName && <div className="vdbus-cell__sub">{row.dimensionName}</div>}
        </div>
      ),
    },
    {
      key: 'tripCount',
      header: t('finance.tripCount'),
      isNumeric: true,
      width: 110,
      render: (val: number) => formatNumber(val),
    },
    {
      key: 'totalDistanceKm',
      header: t('finance.totalDistance'),
      isNumeric: true,
      sortable: true,
      width: 140,
      render: (val: number) => `${formatNumber(val)} km`,
    },
    {
      key: 'revenueVnd',
      header: t('finance.revenue'),
      isNumeric: true,
      sortable: true,
      width: 160,
      render: (val: number) => formatCurrencyVnd(val),
    },
    {
      key: 'totalCostVnd',
      header: t('finance.totalCost'),
      isNumeric: true,
      sortable: true,
      width: 160,
      render: (val: number) => formatCurrencyVnd(val),
    },
    {
      key: 'grossProfitVnd',
      header: t('finance.grossProfit'),
      isNumeric: true,
      sortable: true,
      width: 160,
      render: (val: number) => <strong>{formatCurrencyVnd(val)}</strong>,
    },
    {
      key: 'grossMarginPercent',
      header: t('finance.margin'),
      isNumeric: true,
      sortable: true,
      width: 120,
      render: (val: number) => `${formatNumber(val, 1)}%`,
    },
    {
      key: 'revenuePerTripVnd',
      header: t('finance.revenuePerTrip'),
      isNumeric: true,
      width: 160,
      render: (val: number) => formatCurrencyVnd(val),
    },
    {
      key: 'costPerKmVnd',
      header: t('finance.costPerKm'),
      isNumeric: true,
      width: 150,
      render: (val: number) => formatCurrencyVnd(val),
    },
  ];

  const tabs = [
    { id: 'receivables', label: t('finance.tab.receivables'), count: receivables.length },
    { id: 'vouchers', label: t('finance.tab.vouchers'), count: vouchers.length },
    { id: 'settlements', label: t('finance.tab.settlements'), count: settlements.length },
    { id: 'cost-norms', label: t('finance.tab.costNorms'), count: costNorms.length },
    { id: 'budgets', label: t('finance.tab.budgets'), count: budgets.length },
    { id: 'profit', label: t('finance.tab.profit'), count: profitAnalysis.length },
  ];

  const renderTable = () => {
    const common = {
      isLoading,
      isError: Boolean(loadError),
      errorMessage: loadError ?? undefined,
      onRetry: fetchAll,
    };

    switch (activeTab) {
      case 'vouchers':
        return (
          <DataTable
            data={voucherTable.items}
            columns={voucherColumns}
            rowKey={(r) => r.id}
            {...common}
            sortColumn={voucherTable.sortColumn}
            sortDirection={voucherTable.sortDirection}
            onSort={voucherTable.toggleSort}
            emptyText={t('finance.noVoucher')}
            csvFileName={`vdbus-phieu-thu-chi-${new Date().toISOString().slice(0, 10)}.csv`}
            pagination={{
              pageIndex: voucherTable.pageIndex,
              pageSize: voucherTable.pageSize,
              totalItems: voucherTable.totalItems,
              onPageChange: voucherTable.setPageIndex,
              onPageSizeChange: voucherTable.setPageSize,
            }}
          />
        );
      case 'settlements':
        return (
          <DataTable
            data={settlementTable.items}
            columns={settlementColumns}
            rowKey={(r) => r.id}
            {...common}
            sortColumn={settlementTable.sortColumn}
            sortDirection={settlementTable.sortDirection}
            onSort={settlementTable.toggleSort}
            emptyText={t('finance.noSettlement')}
            csvFileName={`vdbus-quyet-toan-chuyen-${new Date().toISOString().slice(0, 10)}.csv`}
            pagination={{
              pageIndex: settlementTable.pageIndex,
              pageSize: settlementTable.pageSize,
              totalItems: settlementTable.totalItems,
              onPageChange: settlementTable.setPageIndex,
              onPageSizeChange: settlementTable.setPageSize,
            }}
          />
        );
      case 'cost-norms':
        return (
          <DataTable
            data={costNormTable.items}
            columns={costNormColumns}
            rowKey={(r) => r.id}
            {...common}
            sortColumn={costNormTable.sortColumn}
            sortDirection={costNormTable.sortDirection}
            onSort={costNormTable.toggleSort}
            emptyText={t('finance.noCostNorm')}
            csvFileName={`vdbus-dinh-muc-chi-phi-${new Date().toISOString().slice(0, 10)}.csv`}
            pagination={{
              pageIndex: costNormTable.pageIndex,
              pageSize: costNormTable.pageSize,
              totalItems: costNormTable.totalItems,
              onPageChange: costNormTable.setPageIndex,
              onPageSizeChange: costNormTable.setPageSize,
            }}
          />
        );
      case 'budgets':
        return (
          <DataTable
            data={budgetTable.items}
            columns={budgetColumns}
            rowKey={(r) => r.id}
            {...common}
            sortColumn={budgetTable.sortColumn}
            sortDirection={budgetTable.sortDirection}
            onSort={budgetTable.toggleSort}
            emptyText={t('finance.noBudget')}
            csvFileName={`vdbus-ngan-sach-${new Date().toISOString().slice(0, 10)}.csv`}
            pagination={{
              pageIndex: budgetTable.pageIndex,
              pageSize: budgetTable.pageSize,
              totalItems: budgetTable.totalItems,
              onPageChange: budgetTable.setPageIndex,
              onPageSizeChange: budgetTable.setPageSize,
            }}
          />
        );
      case 'profit':
        return (
          <DataTable
            data={profitTable.items}
            columns={profitColumns}
            rowKey={(r) => r.id}
            {...common}
            sortColumn={profitTable.sortColumn}
            sortDirection={profitTable.sortDirection}
            onSort={profitTable.toggleSort}
            emptyText={t('finance.noProfitAnalysis')}
            csvFileName={`vdbus-phan-tich-loi-nhuan-${new Date().toISOString().slice(0, 10)}.csv`}
            pagination={{
              pageIndex: profitTable.pageIndex,
              pageSize: profitTable.pageSize,
              totalItems: profitTable.totalItems,
              onPageChange: profitTable.setPageIndex,
              onPageSizeChange: profitTable.setPageSize,
            }}
          />
        );
      default:
        return (
          <DataTable
            data={receivableTable.items}
            columns={receivableColumns}
            rowKey={(r) => r.id}
            {...common}
            sortColumn={receivableTable.sortColumn}
            sortDirection={receivableTable.sortDirection}
            onSort={receivableTable.toggleSort}
            emptyText={t('finance.noReceivable')}
            csvFileName={`vdbus-cong-no-phai-thu-${new Date().toISOString().slice(0, 10)}.csv`}
            pagination={{
              pageIndex: receivableTable.pageIndex,
              pageSize: receivableTable.pageSize,
              totalItems: receivableTable.totalItems,
              onPageChange: receivableTable.setPageIndex,
              onPageSizeChange: receivableTable.setPageSize,
            }}
          />
        );
    }
  };

  return (
    <div className="vdbus-page">
      <PageHeader
        title={t('finance.title')}
        subtitle={t('finance.subtitle')}
        breadcrumbs={[{ label: t('nav.group.finance') }, { label: t('nav.finance') }]}
        actions={
          <>
            <Button variant="outline" size="sm" onClick={fetchAll} disabled={isLoading}>
              <IconRefresh size={14} /> {t('common.refresh')}
            </Button>
            {activeTab === 'vouchers' && (
              <Button variant="primary" size="sm" onClick={() => setIsModalOpen(true)}>
                <IconPlus size={14} /> {t('finance.createVoucher')}
              </Button>
            )}
            {activeTab === 'settlements' && (
              <Button variant="primary" size="sm" onClick={handleSettleTrip}>
                <IconPlus size={14} /> {t('finance.createSettlement')}
              </Button>
            )}
          </>
        }
      />

      <Banner variant="info" title={t('finance.title')}>
        {t('finance.subtitle')}
      </Banner>

      <Tabs
        items={tabs}
        activeId={activeTab}
        onChange={(id) => setActiveTab(id)}
        className="vdbus-page__tabs"
      />

      {activeTab === 'profit' && (
        <div className="vdbus-filter-bar">
          <FormField label={t('finance.dimension')}>
            <Select
              value={profitDimension}
              onChange={(e) => setProfitDimension(e.target.value)}
              options={[
                { value: '1', label: t(DIMENSIONS[1]) },
                { value: '2', label: t(DIMENSIONS[2]) },
                { value: '3', label: t(DIMENSIONS[3]) },
                { value: '4', label: t(DIMENSIONS[4]) },
              ]}
            />
          </FormField>
        </div>
      )}

      <div className="vdbus-panel">{renderTable()}</div>

      {/* Modal tạo phiếu thu */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={t('finance.createVoucher')}
        footer={
          <>
            <Button variant="ghost" onClick={() => setIsModalOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button variant="primary" onClick={handleCreateVoucher} disabled={isSaving}>
              {isSaving ? t('app.loading') : t('common.save')}
            </Button>
          </>
        }
      >
        <div className="vdbus-form">
          <FormField label={t('finance.customer')} required>
            <Input
              value={formCustomerName}
              onChange={(e) => setFormCustomerName(e.target.value)}
              placeholder="Công ty ABC Logistics"
            />
          </FormField>

          <FormField label={t('finance.invoiceCode')}>
            <Input
              value={formInvoiceCode}
              onChange={(e) => setFormInvoiceCode(e.target.value)}
              placeholder="INV-2026-001"
            />
          </FormField>

          <FormField label={t('finance.amount')} required>
            <Input
              type="number"
              value={formAmount}
              onChange={(e) => setFormAmount(e.target.value)}
              isTabular
            />
          </FormField>

          <FormField label={t('finance.dueDate')}>
            <Input
              type="date"
              value={formDueDate}
              onChange={(e) => setFormDueDate(e.target.value)}
            />
          </FormField>

          <FormField label={t('finance.paymentMethod')}>
            <Select
              value={formPaymentMethod}
              onChange={(e) => setFormPaymentMethod(e.target.value)}
              options={[
                { value: 'Cash', label: t('finance.method.cash') },
                { value: 'Transfer', label: t('finance.method.transfer') },
                { value: 'Card', label: t('finance.method.card') },
                { value: 'VietQR', label: 'VietQR' },
              ]}
            />
          </FormField>

          <FormField label={t('finance.reference')}>
            <Input
              value={formReference}
              onChange={(e) => setFormReference(e.target.value)}
              placeholder="FT2026-001"
            />
          </FormField>

          <FormField label={t('common.description')}>
            <Input
              value={formDescription}
              onChange={(e) => setFormDescription(e.target.value)}
              placeholder={t('common.description')}
            />
          </FormField>
        </div>
      </Modal>
    </div>
  );
};
