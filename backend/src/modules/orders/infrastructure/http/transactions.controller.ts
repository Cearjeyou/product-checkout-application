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
  ApiServiceUnavailableResponse,
  ApiTags,
  ApiUnauthorizedResponse,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import { ErrorResponse } from '../../../../shared/infrastructure/http/error.response';
import { PaymentRateLimit } from '../../../../shared/infrastructure/http/payment-rate-limit.decorator';
import { valueOrThrow } from '../../../../shared/infrastructure/http/value-or-throw';
import { GetPaymentUseCase } from '../../application/use-cases/get-payment.use-case';
import { PayTransactionUseCase } from '../../application/use-cases/pay-transaction.use-case';
import { RetryPaymentUseCase } from '../../application/use-cases/retry-payment.use-case';
import type { Payment } from '../../domain/payment';
import { IdempotencyKey } from './idempotency-key.decorator';
import { OrderAccessGuard } from './order-access.guard';
import { PayTransactionRequest } from './pay-transaction.request';
import { PaymentResponse } from './payment.response';

@ApiTags('Pagos')
@ApiBearerAuth()
@ApiParam({
  name: 'orderReference',
  description: 'Número de la orden',
  example: 'ORD-7K3M9QX2TV',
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
@UseGuards(OrderAccessGuard)
@Controller('orders/:orderReference/transactions')
export class TransactionsController {
  constructor(
    private readonly retryPayment: RetryPaymentUseCase,
    private readonly payTransaction: PayTransactionUseCase,
    private readonly getPayment: GetPaymentUseCase,
  ) {}

  @Post()
  @PaymentRateLimit()
  @ApiOperation({
    summary: 'Crea un nuevo intento de pago de una orden pendiente',
    description:
      'Crea una transacción por el total de la orden, sin cambiar la orden ni su hora límite. No recibe datos de la tarjeta. Repetir la solicitud con la misma clave devuelve la transacción que ya existe.',
  })
  @ApiHeader({
    name: 'Idempotency-Key',
    description:
      'UUID que identifica el intento. Se genera uno por cada intento',
    required: true,
    schema: { type: 'string', format: 'uuid' },
  })
  @ApiCreatedResponse({
    description: 'La transacción con la que se paga la orden',
    type: PaymentResponse,
  })
  @ApiBadRequestResponse({
    description: 'Falta la cabecera Idempotency-Key o no es un UUID',
    type: ErrorResponse,
    example: {
      message: 'The Idempotency-Key header must be a UUID',
      error: 'Bad Request',
      statusCode: 400,
    },
  })
  @ApiConflictResponse({
    description:
      'La orden tiene otra transacción en PENDING, o no está pendiente o venció, con el código PAYMENT.ORDER_NOT_PAYABLE',
    type: ErrorResponse,
    example: {
      message: 'The order already has a payment in progress',
      error: 'Conflict',
      statusCode: 409,
      errorCode: 'PAYMENT.IN_PROGRESS',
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
  async retry(
    @Param('orderReference') orderReference: string,
    @IdempotencyKey() idempotencyKey: string,
  ): Promise<PaymentResponse> {
    return toResponse(
      valueOrThrow(
        await this.retryPayment.execute({ orderReference, idempotencyKey }),
      ),
    );
  }

  @Get(':transactionReference')
  @ApiOperation({ summary: 'Consulta el estado de una transacción' })
  @ApiParam({
    name: 'transactionReference',
    description: 'Número de la transacción',
    example: 'TRX-B4N8WZ6HRC',
  })
  @ApiNotFoundResponse({
    description: 'La transacción no existe o no es de la orden',
    type: ErrorResponse,
    example: {
      message: 'Transaction not found in this order',
      error: 'Not Found',
      statusCode: 404,
      errorCode: 'PAYMENT.TRANSACTION_NOT_FOUND',
    },
  })
  @ApiOkResponse({ description: 'La transacción', type: PaymentResponse })
  async find(
    @Param('orderReference') orderReference: string,
    @Param('transactionReference') transactionReference: string,
  ): Promise<PaymentResponse> {
    return toResponse(
      valueOrThrow(
        await this.getPayment.execute({ orderReference, transactionReference }),
      ),
    );
  }

  @Post(':transactionReference/payment')
  @PaymentRateLimit()
  @HttpCode(200)
  @ApiParam({
    name: 'transactionReference',
    description: 'Número de la transacción',
    example: 'TRX-B4N8WZ6HRC',
  })
  @ApiNotFoundResponse({
    description: 'La transacción no existe o no es de la orden',
    type: ErrorResponse,
    example: {
      message: 'Transaction not found in this order',
      error: 'Not Found',
      statusCode: 404,
      errorCode: 'PAYMENT.TRANSACTION_NOT_FOUND',
    },
  })
  @ApiOperation({
    summary: 'Envía el pago de una transacción a la pasarela',
    description:
      'Una transacción se envía una sola vez. El resultado llega unos segundos después y se obtiene consultando la transacción.',
  })
  @ApiOkResponse({
    description:
      'La transacción, en PENDING mientras la pasarela procesa el pago o en ERROR si lo rechazó',
    type: PaymentResponse,
  })
  @ApiBadRequestResponse({
    description:
      'Los datos no son válidos, o la solicitud incluye un campo que no existe, como el número de la tarjeta',
    type: ErrorResponse,
    example: {
      message: ['installments must not be less than 1'],
      error: 'Bad Request',
      statusCode: 400,
    },
  })
  @ApiConflictResponse({
    description:
      'El pago ya se envió, o la orden no está pendiente o venció, con el código PAYMENT.ORDER_NOT_PAYABLE',
    type: ErrorResponse,
    example: {
      message: 'The payment of this transaction was already sent',
      error: 'Conflict',
      statusCode: 409,
      errorCode: 'PAYMENT.ALREADY_SENT',
    },
  })
  @ApiServiceUnavailableResponse({
    description:
      'La pasarela no respondió. La transacción sigue en PENDING hasta comprobar si el cobro existe',
    type: ErrorResponse,
    example: {
      message:
        'The payment gateway did not answer, the payment is being verified',
      error: 'Service Unavailable',
      statusCode: 503,
      errorCode: 'PAYMENT.GATEWAY_UNAVAILABLE',
    },
  })
  async pay(
    @Param('orderReference') orderReference: string,
    @Param('transactionReference') transactionReference: string,
    @Body() body: PayTransactionRequest,
  ): Promise<PaymentResponse> {
    return toResponse(
      valueOrThrow(
        await this.payTransaction.execute({
          orderReference,
          transactionReference,
          installments: body.installments,
          cardToken: body.cardToken,
          acceptanceToken: body.acceptanceToken,
          personalDataAuthToken: body.personalDataAuthToken,
        }),
      ),
    );
  }
}

function toResponse(payment: Payment): PaymentResponse {
  return {
    reference: payment.reference,
    status: payment.status,
    orderStatus: payment.orderStatus,
    amountInCents: payment.amountInCents,
    currency: payment.currency,
    installments: payment.installments ?? null,
    cardBrand: payment.cardBrand ?? null,
    cardLastFour: payment.cardLastFour ?? null,
    finalizedAt: payment.finalizedAt ?? null,
  };
}
