import { useCallback, useEffect, useRef, useState } from 'react';
import { SortRule } from '@vdbus/design-system';
import { useDebounce } from '../utils/vnFormat';

export interface ServerPagedResponse<T> {
  items: T[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface SavedView<F> {
  id: string;
  name: string;
  search: string;
  filters: F;
  sortRules: SortRule[];
}

export interface UseServerTableOptions<T, F extends Record<string, any>> {
  viewKey: string;
  defaultFilters: F;
  defaultSort?: SortRule[];
  defaultPageSize?: number;
  fetcher: (params: {
    page: number;
    pageSize: number;
    search: string;
    sort: string;
    filters: F;
  }) => Promise<ServerPagedResponse<T>>;
}

export function useServerTable<T, F extends Record<string, any>>({
  viewKey,
  defaultFilters,
  defaultSort = [],
  defaultPageSize = 20,
  fetcher,
}: UseServerTableOptions<T, F>) {
  const [items, setItems] = useState<T[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(defaultPageSize);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 300);
  const [filters, setFilters] = useState<F>(defaultFilters);
  const [sortRules, setSortRules] = useState<SortRule[]>(defaultSort);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedKeys, setSelectedKeys] = useState<string[]>([]);

  const [savedViews, setSavedViews] = useState<SavedView<F>[]>(() => {
    try {
      const raw = window.localStorage.getItem(`vdbus_views_${viewKey}`);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;

  const sortParam = sortRules.map((r) => `${r.key}:${r.direction}`).join(',');

  const load = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetcherRef.current({
        page,
        pageSize,
        search: debouncedSearch,
        sort: sortParam,
        filters,
      });
      setItems(res.items ?? []);
      setTotalCount(res.totalCount ?? 0);
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || 'Không thể tải dữ liệu.');
    } finally {
      setIsLoading(false);
    }
  }, [page, pageSize, debouncedSearch, sortParam, filters]);

  useEffect(() => {
    void load();
  }, [load]);

  // Sync query parameters to URL without breaking existing tab routing
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      params.set('page', String(page));
      params.set('size', String(pageSize));
      if (debouncedSearch) params.set('q', debouncedSearch);
      else params.delete('q');
      if (sortParam) params.set('sort', sortParam);
      else params.delete('sort');
      const nextUrl = `${window.location.pathname}?${params.toString()}`;
      window.history.replaceState(null, '', nextUrl);
    } catch {
      // ignore in non-browser test environments
    }
  }, [page, pageSize, debouncedSearch, sortParam]);

  const updateFilter = <K extends keyof F>(key: K, value: F[K]) => {
    setPage(1);
    setFilters((prev) => ({ ...prev, [key]: value }));
  };

  const resetAll = () => {
    setPage(1);
    setSearch('');
    setFilters(defaultFilters);
    setSortRules(defaultSort);
    setSelectedKeys([]);
  };

  const saveCurrentView = (name: string) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    const next: SavedView<F> = {
      id: `view-${Date.now()}`,
      name: trimmed,
      search,
      filters,
      sortRules,
    };
    const updated = [...savedViews, next];
    setSavedViews(updated);
    try {
      window.localStorage.setItem(`vdbus_views_${viewKey}`, JSON.stringify(updated));
    } catch {
      // ignore
    }
  };

  const applySavedView = (view: SavedView<F>) => {
    setPage(1);
    setSearch(view.search);
    setFilters(view.filters);
    setSortRules(view.sortRules);
  };

  const deleteSavedView = (id: string) => {
    const updated = savedViews.filter((v) => v.id !== id);
    setSavedViews(updated);
    try {
      window.localStorage.setItem(`vdbus_views_${viewKey}`, JSON.stringify(updated));
    } catch {
      // ignore
    }
  };

  return {
    items,
    totalCount,
    page,
    setPage,
    pageSize,
    setPageSize: (nextSize: number) => {
      setPage(1);
      setPageSize(nextSize);
    },
    search,
    setSearch: (val: string) => {
      setPage(1);
      setSearch(val);
    },
    filters,
    updateFilter,
    sortRules,
    setSortRules,
    isLoading,
    error,
    reload: load,
    resetAll,
    selectedKeys,
    setSelectedKeys,
    savedViews,
    saveCurrentView,
    applySavedView,
    deleteSavedView,
  };
}
