import { render, screen } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { App } from './App';

describe('Web Shipper Tracking Portal', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('renders live accented Vietnamese tracking timeline and ePOD hash', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          orderCode: 'DH-20261207-8192',
          status: 'InTransitDelivery',
          pickupAddress: 'KCN Hòa Khánh, Liên Chiểu, Đà Nẵng',
          deliveryAddress: 'KKT Dung Quất, Bình Sơn, Quảng Ngãi',
          pickupWindow: '07/12 06:30 - 08:30',
          deliveryWindow: '07/12 11:30 - 14:30',
          totalWeightKg: 7200,
          driverMasked: 'Nguyễn V.',
          vehiclePlateMasked: '43C-***24',
          approximateLatitude: 16.075,
          approximateLongitude: 108.163,
          hasPod: true,
          podVerificationHash: 'e3b0c44298fc1c149afbf4c8996fb924',
          isSimulated: false,
        }),
      })
    );

    render(<App />);

    expect((await screen.findAllByText(/DH-20261207-8192/)).length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByText('Đang giao hàng trên tuyến').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('Hành trình vận chuyển chi tiết')).toBeDefined();
    expect(screen.getByText('e3b0c44298fc1c149afbf4c8996fb924')).toBeDefined();
  });

  it('displays explicit error banner without fake data when token lookup fails', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        status: 404,
      })
    );

    render(<App />);

    expect(
      await screen.findByText('Không tìm thấy thông tin vận đơn hoặc mã tra cứu đã hết hạn.')
    ).toBeDefined();
    expect(screen.getByText('Chưa chọn vận đơn')).toBeDefined();
  });
});
