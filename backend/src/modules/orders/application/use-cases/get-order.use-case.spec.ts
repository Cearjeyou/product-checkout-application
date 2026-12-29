import { ok } from '../../../../shared/domain/result';
import { GetOrderUseCase } from './get-order.use-case';

describe('GetOrderUseCase', () => {
  const findByReference = jest.fn();
  const useCase = new GetOrderUseCase({
    findByIdempotencyKey: jest.fn(),
    findByReference,
    findCustomer: jest.fn(),
    findDelivery: jest.fn(),
    create: jest.fn(),
    cancel: jest.fn(),
    findExpired: jest.fn(),
    expire: jest.fn(),
  });

  it('answers the order', async () => {
    const found = { reference: 'ORD-7K3M9QX2TV' };
    findByReference.mockResolvedValue(found);

    await expect(useCase.execute('ORD-7K3M9QX2TV')).resolves.toEqual(ok(found));
    expect(findByReference).toHaveBeenCalledWith('ORD-7K3M9QX2TV');
  });

  it('fails when the order does not exist', async () => {
    findByReference.mockResolvedValue(undefined);

    await expect(useCase.execute('ORD-7K3M9QX2TV')).resolves.toMatchObject({
      error: { code: 'ORDER.NOT_FOUND' },
    });
  });
});
