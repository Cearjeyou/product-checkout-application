import type { Result } from '../../../../shared/domain/result';
import type { IdempotencyKeyReusedError } from '../../domain/errors/idempotency-key-reused.error';
import type { OrderNotPayableError } from '../../domain/errors/order-not-payable.error';
import type { PaymentAlreadySentError } from '../../domain/errors/payment-already-sent.error';
import type { PaymentInProgressError } from '../../domain/errors/payment-in-progress.error';
import type { TransactionNotFoundError } from '../../domain/errors/transaction-not-found.error';
import type { Payment } from '../../domain/payment';

export interface PaymentKey {
  readonly orderReference: string;
  readonly transactionReference: string;
}

export interface RetryPaymentKey extends PaymentKey {
  readonly idempotencyKey: string;
}

export type RetryPaymentError =
  IdempotencyKeyReusedError | OrderNotPayableError | PaymentInProgressError;

export type SendPaymentError =
  TransactionNotFoundError | PaymentAlreadySentError | OrderNotPayableError;

export interface PaymentRepository {
  find(key: PaymentKey): Promise<Payment | undefined>;
  findWithoutResult(limit: number): Promise<Payment[]>;
  retry(
    key: RetryPaymentKey,
    now: Date,
  ): Promise<Result<Payment, RetryPaymentError>>;
  send(
    key: PaymentKey,
    installments: number,
    now: Date,
  ): Promise<Result<Payment, SendPaymentError>>;
  saveResult(payment: Payment): Promise<Payment>;
}

export const PAYMENT_REPOSITORY = Symbol('PaymentRepository');
