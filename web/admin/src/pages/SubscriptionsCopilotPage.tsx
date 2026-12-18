import React, { useEffect, useState } from 'react';
import { PageHeader, Button, Badge, Input, Banner, Tabs, useToast } from '@vdbus/design-system';
import { useI18n } from '../i18n/i18nContext';
import {
  copilotService,
  meteringService,
  type TenantUsageMetering,
  type SubscriptionPlan,
} from '../services/apiService';
import '../styles/Page.scss';

export interface ChatMessage {
  id: string;
  sender: 'user' | 'copilot';
  content: string;
  sources?: string[];
  recordsCount?: number;
  timestamp: string;
  isError?: boolean;
}

const sampleQuestions = [
  'Xe nào trong đội xe có mức tiêu hao nhiên liệu bất thường nhất tháng này?',
  'So sánh doanh thu và lợi nhuận giữa tuyến Đà Nẵng - Chu Lai và Hà Nội - Vinh',
  'Có những xe nào sắp hết hạn đăng kiểm trong 15 ngày tới?',
  'Khách hàng nào đóng góp tỷ trọng lợi nhuận gộp cao nhất quý này?',
];

/** Thanh do hanh muc - dong bo voi backend Metering DTO */
interface QuotaMeter {
  key: 'vehicles' | 'orders' | 'iot' | 'storage';
  label: string;
  used: number;
  max: number;
  percent: number;
  unit: string;
}

