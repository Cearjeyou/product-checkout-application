import { Link } from 'react-router';
import { formatPrice } from '@/shared/formatPrice.ts';
import { formatAvailableUnits } from './formatAvailableUnits.ts';
import type { ProductSummary, ProductVariantSummary } from './product.ts';
import ProductPhoto from './ProductPhoto.tsx';

interface ProductCardProps {
  product: ProductSummary;
  isPriority: boolean;
}

function ProductCard({ product, isPriority }: ProductCardProps) {
  return (
    <article className="group relative row-span-2 grid grid-rows-subgrid">
      <div className="grid grid-rows-[auto_1fr] border border-transparent bg-panel pb-2 transition duration-300 group-hover:border-accent group-hover:shadow-glow group-has-focus-visible:border-accent group-has-focus-visible:shadow-glow motion-reduce:transition-none">
        <div className="isolate overflow-hidden bg-photo">
          <div
            className={`mix-blend-multiply transition-transform duration-500 motion-safe:group-hover:scale-103 motion-safe:group-has-focus-visible:scale-103 ${product.isSoldOut ? 'opacity-55' : ''}`}
          >
            <ProductPhoto image={product.images[0]} isPriority={isPriority} />
          </div>
        </div>
        {product.isSoldOut ? (
          <p className="mx-2 grid min-h-16 place-items-center border border-dashed border-ink/30 p-2 text-center text-xs text-muted">
            Sin tallas
          </p>
        ) : (
          <CardSizes sizes={product.variants} />
        )}
      </div>
      {product.isSoldOut && (
        <p className="absolute top-2 left-2 bg-ink px-2 py-1 text-xs tracking-wide text-canvas uppercase">
          Agotado
        </p>
      )}
      <div className="grid content-start gap-1">
        <div className="grid gap-x-3 gap-y-1 md:flex md:justify-between">
          <h2 className="font-medium wrap-break-word">
            <Link
              to={`/products/${product.id}`}
              className="underline-offset-4 group-hover:underline after:absolute after:inset-0"
            >
              {product.name}
            </Link>
          </h2>
          <p className="font-medium whitespace-nowrap">
            {formatPrice(product.priceInCents, product.currency)}
          </p>
        </div>
        <p className="text-sm text-muted">
          {product.isSoldOut
            ? 'Sin unidades'
            : formatAvailableUnits(product.availableUnits)}
        </p>
      </div>
    </article>
  );
}

function CardSizes({ sizes }: { sizes: ProductVariantSummary[] }) {
  return (
    <div className="@container mx-2 border border-ink bg-canvas p-2">
      <p className="mb-1.5 text-xs tracking-wide uppercase">Tallas</p>
      <ul
        aria-label="Tallas disponibles"
        className="grid grid-cols-4 pt-px pl-px text-xs tabular-nums @min-[11rem]:auto-cols-fr @min-[11rem]:grid-flow-col @min-[11rem]:grid-cols-none"
      >
        {sizes.map(({ id, size }) => (
          <li
            key={id}
            className="-mt-px -ml-px border border-ink/20 py-1 text-center"
          >
            {size}
          </li>
        ))}
      </ul>
    </div>
  );
}

export default ProductCard;
