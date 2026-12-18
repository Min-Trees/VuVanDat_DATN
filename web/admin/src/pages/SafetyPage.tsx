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
  Tabs,
  IconPlus,
  IconRefresh,
  useToast,
} from '@vdbus/design-system';
import { useI18n } from '../i18n/i18nContext';
import {
  safetyService,
  type SafetyAlert,
  type AlertSummary,
  type DrivingBehaviorEvent,
  type AccidentReport,
  type InsurancePolicy,
  type SosRequest,
  type TripRiskAssessment,
  type IncidentWorkflow,
  type IncidentWorkflowLog,
} from '../services/apiService.modules';
import { useDataTable } from '../hooks/useDataTable';
import { useAuth } from '../auth/AuthContext';
import { vehiclesService, type Vehicle } from '../services/apiService';
import '../styles/Page.scss';

type StatusMeta = { label: string; variant: 'neutral' | 'info' | 'success' | 'warning' | 'error' };

const ALERT_STATUS: Record<string | number, StatusMeta> = {
  1: { label: 'Mới', variant: 'error' },
  Active: { label: 'Mới', variant: 'error' },
  2: { label: 'Đã ghi nhận', variant: 'warning' },
  Acknowledged: { label: 'Đã ghi nhận', variant: 'warning' },
  3: { label: 'Đã xử lý', variant: 'success' },
  Resolved: { label: 'Đã xử lý', variant: 'success' },
  4: { label: 'Bỏ qua', variant: 'neutral' },
  Dismissed: { label: 'Bỏ qua', variant: 'neutral' },
};

const SEVERITY: Record<string | number, StatusMeta> = {
  1: { label: 'Thông tin', variant: 'info' },
  Info: { label: 'Thông tin', variant: 'info' },
  2: { label: 'Cảnh báo', variant: 'warning' },
  Warning: { label: 'Cảnh báo', variant: 'warning' },
  3: { label: 'Nghiêm trọng', variant: 'error' },
  Critical: { label: 'Nghiêm trọng', variant: 'error' },
  4: { label: 'Khẩn cấp', variant: 'error' },
  Emergency: { label: 'Khẩn cấp', variant: 'error' },
};

const ACCIDENT_STATUS: Record<string | number, StatusMeta> = {
  1: { label: 'Mới ghi nhận', variant: 'error' },
  Reported: { label: 'Mới ghi nhận', variant: 'error' },
  2: { label: 'Đang điều tra', variant: 'warning' },
  Investigating: { label: 'Đang điều tra', variant: 'warning' },
  3: { label: 'Đã xác định trách nhiệm', variant: 'info' },
  LiabilityDetermined: { label: 'Đã xác định trách nhiệm', variant: 'info' },
  4: { label: 'Đang bồi thường', variant: 'success' },
  Compensating: { label: 'Đang bồi thường', variant: 'success' },
  5: { label: 'Đóng hồ sơ', variant: 'neutral' },
  Closed: { label: 'Đóng hồ sơ', variant: 'neutral' },
};

const SOS_STATUS: Record<string | number, StatusMeta> = {
  1: { label: 'Mới', variant: 'error' },
  Triggered: { label: 'Mới', variant: 'error' },
  2: { label: 'Đã nhận', variant: 'warning' },
  Acknowledged: { label: 'Đã nhận', variant: 'warning' },
  3: { label: 'Đã hỗ trợ', variant: 'success' },
  Resolved: { label: 'Đã hỗ trợ', variant: 'success' },
  4: { label: 'Báo nhầm', variant: 'neutral' },
  FalseAlarm: { label: 'Báo nhầm', variant: 'neutral' },
};

const RISK_LEVEL: Record<string | number, StatusMeta> = {
  1: { label: 'Thấp', variant: 'success' },
  Low: { label: 'Thấp', variant: 'success' },
  2: { label: 'Trung bình', variant: 'info' },
  Medium: { label: 'Trung bình', variant: 'info' },
  3: { label: 'Cao', variant: 'warning' },
  High: { label: 'Cao', variant: 'warning' },
  4: { label: 'Rất cao', variant: 'error' },
  VeryHigh: { label: 'Rất cao', variant: 'error' },
};

