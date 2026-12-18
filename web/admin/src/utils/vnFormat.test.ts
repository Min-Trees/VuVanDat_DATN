import { describe, it, expect } from 'vitest';
import {
  normalizeVi,
  includesVi,
  formatVnd,
  formatIntVi,
  formatNumberVi,
  formatWeightTons,
  formatDateVi,
  formatDateTimeVi,
} from './vnFormat';

describe('vnFormat Vietnamese TransOps formatting utilities', () => {
  it('normalizes Vietnamese diacritics and đ/Đ consistently', () => {
    expect(normalizeVi('Hà Nội — Đà Nẵng')).toBe('ha noi — da nang');
    expect(includesVi('Nguyễn Văn Đạt', 'dat')).toBe(true);
    expect(includesVi('KCN Hòa Khánh', 'hoa khanh')).toBe(true);
    expect(includesVi('TP. Hồ Chí Minh', 'can tho')).toBe(false);
    expect(includesVi(null, '')).toBe(true);
    expect(includesVi(null, 'abc')).toBe(false);
  });

  it('formats currency VND, integers, numbers, and weight in tons per TransOps spec', () => {
    expect(formatVnd(14500000)).toBe('14.500.000 ₫');
    expect(formatIntVi(1284)).toBe('1.284');
    expect(formatNumberVi(4.2, 1)).toBe('4,2');
    expect(formatWeightTons(4200)).toBe('4,2 t');
  });

  it('formats UTC timestamps to Asia/Ho_Chi_Minh dd/MM/yyyy and HH:mm', () => {
    expect(formatDateVi('2026-12-16T02:30:00Z')).toBe('16/12/2026');
    expect(formatDateTimeVi('2026-12-16T02:30:00Z')).toMatch(/16\/12\/2026.*09:30/);
    expect(formatDateVi(null)).toBe('—');
  });
});
