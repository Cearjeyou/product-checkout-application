import { DomainError } from '../../../../shared/domain/domain-error';
import { DomainErrorKind } from '../../../../shared/domain/domain-error-kind';
import { OrderErrorCode } from './orders-error-code';

export class DuplicateOrderError extends DomainError {
  readonly code = OrderErrorCode.Duplicate;
  readonly kind = DomainErrorKind.Conflict;

  constructor() {
    super('An order with this idempotency key already exists');
  }
}
