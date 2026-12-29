import type { Result } from '../../../../shared/domain/result';
import type { PaymentContractsUnavailableError } from '../../domain/errors/payment-contracts-unavailable.error';
import type { PaymentContracts } from '../../domain/payment-contracts';
import type { PaymentGateway } from '../ports/payment-gateway';

export class GetPaymentContractsUseCase {
  constructor(private readonly gateway: PaymentGateway) {}

  execute(): Promise<
    Result<PaymentContracts, PaymentContractsUnavailableError>
  > {
    return this.gateway.findContracts();
  }
}
