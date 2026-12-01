import React from 'react';
import {
  IconChevronsUpDown,
  IconChevronUp,
  IconChevronDown,
  IconChevronLeft,
  IconChevronRight,
  IconRefresh,
  IconDownload,
} from '../../icons';
import { Button } from '../Button/Button';
import { Select } from '../Select/Select';
import './DataTable.scss';

export interface Column<T> {
  key: string;
  header: string;
  align?: 'left' | 'center' | 'right';
  width?: string | number;
  isNumeric?: boolean;
  sortable?: boolean;
  /** Gia tri de xuat khi export CSV (mac dinh lay `record[column.key]`) */
  csvValue?: (value: any, record: T, index: number) => string | number | null | undefined;
  render?: (value: any, record: T, index: number) => React.ReactNode;
}

export interface DataTableProps<T> {
  data: T[];
  columns: Column<T>[];
  rowKey: (item: T) => string;
  isLoading?: boolean;
  isError?: boolean;
  errorMessage?: string;
  onRetry?: () => void;
  density?: 'compact' | 'comfortable';
  sortColumn?: string;
  sortDirection?: 'asc' | 'desc';
  onSort?: (key: string) => void;
  selectedRowKeys?: string[];
  onSelectRow?: (key: string, selected: boolean) => void;
  onSelectAll?: (selected: boolean) => void;
  pagination?: {
    pageIndex: number;
    pageSize: number;
    totalItems: number;
    onPageChange: (newPage: number) => void;
    onPageSizeChange?: (newPageSize: number) => void;
  };
  emptyText?: string;
  className?: string;
  /** Ten file khi export CSV. Khi khong truyen, nut export se bi an. */
  csvFileName?: string;
  /** Nhan cua cot khi export CSV (mac dinh lay `column.header`) */
  csvHeaders?: string[];
}

const PAGE_SIZE_OPTIONS = [
  { value: '10', label: '10 / trang' },
  { value: '25', label: '25 / trang' },
  { value: '50', label: '50 / trang' },
  { value: '100', label: '100 / trang' },
];

/**
 * Escape mot truong CSV theo RFC 4180.
 * - Nhan doi double-quote bang cach nhan doi them mot dau nhay
 * - Bao dong bang double-quote neu chuoi chua dau phay, xuong dong hoac dau nhay
 */
