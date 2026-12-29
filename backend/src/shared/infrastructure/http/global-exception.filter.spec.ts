import {
  Body,
  Controller,
  Get,
  INestApplication,
  Logger,
  Post,
  ValidationPipe,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { IsInt, IsString } from 'class-validator';
import request from 'supertest';
import { App } from 'supertest/types';
import { DomainError } from '../../domain/domain-error';
import { DomainErrorKind } from '../../domain/domain-error-kind';
import { err, ok, Result, ResultAsync } from '../../domain/result';
import { GlobalExceptionFilter } from './global-exception.filter';
import { valueOrThrow } from './value-or-throw';

class ProductNotFoundError extends DomainError {
  readonly code = 'PRODUCT.NOT_FOUND';
  readonly kind = DomainErrorKind.NotFound;

  constructor(productId: string) {
    super(`Product ${productId} was not found`);
  }
}

class InsufficientStockError extends DomainError {
  readonly code = 'PRODUCT.INSUFFICIENT_STOCK';
  readonly kind = DomainErrorKind.Conflict;

  constructor(available: number) {
    super(`Only ${available} units left`);
  }
}

class InvalidDocumentError extends DomainError {
  readonly code = 'ORDER.INVALID_DOCUMENT';
  readonly kind = DomainErrorKind.Invalid;
}

class IdempotencyKeyReusedError extends DomainError {
  readonly code = 'ORDER.IDEMPOTENCY_KEY_REUSED';
  readonly kind = DomainErrorKind.Unprocessable;
}

class GatewayUnavailableError extends DomainError {
  readonly code = 'PAYMENT.GATEWAY_UNAVAILABLE';
  readonly kind = DomainErrorKind.Unavailable;
}

const STOCK = new Map([['lamp', 2]]);

function findStock(
  productId: string,
): Promise<Result<number, ProductNotFoundError>> {
  const stock = STOCK.get(productId);

  return Promise.resolve(
    stock === undefined ? err(new ProductNotFoundError(productId)) : ok(stock),
  );
}

function reserve(
  stock: number,
  quantity: number,
): Result<{ reserved: number }, InsufficientStockError> {
  return stock >= quantity
    ? ok({ reserved: quantity })
    : err(new InsufficientStockError(stock));
}

class ReserveDto {
  @IsString()
  productId: string;

  @IsInt()
  quantity: number;
}

@Controller('reservations')
class ReservationsController {
  @Post()
  async create(@Body() dto: ReserveDto) {
    const result = await new ResultAsync(findStock(dto.productId))
      .andThen((stock) => reserve(stock, dto.quantity))
      .toPromise();

    return valueOrThrow(result);
  }

  @Get('invalid')
  invalid() {
    return valueOrThrow(err(new InvalidDocumentError('Document not valid')));
  }

  @Get('unprocessable')
  unprocessable() {
    return valueOrThrow(err(new IdempotencyKeyReusedError('Key reused')));
  }

  @Get('unavailable')
  unavailable() {
    return valueOrThrow(err(new GatewayUnavailableError('No answer')));
  }

  @Get('broken')
  broken(): never {
    throw new Error('connect ECONNREFUSED 10.0.0.5:5432');
  }

  @Get('rejected')
  rejected(): never {
    const thirdPartyFailure: unknown = {
      statusCode: 502,
      message: 'upstream 10.0.0.5 refused the connection',
    };

    throw thirdPartyFailure;
  }
}

describe('GlobalExceptionFilter', () => {
  let app: INestApplication<App>;
  let logError: jest.SpyInstance;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [ReservationsController],
    }).compile();

    app = moduleRef.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ transform: true }));
    app.useGlobalFilters(new GlobalExceptionFilter(app.getHttpAdapter()));
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    logError = jest
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);
  });

  afterEach(() => {
    logError.mockRestore();
  });

  describe('successful results', () => {
    it('answers with the value of the result', async () => {
      const response = await request(app.getHttpServer())
        .post('/reservations')
        .send({ productId: 'lamp', quantity: 1 })
        .expect(201);

      expect(response.body).toEqual({ reserved: 1 });
    });
  });

  describe('domain errors', () => {
    it('answers 404 with the error code for an error of kind not_found', async () => {
      const response = await request(app.getHttpServer())
        .post('/reservations')
        .send({ productId: 'sofa', quantity: 1 })
        .expect(404);

      expect(response.body).toEqual({
        message: 'Product sofa was not found',
        error: 'Not Found',
        statusCode: 404,
        errorCode: 'PRODUCT.NOT_FOUND',
      });
    });

    it('answers 400 with the error code for an error of kind invalid', async () => {
      const response = await request(app.getHttpServer())
        .get('/reservations/invalid')
        .expect(400);

      expect(response.body).toEqual({
        message: 'Document not valid',
        error: 'Bad Request',
        statusCode: 400,
        errorCode: 'ORDER.INVALID_DOCUMENT',
      });
    });

    it('answers 422 with the error code for an error of kind unprocessable', async () => {
      const response = await request(app.getHttpServer())
        .get('/reservations/unprocessable')
        .expect(422);

      expect(response.body).toEqual({
        message: 'Key reused',
        error: 'Unprocessable Entity',
        statusCode: 422,
        errorCode: 'ORDER.IDEMPOTENCY_KEY_REUSED',
      });
    });

    it('answers 409 with the error code for an error of kind conflict', async () => {
      const response = await request(app.getHttpServer())
        .post('/reservations')
        .send({ productId: 'lamp', quantity: 5 })
        .expect(409);

      expect(response.body).toEqual({
        message: 'Only 2 units left',
        error: 'Conflict',
        statusCode: 409,
        errorCode: 'PRODUCT.INSUFFICIENT_STOCK',
      });
    });

    it('answers 503 with the error code for an error of kind unavailable', async () => {
      const response = await request(app.getHttpServer())
        .get('/reservations/unavailable')
        .expect(503);

      expect(response.body).toEqual({
        message: 'No answer',
        error: 'Service Unavailable',
        statusCode: 503,
        errorCode: 'PAYMENT.GATEWAY_UNAVAILABLE',
      });
    });

    it('does not log them', async () => {
      await request(app.getHttpServer())
        .post('/reservations')
        .send({ productId: 'lamp', quantity: 5 })
        .expect(409);

      expect(logError).not.toHaveBeenCalled();
    });
  });

  describe('HTTP exceptions of the framework', () => {
    it('keeps the response of a validation error', async () => {
      const response = await request(app.getHttpServer())
        .post('/reservations')
        .send({ productId: 'lamp', quantity: 'two' })
        .expect(400);

      expect(response.body).toEqual({
        message: ['quantity must be an integer number'],
        error: 'Bad Request',
        statusCode: 400,
      });
    });

    it('keeps the response of an unknown route', async () => {
      const response = await request(app.getHttpServer())
        .get('/unknown')
        .expect(404);

      expect(response.body).toEqual({
        message: 'Cannot GET /unknown',
        error: 'Not Found',
        statusCode: 404,
      });
    });
  });

  describe('unexpected errors', () => {
    it('answers a generic 500 with the same fields as the other errors', async () => {
      const response = await request(app.getHttpServer())
        .get('/reservations/broken')
        .expect(500);

      expect(response.body).toEqual({
        message: 'Internal server error',
        error: 'Internal Server Error',
        statusCode: 500,
      });
    });

    it('does not expose the message or the stack trace of the error', async () => {
      const response = await request(app.getHttpServer())
        .get('/reservations/broken')
        .expect(500);

      expect(response.text).not.toContain('ECONNREFUSED');
      expect(response.text).not.toContain('10.0.0.5');
      expect(response.text).not.toContain('global-exception.filter');
    });

    it('hides a thrown value that is not an Error', async () => {
      const response = await request(app.getHttpServer())
        .get('/reservations/rejected')
        .expect(500);

      expect(response.body).toEqual({
        message: 'Internal server error',
        error: 'Internal Server Error',
        statusCode: 500,
      });
      expect(logError).toHaveBeenCalledWith(
        'GET /reservations/rejected',
        '[object Object]',
      );
    });

    it('logs the method, the path without its query string and the stack trace', async () => {
      await request(app.getHttpServer())
        .get('/reservations/broken?card=4242')
        .expect(500);

      expect(logError).toHaveBeenCalledTimes(1);
      expect(logError).toHaveBeenCalledWith(
        'GET /reservations/broken',
        expect.stringContaining('Error: connect ECONNREFUSED 10.0.0.5:5432'),
      );
      expect(logError).toHaveBeenCalledWith(
        expect.any(String),
        expect.stringContaining('global-exception.filter.spec.ts'),
      );
    });
  });
});
