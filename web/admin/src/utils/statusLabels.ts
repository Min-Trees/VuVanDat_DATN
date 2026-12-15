/**
 * Tien ich chuan hoa enum so tu backend thanh chuoi.
 *
 * Backend tra ve cac enum dang int (vi du PaymentStatus, TripStatus),
 * trong khi frontend goi `.toLowerCase()` tren cac gia tri nay de loc/doi mau.
 * Utility nay dam bao moi noi deu nhan duoc chuoi.
 */

/** Chuoi ngan sach khi gia tri khong xac dinh. */
export const UNKNOWN_STATUS = 'unknown';

/**
 * Doi gia tri enum (int hoac string) thanh chuoi khop voi bang nhan.
 *
 * @param raw       Gia tri tho tu backend.
 * @param labels    Bang tra gia tri so -> nhan.
 * @param fallback  Gia tri du phong khi khong tim thay.
 */
export function toStatusLabel(
  raw: unknown,
  labels: Record<number, string>,
  fallback: string = UNKNOWN_STATUS
): string {
  if (typeof raw === 'string' && raw.trim() !== '') {
    return raw;
  }
  if (typeof raw === 'number') {
    return labels[raw] ?? fallback;
  }
  return fallback;
}

/** PaymentStatus (backend) -> nhan chuoi dung o giao dien hoa don. */
export const PAYMENT_STATUS_LABELS: Record<number, string> = {
  1: 'pending',
  2: 'partiallypaid',
  3: 'paid',
  4: 'overdue',
};

/** TripStatus (backend) -> nhan chuoi dung o giao dien chuyen van. */
export const TRIP_STATUS_LABELS: Record<number, string> = {
  1: 'scheduled',
  2: 'inprogress',
  3: 'completed',
  4: 'cancelled',
};

/** UserRole (backend) -> nhan chuoi dung o giao dien nguoi dung. */
export const USER_ROLE_LABELS: Record<number, string> = {
  1: 'admin',
  2: 'dispatcher',
  3: 'accountant',
  4: 'fleetmanager',
  5: 'driver',
  6: 'shipper',
};
