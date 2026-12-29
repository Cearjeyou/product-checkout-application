import { In, type Repository } from 'typeorm';
import type { ProductVariantEntity } from '../../../products/infrastructure/persistence/product-variant.entity';
import { TypeOrmVariantRepository } from './typeorm-variant.repository';

describe('TypeOrmVariantRepository', () => {
  const find = jest.fn();
  const repository = new TypeOrmVariantRepository({
    find,
  } as unknown as Repository<ProductVariantEntity>);

  it('returns the variants of active products with the name and the price of the product', async () => {
    find.mockResolvedValue([
      {
        id: 'variant-1',
        sku: 'TEN-001-40',
        size: '40',
        product: { name: 'Tenis Nube Running', priceInCents: 45990000 },
      },
    ]);

    await expect(
      repository.findSellableByIds(['variant-1', 'variant-2']),
    ).resolves.toEqual([
      {
        id: 'variant-1',
        sku: 'TEN-001-40',
        size: '40',
        productName: 'Tenis Nube Running',
        priceInCents: 45990000,
      },
    ]);
    expect(find).toHaveBeenCalledWith({
      where: {
        id: In(['variant-1', 'variant-2']),
        product: { isActive: true },
      },
      relations: { product: true },
    });
  });
});
