import PayWithCardButton from '@/features/payment/PayWithCardButton.tsx';
import Button from '@/shared/components/Button.tsx';
import ProductListLink from '@/shared/components/ProductListLink.tsx';
import { formatPrice } from '@/shared/formatPrice.ts';
import { calculateSubtotal, type CartLine } from './cartLine.ts';
import CartLineItem from './CartLineItem.tsx';
import CartSkeleton from './CartSkeleton.tsx';
import { useCartLines } from './useCartLines.ts';

const DEFAULT_CURRENCY = 'COP';

function CartPage() {
  const { lines, isPending, isError, retry } = useCartLines();

  return (
    <div className="page-container grid gap-8 py-8 md:py-12">
      <title>Tu compra | Shoes Star</title>
      <h1 className="font-display text-title uppercase">Tu compra</h1>
      {isError ? (
        <div role="alert" className="grid justify-items-start gap-6">
          <p>No pudimos cargar tu compra. Inténtalo de nuevo.</p>
          <Button onClick={retry}>Reintentar</Button>
        </div>
      ) : isPending ? (
        <CartSkeleton />
      ) : (
        <CartContent lines={lines} />
      )}
    </div>
  );
}

function CartContent({ lines }: { lines: CartLine[] }) {
  const currency =
    lines.find((line) => line.product)?.product?.currency ?? DEFAULT_CURRENCY;
  const canPay = lines.length > 0 && lines.every((line) => !line.issue);

  return (
    <div className="grid gap-8 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      {lines.length === 0 ? (
        <div className="grid content-start justify-items-start gap-2">
          <p>Tu compra está vacía.</p>
          <ProductListLink />
        </div>
      ) : (
        <ul>
          {lines.map((line) => (
            <CartLineItem key={line.item.variantId} line={line} />
          ))}
        </ul>
      )}
      <section
        aria-label="Subtotal de la compra"
        className="grid gap-4 self-start bg-surface p-gutter md:sticky md:top-8 md:p-gutter-wide"
      >
        <p className="flex flex-wrap justify-between gap-x-4 text-xl">
          <span>Subtotal</span>
          <span>{formatPrice(calculateSubtotal(lines), currency)}</span>
        </p>
        <PayWithCardButton disabled={!canPay} />
      </section>
    </div>
  );
}

export default CartPage;
