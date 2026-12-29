import { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { setupApp } from '../../../../app.setup';
import type { Env } from '../../../../config/env.schema';
import { PaymentGatewayController } from './payment-gateway.controller';

const ENV: Partial<Env> = {
  PAYMENT_GATEWAY_BASE_URL: 'https://sandbox.payment-gateway.example/v1',
  PAYMENT_GATEWAY_PUBLIC_KEY: 'example-public-key',
  PAYMENT_GATEWAY_PRIVATE_KEY: 'example-private-key',
  PAYMENT_GATEWAY_INTEGRITY_SECRET: 'example-integrity-secret',
};

describe('PaymentGatewayController', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [PaymentGatewayController],
      providers: [
        {
          provide: ConfigService,
          useValue: { get: (name: keyof Env) => ENV[name] },
        },
      ],
    }).compile();

    app = moduleRef.createNestApplication();
    setupApp(app);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('answers only the address and the public key', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/payment-gateway')
      .expect(200)
      .expect({
        url: 'https://sandbox.payment-gateway.example/v1',
        publicKey: 'example-public-key',
      });
  });
});
