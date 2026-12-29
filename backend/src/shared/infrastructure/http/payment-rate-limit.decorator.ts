import { applyDecorators } from '@nestjs/common';
import { ApiTooManyRequestsResponse } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { ErrorResponse } from './error.response';
import { PAYMENT_RATE_LIMIT } from './rate-limits';

export const PaymentRateLimit = () =>
  applyDecorators(
    Throttle({ default: PAYMENT_RATE_LIMIT }),
    ApiTooManyRequestsResponse({
      description:
        'Demasiadas solicitudes desde la misma dirección. La cabecera Retry-After dice cuántos segundos esperar',
      type: ErrorResponse,
      example: { message: 'Too many requests', statusCode: 429 },
    }),
  );
