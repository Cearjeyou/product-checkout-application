import type { Product } from '../../domain/product';
import type { ProductPage } from '../../domain/product-page';

export interface ProductPageRequest {
  readonly limit: number;
  readonly offset: number;
}

export interface ProductRepository {
  findActivePage(request: ProductPageRequest): Promise<ProductPage>;
  findActiveById(id: string): Promise<Product | undefined>;
}

export const PRODUCT_REPOSITORY = Symbol('ProductRepository');
