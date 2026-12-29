import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { setupApp } from '../../../../app.setup';
import { err, ok } from '../../../../shared/domain/result';
import { CancelOrderUseCase } from '../../application/use-cases/cancel-order.use-case';
import { CreateOrderUseCase } from '../../application/use-cases/create-order.use-case';
import { GetOrderUseCase } from '../../application/use-cases/get-order.use-case';
import { InsufficientStockError } from '../../domain/errors/insufficient-stock.error';
import { OrderNotFoundError } from '../../domain/errors/order-not-found.error';
import { PaymentInProgressError } from '../../domain/errors/payment-in-progress.error';
import { OrderItem } from '../../domain/order-item';
import { OrderReservation } from '../../domain/order-reservation';
import { OrderAccessToken } from './order-access-token';
import { OrdersController } from './orders.controller';

const KEY = '8e03978e-40d5-43e8-bc93-6894a57f9324';
const VARIANT_ID = '01a2be39-0783-7c14-a495-3bda0ef5f6ef';
const OTHER_VARIANT_ID = '01a2be39-0783-79fc-99d7-6ef6743c62e6';
const CITY_ID = '01a2be39-073f-7364-ba2c-61e08e32c1a6';

const ITEM = { variantId: VARIANT_ID, quantity: 2 };
const CUSTOMER = {
  documentType: 'CC',
  documentNumber: '1020304050',
  firstName: 'Ana',
  lastName: 'Pérez',
  email: 'ana@example.com',
  phone: '+573001234567',
};
const DELIVERY = { cityId: CITY_ID, addressLine: 'Calle 10 # 20-30' };
const BODY = {
  items: [ITEM],
  customer: CUSTOMER,
  delivery: DELIVERY,
  termsAccepted: true,
};

const ACCESS_TOKEN = new OrderAccessToken('example-secret');

const RESPONSE = {
  reference: 'ORD-7K3M9QX2TV',
  status: 'PENDING',
  subtotalInCents: 91980000,
  baseFeeInCents: 300000,
  deliveryFeeInCents: 800000,
  totalInCents: 93080000,
  currency: 'COP',
  expiresAt: '2026-12-29T03:15:00.000Z',
  accessToken: ACCESS_TOKEN.sign('ORD-7K3M9QX2TV'),
  transaction: { reference: 'TRX-B4N8WZ6HRC', status: 'PENDING' },
};

