import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { setupApp } from '../../../../app.setup';
import { err } from '../../../../shared/domain/result';
import { QuotePurchaseUseCase } from '../../application/use-cases/quote-purchase.use-case';
import { CityNotFoundError } from '../../domain/errors/city-not-found.error';
import { Quote } from '../../domain/quote';
import { QuotesController } from './quotes.controller';

const VARIANT_ID = '01a2be39-0783-7c14-a495-3bda0ef5f6ef';
const CITY_ID = '01a2be39-073f-7364-ba2c-61e08e32c1a6';
const BODY = {
  items: [{ variantId: VARIANT_ID, quantity: 2 }],
  cityId: CITY_ID,
};

describe('QuotesController', () => {
  const quotePurchase = { execute: jest.fn() };
  let app: INestApplication<App>;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [QuotesController],
      providers: [{ provide: QuotePurchaseUseCase, useValue: quotePurchase }],
    }).compile();

    app = moduleRef.createNestApplication();
    setupApp(app);
    await app.init();
  });

  beforeEach(() => {
    quotePurchase.execute.mockReset();
  });

  afterAll(async () => {
    await app.close();
  });

  function send(body: object) {
    return request(app.getHttpServer()).post('/api/v1/quotes').send(body);
  }

  it('answers the sizes and the amounts', async () => {
    quotePurchase.execute.mockResolvedValue(
      Quote.of({
        lines: BODY.items,
        variants: [
          {
            id: VARIANT_ID,
            sku: 'TEN-001-40',
            size: '40',
            productName: 'Tenis Nube Running',
            priceInCents: 45990000,
          },
        ],
        fees: { baseFeeInCents: 300000, deliveryFeeInCents: 800000 },
      }),
    );

    await send(BODY)
      .expect(200)
      .expect({
        items: [
          {
            variantId: VARIANT_ID,
            productName: 'Tenis Nube Running',
            size: '40',
            quantity: 2,
            unitPriceInCents: 45990000,
            totalInCents: 91980000,
          },
        ],
        subtotalInCents: 91980000,
        baseFeeInCents: 300000,
        deliveryFeeInCents: 800000,
        totalInCents: 93080000,
        currency: 'COP',
      });
    expect(quotePurchase.execute).toHaveBeenCalledWith({
      cityId: CITY_ID,
      lines: BODY.items,
    });
  });

  it('answers 404 when the city does not exist', async () => {
    quotePurchase.execute.mockResolvedValue(err(new CityNotFoundError()));

    const response = await send(BODY).expect(404);

    expect(response.body.errorCode).toBe('ORDER.CITY_NOT_FOUND');
  });

  it.each([
    ['no sizes', { ...BODY, items: [] }],
    ['a repeated size', { ...BODY, items: [...BODY.items, ...BODY.items] }],
    [
      'too many units',
      { ...BODY, items: [{ variantId: VARIANT_ID, quantity: 11 }] },
    ],
    ['a city that is not a UUID', { ...BODY, cityId: 'medellin' }],
    ['an amount', { ...BODY, totalInCents: 1 }],
  ])('answers 400 with %s', async (_case, body) => {
    await send(body).expect(400);

    expect(quotePurchase.execute).not.toHaveBeenCalled();
  });
});
