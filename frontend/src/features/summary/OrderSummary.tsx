import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import type { CartItem } from '@/features/cart/cartSlice.ts';
import type { Delivery } from '@/features/delivery/deliverySchema.ts';
import type { Card } from '@/features/payment/cardSchema.ts';
import { ApiError } from '@/shared/api/apiClient.ts';
import Backdrop from '@/shared/components/Backdrop.tsx';
import Button from '@/shared/components/Button.tsx';
import { formatPrice } from '@/shared/formatPrice.ts';
import InlineAlert from './InlineAlert.tsx';
import PaymentConfirmation from './PaymentConfirmation.tsx';
import PaymentDetails from './PaymentDetails.tsx';
import AmountsBreakdown from './AmountsBreakdown.tsx';
import { quoteQuery } from './summaryQueries.ts';

interface OrderSummaryProps {
  items: CartItem[];
  delivery: Delivery;
  card: Card;
}

function OrderSummary({ items, delivery, card }: OrderSummaryProps) {
  const {
    data: quote,
    error,
    isPending,
    refetch,
  } = useQuery(quoteQuery(items, delivery.cityId));
  const hasPurchaseChanged = error instanceof ApiError && error.status < 500;

  return (
    <Backdrop
      title="Resumen"
      backLabel="Entrega y tarjeta"
      backContent={<PaymentDetails delivery={delivery} card={card} />}
    >
      {isPending && (
        <div role="status">
          <span className="sr-only">Calculando el total</span>
          <div className="h-64 bg-ink/10 motion-safe:animate-pulse" />
        </div>
      )}
      {hasPurchaseChanged && (
        <InlineAlert
          action={
            <Link to="/cart" className="underline underline-offset-4">
              Ver compra
            </Link>
          }
        >
          Tu compra cambió. Revísala para continuar.
        </InlineAlert>
      )}
      {!hasPurchaseChanged && !quote && error && (
        <InlineAlert
          action={<Button onClick={() => void refetch()}>Reintentar</Button>}
        >
          No pudimos calcular el total. Inténtalo de nuevo.
        </InlineAlert>
      )}
      {!hasPurchaseChanged && quote && (
        <div className="grid gap-6">
          <AmountsBreakdown breakdown={quote} />
          <PaymentConfirmation
            total={formatPrice(quote.totalInCents, quote.currency)}
            card={card}
          />
        </div>
      )}
    </Backdrop>
  );
}

export default OrderSummary;
