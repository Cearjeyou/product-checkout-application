import { err } from '../../../../shared/domain/result';
import { PaymentInProgressError } from '../../domain/errors/payment-in-progress.error';
import { RetryPaymentUseCase } from './retry-payment.use-case';

describe('RetryPaymentUseCase', () => {
  it('asks for a transaction with a new number and answers its result', async () => {
    const result = err(new PaymentInProgressError());
    const payments = {
      find: jest.fn(),
      findWithoutResult: jest.fn(),
      retry: jest.fn().mockResolvedValue(result),
      send: jest.fn(),
      saveResult: jest.fn(),
    };
    const references = {
      orderReference: jest.fn(),
      transactionReference: () => 'TRX-9XQ2MCD7KE',
    };
    const useCase = new RetryPaymentUseCase(payments, references);

    await expect(
      useCase.execute({
        orderReference: 'ORD-7K3M9QX2TV',
        idempotencyKey: 'retry-key',
      }),
    ).resolves.toBe(result);
    expect(payments.retry).toHaveBeenCalledWith(
      {
        orderReference: 'ORD-7K3M9QX2TV',
        idempotencyKey: 'retry-key',
        transactionReference: 'TRX-9XQ2MCD7KE',
      },
      expect.any(Date),
    );
  });
});
