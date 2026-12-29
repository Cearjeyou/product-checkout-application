import { ProductVariant } from '../../domain/product-variant';
import { ProductVariantEntity } from './product-variant.entity';
import { ProductVariantMapper } from './product-variant.mapper';
import { StockEntity } from './stock.entity';

function entity(stock: StockEntity | null): ProductVariantEntity {
  return Object.assign(new ProductVariantEntity(), {
    id: 'variant-1',
    productId: 'product-1',
    size: '38.5',
    stock,
  });
}

function stock(quantity: number, reservedQuantity: number): StockEntity {
  return Object.assign(new StockEntity(), {
    id: 'stock-1',
    quantity,
    reservedQuantity,
  });
}

describe('ProductVariantMapper', () => {
  it('turns a row of product_variants into a variant of the domain', () => {
    const variant = ProductVariantMapper.toDomain(entity(stock(8, 0)));

    expect(variant).toBeInstanceOf(ProductVariant);
    expect(variant).toMatchObject({ id: 'variant-1', size: '38.5' });
  });

  it('gives the variant the units of its row of stocks', () => {
    const variant = ProductVariantMapper.toDomain(entity(stock(8, 3)));

    expect(variant.availableUnits).toBe(5);
    expect(variant.isSoldOut).toBe(false);
  });

  it('leaves the variant sold out when it has no row of stocks', () => {
    const variant = ProductVariantMapper.toDomain(entity(null));

    expect(variant.availableUnits).toBe(0);
    expect(variant.isSoldOut).toBe(true);
  });
});
