import { err } from '../../../../shared/domain/result';
import { OrderNotCancellableError } from '../../domain/errors/order-not-cancellable.error';
import { CancelOrderUseCase } from './cancel-order.use-case';

describe('CancelOrderUseCase', () => {
  it('cancels the order and answers its result', async () => {
    const result = err(new OrderNotCancellableError());
    const orders = {
      findByIdempotencyKey: jest.fn(),
      findByReference: jest.fn(),
      findCustomer: jest.fn(),
      findDelivery: jest.fn(),
      create: jest.fn(),
      cancel: jest.fn().mockResolvedValue(result),
      findExpired: jest.fn(),
      expire: jest.fn(),
    };

    await expect(
      new CancelOrderUseCase(orders).execute('ORD-7K3M9QX2TV'),
    ).resolves.toBe(result);
    expect(orders.cancel).toHaveBeenCalledWith(
      'ORD-7K3M9QX2TV',
      expect.any(Date),
    );
  });
});
