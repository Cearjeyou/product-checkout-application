import {
  DataSource,
  IsNull,
  Not,
  QueryFailedError,
  SelectQueryBuilder,
} from 'typeorm';
import { StockEntity } from '../../../products/infrastructure/persistence/stock.entity';
import { Customer } from '../../domain/customer';
import { CustomerDocument } from '../../domain/customer-document';
import { Delivery } from '../../domain/delivery';
import { DuplicateOrderError } from '../../domain/errors/duplicate-order.error';
import { IdempotencyKeyReusedError } from '../../domain/errors/idempotency-key-reused.error';
import { InsufficientStockError } from '../../domain/errors/insufficient-stock.error';
import { Order } from '../../domain/order';
import { OrderItem } from '../../domain/order-item';
import type { OrderStatus } from '../../domain/order-status';
import { CustomerEntity } from './customer.entity';
import { DeliveryEntity } from './delivery.entity';
import { OrderItemEntity } from './order-item.entity';
import { OrderEntity } from './order.entity';
import { TransactionEntity } from './transaction.entity';
import { TypeOrmOrderRepository } from './typeorm-order.repository';

const PERSON = {
  document: new CustomerDocument({ type: 'CC', number: '1020304050' }),
  firstName: 'Ana',
  lastName: 'Pérez',
  email: 'ana@example.com',
  phone: '+573001234567',
};
const COMPANY = {
  document: new CustomerDocument({
    type: 'NIT',
    number: '800197268',
    verificationDigit: '4',
  }),
  businessName: 'Zapatos del Norte S.A.S.',
  email: 'compras@example.com',
  phone: '+573001234567',
};

function item(variantId: string, size: string, quantity: number) {
  return new OrderItem({
    variantId,
    productName: 'Tenis Nube Running',
    sku: `TEN-001-${size}`,
    size,
    quantity,
    unitPriceInCents: 45990000,
  });
}

function orderOf(customer = new Customer(PERSON)): Order {
  return new Order({
    reference: 'ORD-7K3M9QX2TV',
    idempotencyKey: 'key-1',
    status: 'PENDING',
    customer,
    delivery: Delivery.to(customer, {
      cityId: 'city-1',
      addressLine: 'Calle 10 # 20-30',
      additionalDetails: 'Apto 301',
    }),
    items: [
      item('variant-b', '41', 1),
      item('variant-a', '40', 2),
      item('variant-c', '42', 3),
    ],
    subtotalInCents: 137970000,
    baseFeeInCents: 300000,
    deliveryFeeInCents: 800000,
    totalInCents: 139070000,
    currency: 'COP',
    termsAcceptedAt: new Date('2026-12-29T03:00:00.000Z'),
    expiresAt: new Date('2026-12-29T03:15:00.000Z'),
    transaction: {
      reference: 'TRX-B4N8WZ6HRC',
      status: 'PENDING',
      amountInCents: 139070000,
    },
  });
}

function queryError(constraint: string) {
  return new QueryFailedError(
    'INSERT',
    [],
    Object.assign(new Error('duplicate key'), { code: '23505', constraint }),
  );
}

