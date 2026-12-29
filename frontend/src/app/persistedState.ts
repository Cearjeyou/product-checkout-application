import { z } from 'zod';
import { cartStateSchema, type CartState } from '@/features/cart/cartSlice.ts';
import type { DeliveryDraftState } from '@/features/delivery/deliveryDraftSlice.ts';
import {
  deliveryDraftSchema,
  deliverySchema,
} from '@/features/delivery/deliverySchema.ts';
import type { DeliveryState } from '@/features/delivery/deliverySlice.ts';
import {
  purchaseSchema,
  type PurchaseState,
} from '@/features/payment/purchaseSlice.ts';

const STORAGE_KEY = 'shoes-star';

const localSchema = z.object({ cart: cartStateSchema });
const sessionSchema = z.object({
  delivery: deliverySchema.nullable(),
  deliveryDraft: deliveryDraftSchema.nullable(),
  purchase: purchaseSchema.nullable(),
});

interface PersistedState {
  cart: CartState;
  delivery: DeliveryState;
  deliveryDraft: DeliveryDraftState;
  purchase: PurchaseState;
}

export function loadPersistedState(): Partial<PersistedState> {
  return {
    ...read(() => localStorage, localSchema),
    ...read(() => sessionStorage, sessionSchema),
  };
}

export function savePersistedState({
  cart,
  delivery,
  deliveryDraft,
  purchase,
}: PersistedState) {
  write(() => localStorage, { cart });
  write(() => sessionStorage, { delivery, deliveryDraft, purchase });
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
