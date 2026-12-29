import { randomUUID } from 'node:crypto';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { ThrottlerGuard } from '@nestjs/throttler';
import request from 'supertest';
import { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { AppModule } from './../src/app.module';
import { setupApp } from './../src/app.setup';

const UNKNOWN_ID = '00000000-0000-7000-8000-000000000000';
const MEDELLIN = '05001';
const LETICIA = '91001';

const CUSTOMER = {
  documentType: 'CC',
  documentNumber: '1.020.304.050',
  firstName: 'Ana',
  lastName: 'Pérez',
  email: 'ana@example.com',
  phone: '+573001234567',
};

describe('Orders (e2e)', () => {
  let app: INestApplication<App>;
  let database: DataSource;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(ThrottlerGuard)
      .useValue({ canActivate: () => true })
      .compile();

    app = moduleRef.createNestApplication();
    setupApp(app);
    await app.init();
    database = app.get(DataSource);
  });

  afterEach(async () => {
    await database.query(
      'TRUNCATE transactions, deliveries, order_items, orders, customers',
    );
    await database.query('UPDATE stocks SET reserved_quantity = 0');
    await database.query('UPDATE products SET is_active = true');
  });

  afterAll(async () => {
    await app.close();
  });

  async function variantId(sku: string): Promise<string> {
    const [row] = await database.query(
      'SELECT id FROM product_variants WHERE sku = $1',
      [sku],
    );

    return row.id;
  }

  async function cityId(code: string): Promise<string> {
    const [row] = await database.query(
      'SELECT id FROM cities WHERE code = $1',
      [code],
    );

    return row.id;
  }

  async function reservedUnits(sku: string): Promise<number> {
    const [row] = await database.query(
      `SELECT reserved_quantity FROM stocks
       JOIN product_variants ON product_variants.id = product_variant_id
       WHERE sku = $1`,
      [sku],
    );

    return row.reserved_quantity;
  }

  async function countRows(): Promise<Record<string, number>> {
    const [row] = await database.query(
      `SELECT (SELECT count(*)::int FROM customers) AS customers,
              (SELECT count(*)::int FROM orders) AS orders,
              (SELECT count(*)::int FROM order_items) AS items,
              (SELECT count(*)::int FROM deliveries) AS deliveries,
              (SELECT count(*)::int FROM transactions) AS transactions`,
    );

    return row;
  }

  async function bodyFor(units: Record<string, number>, city = MEDELLIN) {
    return {
      items: await Promise.all(
        Object.entries(units).map(async ([sku, quantity]) => ({
          variantId: await variantId(sku),
          quantity,
        })),
      ),
      customer: CUSTOMER,
      delivery: {
        cityId: await cityId(city),
        addressLine: 'Calle 10 # 20-30',
        additionalDetails: 'Apto 301',
      },
      termsAccepted: true,
    };
  }

  function post(body: object, key: string = randomUUID()) {
    return request(app.getHttpServer())
      .post('/api/v1/orders')
      .set('Idempotency-Key', key)
      .send(body);
  }

  describe('a quote', () => {
    it('gives the amounts of the order and stores nothing', async () => {
      const body = await bodyFor({ 'TEN-001-40': 2, 'TEN-003-39': 1 }, LETICIA);
      const quote = await request(app.getHttpServer())
        .post('/api/v1/quotes')
        .send({ items: body.items, cityId: body.delivery.cityId })
        .expect(200);

      expect(await countRows()).toMatchObject({ orders: 0, transactions: 0 });
      expect(await reservedUnits('TEN-001-40')).toBe(0);

      const order = await post(body).expect(201);

      expect(quote.body.deliveryFeeInCents).toBe(3000000);
      expect(order.body).toMatchObject({
        subtotalInCents: quote.body.subtotalInCents,
        baseFeeInCents: quote.body.baseFeeInCents,
        deliveryFeeInCents: quote.body.deliveryFeeInCents,
        totalInCents: quote.body.totalInCents,
      });
    });
  });

  describe('a new order', () => {
    it('answers its number, its amounts and its pending transaction', async () => {
      const response = await post(
        await bodyFor({ 'TEN-001-40': 2, 'TEN-003-39': 1 }),
      ).expect(201);

      expect(response.body).toEqual({
        reference: expect.stringMatching(/^ORD-[0-9A-HJKMNP-TV-Z]{10}$/),
        status: 'PENDING',
        subtotalInCents: 124970000,
        baseFeeInCents: 300000,
        deliveryFeeInCents: 800000,
        totalInCents: 126070000,
        currency: 'COP',
        expiresAt: expect.any(String),
        accessToken: expect.stringMatching(/^[\w-]{43}$/),
        transaction: {
          reference: expect.stringMatching(/^TRX-[0-9A-HJKMNP-TV-Z]{10}$/),
          status: 'PENDING',
        },
      });
      expect(Date.parse(response.body.expiresAt)).toBeGreaterThan(Date.now());
    });

    it('charges the delivery fee of the zone of the city', async () => {
      const response = await post(
        await bodyFor({ 'TEN-001-40': 1 }, LETICIA),
      ).expect(201);

      expect(response.body.deliveryFeeInCents).toBe(3000000);
    });

    it('stores the customer, the sizes, the delivery and the transaction', async () => {
      const key = randomUUID();
      const { body } = await post(
        await bodyFor({ 'TEN-001-40': 2 }),
        key,
      ).expect(201);

      const rows = await database.query(
        `SELECT orders.reference, orders.idempotency_key, orders.status,
                orders.customer_email, document_number, product_name,
                variant_sku, variant_size, order_items.quantity,
                unit_price_in_cents, recipient_name, recipient_phone,
                address_line, additional_details,
                deliveries.status AS delivery_status,
                transactions.reference AS transaction_reference,
                transactions.idempotency_key AS transaction_key,
                transactions.status AS transaction_status, amount_in_cents,
                card_last_four
         FROM orders
         JOIN customers ON customers.id = customer_id
         JOIN order_items ON order_items.order_id = orders.id
         JOIN deliveries ON deliveries.order_id = orders.id
         JOIN transactions ON transactions.order_id = orders.id`,
      );

      expect(rows).toEqual([
        {
          reference: body.reference,
          idempotency_key: key,
          status: 'PENDING',
          customer_email: 'ana@example.com',
          document_number: '1020304050',
          product_name: 'Tenis Nube Running',
          variant_sku: 'TEN-001-40',
          variant_size: '40',
          quantity: 2,
          unit_price_in_cents: '45990000',
          recipient_name: 'Ana Pérez',
          recipient_phone: '+573001234567',
          address_line: 'Calle 10 # 20-30',
          additional_details: 'Apto 301',
          delivery_status: 'PENDING',
          transaction_reference: body.transaction.reference,
          transaction_key: key,
          transaction_status: 'PENDING',
          amount_in_cents: '93080000',
          card_last_four: null,
        },
      ]);
    });

    it('reserves the units, which stop being available', async () => {
      await post(await bodyFor({ 'TEN-003-39': 1 })).expect(201);

      expect(await reservedUnits('TEN-003-39')).toBe(1);

      const { body } = await request(app.getHttpServer())
        .get('/api/v1/products?limit=100')
        .expect(200);
      const product = body.data.find(
        ({ name }: { name: string }) => name === 'Tenis Retro 74',
      );

      expect(
        product.variants.map(({ size }: { size: string }) => size),
      ).not.toContain('39');
    });

    it('keeps one customer per document, with the most recent data', async () => {
      const body = await bodyFor({ 'TEN-001-40': 1 });

      await post(body).expect(201);
      await post({
        ...body,
        customer: {
          ...CUSTOMER,
          firstName: 'Ana María',
          email: 'nueva@example.com',
        },
      }).expect(201);

      await expect(
        database.query('SELECT first_name, email FROM customers'),
      ).resolves.toEqual([
        { first_name: 'Ana María', email: 'nueva@example.com' },
      ]);
      await expect(
        database.query('SELECT customer_email FROM orders ORDER BY created_at'),
      ).resolves.toEqual([
        { customer_email: 'ana@example.com' },
        { customer_email: 'nueva@example.com' },
      ]);
    });
  });

  describe('the queries of an order', () => {
    function find(
      { reference, accessToken }: { reference: string; accessToken: string },
      resource = '',
    ) {
      return request(app.getHttpServer())
        .get(`/api/v1/orders/${reference}${resource}`)
        .set('Authorization', `Bearer ${accessToken}`);
    }

    it('answer the order, its customer and its delivery', async () => {
      const { body: created } = await post(
        await bodyFor({ 'TEN-003-39': 1, 'TEN-001-40': 2 }),
      ).expect(201);
      const { accessToken: _accessToken, ...summary } = created;

      const order = await find(created).expect(200);
      const customer = await find(created, '/customer').expect(200);
      const delivery = await find(created, '/delivery').expect(200);

      expect(order.body).toEqual({
        ...summary,
        items: [
          {
            productName: 'Tenis Retro 74',
            size: '39',
            quantity: 1,
            unitPriceInCents: 32990000,
            totalInCents: 32990000,
          },
          {
            productName: 'Tenis Nube Running',
            size: '40',
            quantity: 2,
            unitPriceInCents: 45990000,
            totalInCents: 91980000,
          },
        ],
      });
      expect(customer.body).toEqual({
        name: 'Ana Pérez',
        documentType: 'CC',
        documentNumber: '******4050',
        email: 'ana@example.com',
        phone: '+573001234567',
      });
      expect(delivery.body).toEqual({
        status: 'PENDING',
        recipientName: 'Ana Pérez',
        recipientPhone: '+573001234567',
        department: 'Antioquia',
        city: 'Medellín',
        addressLine: 'Calle 10 # 20-30',
        additionalDetails: 'Apto 301',
        assignedAt: null,
      });

      for (const { headers } of [order, customer, delivery]) {
        expect(headers['cache-control']).toBe('no-store');
      }
    });

    it('do not show the data of a later purchase with the same document', async () => {
      const body = await bodyFor({ 'TEN-001-40': 1 });
      const { body: first } = await post(body).expect(201);
      await post({
        ...body,
        customer: {
          ...CUSTOMER,
          firstName: 'Otra',
          lastName: 'Persona',
          email: 'otra@example.com',
          phone: '+573009999999',
        },
      }).expect(201);

      const { body: customer } = await find(first, '/customer').expect(200);

      expect(customer).toMatchObject({
        name: 'Ana Pérez',
        email: 'ana@example.com',
        phone: '+573001234567',
      });
    });

    it.each(['', '/customer', '/delivery'])(
      'answer 401 to orders/:orderReference%s without the token of the order',
      async (resource) => {
        const body = await bodyFor({ 'TEN-001-40': 1 });
        const { body: mine } = await post(body).expect(201);
        const { body: other } = await post(body).expect(201);

        await find(
          { reference: mine.reference, accessToken: other.accessToken },
          resource,
        ).expect(401);
        await request(app.getHttpServer())
          .get(`/api/v1/orders/${mine.reference}${resource}`)
          .expect(401);
      },
    );

    it.each(['', '/customer', '/delivery'])(
      'answer 404 to orders/:orderReference%s when the order is not stored',
      async (resource) => {
        const { body: created } = await post(
          await bodyFor({ 'TEN-001-40': 1 }),
        ).expect(201);
        await database.query('TRUNCATE orders CASCADE');

        const response = await find(created, resource).expect(404);

        expect(response.body.errorCode).toBe('ORDER.NOT_FOUND');
      },
    );
  });

  describe('a repeated request', () => {
    it('answers the same order without creating another', async () => {
      const body = await bodyFor({ 'TEN-001-40': 2, 'TEN-001-41': 1 });
      const key = randomUUID();

      const first = await post(body, key).expect(201);
      const second = await post(body, key).expect(201);

      expect(second.body).toEqual(first.body);
      expect(await countRows()).toMatchObject({ orders: 1, transactions: 1 });
      expect(await reservedUnits('TEN-001-40')).toBe(2);
    });

    it('answers the same order to simultaneous requests for the last unit', async () => {
      const body = await bodyFor({ 'TEN-003-39': 1 });
      const key = randomUUID();

      const responses = await Promise.all(
        Array.from({ length: 10 }, () => post(body, key)),
      );

      expect(responses.map(({ status }) => status)).toEqual(
        Array(10).fill(201),
      );
      expect(
        new Set(responses.map((response) => response.body.reference)).size,
      ).toBe(1);
      expect(await countRows()).toMatchObject({ orders: 1, transactions: 1 });
      expect(await reservedUnits('TEN-003-39')).toBe(1);
    });

    it('answers 422 when the same key comes with another purchase', async () => {
      const key = randomUUID();

      await post(await bodyFor({ 'TEN-001-40': 1 }), key).expect(201);
      const response = await post(
        await bodyFor({ 'TEN-001-40': 2 }),
        key,
      ).expect(422);

      expect(response.body.errorCode).toBe('ORDER.IDEMPOTENCY_KEY_REUSED');
      expect(await reservedUnits('TEN-001-40')).toBe(1);
    });
  });

  describe('simultaneous purchases', () => {
    it('sell the last unit only once', async () => {
      const body = await bodyFor({ 'TEN-003-39': 1 });

      const responses = await Promise.all(
        Array.from({ length: 10 }, () => post(body)),
      );
      const statuses = responses.map(({ status }) => status);

      expect(statuses.filter((status) => status === 201)).toHaveLength(1);
      expect(statuses.filter((status) => status === 409)).toHaveLength(9);
      expect(await reservedUnits('TEN-003-39')).toBe(1);
    });

    it('do not block each other when they ask for the same sizes in another order', async () => {
      const body = await bodyFor({ 'TEN-001-40': 1, 'TEN-001-41': 1 });
      const reversed = { ...body, items: [...body.items].reverse() };
      const customerOf = (index: number) => ({
        ...CUSTOMER,
        documentNumber: `10203040${index + 10}`,
      });

      const responses = await Promise.all(
        Array.from({ length: 8 }, (_, index) =>
          post({
            ...(index % 2 ? body : reversed),
            customer: customerOf(index),
          }),
        ),
      );

      expect(responses.map(({ status }) => status)).toEqual(Array(8).fill(201));
      expect(await reservedUnits('TEN-001-40')).toBe(8);
      expect(await reservedUnits('TEN-001-41')).toBe(8);
    });
  });

  describe('a rejected order', () => {
    afterEach(async () => {
      expect(await reservedUnits('TEN-001-40')).toBe(0);
    });

    async function expectNothingStored() {
      expect(await countRows()).toEqual({
        customers: 0,
        orders: 0,
        items: 0,
        deliveries: 0,
        transactions: 0,
      });
    }

    it('answers 409 and stores nothing when one size does not have enough units', async () => {
      const response = await post(
        await bodyFor({ 'TEN-001-40': 1, 'TEN-003-39': 2 }),
      ).expect(409);

      expect(response.body).toEqual({
        message: 'Not enough units of Tenis Retro 74, size 39',
        error: 'Conflict',
        statusCode: 409,
        errorCode: 'ORDER.INSUFFICIENT_STOCK',
      });
      expect(await reservedUnits('TEN-001-40')).toBe(0);
      await expectNothingStored();
    });

    it('answers 404 when a size does not exist', async () => {
      const body = await bodyFor({ 'TEN-001-40': 1 });

      const response = await post({
        ...body,
        items: [...body.items, { variantId: UNKNOWN_ID, quantity: 1 }],
      }).expect(404);

      expect(response.body.errorCode).toBe('ORDER.VARIANT_NOT_FOUND');
      await expectNothingStored();
    });

    it('answers 404 when the product of a size is not sold', async () => {
      await database.query(
        "UPDATE products SET is_active = false WHERE code = 'TEN-001'",
      );

      const response = await post(await bodyFor({ 'TEN-001-40': 1 })).expect(
        404,
      );

      expect(response.body.errorCode).toBe('ORDER.VARIANT_NOT_FOUND');
      await expectNothingStored();
    });

    it('answers 404 when the city does not exist', async () => {
      const body = await bodyFor({ 'TEN-001-40': 1 });

      const response = await post({
        ...body,
        delivery: { ...body.delivery, cityId: UNKNOWN_ID },
      }).expect(404);

      expect(response.body.errorCode).toBe('ORDER.CITY_NOT_FOUND');
      await expectNothingStored();
    });

    it('answers 400 when the verification digit of the NIT is wrong', async () => {
      const response = await post({
        ...(await bodyFor({ 'TEN-001-40': 1 })),
        customer: {
          documentType: 'NIT',
          documentNumber: '800197268',
          verificationDigit: '5',
          businessName: 'Zapatos del Norte S.A.S.',
          email: 'compras@example.com',
          phone: '+573001234567',
        },
      }).expect(400);

      expect(response.body.errorCode).toBe('ORDER.INVALID_DOCUMENT');
      await expectNothingStored();
    });

    it.each([{ totalInCents: 100 }, { cardNumber: '4242424242424242' }])(
      'answers 400 when the request carries %j',
      async (extra) => {
        const [name] = Object.keys(extra);

        const response = await post({
          ...(await bodyFor({ 'TEN-001-40': 1 })),
          ...extra,
        }).expect(400);

        expect(response.body.message).toEqual([
          `property ${name} should not exist`,
        ]);
        await expectNothingStored();
      },
    );
  });
});
