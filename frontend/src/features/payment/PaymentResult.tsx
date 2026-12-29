import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import AmountsBreakdown from '@/features/summary/AmountsBreakdown.tsx';
import { RETRY_PAYMENT_STATE } from './editPaymentState.ts';
import { orderQuery, type Payment } from './paymentQueries.ts';
import type { PlacedOrder } from './purchaseSlice.ts';

const buttonClasses =
  'inline-flex min-h-control items-center justify-center border border-ink px-6 py-2 font-medium transition-colors';

interface PaymentResultProps {
  payment: Payment;
  order: PlacedOrder;
}

function PaymentResult({ payment, order }: PaymentResultProps) {
  return payment.status === 'APPROVED' ? (
    <ApprovedPayment payment={payment} order={order} />
  ) : (
    <FailedPayment payment={payment} />
  );
}

function ApprovedPayment({ payment, order }: PaymentResultProps) {
  const { data: detail } = useQuery(orderQuery(order));

  return (
    <div className="grid gap-6">
      <div role="status" className="grid gap-2">
        <p className="font-display text-heading">Tu pago fue aprobado.</p>
        <p>
          {payment.orderStatus === 'PAID'
            ? 'Tu pedido está confirmado.'
            : 'La orden ya se había cerrado cuando llegó el pago, así que vamos a devolverte el dinero.'}
        </p>
      </div>
      <dl className="grid gap-2">
        <Reference label="Número de la orden" value={order.reference} />
        <Reference
          label="Número de la transacción"
          value={order.transactionReference}
        />
      </dl>
      {detail && (
        <div className="bg-surface p-gutter md:p-gutter-wide">
          <AmountsBreakdown breakdown={detail} />
        </div>
      )}
      <BackToProducts isMain />
    </div>
  );
}

function Reference({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-wrap justify-between gap-x-4">
      <dt>{label}</dt>
      <dd className="font-medium tabular-nums">{value}</dd>
    </div>
  );
}

function FailedPayment({ payment }: { payment: Payment }) {
  const { title, explanation } = explainFailure(payment);

  return (
    <div className="grid gap-6">
      <div role="alert" className="grid gap-2">
        <p className="font-display text-heading">{title}</p>
        <p>{explanation}</p>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <Link
          to="/cart"
          state={RETRY_PAYMENT_STATE}
          className={`${buttonClasses} bg-ink text-canvas hover:bg-deep`}
        >
          Intentar de nuevo
        </Link>
        <BackToProducts />
      </div>
    </div>
  );
}

function BackToProducts({ isMain = false }: { isMain?: boolean }) {
  return (
    <Link
      to="/"
      className={`${buttonClasses} ${isMain ? 'bg-ink text-canvas hover:bg-deep' : 'bg-surface hover:bg-canvas'}`}
    >
      Volver a los productos
    </Link>
  );
}

function explainFailure({ status, orderStatus }: Payment) {
  if (orderStatus !== 'PENDING') {
    return {
      title: 'El tiempo para pagar esta orden terminó.',
      explanation: 'Tu compra sigue guardada.',
    };
  }

  if (status === 'DECLINED') {
    return {
      title: 'Tu pago fue rechazado.',
      explanation: 'Prueba con otra tarjeta o consulta con tu banco.',
    };
  }

  return {
    title: 'No se pudo completar el pago.',
    explanation: 'Inténtalo de nuevo o usa otra tarjeta.',
  };
}

export default PaymentResult;
