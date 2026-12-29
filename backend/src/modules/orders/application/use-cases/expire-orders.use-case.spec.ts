import { ExpireOrdersUseCase } from './expire-orders.use-case';

describe('ExpireOrdersUseCase', () => {
  const orders = {
    findByIdempotencyKey: jest.fn(),
    findByReference: jest.fn(),
    findCustomer: jest.fn(),
    findDelivery: jest.fn(),
    create: jest.fn(),
    cancel: jest.fn(),
    findExpired: jest.fn(),
    expire: jest.fn(),
  };
  const useCase = new ExpireOrdersUseCase(orders);

  beforeEach(() => {
    jest.resetAllMocks();
    orders.findExpired.mockResolvedValue(['ORD-A', 'ORD-B', 'ORD-C']);
  });

  it('expires the orders past their time limit, up to 50 at a time', async () => {
    await expect(useCase.execute()).resolves.toEqual([]);

    const [[limit, now]] = orders.findExpired.mock.calls;

    expect(limit).toBe(50);
    expect(now).toBeInstanceOf(Date);
    expect(orders.expire.mock.calls).toEqual([
      ['ORD-A', now],
      ['ORD-B', now],
      ['ORD-C', now],
    ]);
  });

  it('expires the other orders when one fails, and answers which one', async () => {
    const cause = new Error('Variant variant-a has no stock');
    orders.expire.mockResolvedValueOnce(undefined).mockRejectedValueOnce(cause);

    await expect(useCase.execute()).resolves.toEqual([
      { orderReference: 'ORD-B', cause },
    ]);
    expect(orders.expire).toHaveBeenCalledTimes(3);
  });
});
