import { CityNotFoundError } from '../../domain/errors/city-not-found.error';
import { VariantNotFoundError } from '../../domain/errors/variant-not-found.error';
import { QuotePurchaseUseCase } from './quote-purchase.use-case';

const QUERY = {
  cityId: 'city-1',
  lines: [{ variantId: 'variant-1', quantity: 2 }],
};

describe('QuotePurchaseUseCase', () => {
  const findSellableByIds = jest.fn();
  const findByCityId = jest.fn();
  const useCase = new QuotePurchaseUseCase(
    { findSellableByIds },
    { findByCityId },
  );

  beforeEach(() => {
    findSellableByIds.mockReset().mockResolvedValue([
      {
        id: 'variant-1',
        sku: 'TEN-001-40',
        size: '40',
        productName: 'Tenis Nube Running',
        priceInCents: 45990000,
      },
    ]);
    findByCityId.mockReset().mockResolvedValue({
      baseFeeInCents: 300000,
      deliveryFeeInCents: 800000,
    });
  });

  it('quotes with the prices of the sizes and the fees of the city', async () => {
    const result = await useCase.execute(QUERY);

    expect(result.isOk() && result.value.totalInCents).toBe(93080000);
    expect(findSellableByIds).toHaveBeenCalledWith(['variant-1']);
    expect(findByCityId).toHaveBeenCalledWith('city-1', expect.any(Date));
  });

  it('fails when the city does not exist', async () => {
    findByCityId.mockResolvedValue(undefined);

    const result = await useCase.execute(QUERY);

    expect(result.isErr() && result.error).toBeInstanceOf(CityNotFoundError);
  });

  it('fails when a size is not sold', async () => {
    findSellableByIds.mockResolvedValue([]);

    const result = await useCase.execute(QUERY);

    expect(result.isErr() && result.error).toBeInstanceOf(VariantNotFoundError);
  });
});
