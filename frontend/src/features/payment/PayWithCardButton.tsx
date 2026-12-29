import { useState } from 'react';
import Button from '@/shared/components/Button.tsx';
import Modal from '@/shared/components/Modal.tsx';
import CardForm from './CardForm.tsx';
import { useCard } from './cardContext.ts';
import type { Card } from './cardSchema.ts';

interface PayWithCardButtonProps {
  disabled: boolean;
}

function PayWithCardButton({ disabled }: PayWithCardButtonProps) {
  const [isOpen, setIsOpen] = useState(false);
  const { card, saveCard } = useCard();

  function handleSubmit(submitted: Card) {
    saveCard(submitted);
    setIsOpen(false);
  }

  return (
    <Modal
      title="Tarjeta de crédito"
      open={isOpen}
      onOpenChange={setIsOpen}
      trigger={
        <Button disabled={disabled} lang="en">
          Pay with credit card
        </Button>
      }
    >
      <CardForm card={card} onSubmit={handleSubmit} />
    </Modal>
  );
}

export default PayWithCardButton;
