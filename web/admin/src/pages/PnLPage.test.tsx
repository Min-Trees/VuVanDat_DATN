import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { PnLPage } from './PnLPage';
import { I18nProvider } from '../i18n/i18nContext';

vi.mock('../services/apiService', () => ({
  pnlService: {
    getSummary: vi.fn().mockResolvedValue({
      totalRevenueVnd: 30200000,
      totalCostVnd: 18500000,
      grossProfitVnd: 11700000,
      profitMarginPercent: 38.7,
      tripCount: 3,
      totalDistanceKm: 431.7,
      fuelCostVnd: 9500000,
      tollCostVnd: 750000,
      maintenanceCostVnd: 3200000,
      driverWageVnd: 5050000,
    }),
    getByVehicle: vi.fn().mockResolvedValue([
      {
        vehicleId: 'v-1',
        licensePlate: '43C-189.24',
        makeModel: 'Hino 500 FG8JJ7A',
        tripCount: 1,
        totalDistanceKm: 138.5,
        revenueVnd: 8500000,
        fuelCostVnd: 1365675,
        tollCostVnd: 180000,
        driverWageVnd: 507750,
        maintenanceCostVnd: 0,
        totalCostVnd: 2053425,
        netProfitVnd: 6446575,
        marginPercentage: 75.8,
      },
    ]),
    getByTrip: vi.fn().mockResolvedValue([
      {
        tripId: 't-1',
        tripCode: 'CH-20261207-0881',
        vehiclePlate: '43C-189.24',
        driverName: 'Nguyễn Văn Tuấn',
        routeSummary: 'Đà Nẵng → Quảng Ngãi',
        distanceKm: 138.5,
        revenueVnd: 8500000,
        fuelCostVnd: 1365675,
        tollCostVnd: 180000,
        driverWageVnd: 507750,
        totalCostVnd: 2053425,
        netProfitVnd: 6446575,
        marginPercentage: 75.8,
        completedAtUtc: '2026-12-07T02:00:00Z',
      },
    ]),
    getByCustomer: vi.fn().mockResolvedValue([
      {
        customerId: 'c-1',
        customerCode: 'KH-VNM',
        customerName: 'Vinamilk Chi nhánh Đà Nẵng',
        totalOrders: 1,
        totalRevenueVnd: 8500000,
        estimatedDirectCostVnd: 5525000,
        netProfitVnd: 2975000,
        marginPercentage: 35.0,
      },
    ]),
    getByRoute: vi.fn().mockResolvedValue([
      {
        routeName: 'Đà Nẵng → Quảng Ngãi (Dung Quất)',
        totalTrips: 2,
        totalDistanceKm: 383.5,
        revenueVnd: 27000000,
        totalCostVnd: 16200000,
        netProfitVnd: 10800000,
        marginPercentage: 40.0,
      },
    ]),
  },
}));

describe('PnLPage', () => {
  it('renders PnL dashboard overview cards and vehicle breakdown table', async () => {
    render(
      <I18nProvider>
        <PnLPage />
      </I18nProvider>
    );

    expect(await screen.findByText('Báo cáo Lãi lỗ (P&L) đa chiều')).toBeDefined();
    expect(screen.getByText('Tổng Doanh thu gộp')).toBeDefined();
    expect(screen.getByText('Tổng Chi phí trực tiếp')).toBeDefined();
    expect(screen.getByText('Lợi nhuận gộp (Gross Profit)')).toBeDefined();
    expect(await screen.findByText('43C-189.24')).toBeDefined();
  });

  it('switches between dimensions correctly', async () => {
    render(
      <I18nProvider>
        <PnLPage />
      </I18nProvider>
    );

    await screen.findByText('43C-189.24');

    const tripTab = screen.getByText(/Theo Chuyến xe/);
    fireEvent.click(tripTab);
    expect(await screen.findByText('CH-20261207-0881')).toBeDefined();

    const customerTab = screen.getByText(/Theo Khách hàng/);
    fireEvent.click(customerTab);
    expect(await screen.findByText('Vinamilk Chi nhánh Đà Nẵng')).toBeDefined();

    const routeTab = screen.getByText(/Theo Tuyến đường/);
    fireEvent.click(routeTab);
    expect(await screen.findByText(/Đà Nẵng → Quảng Ngãi \(Dung Quất\)/)).toBeDefined();
  });
});
