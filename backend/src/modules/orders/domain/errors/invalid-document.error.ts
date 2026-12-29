import { DomainError } from '../../../../shared/domain/domain-error';
import { DomainErrorKind } from '../../../../shared/domain/domain-error-kind';
import { OrderErrorCode } from './orders-error-code';

export class InvalidDocumentError extends DomainError {
  readonly code = OrderErrorCode.InvalidDocument;
  readonly kind = DomainErrorKind.Invalid;
}
