import { Navigate } from 'react-router';
import { useAppSelector } from '@/app/hooks.ts';
import { selectCartItems } from '@/features/cart/cartSlice.ts';
import { selectDelivery } from '@/features/delivery/deliverySlice.ts';
import { useCard } from '@/features/payment/cardContext.ts';
import { CARD_STEP_STATE } from '@/features/payment/checkoutSteps.ts';
import OrderSummary from './OrderSummary.tsx';

function SummaryPage() {
  const items = useAppSelector(selectCartItems);
  const delivery = useAppSelector(selectDelivery);
  const { card } = useCard();

  if (items.length === 0 || !delivery) {
    return <Navigate to="/cart" replace />;
  }

  if (!card) {
    return <Navigate to="/cart" state={CARD_STEP_STATE} replace />;
  }

  return (
    <div className="page-container py-8 md:py-12">
      <title>Resumen | Shoes Star</title>
      <div className="mx-auto grid max-w-2xl gap-8">
        <h1 className="font-display text-title uppercase">
          Confirma tu compra
        </h1>
        <OrderSummary items={items} delivery={delivery} card={card} />
      </div>
    </div>
  );
}

export default SummaryPage;
