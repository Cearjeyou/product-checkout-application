import { createContext, use } from 'react';
import type { Card } from './cardSchema.ts';

interface CardContextValue {
  card?: Card;
  saveCard: (card: Card) => void;
  clearCard: () => void;
}

export const CardContext = createContext<CardContextValue | null>(null);

export function useCard() {
  const context = use(CardContext);

  if (!context) {
    throw new Error('useCard must be used inside CardProvider');
  }

  return context;
}
