import { randomUUID } from 'node:crypto';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { AppModule } from './../src/app.module';
import { setupApp } from './../src/app.setup';
import { PAYMENT_GATEWAY } from './../src/modules/orders/application/ports/payment-gateway';
import { ResolvePaymentsUseCase } from './../src/modules/orders/application/use-cases/resolve-payments.use-case';
import { PaymentGatewayUnavailableError } from './../src/modules/orders/domain/errors/payment-gateway-unavailable.error';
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
  };
  let app: INestApplication<App>;
  let database: DataSource;
  let resolvePayments: ResolvePaymentsUseCase;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PAYMENT_GATEWAY)
      .useValue(gateway)
      .overrideProvider(ResolvePaymentsTask)
      .useValue({})
      .compile();

    app = moduleRef.createNestApplication();
    setupApp(app);
    await app.init();
    database = app.get(DataSource);
    resolvePayments = app.get(ResolvePaymentsUseCase);
  });

  beforeEach(() => {
    jest.resetAllMocks();
    gateway.charge.mockResolvedValue(ok(PENDING));
  });

  afterEach(async () => {
    await database.query(
      'TRUNCATE transactions, deliveries, order_items, orders, customers',
    );
    await database.query('UPDATE stocks SET reserved_quantity = 0');
  });

  afterAll(async () => {
    await app.close();
  });

  async function createOrder(): Promise<CreatedOrder> {
    const [ids] = await database.query(
      `SELECT (SELECT id FROM product_variants WHERE sku = 'TEN-001-40') AS variant,
              (SELECT id FROM cities WHERE code = '05001') AS city`,
    );
    const { body } = await request(app.getHttpServer())
      .post('/api/v1/orders')
      .set('Idempotency-Key', randomUUID())
      .send({
        items: [{ variantId: ids.variant, quantity: 1 }],
        customer: {
          documentType: 'CC',
          documentNumber: '1020304050',
          firstName: 'Ana',
          lastName: 'Pérez',
          email: 'ana@example.com',
          phone: '+573001234567',
        },
        delivery: { cityId: ids.city, addressLine: 'Calle 10 # 20-30' },
        termsAccepted: true,
      })
      .expect(201);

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
