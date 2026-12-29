import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';
import { LowerCase } from './lower-case.decorator';
import { OrderItemRequest } from './order-item.request';
import { OrderItems } from './order-items.decorator';

export class CreateQuoteRequest {
  @OrderItems()
  items: OrderItemRequest[];

  @ApiProperty({
    description: 'Identificador de la ciudad de destino',
    format: 'uuid',
  })
  @LowerCase()
  @IsUUID()
  cityId: string;
}
