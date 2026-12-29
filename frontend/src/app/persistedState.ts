import { z } from 'zod';
import { cartStateSchema, type CartState } from '@/features/cart/cartSlice.ts';
import { deliverySchema } from '@/features/delivery/deliverySchema.ts';
import type { DeliveryState } from '@/features/delivery/deliverySlice.ts';

const STORAGE_KEY = 'shoes-star';

const localSchema = z.object({ cart: cartStateSchema });
const sessionSchema = z.object({ delivery: deliverySchema.nullable() });

interface PersistedState {
  cart: CartState;
  delivery: DeliveryState;
}

export function loadPersistedState(): Partial<PersistedState> {
  return {
    ...read(() => localStorage, localSchema),
    ...read(() => sessionStorage, sessionSchema),
  };
}

export function savePersistedState({ cart, delivery }: PersistedState) {
  write(() => localStorage, { cart });
  write(() => sessionStorage, { delivery });
}

function read<T>(getStorage: () => Storage, schema: z.ZodType<T>) {
  try {
    const stored: unknown = JSON.parse(
      getStorage().getItem(STORAGE_KEY) ?? 'null',
    );

    return schema.safeParse(stored).data;
  } catch {
    return undefined;
  }
}

function write(getStorage: () => Storage, state: Partial<PersistedState>) {
  try {
    getStorage().setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    return;
  }
}
