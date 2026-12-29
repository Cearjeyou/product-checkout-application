import { useMemo, useState, type ReactNode } from 'react';
import { CardContext } from './cardContext.ts';
import type { Card } from './cardSchema.ts';

interface CardProviderProps {
  children: ReactNode;
}

function CardProvider({ children }: CardProviderProps) {
  const [card, setCard] = useState<Card>();
  const value = useMemo(() => ({ card, saveCard: setCard }), [card]);

  return <CardContext value={value}>{children}</CardContext>;
}

export default CardProvider;
