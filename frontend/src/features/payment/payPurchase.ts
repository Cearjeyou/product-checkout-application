import type { AppStore } from '@/app/store.ts';
import { ApiError, getFromApi, postToApi } from '@/shared/api/apiClient.ts';
import type { Card } from './cardSchema.ts';
import { createOrderRequest } from './orderRequest.ts';
import type { PaymentContracts } from './paymentContractsQuery.ts';
import { authorize, type TransactionStatus } from './paymentQueries.ts';
import {
  orderPlaced,
  purchaseStarted,
  type PlacedOrder,
} from './purchaseSlice.ts';
import { tokenizeCard, type PaymentGatewayAccess } from './tokenizeCard.ts';

const CLOSED_ORDER_STATUSES = ['EXPIRED', 'CANCELLED'];
const SENT_PAYMENT_CODES = [
  'PAYMENT.ALREADY_SENT',
  'PAYMENT.GATEWAY_UNAVAILABLE',
];
const PAYMENT_IN_PROGRESS_CODE = 'PAYMENT.IN_PROGRESS';

interface OrderResponse {
  reference: string;
  status: string;
  accessToken: string;
  transaction: { reference: string; status: TransactionStatus };
}

export async function payPurchase(store: AppStore, card: Card) {
  const gateway = await getFromApi<PaymentGatewayAccess>('/payment-gateway');
  const cardToken = await tokenizeCard(card, gateway);
  const contracts = await getFromApi<PaymentContracts>('/payment-contracts');

  if (await isPreviousPaymentInProgress(store)) {
    return;
  }

  const order = await placeOrder(store);

  if (order.transaction.status === 'PENDING') {
    await sendPayment(order, {
      cardToken,
      installments: card.installments,
      acceptanceToken: contracts.terms.token,
      personalDataAuthToken: contracts.personalData.token,
    });
  }
}

async function isPreviousPaymentInProgress(store: AppStore) {
  const { purchase } = store.getState();

  if (!purchase?.order || purchase.request === readRequest(store)) {
    return false;
  }

  const { reference, accessToken } = purchase.order;

  try {
    await postToApi(
      `/orders/${reference}/cancellation`,
      {},
      { headers: authorize(accessToken) },
    );

    return false;
  } catch (error) {
    if (error instanceof ApiError && error.status < 500) {
      return error.errorCode === PAYMENT_IN_PROGRESS_CODE;
    }

    throw error;
  }
}

async function placeOrder(store: AppStore) {
  const request = readRequest(store);

  if (store.getState().purchase?.request !== request) {
    startPurchase(store, request);
  }

  const order = await createOrder(store);

  if (!CLOSED_ORDER_STATUSES.includes(order.status)) {
    return order;
  }

  startPurchase(store, request);

  return createOrder(store);
}

function readRequest(store: AppStore) {
  const { cart, delivery } = store.getState();

  if (!delivery) {
    throw new Error('The purchase has no delivery');
  }

  return JSON.stringify(createOrderRequest(cart.items, delivery));
}

function startPurchase(store: AppStore, request: string) {
  store.dispatch(
    purchaseStarted({ idempotencyKey: crypto.randomUUID(), request }),
  );
}

async function createOrder(store: AppStore) {
  const { purchase } = store.getState();

  if (!purchase) {
    throw new Error('The purchase has not started');
  }

  const order = await postToApi<OrderResponse>(
    '/orders',
    JSON.parse(purchase.request),
    { headers: { 'Idempotency-Key': purchase.idempotencyKey } },
  );
  const placedOrder: PlacedOrder = {
    reference: order.reference,
    accessToken: order.accessToken,
    transactionReference: order.transaction.reference,
  };

  store.dispatch(orderPlaced(placedOrder));

  return order;
}

async function sendPayment(order: OrderResponse, payment: object) {
  try {
    await postToApi(
      `/orders/${order.reference}/transactions/${order.transaction.reference}/payment`,
      payment,
      { headers: authorize(order.accessToken) },
    );
  } catch (error) {
    const wasSent =
      error instanceof ApiError &&
      SENT_PAYMENT_CODES.includes(error.errorCode ?? '');

    if (!wasSent) {
      throw error;
    }
  }
}
