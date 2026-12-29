import { useMutation, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { useAppStore } from '@/app/hooks.ts';
import type { Card } from '@/features/payment/cardSchema.ts';
import { paymentContractsQuery } from '@/features/payment/paymentContractsQuery.ts';
import { payPurchase } from '@/features/payment/payPurchase.ts';
import Button from '@/shared/components/Button.tsx';
import ContractCheckbox from './ContractCheckbox.tsx';
import InlineAlert from './InlineAlert.tsx';
import PaymentError from './PaymentError.tsx';

interface PaymentConfirmationProps {
  total: string;
  card: Card;
}

function PaymentConfirmation({ total, card }: PaymentConfirmationProps) {
  const store = useAppStore();
  const navigate = useNavigate();
  const {
    data: contracts,
    isPending,
    isLoadingError,
    refetch,
  } = useQuery(paymentContractsQuery);
  const [areTermsAccepted, setAreTermsAccepted] = useState(false);
  const [isDataUseAccepted, setIsDataUseAccepted] = useState(false);
  const payment = useMutation({
    mutationFn: () => payPurchase(store, card),
    onSuccess: () => navigate('/payment'),
  });
  const canPay =
    contracts !== undefined && areTermsAccepted && isDataUseAccepted;

  return (
    <div className="grid gap-4">
      {isPending && (
        <div role="status">
          <span className="sr-only">Cargando los contratos</span>
          <div className="h-24 bg-ink/10 motion-safe:animate-pulse" />
        </div>
      )}
      {isLoadingError && (
        <InlineAlert
          action={
            <Button variant="secondary" onClick={() => void refetch()}>
              Reintentar
            </Button>
          }
        >
          No pudimos cargar los contratos que debes aceptar para pagar.
          Inténtalo de nuevo.
        </InlineAlert>
      )}
      {contracts && (
        <div>
          <ContractCheckbox
            text="Acepto los"
            url={contracts.terms.url}
            linkText="términos de la pasarela de pago"
            isAccepted={areTermsAccepted}
            onChange={setAreTermsAccepted}
          />
          <ContractCheckbox
            text="Autorizo el"
            url={contracts.personalData.url}
            linkText="tratamiento de mis datos personales"
            isAccepted={isDataUseAccepted}
            onChange={setIsDataUseAccepted}
          />
        </div>
      )}
      {payment.error && <PaymentError error={payment.error} />}
      <Button
        disabled={!canPay || payment.isPending}
        onClick={() => payment.mutate()}
      >
        {payment.isPending ? 'Procesando…' : `Pagar ${total}`}
      </Button>
    </div>
  );
}

export default PaymentConfirmation;
