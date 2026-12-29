import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import { z } from 'zod';
import { purchaseCompleted } from '@/features/payment/purchaseSlice.ts';

export const MAX_UNITS_PER_SIZE = 10;
export const MAX_SIZES_PER_CART = 20;

const cartItemSchema = z.object({
  productId: z.uuid(),
  variantId: z.uuid(),
  quantity: z.int().min(1).max(MAX_UNITS_PER_SIZE),
});

export const cartStateSchema = z.object({
  items: z.array(cartItemSchema).max(MAX_SIZES_PER_CART),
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
      } else if (state.items.length < MAX_SIZES_PER_CART) {
        state.items.push({ ...payload, quantity });
      }
    },
    quantityChanged(
      state,
      { payload }: PayloadAction<Pick<CartItem, 'variantId' | 'quantity'>>,
    ) {
      const item = state.items.find(
        ({ variantId }) => variantId === payload.variantId,
      );

      if (item) {
        item.quantity = Math.max(
          1,
          Math.min(payload.quantity, MAX_UNITS_PER_SIZE),
        );
      }
    },
    itemRemoved(state, { payload: variantId }: PayloadAction<string>) {
      state.items = state.items.filter((item) => item.variantId !== variantId);
    },
  },
  extraReducers: (builder) => {
    builder.addCase(purchaseCompleted, () => initialState);
  },
  selectors: {
    selectCartItems: (state) => state.items,
    selectCartUnits: (state) =>
      state.items.reduce((units, item) => units + item.quantity, 0),
  },
});

export const { itemAdded, quantityChanged, itemRemoved } = cartSlice.actions;
export const { selectCartItems, selectCartUnits } = cartSlice.selectors;
export default cartSlice.reducer;
