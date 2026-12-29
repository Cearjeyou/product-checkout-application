import { Body, Controller, Post } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiHeader,
  ApiNotFoundResponse,
  ApiOperation,
  ApiTags,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import { ErrorResponse } from '../../../../shared/infrastructure/http/error.response';
import { valueOrThrow } from '../../../../shared/infrastructure/http/value-or-throw';
import { CreateOrderUseCase } from '../../application/use-cases/create-order.use-case';
import { CreateOrderRequest } from './create-order.request';
import { IdempotencyKey } from './idempotency-key.decorator';
import { OrderAccessToken } from './order-access-token';
import { OrderResponse } from './order.response';

@ApiTags('Órdenes')
@Controller('orders')
export class OrdersController {
  constructor(
    private readonly createOrder: CreateOrderUseCase,
    private readonly accessToken: OrderAccessToken,
  ) {}

  @Post()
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
    description: 'La clave ya se usó con una compra distinta',
    type: ErrorResponse,
    example: {
      message: 'The idempotency key was already used with a different order',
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
      reference: order.reference,
      status: order.status,
      subtotalInCents: order.subtotalInCents,
      baseFeeInCents: order.baseFeeInCents,
      deliveryFeeInCents: order.deliveryFeeInCents,
      totalInCents: order.totalInCents,
      currency: order.currency,
      expiresAt: order.expiresAt,
      accessToken: this.accessToken.sign(order.reference),
      transaction: {
        reference: order.transaction.reference,
        status: order.transaction.status,
      },
    };
  }
}
