import { useState, useEffect, useCallback } from 'react';
import type { HistoryRecord, Pagination, ApiResponse } from '../types';

interface UseHistoryResult {
  items: HistoryRecord[];
  pagination: Pagination | null;
  page: number;
  loading: boolean;
  error: string;
  setPage: (page: number) => void;
}

export const useHistory = (): UseHistoryResult => {
  const [items, setItems] = useState<HistoryRecord[]>([]);
  const [pagination, setPagination] = useState<Pagination | null>(null);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchPage = useCallback(async (currentPage: number) => {
    setLoading(true);
    setError('');

    try {
      const res = await fetch(`/api/history?page=${currentPage}&limit=15`);
      const json: ApiResponse<HistoryRecord[]> = await res.json();

      if (json.success) {
        setItems(json.data);
        setPagination(json.pagination ?? null);
      } else {
        setError(json.error || 'Ошибка загрузки истории');
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Нет связи с сервером');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchPage(page);
  }, [page, fetchPage]);

  const handleSetPage = useCallback((newPage: number) => {
    setPage(newPage);
  }, []);

  return { items, pagination, page, loading, error, setPage: handleSetPage };
};
