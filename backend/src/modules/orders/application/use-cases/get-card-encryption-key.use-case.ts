import type { Result } from '../../../../shared/domain/result';
import type { CardEncryptionKeyUnavailableError } from '../../domain/errors/card-encryption-key-unavailable.error';
import type { PaymentGateway } from '../ports/payment-gateway';

export class GetCardEncryptionKeyUseCase {
  constructor(private readonly gateway: PaymentGateway) {}

  execute(): Promise<Result<string, CardEncryptionKeyUnavailableError>> {
    return this.gateway.findCardEncryptionKey();
  }
}
