import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { ColdChainTpmsPage } from './ColdChainTpmsPage';
import { I18nProvider } from '../i18n/i18nContext';

vi.mock('../services/apiService', () => ({
  vehiclesService: {
    getVehicles: vi.fn().mockResolvedValue([
      {
        id: 'veh-1',
        licensePlate: '43C-225.19',
        type: 4,
        makeModel: 'Isuzu FVR 900 Thùng đông lạnh',
        maxPayloadKg: 7500,
        cargoVolumeCbm: 42.8,
        lengthMm: 8100,
        widthMm: 2300,
        heightMm: 2300,
        axleCount: 2,
        fuelConsumptionLitrePer100Km: 19.5,
        status: 'OnTrip',
        currentLocationLat: 16.105,
        currentLocationLng: 108.231,
        lastLocationUpdateUtc: '2026-12-07T02:00:00Z',
        isSimulated: false,
      },
    ]),
  },
  telematicsService: {
    getFleetLiveLocations: vi.fn().mockResolvedValue([
      {
        tenantId: 't-1',
        vehicleId: 'veh-1',
        licensePlate: '43C-225.19',
        deviceId: null,
        latitude: 16.105,
        longitude: 108.231,
        speedKmh: 45,
        headingDegrees: 180,
        temperatureCelsius: -18.6,
        humidityPercentage: 84,
        fuelLevelPercentage: 70,
        tirePressures: [
          { position: 'FrontLeft', pressurePsi: 115, temperatureCelsius: 46, status: 'Normal' },
          { position: 'RearRight', pressurePsi: 118, temperatureCelsius: 50, status: 'Normal' },
        ],
        tirePressuresJson: null,
        isDoorOpen: false,
        recordedAtUtc: '2026-12-07T02:00:00Z',
        isSimulated: false,
      },
    ]),
    getVehicleHistory: vi.fn().mockResolvedValue([
      {
        tenantId: 't-1',
        vehicleId: 'veh-1',
        licensePlate: '43C-225.19',
        deviceId: null,
        latitude: 16.105,
        longitude: 108.231,
        speedKmh: 45,
        headingDegrees: 180,
        temperatureCelsius: -18.6,
        humidityPercentage: 84,
        fuelLevelPercentage: 70,
        tirePressures: [],
        tirePressuresJson: null,
        isDoorOpen: false,
        recordedAtUtc: '2026-12-07T02:00:00Z',
        isSimulated: false,
      },
    ]),
  },
  tiresService: {
    getAll: vi.fn().mockResolvedValue([]),
  },
}));

describe('ColdChainTpmsPage', () => {
  it('renders cold chain page header, gauge and time series chart', async () => {
    render(
      <I18nProvider>
        <ColdChainTpmsPage />
      </I18nProvider>
    );

    expect(await screen.findByText('Giám sát Chuỗi lạnh & Áp suất lốp TPMS')).toBeDefined();
    expect(screen.getByText('Chọn xe đông lạnh:')).toBeDefined();
    expect(await screen.findByText('Biểu đồ biến thiên nhiệt độ theo thời gian (24 giờ gần nhất)')).toBeDefined();
  });

  it('switches to TPMS tab and renders axle schema', async () => {
    render(
      <I18nProvider>
        <ColdChainTpmsPage />
      </I18nProvider>
    );

    await screen.findByText('Chọn xe đông lạnh:');
    const tpmsTab = screen.getByText(/Áp suất & Nhiệt độ lốp \(TPMS\)/);
    fireEvent.click(tpmsTab);

    expect(await screen.findByText('Chọn xe kiểm tra áp suất lốp:')).toBeDefined();
    expect(await screen.findByText(/Quy chuẩn kỹ thuật áp suất & nhiệt độ lốp xe tải/)).toBeDefined();
    expect(screen.getByText('Tổng lốp đang giám sát')).toBeDefined();
  });
});
