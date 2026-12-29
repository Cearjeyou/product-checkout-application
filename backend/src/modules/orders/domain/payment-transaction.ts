import type { TransactionStatus } from './transaction-status';

export interface PaymentTransaction {
  readonly reference: string;
  readonly status: TransactionStatus;
  readonly amountInCents: number;
}
