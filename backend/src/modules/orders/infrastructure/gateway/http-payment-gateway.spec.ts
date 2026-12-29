import { createHash } from 'node:crypto';
import {
  createServer,
  type IncomingMessage,
  type Server,
  type ServerResponse,
} from 'node:http';
import type { AddressInfo } from 'node:net';
import { HttpModule, HttpService } from '@nestjs/axios';
import { Logger } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import type { Env } from '../../../../config/env.schema';
import { CardEncryptionKeyUnavailableError } from '../../domain/errors/card-encryption-key-unavailable.error';
import { PaymentContractsUnavailableError } from '../../domain/errors/payment-contracts-unavailable.error';
import { PaymentGatewayUnavailableError } from '../../domain/errors/payment-gateway-unavailable.error';
import { HttpPaymentGateway } from './http-payment-gateway';
import { createPaymentGatewayHttpOptions } from './payment-gateway-http.options';

const PRIVATE_KEY = 'example-private-key';
const INTEGRITY_SECRET = 'example-integrity-secret';
const PUBLIC_KEY = 'example-public-key';

const CHARGE = {
  reference: 'TRX-B4N8WZ6HRC',
  amountInCents: 93080000,
  currency: 'COP',
  customerEmail: 'ana@example.com',
  installments: 3,
  cardToken: 'example-card-token',
  acceptanceToken: 'example-acceptance',
  personalDataAuthToken: 'example-personal-auth',
};

const PAYMENT = {
  id: '1292-1602113476-10985',
  reference: CHARGE.reference,
  status: 'PENDING',
  status_message: null,
  payment_method: {
    type: 'CARD',
    extra: { brand: 'VISA', last_four: '4242', name: 'VISA-4242' },
  },
};

const PENDING = {
  id: PAYMENT.id,
  status: 'PENDING',
  gatewayStatus: 'PENDING',
  statusMessage: undefined,
  cardBrand: 'VISA',
  cardLastFour: '4242',
};

interface ReceivedRequest {
  method?: string;
  url?: string;
  authorization?: string;
  publicKey?: string | string[];
  body: string;
}

