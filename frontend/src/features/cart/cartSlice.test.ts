import cartReducer, {
  itemAdded,
  itemRemoved,
  quantityChanged,
  selectCartUnits,
  type CartItem,
} from './cartSlice.ts';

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

  it('keeps at most twenty different sizes', () => {
    const sizes = Array.from({ length: 21 }, (_, index) => ({
      ...size38,
      variantId: `variant-${index}`,
    }));

    const { items } = addAll(...sizes, { ...size38, variantId: 'variant-0' });

    expect(items).toHaveLength(20);
    expect(items[0].quantity).toBe(4);
  });

  it.each([
    [5, 5],
    [0, 1],
    [11, 10],
  ])('changes the units of a size to %i as %i', (quantity, expected) => {
    const state = cartReducer(
      addAll(size38, size39),
      quantityChanged({ variantId: size38.variantId, quantity }),
    );

    expect(state.items).toEqual([{ ...size38, quantity: expected }, size39]);
  });

  it('ignores a change of a size that is not in the cart', () => {
    const state = addAll(size38);

    expect(
      cartReducer(
        state,
        quantityChanged({ variantId: size39.variantId, quantity: 5 }),
      ),
    ).toEqual(state);
  });

  it('removes only the chosen size', () => {
    expect(
      cartReducer(addAll(size38, size39), itemRemoved(size38.variantId)),
    ).toEqual({ items: [size39] });
  });

  it('counts the units of every size', () => {
    expect(selectCartUnits({ cart: addAll(size38, size39) })).toBe(4);
  });
});
