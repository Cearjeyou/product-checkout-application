import { Product } from '../../domain/product';
import { ProductImageEntity } from './product-image.entity';
import { ProductVariantEntity } from './product-variant.entity';
import { ProductEntity } from './product.entity';
import { ProductMapper } from './product.mapper';
import { StockEntity } from './stock.entity';

const entity = Object.assign(new ProductEntity(), {
  id: 'product-1',
  name: 'Tenis Nube Running',
  description: 'Tenis de running',
  priceInCents: 45990000,
  currency: 'COP',
  isActive: true,
});

function variant(id: string, size: string, quantity: number) {
  return Object.assign(new ProductVariantEntity(), {
    id,
    productId: 'product-1',
    size,
    stock: Object.assign(new StockEntity(), {
      id: `stock-of-${id}`,
      quantity,
      reservedQuantity: 0,
    }),
  });
}

function image(imageKey: string, position: number) {
  return Object.assign(new ProductImageEntity(), {
    id: `image-${position}`,
    productId: 'product-1',
    imageKey,
    altText: `Imagen ${position}`,
    position,
    width: 800,
    height: 800,
  });
}

describe('ProductMapper', () => {
  it('turns a row of products into a product of the domain', () => {
    const product = ProductMapper.toDomain(entity, [], []);

    expect(product).toBeInstanceOf(Product);
    expect(product).toEqual(
      new Product({
        id: 'product-1',
        name: 'Tenis Nube Running',
        description: 'Tenis de running',
        priceInCents: 45990000,
        currency: 'COP',
        images: [],
        variants: [],
      }),
    );
  });

  it('gives the product its variants in the order it receives them', () => {
    const product = ProductMapper.toDomain(
      entity,
      [variant('variant-1', '38', 4), variant('variant-2', '38.5', 0)],
      [],
    );

    expect(
      product.variants.map(({ id, size, availableUnits }) => ({
        id,
        size,
        availableUnits,
      })),
    ).toEqual([
      { id: 'variant-1', size: '38', availableUnits: 4 },
      { id: 'variant-2', size: '38.5', availableUnits: 0 },
    ]);
    expect(product.availableUnits).toBe(4);
  });

  it('gives the product its images in the order it receives them', () => {
    const product = ProductMapper.toDomain(
      entity,
      [],
      [image('products/one.webp', 1), image('products/two.webp', 2)],
    );

    expect(product.images).toEqual([
      {
        key: 'products/one.webp',
        altText: 'Imagen 1',
        width: 800,
        height: 800,
      },
      {
        key: 'products/two.webp',
        altText: 'Imagen 2',
        width: 800,
        height: 800,
      },
    ]);
  });
});
