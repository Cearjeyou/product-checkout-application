import { DomainError } from '../../../../shared/domain/domain-error';
import { DomainErrorKind } from '../../../../shared/domain/domain-error-kind';
import { OrderErrorCode } from './orders-error-code';

export class PaymentAlreadySentError extends DomainError {
  readonly code = OrderErrorCode.PaymentAlreadySent;
  readonly kind = DomainErrorKind.Conflict;

  constructor() {
    super('The payment of this transaction was already sent');
  }
}
