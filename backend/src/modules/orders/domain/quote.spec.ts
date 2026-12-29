import { VariantNotFoundError } from './errors/variant-not-found.error';
import { Quote } from './quote';

const VARIANTS = [
  {
    id: 'variant-1',
    sku: 'TEN-001-40',
    size: '40',
    productName: 'Tenis Nube Running',
    priceInCents: 45990000,
  },
  {
    id: 'variant-2',
    sku: 'TEN-003-39',
    size: '39',
    productName: 'Tenis Retro 74',
    priceInCents: 32990000,
  },
];
const FEES = { baseFeeInCents: 300000, deliveryFeeInCents: 800000 };

describe('Quote', () => {
  it('adds up the sizes, the base fee and the delivery fee', () => {
    const quote = Quote.of({
      lines: [
        { variantId: 'variant-1', quantity: 2 },
        { variantId: 'variant-2', quantity: 1 },
      ],
      variants: VARIANTS,
      fees: FEES,
    });

    expect(quote.isOk() && quote.value).toMatchObject({
      items: [
        { variantId: 'variant-1', quantity: 2, unitPriceInCents: 45990000 },
        { variantId: 'variant-2', quantity: 1, unitPriceInCents: 32990000 },
      ],
      subtotalInCents: 124970000,
      baseFeeInCents: 300000,
      deliveryFeeInCents: 800000,
      totalInCents: 126070000,
      currency: 'COP',
    });
  });

  it('fails when a size is not sold', () => {
    const quote = Quote.of({
      lines: [{ variantId: 'variant-3', quantity: 1 }],
      variants: VARIANTS,
      fees: FEES,
    });

    expect(quote.isErr() && quote.error).toBeInstanceOf(VariantNotFoundError);
  });
});
