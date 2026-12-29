import { err, ok, type Result } from '../../../../shared/domain/result';
import { OrderNotFoundError } from '../../domain/errors/order-not-found.error';
import type { Order } from '../../domain/order';
import type { OrderRepository } from '../ports/order.repository';

export class GetOrderUseCase {
  constructor(private readonly orders: OrderRepository) {}

  async execute(
    orderReference: string,
  ): Promise<Result<Order, OrderNotFoundError>> {
    const order = await this.orders.findByReference(orderReference);

    return order ? ok(order) : err(new OrderNotFoundError());
  }
}