describe('TypeOrmOrderRepository', () => {
  const insert = jest.fn();
  const upsert = jest.fn();
  const reserve = jest.fn();
  const findOneBy = jest.fn();
  const findOneByOrFail = jest.fn();
  const findBy = jest.fn();
  const manager = {
    insert,
    upsert,
    findOneBy,
    findOneByOrFail,
    findBy,
    createQueryBuilder: () => ({
      update: (table: unknown) => ({
        set: (values: Record<string, () => string>) => ({
          where: (byVariant: string, variant: object) => ({
            andWhere: (enough: string, units: object) => ({
              execute: () =>
                reserve({
                  table,
                  reservedQuantity: values.reservedQuantity(),
                  updatedAt: values.updatedAt(),
                  where: [byVariant, enough],
                  ...variant,
                  ...units,
                }),
            }),
          }),
        }),
      }),
    }),
  };
  const repository = new TypeOrmOrderRepository({
    manager,
    transaction: (work: (entityManager: unknown) => Promise<void>) =>
      work(manager),
  } as unknown as DataSource);

  beforeEach(() => {
    jest.resetAllMocks();
    upsert.mockResolvedValue({ identifiers: [{ id: 'customer-1' }] });
    insert.mockResolvedValue({ identifiers: [{ id: 'order-1' }] });
    reserve.mockResolvedValue({ affected: 1 });
  });

  describe('create', () => {
    it('returns the order and writes its rows', async () => {
      const order = orderOf();

      const result = await repository.create(order);

      expect(result.isOk() && result.value).toBe(order);
      expect(insert.mock.calls).toEqual([
        [
          OrderEntity,
          {
            reference: 'ORD-7K3M9QX2TV',
            idempotencyKey: 'key-1',
            customerId: 'customer-1',
            customerEmail: 'ana@example.com',
            status: 'PENDING',
            termsAcceptedAt: order.termsAcceptedAt,
            subtotalInCents: 137970000,
            baseFeeInCents: 300000,
            deliveryFeeInCents: 800000,
            totalInCents: 139070000,
            currency: 'COP',
            expiresAt: order.expiresAt,
          },
        ],
        [
          OrderItemEntity,
          order.items.map((orderItem) =>
            Object.assign({ orderId: 'order-1' }, orderItem),
          ),
        ],
        [
          DeliveryEntity,
          {
            orderId: 'order-1',
            cityId: 'city-1',
            recipientName: 'Ana Pérez',
            recipientPhone: '+573001234567',
            addressLine: 'Calle 10 # 20-30',
            additionalDetails: 'Apto 301',
            status: 'PENDING',
          },
        ],
        [
          TransactionEntity,
          {
            orderId: 'order-1',
            reference: 'TRX-B4N8WZ6HRC',
            idempotencyKey: 'key-1',
            status: 'PENDING',
            amountInCents: 139070000,
            currency: 'COP',
          },
        ],
      ]);
    });

    it.each([
      [
        new Customer(PERSON),
        {
          documentType: 'CC',
          documentNumber: '1020304050',
          verificationDigit: null,
          firstName: 'Ana',
          lastName: 'Pérez',
          businessName: null,
          email: 'ana@example.com',
          phone: '+573001234567',
        },
      ],
      [
        new Customer(COMPANY),
        {
          documentType: 'NIT',
          documentNumber: '800197268',
          verificationDigit: '4',
          firstName: null,
          lastName: null,
          businessName: 'Zapatos del Norte S.A.S.',
          email: 'compras@example.com',
          phone: '+573001234567',
        },
      ],
    ])('saves the customer by its document %#', async (customer, row) => {
      await repository.create(orderOf(customer));

      const [table, values, options] = upsert.mock.calls[0];

      expect(table).toBe(CustomerEntity);
      expect(values).toMatchObject(row);
      expect(values.updatedAt()).toBe('now()');
      expect(options).toEqual({
        conflictPaths: ['documentType', 'documentNumber'],
      });
    });

    it('reserves the units after writing the order, always in the order of the variant id', async () => {
      await repository.create(orderOf());

      const reservation = {
        table: StockEntity,
        reservedQuantity: 'reserved_quantity + :quantity',
        updatedAt: 'now()',
        where: [
          'product_variant_id = :variantId',
          'quantity - reserved_quantity >= :quantity',
        ],
      };

      expect(reserve.mock.calls).toEqual([
        [{ ...reservation, variantId: 'variant-a', quantity: 2 }],
        [{ ...reservation, variantId: 'variant-b', quantity: 1 }],
        [{ ...reservation, variantId: 'variant-c', quantity: 3 }],
      ]);
      expect(insert.mock.invocationCallOrder.at(-1)).toBeLessThan(
        reserve.mock.invocationCallOrder[0],
      );
    });

    it('fails when a variant does not have enough units', async () => {
      reserve.mockResolvedValue({ affected: 0 });

      const result = await repository.create(orderOf());

      expect(result.isErr() && result.error).toEqual(
        new InsufficientStockError('Tenis Nube Running', '40'),
      );
      expect(reserve).toHaveBeenCalledTimes(1);
    });

    it('fails when there is already an order with the same idempotency key', async () => {
      insert.mockRejectedValue(queryError('uq_orders_idempotency_key'));

      const result = await repository.create(orderOf());

      expect(result.isErr() && result.error).toBeInstanceOf(
        DuplicateOrderError,
      );
    });

    it('rejects a key that belongs to a payment of another order', async () => {
      insert.mockRejectedValue(queryError('uq_transactions_idempotency_key'));

      const result = await repository.create(orderOf());

      expect(result.isErr() && result.error).toBeInstanceOf(
        IdempotencyKeyReusedError,
      );
    });

    it.each([queryError('uq_orders_reference'), new Error('connection lost')])(
      'throws any other error: %s',
      async (error) => {
        insert.mockRejectedValue(error);

        await expect(repository.create(orderOf())).rejects.toBe(error);
      },
    );
  });

  describe('findByIdempotencyKey', () => {
    it('returns nothing when there is no order with that key', async () => {
      findOneBy.mockResolvedValue(null);

      await expect(
        repository.findByIdempotencyKey('key-1'),
      ).resolves.toBeUndefined();
      expect(findOneBy).toHaveBeenCalledWith(OrderEntity, {
        idempotencyKey: 'key-1',
      });
    });

    it('returns the order with the transaction created with it', async () => {
      findOneBy.mockResolvedValue({
        id: 'order-1',
        customerId: 'customer-1',
        reference: 'ORD-7K3M9QX2TV',
      });
      findOneByOrFail.mockImplementation((table) =>
        Promise.resolve(
          table === TransactionEntity ? { reference: 'TRX-B4N8WZ6HRC' } : {},
        ),
      );
      findBy.mockResolvedValue([{ variantId: 'variant-a' }]);

      const order = await repository.findByIdempotencyKey('key-1');

      expect(order).toMatchObject({
        reference: 'ORD-7K3M9QX2TV',
        items: [{ variantId: 'variant-a' }],
        transaction: { reference: 'TRX-B4N8WZ6HRC' },
      });
      expect(findBy).toHaveBeenCalledWith(OrderItemEntity, {
        orderId: 'order-1',
      });
      expect(findOneByOrFail.mock.calls).toEqual([
        [CustomerEntity, { id: 'customer-1' }],
        [DeliveryEntity, { orderId: 'order-1' }],
        [TransactionEntity, { orderId: 'order-1', idempotencyKey: 'key-1' }],
      ]);
    });
  });

  describe('cancel and expire', () => {
    const NOW = new Date('2026-12-29T03:00:00.000Z');
    const query = {
      update: jest.fn(),
      set: jest.fn(),
      where: jest.fn(),
      setParameter: jest.fn(),
      execute: jest.fn(),
    };
    const closing = {
      findOne: jest.fn(),
      existsBy: jest.fn(),
      find: jest.fn(),
      update: jest.fn(),
      createQueryBuilder: () => query,
    };
    const closingRepository = new TypeOrmOrderRepository({
      transaction: (work: (entityManager: unknown) => unknown) => work(closing),
    } as unknown as DataSource);

    function orderIs(status: OrderStatus): void {
      closing.findOne.mockResolvedValue({
        id: 'order-1',
        status,
        expiresAt: NOW,
      });
    }

    beforeEach(() => {
      orderIs('PENDING');
      closing.existsBy.mockResolvedValue(false);
      closing.find.mockResolvedValue([
        { variantId: 'variant-a', quantity: 2 },
        { variantId: 'variant-b', quantity: 1 },
      ]);
      query.update.mockReturnValue(query);
      query.set.mockReturnValue(query);
      query.where.mockReturnValue(query);
      query.setParameter.mockReturnValue(query);
      query.execute.mockResolvedValue({ affected: 1 });
    });

    it('locks the order and closes it with its delivery and its transaction', async () => {
      const result = await closingRepository.cancel('ORD-7K3M9QX2TV', NOW);

      expect(result).toMatchObject({
        value: { reference: 'ORD-7K3M9QX2TV', status: 'CANCELLED' },
      });
      expect(closing.findOne).toHaveBeenCalledWith(OrderEntity, {
        where: { reference: 'ORD-7K3M9QX2TV' },
        lock: { mode: 'pessimistic_write' },
      });
      expect(closing.existsBy).toHaveBeenCalledWith(TransactionEntity, {
        orderId: 'order-1',
        status: 'PENDING',
        submittedAt: Not(IsNull()),
      });
      expect(closing.update.mock.calls).toEqual([
        [
          OrderEntity,
          { id: 'order-1' },
          { status: 'CANCELLED', updatedAt: expect.any(Function) },
        ],
        [
          DeliveryEntity,
          { orderId: 'order-1' },
          { status: 'CANCELLED', updatedAt: expect.any(Function) },
        ],
        [
          TransactionEntity,
          { orderId: 'order-1', status: 'PENDING' },
          {
            status: 'CANCELLED',
            finalizedAt: NOW,
            updatedAt: expect.any(Function),
          },
        ],
      ]);

      for (const [, , { updatedAt }] of closing.update.mock.calls) {
        expect(updatedAt()).toBe('now()');
      }
    });

    it('releases the units of each size, in the order of the variant id', async () => {
      await closingRepository.cancel('ORD-7K3M9QX2TV', NOW);

      expect(closing.find).toHaveBeenCalledWith(OrderItemEntity, {
        where: { orderId: 'order-1' },
        order: { variantId: 'ASC' },
      });
      expect(query.update).toHaveBeenCalledWith(StockEntity);
      expect(query.where.mock.calls).toEqual([
        ['product_variant_id = :variantId', { variantId: 'variant-a' }],
        ['product_variant_id = :variantId', { variantId: 'variant-b' }],
      ]);
      expect(query.setParameter.mock.calls).toEqual([
        ['units', 2],
        ['units', 1],
      ]);

      const [[values]] = query.set.mock.calls;

      expect(Object.keys(values)).toEqual(['reservedQuantity', 'updatedAt']);
      expect(values.reservedQuantity()).toBe('reserved_quantity - :units');
      expect(values.updatedAt()).toBe('now()');
    });

    it('writes nothing when the order was already cancelled', async () => {
      orderIs('CANCELLED');

      await expect(
        closingRepository.cancel('ORD-7K3M9QX2TV', NOW),
      ).resolves.toMatchObject({ value: { status: 'CANCELLED' } });
      expect(closing.update).not.toHaveBeenCalled();
      expect(query.execute).not.toHaveBeenCalled();
    });

    it('writes nothing when the order cannot be cancelled', async () => {
      closing.existsBy.mockResolvedValue(true);

      await expect(
        closingRepository.cancel('ORD-7K3M9QX2TV', NOW),
      ).resolves.toMatchObject({ error: { code: 'PAYMENT.IN_PROGRESS' } });
      expect(closing.update).not.toHaveBeenCalled();
    });

    it('closes an expired order in the same way', async () => {
      await closingRepository.expire('ORD-7K3M9QX2TV', NOW);

      expect(
        closing.update.mock.calls.map(([table, , { status }]) => [
          table,
          status,
        ]),
      ).toEqual([
        [OrderEntity, 'EXPIRED'],
        [DeliveryEntity, 'CANCELLED'],
        [TransactionEntity, 'CANCELLED'],
      ]);
      expect(query.execute).toHaveBeenCalledTimes(2);
    });

    it('writes nothing when the order cannot expire', async () => {
      orderIs('PAID');

      await closingRepository.expire('ORD-7K3M9QX2TV', NOW);

      expect(closing.update).not.toHaveBeenCalled();
      expect(query.execute).not.toHaveBeenCalled();
    });

    it('fails when the order does not exist', async () => {
      closing.findOne.mockResolvedValue(null);

      await expect(
        closingRepository.cancel('ORD-7K3M9QX2TV', NOW),
      ).rejects.toThrow('Order ORD-7K3M9QX2TV does not exist');
    });

    it('fails when a variant has no stock', async () => {
      query.execute.mockResolvedValue({ affected: 0 });

      await expect(
        closingRepository.cancel('ORD-7K3M9QX2TV', NOW),
      ).rejects.toThrow('Variant variant-a has no stock');
    });
  });

  it('finds the pending orders past their time limit, oldest first', async () => {
    const now = new Date('2026-12-29T03:15:00.000Z');
    const getMany = jest
      .spyOn(SelectQueryBuilder.prototype, 'getMany')
      .mockResolvedValue([{ reference: 'ORD-A' }, { reference: 'ORD-B' }]);
    const dataSource = new DataSource({
      type: 'postgres',
      entities: [OrderEntity, TransactionEntity],
    });
    await dataSource['buildMetadatas']();

    await expect(
      new TypeOrmOrderRepository(dataSource).findExpired(50, now),
    ).resolves.toEqual(['ORD-A', 'ORD-B']);

    const [builder] = getMany.mock
      .contexts as SelectQueryBuilder<OrderEntity>[];
    const [sql, parameters] = builder.getQueryAndParameters();

    expect(parameters).toEqual(['PENDING', now, 'PENDING']);
    expect(sql).toContain('NOT EXISTS');
    expect(sql).toMatch(/ORDER BY "placed"."expires_at" ASC LIMIT 50$/);
    getMany.mockRestore();
  });
});
