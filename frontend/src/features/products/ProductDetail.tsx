import AddToCartForm from '@/features/cart/AddToCartForm.tsx';
import { formatPrice } from '@/shared/formatPrice.ts';
import { formatAvailableUnits } from './formatAvailableUnits.ts';
import type { Product } from './product.ts';
import ProductGallery from './ProductGallery.tsx';

interface ProductDetailProps {
  product: Product;
}

function ProductDetail({ product }: ProductDetailProps) {
  return (
    <article className="product-detail">
      <ProductGallery images={product.images} />
      <div className="grid content-start gap-6 md:sticky md:top-8 md:self-start">
        <h1 className="font-display text-title wrap-break-word uppercase">
          {product.name}
        </h1>
        <div className="grid gap-1">
          <p className="text-xl">
            {formatPrice(product.priceInCents, product.currency)}
          </p>
          {product.isSoldOut ? (
            <p className="justify-self-start bg-ink px-2 py-1 text-sm text-canvas">
              Agotado
            </p>
          ) : (
            <p className="text-muted">
              {formatAvailableUnits(product.availableUnits)}
            </p>
          )}
        </div>
        <p className="max-w-prose">{product.description}</p>
        <AddToCartForm product={product} />
      </div>
    </article>
  );
}

export default ProductDetail;
