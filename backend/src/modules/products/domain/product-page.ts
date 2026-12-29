import type { Product } from './product';

export interface ProductPage {
  readonly products: readonly Product[];
  readonly total: number;
}
