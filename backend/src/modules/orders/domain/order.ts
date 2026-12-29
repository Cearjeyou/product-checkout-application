import { err, ok, type Result } from '../../../shared/domain/result';
import type { Customer } from './customer';
import type { Delivery } from './delivery';
import { VariantNotFoundError } from './errors/variant-not-found.error';
import type { OrderFees } from './order-fees';
import { OrderItem } from './order-item';
import { OrderStatus } from './order-status';
import type { PaymentTransaction } from './payment-transaction';
import type { Purchase, PurchaseLine } from './purchase';
import type { SellableVariant } from './sellable-variant';
import { TransactionStatus } from './transaction-status';

const CURRENCY = 'COP';
const MILLISECONDS_PER_MINUTE = 60_000;

export interface OrderProps {
  readonly reference: string;
  readonly idempotencyKey: string;
  readonly status: OrderStatus;
  readonly customer: Customer;
  readonly delivery: Delivery;
  readonly items: readonly OrderItem[];
  readonly subtotalInCents: number;
  readonly baseFeeInCents: number;
  readonly deliveryFeeInCents: number;
  readonly totalInCents: number;
  readonly currency: string;
  readonly termsAcceptedAt: Date;
  readonly expiresAt: Date;
  readonly transaction: PaymentTransaction;
}

export interface OrderPlacement {
  readonly purchase: Purchase;
  readonly variants: readonly SellableVariant[];
  readonly fees: OrderFees;
  readonly reference: string;
  readonly transactionReference: string;
  readonly placedAt: Date;
  readonly expirationMinutes: number;
}

export class Order {
  readonly reference: string;
  readonly idempotencyKey: string;
  readonly status: OrderStatus;
  readonly customer: Customer;
  readonly delivery: Delivery;
  readonly items: readonly OrderItem[];
  readonly subtotalInCents: number;
  readonly baseFeeInCents: number;
  readonly deliveryFeeInCents: number;
  readonly totalInCents: number;
  readonly currency: string;
  readonly termsAcceptedAt: Date;
  readonly expiresAt: Date;
  readonly transaction: PaymentTransaction;

  constructor(props: OrderProps) {
    this.reference = props.reference;
    this.idempotencyKey = props.idempotencyKey;
    this.status = props.status;
    this.customer = props.customer;
    this.delivery = props.delivery;
    this.items = props.items;
    this.subtotalInCents = props.subtotalInCents;
    this.baseFeeInCents = props.baseFeeInCents;
    this.deliveryFeeInCents = props.deliveryFeeInCents;
    this.totalInCents = props.totalInCents;
    this.currency = props.currency;
    this.termsAcceptedAt = props.termsAcceptedAt;
    this.expiresAt = props.expiresAt;
    this.transaction = props.transaction;
  }

  static place(placement: OrderPlacement): Result<Order, VariantNotFoundError> {
    const { purchase, variants, fees, placedAt } = placement;

    return toItems(purchase.lines, variants).map((items) => {
      const subtotalInCents = items.reduce(
        (total, item) => total + item.totalInCents,
        0,
      );
      const totalInCents =
        subtotalInCents + fees.baseFeeInCents + fees.deliveryFeeInCents;

      return new Order({
        reference: placement.reference,
        idempotencyKey: purchase.idempotencyKey,
        status: OrderStatus.Pending,
        customer: purchase.customer,
        delivery: purchase.delivery,
        items,
        subtotalInCents,
        baseFeeInCents: fees.baseFeeInCents,
        deliveryFeeInCents: fees.deliveryFeeInCents,
        totalInCents,
        currency: CURRENCY,
        termsAcceptedAt: placedAt,
        expiresAt: new Date(
          placedAt.getTime() +
            placement.expirationMinutes * MILLISECONDS_PER_MINUTE,
        ),
        transaction: {
          reference: placement.transactionReference,
          status: TransactionStatus.Pending,
          amountInCents: totalInCents,
        },
      });
    });
  }

  isFor(purchase: Purchase): boolean {
    return (
      this.customer.document.equals(purchase.customer.document) &&
      this.customer.email === purchase.customer.email &&
      this.delivery.hasSameDestination(purchase.delivery) &&
      this.hasSameLines(purchase.lines)
    );
  }

  private hasSameLines(lines: readonly PurchaseLine[]): boolean {
    return (
      this.items.length === lines.length &&
      lines.every((line) =>
        this.items.some(
          (item) =>
            item.variantId === line.variantId &&
            item.quantity === line.quantity,
        ),
      )
    );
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
