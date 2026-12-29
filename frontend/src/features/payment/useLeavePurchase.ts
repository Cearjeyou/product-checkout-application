import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { useAppStore } from '@/app/hooks.ts';
import type { AppStore } from '@/app/store.ts';
import { purchaseCleared } from './purchaseSlice.ts';
import { releaseOrder } from './releaseOrder.ts';

export function useLeavePurchase() {
  const store = useAppStore();
  const queryClient = useQueryClient();

  useEffect(() => {
    leavePurchase(store, queryClient).catch(() => undefined);
  }, [store, queryClient]);
}

async function leavePurchase(store: AppStore, queryClient: QueryClient) {
  const { purchase } = store.getState();

  if (!purchase?.order) {
    return;
  }

  if (purchase.isPaid) {
    store.dispatch(purchaseCleared());
    return;
  }

  if (await releaseOrder(purchase.order)) {
    store.dispatch(purchaseCleared());
    await queryClient.cancelQueries({ queryKey: ['products'] });
    await queryClient.invalidateQueries({ queryKey: ['products'] });
  }
}
