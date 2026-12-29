import { type DataSource, IsNull, Not } from 'typeorm';
import { Payment } from '../../domain/payment';
import { OrderEntity } from './order.entity';
import { TransactionEntity } from './transaction.entity';
import { TypeOrmPaymentRepository } from './typeorm-payment.repository';

const NOW = new Date('2026-12-29T03:00:00.000Z');
const KEY = {
  orderReference: 'ORD-7K3M9QX2TV',
  transactionReference: 'TRX-B4N8WZ6HRC',
};

const ORDER = Object.assign(new OrderEntity(), {
  id: 'order-1',
  reference: KEY.orderReference,
  status: 'PENDING',
  expiresAt: new Date('2026-12-29T03:15:00.000Z'),
  customerEmail: 'ana@example.com',
});

const TRANSACTION = Object.assign(new TransactionEntity(), {
  id: 'transaction-1',
  orderId: 'order-1',
  order: ORDER,
  reference: KEY.transactionReference,
  status: 'PENDING',
  amountInCents: 93080000,
  currency: 'COP',
  installments: null,
  cardBrand: null,
  cardLastFour: null,
  submittedAt: null,
  gatewayTransactionId: null,
  gatewayStatus: null,
  gatewayStatusMessage: null,
  finalizedAt: null,
});

const FINAL = {
  installments: 3,
  cardBrand: 'VISA',
  cardLastFour: '4242',
  submittedAt: NOW,
  gatewayTransactionId: 'gateway-1',
  gatewayStatus: 'APPROVED',
  gatewayStatusMessage: 'Aprobada',
  finalizedAt: NOW,
};

describe('TypeOrmPaymentRepository', () => {
  const manager = {
    find: jest.fn(),
    findOne: jest.fn(),
    findOneBy: jest.fn(),
    update: jest.fn(),
  };
  const repository = new TypeOrmPaymentRepository({
    manager,
    transaction: (run: (inside: typeof manager) => unknown) => run(manager),
  } as unknown as DataSource);

  beforeEach(() => {
    jest.resetAllMocks();
    manager.update.mockResolvedValue({ affected: 1 });
  });

  describe('find', () => {
    it('answers the transaction of the order', async () => {
      manager.findOne.mockResolvedValue(
        Object.assign(new TransactionEntity(), TRANSACTION, FINAL),
      );

      const payment = await repository.find(KEY);

      expect(payment).toBeInstanceOf(Payment);
      expect(payment).toMatchObject({
        ...FINAL,
        reference: KEY.transactionReference,
        customerEmail: 'ana@example.com',
      });
      expect(manager.findOne).toHaveBeenCalledWith(TransactionEntity, {
        where: {
          reference: KEY.transactionReference,
          order: { reference: KEY.orderReference },
        },
        relations: { order: true },
      });
    });

    it('answers nothing when it does not exist', async () => {
      manager.findOne.mockResolvedValue(null);

      await expect(repository.find(KEY)).resolves.toBeUndefined();
    });
  });

  it('finds the payments that were sent and have no result, oldest first', async () => {
    manager.find.mockResolvedValue([TRANSACTION]);

    await expect(repository.findWithoutResult(50)).resolves.toMatchObject([
      { reference: KEY.transactionReference, submittedAt: undefined },
    ]);
    expect(manager.find).toHaveBeenCalledWith(TransactionEntity, {
      where: { status: 'PENDING', submittedAt: Not(IsNull()) },
      relations: { order: true },
      order: { submittedAt: 'ASC' },
      take: 50,
    });
  });

  describe('send', () => {
    beforeEach(() => {
      manager.findOne.mockResolvedValue(ORDER);
      manager.findOneBy.mockResolvedValue(TRANSACTION);
    });

    it('locks the order and marks the transaction', async () => {
      await expect(repository.send(KEY, 3, NOW)).resolves.toMatchObject({
        value: { installments: 3, submittedAt: NOW },
      });

      expect(manager.findOne).toHaveBeenCalledWith(OrderEntity, {
        where: { reference: KEY.orderReference },
        lock: { mode: 'pessimistic_write' },
      });
      expect(manager.update).toHaveBeenCalledWith(
        TransactionEntity,
        {
          reference: KEY.transactionReference,
          status: 'PENDING',
          submittedAt: IsNull(),
        },
        {
          installments: 3,
          submittedAt: NOW,
          updatedAt: expect.any(Function),
        },
      );
      expect(manager.update.mock.calls[0][2].updatedAt()).toBe('now()');
    });

    it.each([
      ['order', () => manager.findOne.mockResolvedValue(null)],
      ['transaction', () => manager.findOneBy.mockResolvedValue(null)],
    ])('fails when the %s does not exist', async (_case, arrange) => {
      arrange();

      await expect(repository.send(KEY, 3, NOW)).resolves.toMatchObject({
        error: { code: 'PAYMENT.TRANSACTION_NOT_FOUND' },
      });
      expect(manager.update).not.toHaveBeenCalled();
    });

    it('writes nothing when the payment cannot be sent', async () => {
      manager.findOneBy.mockResolvedValue(
        Object.assign(new TransactionEntity(), TRANSACTION, {
          submittedAt: NOW,
        }),
      );

      await expect(repository.send(KEY, 3, NOW)).resolves.toMatchObject({
        error: { code: 'PAYMENT.ALREADY_SENT' },
      });
      expect(manager.update).not.toHaveBeenCalled();
    });

    it('fails when another request marked it first', async () => {
      manager.update.mockResolvedValue({ affected: 0 });

      await expect(repository.send(KEY, 3, NOW)).resolves.toMatchObject({
        error: { code: 'PAYMENT.ALREADY_SENT' },
      });
    });
  });

  describe('saveResult', () => {
    const payment = new Payment({
      order: ORDER,
      reference: KEY.transactionReference,
      status: 'PENDING',
      amountInCents: 93080000,
      currency: 'COP',
    });

    it('changes only a transaction without a result', async () => {
      await repository.saveResult(
        payment.update(
          {
            id: 'gateway-1',
            status: 'APPROVED',
            gatewayStatus: 'APPROVED',
            statusMessage: 'Aprobada',
            cardBrand: 'VISA',
            cardLastFour: '4242',
          },
          NOW,
        ),
      );

      expect(manager.update).toHaveBeenCalledWith(
        TransactionEntity,
        { reference: KEY.transactionReference, status: 'PENDING' },
        {
          status: 'APPROVED',
          cardBrand: 'VISA',
          cardLastFour: '4242',
          gatewayTransactionId: 'gateway-1',
          gatewayStatus: 'APPROVED',
          gatewayStatusMessage: 'Aprobada',
          finalizedAt: NOW,
          updatedAt: expect.any(Function),
        },
      );
      expect(manager.update.mock.calls[0][2].updatedAt()).toBe('now()');
    });

    it('leaves empty what the result does not carry', async () => {
      await repository.saveResult(payment);

      expect(manager.update.mock.calls[0][2]).toMatchObject({
        cardBrand: null,
        cardLastFour: null,
        gatewayTransactionId: null,
        gatewayStatus: null,
        gatewayStatusMessage: null,
        finalizedAt: null,
      });
    });
  });
});
