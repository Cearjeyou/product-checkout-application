import { ApiProperty } from '@nestjs/swagger';
import { IsInt, IsUUID, Max, Min } from 'class-validator';
import { LowerCase } from './lower-case.decorator';

export class OrderItemRequest {
  @ApiProperty({ description: 'Identificador de la talla', format: 'uuid' })
  @LowerCase()
  @IsUUID()
  variantId: string;

  @ApiProperty({
    description: 'Unidades de la talla',
    minimum: 1,
    maximum: 10,
    example: 2,
  })
  @IsInt()
  @Min(1)
  @Max(10)
  quantity: number;
}
