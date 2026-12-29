import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import { purchaseCompleted } from '@/features/payment/purchaseSlice.ts';
import type { Delivery } from './deliverySchema.ts';

export type DeliveryDraftState = Delivery | null;

const deliveryDraftSlice = createSlice({
  name: 'deliveryDraft',
  initialState: null as DeliveryDraftState,
  reducers: {
    deliveryDraftChanged: (_state, { payload }: PayloadAction<Delivery>) =>
      payload,
  },
  extraReducers: (builder) => {
    builder.addCase(purchaseCompleted, () => null);
  },
  selectors: {
    selectDeliveryDraft: (state) => state,
  },
});

export const { deliveryDraftChanged } = deliveryDraftSlice.actions;
export const { selectDeliveryDraft } = deliveryDraftSlice.selectors;
export default deliveryDraftSlice.reducer;