export const SubscriptionsCopilotPage: React.FC = () => {
  const { t, formatCurrencyVnd, formatNumber } = useI18n();
  const { addToast } = useToast();
  const [upgradingPlan, setUpgradingPlan] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<'copilot' | 'subscriptions'>('copilot');
  const [inputQuestion, setInputQuestion] = useState('');
  const [isAsking, setIsAsking] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);

  const [usage, setUsage] = useState<TenantUsageMetering | null>(null);
  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [isLoadingUsage, setIsLoadingUsage] = useState(true);

  // -------------------------------------------------------------------------
  // Tai du lieu dinh muc (Metering) va danh sach goi
  // -------------------------------------------------------------------------
  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      setIsLoadingUsage(true);
      try {
        const [usageRes, plansRes] = await Promise.all([
          meteringService.getUsage(),
          meteringService.getPlans(),
        ]);
        if (cancelled) return;
        setUsage(usageRes);
        setPlans(plansRes);
      } catch {
        if (!cancelled) {
          setUsage(null);
          setPlans([]);
        }
      } finally {
        if (!cancelled) setIsLoadingUsage(false);
      }
    };

    load();
    return () => {
      cancelled = true;
    };
  }, []);

  // -------------------------------------------------------------------------
  // Loi chao
  // -------------------------------------------------------------------------
  useEffect(() => {
    setMessages([
      {
        id: 'msg-0',
        sender: 'copilot',
        content: t('subscriptions.copilot'),
        timestamp: new Date().toLocaleTimeString('vi-VN', {
          hour: '2-digit',
          minute: '2-digit',
        }),
      },
    ]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // -------------------------------------------------------------------------
  // Gui cau hoi toi API Copilot that
  // -------------------------------------------------------------------------
  const handleSendQuestion = async (questionText: string) => {
    const question = questionText.trim();
    if (!question || isAsking) return;

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      sender: 'user',
      content: question,
      timestamp: new Date().toLocaleTimeString('vi-VN', {
        hour: '2-digit',
        minute: '2-digit',
      }),
    };
    setMessages((prev) => [...prev, userMsg]);
    setInputQuestion('');
    setIsAsking(true);

    try {
      const res = await copilotService.query(question);
      const copilotMsg: ChatMessage = {
        id: `copilot-${Date.now()}`,
        sender: 'copilot',
        content: res.answerMarkdown,
        sources: res.dataSourcesCited,
        recordsCount: res.referencedRecordsCount,
        timestamp: new Date(res.calculatedAtUtc).toLocaleTimeString('vi-VN', {
          hour: '2-digit',
          minute: '2-digit',
        }),
      };
      setMessages((prev) => [...prev, copilotMsg]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `copilot-err-${Date.now()}`,
          sender: 'copilot',
          content: err instanceof Error ? err.message : t('app.error'),
          timestamp: new Date().toLocaleTimeString('vi-VN', {
            hour: '2-digit',
            minute: '2-digit',
          }),
          isError: true,
        },
      ]);
    } finally {
      setIsAsking(false);
    }
  };

  // -------------------------------------------------------------------------
  // Chuyen du lieu metering thanh thanh do hanh muc
  // -------------------------------------------------------------------------
  const meters: QuotaMeter[] = usage
    ? [
        {
          key: 'vehicles',
          label: t('subscriptions.vehicles'),
          used: usage.activeVehicles,
          max: usage.maxVehicles,
          percent: usage.vehicleUsagePercentage,
          unit: 'xe',
        },
        {
          key: 'orders',
          label: t('subscriptions.orders'),
          used: usage.ordersThisMonth,
          max: usage.maxOrdersPerMonth,
          percent: usage.orderUsagePercentage,
          unit: t('common.totalRecords'),
        },
        {
          key: 'iot',
          label: t('subscriptions.iot'),
          used: usage.ioTEventsToday,
          max: usage.maxIoTEventsPerDay,
          percent: usage.ioTUsagePercentage,
          unit: 'events',
        },
        {
          key: 'storage',
          label: t('subscriptions.storage'),
          used: usage.storageUsedMb,
          max: usage.maxStorageMb,
          percent: usage.storageUsagePercentage,
          unit: 'MB',
        },
      ]
    : [];

  return (
    <div className="vdbus-page">
      <PageHeader
        title={t('subscriptions.title')}
        subtitle={t('subscriptions.subtitle')}
        breadcrumbs={[
          { label: t('nav.group.system') },
          { label: t('nav.subscriptions') },
        ]}
        actions={
          <div style={{ display: 'flex', gap: 'var(--vdbus-space-2)', alignItems: 'center' }}>
            {usage && <Badge variant="info">{usage.planName}</Badge>}
            {usage?.isQuotaExceeded && (
              <Badge variant="error">{t('subscriptions.quotaExceeded')}</Badge>
            )}
          </div>
        }
      />

      <Tabs
        items={[
          { id: 'copilot', label: t('subscriptions.copilot') },
          { id: 'subscriptions', label: t('subscriptions.currentPlan') },
        ]}
        activeId={activeTab}
        onChange={(id) => setActiveTab(id as 'copilot' | 'subscriptions')}
      />

      {activeTab === 'copilot' && (
        <>
          {/* Cau hoi goi y */}
          <div>
            <span className="vdbus-cell__muted">{t('subscriptions.askPlaceholder')}</span>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--vdbus-space-2)', marginTop: 'var(--vdbus-space-2)' }}>
              {sampleQuestions.map((q, idx) => (
                <button
                  key={idx}
                  type="button"
                  className="vdbus-chip"
                  onClick={() => handleSendQuestion(q)}
                  disabled={isAsking}
                >
                  {q}
                </button>
              ))}
            </div>
          </div>

          {/* Khung chat */}
          <div className="vdbus-panel vdbus-copilot-chat">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`vdbus-copilot-msg vdbus-copilot-msg--${msg.sender} ${
                  msg.isError ? 'vdbus-copilot-msg--error' : ''
                }`}
              >
                <div className="vdbus-copilot-msg__body">{msg.content}</div>

                {msg.sources && msg.sources.length > 0 && (
                  <div className="vdbus-copilot-msg__sources">
                    <strong>
                      {t('subscriptions.copilotSources')} ({msg.recordsCount}{' '}
                      {t('common.totalRecords')})
                    </strong>
                    <div className="vdbus-copilot-msg__source-list">
                      {msg.sources.map((src) => (
                        <span key={src} className="vdbus-chip vdbus-chip--sm">
                          {src}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                <div className="vdbus-copilot-msg__time">{msg.timestamp}</div>
              </div>
            ))}

            {isAsking && (
              <div className="vdbus-copilot-msg vdbus-copilot-msg--copilot">
                <div className="vdbus-copilot-msg__body">{t('app.loading')}</div>
              </div>
            )}
          </div>

          {/* O nhap */}
          <div style={{ display: 'flex', gap: 'var(--vdbus-space-2)' }}>
            <div style={{ flex: 1 }}>
              <Input
                placeholder={t('subscriptions.askPlaceholder')}
                value={inputQuestion}
                onChange={(e) => setInputQuestion(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleSendQuestion(inputQuestion);
                }}
                aria-label={t('subscriptions.askPlaceholder')}
              />
            </div>
            <Button
              variant="primary"
              onClick={() => handleSendQuestion(inputQuestion)}
              disabled={isAsking || !inputQuestion.trim()}
            >
              {isAsking ? t('app.loading') : t('subscriptions.ask')}
            </Button>
          </div>

          <Banner variant="info" title={t('subscriptions.copilot')}>
            {t('subscriptions.copilotSources')}
          </Banner>
        </>
      )}

      {activeTab === 'subscriptions' && (
        <>
          {/* Thanh do hanh muc */}
          {isLoadingUsage ? (
            <div className="vdbus-panel">{t('app.loading')}</div>
          ) : usage ? (
            <>
              {usage.isQuotaExceeded && (
                <Banner variant="error" title={t('subscriptions.quotaExceeded')}>
                  {usage.warningMessage}
                </Banner>
              )}

              <div className="vdbus-kpi-grid">
                {meters.map((meter) => (
                  <div key={meter.key} className="vdbus-kpi">
                    <div className="vdbus-kpi__header">
                      <span className="vdbus-kpi__label">{meter.label}</span>
                    </div>
                    <div
                      className={`vdbus-kpi__value ${
                        meter.percent >= 90
                          ? 'vdbus-kpi__value--error'
                          : meter.percent >= 75
                            ? 'vdbus-kpi__value--primary'
                            : ''
                      }`}
                    >
                      {formatNumber(meter.used)} / {formatNumber(meter.max)}
                    </div>
                    <div className="vdbus-progress" style={{ marginTop: 'var(--vdbus-space-2)' }}>
                      <div className="vdbus-progress__track">
                        <div
                          className={`vdbus-progress__bar ${
                            meter.percent >= 100 ? 'vdbus-progress__bar--complete' : ''
                          }`}
                          style={{ width: `${Math.min(meter.percent, 100)}%` }}
                        />
                      </div>
                      <span className="vdbus-progress__label">{formatNumber(meter.percent, 1)}%</span>
                    </div>
                    <div className="vdbus-kpi__hint">
                      {t('subscriptions.usage')}: {formatNumber(meter.percent, 1)}% ({meter.unit})
                    </div>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="vdbus-panel">
              <Banner variant="warning" title={t('app.error')}>
                {t('subscriptions.currentPlan')}
              </Banner>
            </div>
          )}

          {/* Bang gia goi */}
          {plans.length > 0 && (
            <div className="vdbus-grid-3">
              {plans.map((plan) => {
                const isCurrent = usage?.planTier?.toLowerCase() === plan.tier?.toLowerCase();
                return (
                  <div
                    key={plan.id}
                    className="vdbus-panel"
                    style={
                      isCurrent
                        ? { borderColor: 'var(--vdbus-color-primary)', borderWidth: '2px' }
                        : undefined
                    }
                  >
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'flex-start',
                        gap: 'var(--vdbus-space-2)',
                      }}
                    >
                      <h3 className="vdbus-panel__title">{plan.name}</h3>
                      {isCurrent && <Badge variant="info">{t('subscriptions.currentPlan')}</Badge>}
                    </div>

                    <div className="vdbus-kpi__value" style={{ marginTop: 'var(--vdbus-space-2)' }}>
                      {plan.monthlyPriceVnd > 0 ? formatCurrencyVnd(plan.monthlyPriceVnd) : t('common.free')}
                      <span
                        style={{
                          fontSize: 'var(--vdbus-font-size-xs)',
                          fontWeight: 'var(--vdbus-font-weight-regular)',
                        }}
                      >
                        {plan.monthlyPriceVnd > 0 ? ` ${t('subscriptions.perMonth')}` : ''}
                      </span>
                    </div>

                    <div className="vdbus-cell__sub" style={{ marginTop: 'var(--vdbus-space-1)' }}>
                      {plan.featureSummary}
                    </div>

                    <ul
                      className="vdbus-cell__muted"
                      style={{
                        margin: 'var(--vdbus-space-3) 0 0',
                        paddingLeft: 'var(--vdbus-space-5)',
                        lineHeight: 1.7,
                      }}
                    >
                      <li>
                        {t('subscriptions.vehicles')}: {formatNumber(plan.maxVehicles)}
                      </li>
                      <li>
                        {t('subscriptions.orders')}: {formatNumber(plan.maxOrdersPerMonth)}
                      </li>
                      <li>
                        {t('subscriptions.iot')}: {formatNumber(plan.maxIoTEventsPerDay)}
                      </li>
                      <li>
                        {t('subscriptions.storage')}: {formatNumber(plan.maxStorageMb)} MB
                      </li>
                    </ul>

                    <div style={{ marginTop: 'var(--vdbus-space-4)' }}>
                      <Button
                        variant={isCurrent ? 'secondary' : 'primary'}
                        size="sm"
                        disabled={isCurrent || upgradingPlan === plan.tier}
                        onClick={async () => {
                          setUpgradingPlan(plan.tier);
                          try {
                            const res = await meteringService.requestUpgrade(plan.tier || plan.name);
                            addToast(res.message, 'success');
                          } catch (err: any) {
                            addToast(err?.response?.data?.message || 'Chỉ Quản trị viên mới có thể yêu cầu nâng cấp gói.', 'error');
                          } finally {
                            setUpgradingPlan(null);
                          }
                        }}
                      >
                        {isCurrent
                          ? t('subscriptions.currentPlan')
                          : upgradingPlan === plan.tier
                            ? 'Đang gửi yêu cầu...'
                            : 'Chọn / Nâng cấp gói'}
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
};
