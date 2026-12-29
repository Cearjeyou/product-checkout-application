import { RandomReferenceGenerator } from './random-reference.generator';

describe('RandomReferenceGenerator', () => {
  const generator = new RandomReferenceGenerator();

  it('gives an order number of ten characters without I, L, O or U', () => {
    expect(generator.orderReference()).toMatch(/^ORD-[0-9A-HJKMNP-TV-Z]{10}$/);
  });

  it('gives a transaction number with its own prefix', () => {
    expect(generator.transactionReference()).toMatch(
      /^TRX-[0-9A-HJKMNP-TV-Z]{10}$/,
    );
  });

  it('does not repeat numbers', () => {
    const references = Array.from({ length: 1000 }, () =>
      generator.orderReference(),
    );

    expect(new Set(references).size).toBe(1000);
  });
});
