import cartReducer, { itemAdded, type CartItem } from './cartSlice.ts';

const size38: CartItem = {
  productId: '01a2be39-077f-7411-987e-a11652312c06',
  variantId: '01a2be39-0790-7000-8000-000000000038',
  quantity: 2,
};
const size39: CartItem = {
  ...size38,
  variantId: '01a2be39-0790-7000-8000-000000000039',
};

describe('cartSlice', () => {
  function addAll(...items: CartItem[]) {
    return items.reduce(
      (state, item) => cartReducer(state, itemAdded(item)),
      cartReducer(undefined, { type: 'init' }),
    );
  }

  it('starts empty', () => {
    expect(addAll()).toEqual({ items: [] });
  });

  it('keeps each size of a product on its own line', () => {
    expect(addAll(size38, size39)).toEqual({ items: [size38, size39] });
  });

  it('adds up the units of a size that is already there', () => {
    expect(addAll(size38, { ...size38, quantity: 3 })).toEqual({
      items: [{ ...size38, quantity: 5 }],
    });
  });

  it('keeps at most ten units of a size', () => {
    expect(
      addAll({ ...size38, quantity: 11 }, size39, {
        ...size39,
        quantity: 9,
      }).items.map((item) => item.quantity),
    ).toEqual([10, 10]);
  });
});
