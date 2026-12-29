import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { ErrorResponse } from '../../../../shared/infrastructure/http/error.response';
import { valueOrThrow } from '../../../../shared/infrastructure/http/value-or-throw';
import { QuotePurchaseUseCase } from '../../application/use-cases/quote-purchase.use-case';
import { CreateQuoteRequest } from './create-quote.request';
import { QuoteResponse } from './quote.response';

@ApiTags('Cotizaciones')
@Controller('quotes')
export class QuotesController {
  constructor(private readonly quotePurchase: QuotePurchaseUseCase) {}

  @Post()
  @HttpCode(200)
  @ApiOperation({
    summary: 'Calcula el total de una compra',
    description:
      'Suma las tallas, la tarifa base y la tarifa de envío a la ciudad. No crea una orden, no reserva unidades ni comprueba que alcancen.',
  })
  @ApiOkResponse({
    description: 'Las tallas y los montos de la compra',
    type: QuoteResponse,
  })
  @ApiBadRequestResponse({
    description: 'Los datos no son válidos',
    type: ErrorResponse,
    example: {
      message: ['items must contain at least 1 elements'],
      error: 'Bad Request',
      statusCode: 400,
    },
  })
  @ApiNotFoundResponse({
    description:
      'Una talla no existe o su producto no se vende, o la ciudad no existe, con el código ORDER.CITY_NOT_FOUND',
    type: ErrorResponse,
    example: {
      message: 'Product variant 019b6a2e-7c1d-7a4e-9f3b-2d5c8e1a0b47 not found',
      error: 'Not Found',
      statusCode: 404,
      errorCode: 'ORDER.VARIANT_NOT_FOUND',
    },
  })
  async create(
    @Body() { items, cityId }: CreateQuoteRequest,
  ): Promise<QuoteResponse> {
    const quote = valueOrThrow(
      await this.quotePurchase.execute({
        cityId,
        lines: items.map(({ variantId, quantity }) => ({
          variantId,
          quantity,
        })),
      }),
    );

    return {
      items: quote.items.map((item) => ({
        variantId: item.variantId,
        productName: item.productName,
        size: item.size,
        quantity: item.quantity,
        unitPriceInCents: item.unitPriceInCents,
        totalInCents: item.totalInCents,
      })),
      subtotalInCents: quote.subtotalInCents,
      baseFeeInCents: quote.baseFeeInCents,
      deliveryFeeInCents: quote.deliveryFeeInCents,
      totalInCents: quote.totalInCents,
      currency: quote.currency,
    };
  }
}
