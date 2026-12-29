import { Link } from 'react-router';
import { EDIT_PAYMENT_STATE } from '@/features/payment/editPaymentState.ts';
import { CardRejectedError } from '@/features/payment/tokenizeCard.ts';
import { ApiError } from '@/shared/api/apiClient.ts';
import InlineAlert from './InlineAlert.tsx';

const linkClasses = 'underline underline-offset-4';

const purchaseMessages: Partial<Record<string, string>> = {
  'ORDER.INSUFFICIENT_STOCK':
    'Ya no hay unidades suficientes. Revisa tu compra.',
  'ORDER.VARIANT_NOT_FOUND': 'Tu compra cambió. Revísala para continuar.',
};

function PaymentError({ error }: { error: Error }) {
  if (error instanceof CardRejectedError) {
    return (
      <InlineAlert
        action={
          <Link to="/cart" state={EDIT_PAYMENT_STATE} className={linkClasses}>
            Editar tarjeta y entrega
          </Link>
        }
      >
        La pasarela no aceptó la tarjeta. Revisa los datos.
      </InlineAlert>
    );
  }

  const purchaseMessage =
    error instanceof ApiError && purchaseMessages[error.errorCode ?? ''];

  if (purchaseMessage) {
    return (
      <InlineAlert
        action={
          <Link to="/cart" className={linkClasses}>
            Ver compra
          </Link>
        }
      >
        {purchaseMessage}
      </InlineAlert>
    );
  }

  return (
    <InlineAlert>No pudimos procesar el pago. Inténtalo de nuevo.</InlineAlert>
  );
}

export default PaymentError;
