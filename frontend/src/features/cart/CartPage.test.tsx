import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router';
import { createStore, type AppStore } from '@/app/store.ts';
import {
  orderPlaced,
  purchaseStarted,
} from '@/features/payment/purchaseSlice.ts';
import CardProvider from '@/features/payment/CardProvider.tsx';
import type { Product, ProductVariant } from '@/features/products/product.ts';
import CartLink from './CartLink.tsx';
import CartPage from './CartPage.tsx';
import { itemAdded, type CartItem } from './cartSlice.ts';

function createProduct(
  id: string,
  name: string,
  priceInCents: number,
  variants: ProductVariant[],
): Product {
  return {
    id,
    name,
    description: '',
    priceInCents,
    currency: 'COP',
    availableUnits: 1,
    isSoldOut: false,
    images: [],
    variants,
  };
}

const running = createProduct('running', 'Tenis Nube', 45990000, [
  { id: 'running-38', size: '38', availableUnits: 3, isSoldOut: false },
  { id: 'running-39', size: '39', availableUnits: 1, isSoldOut: false },
  { id: 'running-40', size: '40', availableUnits: 0, isSoldOut: true },
]);
const derby = createProduct('derby', 'Derby Café', 34990000, [
  { id: 'derby-41', size: '41', availableUnits: 20, isSoldOut: false },
]);

