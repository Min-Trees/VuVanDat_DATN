import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  PageHeader, Button, Badge, Input, Banner, Tabs, useToast,
  IconRefresh, IconFileText, IconClock, IconShield,
} from '@vdbus/design-system';
import { useI18n } from '../i18n/i18nContext';
import {
  copilotService,
  meteringService,
  type TenantUsageMetering,
  type SubscriptionPlan,
} from '../services/apiService';
import '../styles/Chat.scss';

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

interface QuotaMeter {
  key: 'vehicles' | 'orders' | 'iot' | 'storage';
  label: string;
  used: number;
  max: number;
  percent: number;
  unit: string;
}

/** Render markdown don gian (bang, tieu de, danh sach, bo, ma, trich dan) khong can thu vien ngoai. */
const renderInline = (line: string): React.ReactNode => {
  const parts = line.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return <strong key={i}>{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith('`') && part.endsWith('`')) {
      return <code key={i}>{part.slice(1, -1)}</code>;
    }
    return part;
  });
};

const isTableSeparator = (line: string) => /^\|?[\s:|-]+\|?$/.test(line) && line.includes('-');
const splitTableRow = (line: string) =>
  line.replace(/^\|/, '').replace(/\|$/, '').split('|').map((cell) => cell.trim());

const renderMarkdown = (text: string): React.ReactNode => {
  const lines = text.split('\n');
  const blocks: React.ReactNode[] = [];
  let listItems: string[] = [];
  let i = 0;

  const flushList = (key: string) => {
    if (listItems.length) {
      blocks.push(
        <ul key={key}>
          {listItems.map((item, idx) => <li key={idx}>{renderInline(item)}</li>)}
        </ul>
      );
      listItems = [];
    }
  };

  while (i < lines.length) {
    const line = lines[i].trim();
    if (!line) { flushList(`br-${i}`); i++; continue; }

    // Bang Markdown: dong header + dong phan cach + cac dong du lieu
    if (line.includes('|') && i + 1 < lines.length && isTableSeparator(lines[i + 1].trim())) {
      flushList(`ul-${i}`);
      const headers = splitTableRow(line);
      const rows: string[][] = [];
      i += 2;
      while (i < lines.length && lines[i].trim().includes('|')) {
        rows.push(splitTableRow(lines[i].trim()));
        i++;
      }
      blocks.push(
        <div className="vdbus-chat__table-wrap" key={`table-${i}`}>
          <table className="vdbus-chat__table">
            <thead><tr>{headers.map((h, idx) => <th key={idx}>{renderInline(h)}</th>)}</tr></thead>
            <tbody>
              {rows.map((row, rIdx) => (
                <tr key={rIdx}>{row.map((cell, cIdx) => <td key={cIdx}>{renderInline(cell)}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>
      );
      continue;
    }

    const bullet = line.match(/^[-*•]\s+(.+)$/);
    const numbered = line.match(/^\d+[.)]\s+(.+)$/);
    if (bullet || numbered) {
      listItems.push((bullet ?? numbered)![1]);
      i++;
      continue;
    }
    flushList(`ul-${i}`);

    if (line.startsWith('>')) {
      blocks.push(
        <blockquote key={`quote-${i}`} className="vdbus-chat__quote">
          {renderInline(line.replace(/^>\s*/, ''))}
        </blockquote>
      );
    } else {
      const heading = line.match(/^#{1,3}\s+(.+)$/);
      if (heading) {
        blocks.push(<strong key={`h-${i}`}>{renderInline(heading[1])}</strong>);
      } else {
        blocks.push(<p key={`p-${i}`}>{renderInline(line)}</p>);
      }
    }
    i++;
  }
  flushList('ul-end');
  return <div className="vdbus-chat__markdown">{blocks}</div>;
};

export const SubscriptionsCopilotPage: React.FC = () => {
  const { t, formatCurrencyVnd, formatNumber } = useI18n();
  const { addToast } = useToast();
  const [upgradingPlan, setUpgradingPlan] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<'copilot' | 'subscriptions'>('copilot');
  const [inputQuestion, setInputQuestion] = useState('');
  const [isAsking, setIsAsking] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const bodyRef = useRef<HTMLDivElement>(null);

  const [usage, setUsage] = useState<TenantUsageMetering | null>(null);
  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [isLoadingUsage, setIsLoadingUsage] = useState(true);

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
        if (!cancelled) { setUsage(null); setPlans([]); }
      } finally {
        if (!cancelled) setIsLoadingUsage(false);
      }
    };
    load();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    setMessages([{
      id: 'msg-0',
      sender: 'copilot',
      content: t('subscriptions.copilot'),
      timestamp: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }),
    }]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const el = bodyRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, isAsking]);

  const handleSendQuestion = async (questionText: string) => {
    const question = questionText.trim();
    if (!question || isAsking) return;

    const time = new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
    setMessages((prev) => [...prev, {
      id: `user-${Date.now()}`, sender: 'user', content: question, timestamp: time,
    }]);
    setInputQuestion('');
    setIsAsking(true);

    try {
      const res = await copilotService.query(question);
      setMessages((prev) => [...prev, {
        id: `copilot-${Date.now()}`,
        sender: 'copilot',
        content: res.answerMarkdown,
        sources: res.dataSourcesCited,
        recordsCount: res.referencedRecordsCount,
        timestamp: new Date(res.calculatedAtUtc).toLocaleTimeString('vi-VN', {
          hour: '2-digit', minute: '2-digit',
        }),
      }]);
    } catch (err) {
      setMessages((prev) => [...prev, {
        id: `copilot-err-${Date.now()}`,
        sender: 'copilot',
        content: err instanceof Error ? err.message : t('app.error'),
        timestamp: time,
        isError: true,
      }]);
    } finally {
      setIsAsking(false);
    }
  };

  const meters: QuotaMeter[] = useMemo(() => usage ? [
    { key: 'vehicles', label: t('subscriptions.vehicles'), used: usage.activeVehicles, max: usage.maxVehicles, percent: usage.vehicleUsagePercentage, unit: 'xe' },
    { key: 'orders', label: t('subscriptions.orders'), used: usage.ordersThisMonth, max: usage.maxOrdersPerMonth, percent: usage.orderUsagePercentage, unit: t('common.totalRecords') },
    { key: 'iot', label: t('subscriptions.iot'), used: usage.ioTEventsToday, max: usage.maxIoTEventsPerDay, percent: usage.ioTUsagePercentage, unit: 'events' },
    { key: 'storage', label: t('subscriptions.storage'), used: usage.storageUsedMb, max: usage.maxStorageMb, percent: usage.storageUsagePercentage, unit: 'MB' },
  ] : [], [usage, t]);

  const userQuestionCount = messages.filter((m) => m.sender === 'user').length;
  const citedSourcesCount = useMemo(() =>
    new Set(messages.flatMap((m) => m.sources ?? [])).size, [messages]);

  return (
    <div className="vdbus-page">
      <PageHeader
        title={t('subscriptions.title')}
        subtitle={t('subscriptions.subtitle')}
        breadcrumbs={[{ label: t('nav.group.system') }, { label: t('nav.subscriptions') }]}
        actions={
          <div style={{ display: 'flex', gap: 'var(--vdbus-space-2)', alignItems: 'center' }}>
            {usage && <Badge variant="info">{usage.planName}</Badge>}
            {usage?.isQuotaExceeded && <Badge variant="error">{t('subscriptions.quotaExceeded')}</Badge>}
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
        <div className="vdbus-chat">
          <div className="vdbus-chat__layout">
            <section className="vdbus-chat__main" aria-label={t('subscriptions.copilot')}>
              <header className="vdbus-chat__header">
                <div className="vdbus-chat__identity">
                  <div className="vdbus-chat__avatar"><IconFileText size={18} /></div>
                  <div>
                    <h2 className="vdbus-chat__title">{t('subscriptions.copilot')}</h2>
                    <div className="vdbus-chat__status">
                      <span className="vdbus-chat__dot" />
                      {t('subscriptions.copilotSources')} · {t('subscriptions.subtitle')}
                    </div>
                  </div>
                </div>
                <div className="vdbus-chat__actions">
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={isAsking || messages.length <= 1}
                    onClick={() => setMessages((prev) => prev.slice(0, 1))}
                  >
                    <IconRefresh size={14} /> Xóa lịch sử
                  </Button>
                </div>
              </header>

              <div className="vdbus-chat__body" ref={bodyRef}>
                {messages.length <= 1 && (
                  <div className="vdbus-chat__welcome">
                    <h3 className="vdbus-chat__welcome-title">{t('subscriptions.copilot')}</h3>
                    <p className="vdbus-chat__welcome-text">{messages[0]?.content}</p>
                    <div className="vdbus-chat__prompts">
                      {sampleQuestions.map((q, idx) => (
                        <button
                          key={idx}
                          type="button"
                          className="vdbus-chat__prompt"
                          onClick={() => void handleSendQuestion(q)}
                          disabled={isAsking}
                        >
                          <IconClock size={14} className="vdbus-chat__prompt-icon" />
                          <span>{q}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {messages.map((msg) => (
                  <div key={msg.id} className={`vdbus-chat__msg vdbus-chat__msg--${msg.sender}`}>
                    <div className={`vdbus-chat__bubble${msg.isError ? ' vdbus-chat__bubble--error' : ''}`}>
                      {msg.sender === 'copilot' && !msg.isError ? renderMarkdown(msg.content) : msg.content}
                    </div>

                    {msg.sender === 'copilot' && msg.sources && msg.sources.length > 0 && (
                      <div className="vdbus-chat__sources">
                        <div className="vdbus-chat__sources-label">
                          <IconFileText size={13} />
                          {t('subscriptions.copilotSources')} ({msg.recordsCount} {t('common.totalRecords')})
                        </div>
                        <div className="vdbus-chat__source-list">
                          {msg.sources.map((src) => (
                            <span key={src} className="vdbus-chip vdbus-chip--sm">{src}</span>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="vdbus-chat__meta">
                      <span className="vdbus-chat__time">{msg.timestamp}</span>
                    </div>
                  </div>
                ))}

                {isAsking && (
                  <div className="vdbus-chat__msg vdbus-chat__msg--copilot">
                    <div className="vdbus-chat__bubble">
                      <span className="vdbus-chat__typing">
                        {t('app.loading')}
                        <span className="vdbus-chat__typing-dot" />
                        <span className="vdbus-chat__typing-dot" />
                        <span className="vdbus-chat__typing-dot" />
                      </span>
                    </div>
                  </div>
                )}
              </div>

              <div className="vdbus-chat__composer">
                <div className="vdbus-chat__input-row">
                  <Input
                    placeholder={t('subscriptions.askPlaceholder')}
                    value={inputQuestion}
                    onChange={(e) => setInputQuestion(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) handleSendQuestion(inputQuestion);
                    }}
                    aria-label={t('subscriptions.askPlaceholder')}
                  />
                  <Button
                    variant="primary"
                    onClick={() => void handleSendQuestion(inputQuestion)}
                    disabled={isAsking || !inputQuestion.trim()}
                  >
                    {isAsking ? t('app.loading') : t('subscriptions.ask')}
                  </Button>
                </div>
                <div className="vdbus-chat__hint">
                  Enter để gửi · Trả lời dựa trên dữ liệu vận hành thực tế, chỉ đọc
                </div>
              </div>
            </section>

            <aside className="vdbus-chat__side">
              <div className="vdbus-chat__side-card">
                <h3 className="vdbus-chat__side-title">Phiên trò chuyện</h3>
                <div className="vdbus-chat__stat">
                  <span>Câu hỏi đã đặt</span><strong>{userQuestionCount}</strong>
                </div>
                <div className="vdbus-chat__stat">
                  <span>Nguồn dữ liệu đã trích dẫn</span><strong>{citedSourcesCount}</strong>
                </div>
                {usage?.isQuotaExceeded && (
                  <div className="vdbus-chat__stat">
                    <span>Trạng thái hạn mức</span><Badge variant="error">{t('subscriptions.quotaExceeded')}</Badge>
                  </div>
                )}
              </div>

              <div className="vdbus-chat__side-card">
                <h3 className="vdbus-chat__side-title">Cách sử dụng</h3>
                <p className="vdbus-chat__side-text">
                  Đặt câu hỏi bằng ngôn ngữ tự nhiên về đội xe, chuyến hàng, nhiên liệu, công nợ
                  hoặc tuân thủ. Mỗi câu trả lời đều kèm nguồn dữ liệu tham chiếu để đối soát.
                </p>
                <div className="vdbus-chat__stat">
                  <span><IconShield size={13} /> Chế độ chỉ đọc</span><Badge variant="success">Bật</Badge>
                </div>
              </div>
            </aside>
          </div>
        </div>
      )}

      {activeTab === 'subscriptions' && (
        <>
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
                        meter.percent >= 90 ? 'vdbus-kpi__value--error'
                          : meter.percent >= 75 ? 'vdbus-kpi__value--primary' : ''
                      }`}
                    >
                      {formatNumber(meter.used)} / {formatNumber(meter.max)}
                    </div>
                    <div className="vdbus-progress" style={{ marginTop: 'var(--vdbus-space-2)' }}>
                      <div className="vdbus-progress__track">
                        <div
                          className={`vdbus-progress__bar ${meter.percent >= 100 ? 'vdbus-progress__bar--complete' : ''}`}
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
              <Banner variant="warning" title={t('app.error')}>{t('subscriptions.currentPlan')}</Banner>
            </div>
          )}

          {plans.length > 0 && (
            <div className="vdbus-grid-3">
              {plans.map((plan) => {
                const isCurrent = usage?.planTier?.toLowerCase() === plan.tier?.toLowerCase();
                return (
                  <div
                    key={plan.id}
                    className="vdbus-panel"
                    style={isCurrent ? { borderColor: 'var(--vdbus-color-primary)', borderWidth: '2px' } : undefined}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 'var(--vdbus-space-2)' }}>
                      <h3 className="vdbus-panel__title">{plan.name}</h3>
                      {isCurrent && <Badge variant="info">{t('subscriptions.currentPlan')}</Badge>}
                    </div>
                    <div className="vdbus-kpi__value" style={{ marginTop: 'var(--vdbus-space-2)' }}>
                      {plan.monthlyPriceVnd > 0 ? formatCurrencyVnd(plan.monthlyPriceVnd) : t('common.free')}
                      <span style={{ fontSize: 'var(--vdbus-font-size-xs)', fontWeight: 'var(--vdbus-font-weight-regular)' }}>
                        {plan.monthlyPriceVnd > 0 ? ` ${t('subscriptions.perMonth')}` : ''}
                      </span>
                    </div>
                    <div className="vdbus-cell__sub" style={{ marginTop: 'var(--vdbus-space-1)' }}>
                      {plan.featureSummary}
                    </div>
                    <ul className="vdbus-cell__muted" style={{ margin: 'var(--vdbus-space-3) 0 0', paddingLeft: 'var(--vdbus-space-5)', lineHeight: 1.7 }}>
                      <li>{t('subscriptions.vehicles')}: {formatNumber(plan.maxVehicles)}</li>
                      <li>{t('subscriptions.orders')}: {formatNumber(plan.maxOrdersPerMonth)}</li>
                      <li>{t('subscriptions.iot')}: {formatNumber(plan.maxIoTEventsPerDay)}</li>
                      <li>{t('subscriptions.storage')}: {formatNumber(plan.maxStorageMb)} MB</li>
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
                        {isCurrent ? t('subscriptions.currentPlan')
                          : upgradingPlan === plan.tier ? 'Đang gửi yêu cầu...'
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
