import { DomainError } from '../../../../shared/domain/domain-error';
import { DomainErrorKind } from '../../../../shared/domain/domain-error-kind';
import { OrderErrorCode } from './orders-error-code';

export class InsufficientStockError extends DomainError {
  readonly code = OrderErrorCode.InsufficientStock;
  readonly kind = DomainErrorKind.Conflict;

  constructor(productName: string, size: string) {
    super(`Not enough units of ${productName}, size ${size}`);
  }
}
