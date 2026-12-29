import type { Result } from '../../../../shared/domain/result';
import type { DuplicateOrderError } from '../../domain/errors/duplicate-order.error';
import type { IdempotencyKeyReusedError } from '../../domain/errors/idempotency-key-reused.error';
import type { InsufficientStockError } from '../../domain/errors/insufficient-stock.error';
import type { OrderNotCancellableError } from '../../domain/errors/order-not-cancellable.error';
import type { PaymentInProgressError } from '../../domain/errors/payment-in-progress.error';
import type { Order } from '../../domain/order';
import type { OrderCustomer } from '../../domain/order-customer';
import type { OrderDelivery } from '../../domain/order-delivery';
import type { OrderReservation } from '../../domain/order-reservation';

export type SaveOrderError =
  InsufficientStockError | DuplicateOrderError | IdempotencyKeyReusedError;

export type CancelOrderError =
  OrderNotCancellableError | PaymentInProgressError;

export interface OrderRepository {
  findByIdempotencyKey(key: string): Promise<Order | undefined>;
  findByReference(reference: string): Promise<Order | undefined>;
  findCustomer(reference: string): Promise<OrderCustomer | undefined>;
  findDelivery(reference: string): Promise<OrderDelivery | undefined>;
  create(order: Order): Promise<Result<Order, SaveOrderError>>;
  cancel(
    reference: string,
    now: Date,
  ): Promise<Result<OrderReservation, CancelOrderError>>;
  findExpired(limit: number, now: Date): Promise<string[]>;
  expire(reference: string, now: Date): Promise<void>;
}

export const ORDER_REPOSITORY = Symbol('OrderRepository');
