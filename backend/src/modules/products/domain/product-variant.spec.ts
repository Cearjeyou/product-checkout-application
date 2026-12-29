import { ProductVariant } from './product-variant';
import { Stock } from './stock';

describe('ProductVariant', () => {
  it('has the available units of its stock', () => {
    const variant = new ProductVariant('variant-1', '40', new Stock(8, 3));

    expect(variant.availableUnits).toBe(5);
    expect(variant.isSoldOut).toBe(false);
  });

  it('is sold out when its stock has no available units', () => {
    const variant = new ProductVariant('variant-1', '40', new Stock(4, 4));

    expect(variant.availableUnits).toBe(0);
    expect(variant.isSoldOut).toBe(true);
  });

  it('is sold out when it has no stock', () => {
    const variant = new ProductVariant('variant-1', '40');

    expect(variant.availableUnits).toBe(0);
    expect(variant.isSoldOut).toBe(true);
  });
});
