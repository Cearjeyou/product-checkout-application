import type { ProductImage } from '../../domain/product-image';
import type { ProductImageEntity } from './product-image.entity';

export class ProductImageMapper {
  static toDomain(entity: ProductImageEntity): ProductImage {
    return {
      key: entity.imageKey,
      altText: entity.altText,
      width: entity.width,
      height: entity.height,
    };
  }
}
