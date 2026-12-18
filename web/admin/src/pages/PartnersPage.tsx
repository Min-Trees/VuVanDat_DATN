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
  partnersService,
  type TransportPartner,
  type PartnerContract,
  type SubcontractOrder,
  type PartnerCapability,
  type PartnerReconciliation,
  type PartnerPayable,
  type PartnerEvaluation,
} from '../services/apiService.modules';
import { useDataTable } from '../hooks/useDataTable';
import '../styles/Page.scss';

const CONTRACT_STATUS: Record<number, { label: string; variant: 'neutral' | 'info' | 'success' | 'warning' | 'error' }> = {
  1: { label: 'Nháp', variant: 'neutral' },
  2: { label: 'Đang hiệu lực', variant: 'success' },
  3: { label: 'Tạm dừng', variant: 'warning' },
  4: { label: 'Hết hạn', variant: 'neutral' },
  5: { label: 'Chấm dứt', variant: 'error' },
};

const SUBCONTRACT_STATUS: Record<number, { label: string; variant: 'neutral' | 'info' | 'success' | 'warning' | 'error' }> = {
  1: { label: 'Đề nghị', variant: 'warning' },
  2: { label: 'Đã giao', variant: 'info' },
  3: { label: 'Đang thực hiện', variant: 'info' },
  4: { label: 'Hoàn thành', variant: 'success' },
  5: { label: 'Hủy', variant: 'error' },
};

const PAYABLE_STATUS: Record<number, { label: string; variant: 'neutral' | 'info' | 'success' | 'warning' | 'error' }> = {
  1: { label: 'Chờ thanh toán', variant: 'warning' },
  2: { label: 'Thanh toán một phần', variant: 'info' },
  3: { label: 'Đã thanh toán', variant: 'success' },
  4: { label: 'Quá hạn', variant: 'error' },
};

const RECON_STATUS: Record<string, { label: string; variant: 'neutral' | 'info' | 'success' | 'warning' | 'error' }> = {
  Draft: { label: 'Nháp', variant: 'neutral' },
  Reconciled: { label: 'Đã đối soát', variant: 'success' },
  Disputed: { label: 'Tranh chấp', variant: 'error' },
};

