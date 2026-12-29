import { ApiProperty } from '@nestjs/swagger';

export class QuoteItemResponse {
  @ApiProperty({ description: 'Identificador de la talla', format: 'uuid' })
  variantId: string;

  @ApiProperty({
    description: 'Nombre del producto',
    example: 'Tenis Nube Running',
  })
  productName: string;

  @ApiProperty({ description: 'Talla', example: '40' })
  size: string;

  @ApiProperty({ description: 'Unidades', example: 2 })
  quantity: number;

  @ApiProperty({
    description: 'Precio de una unidad, en centavos',
    example: 45990000,
  })
  unitPriceInCents: number;

  @ApiProperty({
    description: 'Precio de todas las unidades, en centavos',
    example: 91980000,
  })
  totalInCents: number;
}

export class QuoteResponse {
  @ApiProperty({
    description: 'Tallas de la compra',
    type: [QuoteItemResponse],
  })
  items: QuoteItemResponse[];

  @ApiProperty({
    description: 'Suma de las tallas, en centavos',
    example: 91980000,
  })
  subtotalInCents: number;

  @ApiProperty({ description: 'Tarifa base, en centavos', example: 300000 })
  baseFeeInCents: number;

  @ApiProperty({
    description: 'Tarifa de envío a la ciudad, en centavos',
    example: 800000,
  })
  deliveryFeeInCents: number;

  @ApiProperty({ description: 'Total a pagar, en centavos', example: 93080000 })
  totalInCents: number;

  @ApiProperty({ description: 'Moneda, código ISO 4217', example: 'COP' })
  currency: string;
}
