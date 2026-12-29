import { Controller, Get, Param, ParseUUIDPipe, Query } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  ApiBadRequestResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import type { Env } from '../../../../config/env.schema';
import { ErrorResponse } from '../../../../shared/infrastructure/http/error.response';
import { valueOrThrow } from '../../../../shared/infrastructure/http/value-or-throw';
import { GetProductUseCase } from '../../application/use-cases/get-product.use-case';
import { ListProductsUseCase } from '../../application/use-cases/list-products.use-case';
import type { Product } from '../../domain/product';
import { ListProductsQuery } from './list-products.query';
import {
  ProductImageResponse,
  ProductListResponse,
  ProductResponse,
  ProductSummaryResponse,
} from './product.response';

@ApiTags('Productos')
@Controller('products')
export class ProductsController {
  private readonly imagesBaseUrl: string;

  constructor(
    private readonly listProducts: ListProductsUseCase,
    private readonly getProduct: GetProductUseCase,
    config: ConfigService<Env, true>,
  ) {
    this.imagesBaseUrl = config.get('PRODUCT_IMAGES_BASE_URL', { infer: true });
  }

  @Get()
  @ApiOperation({ summary: 'Lista los productos que se venden' })
  @ApiOkResponse({
    description:
      'Una página de productos, ordenados por nombre, con el total de productos',
    type: ProductListResponse,
  })
  @ApiBadRequestResponse({
    description: 'Un parámetro de la consulta no es válido',
    type: ErrorResponse,
    example: {
      message: ['limit must not be greater than 100'],
      error: 'Bad Request',
      statusCode: 400,
    },
  })
  async list(
    @Query() { limit, offset }: ListProductsQuery,
  ): Promise<ProductListResponse> {
    const page = valueOrThrow(
      await this.listProducts.execute({ limit, offset }),
    );

    return {
      data: page.products.map((product) => this.toSummary(product)),
      total: page.total,
      limit,
      offset,
    };
  }

  @Get(':id')
  @ApiOperation({ summary: 'Consulta un producto' })
  @ApiParam({
    name: 'id',
    description: 'Identificador del producto',
    format: 'uuid',
  })
  @ApiOkResponse({
    description:
      'El producto, con su descripción y las unidades disponibles de cada talla',
    type: ProductResponse,
  })
  @ApiBadRequestResponse({
    description: 'El identificador no es un UUID',
    type: ErrorResponse,
    example: {
      message: 'Validation failed (uuid is expected)',
      error: 'Bad Request',
      statusCode: 400,
    },
  })
  @ApiNotFoundResponse({
    description: 'El producto no existe o no se vende',
    type: ErrorResponse,
    example: {
      message: 'Product not found',
      error: 'Not Found',
      statusCode: 404,
      errorCode: 'PRODUCT.NOT_FOUND',
    },
  })
  async get(@Param('id', ParseUUIDPipe) id: string): Promise<ProductResponse> {
    const product = valueOrThrow(await this.getProduct.execute(id));

    return {
      id: product.id,
      name: product.name,
      description: product.description,
      priceInCents: product.priceInCents,
      currency: product.currency,
      availableUnits: product.availableUnits,
      isSoldOut: product.isSoldOut,
      images: this.toImages(product),
      variants: product.variants.map((variant) => ({
        id: variant.id,
        size: variant.size,
        availableUnits: variant.availableUnits,
        isSoldOut: variant.isSoldOut,
      })),
    };
  }

  private toSummary(product: Product): ProductSummaryResponse {
    return {
      id: product.id,
      name: product.name,
      priceInCents: product.priceInCents,
      currency: product.currency,
      availableUnits: product.availableUnits,
      isSoldOut: product.isSoldOut,
      images: this.toImages(product),
      variants: product.availableVariants.map(({ id, size }) => ({ id, size })),
    };
  }

  private toImages(product: Product): ProductImageResponse[] {
    return product.images.map((image) => ({
      url: `${this.imagesBaseUrl}/${image.key}`,
      altText: image.altText,
      width: image.width,
      height: image.height,
    }));
  }
}
