import { createStore } from '@/app/store.ts';
import { itemAdded, quantityChanged } from '@/features/cart/cartSlice.ts';
import { deliverySaved } from '@/features/delivery/deliverySlice.ts';
import type { Card } from './cardSchema.ts';
import { payPurchase } from './payPurchase.ts';
import { CardRejectedError, tokenizeCard } from './tokenizeCard.ts';

jest.mock('./tokenizeCard.ts', () => ({
  CardRejectedError: class CardRejectedError extends Error {},
  tokenizeCard: jest.fn(),
}));

const card: Card = {
  number: '4242 4242 4242 4242',
  holder: 'Ana Pérez',
  expiry: '08 / 99',
  securityCode: '123',
  installments: 3,
};
const PAYMENT = '/orders/ORD-1/transactions/TRX-1/payment';
const CANCELLATION = '/orders/ORD-1/cancellation';

type Answer = () => Response | Promise<Response>;

function answer(body: unknown, status = 200): Answer {
  return () => Response.json(body, { status });
}

function placedOrder(number: number, changes = {}) {
  return answer(
    {
      reference: `ORD-${number}`,
      status: 'PENDING',
      accessToken: `access-${number}`,
      transaction: { reference: `TRX-${number}`, status: 'PENDING' },
      ...changes,
    },
    201,
  );
}

function loseConnection(): Response {
  throw new TypeError('Failed to fetch');
}

