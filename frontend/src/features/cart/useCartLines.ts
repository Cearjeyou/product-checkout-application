import { useQueries } from '@tanstack/react-query';
import { useAppSelector } from '@/app/hooks.ts';
import { isUnknownProduct } from '@/features/products/isUnknownProduct.ts';
import { productDetailQuery } from '@/features/products/productQueries.ts';
import {
  findReservedUnits,
  selectPurchase,
} from '@/features/payment/purchaseSlice.ts';
import { selectCartItems } from './cartSlice.ts';
import { createCartLine } from './cartLine.ts';

export function useCartLines() {
  const items = useAppSelector(selectCartItems);
  const purchase = useAppSelector(selectPurchase);
  const productIds = [...new Set(items.map((item) => item.productId))];
  const queries = useQueries({ queries: productIds.map(productDetailQuery) });
  const failed = queries.filter(
    (query) => query.isLoadingError && !isUnknownProduct(query.error),
  );

  return {
    lines: items.map((item) => {
      const query = queries[productIds.indexOf(item.productId)];

      return createCartLine(
        item,
        isUnknownProduct(query.error) ? undefined : query.data,
        findReservedUnits(purchase, item.variantId),
      );
    }),
    isPending: queries.some((query) => query.isPending),
    isError: failed.length > 0,
    retry: () => failed.forEach((query) => void query.refetch()),
  };
}
