import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router';
import { createStore } from '@/app/store.ts';
import type { Product } from '@/features/products/product.ts';
import AddToCartForm from './AddToCartForm.tsx';
import { itemAdded } from './cartSlice.ts';

const product: Product = {
  id: 'product-id',
  name: 'Tenis Nube Running',
  description: 'Tenis de running.',
  priceInCents: 45990000,
  currency: 'COP',
  availableUnits: 14,
  isSoldOut: false,
  images: [],
  variants: [
    { id: 'variant-38', size: '38', availableUnits: 2, isSoldOut: false },
    { id: 'variant-39', size: '39', availableUnits: 12, isSoldOut: false },
    { id: 'variant-40', size: '40', availableUnits: 0, isSoldOut: true },
  ],
};

describe('AddToCartForm', () => {
  function renderForm(shown: Product = product) {
    const store = createStore();

    render(
      <Provider store={store}>
        <MemoryRouter>
          <AddToCartForm product={shown} />
        </MemoryRouter>
      </Provider>,
    );

    return store;
  }

  function getAddButton() {
    return screen.getByRole('button', { name: 'Agregar a la compra' });
  }

  beforeEach(() => {
    localStorage.clear();
  });

  it('adds one unit of the chosen size', async () => {
    const store = renderForm();

    await userEvent.click(
      screen.getByRole('radio', { name: '39 12 unidades' }),
    );
    await userEvent.click(getAddButton());

    expect(store.getState().cart.items).toEqual([
      { productId: 'product-id', variantId: 'variant-39', quantity: 1 },
    ]);
    expect(screen.getByRole('status')).toHaveTextContent(
      'Agregaste la talla 39.',
    );
    expect(screen.getByRole('link', { name: 'Ver compra' })).toHaveAttribute(
      'href',
      '/cart',
    );
  });

  it('asks for a size when none is chosen', async () => {
    const store = renderForm();

    await userEvent.click(getAddButton());

    expect(screen.getByText('Elige una talla.')).toBeVisible();
    expect(store.getState().cart.items).toEqual([]);

    await userEvent.click(screen.getByRole('radio', { name: '38 2 unidades' }));

    expect(screen.queryByText('Elige una talla.')).not.toBeInTheDocument();
  });

  it('does not let choose a sold out size', () => {
    renderForm();

    expect(screen.getByRole('radio', { name: '40 Agotada' })).toBeDisabled();
  });

  it('stops at the units available of the size', async () => {
    const store = renderForm();

    await userEvent.click(screen.getByRole('radio', { name: '38 2 unidades' }));
    await userEvent.click(getAddButton());
    await userEvent.click(getAddButton());

    expect(getAddButton()).toBeDisabled();
    expect(
      screen.getByText(
        'Ya llevas todas las unidades disponibles de esta talla.',
      ),
    ).toBeVisible();
    expect(store.getState().cart.items[0].quantity).toBe(2);
  });

  it('stops at ten units of a size', async () => {
    const store = renderForm();
    store.dispatch(
      itemAdded({
        productId: 'product-id',
        variantId: 'variant-39',
        quantity: 10,
      }),
    );

    await userEvent.click(
      screen.getByRole('radio', { name: '39 12 unidades' }),
    );

    expect(getAddButton()).toBeDisabled();
    expect(
      screen.getByText('Puedes llevar hasta 10 unidades por talla.'),
    ).toBeVisible();
  });

  it('stops at twenty different sizes', async () => {
    const store = renderForm();
    for (let index = 0; index < 20; index += 1) {
      store.dispatch(
        itemAdded({
          productId: 'other-product',
          variantId: `other-${index}`,
          quantity: 1,
        }),
      );
    }

    await userEvent.click(
      screen.getByRole('radio', { name: '39 12 unidades' }),
    );

    expect(getAddButton()).toBeDisabled();
    expect(
      screen.getByText('Puedes llevar hasta 20 tallas distintas por compra.'),
    ).toBeVisible();
  });

  it('has no button when the product is sold out', () => {
    renderForm({ ...product, isSoldOut: true });

    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});
