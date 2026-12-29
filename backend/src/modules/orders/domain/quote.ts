import { err, ok, type Result } from '../../../shared/domain/result';
import { VariantNotFoundError } from './errors/variant-not-found.error';
import type { OrderFees } from './order-fees';
import { OrderItem } from './order-item';
import type { PurchaseLine } from './purchase';
import type { SellableVariant } from './sellable-variant';

const CURRENCY = 'COP';

export interface QuoteRequest {
  readonly lines: readonly PurchaseLine[];
  readonly variants: readonly SellableVariant[];
  readonly fees: OrderFees;
}

export class Quote {
  readonly currency = CURRENCY;

  private constructor(
    readonly items: readonly OrderItem[],
    private readonly fees: OrderFees,
  ) {}

  static of({
    lines,
    variants,
    fees,
  }: QuoteRequest): Result<Quote, VariantNotFoundError> {
    return toItems(lines, variants).map((items) => new Quote(items, fees));
  }

  get subtotalInCents(): number {
    return this.items.reduce((total, item) => total + item.totalInCents, 0);
  }

  get baseFeeInCents(): number {
    return this.fees.baseFeeInCents;
  }

  get deliveryFeeInCents(): number {
    return this.fees.deliveryFeeInCents;
  }

  get totalInCents(): number {
    return this.subtotalInCents + this.baseFeeInCents + this.deliveryFeeInCents;
  }
}

function toItems(
  lines: readonly PurchaseLine[],
  variants: readonly SellableVariant[],
): Result<OrderItem[], VariantNotFoundError> {
  const items: OrderItem[] = [];

  for (const { variantId, quantity } of lines) {
    const variant = variants.find(({ id }) => id === variantId);

    if (!variant) {
      return err(new VariantNotFoundError(variantId));
    }

    items.push(
      new OrderItem({
        variantId,
        productName: variant.productName,
        sku: variant.sku,
        size: variant.size,
        quantity,
        unitPriceInCents: variant.priceInCents,
      }),
    );
  }

  return ok(items);
}