const WORKFLOW_STATUS: Record<string | number, StatusMeta> = {
  1: { label: 'Mới', variant: 'error' },
  Open: { label: 'Mới', variant: 'error' },
  2: { label: 'Đã giao', variant: 'warning' },
  Assigned: { label: 'Đã giao', variant: 'warning' },
  3: { label: 'Đang xử lý', variant: 'info' },
  InProgress: { label: 'Đang xử lý', variant: 'info' },
  4: { label: 'Chờ khách hàng', variant: 'warning' },
  WaitingCustomer: { label: 'Chờ khách hàng', variant: 'warning' },
  5: { label: 'Đã giải quyết', variant: 'success' },
  Resolved: { label: 'Đã giải quyết', variant: 'success' },
  6: { label: 'Đã đóng', variant: 'neutral' },
  Closed: { label: 'Đã đóng', variant: 'neutral' },
};

export const SafetyPage: React.FC = () => {
  const { t, formatNumber, formatCurrencyVnd, formatDate } = useI18n();
  const { addToast } = useToast();
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState('alerts');
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);

  const [alerts, setAlerts] = useState<SafetyAlert[]>([]);
  const [summary, setSummary] = useState<AlertSummary | null>(null);
  const [behaviors, setBehaviors] = useState<DrivingBehaviorEvent[]>([]);
  const [accidents, setAccidents] = useState<AccidentReport[]>([]);
  const [policies, setPolicies] = useState<InsurancePolicy[]>([]);
  const [sosRequests, setSosRequests] = useState<SosRequest[]>([]);
  const [risks, setRisks] = useState<TripRiskAssessment[]>([]);
  const [workflows, setWorkflows] = useState<IncidentWorkflow[]>([]);
  const [workflowLogs, setWorkflowLogs] = useState<IncidentWorkflowLog[]>([]);

  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // Form state - tạo sự cố tai nạn
  const [formLicensePlate, setFormLicensePlate] = useState('');
  const [formAddress, setFormAddress] = useState('');
  const [formInjured, setFormInjured] = useState('0');
  const [formVehicleDamage, setFormVehicleDamage] = useState('0');
  const [formCargoDamage, setFormCargoDamage] = useState('0');
  const [formThirdPartyDamage, setFormThirdPartyDamage] = useState('0');
  const [formPoliceReport, setFormPoliceReport] = useState('');
  const [formDescription, setFormDescription] = useState('');

  const alertTable = useDataTable<SafetyAlert>({ initialData: alerts, initialPageSize: 10 });
  const behaviorTable = useDataTable<DrivingBehaviorEvent>({ initialData: behaviors, initialPageSize: 10 });
  const accidentTable = useDataTable<AccidentReport>({ initialData: accidents, initialPageSize: 10 });
  const policyTable = useDataTable<InsurancePolicy>({ initialData: policies, initialPageSize: 10 });
  const sosTable = useDataTable<SosRequest>({ initialData: sosRequests, initialPageSize: 10 });
  const riskTable = useDataTable<TripRiskAssessment>({ initialData: risks, initialPageSize: 10 });
  const workflowTable = useDataTable<IncidentWorkflow>({ initialData: workflows, initialPageSize: 10 });
  const logTable = useDataTable<IncidentWorkflowLog>({ initialData: workflowLogs, initialPageSize: 5 });

  const fetchAll = async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const [al, sm, bh, ac, pol, sos, rk, wf, veh] = await Promise.all([
        safetyService.getAlerts(),
        safetyService.getAlertSummary(),
        safetyService.getBehaviors(),
        safetyService.getAccidents(),
        safetyService.getPolicies(),
        safetyService.getSosRequests(),
        safetyService.getRiskAssessments(),
        safetyService.getWorkflows(),
        vehiclesService.getVehicles().catch(() => []),
      ]);
      setAlerts(al);
      setSummary(sm);
      setBehaviors(bh);
      setAccidents(ac);
      setPolicies(pol);
      setSosRequests(sos);
      setRisks(rk);
      setWorkflows(wf);
      setVehicles(veh);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Không thể tải dữ liệu an toàn.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const resetForm = () => {
    setFormLicensePlate('');
    setFormAddress('');
    setFormInjured('0');
    setFormVehicleDamage('0');
    setFormCargoDamage('0');
    setFormThirdPartyDamage('0');
    setFormPoliceReport('');
    setFormDescription('');
  };

  const handleReportAccident = async () => {
    if (!formLicensePlate.trim()) {
      addToast(t('common.required'), 'error');
      return;
    }
    setIsSaving(true);
    try {
      const matchedVehicle = vehicles.find(
        (v) => v.licensePlate.toLowerCase() === formLicensePlate.trim().toLowerCase()
      ) ?? vehicles[0];
      if (!matchedVehicle) {
        addToast('Không tìm thấy phương tiện hợp lệ trong đội xe.', 'error');
        setIsSaving(false);
        return;
      }
      await safetyService.reportAccident({
        accidentCode: `ACC-${Date.now().toString().slice(-6)}`,
        vehicleId: matchedVehicle.id,
        licensePlate: formLicensePlate.trim() || matchedVehicle.licensePlate,
        tripId: null,
        driverId: null,
        driverName: '',
        status: 1,
        occurredAtUtc: new Date().toISOString(),
        latitude: 0,
        longitude: 0,
        address: formAddress,
        injuredCount: Number(formInjured || 0),
        vehicleDamageAmountVnd: Number(formVehicleDamage || 0),
        cargoDamageAmountVnd: Number(formCargoDamage || 0),
        thirdPartyDamageAmountVnd: Number(formThirdPartyDamage || 0),
        totalDamageAmountVnd:
          Number(formVehicleDamage || 0) +
          Number(formCargoDamage || 0) +
          Number(formThirdPartyDamage || 0),
        policeReportNumber: formPoliceReport,
        description: formDescription,
      });
      addToast(t('safety.accidentReported'), 'success');
      setIsModalOpen(false);
      resetForm();
      await fetchAll();
    } catch (err) {
      addToast(err instanceof Error ? err.message : t('app.error'), 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleAcknowledgeAlert = async (alertId: string) => {
    try {
      if (!user?.id) {
        addToast('Không xác định được người dùng đăng nhập.', 'error');
        return;
      }
      await safetyService.acknowledgeAlert(alertId, user.id);
      addToast(t('safety.alertAcknowledged'), 'success');
      await fetchAll();
    } catch (err) {
      addToast(err instanceof Error ? err.message : t('app.error'), 'error');
    }
  };

  const handleResolveAlert = async (alertId: string) => {
    try {
      await safetyService.resolveAlert(alertId, t('safety.resolvedNote'));
      addToast(t('safety.alertResolved'), 'success');
      await fetchAll();
    } catch (err) {
      addToast(err instanceof Error ? err.message : t('app.error'), 'error');
    }
  };

  const handleLoadLogs = async (workflowId: string) => {
    try {
      const logs = await safetyService.getWorkflowLogs(workflowId);
      setWorkflowLogs(logs);
    } catch {
      setWorkflowLogs([]);
    }
  };

  const handleAssignWorkflow = async (workflowId: string) => {
    try {
      if (!user?.id) {
        addToast('Không xác định được người dùng đăng nhập.', 'error');
        return;
      }
      await safetyService.assignWorkflow(workflowId, {
        assignedToUserId: user.id,
        assignedToTeam: 'An toàn',
      });
      addToast(t('safety.workflowAssigned'), 'success');
      await fetchAll();
    } catch (err) {
      addToast(err instanceof Error ? err.message : t('app.error'), 'error');
    }
  };

  const alertColumns: Column<SafetyAlert>[] = [
    { key: 'alertCode', header: t('safety.alertCode'), width: 150, sortable: true },
    {
      key: 'severity',
      header: t('safety.severity'),
      width: 130,
      render: (val: number) => {
        const cfg = SEVERITY[val] ?? { label: 'N/A', variant: 'neutral' as const };
        return <Badge variant={cfg.variant}>{cfg.label}</Badge>;
      },
    },
    {
      key: 'status',
      header: t('common.status'),
      width: 140,
      render: (val: number) => {
        const cfg = ALERT_STATUS[val] ?? { label: 'N/A', variant: 'neutral' as const };
        return <Badge variant={cfg.variant}>{cfg.label}</Badge>;
      },
    },
    { key: 'licensePlate', header: t('safety.licensePlate'), width: 130 },
    { key: 'driverName', header: t('safety.driverName'), width: 150 },
    { key: 'category', header: t('safety.category'), width: 150 },
    { key: 'title', header: t('safety.alertTitle'), width: 200 },
    {
      key: 'value',
      header: t('safety.value'),
      isNumeric: true,
      width: 120,
      render: (val: number, row: SafetyAlert) => `${formatNumber(val, 1)} ${row.unit}`,
    },
    {
      key: 'threshold',
      header: t('safety.threshold'),
      isNumeric: true,
      width: 120,
      render: (val: number) => formatNumber(val, 1),
    },
    {
      key: 'occurredAtUtc',
      header: t('safety.occurredAt'),
      width: 150,
      sortable: true,
      render: (val: string) => formatDate(val),
    },
    {
      key: 'actions',
      header: t('common.actions'),
      width: 200,
      render: (_: unknown, row: SafetyAlert) => (
        <div className="vdbus-cell__actions">
          {row.status === 1 && (
            <Button variant="ghost" size="sm" onClick={() => handleAcknowledgeAlert(row.id)}>
              {t('safety.acknowledge')}
            </Button>
          )}
          {row.status < 4 && (
            <Button variant="ghost" size="sm" onClick={() => handleResolveAlert(row.id)}>
              {t('safety.resolve')}
            </Button>
          )}
        </div>
      ),
    },
  ];

  const behaviorColumns: Column<DrivingBehaviorEvent>[] = [
    { key: 'licensePlate', header: t('safety.licensePlate'), width: 140, sortable: true },
    {
      key: 'type',
      header: t('safety.behaviorType'),
      width: 150,
      render: (val: number) => formatNumber(val),
    },
    {
      key: 'value',
      header: t('safety.value'),
      isNumeric: true,
      width: 120,
      render: (val: number, row: DrivingBehaviorEvent) => `${formatNumber(val, 1)} ${row.unit}`,
    },
    {
      key: 'threshold',
      header: t('safety.threshold'),
      isNumeric: true,
      width: 120,
      render: (val: number) => formatNumber(val, 1),
    },
    {
      key: 'speedKph',
      header: t('safety.speed'),
      isNumeric: true,
      width: 120,
      render: (val: number) => `${formatNumber(val)} km/h`,
    },
    {
      key: 'fineAmountVnd',
      header: t('safety.fine'),
      isNumeric: true,
      sortable: true,
      width: 140,
      render: (val: number) => formatCurrencyVnd(val),
    },
    {
      key: 'occurredAtUtc',
      header: t('safety.occurredAt'),
      width: 150,
      sortable: true,
      render: (val: string) => formatDate(val),
    },
  ];

  const accidentColumns: Column<AccidentReport>[] = [
    { key: 'accidentCode', header: t('safety.accidentCode'), width: 160, sortable: true },
    { key: 'licensePlate', header: t('safety.licensePlate'), width: 130 },
    { key: 'driverName', header: t('safety.driverName'), width: 150 },
    {
      key: 'status',
      header: t('common.status'),
      width: 170,
      render: (val: number) => {
        const cfg = ACCIDENT_STATUS[val] ?? { label: 'N/A', variant: 'neutral' as const };
        return <Badge variant={cfg.variant}>{cfg.label}</Badge>;
      },
    },
    {
      key: 'occurredAtUtc',
      header: t('safety.occurredAt'),
      width: 150,
      sortable: true,
      render: (val: string) => formatDate(val),
    },
    { key: 'address', header: t('safety.address'), width: 200 },
    {
      key: 'injuredCount',
      header: t('safety.injured'),
      isNumeric: true,
      width: 110,
      render: (val: number) => formatNumber(val),
    },
    {
      key: 'totalDamageAmountVnd',
      header: t('safety.totalDamage'),
      isNumeric: true,
      sortable: true,
      width: 160,
      render: (val: number) => <strong>{formatCurrencyVnd(val)}</strong>,
    },
    { key: 'policeReportNumber', header: t('safety.policeReport'), width: 160 },
  ];

  const policyColumns: Column<InsurancePolicy>[] = [
    { key: 'policyNumber', header: t('safety.policyNumber'), width: 170, sortable: true },
    {
      key: 'type',
      header: t('safety.policyType'),
      width: 150,
      render: (val: number) =>
        val === 1 ? t('safety.policyType.vehicle') : val === 2 ? t('safety.policyType.cargo') : t('safety.policyType.other'),
    },
    { key: 'licensePlate', header: t('safety.licensePlate'), width: 130 },
    { key: 'customerName', header: t('safety.customerName'), width: 170 },
    { key: 'insurerName', header: t('safety.insurer'), width: 170 },
    {
      key: 'effectiveToUtc',
      header: t('safety.expiryDate'),
      width: 140,
      sortable: true,
      render: (val: string) => formatDate(val),
    },
    {
      key: 'premiumAmountVnd',
      header: t('safety.premium'),
      isNumeric: true,
      sortable: true,
      width: 150,
      render: (val: number) => formatCurrencyVnd(val),
    },
    {
      key: 'coverageAmountVnd',
      header: t('safety.coverage'),
      isNumeric: true,
      sortable: true,
      width: 160,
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

  const sosColumns: Column<SosRequest>[] = [
    { key: 'requestCode', header: t('safety.sosCode'), width: 150, sortable: true },
    { key: 'licensePlate', header: t('safety.licensePlate'), width: 130 },
    { key: 'driverName', header: t('safety.driverName'), width: 150 },
    {
      key: 'status',
      header: t('common.status'),
      width: 140,
      render: (val: number) => {
        const cfg = SOS_STATUS[val] ?? { label: 'N/A', variant: 'neutral' as const };
        return <Badge variant={cfg.variant}>{cfg.label}</Badge>;
      },
    },
    { key: 'emergencyType', header: t('safety.emergencyType'), width: 160 },
    {
      key: 'triggeredAtUtc',
      header: t('safety.triggeredAt'),
      width: 150,
      sortable: true,
      render: (val: string) => formatDate(val),
    },
    { key: 'description', header: t('common.description'), width: 220 },
  ];

  const riskColumns: Column<TripRiskAssessment>[] = [
    { key: 'tripCode', header: t('safety.tripCode'), width: 160, sortable: true },
    {
      key: 'level',
      header: t('safety.riskLevel'),
      width: 130,
      render: (val: number) => {
        const cfg = RISK_LEVEL[val] ?? { label: 'N/A', variant: 'neutral' as const };
        return <Badge variant={cfg.variant}>{cfg.label}</Badge>;
      },
    },
    {
      key: 'score',
      header: t('safety.riskScore'),
      isNumeric: true,
      sortable: true,
      width: 130,
      render: (val: number) => formatNumber(val, 1),
    },
    {
      key: 'weatherRiskScore',
      header: t('safety.weatherRisk'),
      isNumeric: true,
      width: 140,
      render: (val: number) => formatNumber(val, 1),
    },
    {
      key: 'routeRiskScore',
      header: t('safety.routeRisk'),
      isNumeric: true,
      width: 130,
      render: (val: number) => formatNumber(val, 1),
    },
    {
      key: 'driverRiskScore',
      header: t('safety.driverRisk'),
      isNumeric: true,
      width: 130,
      render: (val: number) => formatNumber(val, 1),
    },
    {
      key: 'cargoRiskScore',
      header: t('safety.cargoRisk'),
      isNumeric: true,
      width: 130,
      render: (val: number) => formatNumber(val, 1),
    },
    {
      key: 'trafficRiskScore',
      header: t('safety.trafficRisk'),
      isNumeric: true,
      width: 140,
      render: (val: number) => formatNumber(val, 1),
    },
    { key: 'recommendedActions', header: t('safety.recommendedActions'), width: 240 },
  ];

  const workflowColumns: Column<IncidentWorkflow>[] = [
    { key: 'workflowCode', header: t('safety.workflowCode'), width: 160, sortable: true },
    { key: 'title', header: t('safety.workflowTitle'), width: 220 },
    { key: 'category', header: t('safety.category'), width: 150 },
    {
      key: 'status',
      header: t('common.status'),
      width: 140,
      render: (val: number) => {
        const cfg = WORKFLOW_STATUS[val] ?? { label: 'N/A', variant: 'neutral' as const };
        return <Badge variant={cfg.variant}>{cfg.label}</Badge>;
      },
    },
    { key: 'assignedToTeam', header: t('safety.assignedTeam'), width: 160 },
    {
      key: 'priority',
      header: t('safety.priority'),
      isNumeric: true,
      width: 110,
      render: (val: number) => formatNumber(val),
    },
    {
      key: 'escalationLevel',
      header: t('safety.escalation'),
      isNumeric: true,
      width: 120,
      render: (val: number) => formatNumber(val),
    },
    {
      key: 'assignedAtUtc',
      header: t('safety.assignedAt'),
      width: 150,
      sortable: true,
      render: (val: string | null) => (val ? formatDate(val) : '-'),
    },
    {
      key: 'actions',
      header: t('common.actions'),
      width: 170,
      render: (_: unknown, row: IncidentWorkflow) => (
        <div className="vdbus-cell__actions">
          <Button variant="ghost" size="sm" onClick={() => handleAssignWorkflow(row.id)}>
            {t('safety.assign')}
          </Button>
          <Button variant="ghost" size="sm" onClick={() => handleLoadLogs(row.id)}>
            {t('safety.viewLogs')}
          </Button>
        </div>
      ),
    },
  ];

  const logColumns: Column<IncidentWorkflowLog>[] = [
    {
      key: 'occurredAtUtc',
      header: t('common.createdAt'),
      width: 150,
      sortable: true,
      render: (val: string) => formatDate(val),
    },
    { key: 'action', header: t('safety.action'), width: 160 },
    { key: 'description', header: t('common.description'), width: 260 },
    {
      key: 'statusAfter',
      header: t('common.status'),
      width: 140,
      render: (val: number) => {
        const cfg = WORKFLOW_STATUS[val] ?? { label: 'N/A', variant: 'neutral' as const };
        return <Badge variant={cfg.variant}>{cfg.label}</Badge>;
      },
    },
  ];

  const tabs = [
    { id: 'alerts', label: t('safety.tab.alerts'), count: alerts.length },
    { id: 'behaviors', label: t('safety.tab.behaviors'), count: behaviors.length },
    { id: 'accidents', label: t('safety.tab.accidents'), count: accidents.length },
    { id: 'policies', label: t('safety.tab.policies'), count: policies.length },
    { id: 'sos', label: t('safety.tab.sos'), count: sosRequests.length },
    { id: 'risks', label: t('safety.tab.risks'), count: risks.length },
    { id: 'workflows', label: t('safety.tab.workflows'), count: workflows.length },
  ];

  const renderTable = () => {
    const common = {
      isLoading,
      isError: Boolean(loadError),
      errorMessage: loadError ?? undefined,
      onRetry: fetchAll,
    };

    switch (activeTab) {
      case 'behaviors':
        return (
          <DataTable
            data={behaviorTable.items}
            columns={behaviorColumns}
            rowKey={(r) => r.id}
            {...common}
            sortColumn={behaviorTable.sortColumn}
            sortDirection={behaviorTable.sortDirection}
            onSort={behaviorTable.toggleSort}
            emptyText={t('safety.noBehavior')}
            csvFileName={`vdbus-hanh-vi-lai-xe-${new Date().toISOString().slice(0, 10)}.csv`}
            pagination={{
              pageIndex: behaviorTable.pageIndex,
              pageSize: behaviorTable.pageSize,
              totalItems: behaviorTable.totalItems,
              onPageChange: behaviorTable.setPageIndex,
              onPageSizeChange: behaviorTable.setPageSize,
            }}
          />
        );
      case 'accidents':
        return (
          <DataTable
            data={accidentTable.items}
            columns={accidentColumns}
            rowKey={(r) => r.id}
            {...common}
            sortColumn={accidentTable.sortColumn}
            sortDirection={accidentTable.sortDirection}
            onSort={accidentTable.toggleSort}
            emptyText={t('safety.noAccident')}
            csvFileName={`vdbus-tai-nan-${new Date().toISOString().slice(0, 10)}.csv`}
            pagination={{
              pageIndex: accidentTable.pageIndex,
              pageSize: accidentTable.pageSize,
              totalItems: accidentTable.totalItems,
              onPageChange: accidentTable.setPageIndex,
              onPageSizeChange: accidentTable.setPageSize,
            }}
          />
        );
      case 'policies':
        return (
          <DataTable
            data={policyTable.items}
            columns={policyColumns}
            rowKey={(r) => r.id}
            {...common}
            sortColumn={policyTable.sortColumn}
            sortDirection={policyTable.sortDirection}
            onSort={policyTable.toggleSort}
            emptyText={t('safety.noPolicy')}
            csvFileName={`vdbus-bao-hiem-${new Date().toISOString().slice(0, 10)}.csv`}
            pagination={{
              pageIndex: policyTable.pageIndex,
              pageSize: policyTable.pageSize,
              totalItems: policyTable.totalItems,
              onPageChange: policyTable.setPageIndex,
              onPageSizeChange: policyTable.setPageSize,
            }}
          />
        );
      case 'sos':
        return (
          <DataTable
            data={sosTable.items}
            columns={sosColumns}
            rowKey={(r) => r.id}
            {...common}
            sortColumn={sosTable.sortColumn}
            sortDirection={sosTable.sortDirection}
            onSort={sosTable.toggleSort}
            emptyText={t('safety.noSos')}
            csvFileName={`vdbus-sos-${new Date().toISOString().slice(0, 10)}.csv`}
            pagination={{
              pageIndex: sosTable.pageIndex,
              pageSize: sosTable.pageSize,
              totalItems: sosTable.totalItems,
              onPageChange: sosTable.setPageIndex,
              onPageSizeChange: sosTable.setPageSize,
            }}
          />
        );
      case 'risks':
        return (
          <DataTable
            data={riskTable.items}
            columns={riskColumns}
            rowKey={(r) => r.id}
            {...common}
            sortColumn={riskTable.sortColumn}
            sortDirection={riskTable.sortDirection}
            onSort={riskTable.toggleSort}
            emptyText={t('safety.noRisk')}
            csvFileName={`vdbus-danh-gia-rui-ro-${new Date().toISOString().slice(0, 10)}.csv`}
            pagination={{
              pageIndex: riskTable.pageIndex,
              pageSize: riskTable.pageSize,
              totalItems: riskTable.totalItems,
              onPageChange: riskTable.setPageIndex,
              onPageSizeChange: riskTable.setPageSize,
            }}
          />
        );
      case 'workflows':
        return (
          <DataTable
            data={workflowTable.items}
            columns={workflowColumns}
            rowKey={(r) => r.id}
            {...common}
            sortColumn={workflowTable.sortColumn}
            sortDirection={workflowTable.sortDirection}
            onSort={workflowTable.toggleSort}
            emptyText={t('safety.noWorkflow')}
            csvFileName={`vdbus-quy-trinh-su-co-${new Date().toISOString().slice(0, 10)}.csv`}
            pagination={{
              pageIndex: workflowTable.pageIndex,
              pageSize: workflowTable.pageSize,
              totalItems: workflowTable.totalItems,
              onPageChange: workflowTable.setPageIndex,
              onPageSizeChange: workflowTable.setPageSize,
            }}
          />
        );
      default:
        return (
          <DataTable
            data={alertTable.items}
            columns={alertColumns}
            rowKey={(r) => r.id}
            {...common}
            sortColumn={alertTable.sortColumn}
            sortDirection={alertTable.sortDirection}
            onSort={alertTable.toggleSort}
            emptyText={t('safety.noAlert')}
            csvFileName={`vdbus-canh-bao-${new Date().toISOString().slice(0, 10)}.csv`}
            pagination={{
              pageIndex: alertTable.pageIndex,
              pageSize: alertTable.pageSize,
              totalItems: alertTable.totalItems,
              onPageChange: alertTable.setPageIndex,
              onPageSizeChange: alertTable.setPageSize,
            }}
          />
        );
    }
  };

  return (
    <div className="vdbus-page">
      <PageHeader
        title={t('safety.title')}
        subtitle={t('safety.subtitle')}
        breadcrumbs={[{ label: t('nav.group.safety') }, { label: t('nav.safety') }]}
        actions={
          <>
            <Button variant="outline" size="sm" onClick={fetchAll} disabled={isLoading}>
              <IconRefresh size={14} /> {t('common.refresh')}
            </Button>
            {activeTab === 'accidents' && (
              <Button variant="primary" size="sm" onClick={() => setIsModalOpen(true)}>
                <IconPlus size={14} /> {t('safety.reportAccident')}
              </Button>
            )}
          </>
        }
      />

      <Banner variant="warning" title={t('safety.title')}>
        {t('safety.subtitle')}
      </Banner>

      {summary && (
        <div className="vdbus-stat-row">
          <div className="vdbus-stat">
            <span className="vdbus-stat__label">{t('safety.stat.total')}</span>
            <span className="vdbus-stat__value">{formatNumber(summary.total)}</span>
          </div>
          <div className="vdbus-stat">
            <span className="vdbus-stat__label">{t('safety.stat.active')}</span>
            <span className="vdbus-stat__value">{formatNumber(summary.active)}</span>
          </div>
          <div className="vdbus-stat">
            <span className="vdbus-stat__label">{t('safety.stat.warning')}</span>
            <span className="vdbus-stat__value">{formatNumber(summary.warning)}</span>
          </div>
          <div className="vdbus-stat">
            <span className="vdbus-stat__label">{t('safety.stat.critical')}</span>
            <span className="vdbus-stat__value">{formatNumber(summary.critical)}</span>
          </div>
          <div className="vdbus-stat">
            <span className="vdbus-stat__label">{t('safety.stat.emergency')}</span>
            <span className="vdbus-stat__value">{formatNumber(summary.emergency)}</span>
          </div>
        </div>
      )}

      <Tabs
        items={tabs}
        activeId={activeTab}
        onChange={(id) => setActiveTab(id)}
        className="vdbus-page__tabs"
      />

      <div className="vdbus-panel">{renderTable()}</div>

      {activeTab === 'workflows' && workflowLogs.length > 0 && (
        <div className="vdbus-panel">
          <h3 className="vdbus-panel__title">{t('safety.workflowLogs')}</h3>
          <DataTable
            data={logTable.items}
            columns={logColumns}
            rowKey={(r) => r.id}
            emptyText={t('safety.noWorkflow')}
            sortColumn={logTable.sortColumn}
            sortDirection={logTable.sortDirection}
            onSort={logTable.toggleSort}
            pagination={{
              pageIndex: logTable.pageIndex,
              pageSize: logTable.pageSize,
              totalItems: logTable.totalItems,
              onPageChange: logTable.setPageIndex,
              onPageSizeChange: logTable.setPageSize,
            }}
          />
        </div>
      )}

      {/* Modal báo cáo tai nạn */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={t('safety.reportAccident')}
        footer={
          <>
            <Button variant="ghost" onClick={() => setIsModalOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button variant="primary" onClick={handleReportAccident} disabled={isSaving}>
              {isSaving ? t('app.loading') : t('common.save')}
            </Button>
          </>
        }
      >
        <div className="vdbus-form">
          <FormField label={t('safety.licensePlate')} required>
            <Input
              value={formLicensePlate}
              onChange={(e) => setFormLicensePlate(e.target.value)}
              placeholder="29C-12345"
            />
          </FormField>

          <FormField label={t('safety.address')}>
            <Input
              value={formAddress}
              onChange={(e) => setFormAddress(e.target.value)}
              placeholder="Km 12 QL1A, Hoàng Mai, Hà Nội"
            />
          </FormField>

          <FormField label={t('safety.injured')}>
            <Input
              type="number"
              value={formInjured}
              onChange={(e) => setFormInjured(e.target.value)}
              isTabular
            />
          </FormField>

          <FormField label={t('safety.vehicleDamage')}>
            <Input
              type="number"
              value={formVehicleDamage}
              onChange={(e) => setFormVehicleDamage(e.target.value)}
              isTabular
            />
          </FormField>

          <FormField label={t('safety.cargoDamage')}>
            <Input
              type="number"
              value={formCargoDamage}
              onChange={(e) => setFormCargoDamage(e.target.value)}
              isTabular
            />
          </FormField>

          <FormField label={t('safety.thirdPartyDamage')}>
            <Input
              type="number"
              value={formThirdPartyDamage}
              onChange={(e) => setFormThirdPartyDamage(e.target.value)}
              isTabular
            />
          </FormField>

          <FormField label={t('safety.policeReport')}>
            <Input
              value={formPoliceReport}
              onChange={(e) => setFormPoliceReport(e.target.value)}
              placeholder="1234/2026/C07"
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
