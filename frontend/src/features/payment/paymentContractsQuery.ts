import { queryOptions } from '@tanstack/react-query';
import { getFromApi } from '@/shared/api/apiClient.ts';

export interface PaymentContract {
  url: string;
  token: string;
}

export interface PaymentContracts {
  terms: PaymentContract;
  personalData: PaymentContract;
}

export const paymentContractsQuery = queryOptions({
  queryKey: ['payment-contracts'],
  queryFn: ({ signal }) =>
    getFromApi<PaymentContracts>('/payment-contracts', signal),
  refetchOnWindowFocus: false,
});
