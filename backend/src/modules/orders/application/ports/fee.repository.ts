import type { OrderFees } from '../../domain/order-fees';

export interface FeeRepository {
  findByCityId(cityId: string, date: Date): Promise<OrderFees | undefined>;
}

export const FEE_REPOSITORY = Symbol('FeeRepository');
