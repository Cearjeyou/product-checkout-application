import { configureStore } from '@reduxjs/toolkit';
import cartReducer from '@/features/cart/cartSlice.ts';
import { loadPersistedState, savePersistedState } from './persistedState.ts';

export function createStore() {
  const store = configureStore({
    reducer: { cart: cartReducer },
    preloadedState: loadPersistedState(),
  });

  store.subscribe(() => savePersistedState(store.getState()));

  return store;
}

export type AppDispatch = ReturnType<typeof createStore>['dispatch'];
export type RootState = ReturnType<ReturnType<typeof createStore>['getState']>;