describe('CartPage', () => {
  const fetchMock = jest.spyOn(globalThis, 'fetch');
  let responses: Record<string, () => Promise<Response>>;
  let prepare: (store: AppStore) => void;

  function renderPage(...items: [string, string, number][]) {
    const store = createStore();
    items.forEach(([productId, variantId, quantity]) => {
      const item: CartItem = { productId, variantId, quantity };
      store.dispatch(itemAdded(item));
    });

    prepare(store);

    render(
      <Provider store={store}>
        <QueryClientProvider
          client={
            new QueryClient({ defaultOptions: { queries: { retry: false } } })
          }
        >
          <MemoryRouter>
            <CartLink />
            <CardProvider>
              <CartPage />
            </CardProvider>
          </MemoryRouter>
        </QueryClientProvider>
      </Provider>,
    );
  }

  async function findLine(name: string) {
    const button = await screen.findByRole('button', {
      name: `Quitar ${name}`,
    });

    return within(button.closest('li')!);
  }

  function getSummary() {
    return screen.getByRole('region', { name: 'Subtotal de la compra' });
  }

  function getPayButton() {
    return screen.getByRole('button', { name: 'Pay with credit card' });
  }

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    prepare = () => {};
    responses = {
      running: () => Promise.resolve(Response.json(running)),
      derby: () => Promise.resolve(Response.json(derby)),
    };
    fetchMock.mockReset().mockImplementation((url) => {
      const productId = (url as string).split('/').at(-1)!;

      return responses[productId]();
    });
  });

  it('shows each size with its price and the subtotal', async () => {
    renderPage(['running', 'running-38', 2], ['derby', 'derby-41', 1]);

    const line = await findLine('Tenis Nube, talla 38');

    expect(line.getByText('Talla 38')).toBeVisible();
    expect(line.getByText('$ 459.900')).toBeVisible();
    expect(line.getByText('2')).toBeVisible();
    expect(await findLine('Derby Café, talla 41')).toBeTruthy();
    expect(getSummary()).toHaveTextContent('$ 1.269.700');
    expect(getPayButton()).toBeEnabled();
    expect(screen.getByRole('link', { name: 'Compra (3)' })).toBeVisible();
  });

  it('asks once for a product with several sizes', async () => {
    renderPage(['running', 'running-38', 1], ['running', 'running-39', 1]);

    await findLine('Tenis Nube, talla 39');

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('changes the units up to the ones available', async () => {
    renderPage(['running', 'running-38', 1]);

    const line = await findLine('Tenis Nube, talla 38');
    const less = line.getByRole('button', { name: 'Una unidad menos' });
    const more = line.getByRole('button', { name: 'Una unidad más' });

    expect(less).toBeDisabled();
    await userEvent.click(more);
    await userEvent.click(more);

    expect(line.getByText('3')).toBeVisible();
    expect(more).toBeDisabled();

    await userEvent.click(less);

    expect(line.getByText('2')).toBeVisible();
    expect(getSummary()).toHaveTextContent('$ 919.800');
  });

  it('changes the units up to ten', async () => {
    renderPage(['derby', 'derby-41', 10]);

    const line = await findLine('Derby Café, talla 41');

    expect(line.getByRole('button', { name: 'Una unidad más' })).toBeDisabled();
  });

  it('removes a size and ends empty', async () => {
    renderPage(['running', 'running-38', 1]);

    await userEvent.click(
      await screen.findByRole('button', {
        name: 'Quitar Tenis Nube, talla 38',
      }),
    );

    expect(screen.getByText('Tu compra está vacía.')).toBeVisible();
    expect(
      screen.getByRole('link', { name: 'Ver todo el calzado' }),
    ).toBeVisible();
    expect(getSummary()).toHaveTextContent('$ 0');
    expect(getPayButton()).toBeDisabled();
  });

  it('blocks the payment until the units fit the ones left', async () => {
    renderPage(['running', 'running-39', 2]);

    const line = await findLine('Tenis Nube, talla 39');

    expect(
      line.getByText('Solo queda 1 unidad. Ajusta la cantidad para continuar.'),
    ).toBeVisible();
    expect(getPayButton()).toBeDisabled();

    await userEvent.click(
      line.getByRole('button', { name: 'Una unidad menos' }),
    );

    expect(line.queryByText(/Solo queda/)).not.toBeInTheDocument();
    expect(getPayButton()).toBeEnabled();
  });

  it('says how many units are left when there are several', async () => {
    renderPage(['running', 'running-38', 5]);

    expect(
      await screen.findByText(
        'Solo quedan 3 unidades. Ajusta la cantidad para continuar.',
      ),
    ).toBeVisible();
  });

  it('leaves a sold out size out of the subtotal', async () => {
    renderPage(['running', 'running-40', 1], ['derby', 'derby-41', 1]);

    const line = await findLine('Tenis Nube, talla 40');

    expect(
      line.getByText('Esta talla se agotó. Quítala para continuar.'),
    ).toBeVisible();
    expect(line.queryByRole('group')).not.toBeInTheDocument();
    expect(getSummary()).toHaveTextContent('$ 349.900');
    expect(getPayButton()).toBeDisabled();
  });

  it('asks to remove a product that is no longer sold', async () => {
    responses.running = () =>
      Promise.resolve(new Response(null, { status: 404 }));
    renderPage(['running', 'running-38', 1], ['derby', 'derby-41', 1]);

    const line = await findLine('producto no disponible');

    expect(
      line.getByText(
        'Este producto ya no está disponible. Quítalo para continuar.',
      ),
    ).toBeVisible();
    expect(getPayButton()).toBeDisabled();
  });

  it('asks to remove a size that no longer exists', async () => {
    renderPage(['running', 'running-99', 1]);

    const line = await findLine('Tenis Nube');

    expect(line.getByText(/ya no está disponible/)).toBeVisible();
  });

  it('counts as available the units that its own order reserved', async () => {
    prepare = (store) => {
      store.dispatch(
        purchaseStarted({
          idempotencyKey: 'key',
          request: '{}',
          items: [{ variantId: 'running-40', quantity: 2 }],
        }),
      );
      store.dispatch(
        orderPlaced({
          reference: 'ORD-1',
          accessToken: 'access-token',
          transactionReference: 'TRX-1',
        }),
      );
    };
    renderPage(['running', 'running-40', 2], ['running', 'running-39', 1]);

    const line = await findLine('Tenis Nube, talla 40');

    expect(line.queryByText(/agotó/)).not.toBeInTheDocument();
    expect(line.getByRole('button', { name: 'Una unidad más' })).toBeDisabled();
    expect(getPayButton()).toBeEnabled();
  });

  it('shows that the cart is loading', () => {
    responses.running = () => new Promise(() => {});
    renderPage(['running', 'running-38', 1]);

    expect(screen.getByRole('status')).toHaveTextContent('Cargando tu compra');
  });

  it('loads the products again after an error', async () => {
    responses.running = () =>
      Promise.resolve(new Response(null, { status: 500 }));
    renderPage(['running', 'running-38', 1], ['derby', 'derby-41', 1]);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No pudimos cargar tu compra. Inténtalo de nuevo.',
    );
    expect(
      screen.queryByRole('button', { name: 'Pay with credit card' }),
    ).not.toBeInTheDocument();

    responses.running = () => Promise.resolve(Response.json(running));
    await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }));

    expect(await findLine('Tenis Nube, talla 38')).toBeTruthy();
  });
});
