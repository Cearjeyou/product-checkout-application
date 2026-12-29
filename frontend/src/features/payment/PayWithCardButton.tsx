import { useCallback, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { useAppDispatch, useAppSelector } from '@/app/hooks.ts';
import DeliveryForm from '@/features/delivery/DeliveryForm.tsx';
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
import { EDIT_PAYMENT_STATE, RETRY_PAYMENT_STATE } from './editPaymentState.ts';

type Step = 'card' | 'delivery';

const steps: Record<Step, { title: string; position: number }> = {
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
  const isEditing = location.state === EDIT_PAYMENT_STATE && card !== undefined;
  const isRetrying = location.state === RETRY_PAYMENT_STATE;
  const [isOpen, setIsOpen] = useState(!disabled && (isEditing || isRetrying));
  const [step, setStep] = useState<Step>(isEditing ? 'delivery' : 'card');
  const [draft, setDraft] = useState<Delivery | null>(savedDelivery);
  const { title, position } = steps[step];
  const focusStep = useCallback((element: HTMLElement | null) => {
    element?.focus();
  }, []);

  function handleOpenChange(isNowOpen: boolean) {
    setIsOpen(isNowOpen);
    setStep('card');
  }

  function handleCardSubmit(submitted: Card) {
    saveCard(submitted);
    setStep('delivery');
  }

  function handleBack(values: Delivery) {
    setDraft(values);
    setStep('card');
  }

  function handleDeliverySubmit(submitted: Delivery) {
    dispatch(deliverySaved(submitted));
    void navigate('/summary');
  }

  return (
    <Modal
      title={title}
      open={isOpen}
      onOpenChange={handleOpenChange}
      trigger={
        <Button disabled={disabled} lang="en">
          Pay with credit card
        </Button>
      }
    >
      <div className="grid gap-4">
        <p
          key={step}
          ref={focusStep}
          tabIndex={-1}
          className="text-sm text-muted outline-none"
        >
          Paso {position} de {Object.keys(steps).length}
        </p>
        {step === 'card' ? (
          <CardForm card={card} onSubmit={handleCardSubmit} />
        ) : (
          <DeliveryForm
            delivery={draft}
            onBack={handleBack}
            onSubmit={handleDeliverySubmit}
          />
        )}
      </div>
    </Modal>
  );
}

export default PayWithCardButton;
