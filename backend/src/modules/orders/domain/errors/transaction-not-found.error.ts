import { DomainError } from '../../../../shared/domain/domain-error';
import { DomainErrorKind } from '../../../../shared/domain/domain-error-kind';
import { OrderErrorCode } from './orders-error-code';

export class TransactionNotFoundError extends DomainError {
  readonly code = OrderErrorCode.TransactionNotFound;
  readonly kind = DomainErrorKind.NotFound;

  constructor() {
    super('Transaction not found in this order');
  }
}
