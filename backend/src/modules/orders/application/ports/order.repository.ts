import type { Result } from '../../../../shared/domain/result';
import type { DuplicateOrderError } from '../../domain/errors/duplicate-order.error';
import type { IdempotencyKeyReusedError } from '../../domain/errors/idempotency-key-reused.error';
import type { InsufficientStockError } from '../../domain/errors/insufficient-stock.error';
import type { Order } from '../../domain/order';

export type SaveOrderError =
  InsufficientStockError | DuplicateOrderError | IdempotencyKeyReusedError;

export interface OrderRepository {
  findByIdempotencyKey(key: string): Promise<Order | undefined>;
  create(order: Order): Promise<Result<Order, SaveOrderError>>;
}

export const ORDER_REPOSITORY = Symbol('OrderRepository');
