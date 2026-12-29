import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module';
import { setupApp } from './../src/app.setup';

describe('Rate limit (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    setupApp(app);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  async function readStatuses(send: () => request.Test, times: number) {
    const statuses: number[] = [];

    for (let index = 0; index < times; index += 1) {
      statuses.push((await send()).status);
    }

    return statuses;
  }

  it.each([
    '/api/v1/orders',
    '/api/v1/orders/ORD-1/transactions',
    '/api/v1/orders/ORD-1/transactions/TRX-1/payment',
  ])('answers 429 to the eleventh POST %s of a minute', async (path) => {
    const send = () => request(app.getHttpServer()).post(path).send({});

    expect(await readStatuses(send, 10)).not.toContain(429);

    const response = await send().expect(429);

    expect(response.body).toEqual({
      message: 'Too many requests',
      statusCode: 429,
    });
    expect(Number(response.headers['retry-after'])).toBeGreaterThan(0);
  });

  it('allows more queries, and any number of health checks', async () => {
    const server = app.getHttpServer();

    expect(
      await readStatuses(() => request(server).get('/api/v1/departments'), 120),
    ).not.toContain(429);
    await request(server).get('/api/v1/departments').expect(429);
    expect(
      await readStatuses(() => request(server).get('/health/live'), 130),
    ).not.toContain(429);
  });
});
