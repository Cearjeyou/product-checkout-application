import {
  BadRequestException,
  createParamDecorator,
  type ExecutionContext,
  ParseUUIDPipe,
} from '@nestjs/common';
import type { Request } from 'express';

const HeaderValue = createParamDecorator(
  (_data: unknown, context: ExecutionContext) =>
    context
      .switchToHttp()
      .getRequest<Request>()
      .get('Idempotency-Key')
      ?.toLowerCase(),
);

export const IdempotencyKey = () =>
  HeaderValue(
    new ParseUUIDPipe({
      exceptionFactory: () =>
        new BadRequestException('The Idempotency-Key header must be a UUID'),
    }),
  );
