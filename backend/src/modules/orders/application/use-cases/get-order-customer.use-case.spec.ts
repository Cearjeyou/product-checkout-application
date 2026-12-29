import { ok } from '../../../../shared/domain/result';
import { GetOrderCustomerUseCase } from './get-order-customer.use-case';

describe('GetOrderCustomerUseCase', () => {
  const findCustomer = jest.fn();
  const useCase = new GetOrderCustomerUseCase({
    findByIdempotencyKey: jest.fn(),
    findByReference: jest.fn(),
    findCustomer,
    findDelivery: jest.fn(),
    create: jest.fn(),
    cancel: jest.fn(),
    findExpired: jest.fn(),
    expire: jest.fn(),
  });

  it('answers the customer of the order', async () => {
    const found = { name: 'Ana Pérez' };
    findCustomer.mockResolvedValue(found);

    await expect(useCase.execute('ORD-7K3M9QX2TV')).resolves.toEqual(ok(found));
    expect(findCustomer).toHaveBeenCalledWith('ORD-7K3M9QX2TV');
  });

  it('fails when the order does not exist', async () => {
    findCustomer.mockResolvedValue(undefined);

    await expect(useCase.execute('ORD-7K3M9QX2TV')).resolves.toMatchObject({
      error: { code: 'ORDER.NOT_FOUND' },
    });
  });
});
