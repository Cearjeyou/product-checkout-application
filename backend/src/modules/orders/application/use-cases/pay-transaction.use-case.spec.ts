import { err, ok } from '../../../../shared/domain/result';
import { PaymentAlreadySentError } from '../../domain/errors/payment-already-sent.error';
import { PaymentGatewayUnavailableError } from '../../domain/errors/payment-gateway-unavailable.error';
import { Payment } from '../../domain/payment';
import { PayTransactionUseCase } from './pay-transaction.use-case';

const COMMAND = {
  orderReference: 'ORD-7K3M9QX2TV',
  transactionReference: 'TRX-B4N8WZ6HRC',
  installments: 3,
  cardToken: 'example-card-token',
  acceptanceToken: 'example-acceptance',
  personalDataAuthToken: 'example-personal-auth',
};

const SENT = new Payment({
  order: {
    reference: 'ORD-7K3M9QX2TV',
    status: 'PENDING',
    expiresAt: new Date('2026-12-29T03:15:00.000Z'),
    customerEmail: 'ana@example.com',
  },
  reference: 'TRX-B4N8WZ6HRC',
  status: 'PENDING',
  amountInCents: 93080000,
  currency: 'COP',
  installments: 3,
  submittedAt: new Date('2026-12-29T03:00:00.000Z'),
});

describe('PayTransactionUseCase', () => {
  const payments = {
    find: jest.fn(),
    findWithoutResult: jest.fn(),
    retry: jest.fn(),
    send: jest.fn(),
    saveResult: jest.fn(),
  };
  const gateway = {
    charge: jest.fn(),
    findById: jest.fn(),
    findByReference: jest.fn(),
    findContracts: jest.fn(),
    findCardEncryptionKey: jest.fn(),
  };
  const useCase = new PayTransactionUseCase(payments, gateway);

  beforeEach(() => {
    jest.resetAllMocks();
    payments.send.mockResolvedValue(ok(SENT));
    payments.saveResult.mockImplementation((payment) =>
      Promise.resolve(payment),
    );
    gateway.charge.mockResolvedValue(
      ok({ id: 'gateway-1', status: 'PENDING', gatewayStatus: 'PENDING' }),
    );
  });

  it('marks the transaction as sent before it charges', async () => {
    await useCase.execute(COMMAND);

    expect(payments.send).toHaveBeenCalledWith(COMMAND, 3, expect.any(Date));
    expect(payments.send.mock.invocationCallOrder[0]).toBeLessThan(
      gateway.charge.mock.invocationCallOrder[0],
    );
  });

  it('charges the stored amount and email with the tokens of the request', async () => {
    await useCase.execute(COMMAND);

    expect(gateway.charge).toHaveBeenCalledTimes(1);
    expect(gateway.charge).toHaveBeenCalledWith({
      reference: 'TRX-B4N8WZ6HRC',
      amountInCents: 93080000,
      currency: 'COP',
      customerEmail: 'ana@example.com',
      installments: 3,
      cardToken: 'example-card-token',
      acceptanceToken: 'example-acceptance',
      personalDataAuthToken: 'example-personal-auth',
    });
  });

  it('stores what the gateway said', async () => {
    const result = await useCase.execute(COMMAND);

    expect(result).toMatchObject({
      value: { status: 'PENDING', gatewayTransactionId: 'gateway-1' },
    });
    expect(payments.saveResult).toHaveBeenCalledWith(
      (result as { value?: Payment }).value,
    );
  });

  it('answers the payment as it was stored', async () => {
    const stored = SENT.withOrderStatus('PAID');
    payments.saveResult.mockResolvedValue(stored);

    await expect(useCase.execute(COMMAND)).resolves.toEqual(ok(stored));
  });

  it('does not charge when the transaction cannot be sent', async () => {
    const error = new PaymentAlreadySentError();
    payments.send.mockResolvedValue(err(error));

    await expect(useCase.execute(COMMAND)).resolves.toEqual(err(error));
    expect(gateway.charge).not.toHaveBeenCalled();
  });

  it('stores no result when the gateway does not answer', async () => {
    const error = new PaymentGatewayUnavailableError();
    gateway.charge.mockResolvedValue(err(error));

    await expect(useCase.execute(COMMAND)).resolves.toEqual(err(error));
    expect(payments.saveResult).not.toHaveBeenCalled();
  });
});
