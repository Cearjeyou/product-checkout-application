import { ProductVariant } from '../../domain/product-variant';
import { Stock } from '../../domain/stock';
import type { ProductVariantEntity } from './product-variant.entity';

export class ProductVariantMapper {
  static toDomain(entity: ProductVariantEntity): ProductVariant {
    const stock = entity.stock
      ? new Stock(entity.stock.quantity, entity.stock.reservedQuantity)
      : undefined;

    return new ProductVariant(entity.id, entity.size, stock);
  }
}
