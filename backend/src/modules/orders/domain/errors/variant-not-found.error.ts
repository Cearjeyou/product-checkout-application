import { DomainError } from '../../../../shared/domain/domain-error';
import { DomainErrorKind } from '../../../../shared/domain/domain-error-kind';
import { OrderErrorCode } from './orders-error-code';

export class VariantNotFoundError extends DomainError {
  readonly code = OrderErrorCode.VariantNotFound;
  readonly kind = DomainErrorKind.NotFound;

  constructor(variantId: string) {
    super(`Product variant ${variantId} not found`);
  }
}
