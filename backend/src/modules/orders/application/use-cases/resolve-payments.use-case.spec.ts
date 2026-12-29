import { err, ok } from '../../../../shared/domain/result';
import { PaymentGatewayUnavailableError } from '../../domain/errors/payment-gateway-unavailable.error';
import { Payment, type PaymentProps } from '../../domain/payment';
import { ResolvePaymentsUseCase } from './resolve-payments.use-case';

const APPROVED = {
  id: 'gateway-1',
  status: 'APPROVED',
  gatewayStatus: 'APPROVED',
};

function secondsAgo(seconds: number): Date {
  return new Date(Date.now() - seconds * 1000);
}

function paymentWith(changes: Partial<PaymentProps> = {}): Payment {
  return new Payment({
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
    ...changes,
  });
}

describe('ResolvePaymentsUseCase', () => {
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
  const useCase = new ResolvePaymentsUseCase(payments, gateway);

  beforeEach(() => {
    jest.resetAllMocks();
  });

  afterEach(() => {
    expect(gateway.charge).not.toHaveBeenCalled();
  });

  it('stores the result of a payment the gateway created', async () => {
    payments.findWithoutResult.mockResolvedValue([
      paymentWith({
        submittedAt: secondsAgo(5),
        gatewayTransactionId: 'gateway-1',
      }),
    ]);
    gateway.findById.mockResolvedValue(ok(APPROVED));

    await useCase.execute();

    expect(gateway.findById).toHaveBeenCalledWith('gateway-1');
    expect(payments.saveResult).toHaveBeenCalledTimes(1);
    expect(payments.saveResult.mock.calls[0][0]).toMatchObject({
      status: 'APPROVED',
      finalizedAt: expect.any(Date),
    });
  });

  it('stores nothing while the payment is still pending', async () => {
    payments.findWithoutResult.mockResolvedValue([
      paymentWith({
        submittedAt: secondsAgo(5),
        gatewayTransactionId: 'gateway-1',
      }),
    ]);
    gateway.findById.mockResolvedValue(ok({ ...APPROVED, status: 'PENDING' }));

    await useCase.execute();

    expect(payments.saveResult).not.toHaveBeenCalled();
  });

  it('waits for a payment that is being sent', async () => {
    payments.findWithoutResult.mockResolvedValue([
      paymentWith({ submittedAt: secondsAgo(5) }),
    ]);

    await useCase.execute();

    expect(gateway.findById).not.toHaveBeenCalled();
    expect(gateway.findByReference).not.toHaveBeenCalled();
  });

  describe('a payment without an answer', () => {
    it('is found by its number', async () => {
      payments.findWithoutResult.mockResolvedValue([
        paymentWith({ submittedAt: secondsAgo(40) }),
      ]);
      gateway.findByReference.mockResolvedValue(ok(APPROVED));

      await useCase.execute();

      expect(gateway.findByReference).toHaveBeenCalledWith('TRX-B4N8WZ6HRC');
      expect(payments.saveResult.mock.calls[0][0]).toMatchObject({
        status: 'APPROVED',
        gatewayTransactionId: 'gateway-1',
      });
    });

    it('stays pending when it does not appear before two minutes', async () => {
      payments.findWithoutResult.mockResolvedValue([
        paymentWith({ submittedAt: secondsAgo(60) }),
      ]);
      gateway.findByReference.mockResolvedValue(ok(undefined));

      await useCase.execute();

      expect(payments.saveResult).not.toHaveBeenCalled();
    });

    it('ends in error when it does not appear after two minutes', async () => {
      payments.findWithoutResult.mockResolvedValue([
        paymentWith({ submittedAt: secondsAgo(121) }),
      ]);
      gateway.findByReference.mockResolvedValue(ok(undefined));

      await useCase.execute();

      expect(payments.saveResult.mock.calls[0][0]).toMatchObject({
        status: 'ERROR',
      });
    });

    it('stays pending while the gateway does not answer, whatever the time', async () => {
      payments.findWithoutResult.mockResolvedValue([
        paymentWith({ submittedAt: secondsAgo(3600) }),
      ]);
      gateway.findByReference.mockResolvedValue(
        err(new PaymentGatewayUnavailableError()),
      );

      await useCase.execute();

      expect(payments.saveResult).not.toHaveBeenCalled();
    });
  });
});
