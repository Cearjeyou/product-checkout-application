import { combineReducers, configureStore } from '@reduxjs/toolkit';
import cartReducer from '@/features/cart/cartSlice.ts';
import deliveryDraftReducer from '@/features/delivery/deliveryDraftSlice.ts';
import deliveryReducer from '@/features/delivery/deliverySlice.ts';
import purchaseReducer from '@/features/payment/purchaseSlice.ts';
import { loadPersistedState, savePersistedState } from './persistedState.ts';

const rootReducer = combineReducers({
  cart: cartReducer,
  delivery: deliveryReducer,
  deliveryDraft: deliveryDraftReducer,
  purchase: purchaseReducer,
});

export function createStore() {
  const store = configureStore({
    reducer: rootReducer,
    preloadedState: loadPersistedState(),
  });

  store.subscribe(() => savePersistedState(store.getState()));

  return store;
}

export type AppStore = ReturnType<typeof createStore>;
export type AppDispatch = AppStore['dispatch'];
export type RootState = ReturnType<AppStore['getState']>;
