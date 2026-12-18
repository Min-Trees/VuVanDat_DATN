import React, { useEffect, useMemo, useState } from 'react';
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

export interface SortRule {
  key: string;
  direction: 'asc' | 'desc';
}

export interface Column<T> {
  key: string;
  header: string;
  align?: 'left' | 'center' | 'right';
  width?: string | number;
  isNumeric?: boolean;
  sortable?: boolean;
  defaultHidden?: boolean;
  /** Gia tri de xuat khi export CSV/Excel (mac dinh lay `record[column.key]`) */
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
  sortRules?: SortRule[];
  onSortMulti?: (rules: SortRule[]) => void;
  selectedRowKeys?: string[];
  onSelectRow?: (key: string, selected: boolean) => void;
  onSelectAll?: (selected: boolean) => void;
  bulkActions?: React.ReactNode;
  pagination?: {
    pageIndex: number;
    pageSize: number;
    totalItems: number;
    onPageChange: (newPage: number) => void;
    onPageSizeChange?: (newPageSize: number) => void;
  };
  emptyText?: string;
  className?: string;
  /** Ten file khi export CSV/Excel. */
  csvFileName?: string;
  excelFileName?: string;
  csvHeaders?: string[];
  exportAllData?: () => Promise<T[]>;
  /** Key luu trang thai an/hien cot theo tung user + bang */
  columnStorageKey?: string;
  showColumnToggle?: boolean;
}

const PAGE_SIZE_OPTIONS = [
  { value: '10', label: '10 / trang' },
  { value: '20', label: '20 / trang' },
  { value: '50', label: '50 / trang' },
  { value: '100', label: '100 / trang' },
];

