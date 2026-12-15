import { useCallback, useEffect, useState } from 'react';
import type { ApiResult } from '../services/apiClient';
import type { ApiError } from '../types';

export interface UseApiQueryState<T> {
  data: T | null;
  error: ApiError | null;
  isLoading: boolean;
  isUnavailable: boolean;
  refetch: () => Promise<void>;
}

export function useApiQuery<T>(
  fetcher: () => Promise<ApiResult<T>>,
  deps: readonly unknown[] = []
): UseApiQueryState<T> {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const execute = useCallback(async () => {
    setIsLoading(true);
    const result = await fetcher();
    setData(result.data);
    setError(result.error);
    setIsLoading(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  useEffect(() => {
    void execute();
  }, [execute]);

  const isUnavailable =
    !isLoading &&
    data === null &&
    (error === null ||
      error.code === 'BACKEND_NOT_CONFIGURED' ||
      error.code === 'NETWORK_ERROR');

  return {
    data,
    error,
    isLoading,
    isUnavailable,
    refetch: execute,
  };
}
