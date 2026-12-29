import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { setupApp } from '../../../../app.setup';
import { err, ok } from '../../../../shared/domain/result';
import { GetOrderDeliveryUseCase } from '../../application/use-cases/get-order-delivery.use-case';
import { OrderNotFoundError } from '../../domain/errors/order-not-found.error';
import { OrderAccessToken } from './order-access-token';
import { OrderDeliveryController } from './order-delivery.controller';

const REFERENCE = 'ORD-7K3M9QX2TV';
const ACCESS_TOKEN = new OrderAccessToken('example-secret');
const DELIVERY = {
  status: 'ASSIGNED',
  recipientName: 'Ana Pérez',
  recipientPhone: '+573001234567',
  department: 'Antioquia',
  city: 'Medellín',
  addressLine: 'Calle 10 # 20-30',
  additionalDetails: 'Apto 301',
};
const ASSIGNED_AT = '2026-12-29T03:10:00.000Z';

describe('OrderDeliveryController', () => {
  const useCase = { execute: jest.fn() };
  let app: INestApplication<App>;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [OrderDeliveryController],
      providers: [
        { provide: GetOrderDeliveryUseCase, useValue: useCase },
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
        ...DELIVERY,
        assignedAt: new Date(ASSIGNED_AT),
        cityId: 'city-1',
      }),
    );
  });

  function find(token = ACCESS_TOKEN.sign(REFERENCE)) {
    return request(app.getHttpServer())
      .get(`/api/v1/orders/${REFERENCE}/delivery`)
      .set('Authorization', `Bearer ${token}`);
  }

  it('answers the delivery of the order, and nothing else', async () => {
    const response = await find().expect(200);

    expect(response.body).toEqual({ ...DELIVERY, assignedAt: ASSIGNED_AT });
    expect(response.headers['cache-control']).toBe('no-store');
    expect(useCase.execute).toHaveBeenCalledWith(REFERENCE);
  });

  it('answers null when there are no details and it is not assigned', async () => {
    const { additionalDetails: _details, ...delivery } = DELIVERY;
    useCase.execute.mockResolvedValue(ok(delivery));

    const response = await find().expect(200);

    expect(response.body).toEqual({
      ...DELIVERY,
      additionalDetails: null,
      assignedAt: null,
    });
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
