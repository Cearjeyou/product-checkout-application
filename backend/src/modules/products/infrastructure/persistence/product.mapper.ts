import { Product } from '../../domain/product';
import type { ProductImageEntity } from './product-image.entity';
import { ProductImageMapper } from './product-image.mapper';
import type { ProductVariantEntity } from './product-variant.entity';
import { ProductVariantMapper } from './product-variant.mapper';
import type { ProductEntity } from './product.entity';

export class ProductMapper {
  static toDomain(
    entity: ProductEntity,
    variants: ProductVariantEntity[],
    images: ProductImageEntity[],
  ): Product {
    return new Product({
      id: entity.id,
      name: entity.name,
      description: entity.description,
      priceInCents: entity.priceInCents,
      currency: entity.currency,
      images: images.map((image) => ProductImageMapper.toDomain(image)),
      variants: variants.map((variant) =>
        ProductVariantMapper.toDomain(variant),
      ),
    });
  }
}
