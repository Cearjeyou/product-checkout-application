import { combineReducers, configureStore } from '@reduxjs/toolkit';
import cartReducer from '@/features/cart/cartSlice.ts';
import deliveryReducer from '@/features/delivery/deliverySlice.ts';
import { loadPersistedState, savePersistedState } from './persistedState.ts';

const rootReducer = combineReducers({
  cart: cartReducer,
  delivery: deliveryReducer,
});

export function createStore() {
  const store = configureStore({
    reducer: rootReducer,
    preloadedState: loadPersistedState(),
  });

  store.subscribe(() => savePersistedState(store.getState()));

  return store;
}

export type AppDispatch = ReturnType<typeof createStore>['dispatch'];
export type RootState = ReturnType<ReturnType<typeof createStore>['getState']>;
