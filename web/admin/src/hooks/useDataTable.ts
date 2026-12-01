import { useCallback, useMemo, useState } from 'react';

/**
 * Hook quan ly phan trang + sap xep + loc du lieu.
 *
 * Ho tro ca hai che do:
 * 1. Client-side (mac dinh): du lieu da la duyet day du, hook tu tach trang.
 * 2. Server-side: truyen `totalItems` > `data.length` va dung `onFetch`.
 *
 * Vi du server-side:
 * ```tsx
 * const table = useDataTable<Order>({
 *   fetchPage: async (pageIndex, pageSize, sortKey, sortDir) => {
 *     const res = await apiClient.get(`/orders?page=${pageIndex}&size=${pageSize}`);
 *     return { items: res.items, totalItems: res.totalCount };
 *   },
 * });
 * ```
 */
export interface DataTableQuery {
  pageIndex: number;
  pageSize: number;
  sortColumn?: string;
  sortDirection: 'asc' | 'desc';
  searchTerm: string;
}

export interface DataTableResult<T> {
  /** Du lieu cua trang hien tai (da loc + phan trang client-side) */
  items: T[];
  pageIndex: number;
  pageSize: number;
  totalItems: number;
  sortColumn?: string;
  sortDirection: 'asc' | 'desc';
  searchTerm: string;
  isLoading: boolean;
  error: string | null;
  /** Chuyen trang */
  setPageIndex: (page: number) => void;
  /** Chuyen kich thuoc trang */
  setPageSize: (size: number) => void;
  /** Bat toggle sap xep tren cot */
  toggleSort: (columnKey: string) => void;
  /** Cap nhat tu khoa tim kiem */
  setSearchTerm: (term: string) => void;
  /** Tai lai du lieu (server-side) */
  refresh: () => void;
  /** Dat lai ve trang dau + xoa loc */
  reset: () => void;
  /** Tim kiem theo nhieu truong. Mac dinh so sanh case-insensitive tren tat ca field string. */
  setFilter: (predicate: ((item: T) => boolean) | null) => void;
}

export interface UseDataTableOptions<T> {
  /** Du lieu goc (client-side mode) */
  initialData?: T[];
  /** Kich thuoc trang mac dinh */
  initialPageSize?: number;
  /** Cot sap xep mac dinh */
  initialSortColumn?: string;
  /** Huong sap xep mac dinh */
  initialSortDirection?: 'asc' | 'desc';
  /** Fetch du lieu tu server. Neu co, hook chay o server-side mode. */
  fetchPage?: (
    query: DataTableQuery
  ) => Promise<{ items: T[]; totalItems: number }>;
}

const DEFAULT_PAGE_SIZE = 10;

/**
 * So sanh hai gia tri bat ky theo thu tu: number > string > boolean.
 */
function compareValues(a: unknown, b: unknown): number {
  if (a === b) return 0;
  if (a === null || a === undefined) return -1;
  if (b === null || b === undefined) return 1;

  if (typeof a === 'number' && typeof b === 'number') {
    return a - b;
  }

  const aNum = Number(a);
  const bNum = Number(b);
  if (!Number.isNaN(aNum) && !Number.isNaN(bNum) && String(a).trim() !== '' && String(b).trim() !== '') {
    return aNum - bNum;
  }

  return String(a).localeCompare(String(b), undefined, { numeric: true, sensitivity: 'base' });
}

/**
 * Tim kiem mac dinh: quet tat ca thuoc tinh string cua ban ghi.
 */
function defaultSearch<T>(item: T, term: string): boolean {
  if (!term) return true;
  const needle = term.toLowerCase().trim();
  if (!needle) return true;
  return JSON.stringify(item).toLowerCase().includes(needle);
}

