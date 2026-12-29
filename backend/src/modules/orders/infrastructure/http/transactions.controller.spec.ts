import { randomUUID } from 'node:crypto';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { setupApp } from '../../../../app.setup';
import { err, ok } from '../../../../shared/domain/result';
import { GetPaymentUseCase } from '../../application/use-cases/get-payment.use-case';
import { PayTransactionUseCase } from '../../application/use-cases/pay-transaction.use-case';
import { RetryPaymentUseCase } from '../../application/use-cases/retry-payment.use-case';
import { PaymentGatewayUnavailableError } from '../../domain/errors/payment-gateway-unavailable.error';
import { PaymentInProgressError } from '../../domain/errors/payment-in-progress.error';
import { TransactionNotFoundError } from '../../domain/errors/transaction-not-found.error';
import { Payment } from '../../domain/payment';
import { OrderAccessToken } from './order-access-token';
import { TransactionsController } from './transactions.controller';

const ACCESS_TOKEN = new OrderAccessToken('example-secret');
const ORDER = 'ORD-7K3M9QX2TV';
const TRANSACTION = 'TRX-B4N8WZ6HRC';
const COLLECTION = `/api/v1/orders/${ORDER}/transactions`;
const PATH = `${COLLECTION}/${TRANSACTION}`;
const RETRY_ID = randomUUID();

const BODY = {
  cardToken: 'example-card-token',
  installments: 3,
  acceptanceToken: 'example-acceptance',
  personalDataAuthToken: 'example-personal-auth',
};

const PAYMENT = {
  order: {
    reference: ORDER,
    status: 'PENDING',
    expiresAt: new Date('2026-12-29T03:15:00.000Z'),
    customerEmail: 'ana@example.com',
  },
  reference: TRANSACTION,
  status: 'PENDING',
  amountInCents: 93080000,
  currency: 'COP',
} as const;

const NOT_SENT = {
  reference: TRANSACTION,
  status: 'PENDING',
  orderStatus: 'PENDING',
  amountInCents: 93080000,
  currency: 'COP',
  installments: null,
  cardBrand: null,
  cardLastFour: null,
  finalizedAt: null,
};

