import { loadPersistedState, savePersistedState } from './persistedState.ts';

const cart = {
  items: [
    {
      productId: '01a2be39-077f-7411-987e-a11652312c06',
      variantId: '01a2be39-0790-7000-8000-000000000038',
      quantity: 2,
    },
  ],
};

describe('persistedState', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('recovers the cart that was saved', () => {
    savePersistedState({ cart });

    expect(loadPersistedState()).toEqual({ cart });
  });

  it('never saves other parts of the state, such as the card', () => {
    const state = { cart, card: { number: '4242424242424242' } };

    savePersistedState(state);

    expect(localStorage).toHaveLength(1);
    expect(localStorage.getItem('shoes-star')).toBe(JSON.stringify({ cart }));
  });

  it('finds nothing the first time', () => {
    expect(loadPersistedState()).toBeUndefined();
  });

  it.each([
    ['text that is not JSON', '{'],
    ['another shape', '{"cart":[]}'],
    [
      'units out of range',
      JSON.stringify({ cart: { items: [{ ...cart.items[0], quantity: 0 }] } }),
    ],
  ])('discards %s', (_case, stored) => {
    localStorage.setItem('shoes-star', stored);

    expect(loadPersistedState()).toBeUndefined();
  });

  it('keeps working when the browser blocks the storage', () => {
    const block = () => {
      throw new DOMException('Blocked', 'SecurityError');
    };
    jest.spyOn(Storage.prototype, 'getItem').mockImplementation(block);
    jest.spyOn(Storage.prototype, 'setItem').mockImplementation(block);

    expect(() => savePersistedState({ cart })).not.toThrow();
    expect(loadPersistedState()).toBeUndefined();
  });
});
