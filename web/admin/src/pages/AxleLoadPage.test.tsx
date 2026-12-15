import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { AxleLoadPage } from './AxleLoadPage';
import { I18nProvider } from '../i18n/i18nContext';

vi.mock('../services/apiService', () => ({
  vehiclesService: {
    getVehicles: vi.fn().mockResolvedValue([
      {
        id: 'veh-1',
        licensePlate: '43C-189.24',
        type: 2,
        makeModel: 'Hino 500 FG8JJ7A',
        maxPayloadKg: 8500,
        cargoVolumeCbm: 37.4,
        lengthMm: 7400,
        widthMm: 2350,
        heightMm: 2150,
        axleCount: 2,
      },
    ]),
  },
  axleLoadService: {
    calculate: vi.fn().mockResolvedValue({
      vehicleId: 'veh-1',
      licensePlate: '43C-189.24',
      totalCargoWeightKg: 7200,
      totalGrossWeightKg: 14700,
      maxAllowedGvwKg: 16000,
      axleCount: 2,
      frontAxleLoadKg: 4100,
      frontAxleLimitKg: 6000,
      frontAxleUtilizationPct: 68.3,
      isFrontOverloaded: false,
      rearAxleLoadKg: 10600,
      rearAxleLimitKg: 10000,
      rearAxleUtilizationPct: 106.0,
      isRearOverloaded: true,
      centerOfGravityMmFromFront: 5100,
      status: 'Overload',
      recommendation: 'Cảnh báo quá tải trục sau — cần dồn 2 pallet lên sát vách trước.',
      formulaSummary: 'M_trục = tổng (W_i * x_i) / L',
      marginOfErrorPercentage: 2.5,
      disclaimer: 'Kết quả mang tính tham khảo kỹ thuật trước cân tải.',
    }),
  },
}));

describe('AxleLoadPage', () => {
  it('renders axle load simulation header, truck bed SVG and meters', async () => {
    render(
      <I18nProvider>
        <AxleLoadPage />
      </I18nProvider>
    );

    expect(await screen.findByText('Phân bổ Tải trọng Trục (Axle Load)')).toBeDefined();
    expect(screen.getByText(/Tính toán mô-men tĩnh học/)).toBeDefined();
    expect(screen.getByText('Mặt bằng bố trí Pallet hàng hóa trong thùng xe (Top-down Floorplan)')).toBeDefined();
    expect(screen.getByText('Kết quả Tải trọng Trục xe & Tổng tải (GVW)')).toBeDefined();
  });

  it('triggers preset configuration and calculates axle distribution', async () => {
    render(
      <I18nProvider>
        <AxleLoadPage />
      </I18nProvider>
    );

    await screen.findByText('43C-189.24 - Hino 500 FG8JJ7A (2 trục)');

    const rearHeavyBtn = screen.getByText('Cấu hình: Lệch đuôi');
    fireEvent.click(rearHeavyBtn);

    const calcBtn = screen.getByText('Tính toán');
    fireEvent.click(calcBtn);

    expect(await screen.findByText(/Cảnh báo quá tải trục sau/)).toBeDefined();
  });
});
