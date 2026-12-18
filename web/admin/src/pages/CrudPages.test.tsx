import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { DataTable, ToastProvider, type SortRule } from '@vdbus/design-system';
import { OrdersPage } from './OrdersPage';
import { VehiclesPage } from './VehiclesPage';
import { customersService, ordersService, vehiclesService } from '../services/apiService';

vi.mock('../services/apiService', async () => {
  const actual = await vi.importActual<typeof import('../services/apiService')>('../services/apiService');
  return {
    ...actual,
    customersService: {
      ...actual.customersService,
      getCustomers: vi.fn(),
    },
    ordersService: {
      ...actual.ordersService,
      getPaged: vi.fn(),
      createOrder: vi.fn(),
      updateOrder: vi.fn(),
      softDelete: vi.fn(),
      bulkDelete: vi.fn(),
      importRows: vi.fn(),
    },
    vehiclesService: {
      ...actual.vehiclesService,
      getPaged: vi.fn(),
      createVehicle: vi.fn(),
      updateVehicle: vi.fn(),
      softDelete: vi.fn(),
      bulkDelete: vi.fn(),
      importRows: vi.fn(),
    },
  };
});

describe('TransOps Step 2 CRUD, Sort, Filter & DataTable Matrix', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
    vi.mocked(customersService.getCustomers).mockResolvedValue([
      { id: 'cust-1', name: 'Công ty Thép Hòa Phát', taxCode: '0101234567' } as any,
    ]);
    vi.mocked(ordersService.getPaged).mockResolvedValue({
      items: [
        {
          id: 'ord-1',
          orderCode: 'ĐH-2026-000001',
          customerId: 'cust-1',
          customer: { id: 'cust-1', name: 'Công ty Thép Hòa Phát' },
          pickupAddress: 'KCN Dung Quất',
          deliveryAddress: 'Cảng Tiên Sa Đà Nẵng',
          pickupContactName: 'Anh Hùng',
          pickupContactPhone: '0905123456',
          deliveryContactName: 'Chị Lan',
          deliveryContactPhone: '0912345678',
          pickupWindowStartUtc: '2026-12-16T01:00:00Z',
          pickupWindowEndUtc: '2026-12-16T03:00:00Z',
          deliveryWindowStartUtc: '2026-12-16T05:00:00Z',
          deliveryWindowEndUtc: '2026-12-16T09:00:00Z',
          totalWeightKg: 4200,
          totalVolumeCbm: 12,
          freightAmountVnd: 14500000,
          status: 'PendingDispatch',
          trackingToken: 'TRK001',
          createdAtUtc: '2026-12-16T00:00:00Z',
          version: 1,
        },
      ],
      totalCount: 1,
      page: 1,
      pageSize: 20,
      totalPages: 1,
    });
    vi.mocked(vehiclesService.getPaged).mockResolvedValue({
      items: [
        {
          id: 'veh-1',
          licensePlate: '43C-189.24',
          type: 2,
          makeModel: 'Hino FC 6.5T',
          maxPayloadKg: 6500,
          cargoVolumeCbm: 28,
          fuelConsumptionLitrePer100Km: 18,
          currentFuelPct: 24,
          status: 'Available',
          version: 1,
        },
      ],
      totalCount: 1,
      page: 1,
      pageSize: 20,
      totalPages: 1,
    });
  });

  it('OrdersPage loads server paged orders with VN formatting and validates required fields before create', async () => {
    render(
      <ToastProvider>
        <OrdersPage />
      </ToastProvider>
    );

    expect(await screen.findByText('ĐH-2026-000001')).toBeDefined();
    expect(screen.getByText('14.500.000 ₫')).toBeDefined();
    expect(screen.getByText('4,2 t')).toBeDefined();

    fireEvent.click(screen.getByRole('button', { name: /Tạo đơn hàng/i }));
    fireEvent.click(screen.getByRole('button', { name: /Phát hành đơn hàng/i }));

    expect(await screen.findByText('Địa chỉ lấy hàng là bắt buộc.')).toBeDefined();
    expect(vi.mocked(ordersService.createOrder)).not.toHaveBeenCalled();
  });

  it('VehiclesPage supports table + card fleet view with fuel indicator', async () => {
    render(
      <ToastProvider>
        <VehiclesPage />
      </ToastProvider>
    );

    expect(await screen.findByText('43C-189.24')).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: /Xem dạng thẻ/i }));
    expect(await screen.findByText(/Mức nhiên liệu ước tính/i)).toBeDefined();
  });

  it('DataTable supports Shift+Click multi-column sort, column visibility, and 10/20/50/100 page sizes', async () => {
    const onSortMulti = vi.fn();
    let currentSorts: SortRule[] = [];
    const { rerender } = render(
      <ToastProvider>
        <DataTable
          data={[{ id: '1', code: 'A', weight: 100 }]}
          columns={[
            { key: 'code', header: 'Mã', sortable: true },
            { key: 'weight', header: 'Tải trọng', sortable: true, isNumeric: true },
          ]}
          rowKey={(r) => r.id}
          sortRules={currentSorts}
          onSortMulti={(next) => {
            currentSorts = next;
            onSortMulti(next);
          }}
          columnStorageKey="test_cols"
          pagination={{
            pageIndex: 1,
            pageSize: 20,
            totalItems: 100,
            onPageChange: vi.fn(),
            onPageSizeChange: vi.fn(),
          }}
        />
      </ToastProvider>
    );

    fireEvent.click(screen.getByText('Mã'));
    expect(onSortMulti).toHaveBeenLastCalledWith([{ key: 'code', direction: 'asc' }]);

    rerender(
      <ToastProvider>
        <DataTable
          data={[{ id: '1', code: 'A', weight: 100 }]}
          columns={[
            { key: 'code', header: 'Mã', sortable: true },
            { key: 'weight', header: 'Tải trọng', sortable: true, isNumeric: true },
          ]}
          rowKey={(r) => r.id}
          sortRules={currentSorts}
          onSortMulti={onSortMulti}
          columnStorageKey="test_cols"
          pagination={{
            pageIndex: 1,
            pageSize: 20,
            totalItems: 100,
            onPageChange: vi.fn(),
            onPageSizeChange: vi.fn(),
          }}
        />
      </ToastProvider>
    );

    fireEvent.click(screen.getByText('Tải trọng'), { shiftKey: true });
    await waitFor(() =>
      expect(onSortMulti).toHaveBeenLastCalledWith([
        { key: 'code', direction: 'asc' },
        { key: 'weight', direction: 'asc' },
      ])
    );

    fireEvent.click(screen.getByRole('button', { name: /Cột hiển thị/i }));
    expect(screen.getAllByText('Mã').length).toBeGreaterThanOrEqual(2);

    const sizeSelect = screen.getByLabelText('Số bản ghi mỗi trang');
    expect(sizeSelect.querySelectorAll('option').length).toBe(4);
  });
});
