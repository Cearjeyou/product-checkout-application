import { err, ok, type Result } from '../../../../shared/domain/result';
import { OrderNotFoundError } from '../../domain/errors/order-not-found.error';
import type { OrderCustomer } from '../../domain/order-customer';
import type { OrderRepository } from '../ports/order.repository';

export class GetOrderCustomerUseCase {
  constructor(private readonly orders: OrderRepository) {}

  async execute(
    orderReference: string,
  ): Promise<Result<OrderCustomer, OrderNotFoundError>> {
    const customer = await this.orders.findCustomer(orderReference);

    return customer ? ok(customer) : err(new OrderNotFoundError());
  }
}
