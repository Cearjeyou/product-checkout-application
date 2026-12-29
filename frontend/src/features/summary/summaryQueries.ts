import { queryOptions } from '@tanstack/react-query';
import type { CartItem } from '@/features/cart/cartSlice.ts';
import { postToApi } from '@/shared/api/apiClient.ts';

export interface BreakdownItem {
  productName: string;
  size: string;
  quantity: number;
  unitPriceInCents: number;
  totalInCents: number;
}

export interface Breakdown {
  items: BreakdownItem[];
  subtotalInCents: number;
  baseFeeInCents: number;
  deliveryFeeInCents: number;
  totalInCents: number;
  currency: string;
}

export function quoteQuery(cartItems: CartItem[], cityId: string) {
  const items = cartItems.map(({ variantId, quantity }) => ({
    variantId,
    quantity,
  }));

  return queryOptions({
    queryKey: ['quotes', cityId, items],
    queryFn: ({ signal }) =>
      postToApi<Breakdown>('/quotes', { items, cityId }, { signal }),
  });
}
