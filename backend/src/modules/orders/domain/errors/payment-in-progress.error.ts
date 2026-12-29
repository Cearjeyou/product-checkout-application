import { DomainError } from '../../../../shared/domain/domain-error';
import { DomainErrorKind } from '../../../../shared/domain/domain-error-kind';
import { OrderErrorCode } from './orders-error-code';

export class PaymentInProgressError extends DomainError {
  readonly code = OrderErrorCode.PaymentInProgress;
  readonly kind = DomainErrorKind.Conflict;

  constructor() {
    super('The order already has a payment in progress');
  }
}
