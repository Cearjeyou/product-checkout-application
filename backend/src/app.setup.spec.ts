import {
  Body,
  Controller,
  Get,
  INestApplication,
  Logger,
  Param,
  Post,
  VERSION_NEUTRAL,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { IsInt, IsString } from 'class-validator';
import request from 'supertest';
import { App } from 'supertest/types';
import { setupApp } from './app.setup';

class CreateItemDto {
  @IsString()
  name: string;

  @IsInt()
  quantity: number;
}

@Controller('items')
class ItemsController {
  @Get(':id')
  findOne(@Param('id') id: number) {
    return { id, type: typeof id };
  }

  @Post()
  create(@Body() dto: CreateItemDto) {
    return {
      name: dto.name,
      quantity: dto.quantity,
      isDto: dto instanceof CreateItemDto,
    };
  }
}

@Controller('failures')
class FailuresController {
  @Get()
  fail(): never {
    throw new Error('connect ECONNREFUSED 10.0.0.5:5432');
  }
}

@Controller({ path: 'health', version: VERSION_NEUTRAL })
class HealthController {
  @Get('live')
  live() {
    return { status: 'ok' };
  }

  @Get('ready')
  ready() {
    return { status: 'ok' };
  }
}

describe('setupApp', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [ItemsController, FailuresController, HealthController],
    }).compile();

    app = moduleRef.createNestApplication();
    setupApp(app);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  describe('routes', () => {
    it('serves controllers under /api/v1', async () => {
      await request(app.getHttpServer()).get('/api/v1/items/7').expect(200);
    });

    it('does not serve controllers without the prefix', async () => {
      await request(app.getHttpServer()).get('/items/7').expect(404);
    });

    it('does not serve controllers without the version', async () => {
      await request(app.getHttpServer()).get('/api/items/7').expect(404);
    });

    it.each(['/health/live', '/health/ready'])(
      'serves %s without prefix or version',
      async (path) => {
        await request(app.getHttpServer()).get(path).expect(200);
      },
    );

    it.each(['/health/live', '/health/ready'])(
      'does not serve %s under /api/v1',
      async (path) => {
        await request(app.getHttpServer())
          .get('/api/v1' + path)
          .expect(404);
      },
    );
  });

  describe('validation', () => {
    it('accepts a valid body and builds the declared class', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/v1/items')
        .send({ name: 'lamp', quantity: 2 })
        .expect(201);

      expect(response.body).toEqual({ name: 'lamp', quantity: 2, isDto: true });
    });

    it('rejects a body with an unknown field', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/v1/items')
        .send({ name: 'lamp', quantity: 2, extra: true })
        .expect(400);

      expect(response.body.message).toContain(
        'property extra should not exist',
      );
    });

    it('rejects a body with a field of the wrong type', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/items')
        .send({ name: 'lamp', quantity: 'two' })
        .expect(400);
    });

    it('converts route params to the declared type', async () => {
      const response = await request(app.getHttpServer())
        .get('/api/v1/items/7')
        .expect(200);

      expect(response.body).toEqual({ id: 7, type: 'number' });
    });
  });

  describe('headers', () => {
    it.each(['/api/v1/items/7', '/api/v1/unknown', '/api/docs'])(
      'protects the answer of %s and does not let it be stored',
      async (path) => {
        const { headers } = await request(app.getHttpServer()).get(path);

        expect(headers).toMatchObject({
          'cache-control': 'no-store',
          'x-content-type-options': 'nosniff',
          'x-frame-options': 'DENY',
          'referrer-policy': 'no-referrer',
          'strict-transport-security': 'max-age=31536000; includeSubDomains',
        });
        expect(headers['content-security-policy']).toContain(
          "frame-ancestors 'none'",
        );
        expect(headers).not.toHaveProperty('x-powered-by');
      },
    );
  });

  describe('errors', () => {
    it('answers an unexpected error with a generic 500 and logs it', async () => {
      const logError = jest
        .spyOn(Logger.prototype, 'error')
        .mockImplementation(() => undefined);

      const response = await request(app.getHttpServer())
        .get('/api/v1/failures')
        .expect(500);

      expect(response.body).toEqual({
        message: 'Internal server error',
        error: 'Internal Server Error',
        statusCode: 500,
      });
      expect(logError).toHaveBeenCalledWith(
        'GET /api/v1/failures',
        expect.stringContaining('ECONNREFUSED'),
      );

      logError.mockRestore();
    });
  });

  describe('swagger', () => {
    it('serves the UI at /api/docs', async () => {
      const response = await request(app.getHttpServer())
        .get('/api/docs')
        .expect(200);

      expect(response.headers['content-type']).toContain('text/html');
    });

    it('serves the JSON document at /api/docs-json', async () => {
      const response = await request(app.getHttpServer())
        .get('/api/docs-json')
        .expect(200);

      expect(response.body.info).toMatchObject({
        title: 'Product Checkout API',
        description:
          'API para consultar productos, crear órdenes y pagar con tarjeta de crédito.',
        version: '1.0',
      });
      expect(Object.keys(response.body.paths).sort()).toEqual([
        '/api/v1/failures',
        '/api/v1/items',
        '/api/v1/items/{id}',
        '/health/live',
        '/health/ready',
      ]);
    });
  });
});
