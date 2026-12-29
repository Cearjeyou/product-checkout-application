import { queryOptions } from '@tanstack/react-query';
import type { CartItem } from '@/features/cart/cartSlice.ts';
import { getFromApi, postToApi } from '@/shared/api/apiClient.ts';

export interface QuoteItem {
  variantId: string;
  productName: string;
  size: string;
  quantity: number;
  unitPriceInCents: number;
  totalInCents: number;
}

export interface Quote {
  items: QuoteItem[];
  subtotalInCents: number;
  baseFeeInCents: number;
  deliveryFeeInCents: number;
  totalInCents: number;
  currency: string;
}

export interface PaymentContract {
  url: string;
  token: string;
}

export interface PaymentContracts {
  terms: PaymentContract;
  personalData: PaymentContract;
}

export function quoteQuery(cartItems: CartItem[], cityId: string) {
  const items = cartItems.map(({ variantId, quantity }) => ({
    variantId,
    quantity,
  }));

  return queryOptions({
    queryKey: ['quotes', cityId, items],
    queryFn: ({ signal }) =>
      postToApi<Quote>('/quotes', { items, cityId }, signal),
  });
}

export const paymentContractsQuery = queryOptions({
  queryKey: ['payment-contracts'],
  queryFn: ({ signal }) =>
    getFromApi<PaymentContracts>('/payment-contracts', signal),
  refetchOnWindowFocus: false,
});
