import { Logger } from '@nestjs/common';
import { type DataSource, IsNull, Not, QueryFailedError } from 'typeorm';
import { StockEntity } from '../../../products/infrastructure/persistence/stock.entity';
import type { OrderStatus } from '../../domain/order-status';
import { Payment } from '../../domain/payment';
import { DeliveryEntity } from './delivery.entity';
import { OrderItemEntity } from './order-item.entity';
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
  idempotencyKey: 'purchase-key',
  status: 'PENDING',
  expiresAt: new Date('2026-12-29T03:15:00.000Z'),
  customerEmail: 'ana@example.com',
  totalInCents: 93080000,
  currency: 'COP',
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
    existsBy: jest.fn(),
    insert: jest.fn(),
    update: jest.fn(),
    createQueryBuilder: jest.fn(),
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

  describe('retry', () => {
    const RETRY = {
      orderReference: KEY.orderReference,
      transactionReference: 'TRX-9XQ2MCD7KE',
      idempotencyKey: 'retry-key',
    };

    beforeEach(() => {
      manager.findOne.mockResolvedValue(ORDER);
      manager.findOneBy.mockResolvedValue(null);
      manager.existsBy.mockResolvedValue(false);
    });

    it('adds a pending transaction for the total of the locked order', async () => {
      const result = await repository.retry(RETRY, NOW);

      expect(result).toMatchObject({
        value: { reference: 'TRX-9XQ2MCD7KE', status: 'PENDING' },
      });
      expect(manager.findOne).toHaveBeenCalledWith(OrderEntity, {
        where: { reference: KEY.orderReference },
        lock: { mode: 'pessimistic_write' },
      });
      expect(manager.existsBy).toHaveBeenCalledWith(TransactionEntity, {
        orderId: 'order-1',
        status: 'PENDING',
      });
      expect(manager.insert).toHaveBeenCalledTimes(1);
      expect(manager.insert).toHaveBeenCalledWith(TransactionEntity, {
        orderId: 'order-1',
        reference: 'TRX-9XQ2MCD7KE',
        idempotencyKey: 'retry-key',
        status: 'PENDING',
        amountInCents: 93080000,
        currency: 'COP',
      });
      expect(manager.update).not.toHaveBeenCalled();
    });

    it('answers the stored transaction to a repeated key, even when the order is closed', async () => {
      manager.findOne.mockResolvedValue(
        Object.assign(new OrderEntity(), ORDER, { status: 'EXPIRED' }),
      );
      manager.findOneBy.mockResolvedValue(
        Object.assign(new TransactionEntity(), TRANSACTION, {
          status: 'DECLINED',
        }),
      );

      const result = await repository.retry(RETRY, NOW);

      expect(result).toMatchObject({
        value: {
          reference: KEY.transactionReference,
          status: 'DECLINED',
          orderStatus: 'EXPIRED',
        },
      });
      expect(manager.findOneBy).toHaveBeenCalledWith(TransactionEntity, {
        idempotencyKey: 'retry-key',
      });
      expect(manager.insert).not.toHaveBeenCalled();
    });

    it.each([
      [
        'of another order',
        Object.assign(new TransactionEntity(), TRANSACTION, {
          orderId: 'order-2',
        }),
        'retry-key',
      ],
      ['of the purchase', TRANSACTION, 'purchase-key'],
    ])('rejects the key %s', async (_case, stored, idempotencyKey) => {
      manager.findOneBy.mockResolvedValue(stored);

      const result = await repository.retry({ ...RETRY, idempotencyKey }, NOW);

      expect(result).toMatchObject({
        error: { code: 'ORDER.IDEMPOTENCY_KEY_REUSED' },
      });
      expect(manager.insert).not.toHaveBeenCalled();
    });

    it('adds nothing while the order has a pending transaction', async () => {
      manager.existsBy.mockResolvedValue(true);

      await expect(repository.retry(RETRY, NOW)).resolves.toMatchObject({
        error: { code: 'PAYMENT.IN_PROGRESS' },
      });
      expect(manager.insert).not.toHaveBeenCalled();
    });

    it('rejects a key that another order stores at the same time', async () => {
      manager.insert.mockRejectedValue(
        new QueryFailedError(
          'INSERT',
          [],
          Object.assign(new Error('duplicate key'), {
            constraint: 'uq_transactions_idempotency_key',
          }),
        ),
      );

      await expect(repository.retry(RETRY, NOW)).resolves.toMatchObject({
        error: { code: 'ORDER.IDEMPOTENCY_KEY_REUSED' },
      });
    });

    it('throws any other error', async () => {
      const error = new Error('connection lost');
      manager.insert.mockRejectedValue(error);

      await expect(repository.retry(RETRY, NOW)).rejects.toBe(error);
    });

    it('throws when the order does not exist', async () => {
      manager.findOne.mockResolvedValue(null);

      await expect(repository.retry(RETRY, NOW)).rejects.toThrow(
        'Order ORD-7K3M9QX2TV does not exist',
      );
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
    const query = {
      update: jest.fn(),
      set: jest.fn(),
      where: jest.fn(),
      setParameter: jest.fn(),
      execute: jest.fn(),
    };
    const pending = new Payment({
      order: ORDER,
      reference: KEY.transactionReference,
      status: 'PENDING',
      amountInCents: 93080000,
      currency: 'COP',
    });
    const approved = pending.update(
      {
        id: 'gateway-1',
        status: 'APPROVED',
        gatewayStatus: 'APPROVED',
        statusMessage: 'Aprobada',
        cardBrand: 'VISA',
        cardLastFour: '4242',
      },
      NOW,
    );
    let logged: jest.SpyInstance;

    beforeEach(() => {
      logged = jest.spyOn(Logger.prototype, 'error').mockReturnValue();
      manager.findOne.mockResolvedValue(ORDER);
      manager.findOneBy.mockResolvedValue(TRANSACTION);
      manager.find.mockResolvedValue([
        { variantId: 'variant-1', quantity: 1 },
        { variantId: 'variant-2', quantity: 2 },
      ]);
      manager.createQueryBuilder.mockReturnValue(query);
      query.update.mockReturnValue(query);
      query.set.mockReturnValue(query);
      query.where.mockReturnValue(query);
      query.setParameter.mockReturnValue(query);
      query.execute.mockResolvedValue({ affected: 1 });
    });

    function orderIs(status: OrderStatus): void {
      manager.findOne.mockResolvedValue(
        Object.assign(new OrderEntity(), ORDER, { status }),
      );
    }

    it('locks the order and stores the result', async () => {
      await repository.saveResult(approved);

      expect(manager.findOne).toHaveBeenCalledWith(OrderEntity, {
        where: { reference: KEY.orderReference },
        lock: { mode: 'pessimistic_write' },
      });
      expect(manager.update).toHaveBeenCalledWith(
        TransactionEntity,
        { reference: KEY.transactionReference },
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
    });

    it('closes the order of an approved payment', async () => {
      await expect(repository.saveResult(approved)).resolves.toMatchObject({
        status: 'APPROVED',
        orderStatus: 'PAID',
      });

      expect(manager.update).toHaveBeenCalledWith(
        OrderEntity,
        { id: 'order-1' },
        { status: 'PAID', updatedAt: expect.any(Function) },
      );
      expect(manager.update).toHaveBeenCalledWith(
        DeliveryEntity,
        { orderId: 'order-1' },
        {
          status: 'ASSIGNED',
          assignedAt: NOW,
          updatedAt: expect.any(Function),
        },
      );
      expect(
        manager.update.mock.calls.map(([, , { updatedAt }]) => updatedAt()),
      ).toEqual(['now()', 'now()', 'now()']);
      expect(logged).not.toHaveBeenCalled();
    });

    it('takes the units of each size out of the stock and of the reservation', async () => {
      await repository.saveResult(approved);

      expect(manager.find).toHaveBeenCalledWith(OrderItemEntity, {
        where: { orderId: 'order-1' },
        order: { variantId: 'ASC' },
      });
      expect(query.update).toHaveBeenCalledWith(StockEntity);
      expect(query.where.mock.calls.map(([, values]) => values)).toEqual([
        { variantId: 'variant-1' },
        { variantId: 'variant-2' },
      ]);
      expect(query.setParameter.mock.calls).toEqual([
        ['units', 1],
        ['units', 2],
      ]);

      const [[values]] = query.set.mock.calls;

      expect(values.quantity()).toBe('quantity - :units');
      expect(values.reservedQuantity()).toBe('reserved_quantity - :units');
      expect(values.updatedAt()).toBe('now()');
    });

    it('fails when a size has no stock', async () => {
      query.execute.mockResolvedValue({ affected: 0 });

      await expect(repository.saveResult(approved)).rejects.toThrow(
        'Variant variant-1 has no stock',
      );
    });

    it.each<OrderStatus>(['EXPIRED', 'CANCELLED', 'PAID'])(
      'stores and reports a payment approved with the order %s, and moves nothing',
      async (status) => {
        orderIs(status);

        await expect(repository.saveResult(approved)).resolves.toMatchObject({
          status: 'APPROVED',
          orderStatus: status,
        });

        expect(manager.update).toHaveBeenCalledTimes(1);
        expect(manager.createQueryBuilder).not.toHaveBeenCalled();
        expect(logged).toHaveBeenCalledWith(
          `Payment TRX-B4N8WZ6HRC was approved but its order ORD-7K3M9QX2TV is ${status}: it needs a refund`,
        );
      },
    );

    it('changes only the transaction without an approval', async () => {
      await expect(repository.saveResult(pending)).resolves.toMatchObject({
        status: 'PENDING',
        orderStatus: 'PENDING',
      });

      expect(manager.update).toHaveBeenCalledTimes(1);
      expect(manager.update.mock.calls[0][2]).toMatchObject({
        cardBrand: null,
        cardLastFour: null,
        gatewayTransactionId: null,
        gatewayStatus: null,
        gatewayStatusMessage: null,
        finalizedAt: null,
      });
      expect(manager.createQueryBuilder).not.toHaveBeenCalled();
      expect(logged).not.toHaveBeenCalled();
    });

    it('answers the stored payment and writes nothing when it has a result', async () => {
      orderIs('PAID');
      manager.findOneBy.mockResolvedValue(
        Object.assign(new TransactionEntity(), TRANSACTION, FINAL, {
          status: 'APPROVED',
        }),
      );

      await expect(
        repository.saveResult(pending.failAsNotFound(NOW)),
      ).resolves.toMatchObject({ status: 'APPROVED', orderStatus: 'PAID' });

      expect(manager.update).not.toHaveBeenCalled();
      expect(manager.createQueryBuilder).not.toHaveBeenCalled();
    });

    it('fails when the transaction does not exist', async () => {
      manager.findOneBy.mockResolvedValue(null);

      await expect(repository.saveResult(approved)).rejects.toThrow(
        'Transaction TRX-B4N8WZ6HRC does not exist',
      );
    });
  });
});
