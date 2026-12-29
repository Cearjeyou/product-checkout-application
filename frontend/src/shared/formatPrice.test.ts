import { formatPrice } from './formatPrice.ts';

describe('formatPrice', () => {
  it('writes a price in cents as pesos', () => {
    expect(formatPrice(45990000, 'COP')).toBe('$\u00a0459.900');
  });

  it('keeps the cents when there are any', () => {
    expect(formatPrice(45990050, 'COP')).toBe('$\u00a0459.900,50');
  });
});
