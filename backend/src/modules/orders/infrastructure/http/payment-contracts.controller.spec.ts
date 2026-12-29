import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { setupApp } from '../../../../app.setup';
import { err, ok } from '../../../../shared/domain/result';
import {
  PAYMENT_GATEWAY,
  type PaymentGateway,
} from '../../application/ports/payment-gateway';
import { GetPaymentContractsUseCase } from '../../application/use-cases/get-payment-contracts.use-case';
import { PaymentContractsUnavailableError } from '../../domain/errors/payment-contracts-unavailable.error';
import { PaymentContractsController } from './payment-contracts.controller';

const CONTRACTS = {
  terms: { url: 'https://contracts.example/terms.pdf', token: 'terms-token' },
  personalData: {
    url: 'https://contracts.example/data.pdf',
    token: 'data-token',
  },
};

describe('PaymentContractsController', () => {
  const findContracts = jest.fn();
  let app: INestApplication<App>;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [PaymentContractsController],
      providers: [
        { provide: PAYMENT_GATEWAY, useValue: { findContracts } },
        {
          provide: GetPaymentContractsUseCase,
          useFactory: (gateway: PaymentGateway) =>
            new GetPaymentContractsUseCase(gateway),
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

  it('answers the two contracts and asks not to store them', async () => {
    findContracts.mockResolvedValue(ok(CONTRACTS));

    await request(app.getHttpServer())
      .get('/api/v1/payment-contracts')
      .expect(200)
      .expect('Cache-Control', 'no-store')
      .expect(CONTRACTS);
  });

  it('answers 503 when the gateway does not give them', async () => {
    findContracts.mockResolvedValue(
      err(new PaymentContractsUnavailableError()),
    );

    const response = await request(app.getHttpServer())
      .get('/api/v1/payment-contracts')
      .expect(503);

    expect(response.body.errorCode).toBe('PAYMENT.CONTRACTS_UNAVAILABLE');
  });
});
