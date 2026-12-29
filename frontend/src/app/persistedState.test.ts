import type { CartState } from '@/features/cart/cartSlice.ts';
import type { Delivery } from '@/features/delivery/deliverySchema.ts';
import type { PurchaseState } from '@/features/payment/purchaseSlice.ts';
import { loadPersistedState, savePersistedState } from './persistedState.ts';

const cart: CartState = {
  items: [
    {
      productId: '01a2be39-077f-7411-987e-a11652312c06',
      variantId: '01a2be39-0790-7000-8000-000000000038',
      quantity: 2,
    },
  ],
};
const delivery: Delivery = {
  documentType: 'CC',
  documentNumber: '1020304050',
  verificationDigit: '',
  firstName: 'Ana',
  lastName: 'Pérez',
  businessName: '',
  email: 'ana@example.com',
  phone: '300 123 4567',
  departmentId: '01a2be39-0700-7000-8000-000000000001',
  cityId: '01a2be39-0700-7000-8000-000000000002',
  addressLine: 'Calle 10 # 20-30',
  additionalDetails: '',
};

const deliveryDraft: Delivery = { ...delivery, phone: '300', cityId: '' };
const purchase: PurchaseState = {
  idempotencyKey: '8e03978e-40d5-43e8-bc93-6894a57f9324',
  request: '{}',
  items: [{ variantId: 'variant', quantity: 1 }],
  isPaid: false,
  order: {
    reference: 'ORD-1',
    accessToken: 'access-token',
    transactionReference: 'TRX-1',
  },
};

describe('persistedState', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('recovers what was saved', () => {
    savePersistedState({ cart, delivery, deliveryDraft, purchase });

    expect(loadPersistedState()).toEqual({
      cart,
      delivery,
      deliveryDraft,
      purchase,
    });
  });

  it('keeps the personal data only until the tab closes', () => {
    savePersistedState({ cart, delivery, deliveryDraft, purchase });

    expect(localStorage.getItem('shoes-star')).toBe(JSON.stringify({ cart }));
    expect(sessionStorage.getItem('shoes-star')).toBe(
      JSON.stringify({ delivery, deliveryDraft, purchase }),
    );
  });

  it('never saves other parts of the state, such as the card', () => {
    const state = {
      cart,
      delivery,
      deliveryDraft,
      purchase,
      card: { number: '4242424242424242' },
    };

    savePersistedState(state);

    expect(JSON.stringify([localStorage, sessionStorage])).not.toContain(
      '4242',
    );
  });

  it('finds nothing the first time', () => {
    expect(loadPersistedState()).toEqual({});
  });

  it.each([
    ['text that is not JSON', '{'],
    ['another shape', '{"cart":[]}'],
    [
      'units out of range',
      JSON.stringify({ cart: { items: [{ ...cart.items[0], quantity: 0 }] } }),
    ],
  ])('discards a cart with %s', (_case, stored) => {
    localStorage.setItem('shoes-star', stored);

    expect(loadPersistedState()).toEqual({});
  });

  it('keeps the cart when the delivery is not valid', () => {
    savePersistedState({ cart, delivery, deliveryDraft, purchase });
    sessionStorage.setItem(
      'shoes-star',
      JSON.stringify({
        delivery: { ...delivery, phone: '123' },
        deliveryDraft,
        purchase,
      }),
    );

    expect(loadPersistedState()).toEqual({ cart });
  });

  it('keeps working when the browser blocks the storage', () => {
    const block = () => {
      throw new DOMException('Blocked', 'SecurityError');
    };
    jest.spyOn(Storage.prototype, 'getItem').mockImplementation(block);
    jest.spyOn(Storage.prototype, 'setItem').mockImplementation(block);

    expect(() =>
      savePersistedState({ cart, delivery, deliveryDraft, purchase }),
    ).not.toThrow();
    expect(loadPersistedState()).toEqual({});
  });
});
