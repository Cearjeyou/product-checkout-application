import { DomainError } from '../../../../shared/domain/domain-error';
import { DomainErrorKind } from '../../../../shared/domain/domain-error-kind';
import { OrderErrorCode } from './orders-error-code';

export class CityNotFoundError extends DomainError {
  readonly code = OrderErrorCode.CityNotFound;
  readonly kind = DomainErrorKind.NotFound;

  constructor() {
    super('City not found');
  }
}
