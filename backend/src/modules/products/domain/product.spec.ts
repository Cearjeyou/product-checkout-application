import { Product } from './product';
import { ProductVariant } from './product-variant';
import { Stock } from './stock';

function productWith(variants: ProductVariant[]): Product {
  return new Product({
    id: 'product-1',
    name: 'Tenis Nube Running',
    description: 'Tenis de running',
    priceInCents: 45990000,
    currency: 'COP',
    images: [],
    variants,
  });
}

describe('Product', () => {
  it('keeps the data it is created with', () => {
    const image = {
      key: 'products/one.webp',
      altText: 'Tenis de perfil',
      width: 800,
      height: 800,
    };
    const variant = new ProductVariant('variant-1', '40', new Stock(8, 0));

    const product = new Product({
      id: 'product-1',
      name: 'Tenis Nube Running',
      description: 'Tenis de running',
      priceInCents: 45990000,
      currency: 'COP',
      images: [image],
      variants: [variant],
    });

    expect(product).toMatchObject({
      id: 'product-1',
      name: 'Tenis Nube Running',
      description: 'Tenis de running',
      priceInCents: 45990000,
      currency: 'COP',
      images: [image],
      variants: [variant],
    });
  });

  it('adds up the available units of its variants', () => {
    const product = productWith([
      new ProductVariant('variant-1', '39', new Stock(8, 3)),
      new ProductVariant('variant-2', '40', new Stock(2, 0)),
      new ProductVariant('variant-3', '41'),
    ]);

    expect(product.availableUnits).toBe(7);
    expect(product.isSoldOut).toBe(false);
  });

  it('keeps apart the variants that can be bought, in their order', () => {
    const product = productWith([
      new ProductVariant('variant-1', '39', new Stock(8, 3)),
      new ProductVariant('variant-2', '40', new Stock(2, 2)),
      new ProductVariant('variant-3', '41'),
      new ProductVariant('variant-4', '42', new Stock(1, 0)),
    ]);

    expect(product.availableVariants.map(({ size }) => size)).toEqual([
      '39',
      '42',
    ]);
    expect(product.variants).toHaveLength(4);
  });

  it('is sold out when none of its variants has available units', () => {
    const product = productWith([
      new ProductVariant('variant-1', '39', new Stock(3, 3)),
      new ProductVariant('variant-2', '40'),
    ]);

    expect(product.availableUnits).toBe(0);
    expect(product.isSoldOut).toBe(true);
    expect(product.availableVariants).toEqual([]);
  });

  it('is sold out when it has no variants', () => {
    const product = productWith([]);

    expect(product.availableUnits).toBe(0);
    expect(product.isSoldOut).toBe(true);
  });
});
