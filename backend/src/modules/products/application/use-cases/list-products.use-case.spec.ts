import { Product } from '../../domain/product';
import type { ProductPage } from '../../domain/product-page';
import type { ProductPageRequest } from '../ports/product.repository';
import { ListProductsUseCase } from './list-products.use-case';

function product(id: string, name: string): Product {
  return new Product({
    id,
    name,
    description: 'Tenis de running',
    priceInCents: 45990000,
    currency: 'COP',
    images: [],
    variants: [],
  });
}

describe('ListProductsUseCase', () => {
  const findActivePage = jest.fn<Promise<ProductPage>, [ProductPageRequest]>();
  const useCase = new ListProductsUseCase({
    findActivePage,
    findActiveById: () => Promise.resolve(undefined),
  });

  beforeEach(() => {
    findActivePage.mockReset();
  });

  it('returns the page of products the repository gives, with the total', async () => {
    const page: ProductPage = {
      products: [
        product('product-1', 'Baleta Negra'),
        product('product-2', 'Derby Café'),
      ],
      total: 21,
    };
    findActivePage.mockResolvedValue(page);

    const result = await useCase.execute({ limit: 2, offset: 0 });

    expect(result.isOk() && result.value).toBe(page);
  });

  it('asks the repository for the requested page', async () => {
    findActivePage.mockResolvedValue({ products: [], total: 0 });

    await useCase.execute({ limit: 20, offset: 40 });

    expect(findActivePage).toHaveBeenCalledWith({ limit: 20, offset: 40 });
  });
});
