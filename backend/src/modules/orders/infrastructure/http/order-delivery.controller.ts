import { Controller, Get, Param } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { valueOrThrow } from '../../../../shared/infrastructure/http/value-or-throw';
import { GetOrderDeliveryUseCase } from '../../application/use-cases/get-order-delivery.use-case';
import { OrderDeliveryResponse } from './order-delivery.response';
import { OrderQuery } from './order-query.decorator';

@ApiTags('Entregas')
@Controller('orders/:orderReference/delivery')
export class OrderDeliveryController {
  constructor(private readonly getDelivery: GetOrderDeliveryUseCase) {}

  @Get()
  @OrderQuery()
  @ApiOperation({ summary: 'Consulta la entrega de una orden' })
  @ApiOkResponse({
    description: 'La entrega de la orden',
    type: OrderDeliveryResponse,
  })
  async find(
    @Param('orderReference') orderReference: string,
  ): Promise<OrderDeliveryResponse> {
    const delivery = valueOrThrow(
      await this.getDelivery.execute(orderReference),
    );

    return {
      status: delivery.status,
      recipientName: delivery.recipientName,
      recipientPhone: delivery.recipientPhone,
      department: delivery.department,
      city: delivery.city,
      addressLine: delivery.addressLine,
      additionalDetails: delivery.additionalDetails ?? null,
      assignedAt: delivery.assignedAt ?? null,
    };
  }
}
