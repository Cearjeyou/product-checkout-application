import { useCallback, useMemo, useState, type ReactNode } from 'react';
import { CardContext } from './cardContext.ts';
import type { Card } from './cardSchema.ts';

interface CardProviderProps {
  children: ReactNode;
}

function CardProvider({ children }: CardProviderProps) {
  const [card, setCard] = useState<Card>();
  const clearCard = useCallback(() => setCard(undefined), []);
  const value = useMemo(
    () => ({ card, saveCard: setCard, clearCard }),
    [card, clearCard],
  );

  return <CardContext value={value}>{children}</CardContext>;
}

export default CardProvider;
