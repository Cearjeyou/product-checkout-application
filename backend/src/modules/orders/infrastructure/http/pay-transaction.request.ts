import { ApiProperty } from '@nestjs/swagger';
import { IsInt, IsNotEmpty, IsString, Max, Min } from 'class-validator';

const MAX_INSTALLMENTS = 36;

export class PayTransactionRequest {
  @ApiProperty({
    description:
      'Token de la tarjeta, que el frontend obtiene de la pasarela de pago',
    example: 'example-card-token',
  })
  @IsString()
  @IsNotEmpty()
  cardToken: string;

  @ApiProperty({
    description: 'Número de cuotas',
    minimum: 1,
    maximum: MAX_INSTALLMENTS,
    example: 1,
  })
  @IsInt()
  @Min(1)
  @Max(MAX_INSTALLMENTS)
  installments: number;

  @ApiProperty({
    description:
      'Token del contrato de términos de la pasarela que aceptó el comprador',
    example: 'example-acceptance-token',
  })
  @IsString()
  @IsNotEmpty()
  acceptanceToken: string;

  @ApiProperty({
    description:
      'Token del contrato de tratamiento de datos de la pasarela que aceptó el comprador',
    example: 'example-personal-data-token',
  })
  @IsString()
  @IsNotEmpty()
  personalDataAuthToken: string;
}
