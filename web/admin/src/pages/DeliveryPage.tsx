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
  IconSearch,
  useToast,
} from '@vdbus/design-system';
import { useI18n } from '../i18n/i18nContext';
import {
  deliveryService,
  type Waybill,
  type DeliveryNote,
  type ElectronicSignature,
  type PackageItem,
  type PackageCode,
  type ReturnGoods,
  type CargoIncident,
  type CodTransaction,
  type TransitWarehouse,
  type WarehouseTransaction,
} from '../services/apiService.modules';
import { useDataTable } from '../hooks/useDataTable';
import { useAuth } from '../auth/AuthContext';
import '../styles/Page.scss';

const WAYBILL_STATUS: Record<number, { label: string; variant: 'neutral' | 'info' | 'success' | 'warning' | 'error' }> = {
  1: { label: 'Nháp', variant: 'neutral' },
  2: { label: 'Đã phát hành', variant: 'info' },
  3: { label: 'Đang vận chuyển', variant: 'info' },
  4: { label: 'Đã giao', variant: 'success' },
  5: { label: 'Giao thất bại', variant: 'error' },
  6: { label: 'Trả lại', variant: 'warning' },
};

const NOTE_STATUS: Record<number, { label: string; variant: 'neutral' | 'info' | 'success' | 'warning' | 'error' }> = {
  1: { label: 'Nháp', variant: 'neutral' },
  2: { label: 'Đã lập', variant: 'info' },
  3: { label: 'Đã ký', variant: 'success' },
  4: { label: 'Có sai lệch', variant: 'warning' },
  5: { label: 'Đã đối soát', variant: 'success' },
};

const RETURN_STATUS: Record<number, { label: string; variant: 'neutral' | 'info' | 'success' | 'warning' | 'error' }> = {
  1: { label: 'Yêu cầu trả hàng', variant: 'warning' },
  2: { label: 'Đã duyệt', variant: 'info' },
  3: { label: 'Đang vận chuyển', variant: 'info' },
  4: { label: 'Đã nhận lại', variant: 'success' },
  5: { label: 'Hoàn tiền', variant: 'success' },
  6: { label: 'Từ chối', variant: 'error' },
};

const INCIDENT_STATUS: Record<string | number, { label: string; variant: 'neutral' | 'info' | 'success' | 'warning' | 'error' }> = {
  1: { label: 'Mới ghi nhận', variant: 'error' },
  Open: { label: 'Mới ghi nhận', variant: 'error' },
  2: { label: 'Đang điều tra', variant: 'warning' },
  Investigating: { label: 'Đang điều tra', variant: 'warning' },
  3: { label: 'Đã giải quyết', variant: 'info' },
  Resolved: { label: 'Đã giải quyết', variant: 'info' },
  4: { label: 'Đã đóng', variant: 'success' },
  Closed: { label: 'Đã đóng', variant: 'success' },
  5: { label: 'Từ chối', variant: 'neutral' },
  Rejected: { label: 'Từ chối', variant: 'neutral' },
};

const COD_STATUS: Record<number, { label: string; variant: 'neutral' | 'info' | 'success' | 'warning' | 'error' }> = {
  1: { label: 'Đã thu', variant: 'info' },
  2: { label: 'Đã bàn giao', variant: 'warning' },
  3: { label: 'Đã đối soát', variant: 'success' },
  4: { label: 'Sai lệch', variant: 'error' },
};

