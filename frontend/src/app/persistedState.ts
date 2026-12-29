import { z } from 'zod';
import { cartStateSchema } from '@/features/cart/cartSlice.ts';

const STORAGE_KEY = 'shoes-star';

const persistedStateSchema = z.object({
  cart: cartStateSchema,
});

type PersistedState = z.infer<typeof persistedStateSchema>;

export function loadPersistedState(): PersistedState | undefined {
  try {
    const stored: unknown = JSON.parse(
      localStorage.getItem(STORAGE_KEY) ?? 'null',
    );

    return persistedStateSchema.safeParse(stored).data;
  } catch {
    return undefined;
  }
}

export function savePersistedState({ cart }: PersistedState) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ cart }));
  } catch {
    return;
  }
}
