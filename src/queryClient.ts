import { QueryClient } from '@tanstack/react-query';
import { ApiError } from './api/productsApi';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5, // Cache fresh for 5 minutes
      gcTime: 1000 * 60 * 30, // Keep inactive cache for 30 minutes
      retry: (failureCount, error) => {
        // Don't retry client errors like 400/404; retry network/5xx once
        if (error instanceof ApiError && error.status !== undefined && error.status < 500) {
          return false;
        }
        return failureCount < 1;
      },
      retryDelay: 800,
      refetchOnWindowFocus: false,
    },
  },
});