describe('HttpPaymentGateway', () => {
  const received: ReceivedRequest[] = [];
  let reply: (response: ServerResponse) => void;
  let server: Server;
  let gateway: HttpPaymentGateway;
  let logged: jest.SpyInstance;

  async function receive(request: IncomingMessage, response: ServerResponse) {
    let body = '';

    for await (const chunk of request) {
      body += String(chunk);
    }

    received.push({
      method: request.method,
      url: request.url,
      authorization: request.headers.authorization,
      publicKey: request.headers['x-merchant-public-key'],
      body,
    });
    reply(response);
  }

  function answer(status: number, body: unknown, headers = {}) {
    reply = (response) => {
      response
        .writeHead(status, { 'content-type': 'application/json', ...headers })
        .end(JSON.stringify(body));
    };
  }

  beforeAll(async () => {
    server = createServer((request, response) => {
      void receive(request, response);
    });
    await new Promise<void>((resolve) => {
      server.listen(0, '127.0.0.1', resolve);
    });

    const { port } = server.address() as AddressInfo;
    const env: Partial<Env> = {
      PAYMENT_GATEWAY_BASE_URL: `http://127.0.0.1:${port}/v1`,
      PAYMENT_GATEWAY_PRIVATE_KEY: PRIVATE_KEY,
    };
    const config = {
      get: (name: keyof Env) => env[name],
    } as unknown as ConfigService<Env, true>;
    const moduleRef = await Test.createTestingModule({
      imports: [HttpModule.register(createPaymentGatewayHttpOptions(config))],
    }).compile();

    gateway = new HttpPaymentGateway(
      moduleRef.get(HttpService),
      INTEGRITY_SECRET,
      PUBLIC_KEY,
    );
  });

  afterAll(async () => {
    server.closeAllConnections();
    await new Promise((resolve) => {
      server.close(resolve);
    });
  });

  beforeEach(() => {
    received.length = 0;
    logged = jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => undefined);
  });

  afterEach(() => {
    const text = JSON.stringify(logged.mock.calls);

    expect(text).not.toContain(PRIVATE_KEY);
    expect(text).not.toContain(INTEGRITY_SECRET);
    expect(text).not.toContain(CHARGE.cardToken);
    expect(text).not.toContain(CHARGE.customerEmail);
    jest.restoreAllMocks();
  });

  function valueOf<T>(result: { value?: T; error?: unknown }) {
    expect(result.error).toBeUndefined();

    return result.value;
  }

  describe('findContracts', () => {
    const contract = (name: string) => ({
      permalink: `https://contracts.example/${name}.pdf`,
      acceptance_token: `${name}-token`,
    });

    it('asks with the public key and without the private one', async () => {
      answer(200, {
        data: {
          presigned_acceptance: contract('terms'),
          presigned_personal_data_auth: contract('data'),
        },
      });

      expect(valueOf(await gateway.findContracts())).toEqual({
        terms: {
          url: 'https://contracts.example/terms.pdf',
          token: 'terms-token',
        },
        personalData: {
          url: 'https://contracts.example/data.pdf',
          token: 'data-token',
        },
      });
      expect(received[0]).toMatchObject({
        method: 'GET',
        url: '/v1/merchants/info',
        publicKey: PUBLIC_KEY,
        authorization: undefined,
      });
    });

    it.each([
      [500, {}],
      [200, { data: { presigned_acceptance: contract('terms') } }],
      [
        200,
        {
          data: {
            presigned_acceptance: {
              ...contract('terms'),
              permalink: 'javascript:alert(1)',
            },
            presigned_personal_data_auth: contract('data'),
          },
        },
      ],
    ])('fails when the gateway answers %i with %j', async (status, body) => {
      answer(status, body);

      const { error } = (await gateway.findContracts()) as { error?: unknown };

      expect(error).toBeInstanceOf(PaymentContractsUnavailableError);
    });
  });

  describe('findCardEncryptionKey', () => {
    it('asks with the public key and not with the private one', async () => {
      answer(200, { data: { publicKey: 'encryption-key' } });

      expect(valueOf(await gateway.findCardEncryptionKey())).toBe(
        'encryption-key',
      );
      expect(received[0]).toMatchObject({
        method: 'GET',
        url: '/v1/tokens/keys/tokenization',
        authorization: `Bearer ${PUBLIC_KEY}`,
      });
    });

    it.each([
      [500, {}],
      [200, { data: { publicKey: '' } }],
    ])('fails when the gateway answers %i with %j', async (status, body) => {
      answer(status, body);

      const { error } = (await gateway.findCardEncryptionKey()) as {
        error?: unknown;
      };

      expect(error).toBeInstanceOf(CardEncryptionKeyUnavailableError);
    });
  });

  describe('charge', () => {
    it('sends the payment, signed and with the private key', async () => {
      answer(201, { data: PAYMENT });

      await gateway.charge(CHARGE);

      expect(received).toHaveLength(1);
      expect(received[0]).toMatchObject({
        method: 'POST',
        url: '/v1/transactions',
        authorization: `Bearer ${PRIVATE_KEY}`,
      });
      expect(JSON.parse(received[0].body)).toEqual({
        acceptance_token: CHARGE.acceptanceToken,
        accept_personal_auth: CHARGE.personalDataAuthToken,
        amount_in_cents: 93080000,
        currency: 'COP',
        customer_email: 'ana@example.com',
        reference: 'TRX-B4N8WZ6HRC',
        signature: createHash('sha256')
          .update(`TRX-B4N8WZ6HRC93080000COP${INTEGRITY_SECRET}`)
          .digest('hex'),
        payment_method: {
          type: 'CARD',
          token: CHARGE.cardToken,
          installments: 3,
        },
      });
    });

    it('answers the payment the gateway created', async () => {
      answer(201, { data: PAYMENT });

      expect(valueOf(await gateway.charge(CHARGE))).toEqual(PENDING);
    });

    it.each([
      [401, { error: { type: 'INVALID_ACCESS_TOKEN', reason: 'No' } }],
      [
        422,
        {
          error: {
            type: 'INPUT_VALIDATION_ERROR',
            messages: { payment_method: ['No'] },
          },
        },
      ],
      [400, 'Bad request'],
    ])(
      'answers an error payment when the gateway rejects it with %i',
      async (status, body) => {
        answer(status, body);

        expect(valueOf(await gateway.charge(CHARGE))).toEqual({
          status: 'ERROR',
          statusMessage: expect.stringContaining(`HTTP ${status}`),
        });
      },
    );

    it('is not confirmed when the gateway already has the reference', async () => {
      answer(422, {
        error: {
          type: 'INPUT_VALIDATION_ERROR',
          messages: { reference: ['La referencia ya ha sido usada'] },
        },
      });

      await expectUnavailable(gateway.charge(CHARGE));
    });

    it.each([408, 429, 500, 503])(
      'is not confirmed when the gateway answers %i',
      async (status) => {
        answer(status, { data: PAYMENT });

        await expectUnavailable(gateway.charge(CHARGE));
      },
    );

    it('is not confirmed when the body is not a payment', async () => {
      answer(201, { data: { id: 1 } });

      await expectUnavailable(gateway.charge(CHARGE));
    });

    it('is not confirmed when the connection is cut, and is sent only once', async () => {
      reply = (response) => {
        response.destroy();
      };

      await expectUnavailable(gateway.charge(CHARGE));
      expect(received).toHaveLength(1);
    });

    it('is not confirmed when there is no answer after 20 seconds', async () => {
      const timeout = jest
        .spyOn(AbortSignal, 'timeout')
        .mockReturnValue(AbortSignal.abort());

      await expectUnavailable(gateway.charge(CHARGE));
      expect(timeout).toHaveBeenCalledWith(20_000);
    });

    it('does not send the private key to another address', async () => {
      answer(302, {}, { location: '/v1/elsewhere' });

      await expectUnavailable(gateway.charge(CHARGE));
      expect(received).toHaveLength(1);
    });
  });

  describe('findById', () => {
    it.each([
      ['PENDING', 'PENDING'],
      ['APPROVED', 'APPROVED'],
      ['DECLINED', 'DECLINED'],
      ['ERROR', 'ERROR'],
      ['VOIDED', 'ERROR'],
      ['UNKNOWN', 'PENDING'],
    ])('reads the status %s as %s', async (gatewayStatus, status) => {
      answer(200, {
        data: { ...PAYMENT, status: gatewayStatus, status_message: 'Detail' },
      });

      expect(valueOf(await gateway.findById(PAYMENT.id))).toMatchObject({
        status,
        gatewayStatus,
        statusMessage: 'Detail',
      });
      expect(received[0]).toMatchObject({
        method: 'GET',
        url: `/v1/transactions/${PAYMENT.id}`,
        authorization: `Bearer ${PRIVATE_KEY}`,
      });
    });

    it('reads the card when it is not inside extra', async () => {
      answer(200, {
        data: {
          ...PAYMENT,
          payment_method: { brand: 'MASTERCARD', last_four: '5454' },
        },
      });

      expect(valueOf(await gateway.findById(PAYMENT.id))).toMatchObject({
        cardBrand: 'MASTERCARD',
        cardLastFour: '5454',
      });
    });

    it.each([
      undefined,
      { extra: { brand: 'AMEX', last_four: '42' } },
      { extra: null },
    ])('leaves out the card data of %j', async (payment_method) => {
      answer(200, { data: { ...PAYMENT, payment_method } });

      expect(valueOf(await gateway.findById(PAYMENT.id))).toEqual({
        ...PENDING,
        cardBrand: undefined,
        cardLastFour: undefined,
      });
    });

    it('answers nothing when the payment does not exist', async () => {
      answer(404, { error: { type: 'NOT_FOUND_ERROR' } });

      expect(valueOf(await gateway.findById(PAYMENT.id))).toBeUndefined();
    });

    it('is not confirmed when the gateway fails', async () => {
      answer(500, {});

      await expectUnavailable(gateway.findById(PAYMENT.id));
    });
  });

  describe('findByReference', () => {
    it('answers the payment with that reference', async () => {
      answer(200, {
        data: [{ ...PAYMENT, id: 'other', reference: 'TRX-0' }, PAYMENT],
      });

      expect(valueOf(await gateway.findByReference(CHARGE.reference))).toEqual(
        PENDING,
      );
      expect(received[0].url).toBe('/v1/transactions?reference=TRX-B4N8WZ6HRC');
    });

    it('answers nothing when there is no payment', async () => {
      answer(200, { data: [] });

      expect(
        valueOf(await gateway.findByReference(CHARGE.reference)),
      ).toBeUndefined();
    });

    it.each([401, 404, 500])(
      'is not confirmed when the gateway answers %i',
      async (status) => {
        answer(status, {});

        await expectUnavailable(gateway.findByReference(CHARGE.reference));
      },
    );
  });

  it('is not confirmed when the failure does not come from the network', async () => {
    const broken = new HttpPaymentGateway(
      new HttpService({
        get: () => Promise.reject(new Error('broken')),
        defaults: {},
      } as never),
      INTEGRITY_SECRET,
      PUBLIC_KEY,
    );

    await expectUnavailable(broken.findById(PAYMENT.id));
  });

  async function expectUnavailable(
    promise: Promise<{ value?: unknown; error?: unknown }>,
  ) {
    expect((await promise).error).toBeInstanceOf(
      PaymentGatewayUnavailableError,
    );
    expect(logged).toHaveBeenCalledTimes(1);
  }
});
