import { DomainError } from '../../../../shared/domain/domain-error';
import { DomainErrorKind } from '../../../../shared/domain/domain-error-kind';
import { OrderErrorCode } from './orders-error-code';

export class OrderNotCancellableError extends DomainError {
  readonly code = OrderErrorCode.NotCancellable;
  readonly kind = DomainErrorKind.Conflict;

  constructor() {
    super('The order is already paid or expired');
  }
}
