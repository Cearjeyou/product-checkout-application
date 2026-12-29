import type { GatewayPayment } from '../../domain/gateway-payment';
import type { Payment } from '../../domain/payment';
import type { PaymentGateway } from '../ports/payment-gateway';
import type { PaymentRepository } from '../ports/payment.repository';

const BATCH_SIZE = 50;

export class ResolvePaymentsUseCase {
  constructor(
    private readonly payments: PaymentRepository,
    private readonly gateway: PaymentGateway,
  ) {}

  async execute(): Promise<void> {
    const payments = await this.payments.findWithoutResult(BATCH_SIZE);

    await Promise.all(payments.map((payment) => this.resolve(payment)));
  }

  private async resolve(payment: Payment): Promise<void> {
    const now = new Date();

    if (payment.isBeingSent(now)) {
      return;
    }

    const answer = payment.gatewayTransactionId
      ? await this.gateway.findById(payment.gatewayTransactionId)
      : await this.gateway.findByReference(payment.reference);

    if (answer.isErr()) {
      return;
    }

    const updated = this.apply(payment, answer.value, now);

    if (updated.hasNewsOver(payment)) {
      await this.payments.saveResult(updated);
    }
  }

  private apply(
    payment: Payment,
    result: GatewayPayment | undefined,
    now: Date,
  ): Payment {
    if (result) {
      return payment.update(result, now);
    }

    return payment.canStillAppear(now) ? payment : payment.failAsNotFound(now);
  }
}
