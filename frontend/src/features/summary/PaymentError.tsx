import { Link } from 'react-router';
import { DELIVERY_STEP_STATE } from '@/features/payment/checkoutSteps.ts';
import { CardRejectedError } from '@/features/payment/tokenizeCard.ts';
import { ApiError } from '@/shared/api/apiClient.ts';
import InlineAlert from './InlineAlert.tsx';

const TOO_MANY_REQUESTS = 429;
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
          <Link to="/cart" state={DELIVERY_STEP_STATE} className={linkClasses}>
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

  if (error instanceof ApiError && error.status === TOO_MANY_REQUESTS) {
    return (
      <InlineAlert>
        Hiciste demasiados intentos. Espera un minuto e inténtalo de nuevo.
      </InlineAlert>
    );
  }

  return (
    <InlineAlert>No pudimos procesar el pago. Inténtalo de nuevo.</InlineAlert>
  );
}

export default PaymentError;
