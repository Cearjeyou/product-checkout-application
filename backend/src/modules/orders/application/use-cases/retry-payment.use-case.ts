import type { Result } from '../../../../shared/domain/result';
import type { Payment } from '../../domain/payment';
import type {
  PaymentRepository,
  RetryPaymentError,
} from '../ports/payment.repository';
import type { ReferenceGenerator } from '../ports/reference.generator';

export interface RetryPaymentCommand {
  readonly orderReference: string;
  readonly idempotencyKey: string;
}

export class RetryPaymentUseCase {
  constructor(
    private readonly payments: PaymentRepository,
    private readonly references: ReferenceGenerator,
  ) {}

  execute({
    orderReference,
    idempotencyKey,
  }: RetryPaymentCommand): Promise<Result<Payment, RetryPaymentError>> {
    return this.payments.retry(
      {
        orderReference,
        idempotencyKey,
        transactionReference: this.references.transactionReference(),
      },
      new Date(),
    );
  }
}
