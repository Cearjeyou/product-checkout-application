import type { ProductVariant } from './product.ts';

interface ProductSizesProps {
  variants: ProductVariant[];
  selectedId?: string;
  onSelect: (variantId: string) => void;
}

function ProductSizes({ variants, selectedId, onSelect }: ProductSizesProps) {
  return (
    <fieldset>
      <legend className="mb-3 font-medium">Tallas</legend>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(6rem,1fr))] gap-2">
        {variants.map((variant) => (
          <label
            key={variant.id}
            className="relative grid cursor-pointer gap-1 border border-ink px-3 py-2 transition-colors hover:bg-surface has-checked:bg-ink has-checked:text-canvas has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-muted has-disabled:cursor-not-allowed has-disabled:border-dashed has-disabled:border-ink/30 has-disabled:bg-transparent has-disabled:text-ink/65"
          >
            <input
              type="radio"
              name="size"
              value={variant.id}
              checked={variant.id === selectedId}
              disabled={variant.isSoldOut}
              onChange={() => onSelect(variant.id)}
              className="sr-only"
            />
            <span className="font-medium tabular-nums">{variant.size}</span>{' '}
            <span className="text-xs">{formatVariantUnits(variant)}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function formatVariantUnits({ availableUnits, isSoldOut }: ProductVariant) {
  if (isSoldOut) {
    return 'Agotada';
  }

  return availableUnits === 1 ? '1 unidad' : `${availableUnits} unidades`;
}

export default ProductSizes;
