import { DomainError } from '../../../../shared/domain/domain-error';
import { DomainErrorKind } from '../../../../shared/domain/domain-error-kind';
import { ProductErrorCode } from './products-error-code';

export class ProductNotFoundError extends DomainError {
  readonly code = ProductErrorCode.NotFound;
  readonly kind = DomainErrorKind.NotFound;

  constructor() {
    super('Product not found');
  }
}
