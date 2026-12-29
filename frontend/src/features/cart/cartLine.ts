import type { Product, ProductVariant } from '@/features/products/product.ts';
import type { CartItem } from './cartSlice.ts';

export interface CartLine {
  item: CartItem;
  product?: Product;
  variant?: ProductVariant;
  issue?: string;
}

export function createCartLine(
  item: CartItem,
  product?: Product,
  reservedUnits = 0,
): CartLine {
  const variant = addUnits(
    product?.variants.find(({ id }) => id === item.variantId),
    reservedUnits,
  );

  return { item, product, variant, issue: findIssue(item, variant) };
}

function addUnits(variant: ProductVariant | undefined, units: number) {
  if (!variant) {
    return undefined;
  }

  const availableUnits = variant.availableUnits + units;

  return { ...variant, availableUnits, isSoldOut: availableUnits === 0 };
}

function findIssue({ quantity }: CartItem, variant?: ProductVariant) {
  if (!variant) {
    return 'Este producto ya no está disponible. Quítalo para continuar.';
  }

  if (variant.isSoldOut) {
    return 'Esta talla se agotó. Quítala para continuar.';
  }

  if (quantity > variant.availableUnits) {
    return variant.availableUnits === 1
      ? 'Solo queda 1 unidad. Ajusta la cantidad para continuar.'
      : `Solo quedan ${variant.availableUnits} unidades. Ajusta la cantidad para continuar.`;
  }

  return undefined;
}

export function calculateSubtotal(lines: CartLine[]) {
  return lines
    .filter((line) => line.variant && !line.variant.isSoldOut)
    .reduce(
      (total, { item, product }) =>
        total + (product?.priceInCents ?? 0) * item.quantity,
      0,
    );
}