describe('OrdersController', () => {
  const createOrder = { execute: jest.fn() };
  const getOrder = { execute: jest.fn() };
  const cancelOrder = { execute: jest.fn() };
  let app: INestApplication<App>;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [OrdersController],
      providers: [
        { provide: CreateOrderUseCase, useValue: createOrder },
        { provide: GetOrderUseCase, useValue: getOrder },
        { provide: CancelOrderUseCase, useValue: cancelOrder },
        { provide: OrderAccessToken, useValue: ACCESS_TOKEN },
      ],
    }).compile();

    app = moduleRef.createNestApplication();
    setupApp(app);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    createOrder.execute.mockReset().mockResolvedValue(
      ok({
        ...RESPONSE,
        expiresAt: new Date(RESPONSE.expiresAt),
        idempotencyKey: KEY,
        customer: CUSTOMER,
        transaction: { ...RESPONSE.transaction, amountInCents: 93080000 },
      }),
    );
  });

  function post(body: object, key: string | undefined = KEY) {
    return request(app.getHttpServer())
      .post('/api/v1/orders')
      .set(key ? { 'Idempotency-Key': key } : {})
      .send(body);
  }

  it('answers 201 with the numbers, the amounts and the time limit, and nothing else', async () => {
    const response = await post(BODY).expect(201);

    expect(response.body).toEqual(RESPONSE);
  });

  it('gives the use case the purchase of the request', async () => {
    await post({
      ...BODY,
      delivery: { ...DELIVERY, additionalDetails: 'Apto 301' },
    }).expect(201);

    expect(createOrder.execute).toHaveBeenCalledWith({
      idempotencyKey: KEY,
      customer: {
        document: { type: 'CC', number: '1020304050' },
        firstName: 'Ana',
        lastName: 'Pérez',
        email: 'ana@example.com',
        phone: '+573001234567',
      },
      address: {
        cityId: CITY_ID,
        addressLine: 'Calle 10 # 20-30',
        additionalDetails: 'Apto 301',
      },
      lines: [ITEM],
    });
  });

  it('trims the texts, writes the ids in lower case and leaves out the null fields', async () => {
    await post(
      {
        ...BODY,
        items: [{ ...ITEM, variantId: VARIANT_ID.toUpperCase() }],
        customer: {
          ...CUSTOMER,
          firstName: '  Ana ',
          verificationDigit: null,
          businessName: null,
        },
        delivery: {
          cityId: CITY_ID.toUpperCase(),
          addressLine: ' Calle 10 # 20-30 ',
          additionalDetails: null,
        },
      },
      KEY.toUpperCase(),
    ).expect(201);

    expect(createOrder.execute).toHaveBeenCalledWith(
      expect.objectContaining({
        idempotencyKey: KEY,
        customer: expect.objectContaining({
          document: { type: 'CC', number: '1020304050' },
          firstName: 'Ana',
          businessName: undefined,
        }),
        address: { cityId: CITY_ID, addressLine: 'Calle 10 # 20-30' },
        lines: [ITEM],
      }),
    );
  });

  it('answers the error of the use case', async () => {
    createOrder.execute.mockResolvedValue(
      err(new InsufficientStockError('Tenis Retro 74', '39')),
    );

    const response = await post(BODY).expect(409);

    expect(response.body).toEqual({
      message: 'Not enough units of Tenis Retro 74, size 39',
      error: 'Conflict',
      statusCode: 409,
      errorCode: 'ORDER.INSUFFICIENT_STOCK',
    });
  });

  it.each(['', 'order-1'])(
    'answers 400 when the idempotency key is %j',
    async (key) => {
      const response = await post(BODY, key).expect(400);

      expect(response.body.message).toBe(
        'The Idempotency-Key header must be a UUID',
      );
      expect(createOrder.execute).not.toHaveBeenCalled();
    },
  );

  it.each<[string, object]>([
    ['no items', { ...BODY, items: [] }],
    ['a null item', { ...BODY, items: [null] }],
    ['items that are not a list', { ...BODY, items: ITEM }],
    [
      'more than 20 sizes',
      {
        ...BODY,
        items: Array.from({ length: 21 }, (_, index) => ({
          ...ITEM,
          variantId: `01a2be39-0783-7c14-a495-3bda0ef5f6${index + 10}`,
        })),
      },
    ],
    [
      'the same size twice',
      {
        ...BODY,
        items: [ITEM, { ...ITEM, variantId: VARIANT_ID.toUpperCase() }],
      },
    ],
    [
      'an id that is not a UUID',
      { ...BODY, items: [{ ...ITEM, variantId: 1 }] },
    ],
    ['zero units', { ...BODY, items: [{ ...ITEM, quantity: 0 }] }],
    ['more than 10 units', { ...BODY, items: [{ ...ITEM, quantity: 11 }] }],
    ['units with decimals', { ...BODY, items: [{ ...ITEM, quantity: 1.5 }] }],
    ['no customer', { ...BODY, customer: undefined }],
    [
      'an unknown document type',
      { ...BODY, customer: { ...CUSTOMER, documentType: 'TI' } },
    ],
    [
      'a blank first name',
      { ...BODY, customer: { ...CUSTOMER, firstName: '   ' } },
    ],
    [
      'an email that is not valid',
      { ...BODY, customer: { ...CUSTOMER, email: 'ana' } },
    ],
    [
      'an email with a space',
      { ...BODY, customer: { ...CUSTOMER, email: '"a na"@example.com' } },
    ],
    [
      'a phone without the country code',
      { ...BODY, customer: { ...CUSTOMER, phone: '3001234567' } },
    ],
    ['no delivery', { ...BODY, delivery: undefined }],
    [
      'an address of more than 200 characters',
      { ...BODY, delivery: { ...DELIVERY, addressLine: 'a'.repeat(201) } },
    ],
    ['terms that are not accepted', { ...BODY, termsAccepted: false }],
    ['a total', { ...BODY, totalInCents: 100 }],
    [
      'a price in an item',
      { ...BODY, items: [{ ...ITEM, unitPriceInCents: 100 }] },
    ],
    ['card data', { ...BODY, cardNumber: '4242424242424242' }],
  ])('answers 400 to a request with %s', async (_case, body) => {
    const response = await post(body).expect(400);

    expect(response.body).toMatchObject({
      message: expect.any(Array),
      error: 'Bad Request',
      statusCode: 400,
    });
    expect(createOrder.execute).not.toHaveBeenCalled();
  });

  it('accepts several sizes', async () => {
    await post({
      ...BODY,
      items: [ITEM, { variantId: OTHER_VARIANT_ID, quantity: 10 }],
    }).expect(201);
  });

  describe('query', () => {
    beforeEach(() => {
      getOrder.execute.mockReset().mockResolvedValue(
        ok({
          ...RESPONSE,
          expiresAt: new Date(RESPONSE.expiresAt),
          idempotencyKey: KEY,
          customer: CUSTOMER,
          delivery: DELIVERY,
          items: [
            new OrderItem({
              variantId: VARIANT_ID,
              productName: 'Tenis Nube Running',
              sku: 'TEN-001-40',
              size: '40',
              quantity: 2,
              unitPriceInCents: 45990000,
            }),
          ],
        }),
      );
    });

    function find(token = RESPONSE.accessToken) {
      return request(app.getHttpServer())
        .get(`/api/v1/orders/${RESPONSE.reference}`)
        .set('Authorization', `Bearer ${token}`);
    }

    it('answers the order with its sizes, without personal data or the token', async () => {
      const { accessToken: _accessToken, ...summary } = RESPONSE;

      const response = await find().expect(200);

      expect(response.body).toEqual({
        ...summary,
        items: [
          {
            productName: 'Tenis Nube Running',
            size: '40',
            quantity: 2,
            unitPriceInCents: 45990000,
            totalInCents: 91980000,
          },
        ],
      });
      expect(response.headers['cache-control']).toBe('no-store');
      expect(getOrder.execute).toHaveBeenCalledWith(RESPONSE.reference);
    });

    it('answers 404 when the order does not exist', async () => {
      getOrder.execute.mockResolvedValue(err(new OrderNotFoundError()));

      const response = await find().expect(404);

      expect(response.body).toEqual({
        message: 'Order not found',
        error: 'Not Found',
        statusCode: 404,
        errorCode: 'ORDER.NOT_FOUND',
      });
    });

    it('answers 401 with the token of another order', async () => {
      await find(ACCESS_TOKEN.sign('ORD-0000000000')).expect(401);

      expect(getOrder.execute).not.toHaveBeenCalled();
    });
  });

  describe('cancellation', () => {
    beforeEach(() => {
      cancelOrder.execute.mockReset().mockResolvedValue(
        ok(
          new OrderReservation({
            reference: RESPONSE.reference,
            status: 'CANCELLED',
            expiresAt: new Date(RESPONSE.expiresAt),
            hasPaymentInProcess: false,
          }),
        ),
      );
    });

    function cancel(token = RESPONSE.accessToken) {
      return request(app.getHttpServer())
        .post(`/api/v1/orders/${RESPONSE.reference}/cancellation`)
        .set('Authorization', `Bearer ${token}`);
    }

    it('answers 200 with the number and the status, and nothing else', async () => {
      const response = await cancel().expect(200);

      expect(response.body).toEqual({
        reference: RESPONSE.reference,
        status: 'CANCELLED',
      });
      expect(cancelOrder.execute).toHaveBeenCalledWith(RESPONSE.reference);
    });

    it('answers the error of the use case', async () => {
      cancelOrder.execute.mockResolvedValue(err(new PaymentInProgressError()));

      const response = await cancel().expect(409);

      expect(response.body.errorCode).toBe('PAYMENT.IN_PROGRESS');
    });

    it('answers 401 with the token of another order', async () => {
      await cancel(ACCESS_TOKEN.sign('ORD-0000000000')).expect(401);

      expect(cancelOrder.execute).not.toHaveBeenCalled();
    });
  });
});
