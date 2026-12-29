import { ApiProperty } from '@nestjs/swagger';
import { OrderStatus } from '../../domain/order-status';

export class CancellationResponse {
  @ApiProperty({ description: 'Número de la orden', example: 'ORD-7K3M9QX2TV' })
  reference: string;

  @ApiProperty({
    description: 'Estado de la orden',
    enum: Object.values(OrderStatus),
    example: OrderStatus.Cancelled,
  })
  status: OrderStatus;
}
