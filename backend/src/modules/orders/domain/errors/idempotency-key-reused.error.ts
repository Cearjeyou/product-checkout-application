import { DomainError } from '../../../../shared/domain/domain-error';
import { DomainErrorKind } from '../../../../shared/domain/domain-error-kind';
import { OrderErrorCode } from './orders-error-code';

export class IdempotencyKeyReusedError extends DomainError {
  readonly code = OrderErrorCode.IdempotencyKeyReused;
  readonly kind = DomainErrorKind.Unprocessable;

  constructor() {
    super('The idempotency key was already used with a different request');
  }
}
