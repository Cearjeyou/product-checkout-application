import { ApiProperty } from '@nestjs/swagger';
import { OrderStatus } from '../../domain/order-status';
import { TransactionStatus } from '../../domain/transaction-status';

export class OrderTransactionResponse {
  @ApiProperty({
    description: 'Número de la transacción',
    example: 'TRX-B4N8WZ6HRC',
  })
  reference: string;

  @ApiProperty({
    description: 'Estado de la transacción',
    enum: Object.values(TransactionStatus),
    example: TransactionStatus.Pending,
  })
  status: TransactionStatus;
}

export class OrderSummaryResponse {
  @ApiProperty({ description: 'Número de la orden', example: 'ORD-7K3M9QX2TV' })
  reference: string;

  @ApiProperty({
    description: 'Estado de la orden',
    enum: Object.values(OrderStatus),
    example: OrderStatus.Pending,
  })
  status: OrderStatus;

  @ApiProperty({
    description: 'Suma de los productos, en centavos',
    example: 91980000,
  })
  subtotalInCents: number;

  @ApiProperty({ description: 'Tarifa base, en centavos', example: 300000 })
  baseFeeInCents: number;

  @ApiProperty({ description: 'Tarifa de envío, en centavos', example: 800000 })
  deliveryFeeInCents: number;

  @ApiProperty({
    description: 'Total a pagar, en centavos',
    example: 93080000,
  })
  totalInCents: number;

  @ApiProperty({ description: 'Moneda, código ISO 4217', example: 'COP' })
  currency: string;

  @ApiProperty({
    description:
      'Hora límite para pagar. Hasta entonces se reservan las unidades',
    example: '2026-12-29T03:15:00.000Z',
  })
  expiresAt: Date;

  @ApiProperty({ description: 'Última transacción de la orden' })
  transaction: OrderTransactionResponse;
}

export class OrderResponse extends OrderSummaryResponse {
  @ApiProperty({
    description:
      'Token para pagar y consultar la orden, en la cabecera Authorization como Bearer',
    example: 'example-access-token',
  })
  accessToken: string;
}

export class OrderItemResponse {
  @ApiProperty({
    description: 'Nombre del producto al momento de la compra',
    example: 'Tenis Nube Running',
  })
  productName: string;

  @ApiProperty({ description: 'Talla', example: '40' })
  size: string;

  @ApiProperty({ description: 'Unidades compradas', example: 2 })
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

export class OrderDetailResponse extends OrderSummaryResponse {
  @ApiProperty({
    description: 'Tallas de la orden',
    type: [OrderItemResponse],
  })
  items: OrderItemResponse[];
}
