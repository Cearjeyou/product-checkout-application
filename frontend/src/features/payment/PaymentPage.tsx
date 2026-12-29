import { useQuery } from '@tanstack/react-query';
import { Navigate } from 'react-router';
import { useAppSelector } from '@/app/hooks.ts';
import Button from '@/shared/components/Button.tsx';
import ProductListLink from '@/shared/components/ProductListLink.tsx';
import { paymentQuery } from './paymentQueries.ts';
import { selectPurchase, type PlacedOrder } from './purchaseSlice.ts';

function PaymentPage() {
  const order = useAppSelector(selectPurchase)?.order;

  if (!order) {
    return <Navigate to="/cart" replace />;
  }

  return (
    <div className="page-container grid gap-8 py-8 md:py-12">
      <title>Pago | Shoes Star</title>
      <h1 className="font-display text-title uppercase">Tu pago</h1>
      <PaymentStatus order={order} />
    </div>
  );
}

function PaymentStatus({ order }: { order: PlacedOrder }) {
  const {
    data: payment,
    isLoadingError,
    refetch,
  } = useQuery(paymentQuery(order));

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

  return (
    <div role="status" className="grid justify-items-start gap-4">
      <p className="font-display text-heading">
        {payment.status === 'APPROVED'
          ? 'Tu pago fue aprobado.'
          : 'Tu pago no fue aprobado.'}
      </p>
      <ProductListLink />
    </div>
  );
}

export default PaymentPage;
