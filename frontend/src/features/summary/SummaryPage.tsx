import { Link, Navigate } from 'react-router';
import { useAppSelector } from '@/app/hooks.ts';
import { selectCartItems } from '@/features/cart/cartSlice.ts';
import { selectDelivery } from '@/features/delivery/deliverySlice.ts';
import { useCard } from '@/features/payment/cardContext.ts';
import { EDIT_PAYMENT_STATE } from '@/features/payment/editPaymentState.ts';

function SummaryPage() {
  const items = useAppSelector(selectCartItems);
  const delivery = useAppSelector(selectDelivery);
  const { card } = useCard();

  if (items.length === 0 || !delivery || !card) {
    return <Navigate to="/cart" replace />;
  }

  return (
    <div className="page-container grid justify-items-start gap-6 py-8 md:py-12">
      <title>Resumen | Shoes Star</title>
      <h1 className="font-display text-title uppercase">Resumen</h1>
      <Link
        to="/cart"
        state={EDIT_PAYMENT_STATE}
        className="inline-flex min-h-control items-center underline underline-offset-4"
      >
        Editar tarjeta y entrega
      </Link>
    </div>
  );
}

export default SummaryPage;
