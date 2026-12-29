import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useLocation } from 'react-router';
import { useAppSelector } from '@/app/hooks.ts';
import { paymentQuery } from './paymentQueries.ts';
import { selectPurchase, type PlacedOrder } from './purchaseSlice.ts';

const PAYMENT_PATH = '/payment';

function PaymentNotice() {
  const purchase = useAppSelector(selectPurchase);
  const { pathname } = useLocation();

  if (!purchase?.order || purchase.isPaid || pathname === PAYMENT_PATH) {
    return null;
  }

  return (
    <OrderNotice
      key={purchase.order.transactionReference}
      order={purchase.order}
    />
  );
}

function OrderNotice({ order }: { order: PlacedOrder }) {
  const { data: payment } = useQuery(paymentQuery(order));
  const [wasInProgress, setWasInProgress] = useState(false);
  const isInProgress =
    payment?.status === 'PENDING' && payment.installments !== null;
  const hasUnseenResult =
    payment !== undefined &&
    payment.status !== 'PENDING' &&
    (wasInProgress || payment.status === 'APPROVED');

  if (isInProgress && !wasInProgress) {
    setWasInProgress(true);
  }

  if (!isInProgress && !hasUnseenResult) {
    return null;
  }

  return (
    <div role="status" className="bg-deep text-canvas">
      <p className="page-container flex flex-wrap items-center gap-x-4 py-1">
        {isInProgress
          ? 'Tienes un pago en proceso.'
          : 'Ya hay un resultado de tu pago.'}
        <Link
          to={PAYMENT_PATH}
          className="inline-flex min-h-control items-center text-accent underline underline-offset-4 outline-accent"
        >
          {isInProgress ? 'Ver estado' : 'Ver resultado'}
        </Link>
      </p>
    </div>
  );
}

export default PaymentNotice;
