import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import { z } from 'zod';

const MAX_UNITS_PER_SIZE = 10;

const cartItemSchema = z.object({
  productId: z.uuid(),
  variantId: z.uuid(),
  quantity: z.int().min(1).max(MAX_UNITS_PER_SIZE),
});

export const cartStateSchema = z.object({
  items: z.array(cartItemSchema),
});

export type CartItem = z.infer<typeof cartItemSchema>;
export type CartState = z.infer<typeof cartStateSchema>;

const initialState: CartState = { items: [] };

const cartSlice = createSlice({
  name: 'cart',
  initialState,
  reducers: {
    itemAdded(state, { payload }: PayloadAction<CartItem>) {
      const existing = state.items.find(
        (item) => item.variantId === payload.variantId,
      );
      const quantity = Math.min(
        (existing?.quantity ?? 0) + payload.quantity,
        MAX_UNITS_PER_SIZE,
      );

      if (existing) {
        existing.quantity = quantity;
      } else {
        state.items.push({ ...payload, quantity });
      }
    },
  },
});

export const { itemAdded } = cartSlice.actions;
export default cartSlice.reducer;
