import { queryOptions } from '@tanstack/react-query';
import { getFromApi } from '@/shared/api/apiClient.ts';
import type { Product, ProductList } from './product.ts';

const MAX_PRODUCTS = 100;

export const productListQuery = queryOptions({
  queryKey: ['products', 'list'],
  queryFn: ({ signal }) =>
    getFromApi<ProductList>(`/products?limit=${MAX_PRODUCTS}`, signal),
});

export function productDetailQuery(productId: string) {
  return queryOptions({
    queryKey: ['products', 'detail', productId],
    queryFn: ({ signal }) =>
      getFromApi<Product>(`/products/${encodeURIComponent(productId)}`, signal),
  });
}
