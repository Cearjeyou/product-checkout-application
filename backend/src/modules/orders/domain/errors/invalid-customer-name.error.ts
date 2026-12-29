import { DomainError } from '../../../../shared/domain/domain-error';
import { DomainErrorKind } from '../../../../shared/domain/domain-error-kind';
import { OrderErrorCode } from './orders-error-code';

export class InvalidCustomerNameError extends DomainError {
  readonly code = OrderErrorCode.InvalidCustomerName;
  readonly kind = DomainErrorKind.Invalid;
}
