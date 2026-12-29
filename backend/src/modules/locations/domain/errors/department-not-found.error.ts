import { DomainError } from '../../../../shared/domain/domain-error';
import { DomainErrorKind } from '../../../../shared/domain/domain-error-kind';
import { LocationErrorCode } from './locations-error-code';

export class DepartmentNotFoundError extends DomainError {
  readonly code = LocationErrorCode.DepartmentNotFound;
  readonly kind = DomainErrorKind.NotFound;

  constructor() {
    super('Department not found');
  }
}
