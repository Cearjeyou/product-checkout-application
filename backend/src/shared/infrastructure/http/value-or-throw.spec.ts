import { DomainError } from '../../domain/domain-error';
import { DomainErrorKind } from '../../domain/domain-error-kind';
import { err, ok, Result } from '../../domain/result';
import { valueOrThrow } from './value-or-throw';

class ProductNotFoundError extends DomainError {
  readonly code = 'PRODUCT.NOT_FOUND';
  readonly kind = DomainErrorKind.NotFound;

  constructor() {
    super('Product was not found');
  }
}

describe('valueOrThrow', () => {
  it('returns the value of a success', () => {
    const result: Result<number, ProductNotFoundError> = ok(5);

    expect(valueOrThrow(result)).toBe(5);
  });

  it('throws the domain error of a failure', () => {
    const error = new ProductNotFoundError();
    const result: Result<number, ProductNotFoundError> = err(error);

    expect(() => valueOrThrow(result)).toThrow(error);
  });
});
