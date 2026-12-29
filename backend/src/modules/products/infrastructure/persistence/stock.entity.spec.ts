import { getMetadataArgsStorage } from 'typeorm';
import { ProductVariantEntity } from './product-variant.entity';
import { StockEntity } from './stock.entity';

type InverseSide = (entity: Record<string, string>) => string;

function relationOf(target: object, propertyName: string) {
  const [relation] = getMetadataArgsStorage().relations.filter(
    (candidate) =>
      candidate.target === target && candidate.propertyName === propertyName,
  );

  return {
    type: (relation.type as () => unknown)(),
    inverseSide: (relation.inverseSideProperty as InverseSide)({
      stock: 'stock',
      variant: 'variant',
    }),
  };
}

describe('relation between a variant and its stock', () => {
  it('joins the row of stocks to its variant through product_variant_id', () => {
    expect(relationOf(StockEntity, 'variant')).toEqual({
      type: ProductVariantEntity,
      inverseSide: 'stock',
    });
    expect(
      getMetadataArgsStorage().joinColumns.find(
        (column) => column.target === StockEntity,
      ),
    ).toMatchObject({ propertyName: 'variant', name: 'product_variant_id' });
  });

  it('gives the variant its row of stocks', () => {
    expect(relationOf(ProductVariantEntity, 'stock')).toEqual({
      type: StockEntity,
      inverseSide: 'variant',
    });
  });
});
