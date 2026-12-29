import type { Result } from '../../../../shared/domain/result';
import type { DuplicateOrderError } from '../../domain/errors/duplicate-order.error';
import type { InsufficientStockError } from '../../domain/errors/insufficient-stock.error';
import type { Order } from '../../domain/order';

export interface OrderRepository {
  findByIdempotencyKey(key: string): Promise<Order | undefined>;
  create(
    order: Order,
  ): Promise<Result<Order, InsufficientStockError | DuplicateOrderError>>;
}

export const ORDER_REPOSITORY = Symbol('OrderRepository');
