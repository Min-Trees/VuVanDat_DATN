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
  commerceService,
  type Lead,
  type LeadActivity,
  type TransportRequest,
  type Quotation,
  type TransportContract,
  type ContractAmendment,
  type ServicePrice,
  type Surcharge,
  type DiscountPolicy,
  type ServiceLevelAgreement,
} from '../services/apiService.modules';
import { useDataTable } from '../hooks/useDataTable';
import { customersService, type Customer } from '../services/apiService';
import '../styles/Page.scss';

const LEAD_STATUS: Record<number, { label: string; variant: 'neutral' | 'info' | 'success' | 'warning' | 'error' }> = {
  1: { label: 'Mới', variant: 'info' },
  2: { label: 'Đã liên hệ', variant: 'info' },
  3: { label: 'Đủ điều kiện', variant: 'success' },
  4: { label: 'Đã gửi báo giá', variant: 'warning' },
  5: { label: 'Thắng', variant: 'success' },
  6: { label: 'Thua', variant: 'neutral' },
};

const REQUEST_STATUS: Record<number, { label: string; variant: 'neutral' | 'info' | 'success' | 'warning' | 'error' }> = {
  1: { label: 'Nháp', variant: 'neutral' },
  2: { label: 'Đã tiếp nhận', variant: 'info' },
  3: { label: 'Đang báo giá', variant: 'warning' },
  4: { label: 'Đã duyệt', variant: 'success' },
  5: { label: 'Từ chối', variant: 'error' },
  6: { label: 'Đã chuyển đơn', variant: 'success' },
};

const QUOTATION_STATUS: Record<number, { label: string; variant: 'neutral' | 'info' | 'success' | 'warning' | 'error' }> = {
  1: { label: 'Nháp', variant: 'neutral' },
  2: { label: 'Đã gửi', variant: 'info' },
  3: { label: 'Đã xem', variant: 'info' },
  4: { label: 'Chấp nhận', variant: 'success' },
  5: { label: 'Từ chối', variant: 'error' },
  6: { label: 'Hết hạn', variant: 'warning' },
};

const CONTRACT_STATUS: Record<number, { label: string; variant: 'neutral' | 'info' | 'success' | 'warning' | 'error' }> = {
  1: { label: 'Nháp', variant: 'neutral' },
  2: { label: 'Đang hiệu lực', variant: 'success' },
  3: { label: 'Tạm dừng', variant: 'warning' },
  4: { label: 'Hết hạn', variant: 'neutral' },
  5: { label: 'Chấm dứt', variant: 'error' },
};

const SURCHARGE_STATUS: Record<number, { label: string; variant: 'neutral' | 'info' | 'success' | 'warning' | 'error' }> = {
  1: { label: 'Nháp', variant: 'neutral' },
  2: { label: 'Chờ duyệt', variant: 'warning' },
  3: { label: 'Đã duyệt', variant: 'success' },
  4: { label: 'Từ chối', variant: 'error' },
  5: { label: 'Đã vào hóa đơn', variant: 'info' },
};

