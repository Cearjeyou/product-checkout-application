import { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { setupApp } from '../../../../app.setup';
import type { Env } from '../../../../config/env.schema';
import { err, ok } from '../../../../shared/domain/result';
import {
  PAYMENT_GATEWAY,
  type PaymentGateway,
} from '../../application/ports/payment-gateway';
import { GetCardEncryptionKeyUseCase } from '../../application/use-cases/get-card-encryption-key.use-case';
import { CardEncryptionKeyUnavailableError } from '../../domain/errors/card-encryption-key-unavailable.error';
import { PaymentGatewayController } from './payment-gateway.controller';

const ENV: Partial<Env> = {
  PAYMENT_GATEWAY_BASE_URL: 'https://sandbox.payment-gateway.example/v1',
  PAYMENT_GATEWAY_PUBLIC_KEY: 'example-public-key',
  PAYMENT_GATEWAY_PRIVATE_KEY: 'example-private-key',
  PAYMENT_GATEWAY_INTEGRITY_SECRET: 'example-integrity-secret',
};

describe('PaymentGatewayController', () => {
  const findCardEncryptionKey = jest.fn();
  let app: INestApplication<App>;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [PaymentGatewayController],
      providers: [
        {
          provide: ConfigService,
          useValue: { get: (name: keyof Env) => ENV[name] },
        },
        { provide: PAYMENT_GATEWAY, useValue: { findCardEncryptionKey } },
        {
          provide: GetCardEncryptionKeyUseCase,
          useFactory: (gateway: PaymentGateway) =>
            new GetCardEncryptionKeyUseCase(gateway),
          inject: [PAYMENT_GATEWAY],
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

  it('answers only the address and the two public keys', async () => {
    findCardEncryptionKey.mockResolvedValue(ok('encryption-key'));

    await request(app.getHttpServer())
      .get('/api/v1/payment-gateway')
      .expect(200)
      .expect({
        url: 'https://sandbox.payment-gateway.example/v1',
        publicKey: 'example-public-key',
        encryptionKey: 'encryption-key',
      });
  });

  it('answers 503 when the gateway does not give the encryption key', async () => {
    findCardEncryptionKey.mockResolvedValue(
      err(new CardEncryptionKeyUnavailableError()),
    );

    const response = await request(app.getHttpServer())
      .get('/api/v1/payment-gateway')
      .expect(503);

    expect(response.body.errorCode).toBe('PAYMENT.ENCRYPTION_KEY_UNAVAILABLE');
  });
});
