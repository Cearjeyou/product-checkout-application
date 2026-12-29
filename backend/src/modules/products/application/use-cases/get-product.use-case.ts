import { err, ok, type Result } from '../../../../shared/domain/result';
import { ProductNotFoundError } from '../../domain/errors/product-not-found.error';
import type { Product } from '../../domain/product';
import type { ProductRepository } from '../ports/product.repository';

export class GetProductUseCase {
  constructor(private readonly products: ProductRepository) {}

  async execute(id: string): Promise<Result<Product, ProductNotFoundError>> {
    const product = await this.products.findActiveById(id);

    return product ? ok(product) : err(new ProductNotFoundError());
  }
}
