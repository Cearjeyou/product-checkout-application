import type { ProductVariant } from '@/features/products/product.ts';
import {
  MAX_SIZES_PER_CART,
  MAX_UNITS_PER_SIZE,
  type CartItem,
} from './cartSlice.ts';

export function findAddLimit(items: CartItem[], variant: ProductVariant) {
  const existing = items.find((item) => item.variantId === variant.id);

  if (!existing) {
    return items.length >= MAX_SIZES_PER_CART
      ? `Puedes llevar hasta ${MAX_SIZES_PER_CART} tallas distintas por compra.`
      : undefined;
  }

  if (existing.quantity >= variant.availableUnits) {
    return 'Ya llevas todas las unidades disponibles de esta talla.';
  }

  return existing.quantity >= MAX_UNITS_PER_SIZE
    ? `Puedes llevar hasta ${MAX_UNITS_PER_SIZE} unidades por talla.`
    : undefined;
}
