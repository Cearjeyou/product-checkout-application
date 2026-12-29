import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { setupApp } from '../../../../app.setup';
import { err, ok } from '../../../../shared/domain/result';
import { GetOrderCustomerUseCase } from '../../application/use-cases/get-order-customer.use-case';
import { CustomerDocument } from '../../domain/customer-document';
import { OrderNotFoundError } from '../../domain/errors/order-not-found.error';
import { OrderAccessToken } from './order-access-token';
import { OrderCustomerController } from './order-customer.controller';

const REFERENCE = 'ORD-7K3M9QX2TV';
const ACCESS_TOKEN = new OrderAccessToken('example-secret');
const CONTACT = {
  name: 'Ana Pérez',
  email: 'ana@example.com',
  phone: '+573001234567',
};

describe('OrderCustomerController', () => {
  const useCase = { execute: jest.fn() };
  let app: INestApplication<App>;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [OrderCustomerController],
      providers: [
        { provide: GetOrderCustomerUseCase, useValue: useCase },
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
    useCase.execute.mockReset().mockResolvedValue(
      ok({
        document: new CustomerDocument({ type: 'CC', number: '1020304050' }),
        ...CONTACT,
      }),
    );
  });

  function find(token = ACCESS_TOKEN.sign(REFERENCE)) {
    return request(app.getHttpServer())
      .get(`/api/v1/orders/${REFERENCE}/customer`)
      .set('Authorization', `Bearer ${token}`);
  }

  it('answers the contact data of the order and the masked document, and nothing else', async () => {
    const response = await find().expect(200);

    expect(response.body).toEqual({
      ...CONTACT,
      documentType: 'CC',
      documentNumber: '******4050',
    });
    expect(response.headers['cache-control']).toBe('no-store');
    expect(useCase.execute).toHaveBeenCalledWith(REFERENCE);
  });

  it('answers 404 when the order does not exist', async () => {
    useCase.execute.mockResolvedValue(err(new OrderNotFoundError()));

    const response = await find().expect(404);

    expect(response.body.errorCode).toBe('ORDER.NOT_FOUND');
  });

  it('answers 401 with the token of another order', async () => {
    await find(ACCESS_TOKEN.sign('ORD-0000000000')).expect(401);

    expect(useCase.execute).not.toHaveBeenCalled();
  });
});
