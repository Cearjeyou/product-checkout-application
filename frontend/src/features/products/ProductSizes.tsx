import type { ProductVariant } from './product.ts';

interface ProductSizesProps {
  variants: ProductVariant[];
}

function ProductSizes({ variants }: ProductSizesProps) {
  return (
    <section className="grid gap-3">
      <h2 className="font-medium">Tallas</h2>
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(6rem,1fr))] gap-2">
        {variants.map((variant) => (
          <li
            key={variant.id}
            className={`grid gap-1 border px-3 py-2 ${variant.isSoldOut ? 'border-dashed border-ink/30 text-ink/65' : 'border-ink'}`}
          >
            <span className="font-medium tabular-nums">{variant.size}</span>
            <span className="text-xs">{formatVariantUnits(variant)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function formatVariantUnits({ availableUnits, isSoldOut }: ProductVariant) {
  if (isSoldOut) {
    return 'Agotada';
  }

  return availableUnits === 1 ? '1 unidad' : `${availableUnits} unidades`;
}

export default ProductSizes;
