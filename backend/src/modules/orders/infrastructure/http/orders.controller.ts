import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiHeader,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import { ErrorResponse } from '../../../../shared/infrastructure/http/error.response';
import { PaymentRateLimit } from '../../../../shared/infrastructure/http/payment-rate-limit.decorator';
import { valueOrThrow } from '../../../../shared/infrastructure/http/value-or-throw';
import { CancelOrderUseCase } from '../../application/use-cases/cancel-order.use-case';
import { CreateOrderUseCase } from '../../application/use-cases/create-order.use-case';
import { GetOrderUseCase } from '../../application/use-cases/get-order.use-case';
import type { Order } from '../../domain/order';
import { CancellationResponse } from './cancellation.response';
import { CreateOrderRequest } from './create-order.request';
import { IdempotencyKey } from './idempotency-key.decorator';
import { OrderAccessGuard } from './order-access.guard';
import { OrderAccessToken } from './order-access-token';
import { OrderQuery } from './order-query.decorator';
import { OrderDetailResponse, OrderResponse } from './order.response';

@ApiTags('Órdenes')
@Controller('orders')
export class OrdersController {
  constructor(
    private readonly createOrder: CreateOrderUseCase,
    private readonly getOrder: GetOrderUseCase,
    private readonly cancelOrder: CancelOrderUseCase,
    private readonly accessToken: OrderAccessToken,
  ) {}

  @Post()
  @PaymentRateLimit()
  @ApiOperation({
    summary: 'Crea una orden y su transacción pendiente',
    description:
      'Calcula los montos, reserva las unidades de cada talla y crea la transacción con la que se paga la orden. Repetir la solicitud con la misma clave devuelve la orden que ya existe.',
  })
  @ApiHeader({
    name: 'Idempotency-Key',
    description: 'UUID que identifica la compra. Se genera uno por cada compra',
    required: true,
    schema: { type: 'string', format: 'uuid' },
  })
  @ApiCreatedResponse({
    description:
      'La orden, con su número, sus montos, su token de acceso y su transacción',
    type: OrderResponse,
  })
  @ApiBadRequestResponse({
    description:
      'Los datos no son válidos. Las reglas del documento y del nombre del cliente llevan los códigos ORDER.INVALID_DOCUMENT y ORDER.INVALID_CUSTOMER_NAME',
    type: ErrorResponse,
    example: {
      message: ['items must contain at least 1 elements'],
      error: 'Bad Request',
      statusCode: 400,
    },
  })
  @ApiNotFoundResponse({
    description:
      'Una talla no existe o su producto no se vende, o la ciudad no existe, con el código ORDER.CITY_NOT_FOUND',
    type: ErrorResponse,
    example: {
      message: 'Product variant 019b6a2e-7c1d-7a4e-9f3b-2d5c8e1a0b47 not found',
      error: 'Not Found',
      statusCode: 404,
      errorCode: 'ORDER.VARIANT_NOT_FOUND',
    },
  })
  @ApiConflictResponse({
    description: 'Una talla no tiene unidades suficientes',
    type: ErrorResponse,
    example: {
      message: 'Not enough units of Tenis Retro 74, size 39',
      error: 'Conflict',
      statusCode: 409,
      errorCode: 'ORDER.INSUFFICIENT_STOCK',
    },
  })
  @ApiUnprocessableEntityResponse({
    description: 'La clave ya se usó con otra solicitud',
    type: ErrorResponse,
    example: {
      message: 'The idempotency key was already used with a different request',
      error: 'Unprocessable Entity',
      statusCode: 422,
      errorCode: 'ORDER.IDEMPOTENCY_KEY_REUSED',
    },
  })
  async create(
    @IdempotencyKey() idempotencyKey: string,
    @Body() { items, customer, delivery }: CreateOrderRequest,
  ): Promise<OrderResponse> {
    const order = valueOrThrow(
      await this.createOrder.execute({
        idempotencyKey,
        customer: {
          document: {
            type: customer.documentType,
            number: customer.documentNumber,
            verificationDigit: customer.verificationDigit,
          },
          firstName: customer.firstName,
          lastName: customer.lastName,
          businessName: customer.businessName,
          email: customer.email,
          phone: customer.phone,
        },
        address: {
          cityId: delivery.cityId,
          addressLine: delivery.addressLine,
          additionalDetails: delivery.additionalDetails,
        },
        lines: items.map(({ variantId, quantity }) => ({
          variantId,
          quantity,
        })),
      }),
    );

    return {
      ...toSummary(order),
      accessToken: this.accessToken.sign(order.reference),
    };
  }

  @Get(':orderReference')
  @OrderQuery()
  @ApiOperation({
    summary: 'Consulta una orden',
    description:
      'Devuelve su estado, sus tallas, sus montos y su última transacción. Los datos del cliente y de la entrega tienen su propia ruta.',
  })
  @ApiOkResponse({ description: 'La orden', type: OrderDetailResponse })
  async find(
    @Param('orderReference') orderReference: string,
  ): Promise<OrderDetailResponse> {
    const order = valueOrThrow(await this.getOrder.execute(orderReference));

    return {
      ...toSummary(order),
      items: order.items.map((item) => ({
        productName: item.productName,
        size: item.size,
        quantity: item.quantity,
        unitPriceInCents: item.unitPriceInCents,
        totalInCents: item.totalInCents,
      })),
    };
  }

  @Post(':orderReference/cancellation')
  @HttpCode(200)
  @UseGuards(OrderAccessGuard)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Cancela una orden pendiente',
    description:
      'Libera las unidades reservadas de cada talla y cancela la entrega y la transacción que no se envió. Repetir la solicitud devuelve la orden cancelada, sin cambiar nada.',
  })
  @ApiParam({
    name: 'orderReference',
    description: 'Número de la orden',
    example: 'ORD-7K3M9QX2TV',
  })
  @ApiOkResponse({
    description: 'La orden cancelada',
    type: CancellationResponse,
  })
  @ApiUnauthorizedResponse({
    description: 'Falta el token de acceso o no es el de la orden',
    type: ErrorResponse,
    example: {
      message: 'The access token is not valid',
      error: 'Unauthorized',
      statusCode: 401,
    },
  })
  @ApiConflictResponse({
    description:
      'La orden ya se pagó o venció, o tiene un pago en proceso, con el código PAYMENT.IN_PROGRESS',
    type: ErrorResponse,
    example: {
      message: 'The order is already paid or expired',
      error: 'Conflict',
      statusCode: 409,
      errorCode: 'ORDER.NOT_CANCELLABLE',
    },
  })
  async cancel(
    @Param('orderReference') orderReference: string,
  ): Promise<CancellationResponse> {
    const { reference, status } = valueOrThrow(
      await this.cancelOrder.execute(orderReference),
    );

    return { reference, status };
  }
}

function toSummary(order: Order): Omit<OrderResponse, 'accessToken'> {
  return {
    reference: order.reference,
    status: order.status,
    subtotalInCents: order.subtotalInCents,
    baseFeeInCents: order.baseFeeInCents,
    deliveryFeeInCents: order.deliveryFeeInCents,
    totalInCents: order.totalInCents,
    currency: order.currency,
    expiresAt: order.expiresAt,
    transaction: {
      reference: order.transaction.reference,
      status: order.transaction.status,
    },
  };
}
