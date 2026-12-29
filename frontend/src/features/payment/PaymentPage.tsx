import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { Navigate } from 'react-router';
import { useAppDispatch, useAppSelector } from '@/app/hooks.ts';
import Button from '@/shared/components/Button.tsx';
import { useCard } from './cardContext.ts';
import { paymentQuery } from './paymentQueries.ts';
import PaymentResult from './PaymentResult.tsx';
import {
  purchaseCompleted,
  selectPurchase,
  type PlacedOrder,
} from './purchaseSlice.ts';

function PaymentPage() {
  const order = useAppSelector(selectPurchase)?.order;

  if (!order) {
    return <Navigate to="/cart" replace />;
  }

  return (
    <div className="page-container py-8 md:py-12">
      <title>Pago | Shoes Star</title>
      <div className="mx-auto grid max-w-2xl gap-8">
        <h1 className="font-display text-title uppercase">Tu pago</h1>
        <PaymentStatus order={order} />
      </div>
    </div>
  );
}

function PaymentStatus({ order }: { order: PlacedOrder }) {
  const {
    data: payment,
    isLoadingError,
    refetch,
  } = useQuery(paymentQuery(order));

  const isApproved = payment?.status === 'APPROVED';
  const dispatch = useAppDispatch();
  const queryClient = useQueryClient();
  const { clearCard } = useCard();

  useEffect(() => {
    if (isApproved) {
      dispatch(purchaseCompleted());
      clearCard();
      queryClient.removeQueries({ queryKey: ['products'] });
    }
  }, [isApproved, dispatch, clearCard, queryClient]);

  if (isLoadingError) {
    return (
      <div role="alert" className="grid justify-items-start gap-6">
        <p>No pudimos consultar tu pago. Inténtalo de nuevo.</p>
        <Button onClick={() => void refetch()}>Reintentar</Button>
      </div>
    );
  }

  if (!payment || payment.status === 'PENDING') {
    return (
      <div role="status" className="grid gap-6">
        <p>Estamos procesando tu pago. No cierres esta página.</p>
        <div
          aria-hidden="true"
          className="h-1 w-full max-w-sm bg-muted motion-safe:animate-pulse"
        />
      </div>
    );
  }

  return <PaymentResult payment={payment} order={order} />;
}

export default PaymentPage;