describe('TransactionsController', () => {
  const retryPayment = { execute: jest.fn() };
  const payTransaction = { execute: jest.fn() };
  const getPayment = { execute: jest.fn() };
  let app: INestApplication<App>;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [TransactionsController],
      providers: [
        { provide: RetryPaymentUseCase, useValue: retryPayment },
        { provide: PayTransactionUseCase, useValue: payTransaction },
        { provide: GetPaymentUseCase, useValue: getPayment },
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
    retryPayment.execute
      .mockReset()
      .mockResolvedValue(ok(new Payment(PAYMENT)));
    payTransaction.execute
      .mockReset()
      .mockResolvedValue(ok(new Payment(PAYMENT)));
    getPayment.execute.mockReset().mockResolvedValue(ok(new Payment(PAYMENT)));
  });

  function pay(body: object, token = ACCESS_TOKEN.sign(ORDER)) {
    return request(app.getHttpServer())
      .post(`${PATH}/payment`)
      .set('Authorization', `Bearer ${token}`)
      .send(body);
  }

  function find(token = ACCESS_TOKEN.sign(ORDER)) {
    return request(app.getHttpServer())
      .get(PATH)
      .set('Authorization', `Bearer ${token}`);
  }

  describe('POST', () => {
    function retry(key: string, token = ACCESS_TOKEN.sign(ORDER)) {
      return request(app.getHttpServer())
        .post(COLLECTION)
        .set('Authorization', `Bearer ${token}`)
        .set('Idempotency-Key', key);
    }

    it('answers 201 with the transaction of the new attempt', async () => {
      const response = await retry(RETRY_ID).expect(201);

      expect(response.body).toEqual(NOT_SENT);
      expect(retryPayment.execute).toHaveBeenCalledWith({
        orderReference: ORDER,
        idempotencyKey: RETRY_ID,
      });
    });

    it('answers 409 while the order has a payment in progress', async () => {
      retryPayment.execute.mockResolvedValue(err(new PaymentInProgressError()));

      const response = await retry(RETRY_ID).expect(409);

      expect(response.body).toEqual({
        message: 'The order already has a payment in progress',
        error: 'Conflict',
        statusCode: 409,
        errorCode: 'PAYMENT.IN_PROGRESS',
      });
    });

    it('answers 400 without a valid key', async () => {
      await retry('not-a-uuid').expect(400);

      expect(retryPayment.execute).not.toHaveBeenCalled();
    });

    it('answers 401 with the token of another order', async () => {
      await retry(RETRY_ID, ACCESS_TOKEN.sign('ORD-0000000000')).expect(401);

      expect(retryPayment.execute).not.toHaveBeenCalled();
    });
  });

  describe('GET', () => {
    it('answers the transaction, and nothing else', async () => {
      const response = await find().expect(200);

      expect(response.body).toEqual(NOT_SENT);
      expect(getPayment.execute).toHaveBeenCalledWith({
        orderReference: ORDER,
        transactionReference: TRANSACTION,
      });
    });

    it('answers the card and the final time of a payment with a result', async () => {
      getPayment.execute.mockResolvedValue(
        ok(
          new Payment({
            ...PAYMENT,
            order: { ...PAYMENT.order, status: 'PAID' },
            status: 'APPROVED',
            installments: 3,
            cardBrand: 'VISA',
            cardLastFour: '4242',
            gatewayTransactionId: 'gateway-1',
            finalizedAt: new Date('2026-12-29T03:01:00.000Z'),
          }),
        ),
      );

      const response = await find().expect(200);

      expect(response.body).toEqual({
        ...NOT_SENT,
        status: 'APPROVED',
        orderStatus: 'PAID',
        installments: 3,
        cardBrand: 'VISA',
        cardLastFour: '4242',
        finalizedAt: '2026-12-29T03:01:00.000Z',
      });
    });

    it('answers 404 when the order has no such transaction', async () => {
      getPayment.execute.mockResolvedValue(err(new TransactionNotFoundError()));

      const response = await find().expect(404);

      expect(response.body.errorCode).toBe('PAYMENT.TRANSACTION_NOT_FOUND');
    });

    it('answers 401 with the token of another order', async () => {
      await find(ACCESS_TOKEN.sign('ORD-0000000000')).expect(401);

      expect(getPayment.execute).not.toHaveBeenCalled();
    });
  });

  describe('POST payment', () => {
    it('sends the payment of the request', async () => {
      const response = await pay(BODY).expect(200);

      expect(response.body).toEqual(NOT_SENT);
      expect(payTransaction.execute).toHaveBeenCalledWith({
        orderReference: ORDER,
        transactionReference: TRANSACTION,
        ...BODY,
      });
    });

    it('answers 503 when the gateway does not answer', async () => {
      payTransaction.execute.mockResolvedValue(
        err(new PaymentGatewayUnavailableError()),
      );

      const response = await pay(BODY).expect(503);

      expect(response.body).toEqual({
        message:
          'The payment gateway did not answer, the payment is being verified',
        error: 'Service Unavailable',
        statusCode: 503,
        errorCode: 'PAYMENT.GATEWAY_UNAVAILABLE',
      });
    });

    it('answers 401 with the token of another order', async () => {
      await pay(BODY, ACCESS_TOKEN.sign('ORD-0000000000')).expect(401);

      expect(payTransaction.execute).not.toHaveBeenCalled();
    });

    it.each<[string, object]>([
      ['no card token', { ...BODY, cardToken: undefined }],
      ['an empty acceptance', { ...BODY, acceptanceToken: '' }],
      ['an acceptance that is not a text', { ...BODY, acceptanceToken: 1 }],
      ['no personal data token', { ...BODY, personalDataAuthToken: null }],
      ['zero installments', { ...BODY, installments: 0 }],
      ['more than 36 installments', { ...BODY, installments: 37 }],
      ['installments as a text', { ...BODY, installments: '3' }],
      ['a card number', { ...BODY, cardNumber: '4242424242424242' }],
      ['an amount', { ...BODY, amountInCents: 100 }],
    ])('answers 400 to a request with %s', async (_case, body) => {
      await pay(body).expect(400);

      expect(payTransaction.execute).not.toHaveBeenCalled();
    });
  });
});
