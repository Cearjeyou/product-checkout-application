import type { ReactNode } from 'react';
import { useAppDispatch } from '@/app/hooks.ts';
import {
  MAX_UNITS_PER_SIZE,
  quantityChanged,
  type CartItem,
} from './cartSlice.ts';

interface QuantityControlProps {
  item: CartItem;
  availableUnits: number;
  label: string;
}

function QuantityControl({
  item: { variantId, quantity },
  availableUnits,
  label,
}: QuantityControlProps) {
  const dispatch = useAppDispatch();
  const maxQuantity = Math.min(availableUnits, MAX_UNITS_PER_SIZE);

  function changeBy(units: number) {
    dispatch(quantityChanged({ variantId, quantity: quantity + units }));
  }

  return (
    <div
      role="group"
      aria-label={`Cantidad de ${label}`}
      className="flex items-center border border-ink"
    >
      <StepButton
        label="Una unidad menos"
        disabled={quantity <= 1}
        onClick={() => changeBy(-1)}
      >
        −
      </StepButton>
      <span aria-live="polite" className="min-w-8 text-center tabular-nums">
        {quantity}
      </span>
      <StepButton
        label="Una unidad más"
        disabled={quantity >= maxQuantity}
        onClick={() => changeBy(1)}
      >
        +
      </StepButton>
    </div>
  );
}

interface StepButtonProps {
  label: string;
  disabled: boolean;
  onClick: () => void;
  children: ReactNode;
}

function StepButton({ label, disabled, onClick, children }: StepButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="grid size-control place-items-center text-lg enabled:cursor-pointer enabled:hover:bg-surface disabled:cursor-not-allowed disabled:opacity-40"
    >
      {children}
    </button>
  );
}

export default QuantityControl;
