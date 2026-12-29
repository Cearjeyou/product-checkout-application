import { itemAdded, type CartItem } from '@/features/cart/cartSlice.ts';
import { createStore } from './store.ts';

const item: CartItem = {
  productId: '01a2be39-077f-7411-987e-a11652312c06',
  variantId: '01a2be39-0790-7000-8000-000000000038',
  quantity: 2,
};

describe('createStore', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  it('recovers the cart when the app starts again', () => {
    createStore().dispatch(itemAdded(item));

    expect(createStore().getState()).toEqual({
      cart: { items: [item] },
      delivery: null,
      deliveryDraft: null,
      purchase: null,
    });
  });

  it('starts empty when the stored state is not valid', () => {
    localStorage.setItem('shoes-star', '{"cart":null}');

    expect(createStore().getState()).toEqual({
      cart: { items: [] },
      delivery: null,
      deliveryDraft: null,
      purchase: null,
    });
  });
});