export const PartnersPage: React.FC = () => {
  const { t, formatNumber, formatCurrencyVnd, formatDate } = useI18n();
  const { addToast } = useToast();
  const [activeTab, setActiveTab] = useState('partners');

  const [partners, setPartners] = useState<TransportPartner[]>([]);
  const [contracts, setContracts] = useState<PartnerContract[]>([]);
  const [subcontracts, setSubcontracts] = useState<SubcontractOrder[]>([]);
  const [capabilities, setCapabilities] = useState<PartnerCapability[]>([]);
  const [reconciliations, setReconciliations] = useState<PartnerReconciliation[]>([]);
  const [payables, setPayables] = useState<PartnerPayable[]>([]);
  const [evaluations, setEvaluations] = useState<PartnerEvaluation[]>([]);

  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // Form state - tạo đối tác
  const [formName, setFormName] = useState('');
  const [formTaxCode, setFormTaxCode] = useState('');
  const [formAddress, setFormAddress] = useState('');
  const [formProvince, setFormProvince] = useState('HN');
  const [formContactName, setFormContactName] = useState('');
  const [formContactPhone, setFormContactPhone] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formVehicleCount, setFormVehicleCount] = useState('0');
  const [formDriverCount, setFormDriverCount] = useState('0');
  const [formCreditLimit, setFormCreditLimit] = useState('0');
  const [formPaymentTerm, setFormPaymentTerm] = useState('30');

  const partnerTable = useDataTable<TransportPartner>({ initialData: partners, initialPageSize: 10 });
  const contractTable = useDataTable<PartnerContract>({ initialData: contracts, initialPageSize: 10 });
  const subcontractTable = useDataTable<SubcontractOrder>({ initialData: subcontracts, initialPageSize: 10 });
  const capabilityTable = useDataTable<PartnerCapability>({ initialData: capabilities, initialPageSize: 10 });
  const reconciliationTable = useDataTable<PartnerReconciliation>({
    initialData: reconciliations,
    initialPageSize: 10,
  });
  const payableTable = useDataTable<PartnerPayable>({ initialData: payables, initialPageSize: 10 });
  const evaluationTable = useDataTable<PartnerEvaluation>({ initialData: evaluations, initialPageSize: 10 });

  const fetchAll = async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const [p, c, sc, cap, rec, pay, ev] = await Promise.all([
        partnersService.getPartners(),
        partnersService.getContracts(),
        partnersService.getSubcontracts(),
        partnersService.getCapabilities(),
        partnersService.getReconciliations(),
        partnersService.getPayables(),
        partnersService.getEvaluations(),
      ]);
      setPartners(p);
      setContracts(c);
      setSubcontracts(sc);
      setCapabilities(cap);
      setReconciliations(rec);
      setPayables(pay);
      setEvaluations(ev);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Không thể tải dữ liệu đối tác.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const resetForm = () => {
    setFormName('');
    setFormTaxCode('');
    setFormAddress('');
    setFormProvince('HN');
    setFormContactName('');
    setFormContactPhone('');
    setFormEmail('');
    setFormVehicleCount('0');
    setFormDriverCount('0');
    setFormCreditLimit('0');
    setFormPaymentTerm('30');
  };

  const handleCreatePartner = async () => {
    if (!formName.trim()) {
      addToast(t('common.required'), 'error');
      return;
    }
    setIsSaving(true);
    try {
      await partnersService.createPartner({
        partnerCode: `PTR-${Date.now().toString().slice(-6)}`,
        name: formName,
        type: 1,
        taxCode: formTaxCode,
        address: formAddress,
        province: formProvince,
        contactName: formContactName,
        contactPhone: formContactPhone,
        email: formEmail,
        vehicleCount: Number(formVehicleCount || 0),
        driverCount: Number(formDriverCount || 0),
        creditLimitVnd: Number(formCreditLimit || 0),
        paymentTermDays: Number(formPaymentTerm || 0),
        isActive: true,
      });
      addToast(t('partners.partnerCreated'), 'success');
      setIsModalOpen(false);
      resetForm();
      await fetchAll();
    } catch (err) {
      addToast(err instanceof Error ? err.message : t('app.error'), 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleCreateSubcontract = async () => {
    try {
      const targetPartner = partners[0];
      if (!targetPartner) {
        addToast('Chưa có đối tác vận tải để tạo hợp đồng thuê ngoài.', 'warning');
        return;
      }
      await partnersService.createSubcontract({
        subcontractCode: `SC-${Date.now().toString().slice(-6)}`,
        partnerId: targetPartner.id,
        partnerName: targetPartner.name,
        orderCode: 'ORD-001',
        status: 1,
        fromLocation: 'Hà Nội',
        toLocation: 'TP.HCM',
        distanceKm: 1500,
        weightKg: 5000,
        vehicleType: 'MediumTruck',
        quotedAmountVnd: 5000000,
      });
      addToast(t('partners.subcontractCreated'), 'success');
      await fetchAll();
    } catch (err) {
      addToast(err instanceof Error ? err.message : t('app.error'), 'error');
    }
  };

  const handlePayPayable = async (payableId: string, amount: number) => {
    try {
      await partnersService.payPayable(payableId, amount);
      addToast(t('partners.paid'), 'success');
      await fetchAll();
    } catch (err) {
      addToast(err instanceof Error ? err.message : t('app.error'), 'error');
    }
  };

  const handleEvaluate = async () => {
    try {
      const targetPartner = partners[0];
      if (!targetPartner) {
        addToast('Chưa có đối tác vận tải để đánh giá.', 'warning');
        return;
      }
      await partnersService.evaluatePartner({
        partnerId: targetPartner.id,
        partnerName: targetPartner.name,
        periodStartUtc: new Date(Date.now() - 30 * 86400000).toISOString(),
        periodEndUtc: new Date().toISOString(),
      });
      addToast(t('partners.evaluated'), 'success');
      await fetchAll();
    } catch (err) {
      addToast(err instanceof Error ? err.message : t('app.error'), 'error');
    }
  };

  const partnerColumns: Column<TransportPartner>[] = [
    { key: 'partnerCode', header: t('partners.partnerCode'), width: 140, sortable: true },
    { key: 'name', header: t('partners.partnerName'), width: 220 },
    { key: 'taxCode', header: t('partners.taxCode'), width: 150 },
    { key: 'province', header: t('partners.province'), width: 110 },
    {
      key: 'contactName',
      header: t('partners.contact'),
      width: 170,
      render: (val: string, row: TransportPartner) => (
        <div>
          <span className="vdbus-cell__primary">{val || '-'}</span>
          {row.contactPhone && <div className="vdbus-cell__sub">{row.contactPhone}</div>}
        </div>
      ),
    },
    {
      key: 'vehicleCount',
      header: t('partners.vehicleCount'),
      isNumeric: true,
      width: 130,
      render: (val: number) => formatNumber(val),
    },
    {
      key: 'driverCount',
      header: t('partners.driverCount'),
      isNumeric: true,
      width: 120,
      render: (val: number) => formatNumber(val),
    },
    {
      key: 'creditLimitVnd',
      header: t('partners.creditLimit'),
      isNumeric: true,
      sortable: true,
      width: 150,
      render: (val: number) => formatCurrencyVnd(val),
    },
    {
      key: 'paymentTermDays',
      header: t('partners.paymentTerm'),
      isNumeric: true,
      width: 130,
      render: (val: number) => `${formatNumber(val)} ngày`,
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

  const contractColumns: Column<PartnerContract>[] = [
    { key: 'contractCode', header: t('partners.contractCode'), width: 160, sortable: true },
    { key: 'partnerName', header: t('partners.partnerName'), width: 200 },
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
      header: t('partners.rate'),
      isNumeric: true,
      sortable: true,
      width: 150,
      render: (val: number, row: PartnerContract) => `${formatCurrencyVnd(val)}/${row.rateUnit}`,
    },
    {
      key: 'minimumCommitmentVnd',
      header: t('partners.minCommitment'),
      isNumeric: true,
      width: 170,
      render: (val: number) => formatCurrencyVnd(val),
    },
    {
      key: 'fuelSurchargePercent',
      header: t('partners.fuelSurcharge'),
      isNumeric: true,
      width: 140,
      render: (val: number) => `${formatNumber(val, 1)}%`,
    },
    {
      key: 'effectiveToUtc',
      header: t('partners.expiry'),
      width: 140,
      sortable: true,
      render: (val: string) => formatDate(val),
    },
  ];

  const subcontractColumns: Column<SubcontractOrder>[] = [
    { key: 'subcontractCode', header: t('partners.subcontractCode'), width: 170, sortable: true },
    { key: 'partnerName', header: t('partners.partnerName'), width: 190 },
    { key: 'orderCode', header: t('partners.orderCode'), width: 150 },
    {
      key: 'status',
      header: t('common.status'),
      width: 150,
      render: (val: number) => {
        const cfg = SUBCONTRACT_STATUS[val] ?? { label: 'N/A', variant: 'neutral' as const };
        return <Badge variant={cfg.variant}>{cfg.label}</Badge>;
      },
    },
    { key: 'fromLocation', header: t('partners.origin'), width: 150 },
    { key: 'toLocation', header: t('partners.destination'), width: 150 },
    {
      key: 'distanceKm',
      header: t('partners.distance'),
      isNumeric: true,
      sortable: true,
      width: 120,
      render: (val: number) => `${formatNumber(val)} km`,
    },
    {
      key: 'weightKg',
      header: t('partners.weight'),
      isNumeric: true,
      width: 120,
      render: (val: number) => `${formatNumber(val)} kg`,
    },
    {
      key: 'quotedAmountVnd',
      header: t('partners.quotedAmount'),
      isNumeric: true,
      sortable: true,
      width: 150,
      render: (val: number) => formatCurrencyVnd(val),
    },
    {
      key: 'actualAmountVnd',
      header: t('partners.actualAmount'),
      isNumeric: true,
      sortable: true,
      width: 150,
      render: (val: number) => formatCurrencyVnd(val),
    },
  ];

  const capabilityColumns: Column<PartnerCapability>[] = [
    { key: 'partnerName', header: t('partners.partnerName'), width: 190, sortable: true },
    { key: 'vehicleType', header: t('partners.vehicleType'), width: 150 },
    { key: 'province', header: t('partners.province'), width: 110 },
    { key: 'routeCode', header: t('partners.routeCode'), width: 140 },
    {
      key: 'vehicleCount',
      header: t('partners.vehicleCount'),
      isNumeric: true,
      width: 130,
      render: (val: number) => formatNumber(val),
    },
    {
      key: 'maxPayloadKg',
      header: t('partners.maxPayload'),
      isNumeric: true,
      width: 140,
      render: (val: number) => `${formatNumber(val)} kg`,
    },
    {
      key: 'pricePerKmVnd',
      header: t('partners.pricePerKm'),
      isNumeric: true,
      sortable: true,
      width: 140,
      render: (val: number) => formatCurrencyVnd(val),
    },
    {
      key: 'supportsRefrigeration',
      header: t('partners.refrigeration'),
      width: 140,
      render: (val: boolean) =>
        val ? (
          <Badge variant="success">{t('partners.yes')}</Badge>
        ) : (
          <Badge variant="neutral">{t('partners.no')}</Badge>
        ),
    },
  ];

  const reconciliationColumns: Column<PartnerReconciliation>[] = [
    { key: 'reconciliationCode', header: t('partners.reconciliationCode'), width: 180, sortable: true },
    { key: 'partnerName', header: t('partners.partnerName'), width: 190 },
    {
      key: 'subcontractCount',
      header: t('partners.subcontractCount'),
      isNumeric: true,
      width: 150,
      render: (val: number) => formatNumber(val),
    },
    {
      key: 'freightAmountVnd',
      header: t('partners.freightAmount'),
      isNumeric: true,
      sortable: true,
      width: 150,
      render: (val: number) => formatCurrencyVnd(val),
    },
    {
      key: 'fuelSurchargeVnd',
      header: t('partners.fuelSurchargeAmount'),
      isNumeric: true,
      width: 170,
      render: (val: number) => formatCurrencyVnd(val),
    },
    {
      key: 'totalAmountVnd',
      header: t('partners.totalAmount'),
      isNumeric: true,
      sortable: true,
      width: 160,
      render: (val: number) => formatCurrencyVnd(val),
    },
    {
      key: 'outstandingAmountVnd',
      header: t('partners.outstanding'),
      isNumeric: true,
      sortable: true,
      width: 160,
      render: (val: number) => <strong>{formatCurrencyVnd(val)}</strong>,
    },
    {
      key: 'status',
      header: t('common.status'),
      width: 140,
      render: (val: string) => {
        const cfg = RECON_STATUS[val] ?? { label: val, variant: 'neutral' as const };
        return <Badge variant={cfg.variant}>{cfg.label}</Badge>;
      },
    },
  ];

  const payableColumns: Column<PartnerPayable>[] = [
    { key: 'partnerName', header: t('partners.partnerName'), width: 190, sortable: true },
    {
      key: 'amountVnd',
      header: t('partners.amount'),
      isNumeric: true,
      sortable: true,
      width: 160,
      render: (val: number) => formatCurrencyVnd(val),
    },
    {
      key: 'paidAmountVnd',
      header: t('partners.paidAmount'),
      isNumeric: true,
      width: 150,
      render: (val: number) => formatCurrencyVnd(val),
    },
    {
      key: 'outstandingAmountVnd',
      header: t('partners.outstanding'),
      isNumeric: true,
      sortable: true,
      width: 160,
      render: (val: number) => <strong>{formatCurrencyVnd(val)}</strong>,
    },
    {
      key: 'status',
      header: t('common.status'),
      width: 160,
      render: (val: number) => {
        const cfg = PAYABLE_STATUS[val] ?? { label: 'N/A', variant: 'neutral' as const };
        return <Badge variant={cfg.variant}>{cfg.label}</Badge>;
      },
    },
    {
      key: 'dueDateUtc',
      header: t('partners.dueDate'),
      width: 140,
      sortable: true,
      render: (val: string) => formatDate(val),
    },
    {
      key: 'actions',
      header: t('common.actions'),
      width: 120,
      render: (_: unknown, row: PartnerPayable) => (
        <Button variant="ghost" size="sm" onClick={() => handlePayPayable(row.id, row.outstandingAmountVnd)}>
          {t('partners.pay')}
        </Button>
      ),
    },
  ];

  const evaluationColumns: Column<PartnerEvaluation>[] = [
    { key: 'partnerName', header: t('partners.partnerName'), width: 190, sortable: true },
    {
      key: 'onTimeRatePercent',
      header: t('partners.onTimeRate'),
      isNumeric: true,
      sortable: true,
      width: 140,
      render: (val: number) => `${formatNumber(val, 1)}%`,
    },
    {
      key: 'slaScore',
      header: t('partners.slaScore'),
      isNumeric: true,
      sortable: true,
      width: 130,
      render: (val: number) => formatNumber(val, 1),
    },
    {
      key: 'qualityScore',
      header: t('partners.qualityScore'),
      isNumeric: true,
      width: 150,
      render: (val: number) => formatNumber(val, 1),
    },
    {
      key: 'priceCompetitivenessScore',
      header: t('partners.priceScore'),
      isNumeric: true,
      width: 150,
      render: (val: number) => formatNumber(val, 1),
    },
    {
      key: 'overallScore',
      header: t('partners.overallScore'),
      isNumeric: true,
      sortable: true,
      width: 150,
      render: (val: number) => <strong>{formatNumber(val, 1)}</strong>,
    },
    {
      key: 'grade',
      header: t('partners.grade'),
      width: 110,
      render: (val: string) => <Badge variant="info">{val}</Badge>,
    },
    {
      key: 'incidentCount',
      header: t('partners.incidentCount'),
      isNumeric: true,
      width: 140,
      render: (val: number) => formatNumber(val),
    },
  ];

  const tabs = [
    { id: 'partners', label: t('partners.tab.partners'), count: partners.length },
    { id: 'contracts', label: t('partners.tab.contracts'), count: contracts.length },
    { id: 'subcontracts', label: t('partners.tab.subcontracts'), count: subcontracts.length },
    { id: 'capabilities', label: t('partners.tab.capabilities'), count: capabilities.length },
    { id: 'reconciliations', label: t('partners.tab.reconciliations'), count: reconciliations.length },
    { id: 'payables', label: t('partners.tab.payables'), count: payables.length },
    { id: 'evaluations', label: t('partners.tab.evaluations'), count: evaluations.length },
  ];

  const renderTable = () => {
    const common = {
      isLoading,
      isError: Boolean(loadError),
      errorMessage: loadError ?? undefined,
      onRetry: fetchAll,
    };

    switch (activeTab) {
      case 'contracts':
        return (
          <DataTable
            data={contractTable.items}
            columns={contractColumns}
            rowKey={(r) => r.id}
            {...common}
            sortColumn={contractTable.sortColumn}
            sortDirection={contractTable.sortDirection}
            onSort={contractTable.toggleSort}
            emptyText={t('partners.noContract')}
            csvFileName={`vdbus-hop-dong-doi-tac-${new Date().toISOString().slice(0, 10)}.csv`}
            pagination={{
              pageIndex: contractTable.pageIndex,
              pageSize: contractTable.pageSize,
              totalItems: contractTable.totalItems,
              onPageChange: contractTable.setPageIndex,
              onPageSizeChange: contractTable.setPageSize,
            }}
          />
        );
      case 'subcontracts':
        return (
          <DataTable
            data={subcontractTable.items}
            columns={subcontractColumns}
            rowKey={(r) => r.id}
            {...common}
            sortColumn={subcontractTable.sortColumn}
            sortDirection={subcontractTable.sortDirection}
            onSort={subcontractTable.toggleSort}
            emptyText={t('partners.noSubcontract')}
            csvFileName={`vdbus-don-thau-${new Date().toISOString().slice(0, 10)}.csv`}
            pagination={{
              pageIndex: subcontractTable.pageIndex,
              pageSize: subcontractTable.pageSize,
              totalItems: subcontractTable.totalItems,
              onPageChange: subcontractTable.setPageIndex,
              onPageSizeChange: subcontractTable.setPageSize,
            }}
          />
        );
      case 'capabilities':
        return (
          <DataTable
            data={capabilityTable.items}
            columns={capabilityColumns}
            rowKey={(r) => r.id}
            {...common}
            sortColumn={capabilityTable.sortColumn}
            sortDirection={capabilityTable.sortDirection}
            onSort={capabilityTable.toggleSort}
            emptyText={t('partners.noCapability')}
            csvFileName={`vdbus-nang-luc-${new Date().toISOString().slice(0, 10)}.csv`}
            pagination={{
              pageIndex: capabilityTable.pageIndex,
              pageSize: capabilityTable.pageSize,
              totalItems: capabilityTable.totalItems,
              onPageChange: capabilityTable.setPageIndex,
              onPageSizeChange: capabilityTable.setPageSize,
            }}
          />
        );
      case 'reconciliations':
        return (
          <DataTable
            data={reconciliationTable.items}
            columns={reconciliationColumns}
            rowKey={(r) => r.id}
            {...common}
            sortColumn={reconciliationTable.sortColumn}
            sortDirection={reconciliationTable.sortDirection}
            onSort={reconciliationTable.toggleSort}
            emptyText={t('partners.noReconciliation')}
            csvFileName={`vdbus-doi-soat-${new Date().toISOString().slice(0, 10)}.csv`}
            pagination={{
              pageIndex: reconciliationTable.pageIndex,
              pageSize: reconciliationTable.pageSize,
              totalItems: reconciliationTable.totalItems,
              onPageChange: reconciliationTable.setPageIndex,
              onPageSizeChange: reconciliationTable.setPageSize,
            }}
          />
        );
      case 'payables':
        return (
          <DataTable
            data={payableTable.items}
            columns={payableColumns}
            rowKey={(r) => r.id}
            {...common}
            sortColumn={payableTable.sortColumn}
            sortDirection={payableTable.sortDirection}
            onSort={payableTable.toggleSort}
            emptyText={t('partners.noPayable')}
            csvFileName={`vdbus-cong-no-phai-tra-${new Date().toISOString().slice(0, 10)}.csv`}
            pagination={{
              pageIndex: payableTable.pageIndex,
              pageSize: payableTable.pageSize,
              totalItems: payableTable.totalItems,
              onPageChange: payableTable.setPageIndex,
              onPageSizeChange: payableTable.setPageSize,
            }}
          />
        );
      case 'evaluations':
        return (
          <DataTable
            data={evaluationTable.items}
            columns={evaluationColumns}
            rowKey={(r) => r.id}
            {...common}
            sortColumn={evaluationTable.sortColumn}
            sortDirection={evaluationTable.sortDirection}
            onSort={evaluationTable.toggleSort}
            emptyText={t('partners.noEvaluation')}
            csvFileName={`vdbus-danh-gia-doi-tac-${new Date().toISOString().slice(0, 10)}.csv`}
            pagination={{
              pageIndex: evaluationTable.pageIndex,
              pageSize: evaluationTable.pageSize,
              totalItems: evaluationTable.totalItems,
              onPageChange: evaluationTable.setPageIndex,
              onPageSizeChange: evaluationTable.setPageSize,
            }}
          />
        );
      default:
        return (
          <DataTable
            data={partnerTable.items}
            columns={partnerColumns}
            rowKey={(r) => r.id}
            {...common}
            sortColumn={partnerTable.sortColumn}
            sortDirection={partnerTable.sortDirection}
            onSort={partnerTable.toggleSort}
            emptyText={t('partners.noPartner')}
            csvFileName={`vdbus-doi-tac-${new Date().toISOString().slice(0, 10)}.csv`}
            pagination={{
              pageIndex: partnerTable.pageIndex,
              pageSize: partnerTable.pageSize,
              totalItems: partnerTable.totalItems,
              onPageChange: partnerTable.setPageIndex,
              onPageSizeChange: partnerTable.setPageSize,
            }}
          />
        );
    }
  };

  return (
    <div className="vdbus-page">
      <PageHeader
        title={t('partners.title')}
        subtitle={t('partners.subtitle')}
        breadcrumbs={[{ label: t('nav.group.partners') }, { label: t('nav.partners') }]}
        actions={
          <>
            <Button variant="outline" size="sm" onClick={fetchAll} disabled={isLoading}>
              <IconRefresh size={14} /> {t('common.refresh')}
            </Button>
            {activeTab === 'partners' && (
              <Button variant="primary" size="sm" onClick={() => setIsModalOpen(true)}>
                <IconPlus size={14} /> {t('partners.createPartner')}
              </Button>
            )}
            {activeTab === 'subcontracts' && (
              <Button variant="primary" size="sm" onClick={handleCreateSubcontract}>
                <IconPlus size={14} /> {t('partners.createSubcontract')}
              </Button>
            )}
            {activeTab === 'evaluations' && (
              <Button variant="primary" size="sm" onClick={handleEvaluate}>
                <IconRefresh size={14} /> {t('partners.evaluate')}
              </Button>
            )}
          </>
        }
      />

      <Banner variant="info" title={t('partners.title')}>
        {t('partners.subtitle')}
      </Banner>

      <Tabs
        items={tabs}
        activeId={activeTab}
        onChange={(id) => setActiveTab(id)}
        className="vdbus-page__tabs"
      />

      <div className="vdbus-panel">{renderTable()}</div>

      {/* Modal tạo đối tác */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={t('partners.createPartner')}
        footer={
          <>
            <Button variant="ghost" onClick={() => setIsModalOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button variant="primary" onClick={handleCreatePartner} disabled={isSaving}>
              {isSaving ? t('app.loading') : t('common.save')}
            </Button>
          </>
        }
      >
        <div className="vdbus-form">
          <FormField label={t('partners.partnerName')} required>
            <Input
              value={formName}
              onChange={(e) => setFormName(e.target.value)}
              placeholder="Công ty TNHH Vận tải ABC"
            />
          </FormField>

          <FormField label={t('partners.taxCode')}>
            <Input
              value={formTaxCode}
              onChange={(e) => setFormTaxCode(e.target.value)}
              placeholder="0101234567"
            />
          </FormField>

          <FormField label={t('common.address')}>
            <Input
              value={formAddress}
              onChange={(e) => setFormAddress(e.target.value)}
              placeholder="Số 5 Đường Trần Hưng Đạo, Hà Nội"
            />
          </FormField>

          <FormField label={t('partners.province')}>
            <Select
              value={formProvince}
              onChange={(e) => setFormProvince(e.target.value)}
              options={[
                { value: 'HN', label: 'Hà Nội' },
                { value: 'HCM', label: 'TP. Hồ Chí Minh' },
                { value: 'DN', label: 'Đà Nẵng' },
                { value: 'HP', label: 'Hải Phòng' },
              ]}
            />
          </FormField>

          <FormField label={t('partners.contact')}>
            <Input
              value={formContactName}
              onChange={(e) => setFormContactName(e.target.value)}
              placeholder="Trần Văn B"
            />
          </FormField>

          <FormField label={t('common.phone')}>
            <Input
              value={formContactPhone}
              onChange={(e) => setFormContactPhone(e.target.value)}
              placeholder="0912345678"
            />
          </FormField>

          <FormField label={t('common.email')}>
            <Input
              type="email"
              value={formEmail}
              onChange={(e) => setFormEmail(e.target.value)}
              placeholder="contact@partner.vn"
            />
          </FormField>

          <FormField label={t('partners.vehicleCount')}>
            <Input
              type="number"
              value={formVehicleCount}
              onChange={(e) => setFormVehicleCount(e.target.value)}
              isTabular
            />
          </FormField>

          <FormField label={t('partners.driverCount')}>
            <Input
              type="number"
              value={formDriverCount}
              onChange={(e) => setFormDriverCount(e.target.value)}
              isTabular
            />
          </FormField>

          <FormField label={t('partners.creditLimit')}>
            <Input
              type="number"
              value={formCreditLimit}
              onChange={(e) => setFormCreditLimit(e.target.value)}
              isTabular
            />
          </FormField>

          <FormField label={t('partners.paymentTerm')}>
            <Input
              type="number"
              value={formPaymentTerm}
              onChange={(e) => setFormPaymentTerm(e.target.value)}
              isTabular
            />
          </FormField>
        </div>
      </Modal>
    </div>
  );
};
