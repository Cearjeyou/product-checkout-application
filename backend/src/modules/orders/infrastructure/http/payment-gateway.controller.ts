import { Controller, Get } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Env } from '../../../../config/env.schema';
import { PaymentGatewayResponse } from './payment-gateway.response';

@ApiTags('Pagos')
@Controller('payment-gateway')
export class PaymentGatewayController {
  constructor(private readonly config: ConfigService<Env, true>) {}

  @Get()
  @ApiOperation({
    summary: 'Consulta cómo llamar a la pasarela desde el navegador',
    description:
      'Devuelve lo que el navegador necesita para enviar la tarjeta directamente a la pasarela, sin pasar por esta API.',
  })
  @ApiOkResponse({
    description: 'La dirección y la llave pública de la pasarela',
    type: PaymentGatewayResponse,
  })
  find(): PaymentGatewayResponse {
    return {
      url: this.config.get('PAYMENT_GATEWAY_BASE_URL', { infer: true }),
      publicKey: this.config.get('PAYMENT_GATEWAY_PUBLIC_KEY', { infer: true }),
    };
  }
}
