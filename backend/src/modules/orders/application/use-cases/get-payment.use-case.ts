import { err, ok, type Result } from '../../../../shared/domain/result';
import { TransactionNotFoundError } from '../../domain/errors/transaction-not-found.error';
import type { Payment } from '../../domain/payment';
import type {
  PaymentKey,
  PaymentRepository,
} from '../ports/payment.repository';

export class GetPaymentUseCase {
  constructor(private readonly payments: PaymentRepository) {}

  async execute(
    key: PaymentKey,
  ): Promise<Result<Payment, TransactionNotFoundError>> {
    const payment = await this.payments.find(key);

    return payment ? ok(payment) : err(new TransactionNotFoundError());
  }
}