export function useDataTable<T>(options: UseDataTableOptions<T> = {}): DataTableResult<T> {
  const {
    initialData = [],
    initialPageSize = DEFAULT_PAGE_SIZE,
    initialSortColumn,
    initialSortDirection = 'asc',
    fetchPage,
  } = options;

  const [pageIndex, setPageIndexState] = useState(1);
  const [pageSize, setPageSizeState] = useState(initialPageSize);
  const [sortColumn, setSortColumn] = useState<string | undefined>(initialSortColumn);
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>(initialSortDirection);
  const [searchTerm, setSearchTermState] = useState('');
  const [filterPredicate, setFilterPredicate] = useState<((item: T) => boolean) | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [serverItems, setServerItems] = useState<T[] | null>(null);
  const [serverTotal, setServerTotal] = useState<number>(0);
  const [refreshToken, setRefreshToken] = useState(0);

  const query: DataTableQuery = useMemo(
    () => ({ pageIndex, pageSize, sortColumn, sortDirection, searchTerm }),
    [pageIndex, pageSize, sortColumn, sortDirection, searchTerm]
  );

  // Fetch server-side
  const hasFetch = Boolean(fetchPage);
  useMemo(() => {
    if (!fetchPage) return;
    let cancelled = false;
    setIsLoading(true);
    setError(null);
    fetchPage(query)
      .then((res) => {
        if (cancelled) return;
        setServerItems(res.items);
        setServerTotal(res.totalItems);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : 'Không thể tải dữ liệu.');
        setServerItems([]);
        setServerTotal(0);
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fetchPage, query, refreshToken]);

  // Loc + sap xep + phan trang client-side
  const clientItems = useMemo(() => {
    let result = initialData;

    if (filterPredicate) {
      result = result.filter(filterPredicate);
    }

    if (searchTerm) {
      result = result.filter((item) => defaultSearch(item, searchTerm));
    }

    if (sortColumn) {
      result = [...result].sort((a, b) => {
        const av = (a as any)[sortColumn];
        const bv = (b as any)[sortColumn];
        const cmp = compareValues(av, bv);
        return sortDirection === 'asc' ? cmp : -cmp;
      });
    }

    return result;
  }, [initialData, filterPredicate, searchTerm, sortColumn, sortDirection]);

  const totalItems = hasFetch ? serverTotal : clientItems.length;

  const items = useMemo(() => {
    if (hasFetch) return serverItems ?? [];
    const start = (pageIndex - 1) * pageSize;
    return clientItems.slice(start, start + pageSize);
  }, [hasFetch, serverItems, clientItems, pageIndex, pageSize]);

  const setPageIndex = useCallback((page: number) => {
    setPageIndexState(Math.max(1, page));
  }, []);

  const setPageSize = useCallback((size: number) => {
    setPageSizeState(size);
    setPageIndexState(1);
  }, []);

  const toggleSort = useCallback(
    (columnKey: string) => {
      if (sortColumn === columnKey) {
        setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
      } else {
        setSortColumn(columnKey);
        setSortDirection('asc');
      }
      setPageIndexState(1);
    },
    [sortColumn]
  );

  const setSearchTerm = useCallback((term: string) => {
    setSearchTermState(term);
    setPageIndexState(1);
  }, []);

  const setFilter = useCallback((predicate: ((item: T) => boolean) | null) => {
    setFilterPredicate(predicate);
    setPageIndexState(1);
  }, []);

  const refresh = useCallback(() => {
    setRefreshToken((tok) => tok + 1);
  }, []);

  const reset = useCallback(() => {
    setPageIndexState(1);
    setSearchTermState('');
    setFilterPredicate(null);
    setSortColumn(initialSortColumn);
    setSortDirection(initialSortDirection);
    setRefreshToken((tok) => tok + 1);
  }, [initialSortColumn, initialSortDirection]);

  return {
    items,
    pageIndex,
    pageSize,
    totalItems,
    sortColumn,
    sortDirection,
    searchTerm,
    isLoading,
    error,
    setPageIndex,
    setPageSize,
    toggleSort,
    setSearchTerm,
    refresh,
    reset,
    setFilter,
  };
}
