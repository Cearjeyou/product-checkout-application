import { Controller, Get, INestApplication, UseGuards } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { OrderAccessToken } from './order-access-token';
import { OrderAccessGuard } from './order-access.guard';

const ACCESS_TOKEN = new OrderAccessToken('example-secret');
const ORDER = 'ORD-7K3M9QX2TV';

@Controller('orders/:orderReference')
@UseGuards(OrderAccessGuard)
class ProtectedController {
  @Get()
  read(): string {
    return 'allowed';
  }
}

describe('OrderAccessGuard', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [ProtectedController],
      providers: [{ provide: OrderAccessToken, useValue: ACCESS_TOKEN }],
    }).compile();

    app = moduleRef.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  function read(authorization?: string) {
    return request(app.getHttpServer())
      .get(`/orders/${ORDER}`)
      .set(authorization ? { Authorization: authorization } : {});
  }

  it('lets a request with the token of the order pass', async () => {
    const response = await read(`Bearer ${ACCESS_TOKEN.sign(ORDER)}`);

    expect(response.text).toBe('allowed');
  });

  it.each([
    ['no token', undefined],
    [
      'the token of another order',
      `Bearer ${ACCESS_TOKEN.sign('ORD-0000000000')}`,
    ],
    ['another scheme', `Basic ${ACCESS_TOKEN.sign(ORDER)}`],
    ['the token without the scheme', ACCESS_TOKEN.sign(ORDER)],
  ])('answers 401 to a request with %s', async (_case, authorization) => {
    const response = await read(authorization).expect(401);

    expect(response.body).toEqual({
      message: 'The access token is not valid',
      error: 'Unauthorized',
      statusCode: 401,
    });
  });
});