function escapeCsvValue(value: unknown): string {
  if (value === null || value === undefined) return '';
  const str = String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Tao noi dung CSV (UTF-8 BOM) tu du lieu ban.
 * BOM giop Excel nhan dung dau tieng Viet.
 */
export function buildCsv<T>(
  data: T[],
  columns: Column<T>[],
  headers?: string[]
): string {
  const headerRow = (headers ?? columns.map((c) => c.header)).map(escapeCsvValue);
  const rows = data.map((record, index) =>
    columns.map((col) => {
      const raw = col.csvValue
        ? col.csvValue((record as any)[col.key], record, index)
        : (record as any)[col.key];
      return escapeCsvValue(raw);
    })
  );
  return `\ufeff${[headerRow, ...rows].map((r) => r.join(',')).join('\r\n')}`;
}

/** Trigger download file CSV tren trinh duyet */
export function downloadCsv(csvContent: string, fileName: string): void {
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName.endsWith('.csv') ? fileName : `${fileName}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function DataTable<T>({
  data,
  columns,
  rowKey,
  isLoading = false,
  isError = false,
  errorMessage = 'Đã xảy ra lỗi khi tải dữ liệu bảng.',
  onRetry,
  density = 'compact',
  sortColumn,
  sortDirection,
  onSort,
  selectedRowKeys,
  onSelectRow,
  onSelectAll,
  pagination,
  emptyText = 'Không tìm thấy bản ghi nào',
  className = '',
  csvFileName,
  csvHeaders,
}: DataTableProps<T>) {
  const isAllSelected =
    data.length > 0 && selectedRowKeys && data.every((item) => selectedRowKeys.includes(rowKey(item)));
  const isIndeterminate =
    selectedRowKeys && selectedRowKeys.length > 0 && !isAllSelected;

  const totalPages = pagination ? Math.ceil(pagination.totalItems / pagination.pageSize) : 1;

  const handleExport = () => {
    if (!csvFileName) return;
    downloadCsv(buildCsv(data, columns, csvHeaders), csvFileName);
  };

  const from = pagination
    ? (pagination.pageIndex - 1) * pagination.pageSize + (data.length > 0 ? 1 : 0)
    : 0;
  const to = pagination
    ? Math.min(pagination.pageIndex * pagination.pageSize, pagination.totalItems)
    : data.length;

  return (
    <div className={['vdbus-datatable-wrapper', `vdbus-datatable--${density}`, className].filter(Boolean).join(' ')}>
      <div className="vdbus-datatable-scroll">
        <table className="vdbus-datatable">
          <thead>
            <tr>
              {onSelectRow && (
                <th className="vdbus-datatable__th vdbus-datatable__th--checkbox">
                  <input
                    type="checkbox"
                    checked={isAllSelected}
                    ref={(el) => {
                      if (el) el.indeterminate = Boolean(isIndeterminate);
                    }}
                    onChange={(e) => onSelectAll?.(e.target.checked)}
                    aria-label="Chọn tất cả các dòng"
                  />
                </th>
              )}
              {columns.map((col) => {
                const alignClass = col.align
                  ? `vdbus-datatable--align-${col.align}`
                  : col.isNumeric
                    ? 'vdbus-datatable--align-right'
                    : 'vdbus-datatable--align-left';
                const isSorted = sortColumn === col.key;
                return (
                  <th
                    key={col.key}
                    className={['vdbus-datatable__th', alignClass, col.sortable ? 'vdbus-datatable__th--sortable' : '']
                      .filter(Boolean)
                      .join(' ')}
                    style={{ width: col.width }}
                    onClick={() => col.sortable && onSort?.(col.key)}
                    aria-sort={
                      isSorted
                        ? sortDirection === 'asc'
                          ? 'ascending'
                          : 'descending'
                        : col.sortable
                          ? 'none'
                          : undefined
                    }
                  >
                    <div className="vdbus-datatable__th-content">
                      <span>{col.header}</span>
                      {col.sortable && (
                        <span className="vdbus-datatable__sort-icon" aria-hidden="true">
                          {isSorted ? (
                            sortDirection === 'asc' ? <IconChevronUp size={13} /> : <IconChevronDown size={13} />
                          ) : (
                            <IconChevronsUpDown size={13} />
                          )}
                        </span>
                      )}
                    </div>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              Array.from({ length: 5 }).map((_, rIdx) => (
                <tr key={`skel-${rIdx}`} className="vdbus-datatable__tr-skeleton">
                  {onSelectRow && (
                    <td className="vdbus-datatable__td">
                      <div className="vdbus-skeleton vdbus-skeleton--checkbox" />
                    </td>
                  )}
                  {columns.map((c) => (
                    <td key={`skel-c-${c.key}`} className="vdbus-datatable__td">
                      <div className="vdbus-skeleton vdbus-skeleton--cell" />
                    </td>
                  ))}
                </tr>
              ))
            ) : isError ? (
              <tr>
                <td colSpan={columns.length + (onSelectRow ? 1 : 0)} className="vdbus-datatable__state-cell">
                  <div className="vdbus-datatable__error">
                    <p>{errorMessage}</p>
                    {onRetry && (
                      <Button variant="secondary" size="sm" onClick={onRetry}>
                        <IconRefresh size={14} /> Thử lại
                      </Button>
                    )}
                  </div>
                </td>
              </tr>
            ) : data.length === 0 ? (
              <tr>
                <td colSpan={columns.length + (onSelectRow ? 1 : 0)} className="vdbus-datatable__state-cell">
                  <div className="vdbus-datatable__empty">{emptyText}</div>
                </td>
              </tr>
            ) : (
              data.map((item, index) => {
                const key = rowKey(item);
                const isSelected = selectedRowKeys?.includes(key);
                return (
                  <tr key={key} className={isSelected ? 'vdbus-datatable__tr--selected' : ''}>
                    {onSelectRow && (
                      <td className="vdbus-datatable__td vdbus-datatable__td--checkbox">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={(e) => onSelectRow(key, e.target.checked)}
                          aria-label={`Chọn dòng ${key}`}
                        />
                      </td>
                    )}
                    {columns.map((col) => {
                      const val = (item as any)[col.key];
                      const alignClass = col.align
                        ? `vdbus-datatable--align-${col.align}`
                        : col.isNumeric
                          ? 'vdbus-datatable--align-right'
                          : 'vdbus-datatable--align-left';
                      return (
                        <td
                          key={col.key}
                          className={['vdbus-datatable__td', alignClass, col.isNumeric ? 'tabular-nums' : '']
                            .filter(Boolean)
                            .join(' ')}
                        >
                          {col.render ? col.render(val, item, index) : val}
                        </td>
                      );
                    })}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {pagination && (
        <div className="vdbus-datatable__pagination">
          <div className="vdbus-datatable__pagination-info">
            Hiển thị {from} - {to} trong tổng số{' '}
            <strong className="tabular-nums">{pagination.totalItems}</strong> bản ghi
          </div>

          <div className="vdbus-datatable__pagination-actions">
            {csvFileName && (
              <Button variant="ghost" size="sm" onClick={handleExport} disabled={data.length === 0}>
                <IconDownload size={14} /> Xuất CSV
              </Button>
            )}

            {pagination.onPageSizeChange && (
              <div className="vdbus-datatable__page-size">
                <Select
                  size="sm"
                  value={String(pagination.pageSize)}
                  onChange={(e) => pagination.onPageSizeChange?.(Number(e.target.value))}
                  options={PAGE_SIZE_OPTIONS}
                  aria-label="Số bản ghi mỗi trang"
                />
              </div>
            )}

            <Button
              variant="outline"
              size="sm"
              disabled={pagination.pageIndex <= 1}
              onClick={() => pagination.onPageChange(pagination.pageIndex - 1)}
            >
              <IconChevronLeft size={14} /> Trước
            </Button>
            <span className="vdbus-datatable__page-number tabular-nums">
              Trang {pagination.pageIndex} / {Math.max(totalPages, 1)}
            </span>
            <Button
              variant="outline"
              size="sm"
              disabled={pagination.pageIndex >= totalPages}
              onClick={() => pagination.onPageChange(pagination.pageIndex + 1)}
            >
              Sau <IconChevronRight size={14} />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
