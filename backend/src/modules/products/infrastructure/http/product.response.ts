import { ApiProperty } from '@nestjs/swagger';

export class ProductImageResponse {
  @ApiProperty({
    description: 'Dirección de la imagen',
    example: 'https://images.example.com/products/tenis-nube-running-1.webp',
  })
  url: string;

  @ApiProperty({ description: 'Texto alternativo de la imagen' })
  altText: string;

  @ApiProperty({ description: 'Ancho en píxeles', example: 800 })
  width: number;

  @ApiProperty({ description: 'Alto en píxeles', example: 800 })
  height: number;
}

export class ProductVariantSummaryResponse {
  @ApiProperty({ description: 'Identificador de la talla', format: 'uuid' })
  id: string;

  @ApiProperty({ description: 'Talla, entera o media', example: '38.5' })
  size: string;
}

export class ProductVariantResponse extends ProductVariantSummaryResponse {
  @ApiProperty({
    description:
      'Unidades disponibles de la talla, sin contar las reservadas por órdenes pendientes',
    example: 4,
  })
  availableUnits: number;

  @ApiProperty({
    description:
      'Indica si la talla está agotada: no tiene unidades disponibles',
    example: false,
  })
  isSoldOut: boolean;
}

export class ProductSummaryResponse {
  @ApiProperty({ description: 'Identificador del producto', format: 'uuid' })
  id: string;

  @ApiProperty({
    description: 'Nombre del producto',
    example: 'Tenis Nube Running',
  })
  name: string;

  @ApiProperty({
    description: 'Precio unitario en centavos',
    example: 45990000,
  })
  priceInCents: number;

  @ApiProperty({ description: 'Moneda, código ISO 4217', example: 'COP' })
  currency: string;

  @ApiProperty({
    description: 'Unidades disponibles del producto, sumando todas sus tallas',
    example: 37,
  })
  availableUnits: number;

  @ApiProperty({
    description: 'Indica si el producto está agotado en todas sus tallas',
    example: false,
  })
  isSoldOut: boolean;

  @ApiProperty({
    description: 'Imágenes del producto en orden. La primera es la principal',
    type: [ProductImageResponse],
  })
  images: ProductImageResponse[];

  @ApiProperty({
    description: 'Tallas con unidades disponibles, ordenadas por talla',
    type: [ProductVariantSummaryResponse],
  })
  variants: ProductVariantSummaryResponse[];
}

export class ProductResponse extends ProductSummaryResponse {
  @ApiProperty({ description: 'Descripción del producto' })
  description: string;

  @ApiProperty({
    description:
      'Todas las tallas del producto, ordenadas por talla, con sus unidades disponibles',
    type: [ProductVariantResponse],
  })
  declare variants: ProductVariantResponse[];
}

export class ProductListResponse {
  @ApiProperty({
    description: 'Productos de la página, ordenados por nombre',
    type: [ProductSummaryResponse],
  })
  data: ProductSummaryResponse[];

  @ApiProperty({ description: 'Total de productos que se venden', example: 21 })
  total: number;

  @ApiProperty({
    description: 'Cantidad máxima de productos de la página',
    example: 20,
  })
  limit: number;

  @ApiProperty({
    description: 'Cantidad de productos que se saltaron desde el primero',
    example: 0,
  })
  offset: number;
}
