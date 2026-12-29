import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import { purchaseCompleted } from '@/features/payment/purchaseSlice.ts';
import type { Delivery } from './deliverySchema.ts';

export type DeliveryState = Delivery | null;

const deliverySlice = createSlice({
  name: 'delivery',
  initialState: null as DeliveryState,
  reducers: {
    deliverySaved: (_state, { payload }: PayloadAction<Delivery>) => payload,
  },
  extraReducers: (builder) => {
    builder.addCase(purchaseCompleted, () => null);
  },
  selectors: {
    selectDelivery: (state) => state,
  },
});

export const { deliverySaved } = deliverySlice.actions;
export const { selectDelivery } = deliverySlice.selectors;
export default deliverySlice.reducer;
