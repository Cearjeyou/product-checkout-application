import { Controller, Get } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  ApiOkResponse,
  ApiOperation,
  ApiServiceUnavailableResponse,
  ApiTags,
} from '@nestjs/swagger';
import type { Env } from '../../../../config/env.schema';
import { ErrorResponse } from '../../../../shared/infrastructure/http/error.response';
import { valueOrThrow } from '../../../../shared/infrastructure/http/value-or-throw';
import { GetCardEncryptionKeyUseCase } from '../../application/use-cases/get-card-encryption-key.use-case';
import { PaymentGatewayResponse } from './payment-gateway.response';

@ApiTags('Pagos')
@Controller('payment-gateway')
export class PaymentGatewayController {
  constructor(
    private readonly config: ConfigService<Env, true>,
    private readonly getEncryptionKey: GetCardEncryptionKeyUseCase,
  ) {}

  @Get()
  @ApiOperation({
    summary: 'Consulta cómo llamar a la pasarela desde el navegador',
    description:
      'Devuelve lo que el navegador necesita para enviar la tarjeta directamente a la pasarela, sin pasar por esta API.',
  })
  @ApiOkResponse({
    description:
      'La dirección y la llave pública de la pasarela, y la llave con la que se cifra la tarjeta',
    type: PaymentGatewayResponse,
  })
  @ApiServiceUnavailableResponse({
    description:
      'La pasarela no entregó la llave con la que se cifra la tarjeta',
    type: ErrorResponse,
    example: {
      message: 'The payment gateway did not give its encryption key',
      error: 'Service Unavailable',
      statusCode: 503,
      errorCode: 'PAYMENT.ENCRYPTION_KEY_UNAVAILABLE',
    },
  })
  async find(): Promise<PaymentGatewayResponse> {
    return {
      url: this.config.get('PAYMENT_GATEWAY_BASE_URL', { infer: true }),
      publicKey: this.config.get('PAYMENT_GATEWAY_PUBLIC_KEY', { infer: true }),
      encryptionKey: valueOrThrow(await this.getEncryptionKey.execute()),
    };
  }
}
