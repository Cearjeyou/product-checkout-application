import type { OrderRepository } from '../ports/order.repository';

const BATCH_SIZE = 50;

export interface OrderExpirationFailure {
  readonly orderReference: string;
  readonly cause: unknown;
}

export class ExpireOrdersUseCase {
  constructor(private readonly orders: OrderRepository) {}

  async execute(): Promise<OrderExpirationFailure[]> {
    const now = new Date();
    const failures: OrderExpirationFailure[] = [];

    for (const orderReference of await this.orders.findExpired(
      BATCH_SIZE,
      now,
    )) {
      try {
        await this.orders.expire(orderReference, now);
      } catch (cause) {
        failures.push({ orderReference, cause });
      }
    }

    return failures;
  }
}
