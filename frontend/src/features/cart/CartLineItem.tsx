import { Link } from 'react-router';
import { useAppDispatch } from '@/app/hooks.ts';
import ProductPhoto from '@/features/products/ProductPhoto.tsx';
import { formatPrice } from '@/shared/formatPrice.ts';
import type { CartLine } from './cartLine.ts';
import { itemRemoved } from './cartSlice.ts';
import QuantityControl from './QuantityControl.tsx';

interface CartLineItemProps {
  line: CartLine;
}

function CartLineItem({ line }: CartLineItemProps) {
  const { item, product, variant, issue } = line;
  const dispatch = useAppDispatch();
  const label = product
    ? [product.name, variant && `talla ${variant.size}`]
        .filter(Boolean)
        .join(', ')
    : 'producto no disponible';

  return (
    <li className="grid grid-cols-[6rem_minmax(0,1fr)] gap-4 border-b border-ink/20 py-6 first:pt-0 md:grid-cols-[8rem_minmax(0,1fr)]">
      <ProductPhoto image={product?.images[0]} isPriority />
      <div className="grid content-start gap-2">
        {product && (
          <h2 className="font-medium wrap-break-word">
            <Link
              to={`/products/${product.id}`}
              className="underline-offset-4 hover:underline"
            >
              {product.name}
            </Link>
          </h2>
        )}
        {variant && <p className="text-sm">Talla {variant.size}</p>}
        {product && (
          <p>{formatPrice(product.priceInCents, product.currency)}</p>
        )}
        {issue && <p className="text-sm text-danger">{issue}</p>}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          {variant && !variant.isSoldOut && (
            <QuantityControl
              item={item}
              availableUnits={variant.availableUnits}
              label={label}
            />
          )}
          <button
            type="button"
            aria-label={`Quitar ${label}`}
            onClick={() => dispatch(itemRemoved(item.variantId))}
            className="min-h-control cursor-pointer text-sm underline underline-offset-4"
          >
            Quitar
          </button>
        </div>
      </div>
    </li>
  );
}

export default CartLineItem;
