import type { Customer } from './customer';
import type { Delivery } from './delivery';

export interface PurchaseLine {
  readonly variantId: string;
  readonly quantity: number;
}

export interface Purchase {
  readonly idempotencyKey: string;
  readonly customer: Customer;
  readonly delivery: Delivery;
  readonly lines: readonly PurchaseLine[];
}
