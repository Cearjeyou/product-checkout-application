import { DomainError } from '../../../../shared/domain/domain-error';
import { DomainErrorKind } from '../../../../shared/domain/domain-error-kind';
import { OrderErrorCode } from './orders-error-code';

export class OrderNotPayableError extends DomainError {
  readonly code = OrderErrorCode.OrderNotPayable;
  readonly kind = DomainErrorKind.Conflict;

  constructor() {
    super('The order is not pending or its time limit has passed');
  }
}
