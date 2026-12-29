import { ApiProperty } from '@nestjs/swagger';

export class PaymentContractResponse {
  @ApiProperty({
    description: 'Dirección del documento',
    example: 'https://contracts.payment-gateway.example/terms.pdf',
  })
  url: string;

  @ApiProperty({
    description: 'Token que se envía con el pago al aceptar el contrato',
    example: 'example-acceptance-token',
  })
  token: string;
}

export class PaymentContractsResponse {
  @ApiProperty({ description: 'Contrato de términos de la pasarela' })
  terms: PaymentContractResponse;

  @ApiProperty({
    description: 'Contrato de tratamiento de datos personales de la pasarela',
  })
  personalData: PaymentContractResponse;
}
