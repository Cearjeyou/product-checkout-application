import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import { z } from 'zod';

const placedOrderSchema = z.object({
  reference: z.string(),
  accessToken: z.string(),
  transactionReference: z.string(),
});

export const purchaseSchema = z.object({
  idempotencyKey: z.uuid(),
  request: z.string(),
  items: z.array(z.object({ variantId: z.string(), quantity: z.number() })),
  order: placedOrderSchema.nullable(),
  isPaid: z.boolean(),
});

export type PlacedOrder = z.infer<typeof placedOrderSchema>;
type Purchase = z.infer<typeof purchaseSchema>;
export type PurchaseState = Purchase | null;

const purchaseSlice = createSlice({
  name: 'purchase',
  initialState: null as PurchaseState,
  reducers: {
    purchaseStarted: (
      _state,
      { payload }: PayloadAction<Omit<Purchase, 'order' | 'isPaid'>>,
    ) => ({ ...payload, order: null, isPaid: false }),
    orderPlaced(state, { payload }: PayloadAction<PlacedOrder>) {
      if (state) {
        state.order = payload;
      }
    },
    purchaseCompleted(state) {
      if (state) {
        state.isPaid = true;
      }
    },
    purchaseCleared: () => null,
  },
  selectors: {
    selectPurchase: (state) => state,
  },
});

export const {
  purchaseStarted,
  orderPlaced,
  purchaseCompleted,
  purchaseCleared,
} = purchaseSlice.actions;
export const { selectPurchase } = purchaseSlice.selectors;

export function findReservedUnits(purchase: PurchaseState, variantId: string) {
  if (!purchase?.order || purchase.isPaid) {
    return 0;
  }

  return (
    purchase.items.find((item) => item.variantId === variantId)?.quantity ?? 0
  );
}

export default purchaseSlice.reducer;
