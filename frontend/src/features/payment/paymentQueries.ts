import { queryOptions } from '@tanstack/react-query';
import { getFromApi } from '@/shared/api/apiClient.ts';
import type { PlacedOrder } from './purchaseSlice.ts';

const POLLING_INTERVAL_IN_MS = 2_000;

export type TransactionStatus =
  'PENDING' | 'APPROVED' | 'DECLINED' | 'ERROR' | 'CANCELLED';

export interface Payment {
  reference: string;
  status: TransactionStatus;
}

export function authorize(accessToken: string) {
  return { Authorization: `Bearer ${accessToken}` };
}

export function paymentQuery({
  reference,
  accessToken,
  transactionReference,
}: PlacedOrder) {
  return queryOptions({
    queryKey: ['payments', reference, transactionReference],
    queryFn: ({ signal }) =>
      getFromApi<Payment>(
        `/orders/${reference}/transactions/${transactionReference}`,
        signal,
        authorize(accessToken),
      ),
    refetchInterval: ({ state }) =>
      state.data?.status === 'PENDING' ? POLLING_INTERVAL_IN_MS : false,
  });
}
