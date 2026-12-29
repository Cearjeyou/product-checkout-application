import { ok, type Result, ResultAsync } from '../../../../shared/domain/result';
import type { PaymentGatewayUnavailableError } from '../../domain/errors/payment-gateway-unavailable.error';
import type { Payment } from '../../domain/payment';
import type { PaymentGateway } from '../ports/payment-gateway';
import type {
  PaymentKey,
  PaymentRepository,
  SendPaymentError,
} from '../ports/payment.repository';

export interface PayTransactionCommand extends PaymentKey {
  readonly installments: number;
  readonly cardToken: string;
  readonly acceptanceToken: string;
  readonly personalDataAuthToken: string;
}

export type PayTransactionError =
  SendPaymentError | PaymentGatewayUnavailableError;

export class PayTransactionUseCase {
  constructor(
    private readonly payments: PaymentRepository,
    private readonly gateway: PaymentGateway,
  ) {}

  execute(
    command: PayTransactionCommand,
  ): Promise<Result<Payment, PayTransactionError>> {
    return new ResultAsync(
      this.payments.send(command, command.installments, new Date()),
    )
      .andThen((payment) => this.charge(payment, command))
      .toPromise();
  }

  private charge(
    payment: Payment,
    command: PayTransactionCommand,
  ): Promise<Result<Payment, PaymentGatewayUnavailableError>> {
    return new ResultAsync(
      this.gateway.charge({
        reference: payment.reference,
        amountInCents: payment.amountInCents,
        currency: payment.currency,
        customerEmail: payment.customerEmail,
        installments: command.installments,
        cardToken: command.cardToken,
        acceptanceToken: command.acceptanceToken,
        personalDataAuthToken: command.personalDataAuthToken,
      }),
    )
      .map((result) => payment.update(result, new Date()))
      .andThen((updated) => this.save(updated))
      .toPromise();
  }

  private async save(payment: Payment): Promise<Result<Payment, never>> {
    await this.payments.saveResult(payment);

    return ok(payment);
  }
}
