import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import {
  PRODUCT_REPOSITORY,
  type ProductRepository,
} from './application/ports/product.repository';
import { GetProductUseCase } from './application/use-cases/get-product.use-case';
import { ListProductsUseCase } from './application/use-cases/list-products.use-case';
import { ProductsController } from './infrastructure/http/products.controller';
import { ProductImageEntity } from './infrastructure/persistence/product-image.entity';
import { ProductVariantEntity } from './infrastructure/persistence/product-variant.entity';
import { ProductEntity } from './infrastructure/persistence/product.entity';
import { StockEntity } from './infrastructure/persistence/stock.entity';
import { TypeOrmProductRepository } from './infrastructure/persistence/typeorm-product.repository';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      ProductEntity,
      ProductVariantEntity,
      ProductImageEntity,
      StockEntity,
    ]),
  ],
  controllers: [ProductsController],
  providers: [
    { provide: PRODUCT_REPOSITORY, useClass: TypeOrmProductRepository },
    {
      provide: ListProductsUseCase,
      useFactory: (products: ProductRepository) =>
        new ListProductsUseCase(products),
      inject: [PRODUCT_REPOSITORY],
    },
    {
      provide: GetProductUseCase,
      useFactory: (products: ProductRepository) =>
        new GetProductUseCase(products),
      inject: [PRODUCT_REPOSITORY],
    },
  ],
})
export class ProductsModule {}
