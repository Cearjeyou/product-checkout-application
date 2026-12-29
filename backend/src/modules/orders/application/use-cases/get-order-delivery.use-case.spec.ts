import { ok } from '../../../../shared/domain/result';
import { GetOrderDeliveryUseCase } from './get-order-delivery.use-case';

describe('GetOrderDeliveryUseCase', () => {
  const findDelivery = jest.fn();
  const useCase = new GetOrderDeliveryUseCase({
    findByIdempotencyKey: jest.fn(),
    findByReference: jest.fn(),
    findCustomer: jest.fn(),
    findDelivery,
    create: jest.fn(),
    cancel: jest.fn(),
    findExpired: jest.fn(),
    expire: jest.fn(),
  });

  it('answers the delivery of the order', async () => {
    const found = { city: 'Medellín' };
    findDelivery.mockResolvedValue(found);

    await expect(useCase.execute('ORD-7K3M9QX2TV')).resolves.toEqual(ok(found));
    expect(findDelivery).toHaveBeenCalledWith('ORD-7K3M9QX2TV');
  });

  it('fails when the order does not exist', async () => {
    findDelivery.mockResolvedValue(undefined);

    await expect(useCase.execute('ORD-7K3M9QX2TV')).resolves.toMatchObject({
      error: { code: 'ORDER.NOT_FOUND' },
    });
  });
});
