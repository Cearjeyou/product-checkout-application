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
  order: placedOrderSchema.nullable(),
});

export type PlacedOrder = z.infer<typeof placedOrderSchema>;
export type PurchaseState = z.infer<typeof purchaseSchema> | null;

const purchaseSlice = createSlice({
  name: 'purchase',
  initialState: null as PurchaseState,
  reducers: {
    purchaseStarted: (
      _state,
      { payload }: PayloadAction<{ idempotencyKey: string; request: string }>,
    ) => ({ ...payload, order: null }),
    orderPlaced(state, { payload }: PayloadAction<PlacedOrder>) {
      if (state) {
        state.order = payload;
      }
    },
  },
  selectors: {
    selectPurchase: (state) => state,
  },
});

export const { purchaseStarted, orderPlaced } = purchaseSlice.actions;
export const { selectPurchase } = purchaseSlice.selectors;
export default purchaseSlice.reducer;
