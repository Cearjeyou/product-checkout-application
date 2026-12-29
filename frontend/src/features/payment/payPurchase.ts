import type { AppStore } from '@/app/store.ts';
import { ApiError, getFromApi, postToApi } from '@/shared/api/apiClient.ts';
import type { Card } from './cardSchema.ts';
import { createOrderRequest } from './orderRequest.ts';
import type { PaymentContracts } from './paymentContractsQuery.ts';
import {
  authorize,
  type Payment,
  type TransactionStatus,
} from './paymentQueries.ts';
import { orderPlaced, purchaseStarted } from './purchaseSlice.ts';
import { releaseOrder } from './releaseOrder.ts';
import { tokenizeCard, type PaymentGatewayAccess } from './tokenizeCard.ts';

const CLOSED_ORDER_STATUSES = ['EXPIRED', 'CANCELLED'];
const SENT_PAYMENT_CODES = [
  'PAYMENT.ALREADY_SENT',
  'PAYMENT.GATEWAY_UNAVAILABLE',
];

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

  if (order.transaction.status !== 'APPROVED') {
    await sendPayment(await preparePayment(store, order), {
      cardToken,
      installments: card.installments,
      acceptanceToken: contracts.terms.token,
      personalDataAuthToken: contracts.personalData.token,
    });
  }
}

async function preparePayment(store: AppStore, order: OrderResponse) {
  if (order.transaction.status === 'PENDING') {
    return order;
  }

  const { reference } = await postToApi<Payment>(
    `/orders/${order.reference}/transactions`,
    {},
    {
      headers: {
        ...authorize(order.accessToken),
        'Idempotency-Key': crypto.randomUUID(),
      },
    },
  );
  const retriedOrder: OrderResponse = {
    ...order,
    transaction: { reference, status: 'PENDING' },
  };

  saveOrder(store, retriedOrder);

  return retriedOrder;
}

async function isPreviousPaymentInProgress(store: AppStore) {
  const { purchase } = store.getState();

  if (!purchase?.order || purchase.request === readRequest(store)) {
    return false;
  }

  return !(await releaseOrder(purchase.order));
}

async function placeOrder(store: AppStore) {
  const request = readRequest(store);

  if (store.getState().purchase?.request !== request) {
    startPurchase(store, request);
  }

  const order = await createOrder(store);

  if (
    order.transaction.status === 'APPROVED' ||
    !CLOSED_ORDER_STATUSES.includes(order.status)
  ) {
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
    purchaseStarted({
      idempotencyKey: crypto.randomUUID(),
      request,
      items: store
        .getState()
        .cart.items.map(({ variantId, quantity }) => ({ variantId, quantity })),
    }),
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

  saveOrder(store, order);

  return order;
}

function saveOrder(store: AppStore, order: OrderResponse) {
  store.dispatch(
    orderPlaced({
      reference: order.reference,
      accessToken: order.accessToken,
      transactionReference: order.transaction.reference,
    }),
  );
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
