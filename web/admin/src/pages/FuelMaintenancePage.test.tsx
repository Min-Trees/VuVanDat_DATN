import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { ToastProvider } from '@vdbus/design-system';
import { FuelMaintenancePage } from './FuelMaintenancePage';
import { I18nProvider } from '../i18n/i18nContext';

vi.mock('../services/apiService', () => ({
  vehiclesService: {
    getVehicles: vi.fn().mockResolvedValue([
      {
        id: 'v-1',
        licensePlate: '43C-189.24',
        type: 2,
        makeModel: 'Hino 500 FG8JJ7A',
      },
    ]),
  },
  fuelService: {
    getRecords: vi.fn().mockResolvedValue([
      {
        id: 'f-1',
        vehicleId: 'v-1',
        vehiclePlate: '43C-189.24',
        driverName: 'Nguyễn Văn Tuấn',
        odometerKm: 142850,
        fuelLitre: 65.5,
        unitPriceVnd: 20850,
        totalAmountVnd: 1365675,
        stationName: 'CHXD Petrolimex Số 12 Hòa Cầm (Đà Nẵng)',
        abnormalityScore: 0.72,
        abnormalityReason: 'Chênh lệch cảm biến mức dầu',
        confidenceRating: 0.92,
        purchasedAtUtc: '2026-12-07T02:00:00Z',
        isSimulated: false,
      },
    ]),
    createRecord: vi.fn().mockResolvedValue({}),
  },
  maintenanceService: {
    getOrders: vi.fn().mockResolvedValue([
      {
        id: 'm-1',
        vehicleId: 'v-1',
        orderCode: 'BĐ-202612-001',
        maintenanceType: 'PeriodicCheck',
        odometerKm: 140000,
        totalCostVnd: 3200000,
        garageName: 'Xưởng Dịch vụ Hino Đà Nẵng',
        description: 'Bảo dưỡng định kỳ',
        partsReplaced: 'Dầu nhớt, lọc dầu',
        scheduledDateUtc: '2026-12-07T02:00:00Z',
        status: 'Completed',
        isSimulated: false,
      },
    ]),
  },
  vehicleDocumentsService: {
    getDocuments: vi.fn().mockResolvedValue([
      {
        id: 'doc-1',
        vehicleId: 'v-1',
        documentType: 'InspectionCertificate',
        documentNumber: 'KĐ-4301S-8924',
        issuer: 'Trung tâm Đăng kiểm 43-01S Đà Nẵng',
        issuedDateUtc: '2025-06-01T00:00:00Z',
        expiryDateUtc: '2020-01-01T00:00:00Z',
        alertBeforeDays: 30,
        isAlertActive: true,
        isSimulated: false,
      },
    ]),
  },
}));

describe('FuelMaintenancePage', () => {
  it('renders fuel entries and abnormality status badges', async () => {
    render(
      <ToastProvider>
        <I18nProvider>
          <FuelMaintenancePage />
        </I18nProvider>
      </ToastProvider>
    );

    expect(await screen.findByText('Quản lý Nhiên liệu & Bảo dưỡng Đội xe')).toBeDefined();
    expect(await screen.findByText('43C-189.24')).toBeDefined();
    expect(screen.getByText('CHXD Petrolimex Số 12 Hòa Cầm (Đà Nẵng)')).toBeDefined();
    expect(screen.getByText('Cần đối soát')).toBeDefined();
  });

  it('switches to maintenance and document wallet tabs', async () => {
    render(
      <ToastProvider>
        <I18nProvider>
          <FuelMaintenancePage />
        </I18nProvider>
      </ToastProvider>
    );

    await screen.findByText('43C-189.24');

    const maintTab = screen.getByText(/Lịch Bảo dưỡng Phương tiện/);
    fireEvent.click(maintTab);
    expect(await screen.findByText('BĐ-202612-001')).toBeDefined();
    expect(screen.getByText('Xưởng Dịch vụ Hino Đà Nẵng')).toBeDefined();

    const docTab = screen.getByText(/Ví Hồ sơ & Hạn Đăng kiểm/);
    fireEvent.click(docTab);
    expect(await screen.findByText('KĐ-4301S-8924')).toBeDefined();
  });
});
