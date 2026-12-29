import { DomainError } from '../../../../shared/domain/domain-error';
import { DomainErrorKind } from '../../../../shared/domain/domain-error-kind';
import { OrderErrorCode } from './orders-error-code';

export class OrderNotFoundError extends DomainError {
  readonly code = OrderErrorCode.NotFound;
  readonly kind = DomainErrorKind.NotFound;

  constructor() {
    super('Order not found');
  }
}
