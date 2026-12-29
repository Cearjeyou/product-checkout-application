import { Link } from 'react-router';
import { formatPrice } from '@/shared/formatPrice.ts';
import { formatAvailableUnits } from './formatAvailableUnits.ts';
import type { ProductSummary } from './product.ts';
import ProductPhoto from './ProductPhoto.tsx';

interface ProductCardProps {
  product: ProductSummary;
  isPriority: boolean;
}

function ProductCard({ product, isPriority }: ProductCardProps) {
  return (
    <article className="group relative grid content-start gap-3">
      <div className={product.isSoldOut ? 'opacity-60' : ''}>
        <ProductPhoto image={product.images[0]} isPriority={isPriority} />
      </div>
      {product.isSoldOut ? (
        <p className="absolute top-2 left-2 bg-ink px-2 py-1 text-xs text-canvas">
          Agotado
        </p>
      ) : (
        <ul
          aria-label="Tallas disponibles"
          className="flex flex-wrap gap-x-2 gap-y-1 border border-ink/20 px-2 py-1.5 text-xs tabular-nums"
        >
          {product.variants.map((variant) => (
            <li key={variant.id}>{variant.size}</li>
          ))}
        </ul>
      )}
      <div className="grid gap-1">
        <h2 className="font-medium wrap-break-word">
          <Link
            to={`/products/${product.id}`}
            className="underline-offset-4 group-hover:underline after:absolute after:inset-0"
          >
            {product.name}
          </Link>
        </h2>
        <p>{formatPrice(product.priceInCents, product.currency)}</p>
        {!product.isSoldOut && (
          <p className="text-sm text-muted">
            {formatAvailableUnits(product.availableUnits)}
          </p>
        )}
      </div>
    </article>
  );
}

export default ProductCard;
