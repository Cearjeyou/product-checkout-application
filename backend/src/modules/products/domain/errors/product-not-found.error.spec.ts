import { DomainError } from '../../../../shared/domain/domain-error';
import { ProductNotFoundError } from './product-not-found.error';

describe('ProductNotFoundError', () => {
  const error = new ProductNotFoundError();

  it('is a domain error', () => {
    expect(error).toBeInstanceOf(DomainError);
  });

  it('says that the product was not found', () => {
    expect(error.message).toBe('Product not found');
  });

  it('carries the code of the products module and the not found kind', () => {
    expect(error.code).toBe('PRODUCT.NOT_FOUND');
    expect(error.kind).toBe('not_found');
  });
});
