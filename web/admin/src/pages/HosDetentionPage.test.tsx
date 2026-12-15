import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { HosDetentionPage } from './HosDetentionPage';
import { ToastProvider } from '@vdbus/design-system';
import { I18nProvider } from '../i18n/i18nContext';

vi.mock('../services/apiService', () => ({
  hosFleetService: {
    getFleetOverview: vi.fn().mockResolvedValue([
      {
        driverId: 'd-1',
        driverName: 'Nguyễn Văn Tuấn',
        vehiclePlate: '43C-189.24',
        continuousDrivingMinutes: 185,
        remainingContinuousMinutes: 55,
        dailyDrivingMinutes: 320,
        remainingDailyMinutes: 280,
        alertLevel: 0,
        alertMessage: 'Bình thường',
        nextRequiredRestMinutes: 15,
        legalNotice: 'Nghị định 10/2020/NĐ-CP',
      },
    ]),
  },
  detentionService: {
    getRecords: vi.fn().mockResolvedValue([
      {
        id: 'det-1',
        geofence: { id: 'g-1', name: 'Kho Tổng Vinamilk Đà Nẵng' },
        vehicle: { id: 'v-1', licensePlate: '43C-189.24' },
        customer: { id: 'c-1', name: 'Vinamilk Chi nhánh Đà Nẵng' },
        arrivedAtUtc: '2026-12-07T01:00:00Z',
        departedAtUtc: null,
        freeTimeMinutes: 60,
        detentionMinutes: 80,
        detentionFeeVnd: 50000,
        status: 'Tracking',
        notes: 'Chờ bốc hàng',
      },
    ]),
  },
}));

describe('HosDetentionPage', () => {
  it('renders HOS banner, metric cards and drivers table', async () => {
    render(
      <ToastProvider>
        <I18nProvider>
          <HosDetentionPage />
        </I18nProvider>
      </ToastProvider>
    );

    expect(await screen.findByText('Giám sát Giờ lái (HOS) & Quản lý Phí neo xe (Detention)')).toBeDefined();
    expect(screen.getByText(/Hạn mức giờ lái được cấu hình theo quy định nội bộ/)).toBeDefined();
    expect(screen.getByText('Tài xế đang vận hành')).toBeDefined();
    expect(await screen.findByText('Nguyễn Văn Tuấn')).toBeDefined();
  });

  it('switches to Detention tab and renders detention records table', async () => {
    render(
      <ToastProvider>
        <I18nProvider>
          <HosDetentionPage />
        </I18nProvider>
      </ToastProvider>
    );

    await screen.findByText('Nguyễn Văn Tuấn');
    const detentionTab = screen.getByText(/Phí neo xe kho hàng \(Detention Billing\)/);
    fireEvent.click(detentionTab);

    expect(await screen.findByText('Tổng sự kiện neo xe')).toBeDefined();
    expect(await screen.findByText('Kho Tổng Vinamilk Đà Nẵng')).toBeDefined();
    expect(screen.getByText(/Vinamilk Chi nhánh Đà Nẵng/)).toBeDefined();
  });
});
