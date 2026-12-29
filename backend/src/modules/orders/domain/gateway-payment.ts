import type { CardBrand } from './card-brand';
import type { TransactionStatus } from './transaction-status';

export interface GatewayPayment {
  readonly id?: string;
  readonly status: TransactionStatus;
  readonly gatewayStatus?: string;
  readonly statusMessage?: string;
  readonly cardBrand?: CardBrand;
  readonly cardLastFour?: string;
}
