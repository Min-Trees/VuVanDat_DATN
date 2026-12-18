import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { SubscriptionsCopilotPage } from './SubscriptionsCopilotPage';
import { ToastProvider } from '@vdbus/design-system';
import { I18nProvider } from '../i18n/i18nContext';

const mockQuery = vi.fn();
const mockGetUsage = vi.fn();
const mockGetPlans = vi.fn();

vi.mock('../services/apiService', async () => {
  const actual = await vi.importActual<typeof import('../services/apiService')>(
    '../services/apiService'
  );
  return {
    ...actual,
    copilotService: {
      query: (question: string) => mockQuery(question),
    },
    meteringService: {
      getUsage: () => mockGetUsage(),
      getPlans: () => mockGetPlans(),
    },
  };
});

describe('SubscriptionsCopilotPage', () => {
  beforeEach(() => {
    mockQuery.mockReset();
    mockGetUsage.mockReset();
    mockGetPlans.mockReset();

    mockQuery.mockResolvedValue({
      question: 'q',
      answerMarkdown: '43H-012.88 có mức tiêu hao bất thường nhất.',
      dataSourcesCited: ['FuelRecords', 'Vehicles'],
      referencedRecordsCount: 12,
      calculatedAtUtc: new Date().toISOString(),
      isReadOnly: true,
    });

    mockGetUsage.mockResolvedValue({
      tenantId: 't1',
      tenantName: 'VDBus',
      planName: 'Gói Doanh Nghiệp (Enterprise)',
      planTier: 'Enterprise',
      activeVehicles: 48,
      maxVehicles: 100,
      vehicleUsagePercentage: 48,
      ordersThisMonth: 420,
      maxOrdersPerMonth: 2000,
      orderUsagePercentage: 21,
      ioTEventsToday: 840000,
      maxIoTEventsPerDay: 2000000,
      ioTUsagePercentage: 42,
      storageUsedMb: 3450,
      maxStorageMb: 10240,
      storageUsagePercentage: 33.7,
      isQuotaExceeded: false,
      warningMessage: '',
    });

    mockGetPlans.mockResolvedValue([]);
  });

  it('renders page header, tabs and sample question chips', async () => {
    render(
      <ToastProvider>
        <I18nProvider>
          <SubscriptionsCopilotPage />
        </I18nProvider>
      </ToastProvider>
    );

    expect(await screen.findByText('Gói Thuê Bao, Định Mức & AI Copilot')).toBeDefined();
    expect(screen.getAllByText('Trợ lý Vận hành AI').length).toBeGreaterThan(0);
    expect(screen.getByText('Gói hiện tại')).toBeDefined();
    expect(
      screen.getByText(/Xe nào trong đội xe có mức tiêu hao nhiên liệu bất thường nhất tháng này\?/)
    ).toBeDefined();
  });

  it('sends a sample question and renders the copilot answer with sources', async () => {
    render(
      <ToastProvider>
        <I18nProvider>
          <SubscriptionsCopilotPage />
        </I18nProvider>
      </ToastProvider>
    );

    const sampleBtn = screen.getByText(
      /Xe nào trong đội xe có mức tiêu hao nhiên liệu bất thường nhất tháng này\?/
    );
    fireEvent.click(sampleBtn);

    await waitFor(() => expect(mockQuery).toHaveBeenCalled());

    expect(await screen.findByText(/43H-012.88/)).toBeDefined();
    // Banner + danh sach nguon deu dung chung nhan "Nguồn dữ liệu tham chiếu"
    expect(screen.getAllByText(/Nguồn dữ liệu tham chiếu/).length).toBeGreaterThan(0);
    expect(screen.getByText('FuelRecords')).toBeDefined();
  });

  it('switches to subscriptions tab and shows quota usage', async () => {
    render(
      <ToastProvider>
        <I18nProvider>
          <SubscriptionsCopilotPage />
        </I18nProvider>
      </ToastProvider>
    );

    const subTab = screen.getByText('Gói hiện tại');
    fireEvent.click(subTab);

    await waitFor(() => expect(mockGetUsage).toHaveBeenCalled());

    expect(await screen.findByText('Gói Doanh Nghiệp (Enterprise)')).toBeDefined();
    expect(screen.getByText('Phương tiện')).toBeDefined();
    expect(screen.getByText('Đơn hàng tháng')).toBeDefined();
    expect(screen.getAllByText(/Mức sử dụng/).length).toBeGreaterThan(0);
  });
});
