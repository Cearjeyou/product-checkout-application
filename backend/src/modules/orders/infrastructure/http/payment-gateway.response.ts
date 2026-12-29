import { ApiProperty } from '@nestjs/swagger';

export class PaymentGatewayResponse {
  @ApiProperty({
    description: 'URL base de la API de la pasarela de pago',
    example: 'https://sandbox.payment-gateway.example/v1',
  })
  url: string;

  @ApiProperty({
    description: 'Llave pública con la que el navegador tokeniza la tarjeta',
    example: 'example-public-key',
  })
  publicKey: string;

  @ApiProperty({
    description:
      'Llave pública RSA, en formato PEM, con la que el navegador cifra la tarjeta',
    example: '-----BEGIN PUBLIC KEY----- ... -----END PUBLIC KEY-----',
  })
  encryptionKey: string;
}