export const DeliveryPage: React.FC = () => {
  const { t, formatNumber, formatCurrencyVnd, formatDate } = useI18n();
  const { addToast } = useToast();
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState('waybills');

  const [waybills, setWaybills] = useState<Waybill[]>([]);
  const [notes, setNotes] = useState<DeliveryNote[]>([]);
  const [signatures, setSignatures] = useState<ElectronicSignature[]>([]);
  const [packages, setPackages] = useState<PackageItem[]>([]);
  const [codes, setCodes] = useState<PackageCode[]>([]);
  const [returns, setReturns] = useState<ReturnGoods[]>([]);
  const [incidents, setIncidents] = useState<CargoIncident[]>([]);
  const [codTxns, setCodTxns] = useState<CodTransaction[]>([]);
  const [warehouses, setWarehouses] = useState<TransitWarehouse[]>([]);
  const [warehouseTxns, setWarehouseTxns] = useState<WarehouseTransaction[]>([]);

  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isScanModalOpen, setIsScanModalOpen] = useState(false);
  const [scanCodeValue, setScanCodeValue] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  // Form state - tạo vận đơn
  const [formSender, setFormSender] = useState('');
  const [formSenderPhone, setFormSenderPhone] = useState('');
  const [formSenderAddress, setFormSenderAddress] = useState('');
  const [formRecipient, setFormRecipient] = useState('');
  const [formRecipientPhone, setFormRecipientPhone] = useState('');
  const [formRecipientAddress, setFormRecipientAddress] = useState('');
  const [formOrigin, setFormOrigin] = useState('HN');
  const [formDestination, setFormDestination] = useState('HCM');
  const [formWeight, setFormWeight] = useState('0');
  const [formVolume, setFormVolume] = useState('0');
  const [formPackages, setFormPackages] = useState('1');
  const [formFreight, setFormFreight] = useState('0');
  const [formCod, setFormCod] = useState('0');

  const waybillTable = useDataTable<Waybill>({ initialData: waybills, initialPageSize: 10 });
  const noteTable = useDataTable<DeliveryNote>({ initialData: notes, initialPageSize: 10 });
  const signatureTable = useDataTable<ElectronicSignature>({ initialData: signatures, initialPageSize: 10 });
  const packageTable = useDataTable<PackageItem>({ initialData: packages, initialPageSize: 10 });
  const codeTable = useDataTable<PackageCode>({ initialData: codes, initialPageSize: 10 });
  const returnTable = useDataTable<ReturnGoods>({ initialData: returns, initialPageSize: 10 });
  const incidentTable = useDataTable<CargoIncident>({ initialData: incidents, initialPageSize: 10 });
  const codTable = useDataTable<CodTransaction>({ initialData: codTxns, initialPageSize: 10 });
  const warehouseTable = useDataTable<TransitWarehouse>({ initialData: warehouses, initialPageSize: 10 });
  const warehouseTxnTable = useDataTable<WarehouseTransaction>({ initialData: warehouseTxns, initialPageSize: 10 });

  const fetchAll = async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const [w, n, sig, p, c, r, i, cod, wh, wtx] = await Promise.all([
        deliveryService.getWaybills(),
        deliveryService.getDeliveryNotes(),
        deliveryService.getSignatures(),
        deliveryService.getPackages(),
        deliveryService.getPackageCodes(),
        deliveryService.getReturns(),
        deliveryService.getIncidents(),
        deliveryService.getCodTransactions(),
        deliveryService.getWarehouses(),
        deliveryService.getWarehouseTransactions(),
      ]);
      setWaybills(w);
      setNotes(n);
      setSignatures(sig);
      setPackages(p);
      setCodes(c);
      setReturns(r);
      setIncidents(i);
      setCodTxns(cod);
      setWarehouses(wh);
      setWarehouseTxns(wtx);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Không thể tải dữ liệu giao nhận.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const resetForm = () => {
    setFormSender('');
    setFormSenderPhone('');
    setFormSenderAddress('');
    setFormRecipient('');
    setFormRecipientPhone('');
    setFormRecipientAddress('');
    setFormOrigin('HN');
    setFormDestination('HCM');
    setFormWeight('0');
    setFormVolume('0');
    setFormPackages('1');
    setFormFreight('0');
    setFormCod('0');
  };

  const handleCreateWaybill = async () => {
    if (!formSender.trim() || !formRecipient.trim() || !formRecipientAddress.trim()) {
      addToast(t('common.required'), 'error');
      return;
    }
    setIsSaving(true);
    try {
      await deliveryService.createWaybill({
        waybillCode: `WB-${Date.now().toString().slice(-8)}`,
        senderName: formSender,
        senderPhone: formSenderPhone,
        senderAddress: formSenderAddress,
        recipientName: formRecipient,
        recipientPhone: formRecipientPhone,
        recipientAddress: formRecipientAddress,
        originProvince: formOrigin,
        destinationProvince: formDestination,
        totalWeightKg: Number(formWeight || 0),
        totalVolumeCbm: Number(formVolume || 0),
        packageCount: Number(formPackages || 0),
        cargoType: 'HANG-KHON',
        status: 2,
        freightAmountVnd: Number(formFreight || 0),
        codAmountVnd: Number(formCod || 0),
      });
      addToast(t('delivery.waybillCreated'), 'success');
      setIsModalOpen(false);
      resetForm();
      await fetchAll();
    } catch (err) {
      addToast(err instanceof Error ? err.message : t('app.error'), 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleScanCode = async (codeValue: string) => {
    try {
      const actorId = user?.id;
      if (!actorId) {
        addToast('Không xác định được tài khoản đang đăng nhập.', 'error');
        return;
      }
      await deliveryService.scanCode({
        codeValue,
        scannedByUserId: actorId,
        scanLocation: 'Kho trung chuyển Hà Nội',
      });
      addToast(t('delivery.codeScanned'), 'success');
      await fetchAll();
    } catch (err) {
      addToast(err instanceof Error ? err.message : t('app.error'), 'error');
    }
  };

  const handleGenerateCodes = async (waybillId: string) => {
    try {
      const created = await deliveryService.generateCodes({
        waybillId,
        count: 5,
        codeType: 'QR',
      });
      addToast(`${t('delivery.codesGenerated')}: ${created.length}`, 'success');
      await fetchAll();
    } catch (err) {
      addToast(err instanceof Error ? err.message : t('app.error'), 'error');
    }
  };

  const waybillColumns: Column<Waybill>[] = [
    { key: 'waybillCode', header: t('delivery.waybillCode'), width: 170, sortable: true },
    {
      key: 'senderName',
      header: t('delivery.sender'),
      width: 170,
      render: (val: string, row: Waybill) => (
        <div>
          <span className="vdbus-cell__primary">{val}</span>
          {row.senderAddress && <div className="vdbus-cell__sub">{row.senderAddress}</div>}
        </div>
      ),
    },
    {
      key: 'recipientName',
      header: t('delivery.recipient'),
      width: 170,
      render: (val: string, row: Waybill) => (
        <div>
          <span className="vdbus-cell__primary">{val}</span>
          {row.recipientAddress && <div className="vdbus-cell__sub">{row.recipientAddress}</div>}
        </div>
      ),
    },
    { key: 'originProvince', header: t('delivery.origin'), width: 90 },
    { key: 'destinationProvince', header: t('delivery.destination'), width: 100 },
    {
      key: 'totalWeightKg',
      header: t('delivery.weight'),
      isNumeric: true,
      sortable: true,
      width: 120,
      render: (val: number) => `${formatNumber(val)} kg`,
    },
    {
      key: 'packageCount',
      header: t('delivery.packageCount'),
      isNumeric: true,
      width: 110,
      render: (val: number) => formatNumber(val),
    },
    {
      key: 'status',
      header: t('common.status'),
      width: 140,
      render: (val: number) => {
        const cfg = WAYBILL_STATUS[val] ?? { label: 'N/A', variant: 'neutral' as const };
        return <Badge variant={cfg.variant}>{cfg.label}</Badge>;
      },
    },
    {
      key: 'freightAmountVnd',
      header: t('delivery.freight'),
      isNumeric: true,
      sortable: true,
      width: 140,
      render: (val: number) => formatCurrencyVnd(val),
    },
    {
      key: 'codAmountVnd',
      header: t('delivery.cod'),
      isNumeric: true,
      sortable: true,
      width: 130,
      render: (val: number) => formatCurrencyVnd(val),
    },
  ];

  const noteColumns: Column<DeliveryNote>[] = [
    { key: 'noteCode', header: t('delivery.noteCode'), width: 160, sortable: true },
    {
      key: 'status',
      header: t('common.status'),
      width: 140,
      render: (val: number) => {
        const cfg = NOTE_STATUS[val] ?? { label: 'N/A', variant: 'neutral' as const };
        return <Badge variant={cfg.variant}>{cfg.label}</Badge>;
      },
    },
    {
      key: 'packageCount',
      header: t('delivery.packageCount'),
      isNumeric: true,
      width: 110,
      render: (val: number) => formatNumber(val),
    },
    {
      key: 'damagedPackageCount',
      header: t('delivery.damaged'),
      isNumeric: true,
      width: 110,
      render: (val: number) => formatNumber(val),
    },
    {
      key: 'missingPackageCount',
      header: t('delivery.missing'),
      isNumeric: true,
      width: 110,
      render: (val: number) => formatNumber(val),
    },
    { key: 'receiverName', header: t('delivery.receiver'), width: 160 },
    { key: 'receiverIdNumber', header: t('delivery.receiverId'), width: 150 },
    {
      key: 'signedAtUtc',
      header: t('delivery.signedAt'),
      width: 150,
      sortable: true,
      render: (val: string | null) => (val ? formatDate(val) : '-'),
    },
    { key: 'signatureHash', header: t('delivery.signatureHash'), width: 160 },
  ];

  const signatureColumns: Column<ElectronicSignature>[] = [
    { key: 'signerName', header: t('delivery.signerName'), width: 170 },
    { key: 'signerRole', header: t('delivery.signerRole'), width: 150 },
    { key: 'signerIdNumber', header: t('delivery.receiverId'), width: 150 },
    { key: 'hashSha256', header: t('delivery.signatureHash'), width: 220 },
    {
      key: 'signedAtUtc',
      header: t('delivery.signedAt'),
      width: 150,
      sortable: true,
      render: (val: string) => formatDate(val),
    },
    {
      key: 'status',
      header: t('common.status'),
      width: 120,
      render: (val: number) =>
        val === 2 ? (
          <Badge variant="success">{t('delivery.verified')}</Badge>
        ) : (
          <Badge variant="warning">{t('delivery.unverified')}</Badge>
        ),
    },
  ];

  const packageColumns: Column<PackageItem>[] = [
    { key: 'packageCode', header: t('delivery.packageCode'), width: 180, sortable: true },
    { key: 'description', header: t('common.description'), width: 200 },
    {
      key: 'quantity',
      header: t('delivery.quantity'),
      isNumeric: true,
      width: 110,
      render: (val: number) => formatNumber(val),
    },
    {
      key: 'weightKg',
      header: t('delivery.weight'),
      isNumeric: true,
      sortable: true,
      width: 120,
      render: (val: number) => `${formatNumber(val)} kg`,
    },
    {
      key: 'volumeCbm',
      header: t('delivery.volume'),
      isNumeric: true,
      width: 120,
      render: (val: number) => `${formatNumber(val)} m³`,
    },
    {
      key: 'status',
      header: t('common.status'),
      width: 110,
      render: (val: number) => formatNumber(val),
    },
  ];

  const codeColumns: Column<PackageCode>[] = [
    { key: 'codeValue', header: t('delivery.codeValue'), width: 220, sortable: true },
    { key: 'codeType', header: t('delivery.codeType'), width: 110 },
    { key: 'barcodeFormat', header: t('delivery.barcodeFormat'), width: 130 },
    {
      key: 'isScanned',
      header: t('delivery.scanned'),
      width: 110,
      render: (val: boolean) =>
        val ? (
          <Badge variant="success">{t('delivery.yes')}</Badge>
        ) : (
          <Badge variant="neutral">{t('delivery.no')}</Badge>
        ),
    },
    {
      key: 'scannedAtUtc',
      header: t('delivery.scannedAt'),
      width: 150,
      sortable: true,
      render: (val: string | null) => (val ? formatDate(val) : '-'),
    },
    { key: 'scanLocation', header: t('delivery.scanLocation'), width: 200 },
  ];

  const returnColumns: Column<ReturnGoods>[] = [
    { key: 'returnCode', header: t('delivery.returnCode'), width: 160, sortable: true },
    {
      key: 'status',
      header: t('common.status'),
      width: 140,
      render: (val: number) => {
        const cfg = RETURN_STATUS[val] ?? { label: 'N/A', variant: 'neutral' as const };
        return <Badge variant={cfg.variant}>{cfg.label}</Badge>;
      },
    },
    { key: 'reason', header: t('delivery.reason'), width: 220 },
    { key: 'reasonCode', header: t('delivery.reasonCode'), width: 130 },
    {
      key: 'weightKg',
      header: t('delivery.weight'),
      isNumeric: true,
      width: 120,
      render: (val: number) => `${formatNumber(val)} kg`,
    },
    {
      key: 'packageCount',
      header: t('delivery.packageCount'),
      isNumeric: true,
      width: 110,
      render: (val: number) => formatNumber(val),
    },
    {
      key: 'refundAmountVnd',
      header: t('delivery.refund'),
      isNumeric: true,
      sortable: true,
      width: 140,
      render: (val: number) => formatCurrencyVnd(val),
    },
  ];

  const incidentColumns: Column<CargoIncident>[] = [
    { key: 'incidentCode', header: t('delivery.incidentCode'), width: 160, sortable: true },
    {
      key: 'type',
      header: t('delivery.incidentType'),
      width: 140,
      render: (val: number) => formatNumber(val),
    },
    {
      key: 'status',
      header: t('common.status'),
      width: 150,
      render: (val: number) => {
        const cfg = INCIDENT_STATUS[val] ?? { label: 'N/A', variant: 'neutral' as const };
        return <Badge variant={cfg.variant}>{cfg.label}</Badge>;
      },
    },
    { key: 'description', header: t('common.description'), width: 220 },
    {
      key: 'affectedValueVnd',
      header: t('delivery.affectedValue'),
      isNumeric: true,
      sortable: true,
      width: 150,
      render: (val: number) => formatCurrencyVnd(val),
    },
    {
      key: 'claimAmountVnd',
      header: t('delivery.claimAmount'),
      isNumeric: true,
      sortable: true,
      width: 150,
      render: (val: number) => formatCurrencyVnd(val),
    },
    {
      key: 'compensatedAmountVnd',
      header: t('delivery.compensated'),
      isNumeric: true,
      sortable: true,
      width: 150,
      render: (val: number) => formatCurrencyVnd(val),
    },
    {
      key: 'occurredAtUtc',
      header: t('delivery.occurredAt'),
      width: 150,
      sortable: true,
      render: (val: string) => formatDate(val),
    },
  ];

  const codColumns: Column<CodTransaction>[] = [
    { key: 'transactionCode', header: t('delivery.codCode'), width: 170, sortable: true },
    {
      key: 'amountVnd',
      header: t('delivery.amount'),
      isNumeric: true,
      sortable: true,
      width: 150,
      render: (val: number) => formatCurrencyVnd(val),
    },
    {
      key: 'feeAmountVnd',
      header: t('delivery.fee'),
      isNumeric: true,
      width: 130,
      render: (val: number) => formatCurrencyVnd(val),
    },
    {
      key: 'status',
      header: t('common.status'),
      width: 140,
      render: (val: number) => {
        const cfg = COD_STATUS[val] ?? { label: 'N/A', variant: 'neutral' as const };
        return <Badge variant={cfg.variant}>{cfg.label}</Badge>;
      },
    },
    {
      key: 'collectedAtUtc',
      header: t('delivery.collectedAt'),
      width: 150,
      sortable: true,
      render: (val: string | null) => (val ? formatDate(val) : '-'),
    },
    {
      key: 'handedOverAtUtc',
      header: t('delivery.handedOverAt'),
      width: 150,
      render: (val: string | null) => (val ? formatDate(val) : '-'),
    },
    { key: 'handoverReceiptNumber', header: t('delivery.receiptNo'), width: 160 },
  ];

  const warehouseColumns: Column<TransitWarehouse>[] = [
    { key: 'warehouseCode', header: t('delivery.warehouseCode'), width: 150, sortable: true },
    { key: 'name', header: t('delivery.warehouseName'), width: 220 },
    { key: 'address', header: t('delivery.address'), width: 240 },
    { key: 'province', header: t('delivery.origin'), width: 100 },
    {
      key: 'capacityCbm',
      header: t('delivery.capacity'),
      isNumeric: true,
      width: 120,
      render: (val: number) => `${formatNumber(val)} m³`,
    },
    {
      key: 'usedCapacityCbm',
      header: t('delivery.usedCapacity'),
      isNumeric: true,
      sortable: true,
      width: 140,
      render: (val: number) => `${formatNumber(val)} m³`,
    },
    { key: 'managerName', header: t('delivery.manager'), width: 150 },
    { key: 'managerPhone', header: t('delivery.phone'), width: 130 },
  ];

  const warehouseTxnColumns: Column<WarehouseTransaction>[] = [
    {
      key: 'occurredAtUtc',
      header: t('common.createdAt'),
      width: 150,
      sortable: true,
      render: (val: string) => formatDate(val),
    },
    {
      key: 'type',
      header: t('delivery.txnType'),
      width: 130,
      render: (val: number) =>
        val === 1 ? t('delivery.txnType.in') : t('delivery.txnType.out'),
    },
    {
      key: 'packageCount',
      header: t('delivery.packageCount'),
      isNumeric: true,
      width: 110,
      render: (val: number) => formatNumber(val),
    },
    {
      key: 'weightKg',
      header: t('delivery.weight'),
      isNumeric: true,
      width: 120,
      render: (val: number) => `${formatNumber(val)} kg`,
    },
    {
      key: 'volumeCbm',
      header: t('delivery.volume'),
      isNumeric: true,
      width: 120,
      render: (val: number) => `${formatNumber(val)} m³`,
    },
    { key: 'notes', header: t('common.notes') },
  ];

  const tabs = [
    { id: 'waybills', label: t('delivery.tab.waybills'), count: waybills.length },
    { id: 'notes', label: t('delivery.tab.notes'), count: notes.length },
    { id: 'signatures', label: t('delivery.tab.signatures'), count: signatures.length },
    { id: 'packages', label: t('delivery.tab.packages'), count: packages.length },
    { id: 'codes', label: t('delivery.tab.codes'), count: codes.length },
    { id: 'returns', label: t('delivery.tab.returns'), count: returns.length },
    { id: 'incidents', label: t('delivery.tab.incidents'), count: incidents.length },
    { id: 'cod', label: t('delivery.tab.cod'), count: codTxns.length },
    { id: 'warehouses', label: t('delivery.tab.warehouses'), count: warehouses.length },
    { id: 'warehouse-txns', label: t('delivery.tab.warehouseTxns'), count: warehouseTxns.length },
  ];

  const renderTable = () => {
    const common = {
      isLoading,
      isError: Boolean(loadError),
      errorMessage: loadError ?? undefined,
      onRetry: fetchAll,
    };

    switch (activeTab) {
      case 'notes':
        return (
          <DataTable
            data={noteTable.items}
            columns={noteColumns}
            rowKey={(r) => r.id}
            {...common}
            sortColumn={noteTable.sortColumn}
            sortDirection={noteTable.sortDirection}
            onSort={noteTable.toggleSort}
            emptyText={t('delivery.noNote')}
            csvFileName={`vdbus-phieu-giao-nhan-${new Date().toISOString().slice(0, 10)}.csv`}
            pagination={{
              pageIndex: noteTable.pageIndex,
              pageSize: noteTable.pageSize,
              totalItems: noteTable.totalItems,
              onPageChange: noteTable.setPageIndex,
              onPageSizeChange: noteTable.setPageSize,
            }}
          />
        );
      case 'signatures':
        return (
          <DataTable
            data={signatureTable.items}
            columns={signatureColumns}
            rowKey={(r) => r.id}
            {...common}
            sortColumn={signatureTable.sortColumn}
            sortDirection={signatureTable.sortDirection}
            onSort={signatureTable.toggleSort}
            emptyText={t('delivery.noSignature')}
            csvFileName={`vdbus-chu-ky-${new Date().toISOString().slice(0, 10)}.csv`}
            pagination={{
              pageIndex: signatureTable.pageIndex,
              pageSize: signatureTable.pageSize,
              totalItems: signatureTable.totalItems,
              onPageChange: signatureTable.setPageIndex,
              onPageSizeChange: signatureTable.setPageSize,
            }}
          />
        );
      case 'packages':
        return (
          <DataTable
            data={packageTable.items}
            columns={packageColumns}
            rowKey={(r) => r.id}
            {...common}
            sortColumn={packageTable.sortColumn}
            sortDirection={packageTable.sortDirection}
            onSort={packageTable.toggleSort}
            emptyText={t('delivery.noPackage')}
            csvFileName={`vdbus-kien-hang-${new Date().toISOString().slice(0, 10)}.csv`}
            pagination={{
              pageIndex: packageTable.pageIndex,
              pageSize: packageTable.pageSize,
              totalItems: packageTable.totalItems,
              onPageChange: packageTable.setPageIndex,
              onPageSizeChange: packageTable.setPageSize,
            }}
          />
        );
      case 'codes':
        return (
          <DataTable
            data={codeTable.items}
            columns={codeColumns}
            rowKey={(r) => r.id}
            {...common}
            sortColumn={codeTable.sortColumn}
            sortDirection={codeTable.sortDirection}
            onSort={codeTable.toggleSort}
            emptyText={t('delivery.noCode')}
            csvFileName={`vdbus-ma-van-chuyen-${new Date().toISOString().slice(0, 10)}.csv`}
            pagination={{
              pageIndex: codeTable.pageIndex,
              pageSize: codeTable.pageSize,
              totalItems: codeTable.totalItems,
              onPageChange: codeTable.setPageIndex,
              onPageSizeChange: codeTable.setPageSize,
            }}
          />
        );
      case 'returns':
        return (
          <DataTable
            data={returnTable.items}
            columns={returnColumns}
            rowKey={(r) => r.id}
            {...common}
            sortColumn={returnTable.sortColumn}
            sortDirection={returnTable.sortDirection}
            onSort={returnTable.toggleSort}
            emptyText={t('delivery.noReturn')}
            csvFileName={`vdbus-hang-hoan-${new Date().toISOString().slice(0, 10)}.csv`}
            pagination={{
              pageIndex: returnTable.pageIndex,
              pageSize: returnTable.pageSize,
              totalItems: returnTable.totalItems,
              onPageChange: returnTable.setPageIndex,
              onPageSizeChange: returnTable.setPageSize,
            }}
          />
        );
      case 'incidents':
        return (
          <DataTable
            data={incidentTable.items}
            columns={incidentColumns}
            rowKey={(r) => r.id}
            {...common}
            sortColumn={incidentTable.sortColumn}
            sortDirection={incidentTable.sortDirection}
            onSort={incidentTable.toggleSort}
            emptyText={t('delivery.noIncident')}
            csvFileName={`vdbus-su-co-hang-${new Date().toISOString().slice(0, 10)}.csv`}
            pagination={{
              pageIndex: incidentTable.pageIndex,
              pageSize: incidentTable.pageSize,
              totalItems: incidentTable.totalItems,
              onPageChange: incidentTable.setPageIndex,
              onPageSizeChange: incidentTable.setPageSize,
            }}
          />
        );
      case 'cod':
        return (
          <DataTable
            data={codTable.items}
            columns={codColumns}
            rowKey={(r) => r.id}
            {...common}
            sortColumn={codTable.sortColumn}
            sortDirection={codTable.sortDirection}
            onSort={codTable.toggleSort}
            emptyText={t('delivery.noCod')}
            csvFileName={`vdbus-cod-${new Date().toISOString().slice(0, 10)}.csv`}
            pagination={{
              pageIndex: codTable.pageIndex,
              pageSize: codTable.pageSize,
              totalItems: codTable.totalItems,
              onPageChange: codTable.setPageIndex,
              onPageSizeChange: codTable.setPageSize,
            }}
          />
        );
      case 'warehouses':
        return (
          <DataTable
            data={warehouseTable.items}
            columns={warehouseColumns}
            rowKey={(r) => r.id}
            {...common}
            sortColumn={warehouseTable.sortColumn}
            sortDirection={warehouseTable.sortDirection}
            onSort={warehouseTable.toggleSort}
            emptyText={t('delivery.noWarehouse')}
            csvFileName={`vdbus-kho-trung-chuyen-${new Date().toISOString().slice(0, 10)}.csv`}
            pagination={{
              pageIndex: warehouseTable.pageIndex,
              pageSize: warehouseTable.pageSize,
              totalItems: warehouseTable.totalItems,
              onPageChange: warehouseTable.setPageIndex,
              onPageSizeChange: warehouseTable.setPageSize,
            }}
          />
        );
      case 'warehouse-txns':
        return (
          <DataTable
            data={warehouseTxnTable.items}
            columns={warehouseTxnColumns}
            rowKey={(r) => r.id}
            {...common}
            sortColumn={warehouseTxnTable.sortColumn}
            sortDirection={warehouseTxnTable.sortDirection}
            onSort={warehouseTxnTable.toggleSort}
            emptyText={t('delivery.noWarehouseTxn')}
            csvFileName={`vdbus-giao-dich-kho-${new Date().toISOString().slice(0, 10)}.csv`}
            pagination={{
              pageIndex: warehouseTxnTable.pageIndex,
              pageSize: warehouseTxnTable.pageSize,
              totalItems: warehouseTxnTable.totalItems,
              onPageChange: warehouseTxnTable.setPageIndex,
              onPageSizeChange: warehouseTxnTable.setPageSize,
            }}
          />
        );
      default:
        return (
          <DataTable
            data={waybillTable.items}
            columns={waybillColumns}
            rowKey={(r) => r.id}
            {...common}
            sortColumn={waybillTable.sortColumn}
            sortDirection={waybillTable.sortDirection}
            onSort={waybillTable.toggleSort}
            emptyText={t('delivery.noWaybill')}
            csvFileName={`vdbus-van-don-${new Date().toISOString().slice(0, 10)}.csv`}
            pagination={{
              pageIndex: waybillTable.pageIndex,
              pageSize: waybillTable.pageSize,
              totalItems: waybillTable.totalItems,
              onPageChange: waybillTable.setPageIndex,
              onPageSizeChange: waybillTable.setPageSize,
            }}
          />
        );
    }
  };

  return (
    <div className="vdbus-page">
      <PageHeader
        title={t('delivery.title')}
        subtitle={t('delivery.subtitle')}
        breadcrumbs={[{ label: t('nav.group.delivery') }, { label: t('nav.delivery') }]}
        actions={
          <>
            <Button variant="outline" size="sm" onClick={fetchAll} disabled={isLoading}>
              <IconRefresh size={14} /> {t('common.refresh')}
            </Button>
            {activeTab === 'waybills' && (
              <Button variant="primary" size="sm" onClick={() => setIsModalOpen(true)}>
                <IconPlus size={14} /> {t('delivery.createWaybill')}
              </Button>
            )}
            {activeTab === 'codes' && (
              <>
                <Button variant="outline" size="sm" onClick={() => setIsScanModalOpen(true)}>
                  <IconSearch size={14} /> {t('delivery.codeScanned')}
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  disabled={isSaving || waybills.length === 0}
                  onClick={() => {
                    const first = waybills[0];
                    if (first) void handleGenerateCodes(first.id);
                  }}
                >
                  <IconPlus size={14} /> {t('delivery.codesGenerated')}
                </Button>
              </>
            )}
          </>
        }
      />

      <Banner variant="info" title={t('delivery.title')}>
        {t('delivery.subtitle')}
      </Banner>

      <Tabs
        items={tabs}
        activeId={activeTab}
        onChange={(id) => setActiveTab(id)}
        className="vdbus-page__tabs"
      />

      <div className="vdbus-panel">{renderTable()}</div>

      {/* Modal tạo vận đơn */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={t('delivery.createWaybill')}
        footer={
          <>
            <Button variant="ghost" onClick={() => setIsModalOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button variant="primary" onClick={handleCreateWaybill} disabled={isSaving}>
              {isSaving ? t('app.loading') : t('common.save')}
            </Button>
          </>
        }
      >
        <div className="vdbus-form">
          <FormField label={t('delivery.sender')} required>
            <Input
              value={formSender}
              onChange={(e) => setFormSender(e.target.value)}
              placeholder="Công ty ABC"
            />
          </FormField>

          <FormField label={t('delivery.phone')}>
            <Input
              value={formSenderPhone}
              onChange={(e) => setFormSenderPhone(e.target.value)}
              placeholder="0912345678"
            />
          </FormField>

          <FormField label={t('delivery.address')}>
            <Input
              value={formSenderAddress}
              onChange={(e) => setFormSenderAddress(e.target.value)}
              placeholder="Số 1 Đường Lê Lợi, Hà Nội"
            />
          </FormField>

          <FormField label={t('delivery.recipient')} required>
            <Input
              value={formRecipient}
              onChange={(e) => setFormRecipient(e.target.value)}
              placeholder="Nguyễn Văn B"
            />
          </FormField>

          <FormField label={t('delivery.phone')}>
            <Input
              value={formRecipientPhone}
              onChange={(e) => setFormRecipientPhone(e.target.value)}
              placeholder="0987654321"
            />
          </FormField>

          <FormField label={t('delivery.address')} required>
            <Input
              value={formRecipientAddress}
              onChange={(e) => setFormRecipientAddress(e.target.value)}
              placeholder="Số 2 Đường Nguyễn Huệ, TP.HCM"
            />
          </FormField>

          <FormField label={t('delivery.origin')}>
            <Select
              value={formOrigin}
              onChange={(e) => setFormOrigin(e.target.value)}
              options={[
                { value: 'HN', label: 'Hà Nội' },
                { value: 'HCM', label: 'TP. Hồ Chí Minh' },
                { value: 'DN', label: 'Đà Nẵng' },
                { value: 'HP', label: 'Hải Phòng' },
              ]}
            />
          </FormField>

          <FormField label={t('delivery.destination')}>
            <Select
              value={formDestination}
              onChange={(e) => setFormDestination(e.target.value)}
              options={[
                { value: 'HN', label: 'Hà Nội' },
                { value: 'HCM', label: 'TP. Hồ Chí Minh' },
                { value: 'DN', label: 'Đà Nẵng' },
                { value: 'HP', label: 'Hải Phòng' },
              ]}
            />
          </FormField>

          <FormField label={t('delivery.weight')}>
            <Input
              type="number"
              value={formWeight}
              onChange={(e) => setFormWeight(e.target.value)}
              isTabular
            />
          </FormField>

          <FormField label={t('delivery.volume')}>
            <Input
              type="number"
              value={formVolume}
              onChange={(e) => setFormVolume(e.target.value)}
              isTabular
            />
          </FormField>

          <FormField label={t('delivery.packageCount')}>
            <Input
              type="number"
              value={formPackages}
              onChange={(e) => setFormPackages(e.target.value)}
              isTabular
            />
          </FormField>

          <FormField label={t('delivery.freight')}>
            <Input
              type="number"
              value={formFreight}
              onChange={(e) => setFormFreight(e.target.value)}
              isTabular
            />
          </FormField>

          <FormField label={t('delivery.cod')}>
            <Input
              type="number"
              value={formCod}
              onChange={(e) => setFormCod(e.target.value)}
              isTabular
            />
          </FormField>
        </div>
      </Modal>

      {/* Modal quét mã QR / Barcode */}
      <Modal
        isOpen={isScanModalOpen}
        onClose={() => setIsScanModalOpen(false)}
        title={t('delivery.tab.codes')}
        footer={
          <>
            <Button variant="ghost" onClick={() => setIsScanModalOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button
              variant="primary"
              disabled={isSaving || !scanCodeValue.trim()}
              onClick={async () => {
                await handleScanCode(scanCodeValue.trim());
                setScanCodeValue('');
                setIsScanModalOpen(false);
              }}
            >
              {isSaving ? t('app.loading') : t('common.save')}
            </Button>
          </>
        }
      >
        <div className="vdbus-form">
          <FormField label={t('delivery.codeValue')} required>
            <Input
              value={scanCodeValue}
              onChange={(e) => setScanCodeValue(e.target.value)}
              placeholder="VD-2026-001-0001"
            />
          </FormField>
        </div>
      </Modal>
    </div>
  );
};
