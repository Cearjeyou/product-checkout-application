import { ProductNotFoundError } from '../../domain/errors/product-not-found.error';
import { Product } from '../../domain/product';
import { GetProductUseCase } from './get-product.use-case';

describe('GetProductUseCase', () => {
  const findActiveById = jest.fn<Promise<Product | undefined>, [string]>();
  const useCase = new GetProductUseCase({
    findActivePage: () => Promise.resolve({ products: [], total: 0 }),
    findActiveById,
  });

  beforeEach(() => {
    findActiveById.mockReset();
  });

  it('returns the product the repository finds', async () => {
    const product = new Product({
      id: 'product-1',
      name: 'Tenis Nube Running',
      description: 'Tenis de running',
      priceInCents: 45990000,
      currency: 'COP',
      images: [],
      variants: [],
    });
    findActiveById.mockResolvedValue(product);

    const result = await useCase.execute('product-1');

    expect(result.isOk() && result.value).toBe(product);
    expect(findActiveById).toHaveBeenCalledWith('product-1');
  });

  it('fails when the repository finds no active product with that id', async () => {
    findActiveById.mockResolvedValue(undefined);

    const result = await useCase.execute('product-1');

    expect(result.isErr() && result.error).toBeInstanceOf(ProductNotFoundError);
  });
});
