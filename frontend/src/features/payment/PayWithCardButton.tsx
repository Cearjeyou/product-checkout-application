import { useCallback } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { useAppDispatch, useAppSelector } from '@/app/hooks.ts';
import DeliveryForm from '@/features/delivery/DeliveryForm.tsx';
import {
  deliveryDraftChanged,
  selectDeliveryDraft,
} from '@/features/delivery/deliveryDraftSlice.ts';
import type { Delivery } from '@/features/delivery/deliverySchema.ts';
import {
  deliverySaved,
  selectDelivery,
} from '@/features/delivery/deliverySlice.ts';
import Button from '@/shared/components/Button.tsx';
import Modal from '@/shared/components/Modal.tsx';
import CardForm from './CardForm.tsx';
import { useCard } from './cardContext.ts';
import type { Card } from './cardSchema.ts';
import { DELIVERY_STEP_STATE, CARD_STEP_STATE } from './checkoutSteps.ts';

const steps = {
  card: { title: 'Tarjeta de crédito', position: 1 },
  delivery: { title: 'Datos de entrega', position: 2 },
};

interface PayWithCardButtonProps {
  disabled: boolean;
}

function PayWithCardButton({ disabled }: PayWithCardButtonProps) {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const { card, saveCard } = useCard();
  const savedDelivery = useAppSelector(selectDelivery);
  const draft = useAppSelector(selectDeliveryDraft);
  const isDeliveryStep = location.state === DELIVERY_STEP_STATE && card;
  const isOpen =
    !disabled &&
    [CARD_STEP_STATE, DELIVERY_STEP_STATE].includes(location.state as string);
  const { title, position } = isDeliveryStep ? steps.delivery : steps.card;
  const focusStep = useCallback((element: HTMLElement | null) => {
    element?.focus();
  }, []);

  function goToStep(state: string | null) {
    void navigate('.', { replace: true, state, preventScrollReset: true });
  }

  function handleCardSubmit(submitted: Card) {
    saveCard(submitted);
    goToStep(DELIVERY_STEP_STATE);
  }

  function handleDeliverySubmit(submitted: Delivery) {
    dispatch(deliverySaved(submitted));
    void navigate('/summary');
  }

  return (
    <Modal
      title={title}
      open={isOpen}
      onOpenChange={(isNowOpen) => goToStep(isNowOpen ? CARD_STEP_STATE : null)}
      trigger={
        <Button disabled={disabled} lang="en">
          Pay with credit card
        </Button>
      }
    >
      <div className="grid gap-4">
        <p
          key={position}
          ref={focusStep}
          tabIndex={-1}
          className="text-sm text-muted outline-none"
        >
          Paso {position} de {Object.keys(steps).length}
        </p>
        {isDeliveryStep ? (
          <DeliveryForm
            delivery={draft ?? savedDelivery}
            onChange={(values) => dispatch(deliveryDraftChanged(values))}
            onBack={() => goToStep(CARD_STEP_STATE)}
            onSubmit={handleDeliverySubmit}
          />
        ) : (
          <CardForm card={card} onSubmit={handleCardSubmit} />
        )}
      </div>
    </Modal>
  );
}

export default PayWithCardButton;
