import { queryOptions } from '@tanstack/react-query';
import type { Breakdown } from '@/features/summary/summaryQueries.ts';
import { getFromApi } from '@/shared/api/apiClient.ts';
import type { PlacedOrder } from './purchaseSlice.ts';

const POLLING_INTERVAL_IN_MS = 2_000;

export type TransactionStatus =
  'PENDING' | 'APPROVED' | 'DECLINED' | 'ERROR' | 'CANCELLED';

export type OrderStatus = 'PENDING' | 'PAID' | 'CANCELLED' | 'EXPIRED';

export interface Payment {
  reference: string;
  status: TransactionStatus;
  orderStatus: OrderStatus;
  installments: number | null;
}

export interface OrderDetail extends Breakdown {
  reference: string;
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

export function orderQuery({ reference, accessToken }: PlacedOrder) {
  return queryOptions({
    queryKey: ['orders', reference],
    queryFn: ({ signal }) =>
      getFromApi<OrderDetail>(
        `/orders/${reference}`,
        signal,
        authorize(accessToken),
      ),
  });
}