export const CommercePage: React.FC = () => {
  const { t, formatNumber, formatCurrencyVnd, formatDate } = useI18n();
  const { addToast } = useToast();
  const [activeTab, setActiveTab] = useState('leads');

  const [leads, setLeads] = useState<Lead[]>([]);
  const [requests, setRequests] = useState<TransportRequest[]>([]);
  const [quotations, setQuotations] = useState<Quotation[]>([]);
  const [contracts, setContracts] = useState<TransportContract[]>([]);
  const [amendments, setAmendments] = useState<ContractAmendment[]>([]);
  const [prices, setPrices] = useState<ServicePrice[]>([]);
  const [surcharges, setSurcharges] = useState<Surcharge[]>([]);
  const [discounts, setDiscounts] = useState<DiscountPolicy[]>([]);
  const [slas, setSlas] = useState<ServiceLevelAgreement[]>([]);
  const [activities, setActivities] = useState<LeadActivity[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);

  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [selectedLeadId, setSelectedLeadId] = useState<string | null>(null);

  // Form state
  const [formCompany, setFormCompany] = useState('');
  const [formContact, setFormContact] = useState('');
  const [formPhone, setFormPhone] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formSource, setFormSource] = useState('Website');
  const [formPriority, setFormPriority] = useState('2');
  const [formEstimatedValue, setFormEstimatedValue] = useState('');
  const [formNotes, setFormNotes] = useState('');

  const leadTable = useDataTable<Lead>({ initialData: leads, initialPageSize: 10 });
  const requestTable = useDataTable<TransportRequest>({ initialData: requests, initialPageSize: 10 });
  const quotationTable = useDataTable<Quotation>({ initialData: quotations, initialPageSize: 10 });
  const contractTable = useDataTable<TransportContract>({ initialData: contracts, initialPageSize: 10 });
  const priceTable = useDataTable<ServicePrice>({ initialData: prices, initialPageSize: 10 });
  const surchargeTable = useDataTable<Surcharge>({ initialData: surcharges, initialPageSize: 10 });
  const discountTable = useDataTable<DiscountPolicy>({ initialData: discounts, initialPageSize: 10 });
  const slaTable = useDataTable<ServiceLevelAgreement>({ initialData: slas, initialPageSize: 10 });
  const activityTable = useDataTable<LeadActivity>({ initialData: activities, initialPageSize: 5 });

  const fetchAll = async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const [l, r, q, c, p, s, d, sl, custs] = await Promise.all([
        commerceService.getLeads(),
        commerceService.getTransportRequests(),
        commerceService.getQuotations(),
        commerceService.getContracts(),
        commerceService.getServicePrices(),
        commerceService.getSurcharges(),
        commerceService.getDiscountPolicies(),
        commerceService.getSlas(),
        customersService.getCustomers().catch(() => []),
      ]);
      setLeads(l);
      setRequests(r);
      setQuotations(q);
      setContracts(c);
      setPrices(p);
      setSurcharges(s);
      setDiscounts(d);
      setSlas(sl);
      setCustomers(custs);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Không thể tải dữ liệu kinh doanh.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadLeadActivities = async (leadId: string) => {
    setSelectedLeadId(leadId);
    try {
      const acts = await commerceService.getLeadActivities(leadId);
      setActivities(acts);
    } catch {
      setActivities([]);
    }
  };

  const resetForm = () => {
    setFormCompany('');
    setFormContact('');
    setFormPhone('');
    setFormEmail('');
    setFormSource('Website');
    setFormPriority('2');
    setFormEstimatedValue('');
    setFormNotes('');
  };

  const handleCreateLead = async () => {
    if (!formCompany.trim()) {
      addToast(t('common.required'), 'error');
      return;
    }
    setIsSaving(true);
    try {
      await commerceService.createLead({
        companyName: formCompany,
        contactName: formContact,
        phoneNumber: formPhone,
        email: formEmail,
        source: formSource,
        priority: Number(formPriority),
        estimatedValueVnd: Number(formEstimatedValue || 0),
        notes: formNotes,
        isActive: true,
      });
      addToast(t('commerce.leadCreated'), 'success');
      setIsModalOpen(false);
      resetForm();
      await fetchAll();
    } catch (err) {
      addToast(err instanceof Error ? err.message : t('app.error'), 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleAdvanceLead = async (lead: Lead, nextStatus: number) => {
    try {
      await commerceService.updateLeadStatus(lead.id, nextStatus);
      addToast(t('common.success'), 'success');
      await fetchAll();
    } catch (err) {
      addToast(err instanceof Error ? err.message : t('app.error'), 'error');
    }
  };

  const handleCreateRequest = async () => {
    try {
      await commerceService.createTransportRequest({
        customerName: 'Khách hàng mới',
        pickupAddress: 'Kho khách hàng',
        deliveryAddress: 'Điểm giao nhận',
        requiredPickupAtUtc: new Date().toISOString(),
        weightKg: 0,
        volumeCbm: 0,
        status: 1,
        contactPerson: formContact,
        contactPhone: formPhone,
      });
      addToast(t('commerce.requestCreated'), 'success');
      await fetchAll();
    } catch (err) {
      addToast(err instanceof Error ? err.message : t('app.error'), 'error');
    }
  };

  const handleCalculateQuotation = async () => {
    try {
      const targetCustomer = customers[0];
      if (!targetCustomer) {
        addToast('Chưa có khách hàng B2B trong hệ thống để tính báo giá.', 'warning');
        return;
      }
      const calc = await commerceService.calculateQuotation({
        customerId: targetCustomer.id,
        distanceKm: 150,
        weightKg: 5000,
        vehicleType: 'MediumTruck',
        cargoType: 'HANG-KHON',
        taxPercent: 10,
      });
      addToast(`${t('commerce.estimatedPrice')}: ${formatCurrencyVnd(calc.totalAmountVnd)}`, 'success');
    } catch (err) {
      addToast(err instanceof Error ? err.message : t('app.error'), 'error');
    }
  };

  const handleCreateContract = async () => {
    try {
      const targetCustomer = customers[0];
      if (!targetCustomer) {
        addToast('Chưa có khách hàng B2B để tạo hợp đồng.', 'warning');
        return;
      }
      await commerceService.createContract({
        customerName: targetCustomer.name,
        customerId: targetCustomer.id,
        type: 2,
        status: 1,
        effectiveFromUtc: new Date().toISOString(),
        effectiveToUtc: new Date(Date.now() + 365 * 86400000).toISOString(),
        rateAmountVnd: 12000,
        rateUnit: 'km',
        paymentTermDays: 30,
      });
      addToast(t('commerce.contractCreated'), 'success');
      await fetchAll();
    } catch (err) {
      addToast(err instanceof Error ? err.message : t('app.error'), 'error');
    }
  };

  const handleLoadAmendments = async (contractId: string) => {
    try {
      const list = await commerceService.getAmendments(contractId);
      setAmendments(list);
      addToast(t('commerce.amendmentsLoaded'), 'success');
    } catch {
      setAmendments([]);
    }
  };

  const leadColumns: Column<Lead>[] = [
    { key: 'companyName', header: t('commerce.company'), sortable: true, width: 200 },
    {
      key: 'contactName',
      header: t('commerce.contact'),
      width: 150,
      render: (val: string, row: Lead) => (
        <div>
          <span className="vdbus-cell__primary">{val || '-'}</span>
          {row.phoneNumber && <div className="vdbus-cell__sub">{row.phoneNumber}</div>}
        </div>
      ),
    },
    { key: 'source', header: t('commerce.source'), width: 110 },
    {
      key: 'status',
      header: t('common.status'),
      width: 130,
      render: (val: number) => {
        const cfg = LEAD_STATUS[val] ?? { label: 'N/A', variant: 'neutral' as const };
        return <Badge variant={cfg.variant}>{cfg.label}</Badge>;
      },
    },
    {
      key: 'estimatedValueVnd',
      header: t('commerce.dealValue'),
      isNumeric: true,
      sortable: true,
      width: 150,
      render: (val: number) => formatCurrencyVnd(val),
    },
    {
      key: 'lastContactedAtUtc',
      header: t('commerce.lastContact'),
      width: 130,
      sortable: true,
      render: (val: string | null) => (val ? formatDate(val) : '-'),
    },
    {
      key: 'actions',
      header: t('common.actions'),
      width: 180,
      render: (_: unknown, row: Lead) => (
        <div className="vdbus-cell__actions">
          <Button variant="ghost" size="sm" onClick={() => loadLeadActivities(row.id)}>
            {t('commerce.activity')}
          </Button>
          {row.status < 5 && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => handleAdvanceLead(row, row.status + 1)}
            >
              {t('commerce.advance')}
            </Button>
          )}
        </div>
      ),
    },
  ];

  const requestColumns: Column<TransportRequest>[] = [
    { key: 'requestCode', header: t('commerce.requestCode'), width: 160, sortable: true },
    { key: 'customerName', header: t('commerce.customer'), width: 170 },
    {
      key: 'status',
      header: t('common.status'),
      width: 140,
      render: (val: number) => {
        const cfg = REQUEST_STATUS[val] ?? { label: 'N/A', variant: 'neutral' as const };
        return <Badge variant={cfg.variant}>{cfg.label}</Badge>;
      },
    },
    { key: 'pickupAddress', header: t('commerce.pickup'), width: 180 },
    { key: 'deliveryAddress', header: t('commerce.delivery'), width: 180 },
    {
      key: 'weightKg',
      header: t('commerce.weight'),
      isNumeric: true,
      sortable: true,
      width: 110,
      render: (val: number) => `${formatNumber(val)} kg`,
    },
    {
      key: 'requiredPickupAtUtc',
      header: t('commerce.pickupDate'),
      width: 140,
      sortable: true,
      render: (val: string) => formatDate(val),
    },
  ];

  const quotationColumns: Column<Quotation>[] = [
    { key: 'quotationCode', header: t('commerce.quotationCode'), width: 160, sortable: true },
    { key: 'customerName', header: t('commerce.customer'), width: 170 },
    {
      key: 'status',
      header: t('common.status'),
      width: 130,
      render: (val: number) => {
        const cfg = QUOTATION_STATUS[val] ?? { label: 'N/A', variant: 'neutral' as const };
        return <Badge variant={cfg.variant}>{cfg.label}</Badge>;
      },
    },
    {
      key: 'freightAmountVnd',
      header: t('commerce.freight'),
      isNumeric: true,
      sortable: true,
      width: 140,
      render: (val: number) => formatCurrencyVnd(val),
    },
    {
      key: 'discountAmountVnd',
      header: t('commerce.discount'),
      isNumeric: true,
      sortable: true,
      width: 130,
      render: (val: number) => formatCurrencyVnd(val),
    },
    {
      key: 'totalAmountVnd',
      header: t('commerce.total'),
      isNumeric: true,
      sortable: true,
      width: 150,
      render: (val: number) => <strong>{formatCurrencyVnd(val)}</strong>,
    },
    {
      key: 'createdAtUtc',
      header: t('common.createdAt'),
      width: 130,
      sortable: true,
      render: (val: string) => formatDate(val),
    },
  ];

  const contractColumns: Column<TransportContract>[] = [
    { key: 'contractCode', header: t('commerce.contractCode'), width: 160, sortable: true },
    { key: 'customerName', header: t('commerce.customer'), width: 180 },
    {
      key: 'status',
      header: t('common.status'),
      width: 140,
      render: (val: number) => {
        const cfg = CONTRACT_STATUS[val] ?? { label: 'N/A', variant: 'neutral' as const };
        return <Badge variant={cfg.variant}>{cfg.label}</Badge>;
      },
    },
    {
      key: 'rateAmountVnd',
      header: t('commerce.rate'),
      isNumeric: true,
      sortable: true,
      width: 140,
      render: (val: number, row: TransportContract) => `${formatCurrencyVnd(val)}/${row.rateUnit}`,
    },
    {
      key: 'discountPercent',
      header: t('commerce.discountPct'),
      isNumeric: true,
      width: 110,
      render: (val: number) => `${formatNumber(val, 1)}%`,
    },
    {
      key: 'effectiveToUtc',
      header: t('commerce.expiry'),
      width: 130,
      sortable: true,
      render: (val: string) => formatDate(val),
    },
    {
      key: 'actions',
      header: t('common.actions'),
      width: 130,
      render: (_: unknown, row: TransportContract) => (
        <Button variant="ghost" size="sm" onClick={() => handleLoadAmendments(row.id)}>
          {t('commerce.amendments')}
        </Button>
      ),
    },
  ];

  const priceColumns: Column<ServicePrice>[] = [
    { key: 'priceCode', header: t('commerce.priceCode'), width: 170, sortable: true },
    { key: 'name', header: t('commerce.priceName'), width: 230 },
    {
      key: 'baseAmountVnd',
      header: t('commerce.basePrice'),
      isNumeric: true,
      sortable: true,
      width: 140,
      render: (val: number) => formatCurrencyVnd(val),
    },
    {
      key: 'perKmAmountVnd',
      header: t('commerce.perKm'),
      isNumeric: true,
      sortable: true,
      width: 130,
      render: (val: number) => formatCurrencyVnd(val),
    },
    {
      key: 'minChargeAmountVnd',
      header: t('commerce.minCharge'),
      isNumeric: true,
      sortable: true,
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

  const surchargeColumns: Column<Surcharge>[] = [
    { key: 'surchargeCode', header: t('commerce.surchargeCode'), width: 160, sortable: true },
    { key: 'name', header: t('commerce.surchargeName'), width: 220 },
    {
      key: 'rateAmountVnd',
      header: t('commerce.rate'),
      isNumeric: true,
      sortable: true,
      width: 140,
      render: (val: number, row: Surcharge) => `${formatCurrencyVnd(val)}/${row.unit}`,
    },
    {
      key: 'freeThreshold',
      header: t('commerce.freeThreshold'),
      isNumeric: true,
      width: 120,
      render: (val: number) => formatNumber(val),
    },
    {
      key: 'status',
      header: t('common.status'),
      width: 140,
      render: (val: number) => {
        const cfg = SURCHARGE_STATUS[val] ?? { label: 'N/A', variant: 'neutral' as const };
        return <Badge variant={cfg.variant}>{cfg.label}</Badge>;
      },
    },
  ];

  const discountColumns: Column<DiscountPolicy>[] = [
    { key: 'policyCode', header: t('commerce.policyCode'), width: 170, sortable: true },
    { key: 'name', header: t('commerce.policyName'), width: 260 },
    {
      key: 'discountPercent',
      header: t('commerce.discountPct'),
      isNumeric: true,
      sortable: true,
      width: 130,
      render: (val: number) => `${formatNumber(val, 1)}%`,
    },
    {
      key: 'minVolumeTon',
      header: t('commerce.minVolume'),
      isNumeric: true,
      width: 130,
      render: (val: number) => `${formatNumber(val)} t`,
    },
    {
      key: 'status',
      header: t('common.status'),
      width: 110,
      render: (val: number) =>
        val === 2 ? (
          <Badge variant="success">{t('status.active')}</Badge>
        ) : (
          <Badge variant="neutral">{t('status.inactive')}</Badge>
        ),
    },
  ];

  const slaColumns: Column<ServiceLevelAgreement>[] = [
    { key: 'slaCode', header: t('commerce.slaCode'), width: 140, sortable: true },
    { key: 'name', header: t('commerce.slaName'), width: 220 },
    { key: 'customerName', header: t('commerce.customer'), width: 180 },
    {
      key: 'deliveryTimeCommitmentHours',
      header: t('commerce.commitmentHours'),
      isNumeric: true,
      sortable: true,
      width: 150,
      render: (val: number) => `${formatNumber(val)}h`,
    },
    {
      key: 'onTimeDeliveryRatePercent',
      header: t('commerce.onTimeTarget'),
      isNumeric: true,
      sortable: true,
      width: 140,
      render: (val: number) => `${formatNumber(val, 1)}%`,
    },
    {
      key: 'penaltyAmountVnd',
      header: t('commerce.penalty'),
      isNumeric: true,
      sortable: true,
      width: 140,
      render: (val: number) => formatCurrencyVnd(val),
    },
  ];

  const activityColumns: Column<LeadActivity>[] = [
    { key: 'activityType', header: t('commerce.activityType'), width: 120 },
    { key: 'title', header: t('commerce.activityTitle'), width: 220 },
    { key: 'description', header: t('common.description') },
    {
      key: 'performedAtUtc',
      header: t('commerce.performedAt'),
      width: 150,
      sortable: true,
      render: (val: string) => formatDate(val),
    },
  ];

  const tabs = [
    { id: 'leads', label: t('commerce.tab.leads'), count: leads.length },
    { id: 'requests', label: t('commerce.tab.requests'), count: requests.length },
    { id: 'quotations', label: t('commerce.tab.quotations'), count: quotations.length },
    { id: 'contracts', label: t('commerce.tab.contracts'), count: contracts.length },
    { id: 'prices', label: t('commerce.tab.prices'), count: prices.length },
    { id: 'surcharges', label: t('commerce.tab.surcharges'), count: surcharges.length },
    { id: 'discounts', label: t('commerce.tab.discounts'), count: discounts.length },
    { id: 'slas', label: t('commerce.tab.slas'), count: slas.length },
    { id: 'activities', label: t('commerce.tab.activities'), count: activities.length },
  ];

  const renderTable = () => {
    switch (activeTab) {
      case 'requests':
        return (
          <DataTable
            data={requestTable.items}
            columns={requestColumns}
            rowKey={(r) => r.id}
            isLoading={isLoading}
            isError={Boolean(loadError)}
            errorMessage={loadError ?? undefined}
            onRetry={fetchAll}
            sortColumn={requestTable.sortColumn}
            sortDirection={requestTable.sortDirection}
            onSort={requestTable.toggleSort}
            emptyText={t('commerce.noRequest')}
            csvFileName={`vdbus-yeu-cau-van-chuyen-${new Date().toISOString().slice(0, 10)}.csv`}
            pagination={{
              pageIndex: requestTable.pageIndex,
              pageSize: requestTable.pageSize,
              totalItems: requestTable.totalItems,
              onPageChange: requestTable.setPageIndex,
              onPageSizeChange: requestTable.setPageSize,
            }}
          />
        );
      case 'quotations':
        return (
          <DataTable
            data={quotationTable.items}
            columns={quotationColumns}
            rowKey={(r) => r.id}
            isLoading={isLoading}
            isError={Boolean(loadError)}
            errorMessage={loadError ?? undefined}
            onRetry={fetchAll}
            sortColumn={quotationTable.sortColumn}
            sortDirection={quotationTable.sortDirection}
            onSort={quotationTable.toggleSort}
            emptyText={t('commerce.noQuotation')}
            csvFileName={`vdbus-bao-gia-${new Date().toISOString().slice(0, 10)}.csv`}
            pagination={{
              pageIndex: quotationTable.pageIndex,
              pageSize: quotationTable.pageSize,
              totalItems: quotationTable.totalItems,
              onPageChange: quotationTable.setPageIndex,
              onPageSizeChange: quotationTable.setPageSize,
            }}
          />
        );
      case 'contracts':
        return (
          <DataTable
            data={contractTable.items}
            columns={contractColumns}
            rowKey={(r) => r.id}
            isLoading={isLoading}
            isError={Boolean(loadError)}
            errorMessage={loadError ?? undefined}
            onRetry={fetchAll}
            sortColumn={contractTable.sortColumn}
            sortDirection={contractTable.sortDirection}
            onSort={contractTable.toggleSort}
            emptyText={t('commerce.noContract')}
            csvFileName={`vdbus-hop-dong-${new Date().toISOString().slice(0, 10)}.csv`}
            pagination={{
              pageIndex: contractTable.pageIndex,
              pageSize: contractTable.pageSize,
              totalItems: contractTable.totalItems,
              onPageChange: contractTable.setPageIndex,
              onPageSizeChange: contractTable.setPageSize,
            }}
          />
        );
      case 'prices':
        return (
          <DataTable
            data={priceTable.items}
            columns={priceColumns}
            rowKey={(r) => r.id}
            isLoading={isLoading}
            isError={Boolean(loadError)}
            errorMessage={loadError ?? undefined}
            onRetry={fetchAll}
            sortColumn={priceTable.sortColumn}
            sortDirection={priceTable.sortDirection}
            onSort={priceTable.toggleSort}
            emptyText={t('commerce.noPrice')}
            csvFileName={`vdbus-bang-gia-${new Date().toISOString().slice(0, 10)}.csv`}
            pagination={{
              pageIndex: priceTable.pageIndex,
              pageSize: priceTable.pageSize,
              totalItems: priceTable.totalItems,
              onPageChange: priceTable.setPageIndex,
              onPageSizeChange: priceTable.setPageSize,
            }}
          />
        );
      case 'surcharges':
        return (
          <DataTable
            data={surchargeTable.items}
            columns={surchargeColumns}
            rowKey={(r) => r.id}
            isLoading={isLoading}
            isError={Boolean(loadError)}
            errorMessage={loadError ?? undefined}
            onRetry={fetchAll}
            sortColumn={surchargeTable.sortColumn}
            sortDirection={surchargeTable.sortDirection}
            onSort={surchargeTable.toggleSort}
            emptyText={t('commerce.noSurcharge')}
            csvFileName={`vdbus-phu-phi-${new Date().toISOString().slice(0, 10)}.csv`}
            pagination={{
              pageIndex: surchargeTable.pageIndex,
              pageSize: surchargeTable.pageSize,
              totalItems: surchargeTable.totalItems,
              onPageChange: surchargeTable.setPageIndex,
              onPageSizeChange: surchargeTable.setPageSize,
            }}
          />
        );
      case 'discounts':
        return (
          <DataTable
            data={discountTable.items}
            columns={discountColumns}
            rowKey={(r) => r.id}
            isLoading={isLoading}
            isError={Boolean(loadError)}
            errorMessage={loadError ?? undefined}
            onRetry={fetchAll}
            sortColumn={discountTable.sortColumn}
            sortDirection={discountTable.sortDirection}
            onSort={discountTable.toggleSort}
            emptyText={t('commerce.noDiscount')}
            csvFileName={`vdbus-chiet-khau-${new Date().toISOString().slice(0, 10)}.csv`}
            pagination={{
              pageIndex: discountTable.pageIndex,
              pageSize: discountTable.pageSize,
              totalItems: discountTable.totalItems,
              onPageChange: discountTable.setPageIndex,
              onPageSizeChange: discountTable.setPageSize,
            }}
          />
        );
      case 'slas':
        return (
          <DataTable
            data={slaTable.items}
            columns={slaColumns}
            rowKey={(r) => r.id}
            isLoading={isLoading}
            isError={Boolean(loadError)}
            errorMessage={loadError ?? undefined}
            onRetry={fetchAll}
            sortColumn={slaTable.sortColumn}
            sortDirection={slaTable.sortDirection}
            onSort={slaTable.toggleSort}
            emptyText={t('commerce.noSla')}
            csvFileName={`vdbus-sla-${new Date().toISOString().slice(0, 10)}.csv`}
            pagination={{
              pageIndex: slaTable.pageIndex,
              pageSize: slaTable.pageSize,
              totalItems: slaTable.totalItems,
              onPageChange: slaTable.setPageIndex,
              onPageSizeChange: slaTable.setPageSize,
            }}
          />
        );
      case 'activities':
        return (
          <DataTable
            data={activityTable.items}
            columns={activityColumns}
            rowKey={(r) => r.id}
            isLoading={isLoading}
            emptyText={
              selectedLeadId ? t('commerce.noActivity') : t('commerce.selectLeadFirst')
            }
            csvFileName={`vdbus-hoi-dong-${new Date().toISOString().slice(0, 10)}.csv`}
            pagination={{
              pageIndex: activityTable.pageIndex,
              pageSize: activityTable.pageSize,
              totalItems: activityTable.totalItems,
              onPageChange: activityTable.setPageIndex,
              onPageSizeChange: activityTable.setPageSize,
            }}
          />
        );
      default:
        return (
          <DataTable
            data={leadTable.items}
            columns={leadColumns}
            rowKey={(r) => r.id}
            isLoading={isLoading}
            isError={Boolean(loadError)}
            errorMessage={loadError ?? undefined}
            onRetry={fetchAll}
            sortColumn={leadTable.sortColumn}
            sortDirection={leadTable.sortDirection}
            onSort={leadTable.toggleSort}
            emptyText={t('commerce.noLead')}
            csvFileName={`vdbus-crm-${new Date().toISOString().slice(0, 10)}.csv`}
            pagination={{
              pageIndex: leadTable.pageIndex,
              pageSize: leadTable.pageSize,
              totalItems: leadTable.totalItems,
              onPageChange: leadTable.setPageIndex,
              onPageSizeChange: leadTable.setPageSize,
            }}
          />
        );
    }
  };

  return (
    <div className="vdbus-page">
      <PageHeader
        title={t('commerce.title')}
        subtitle={t('commerce.subtitle')}
        breadcrumbs={[{ label: t('nav.group.commerce') }, { label: t('nav.commerce') }]}
        actions={
          <>
            <Button variant="outline" size="sm" onClick={fetchAll} disabled={isLoading}>
              <IconRefresh size={14} /> {t('common.refresh')}
            </Button>
            {activeTab === 'requests' && (
              <Button variant="primary" size="sm" onClick={handleCreateRequest}>
                <IconPlus size={14} /> {t('commerce.createRequest')}
              </Button>
            )}
            {activeTab === 'quotations' && (
              <Button variant="outline" size="sm" onClick={handleCalculateQuotation}>
                {t('commerce.calculatePrice')}
              </Button>
            )}
            {activeTab === 'contracts' && (
              <Button variant="primary" size="sm" onClick={handleCreateContract}>
                <IconPlus size={14} /> {t('commerce.createContract')}
              </Button>
            )}
            {activeTab === 'leads' && (
              <Button variant="primary" size="sm" onClick={() => setIsModalOpen(true)}>
                <IconPlus size={14} /> {t('commerce.createLead')}
              </Button>
            )}
          </>
        }
      />

      <Banner variant="info" title={t('commerce.title')}>
        {t('commerce.subtitle')}
      </Banner>

      <Tabs
        items={tabs}
        activeId={activeTab}
        onChange={(id) => setActiveTab(id)}
        className="vdbus-page__tabs"
      />

      <div className="vdbus-panel">{renderTable()}</div>

      {amendments.length > 0 && activeTab === 'contracts' && (
        <div className="vdbus-panel">
          <h3 className="vdbus-panel__title">{t('commerce.amendments')}</h3>
          <DataTable
            data={amendments}
            columns={[
              { key: 'amendmentNumber', header: t('commerce.amendmentNo'), width: 120 },
              { key: 'title', header: t('commerce.amendmentTitle'), width: 240 },
              {
                key: 'newRateAmountVnd',
                header: t('commerce.newRate'),
                isNumeric: true,
                width: 160,
                render: (val: number) => formatCurrencyVnd(val),
              },
              {
                key: 'effectiveFromUtc',
                header: t('commerce.effectiveFrom'),
                width: 140,
                render: (val: string) => formatDate(val),
              },
            ]}
            rowKey={(r) => r.id}
            emptyText={t('commerce.noAmendment')}
          />
        </div>
      )}

      {/* Modal tạo lead CRM */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={t('commerce.createLead')}
        footer={
          <>
            <Button variant="ghost" onClick={() => setIsModalOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button variant="primary" onClick={handleCreateLead} disabled={isSaving}>
              {isSaving ? t('app.loading') : t('common.save')}
            </Button>
          </>
        }
      >
        <div className="vdbus-form">
          <FormField label={t('commerce.company')} required>
            <Input
              value={formCompany}
              onChange={(e) => setFormCompany(e.target.value)}
              placeholder="Công ty ABC Logistics"
            />
          </FormField>

          <FormField label={t('commerce.contact')}>
            <Input
              value={formContact}
              onChange={(e) => setFormContact(e.target.value)}
              placeholder="Nguyễn Văn A"
            />
          </FormField>

          <FormField label={t('commerce.phone')}>
            <Input
              value={formPhone}
              onChange={(e) => setFormPhone(e.target.value)}
              placeholder="0912345678"
            />
          </FormField>

          <FormField label={t('commerce.email')}>
            <Input
              type="email"
              value={formEmail}
              onChange={(e) => setFormEmail(e.target.value)}
              placeholder="contact@company.vn"
            />
          </FormField>

          <FormField label={t('commerce.source')}>
            <Select
              value={formSource}
              onChange={(e) => setFormSource(e.target.value)}
              options={[
                { value: 'Website', label: 'Website' },
                { value: 'Referral', label: 'Giới thiệu' },
                { value: 'Exhibition', label: 'Hội chợ' },
                { value: 'ColdCall', label: 'Gọi lạnh' },
                { value: 'Partner', label: 'Đối tác' },
              ]}
            />
          </FormField>

          <FormField label={t('commerce.priority')}>
            <Select
              value={formPriority}
              onChange={(e) => setFormPriority(e.target.value)}
              options={[
                { value: '1', label: t('commerce.priority.low') },
                { value: '2', label: t('commerce.priority.medium') },
                { value: '3', label: t('commerce.priority.high') },
                { value: '4', label: t('commerce.priority.critical') },
              ]}
            />
          </FormField>

          <FormField label={t('commerce.dealValue')}>
            <Input
              type="number"
              value={formEstimatedValue}
              onChange={(e) => setFormEstimatedValue(e.target.value)}
              placeholder="50000000"
              isTabular
            />
          </FormField>

          <FormField label={t('common.notes')}>
            <Input
              value={formNotes}
              onChange={(e) => setFormNotes(e.target.value)}
              placeholder={t('common.description')}
            />
          </FormField>
        </div>
      </Modal>
    </div>
  );
};
