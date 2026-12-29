import { ProductImageEntity } from './product-image.entity';
import { ProductImageMapper } from './product-image.mapper';

describe('ProductImageMapper', () => {
  it('turns a row of product_images into an image of the domain, without its product and position', () => {
    const entity = Object.assign(new ProductImageEntity(), {
      id: 'image-1',
      productId: 'product-1',
      imageKey: 'products/one.webp',
      altText: 'Tenis de perfil',
      position: 1,
      width: 800,
      height: 600,
    });

    expect(ProductImageMapper.toDomain(entity)).toEqual({
      key: 'products/one.webp',
      altText: 'Tenis de perfil',
      width: 800,
      height: 600,
    });
  });
});
