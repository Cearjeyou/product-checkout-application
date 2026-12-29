import { err, ok, type Result } from '../../../../shared/domain/result';
import { OrderNotFoundError } from '../../domain/errors/order-not-found.error';
import type { OrderDelivery } from '../../domain/order-delivery';
import type { OrderRepository } from '../ports/order.repository';

export class GetOrderDeliveryUseCase {
  constructor(private readonly orders: OrderRepository) {}

  async execute(
    orderReference: string,
  ): Promise<Result<OrderDelivery, OrderNotFoundError>> {
    const delivery = await this.orders.findDelivery(orderReference);

    return delivery ? ok(delivery) : err(new OrderNotFoundError());
  }
}