describe('payPurchase', () => {
  const fetchMock = jest.spyOn(globalThis, 'fetch');
  const tokenizeMock = jest.mocked(tokenizeCard);
  let answers: Record<string, Answer[]>;

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    tokenizeMock.mockReset().mockResolvedValue('card-token');
    answers = {
      '/payment-gateway': [
        answer({
          url: 'https://gateway.test',
          publicKey: 'public',
          encryptionKey: 'encryption',
        }),
      ],
      '/payment-contracts': [
        answer({
          terms: { url: 'https://a.test', token: 'terms-token' },
          personalData: { url: 'https://b.test', token: 'data-token' },
        }),
      ],
      '/orders': [placedOrder(1)],
      [PAYMENT]: [answer({ status: 'PENDING' })],
    };
    fetchMock.mockReset().mockImplementation(async (url) => {
      const queue = answers[(url as string).replace('/api/v1', '')];

      return (queue.length > 1 ? queue.shift()! : queue[0])();
    });
  });

  function startCheckout() {
    const store = createStore();
    store.dispatch(
      itemAdded({ productId: 'running', variantId: 'running-38', quantity: 1 }),
    );
    store.dispatch(
      deliverySaved({
        documentType: 'CC',
        documentNumber: '1020304050',
        verificationDigit: '',
        firstName: 'Ana',
        lastName: 'Pérez',
        businessName: '',
        email: 'ana@example.com',
        phone: '300 123 4567',
        departmentId: 'antioquia',
        cityId: 'medellin',
        addressLine: 'Calle 10 # 20-30',
        additionalDetails: '',
      }),
    );

    return store;
  }

  function callsTo(path: string) {
    return fetchMock.mock.calls
      .filter(([url]) => url === `/api/v1${path}`)
      .map(([, request]) => ({
        headers: request?.headers as Record<string, string>,
        body: request?.body as string,
      }));
  }

  it('creates the order and pays it without sending the card to the API', async () => {
    const store = startCheckout();

    await payPurchase(store, card);

    expect(callsTo(PAYMENT)).toEqual([
      {
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer access-1',
        },
        body: JSON.stringify({
          cardToken: 'card-token',
          installments: 3,
          acceptanceToken: 'terms-token',
          personalDataAuthToken: 'data-token',
        }),
      },
    ]);
    expect(store.getState().purchase?.order).toEqual({
      reference: 'ORD-1',
      accessToken: 'access-1',
      transactionReference: 'TRX-1',
    });
    expect(JSON.stringify(fetchMock.mock.calls)).not.toContain('4242');
  });

  it('creates nothing when the gateway rejects the card', async () => {
    tokenizeMock.mockRejectedValue(new CardRejectedError());

    await expect(payPurchase(startCheckout(), card)).rejects.toBeInstanceOf(
      CardRejectedError,
    );
    expect(callsTo('/orders')).toHaveLength(0);
  });

  it('repeats the order with the same key when the connection is lost', async () => {
    const store = startCheckout();
    answers['/orders'] = [loseConnection, placedOrder(1)];

    await expect(payPurchase(store, card)).rejects.toThrow('Failed to fetch');
    const key = store.getState().purchase?.idempotencyKey;
    await payPurchase(store, card);

    expect(key).toBeDefined();
    expect(
      callsTo('/orders').map(({ headers }) => headers['Idempotency-Key']),
    ).toEqual([key, key]);
  });

  it.each([
    [409, 'PAYMENT.ALREADY_SENT'],
    [503, 'PAYMENT.GATEWAY_UNAVAILABLE'],
  ])(
    'waits for the result when the API answers %i %s',
    async (status, errorCode) => {
      answers[PAYMENT] = [answer({ errorCode }, status)];

      await expect(payPurchase(startCheckout(), card)).resolves.toBeUndefined();
    },
  );

  it('fails when the payment could not be sent', async () => {
    answers[PAYMENT] = [answer({}, 500)];

    await expect(payPurchase(startCheckout(), card)).rejects.toMatchObject({
      status: 500,
    });
  });

  it('does not pay again an order that already has its result', async () => {
    answers['/orders'] = [
      placedOrder(1, {
        status: 'PAID',
        transaction: { reference: 'TRX-1', status: 'APPROVED' },
      }),
    ];

    await payPurchase(startCheckout(), card);

    expect(callsTo(PAYMENT)).toHaveLength(0);
  });

  it.each(['DECLINED', 'ERROR'])(
    'pays again the same order after a payment in %s',
    async (status) => {
      answers['/orders'] = [
        placedOrder(1, { transaction: { reference: 'TRX-1', status } }),
      ];
      answers['/orders/ORD-1/transactions'] = [
        answer({ reference: 'TRX-2', status: 'PENDING' }, 201),
      ];
      answers['/orders/ORD-1/transactions/TRX-2/payment'] = [answer({})];
      const store = startCheckout();

      await payPurchase(store, card);

      const [retry] = callsTo('/orders/ORD-1/transactions');
      expect(retry.headers).toMatchObject({
        Authorization: 'Bearer access-1',
        'Idempotency-Key': expect.stringMatching(/^[\da-f-]{36}$/),
      });
      expect(callsTo(PAYMENT)).toHaveLength(0);
      expect(callsTo('/orders/ORD-1/transactions/TRX-2/payment')).toHaveLength(
        1,
      );
      expect(store.getState().purchase?.order).toMatchObject({
        reference: 'ORD-1',
        transactionReference: 'TRX-2',
      });
    },
  );

  it('does not charge again an order closed after its payment was approved', async () => {
    answers['/orders'] = [
      placedOrder(1, {
        status: 'EXPIRED',
        transaction: { reference: 'TRX-1', status: 'APPROVED' },
      }),
    ];

    await payPurchase(startCheckout(), card);

    expect(callsTo('/orders')).toHaveLength(1);
    expect(callsTo(PAYMENT)).toHaveLength(0);
  });

  it('creates another order when the previous one expired', async () => {
    answers['/orders'] = [
      placedOrder(1, { status: 'EXPIRED' }),
      placedOrder(2),
    ];
    answers['/orders/ORD-2/transactions/TRX-2/payment'] = [answer({})];
    const store = startCheckout();

    await payPurchase(store, card);

    const [first, second] = callsTo('/orders').map(
      ({ headers }) => headers['Idempotency-Key'],
    );
    expect(second).not.toBe(first);
    expect(store.getState().purchase?.order?.reference).toBe('ORD-2');
  });

  describe('when the purchase changes after its order was created', () => {
    async function failAndChange() {
      const store = startCheckout();
      answers[PAYMENT] = [loseConnection];
      await expect(payPurchase(store, card)).rejects.toThrow();
      store.dispatch(quantityChanged({ variantId: 'running-38', quantity: 2 }));

      return store;
    }

    it.each([
      ['cancels the previous order', answer({ status: 'CANCELLED' })],
      [
        'leaves an order that is already closed',
        answer({ errorCode: 'ORDER.NOT_CANCELLABLE' }, 409),
      ],
    ])('%s and creates another one', async (_case, cancellation) => {
      const store = await failAndChange();
      answers[CANCELLATION] = [cancellation];
      answers['/orders'] = [placedOrder(2)];
      answers['/orders/ORD-2/transactions/TRX-2/payment'] = [answer({})];

      await payPurchase(store, card);

      expect(callsTo(CANCELLATION)[0].headers.Authorization).toBe(
        'Bearer access-1',
      );
      expect(store.getState().purchase?.order?.reference).toBe('ORD-2');
    });

    it('charges nothing else while the previous payment is in progress', async () => {
      const store = await failAndChange();
      answers[CANCELLATION] = [
        answer({ errorCode: 'PAYMENT.IN_PROGRESS' }, 409),
      ];

      await payPurchase(store, card);

      expect(callsTo('/orders')).toHaveLength(1);
      expect(store.getState().purchase?.order?.reference).toBe('ORD-1');
    });

    it('fails when the previous order cannot be checked', async () => {
      const store = await failAndChange();
      answers[CANCELLATION] = [answer({}, 500)];

      await expect(payPurchase(store, card)).rejects.toMatchObject({
        status: 500,
      });
      expect(callsTo('/orders')).toHaveLength(1);
    });
  });

  it('needs the delivery', async () => {
    await expect(payPurchase(createStore(), card)).rejects.toThrow(
      'The purchase has no delivery',
    );
  });
});
