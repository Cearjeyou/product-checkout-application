import { ApiProperty } from '@nestjs/swagger';
import { CardBrand } from '../../domain/card-brand';
import { OrderStatus } from '../../domain/order-status';
import { TransactionStatus } from '../../domain/transaction-status';

export class PaymentResponse {
  @ApiProperty({
    description: 'Número de la transacción',
    example: 'TRX-B4N8WZ6HRC',
  })
  reference: string;

  @ApiProperty({
    description:
      'Estado de la transacción. PENDING hasta que la pasarela da el resultado. CANCELLED si la orden se cerró antes de enviarla',
    enum: Object.values(TransactionStatus),
    example: TransactionStatus.Pending,
  })
  status: TransactionStatus;

  @ApiProperty({
    description: 'Estado de la orden. PAID cuando el pago aprobado la cierra',
    enum: Object.values(OrderStatus),
    example: OrderStatus.Pending,
  })
  orderStatus: OrderStatus;

  @ApiProperty({ description: 'Monto, en centavos', example: 93080000 })
  amountInCents: number;

  @ApiProperty({ description: 'Moneda, código ISO 4217', example: 'COP' })
  currency: string;

  @ApiProperty({
    description: 'Número de cuotas. Vacío si el pago no se ha enviado',
    type: Number,
    nullable: true,
    example: 1,
  })
  installments: number | null;

  @ApiProperty({
    description: 'Marca de la tarjeta',
    enum: Object.values(CardBrand),
    nullable: true,
    example: CardBrand.Visa,
  })
  cardBrand: CardBrand | null;

  @ApiProperty({
    description: 'Últimos cuatro dígitos de la tarjeta',
    type: String,
    nullable: true,
    example: '4242',
  })
  cardLastFour: string | null;

  @ApiProperty({
    description: 'Momento en que la transacción llegó a su estado final',
    type: Date,
    nullable: true,
    example: null,
  })
  finalizedAt: Date | null;
}
