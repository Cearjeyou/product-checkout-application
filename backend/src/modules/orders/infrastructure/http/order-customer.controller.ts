import { Controller, Get, Param } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { valueOrThrow } from '../../../../shared/infrastructure/http/value-or-throw';
import { GetOrderCustomerUseCase } from '../../application/use-cases/get-order-customer.use-case';
import { OrderCustomerResponse } from './order-customer.response';
import { OrderQuery } from './order-query.decorator';

@ApiTags('Clientes')
@Controller('orders/:orderReference/customer')
export class OrderCustomerController {
  constructor(private readonly getCustomer: GetOrderCustomerUseCase) {}

  @Get()
  @OrderQuery()
  @ApiOperation({
    summary: 'Consulta el cliente de una orden',
    description:
      'Devuelve los datos de contacto que se escribieron en esa orden, aunque el cliente haya usado otros en otra compra.',
  })
  @ApiOkResponse({
    description: 'El cliente de la orden',
    type: OrderCustomerResponse,
  })
  async find(
    @Param('orderReference') orderReference: string,
  ): Promise<OrderCustomerResponse> {
    const { name, document, email, phone } = valueOrThrow(
      await this.getCustomer.execute(orderReference),
    );

    return {
      name,
      documentType: document.type,
      documentNumber: document.maskedNumber,
      email,
      phone,
    };
  }
}