function escapeCsvValue(value: unknown): string {
  if (value === null || value === undefined) return '';
  const str = String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function escapeHtml(value: unknown): string {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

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

export function downloadExcel<T>(
  data: T[],
  columns: Column<T>[],
  fileName: string,
  headers?: string[]
): void {
  const cols = headers ?? columns.map((c) => c.header);
  const ths = cols.map((h) => `<th>${escapeHtml(h)}</th>`).join('');
  const trs = data
    .map((record, idx) => {
      const tds = columns
        .map((col) => {
          const raw = col.csvValue
            ? col.csvValue((record as any)[col.key], record, idx)
            : (record as any)[col.key];
          return `<td>${escapeHtml(raw)}</td>`;
        })
        .join('');
      return `<tr>${tds}</tr>`;
    })
    .join('');

  const html = `\ufeff<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel"><head><meta charset="UTF-8" /></head><body><table border="1"><thead><tr>${ths}</tr></thead><tbody>${trs}</tbody></table></body></html>`;
  const blob = new Blob([html], { type: 'application/vnd.ms-excel;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName.endsWith('.xls') ? fileName : `${fileName}.xls`;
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
  sortRules,
  onSortMulti,
  selectedRowKeys,
  onSelectRow,
  onSelectAll,
  bulkActions,
  pagination,
  emptyText = 'Không tìm thấy bản ghi nào',
  className = '',
  csvFileName,
  excelFileName,
  csvHeaders,
  exportAllData,
  columnStorageKey,
  showColumnToggle = false,
}: DataTableProps<T>) {
  const [hiddenKeys, setHiddenKeys] = useState<string[]>(() => {
    if (columnStorageKey && typeof window !== 'undefined') {
      try {
        const saved = window.localStorage.getItem(`vdbus_cols_${columnStorageKey}`);
        if (saved) return JSON.parse(saved);
      } catch {
        // ignore storage error
      }
    }
    return columns.filter((c) => c.defaultHidden).map((c) => c.key);
  });
  const [showColPicker, setShowColPicker] = useState(false);

  useEffect(() => {
    if (!columnStorageKey || typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(`vdbus_cols_${columnStorageKey}`, JSON.stringify(hiddenKeys));
    } catch {
      // ignore storage error
    }
  }, [columnStorageKey, hiddenKeys]);

  const visibleColumns = useMemo(
    () => columns.filter((c) => !hiddenKeys.includes(c.key)),
    [columns, hiddenKeys]
  );

  const toggleColumn = (key: string) => {
    setHiddenKeys((prev) => {
      if (prev.includes(key)) return prev.filter((k) => k !== key);
      if (visibleColumns.length <= 1) return prev;
      return [...prev, key];
    });
  };

  const isAllSelected =
    data.length > 0 && selectedRowKeys && data.every((item) => selectedRowKeys.includes(rowKey(item)));
  const isIndeterminate =
    selectedRowKeys && selectedRowKeys.length > 0 && !isAllSelected;

  const totalPages = pagination ? Math.ceil(pagination.totalItems / pagination.pageSize) : 1;

  const handleExportCsv = async () => {
    const targetName = csvFileName || excelFileName;
    if (!targetName) return;
    const rows = exportAllData ? await exportAllData() : data;
    downloadCsv(buildCsv(rows, visibleColumns, csvHeaders), targetName);
  };

  const handleExportExcel = async () => {
    const targetName = excelFileName || csvFileName;
    if (!targetName) return;
    const rows = exportAllData ? await exportAllData() : data;
    downloadExcel(rows, visibleColumns, targetName, csvHeaders);
  };

  const handleHeaderClick = (e: React.MouseEvent, colKey: string) => {
    if (onSortMulti) {
      const currentRules = sortRules ?? [];
      const idx = currentRules.findIndex((r) => r.key === colKey);
      if (e.shiftKey) {
        if (idx === -1) {
          onSortMulti([...currentRules, { key: colKey, direction: 'asc' }]);
        } else if (currentRules[idx].direction === 'asc') {
          const next = [...currentRules];
          next[idx] = { key: colKey, direction: 'desc' };
          onSortMulti(next);
        } else {
          onSortMulti(currentRules.filter((r) => r.key !== colKey));
        }
      } else {
        if (idx === -1) {
          onSortMulti([{ key: colKey, direction: 'asc' }]);
        } else if (currentRules[idx].direction === 'asc') {
          onSortMulti([{ key: colKey, direction: 'desc' }]);
        } else {
          onSortMulti([]);
        }
      }
      return;
    }
    onSort?.(colKey);
  };

  const from = pagination
    ? (pagination.pageIndex - 1) * pagination.pageSize + (data.length > 0 ? 1 : 0)
    : 0;
  const to = pagination
    ? Math.min(pagination.pageIndex * pagination.pageSize, pagination.totalItems)
    : data.length;

  const showToolbar = Boolean(
    (selectedRowKeys && selectedRowKeys.length > 0 && bulkActions) ||
    showColumnToggle ||
    columnStorageKey ||
    excelFileName
  );

  return (
    <div className={['vdbus-datatable-wrapper', `vdbus-datatable--${density}`, className].filter(Boolean).join(' ')}>
      {showToolbar && (
        <div className="vdbus-datatable__toolbar">
          <div>
            {selectedRowKeys && selectedRowKeys.length > 0 && (
              <div className="vdbus-datatable__bulk-info">
                <span>Đã chọn {selectedRowKeys.length} bản ghi</span>
                {bulkActions}
              </div>
            )}
          </div>
          <div className="vdbus-datatable__col-picker">
            {excelFileName && (
              <Button variant="ghost" size="sm" onClick={handleExportExcel} disabled={data.length === 0}>
                <IconDownload size={14} /> Xuất Excel
              </Button>
            )}
            {(showColumnToggle || columnStorageKey) && (
              <>
                <Button variant="outline" size="sm" onClick={() => setShowColPicker((p) => !p)}>
                  Cột hiển thị ({visibleColumns.length}/{columns.length})
                </Button>
                {showColPicker && (
                  <div className="vdbus-datatable__col-popover">
                    {columns.map((c) => (
                      <label key={c.key} className="vdbus-datatable__col-item">
                        <input
                          type="checkbox"
                          checked={!hiddenKeys.includes(c.key)}
                          onChange={() => toggleColumn(c.key)}
                        />
                        <span>{c.header}</span>
                      </label>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}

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
              {visibleColumns.map((col) => {
                const alignClass = col.align
                  ? `vdbus-datatable--align-${col.align}`
                  : col.isNumeric
                    ? 'vdbus-datatable--align-right'
                    : 'vdbus-datatable--align-left';
                const ruleIdx = sortRules ? sortRules.findIndex((r) => r.key === col.key) : -1;
                const activeRule = ruleIdx >= 0 ? sortRules![ruleIdx] : null;
                const isSorted = activeRule !== null || sortColumn === col.key;
                const activeDir = activeRule ? activeRule.direction : sortDirection;

                return (
                  <th
                    key={col.key}
                    className={['vdbus-datatable__th', alignClass, col.sortable ? 'vdbus-datatable__th--sortable' : '']
                      .filter(Boolean)
                      .join(' ')}
                    style={{ width: col.width }}
                    title={col.sortable ? 'Bấm để sắp xếp (Giữ Shift để sắp xếp nhiều cột)' : undefined}
                    onClick={(e) => col.sortable && handleHeaderClick(e, col.key)}
                    aria-sort={
                      isSorted
                        ? activeDir === 'asc'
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
                            activeDir === 'asc' ? <IconChevronUp size={13} /> : <IconChevronDown size={13} />
                          ) : (
                            <IconChevronsUpDown size={13} />
                          )}
                          {sortRules && sortRules.length > 1 && ruleIdx >= 0 && (
                            <span className="vdbus-datatable__sort-order">{ruleIdx + 1}</span>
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
                  {visibleColumns.map((c) => (
                    <td key={`skel-c-${c.key}`} className="vdbus-datatable__td">
                      <div className="vdbus-skeleton vdbus-skeleton--cell" />
                    </td>
                  ))}
                </tr>
              ))
            ) : isError ? (
              <tr>
                <td colSpan={visibleColumns.length + (onSelectRow ? 1 : 0)} className="vdbus-datatable__state-cell">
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
                <td colSpan={visibleColumns.length + (onSelectRow ? 1 : 0)} className="vdbus-datatable__state-cell">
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
                    {visibleColumns.map((col) => {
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
            <strong className="tabular-nums">{pagination.totalItems.toLocaleString('vi-VN')}</strong> bản ghi
          </div>

          <div className="vdbus-datatable__pagination-actions">
            {csvFileName && (
              <Button variant="ghost" size="sm" onClick={handleExportCsv} disabled={data.length === 0}>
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
