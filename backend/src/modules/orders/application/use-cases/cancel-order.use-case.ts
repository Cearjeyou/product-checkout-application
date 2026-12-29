import type { Result } from '../../../../shared/domain/result';
import type { OrderReservation } from '../../domain/order-reservation';
import type {
  CancelOrderError,
  OrderRepository,
} from '../ports/order.repository';

export class CancelOrderUseCase {
  constructor(private readonly orders: OrderRepository) {}

  execute(
    orderReference: string,
  ): Promise<Result<OrderReservation, CancelOrderError>> {
    return this.orders.cancel(orderReference, new Date());
  }
}
