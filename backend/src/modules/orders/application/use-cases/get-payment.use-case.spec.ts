import { ok } from '../../../../shared/domain/result';
import { GetPaymentUseCase } from './get-payment.use-case';

const KEY = {
  orderReference: 'ORD-7K3M9QX2TV',
  transactionReference: 'TRX-B4N8WZ6HRC',
};

describe('GetPaymentUseCase', () => {
  const find = jest.fn();
  const useCase = new GetPaymentUseCase({
    find,
    findWithoutResult: jest.fn(),
    retry: jest.fn(),
    send: jest.fn(),
    saveResult: jest.fn(),
  });

  it('answers the payment of the order', async () => {
    const payment = { reference: KEY.transactionReference };
    find.mockResolvedValue(payment);

    await expect(useCase.execute(KEY)).resolves.toEqual(ok(payment));
    expect(find).toHaveBeenCalledWith(KEY);
  });

  it('fails when the order has no such transaction', async () => {
    find.mockResolvedValue(undefined);

    await expect(useCase.execute(KEY)).resolves.toMatchObject({
      error: { code: 'PAYMENT.TRANSACTION_NOT_FOUND' },
    });
  });
});
