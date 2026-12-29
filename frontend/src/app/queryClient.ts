import { QueryClient } from '@tanstack/react-query';
import { ApiError } from '@/shared/api/apiClient.ts';

const MAX_RETRIES = 1;

function shouldRetry(failureCount: number, error: Error) {
  const isClientError = error instanceof ApiError && error.status < 500;

  return !isClientError && failureCount < MAX_RETRIES;
}

export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: { networkMode: 'always', retry: shouldRetry },
    },
  });
}
