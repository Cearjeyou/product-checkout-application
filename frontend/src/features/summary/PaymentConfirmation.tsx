import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import Button from '@/shared/components/Button.tsx';
import ContractCheckbox from './ContractCheckbox.tsx';
import InlineAlert from './InlineAlert.tsx';
import { paymentContractsQuery } from './summaryQueries.ts';

interface PaymentConfirmationProps {
  total: string;
}

function PaymentConfirmation({ total }: PaymentConfirmationProps) {
  const {
    data: contracts,
    isPending,
    isLoadingError,
    refetch,
  } = useQuery(paymentContractsQuery);
  const [areTermsAccepted, setAreTermsAccepted] = useState(false);
  const [isDataUseAccepted, setIsDataUseAccepted] = useState(false);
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
      <Button disabled={!canPay}>Pagar {total}</Button>
    </div>
  );
}

export default PaymentConfirmation;
