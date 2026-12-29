import { ApiError, postToApi } from '@/shared/api/apiClient.ts';
import { authorize } from './paymentQueries.ts';
import type { PlacedOrder } from './purchaseSlice.ts';

const PAYMENT_IN_PROGRESS_CODE = 'PAYMENT.IN_PROGRESS';

export async function releaseOrder({ reference, accessToken }: PlacedOrder) {
  try {
    await postToApi(
      `/orders/${reference}/cancellation`,
      {},
      { headers: authorize(accessToken) },
    );

    return true;
  } catch (error) {
    if (error instanceof ApiError && error.status < 500) {
      return error.errorCode !== PAYMENT_IN_PROGRESS_CODE;
    }

    throw error;
  }
}
