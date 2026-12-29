import { DomainError } from '../../../../shared/domain/domain-error';
import { DomainErrorKind } from '../../../../shared/domain/domain-error-kind';
import { OrderErrorCode } from './orders-error-code';

export class CardEncryptionKeyUnavailableError extends DomainError {
  readonly code = OrderErrorCode.CardEncryptionKeyUnavailable;
  readonly kind = DomainErrorKind.Unavailable;

  constructor() {
    super('The payment gateway did not give its encryption key');
  }
}
