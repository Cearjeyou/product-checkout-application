import { applyDecorators } from '@nestjs/common';
import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  ValidateNested,
} from 'class-validator';
import { OrderItemRequest } from './order-item.request';

export const OrderItems = () =>
  applyDecorators(
    ApiProperty({
      description: 'Tallas que se compran, sin repetir ninguna',
      type: [OrderItemRequest],
      minItems: 1,
      maxItems: 20,
    }),
    IsArray(),
    ArrayMinSize(1),
    ArrayMaxSize(20),
    ArrayUnique((item?: OrderItemRequest) => item?.variantId, {
      message: 'items must not repeat a variantId',
    }),
    ValidateNested({ each: true }),
    Type(() => OrderItemRequest),
  );
