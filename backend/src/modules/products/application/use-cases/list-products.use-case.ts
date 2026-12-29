import { ok, type Result } from '../../../../shared/domain/result';
import type { ProductPage } from '../../domain/product-page';
import type {
  ProductPageRequest,
  ProductRepository,
} from '../ports/product.repository';

export class ListProductsUseCase {
  constructor(private readonly products: ProductRepository) {}

  async execute(
    request: ProductPageRequest,
  ): Promise<Result<ProductPage, never>> {
    return ok(await this.products.findActivePage(request));
  }
}
