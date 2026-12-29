import { applyDecorators, UseGuards, UseInterceptors } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiNotFoundResponse,
  ApiParam,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { CacheControlInterceptor } from '../../../../shared/infrastructure/http/cache-control.interceptor';
import { ErrorResponse } from '../../../../shared/infrastructure/http/error.response';
import { OrderAccessGuard } from './order-access.guard';

export const OrderQuery = () =>
  applyDecorators(
    UseGuards(OrderAccessGuard),
    UseInterceptors(new CacheControlInterceptor('no-store')),
    ApiBearerAuth(),
    ApiParam({
      name: 'orderReference',
      description: 'Número de la orden',
      example: 'ORD-7K3M9QX2TV',
    }),
    ApiUnauthorizedResponse({
      description: 'Falta el token de acceso o no es el de la orden',
      type: ErrorResponse,
      example: {
        message: 'The access token is not valid',
        error: 'Unauthorized',
        statusCode: 401,
      },
    }),
    ApiNotFoundResponse({
      description: 'La orden no existe',
      type: ErrorResponse,
      example: {
        message: 'Order not found',
        error: 'Not Found',
        statusCode: 404,
        errorCode: 'ORDER.NOT_FOUND',
      },
    }),
  );
