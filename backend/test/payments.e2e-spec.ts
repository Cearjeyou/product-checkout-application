import { randomUUID } from 'node:crypto';
import { INestApplication, Logger } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { ThrottlerGuard } from '@nestjs/throttler';
import request from 'supertest';
import { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { AppModule } from './../src/app.module';
import { setupApp } from './../src/app.setup';
import { PAYMENT_GATEWAY } from './../src/modules/orders/application/ports/payment-gateway';
import { ExpireOrdersUseCase } from './../src/modules/orders/application/use-cases/expire-orders.use-case';
import { ResolvePaymentsUseCase } from './../src/modules/orders/application/use-cases/resolve-payments.use-case';
import { PaymentGatewayUnavailableError } from './../src/modules/orders/domain/errors/payment-gateway-unavailable.error';
import { ExpireOrdersTask } from './../src/modules/orders/infrastructure/scheduling/expire-orders.task';
import { ResolvePaymentsTask } from './../src/modules/orders/infrastructure/scheduling/resolve-payments.task';
import { err, ok } from './../src/shared/domain/result';

const PENDING = {
  id: 'gateway-1',
  status: 'PENDING',
  gatewayStatus: 'PENDING',
  cardBrand: 'VISA',
  cardLastFour: '4242',
};

const BODY = {
  cardToken: 'example-card-token',
  installments: 3,
  acceptanceToken: 'example-acceptance',
  personalDataAuthToken: 'example-personal-auth',
};

const ONE_UNIT = [{ sku: 'TEN-001-40', quantity: 1 }];
const TWO_SIZES = [
  { sku: 'TEN-001-40', quantity: 1 },
  { sku: 'TEN-001-41', quantity: 2 },
];

interface CreatedOrder {
  reference: string;
  accessToken: string;
  transaction: { reference: string };
}

describe('Payments (e2e)', () => {
  const gateway = {
    charge: jest.fn(),
    findById: jest.fn(),
    findByReference: jest.fn(),
    findContracts: jest.fn(),
    findCardEncryptionKey: jest.fn(),
  };
  let app: INestApplication<App>;
  let database: DataSource;
  let resolvePayments: ResolvePaymentsUseCase;
  let expireOrders: ExpireOrdersUseCase;
  let initialStocks: { id: string; quantity: number }[];

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(ThrottlerGuard)
      .useValue({ canActivate: () => true })
      .overrideProvider(PAYMENT_GATEWAY)
      .useValue(gateway)
      .overrideProvider(ResolvePaymentsTask)
      .useValue({})
      .overrideProvider(ExpireOrdersTask)
      .useValue({})
      .compile();

    app = moduleRef.createNestApplication();
    setupApp(app);
    await app.init();
    database = app.get(DataSource);
    resolvePayments = app.get(ResolvePaymentsUseCase);
    expireOrders = app.get(ExpireOrdersUseCase);
    initialStocks = await database.query('SELECT id, quantity FROM stocks');
  });

  beforeEach(() => {
    jest.resetAllMocks();
    gateway.charge.mockResolvedValue(ok(PENDING));
  });

  afterEach(async () => {
    await database.query(
      'TRUNCATE transactions, deliveries, order_items, orders, customers',
    );
    await database.query(
      `UPDATE stocks SET quantity = initial.quantity, reserved_quantity = 0
         FROM jsonb_to_recordset($1::jsonb) AS initial (id uuid, quantity integer)
        WHERE stocks.id = initial.id`,
      [JSON.stringify(initialStocks)],
    );
  });

  afterAll(async () => {
    await app.close();
  });

  async function requestOrder(lines = ONE_UNIT, key: string = randomUUID()) {
    const variants: { id: string; sku: string }[] = await database.query(
      'SELECT id, sku FROM product_variants WHERE sku = ANY($1)',
      [lines.map(({ sku }) => sku)],
    );
    const [city] = await database.query(
      "SELECT id FROM cities WHERE code = '05001'",
    );

    return request(app.getHttpServer())
      .post('/api/v1/orders')
      .set('Idempotency-Key', key)
      .send({
        items: lines.map(({ sku, quantity }) => ({
          variantId: variants.find((variant) => variant.sku === sku)?.id,
          quantity,
        })),
        customer: {
          documentType: 'CC',
          documentNumber: '1020304050',
          firstName: 'Ana',
          lastName: 'Pérez',
          email: 'ana@example.com',
          phone: '+573001234567',
        },
        delivery: { cityId: city.id, addressLine: 'Calle 10 # 20-30' },
        termsAccepted: true,
      });
  }

  async function createOrder(
    lines = ONE_UNIT,
    key: string = randomUUID(),
  ): Promise<CreatedOrder> {
    const { status, body } = await requestOrder(lines, key);

    expect(status).toBe(201);

    return body;
  }

  function pathOf({ reference, transaction }: CreatedOrder): string {
    return `/api/v1/orders/${reference}/transactions/${transaction.reference}`;
  }

  function pay(order: CreatedOrder, token = order.accessToken) {
    return request(app.getHttpServer())
      .post(`${pathOf(order)}/payment`)
      .set('Authorization', `Bearer ${token}`)
      .send(BODY);
  }

  function find(order: CreatedOrder, token = order.accessToken) {
    return request(app.getHttpServer())
      .get(pathOf(order))
      .set('Authorization', `Bearer ${token}`);
  }

  function read({ reference, accessToken }: CreatedOrder, resource = '') {
    return request(app.getHttpServer())
      .get(`/api/v1/orders/${reference}${resource}`)
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200);
  }

  function retry(
    order: CreatedOrder,
    key: string = randomUUID(),
    token = order.accessToken,
  ) {
    return request(app.getHttpServer())
      .post(`/api/v1/orders/${order.reference}/transactions`)
      .set('Authorization', `Bearer ${token}`)
      .set('Idempotency-Key', key);
  }

  function cancel(order: CreatedOrder, token = order.accessToken) {
    return request(app.getHttpServer())
      .post(`/api/v1/orders/${order.reference}/cancellation`)
      .set('Authorization', `Bearer ${token}`);
  }

  async function createDeclinedOrder(
    lines = ONE_UNIT,
    key: string = randomUUID(),
  ): Promise<CreatedOrder> {
    const order = await createOrder(lines, key);
    gateway.charge.mockResolvedValueOnce(
      ok({ ...PENDING, id: order.transaction.reference, status: 'DECLINED' }),
    );
    await pay(order).expect(200);

    return order;
  }

  async function countTransactions(): Promise<number> {
    const [{ count }] = await database.query(
      'SELECT count(*)::integer AS count FROM transactions',
    );

    return count;
  }

  async function moveSubmission(seconds: number): Promise<void> {
    await database.query(
      'UPDATE transactions SET submitted_at = now() - make_interval(secs => $1)',
      [seconds],
    );
  }

  it('goes from the order to the approved payment', async () => {
    const order = await createOrder();
    const notSent = await find(order).expect(200);

    expect(notSent.body).toEqual({
      reference: order.transaction.reference,
      status: 'PENDING',
      orderStatus: 'PENDING',
      amountInCents: 47090000,
      currency: 'COP',
      installments: null,
      cardBrand: null,
      cardLastFour: null,
      finalizedAt: null,
    });

    const sent = await pay(order).expect(200);
    const pending = {
      ...notSent.body,
      installments: 3,
      cardBrand: 'VISA',
      cardLastFour: '4242',
    };

    expect(sent.body).toEqual(pending);
    expect(gateway.charge).toHaveBeenCalledWith({
      ...BODY,
      reference: order.transaction.reference,
      amountInCents: 47090000,
      currency: 'COP',
      customerEmail: 'ana@example.com',
    });

    gateway.findById.mockResolvedValue(
      ok({ ...PENDING, status: 'APPROVED', gatewayStatus: 'APPROVED' }),
    );
    await resolvePayments.execute();

    const approved = await find(order).expect(200);

    expect(approved.body).toEqual({
      ...pending,
      status: 'APPROVED',
      orderStatus: 'PAID',
      finalizedAt: expect.any(String),
    });
  });

  it('stores the data of the payment and none of its tokens', async () => {
    const order = await createOrder();

    await pay(order).expect(200);

    const [{ row }] = await database.query(
      'SELECT to_jsonb(transactions) AS row FROM transactions',
    );

    expect(row).toMatchObject({
      status: 'PENDING',
      installments: 3,
      card_brand: 'VISA',
      card_last_four: '4242',
      submitted_at: expect.any(String),
      gateway_transaction_id: 'gateway-1',
      gateway_status: 'PENDING',
    });
    expect(JSON.stringify(row)).not.toContain('example-');
  });

  describe('a second charge', () => {
    it('does not happen with simultaneous requests', async () => {
      const order = await createOrder();

      const responses = await Promise.all(
        Array.from({ length: 10 }, () => pay(order)),
      );
      const statuses = responses.map(({ status }) => status);

      expect(statuses.filter((status) => status === 200)).toHaveLength(1);
      expect(statuses.filter((status) => status === 409)).toHaveLength(9);
      expect(gateway.charge).toHaveBeenCalledTimes(1);
    });

    it('does not happen after a result', async () => {
      const order = await createOrder();
      gateway.charge.mockResolvedValue(ok({ ...PENDING, status: 'DECLINED' }));

      await pay(order).expect(200);
      const response = await pay(order).expect(409);

      expect(response.body.errorCode).toBe('PAYMENT.ALREADY_SENT');
      expect(gateway.charge).toHaveBeenCalledTimes(1);
    });
  });

  describe('a gateway that does not answer', () => {
    async function payWithoutAnswer(): Promise<CreatedOrder> {
      const order = await createOrder();
      gateway.charge.mockResolvedValue(
        err(new PaymentGatewayUnavailableError()),
      );

      const response = await pay(order).expect(503);

      expect(response.body.errorCode).toBe('PAYMENT.GATEWAY_UNAVAILABLE');

      return order;
    }

    it('leaves the payment pending, and it cannot be sent again', async () => {
      const order = await payWithoutAnswer();

      expect((await find(order)).body.status).toBe('PENDING');
      await pay(order).expect(409);
      expect(gateway.charge).toHaveBeenCalledTimes(1);
    });

    it('recovers the payment when the charge did arrive', async () => {
      const order = await payWithoutAnswer();
      await moveSubmission(40);
      gateway.findByReference.mockResolvedValue(
        ok({ ...PENDING, status: 'APPROVED' }),
      );

      await resolvePayments.execute();

      expect(gateway.findByReference).toHaveBeenCalledWith(
        order.transaction.reference,
      );
      expect((await find(order)).body.status).toBe('APPROVED');
    });

    it('ends in error when the charge never arrived', async () => {
      const order = await payWithoutAnswer();
      gateway.findByReference.mockResolvedValue(ok(undefined));

      await moveSubmission(60);
      await resolvePayments.execute();
      expect((await find(order)).body.status).toBe('PENDING');

      await moveSubmission(121);
      await resolvePayments.execute();
      expect((await find(order)).body.status).toBe('ERROR');
    });
  });

  it('keeps the first result', async () => {
    const order = await createOrder();
    await pay(order).expect(200);
    gateway.findById.mockResolvedValueOnce(
      ok({ ...PENDING, status: 'APPROVED' }),
    );
    gateway.findById.mockResolvedValue(ok({ ...PENDING, status: 'ERROR' }));

    await Promise.all([resolvePayments.execute(), resolvePayments.execute()]);
    const { status } = (await find(order)).body;
    await resolvePayments.execute();

    expect(['APPROVED', 'ERROR']).toContain(status);
    expect((await find(order)).body.status).toBe(status);
  });

  it.each([
    ['expired', "expires_at = now(), created_at = now() - interval '1 hour'"],
    ['cancelled', "status = 'CANCELLED'"],
  ])('answers 409 and does not charge an order that is %s', async (_, set) => {
    const order = await createOrder();
    await database.query(`UPDATE orders SET ${set}`);

    const response = await pay(order).expect(409);

    expect(response.body.errorCode).toBe('PAYMENT.ORDER_NOT_PAYABLE');
    expect(gateway.charge).not.toHaveBeenCalled();
  });

  describe('a new attempt', () => {
    async function readOrder() {
      const [{ row }] = await database.query(
        `SELECT jsonb_build_object(
                  'order', to_jsonb(orders),
                  'delivery', to_jsonb(deliveries),
                  'items', (SELECT jsonb_agg(to_jsonb(order_items) ORDER BY id)
                              FROM order_items),
                  'stocks', (SELECT jsonb_agg(to_jsonb(stocks) ORDER BY id)
                               FROM stocks)) AS row
           FROM orders JOIN deliveries ON deliveries.order_id = orders.id`,
      );

      return row;
    }

    it('pays an order whose first payment was declined', async () => {
      const order = await createDeclinedOrder(TWO_SIZES);

      const { body } = await retry(order).expect(201);

      expect(body).toEqual({
        reference: expect.stringMatching(/^TRX-[0-9A-Z]{10}$/),
        status: 'PENDING',
        orderStatus: 'PENDING',
        amountInCents: (await find(order)).body.amountInCents,
        currency: 'COP',
        installments: null,
        cardBrand: null,
        cardLastFour: null,
        finalizedAt: null,
      });
      expect(body.reference).not.toBe(order.transaction.reference);

      gateway.charge.mockResolvedValue(ok({ ...PENDING, status: 'APPROVED' }));
      const paid = await pay({ ...order, transaction: body }).expect(200);

      expect(paid.body).toMatchObject({
        reference: body.reference,
        status: 'APPROVED',
        orderStatus: 'PAID',
      });
      expect((await find(order)).body.status).toBe('DECLINED');
    });

    it('is the transaction of the order, which shows its payment and its delivery', async () => {
      const order = await createDeclinedOrder();
      const { body: attempt } = await retry(order).expect(201);

      expect((await read(order)).body).toMatchObject({
        status: 'PENDING',
        transaction: { reference: attempt.reference, status: 'PENDING' },
      });

      gateway.charge.mockResolvedValue(ok({ ...PENDING, status: 'APPROVED' }));
      await pay({ ...order, transaction: attempt }).expect(200);

      expect((await read(order)).body).toMatchObject({
        status: 'PAID',
        transaction: { reference: attempt.reference, status: 'APPROVED' },
      });
      expect((await read(order, '/delivery')).body).toMatchObject({
        status: 'ASSIGNED',
        assignedAt: expect.any(String),
      });
    });

    it('changes nothing in the order, its sizes, its delivery or the stock', async () => {
      const order = await createDeclinedOrder(TWO_SIZES);
      const before = await readOrder();

      await retry(order).expect(201);

      expect(before.items).toHaveLength(2);
      expect(await readOrder()).toEqual(before);
    });

    it('ignores and does not store the data of a card', async () => {
      const order = await createDeclinedOrder();

      const { body } = await retry(order)
        .send({ cardNumber: '4242424242424242' })
        .expect(201);
      const [{ row }] = await database.query(
        'SELECT to_jsonb(transactions) AS row FROM transactions WHERE reference = $1',
        [body.reference],
      );

      expect(row).toMatchObject({
        status: 'PENDING',
        card_brand: null,
        card_last_four: null,
        submitted_at: null,
      });
      expect(JSON.stringify(row)).not.toContain('4242424242424242');
    });

    it('answers the same transaction to a repeated request', async () => {
      const order = await createDeclinedOrder();
      const key = randomUUID();

      const first = await retry(order, key).expect(201);
      const second = await retry(order, key).expect(201);

      expect(second.body).toEqual(first.body);
      expect(await countTransactions()).toBe(2);

      await database.query("UPDATE orders SET status = 'EXPIRED'");
      const late = await retry(order, key).expect(201);

      expect(late.body).toEqual({ ...first.body, orderStatus: 'EXPIRED' });
    });

    it('answers the same transaction to simultaneous repeated requests', async () => {
      const order = await createDeclinedOrder();
      const key = randomUUID();

      const responses = await Promise.all(
        Array.from({ length: 10 }, () => retry(order, key)),
      );

      expect(responses.map(({ status }) => status)).toEqual(
        Array(10).fill(201),
      );
      expect(new Set(responses.map(({ body }) => body.reference)).size).toBe(1);
      expect(await countTransactions()).toBe(2);
    });

    it('is only one with simultaneous requests of different keys', async () => {
      const order = await createDeclinedOrder();

      const responses = await Promise.all(
        Array.from({ length: 10 }, () => retry(order)),
      );
      const rejected = responses.filter(({ status }) => status === 409);

      expect(rejected).toHaveLength(9);
      expect(
        rejected.every(({ body }) => body.errorCode === 'PAYMENT.IN_PROGRESS'),
      ).toBe(true);
      expect(await countTransactions()).toBe(2);
    });

    it('is rejected while the last payment has no result, sent or not', async () => {
      const order = await createOrder();

      const notSent = await retry(order).expect(409);
      await pay(order).expect(200);
      const sent = await retry(order).expect(409);

      expect(notSent.body.errorCode).toBe('PAYMENT.IN_PROGRESS');
      expect(sent.body.errorCode).toBe('PAYMENT.IN_PROGRESS');
      expect(await countTransactions()).toBe(1);
    });

    it.each([
      ['paid', "status = 'PAID'"],
      ['cancelled', "status = 'CANCELLED'"],
      ['expired', "status = 'EXPIRED'"],
      [
        'past its time limit',
        "expires_at = now(), created_at = now() - interval '1 hour'",
      ],
    ])('is rejected when the order is %s', async (_, set) => {
      const order = await createDeclinedOrder();
      await database.query(`UPDATE orders SET ${set}`);

      const { body } = await retry(order).expect(409);

      expect(body.errorCode).toBe('PAYMENT.ORDER_NOT_PAYABLE');
      expect(await countTransactions()).toBe(1);
    });

    it('answers 422 to a key of the purchase or of another order', async () => {
      const purchaseKey = randomUUID();
      const retryKey = randomUUID();
      const order = await createDeclinedOrder(ONE_UNIT, purchaseKey);
      const other = await createDeclinedOrder();
      await retry(order, retryKey).expect(201);

      const responses = [
        await retry(order, purchaseKey),
        await retry(other, retryKey),
        await requestOrder(ONE_UNIT, retryKey),
      ];

      for (const { status, body } of responses) {
        expect(status).toBe(422);
        expect(body.errorCode).toBe('ORDER.IDEMPOTENCY_KEY_REUSED');
      }

      expect(await countTransactions()).toBe(3);
    });

    it('answers 401 without the token of the order', async () => {
      const order = await createDeclinedOrder();
      const other = await createOrder();

      await retry(order, randomUUID(), other.accessToken).expect(401);
      await retry(order, randomUUID(), '').expect(401);
      expect(await countTransactions()).toBe(2);
    });
  });

  describe('the purchase', () => {
    const APPROVED = { ...PENDING, status: 'APPROVED' };

    async function readPurchase({ reference }: CreatedOrder) {
      const [purchase] = await database.query(
        `SELECT transactions.status AS transaction, orders.status AS order,
                deliveries.status AS delivery,
                deliveries.assigned_at = transactions.finalized_at AS assigned
           FROM orders
           JOIN transactions ON transactions.order_id = orders.id
           JOIN deliveries ON deliveries.order_id = orders.id
          WHERE orders.reference = $1`,
        [reference],
      );

      return purchase;
    }

    async function readStock() {
      const rows = await database.query(
        `SELECT sku, quantity, reserved_quantity AS reserved
           FROM stocks JOIN product_variants
             ON product_variants.id = stocks.product_variant_id
          WHERE sku IN ('TEN-001-40', 'TEN-001-41')
          ORDER BY sku`,
      );

      return rows.map(({ quantity, reserved }: Record<string, number>) => [
        quantity,
        reserved,
      ]);
    }

    beforeEach(async () => {
      await database.query(
        `UPDATE stocks SET quantity = 10 FROM product_variants
          WHERE product_variants.id = stocks.product_variant_id
            AND sku IN ('TEN-001-40', 'TEN-001-41')`,
      );
    });

    it('closes with an approved payment', async () => {
      const order = await createOrder(TWO_SIZES);
      await pay(order).expect(200);

      expect(await readPurchase(order)).toEqual({
        transaction: 'PENDING',
        order: 'PENDING',
        delivery: 'PENDING',
        assigned: null,
      });
      expect(await readStock()).toEqual([
        [10, 1],
        [10, 2],
      ]);

      gateway.findById.mockResolvedValue(ok(APPROVED));
      await resolvePayments.execute();

      expect(await readPurchase(order)).toEqual({
        transaction: 'APPROVED',
        order: 'PAID',
        delivery: 'ASSIGNED',
        assigned: true,
      });
      expect(await readStock()).toEqual([
        [9, 0],
        [8, 0],
      ]);
    });

    it('closes when the charge itself answers the approval', async () => {
      gateway.charge.mockResolvedValue(ok(APPROVED));
      const order = await createOrder(TWO_SIZES);

      const { body } = await pay(order).expect(200);

      expect(body).toMatchObject({ status: 'APPROVED', orderStatus: 'PAID' });
      expect(await readPurchase(order)).toMatchObject({ order: 'PAID' });
      expect(await readStock()).toEqual([
        [9, 0],
        [8, 0],
      ]);
    });

    it.each(['DECLINED', 'ERROR'])(
      'stays open with its units reserved when the payment ends in %s',
      async (status) => {
        const order = await createOrder(TWO_SIZES);
        await pay(order).expect(200);
        gateway.findById.mockResolvedValue(ok({ ...PENDING, status }));

        await resolvePayments.execute();

        expect(await readPurchase(order)).toEqual({
          transaction: status,
          order: 'PENDING',
          delivery: 'PENDING',
          assigned: null,
        });
        expect(await readStock()).toEqual([
          [10, 1],
          [10, 2],
        ]);
      },
    );

    it('moves the stock once when the same result arrives many times', async () => {
      const logged = jest.spyOn(Logger.prototype, 'error').mockReturnValue();
      const order = await createOrder(TWO_SIZES);
      await pay(order).expect(200);
      gateway.findById.mockResolvedValue(ok(APPROVED));

      await Promise.all(
        Array.from({ length: 10 }, () => resolvePayments.execute()),
      );
      await resolvePayments.execute();

      expect(gateway.findById.mock.calls.length).toBeGreaterThan(1);
      expect(logged).not.toHaveBeenCalled();
      expect(await readStock()).toEqual([
        [9, 0],
        [8, 0],
      ]);
    });

    it('sells only the units there are to simultaneous buyers', async () => {
      await database.query('UPDATE stocks SET quantity = 3');
      gateway.charge.mockImplementation(({ reference }) =>
        Promise.resolve(ok({ ...PENDING, id: reference })),
      );
      gateway.findById.mockImplementation((id) =>
        Promise.resolve(ok({ ...APPROVED, id })),
      );
      const lines = [
        { sku: 'TEN-001-40', quantity: 1 },
        { sku: 'TEN-001-41', quantity: 1 },
      ];

      const responses = await Promise.all(
        Array.from({ length: 8 }, (_, index) =>
          requestOrder(index % 2 ? lines : lines.toReversed()),
        ),
      );
      const orders: CreatedOrder[] = responses
        .filter(({ status }) => status === 201)
        .map(({ body }) => body);

      expect(orders).toHaveLength(3);

      await Promise.all(orders.map((order) => pay(order).expect(200)));
      await Promise.all([resolvePayments.execute(), resolvePayments.execute()]);

      for (const order of orders) {
        expect(await readPurchase(order)).toMatchObject({ order: 'PAID' });
      }

      expect(await readStock()).toEqual([
        [0, 0],
        [0, 0],
      ]);
      expect((await requestOrder()).status).toBe(409);
    });

    it('changes nothing when one of its changes fails, and closes later', async () => {
      const order = await createOrder(TWO_SIZES);
      await pay(order).expect(200);
      gateway.findById.mockResolvedValue(ok(APPROVED));
      const [last] = await database.query(
        `SELECT id, reserved_quantity FROM stocks WHERE reserved_quantity > 0
          ORDER BY product_variant_id DESC LIMIT 1`,
      );
      const reserve = (units: number) =>
        database.query(
          'UPDATE stocks SET reserved_quantity = $1 WHERE id = $2',
          [units, last.id],
        );
      await reserve(0);
      const stock = await readStock();

      await expect(resolvePayments.execute()).rejects.toThrow(
        'chk_stocks_reserved_within_quantity',
      );

      expect(await readPurchase(order)).toEqual({
        transaction: 'PENDING',
        order: 'PENDING',
        delivery: 'PENDING',
        assigned: null,
      });
      expect(await readStock()).toEqual(stock);

      await reserve(last.reserved_quantity);
      await resolvePayments.execute();

      expect(await readPurchase(order)).toMatchObject({ order: 'PAID' });
      expect(await readStock()).toEqual([
        [9, 0],
        [8, 0],
      ]);
    });

    it.each(['EXPIRED', 'CANCELLED'])(
      'does not come back when the payment is approved with the order %s',
      async (status) => {
        const logged = jest.spyOn(Logger.prototype, 'error').mockReturnValue();
        const order = await createOrder(TWO_SIZES);
        await pay(order).expect(200);
        await database.query('UPDATE orders SET status = $1', [status]);
        await database.query("UPDATE deliveries SET status = 'CANCELLED'");
        await database.query('UPDATE stocks SET reserved_quantity = 0');
        gateway.findById.mockResolvedValue(ok(APPROVED));

        await resolvePayments.execute();

        expect(await readPurchase(order)).toEqual({
          transaction: 'APPROVED',
          order: status,
          delivery: 'CANCELLED',
          assigned: null,
        });
        expect((await find(order)).body).toMatchObject({
          status: 'APPROVED',
          orderStatus: status,
        });
        expect(await readStock()).toEqual([
          [10, 0],
          [10, 0],
        ]);
        expect(logged).toHaveBeenCalledWith(
          `Payment ${order.transaction.reference} was approved but its order ${order.reference} is ${status}: it needs a refund`,
        );
      },
    );

    describe('cancelled by the customer', () => {
      const CANCELLED = {
        transaction: 'CANCELLED',
        order: 'CANCELLED',
        delivery: 'CANCELLED',
        assigned: null,
      };
      const RESERVED = [
        [10, 1],
        [10, 2],
      ];

      it('releases its units at once, and they can be bought again', async () => {
        await database.query('UPDATE stocks SET quantity = 2');
        const order = await createOrder(TWO_SIZES);
        expect((await requestOrder(TWO_SIZES)).status).toBe(409);

        const { body } = await cancel(order).expect(200);

        expect(body).toEqual({
          reference: order.reference,
          status: 'CANCELLED',
        });
        expect(await readPurchase(order)).toEqual(CANCELLED);
        expect(await readStock()).toEqual([
          [2, 0],
          [2, 0],
        ]);
        expect((await requestOrder(TWO_SIZES)).status).toBe(201);
      });

      it('releases its units once with simultaneous and repeated requests', async () => {
        await createOrder(TWO_SIZES);
        const order = await createOrder(TWO_SIZES);

        const responses = await Promise.all(
          Array.from({ length: 10 }, () => cancel(order)),
        );
        await cancel(order).expect(200);

        expect(responses.map(({ status }) => status)).toEqual(
          Array(10).fill(200),
        );
        expect(await readStock()).toEqual(RESERVED);
      });

      it('keeps the result of a declined payment', async () => {
        const order = await createDeclinedOrder(TWO_SIZES);
        const { body } = await retry(order).expect(201);

        await cancel(order).expect(200);

        expect((await find(order)).body.status).toBe('DECLINED');
        expect(
          (await find({ ...order, transaction: body })).body,
        ).toMatchObject({
          status: 'CANCELLED',
          orderStatus: 'CANCELLED',
          finalizedAt: expect.any(String),
        });
      });

      it('cannot be paid or retried', async () => {
        const order = await createOrder(TWO_SIZES);
        await cancel(order).expect(200);

        const paid = await pay(order).expect(409);
        const retried = await retry(order).expect(409);

        expect(paid.body.errorCode).toBe('PAYMENT.ORDER_NOT_PAYABLE');
        expect(retried.body.errorCode).toBe('PAYMENT.ORDER_NOT_PAYABLE');
        expect(gateway.charge).not.toHaveBeenCalled();
      });

      it('is rejected while a payment is in process', async () => {
        const order = await createOrder(TWO_SIZES);
        await pay(order).expect(200);

        const { body } = await cancel(order).expect(409);

        expect(body.errorCode).toBe('PAYMENT.IN_PROGRESS');
        expect(await readPurchase(order)).toMatchObject({
          transaction: 'PENDING',
          order: 'PENDING',
          delivery: 'PENDING',
        });
        expect(await readStock()).toEqual(RESERVED);
      });

      it('is rejected when the order is paid', async () => {
        gateway.charge.mockResolvedValue(ok(APPROVED));
        const order = await createOrder(TWO_SIZES);
        await pay(order).expect(200);

        const { body } = await cancel(order).expect(409);

        expect(body.errorCode).toBe('ORDER.NOT_CANCELLABLE');
        expect(await readPurchase(order)).toMatchObject({
          order: 'PAID',
          delivery: 'ASSIGNED',
        });
        expect(await readStock()).toEqual([
          [9, 0],
          [8, 0],
        ]);
      });

      it('is either cancelled or charged when both arrive at once', async () => {
        for (let round = 0; round < 10; round += 1) {
          gateway.charge.mockClear();
          const order = await createOrder(TWO_SIZES);

          const [cancelled, paid] = await Promise.all([
            cancel(order),
            pay(order),
          ]);

          expect(new Set([cancelled.status, paid.status])).toEqual(
            new Set([200, 409]),
          );
          expect(gateway.charge).toHaveBeenCalledTimes(
            paid.status === 200 ? 1 : 0,
          );
          await database.query(
            'TRUNCATE transactions, deliveries, order_items, orders',
          );
          await database.query('UPDATE stocks SET reserved_quantity = 0');
        }
      });

      it('changes nothing when one of its changes fails', async () => {
        const order = await createOrder(TWO_SIZES);
        await database.query(
          `UPDATE stocks SET reserved_quantity = 0 FROM product_variants
            WHERE product_variants.id = product_variant_id
              AND product_variants.id = (SELECT max(product_variant_id::text)::uuid
                                           FROM order_items)`,
        );
        const stock = await readStock();
        jest.spyOn(Logger.prototype, 'error').mockReturnValue();

        await cancel(order).expect(500);

        expect(await readPurchase(order)).toEqual({
          transaction: 'PENDING',
          order: 'PENDING',
          delivery: 'PENDING',
          assigned: null,
        });
        expect(await readStock()).toEqual(stock);
      });

      it('answers 401 without the token of the order', async () => {
        const order = await createOrder(TWO_SIZES);
        const other = await createOrder();

        await cancel(order, other.accessToken).expect(401);
        await cancel(order, '').expect(401);
        expect(await readPurchase(order)).toMatchObject({ order: 'PENDING' });
      });
    });

    describe('past its time limit', () => {
      const EXPIRED = {
        transaction: 'CANCELLED',
        order: 'EXPIRED',
        delivery: 'CANCELLED',
        assigned: null,
      };
      const RESERVED = [
        [10, 1],
        [10, 2],
      ];
      const RELEASED = [
        [10, 0],
        [10, 0],
      ];

      async function passTimeLimit({ reference }: CreatedOrder) {
        await database.query(
          `UPDATE orders SET created_at = now() - interval '1 hour',
                             expires_at = now() - interval '1 minute'
            WHERE reference = $1`,
          [reference],
        );
      }

      it('expires and releases its units, and the others stay as they are', async () => {
        const order = await createOrder(TWO_SIZES);
        const onTime = await createOrder(TWO_SIZES);
        await passTimeLimit(order);

        await expect(expireOrders.execute()).resolves.toEqual([]);

        expect(await readPurchase(order)).toEqual(EXPIRED);
        expect(await readPurchase(onTime)).toMatchObject({ order: 'PENDING' });
        expect(await readStock()).toEqual(RESERVED);

        const { body } = await cancel(order).expect(409);
        expect(body.errorCode).toBe('ORDER.NOT_CANCELLABLE');
      });

      it('releases its units once with simultaneous runs', async () => {
        const order = await createOrder(TWO_SIZES);
        await createOrder(TWO_SIZES);
        await passTimeLimit(order);

        await Promise.all(
          Array.from({ length: 10 }, () => expireOrders.execute()),
        );
        await expireOrders.execute();

        expect(await readStock()).toEqual(RESERVED);
      });

      it('expires after a declined payment, and keeps its result', async () => {
        const order = await createDeclinedOrder(TWO_SIZES);
        await passTimeLimit(order);

        await expireOrders.execute();

        expect(await readPurchase(order)).toEqual({
          ...EXPIRED,
          transaction: 'DECLINED',
        });
        expect(await readStock()).toEqual(RELEASED);
      });

      it('waits for the result of a payment in process', async () => {
        const order = await createOrder(TWO_SIZES);
        await pay(order).expect(200);
        await passTimeLimit(order);

        await expireOrders.execute();

        expect(await readPurchase(order)).toMatchObject({
          transaction: 'PENDING',
          order: 'PENDING',
        });
        expect(await readStock()).toEqual(RESERVED);

        gateway.findById.mockResolvedValue(
          ok({ ...PENDING, status: 'DECLINED' }),
        );
        await resolvePayments.execute();
        await expireOrders.execute();

        expect(await readPurchase(order)).toMatchObject({ order: 'EXPIRED' });
        expect(await readStock()).toEqual(RELEASED);
      });

      it('does not change a paid order', async () => {
        gateway.charge.mockResolvedValue(ok(APPROVED));
        const order = await createOrder(TWO_SIZES);
        await pay(order).expect(200);
        await passTimeLimit(order);

        await expireOrders.execute();

        expect(await readPurchase(order)).toMatchObject({
          order: 'PAID',
          delivery: 'ASSIGNED',
        });
      });

      it('changes nothing when it fails, and the other orders expire', async () => {
        const failed = await createOrder([{ sku: 'TEN-001-40', quantity: 1 }]);
        const order = await createOrder([{ sku: 'TEN-001-41', quantity: 2 }]);
        await passTimeLimit(failed);
        await passTimeLimit(order);
        const reserve = (units: number) =>
          database.query(
            `UPDATE stocks SET reserved_quantity = $1 FROM product_variants
              WHERE product_variants.id = product_variant_id
                AND sku = 'TEN-001-40'`,
            [units],
          );
        await reserve(0);

        await expect(expireOrders.execute()).resolves.toEqual([
          { orderReference: failed.reference, cause: expect.any(Error) },
        ]);
        expect(await readPurchase(failed)).toEqual({
          transaction: 'PENDING',
          order: 'PENDING',
          delivery: 'PENDING',
          assigned: null,
        });
        expect(await readPurchase(order)).toEqual(EXPIRED);

        await reserve(1);
        await expireOrders.execute();

        expect(await readPurchase(failed)).toEqual(EXPIRED);
        expect(await readStock()).toEqual(RELEASED);
      });
    });

    it('closes when the approval arrives after the time limit', async () => {
      const order = await createOrder(TWO_SIZES);
      await pay(order).expect(200);
      await database.query(
        "UPDATE orders SET expires_at = now(), created_at = now() - interval '1 hour'",
      );
      gateway.findById.mockResolvedValue(ok(APPROVED));

      await resolvePayments.execute();

      expect(await readPurchase(order)).toMatchObject({
        order: 'PAID',
        delivery: 'ASSIGNED',
      });
    });
  });

  it('answers 401 with the token of another order', async () => {
    const order = await createOrder();
    const other = await createOrder();

    await pay(order, other.accessToken).expect(401);
    await find(order, other.accessToken).expect(401);
    expect(gateway.charge).not.toHaveBeenCalled();
  });

  it('answers 404 for a transaction of another order', async () => {
    const order = await createOrder();
    const { transaction } = await createOrder();

    await find({ ...order, transaction }).expect(404);
    await pay({ ...order, transaction }).expect(404);
    expect(gateway.charge).not.toHaveBeenCalled();
  });
});
