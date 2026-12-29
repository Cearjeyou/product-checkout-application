import { ApiError } from '@/shared/api/apiClient.ts';

export function isUnknownProduct(error: Error | null) {
  return (
    error instanceof ApiError && (error.status === 400 || error.status === 404)
  );
}
