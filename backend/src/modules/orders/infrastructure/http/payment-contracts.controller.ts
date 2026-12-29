import { Controller, Get, UseInterceptors } from '@nestjs/common';
import {
  ApiOkResponse,
  ApiOperation,
  ApiServiceUnavailableResponse,
  ApiTags,
} from '@nestjs/swagger';
import { CacheControlInterceptor } from '../../../../shared/infrastructure/http/cache-control.interceptor';
import { ErrorResponse } from '../../../../shared/infrastructure/http/error.response';
import { valueOrThrow } from '../../../../shared/infrastructure/http/value-or-throw';
import { GetPaymentContractsUseCase } from '../../application/use-cases/get-payment-contracts.use-case';
import { PaymentContractsResponse } from './payment-contracts.response';

@ApiTags('Pagos')
@Controller('payment-contracts')
export class PaymentContractsController {
  constructor(private readonly getContracts: GetPaymentContractsUseCase) {}

  @Get()
  @UseInterceptors(new CacheControlInterceptor('no-store'))
  @ApiOperation({
    summary: 'Consulta los contratos que el comprador acepta para pagar',
    description:
      'Devuelve la dirección y el token de cada contrato de la pasarela de pago.',
  })
  @ApiOkResponse({
    description: 'Los dos contratos',
    type: PaymentContractsResponse,
  })
  @ApiServiceUnavailableResponse({
    description: 'La pasarela no entregó los contratos',
    type: ErrorResponse,
    example: {
      message: 'The payment gateway did not give its contracts',
      error: 'Service Unavailable',
      statusCode: 503,
      errorCode: 'PAYMENT.CONTRACTS_UNAVAILABLE',
    },
  })
  async find(): Promise<PaymentContractsResponse> {
    const { terms, personalData } = valueOrThrow(
      await this.getContracts.execute(),
    );

    return {
      terms: { url: terms.url, token: terms.token },
      personalData: { url: personalData.url, token: personalData.token },
    };
  }
}
