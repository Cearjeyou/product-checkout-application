import { getMetadataArgsStorage } from 'typeorm';
import { ProductVariantEntity } from './product-variant.entity';
import { ProductEntity } from './product.entity';

describe('relation between a variant and its product', () => {
  it('joins the variant to its product through product_id', () => {
    const { relations, joinColumns } = getMetadataArgsStorage();
    const [relation] = relations.filter(
      ({ target, propertyName }) =>
        target === ProductVariantEntity && propertyName === 'product',
    );

    expect((relation.type as () => unknown)()).toBe(ProductEntity);
    expect(
      joinColumns.find(({ target }) => target === ProductVariantEntity),
    ).toMatchObject({ propertyName: 'product', name: 'product_id' });
  });
});
