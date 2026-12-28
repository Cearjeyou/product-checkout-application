import { DomainError } from './domain-error';
import { DomainErrorKind } from './domain-error-kind';

const ProductErrorCode = {
  NotFound: 'PRODUCT.NOT_FOUND',
  InsufficientStock: 'PRODUCT.INSUFFICIENT_STOCK',
} as const;

class ProductNotFoundError extends DomainError {
  readonly code = ProductErrorCode.NotFound;
  readonly kind = DomainErrorKind.NotFound;

  constructor(readonly productId: string) {
    super(`Product ${productId} was not found`);
  }
}

class InsufficientStockError extends DomainError {
  readonly code = ProductErrorCode.InsufficientStock;
  readonly kind = DomainErrorKind.Conflict;

  constructor(readonly available: number) {
    super(`Only ${available} units left`);
  }
}

function describeError(
  error: ProductNotFoundError | InsufficientStockError,
): string {
  switch (error.code) {
    case ProductErrorCode.NotFound:
      return `missing ${error.productId}`;
    case ProductErrorCode.InsufficientStock:
      return `${error.available} left`;
  }
}

describe('DomainError', () => {
  const error = new InsufficientStockError(2);

  it('is an Error of its own class', () => {
    expect(error).toBeInstanceOf(Error);
    expect(error).toBeInstanceOf(DomainError);
    expect(error).toBeInstanceOf(InsufficientStockError);
    expect(error).not.toBeInstanceOf(ProductNotFoundError);
  });

  it('carries a message, a code and a kind', () => {
    expect(error.message).toBe('Only 2 units left');
    expect(error.code).toBe('PRODUCT.INSUFFICIENT_STOCK');
    expect(error.kind).toBe('conflict');
  });

  it('takes the name of its class', () => {
    expect(error.name).toBe('InsufficientStockError');
    expect(error.stack).toContain('InsufficientStockError: Only 2 units left');
  });

  it('keeps the data each error declares', () => {
    expect(error.available).toBe(2);
    expect(new ProductNotFoundError('p-1').productId).toBe('p-1');
  });

  it('lets the code tell one error from another', () => {
    expect(describeError(error)).toBe('2 left');
    expect(describeError(new ProductNotFoundError('p-1'))).toBe('missing p-1');
  });
});
