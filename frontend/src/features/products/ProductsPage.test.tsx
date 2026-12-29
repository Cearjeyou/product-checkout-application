import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router';
import { createStore } from '@/app/store.ts';
import {
  orderPlaced,
  purchaseCompleted,
  purchaseStarted,
} from '@/features/payment/purchaseSlice.ts';
import type { ProductSummary } from './product.ts';
import ProductsPage from './ProductsPage.tsx';

const running: ProductSummary = {
  id: 'running-id',
  name: 'Tenis Nube Running',
  priceInCents: 45990000,
  currency: 'COP',
  availableUnits: 37,
  isSoldOut: false,
  images: [
    {
      url: 'https://images.test/side.webp',
      altText: 'Tenis gris visto de lado',
      width: 1080,
      height: 1080,
    },
    {
      url: 'https://images.test/top.webp',
      altText: 'Tenis gris visto desde arriba',
      width: 1080,
      height: 1080,
    },
  ],
  variants: [
    { id: 'variant-38', size: '38' },
    { id: 'variant-38-5', size: '38.5' },
  ],
};

const soldOut: ProductSummary = {
  ...running,
  id: 'sold-out-id',
  name: 'Oxford Negro',
  availableUnits: 0,
  isSoldOut: true,
  images: [],
  variants: [],
};

describe('ProductsPage', () => {
  const fetchMock = jest.spyOn(globalThis, 'fetch');

  function renderPage(store = createStore()) {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    render(
      <Provider store={store}>
        <QueryClientProvider client={queryClient}>
          <MemoryRouter>
            <ProductsPage />
          </MemoryRouter>
        </QueryClientProvider>
      </Provider>,
    );
  }

  function respondWith(...products: ProductSummary[]) {
    fetchMock.mockResolvedValueOnce(
      Response.json({ data: products, total: products.length }),
    );
  }

  async function findCard(name: string) {
    const heading = await screen.findByRole('heading', { level: 2, name });

    return within(heading.closest('article')!);
  }

  afterEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    fetchMock.mockReset();
  });

  it('shows each product with its main photo, price, units and sizes', async () => {
    respondWith(running, { ...running, id: 'last-id', availableUnits: 1 });

    renderPage();
    const [card, lastUnitCard] = (await screen.findAllByRole('article')).map(
      (article) => within(article),
    );

    expect(card.getByRole('img')).toHaveAccessibleName(
      'Tenis gris visto de lado',
    );
    expect(card.getByRole('img')).toHaveAttribute('width', '1080');
    expect(card.getByText('$ 459.900')).toBeVisible();
    expect(card.getByText('37 unidades disponibles')).toBeVisible();
    expect(lastUnitCard.getByText('1 unidad disponible')).toBeVisible();
    expect(
      within(card.getByRole('list', { name: 'Tallas disponibles' }))
        .getAllByRole('listitem')
        .map((size) => size.textContent),
    ).toEqual(['38', '38.5']);
    expect(card.getByRole('link')).toHaveAttribute(
      'href',
      '/products/running-id',
    );
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      'Calzado',
    );
  });

  it('asks the API for every product of the catalog', async () => {
    respondWith(running);

    renderPage();
    await screen.findByRole('article');

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/v1/products?limit=100',
      expect.anything(),
    );
  });

  it('loads first only the photos at the top of the page', async () => {
    respondWith(...['1', '2', '3', '4', '5'].map((id) => ({ ...running, id })));

    renderPage();
    const photos = await screen.findAllByRole('img');

    expect(photos.map((photo) => photo.getAttribute('loading'))).toEqual([
      'eager',
      'eager',
      'eager',
      'eager',
      'lazy',
    ]);
  });

  it('marks a product with no units as sold out', async () => {
    respondWith(soldOut);

    renderPage();
    const card = await findCard('Oxford Negro');

    expect(card.getByText('Agotado')).toBeVisible();
    expect(card.getByText('Sin tallas')).toBeVisible();
    expect(card.queryByText(/disponible/)).not.toBeInTheDocument();
    expect(card.queryByRole('list')).not.toBeInTheDocument();
    expect(card.getByText('Sin imagen')).toBeVisible();
  });

  it('shows that the products are loading', () => {
    fetchMock.mockReturnValueOnce(new Promise(() => {}));

    renderPage();

    expect(screen.getByRole('status')).toHaveTextContent('Cargando productos');
  });

  it('loads the products again after an error', async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 500 }));
    respondWith(running);

    renderPage();
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No pudimos cargar los productos. Inténtalo de nuevo.',
    );
    await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }));

    expect(await findCard('Tenis Nube Running')).toBeTruthy();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  describe('with an order', () => {
    function placeOrder() {
      const store = createStore();
      store.dispatch(
        purchaseStarted({ idempotencyKey: 'key', request: '{}', items: [] }),
      );
      store.dispatch(
        orderPlaced({
          reference: 'ORD-1',
          accessToken: 'access-token',
          transactionReference: 'TRX-1',
        }),
      );

      return store;
    }

    function answer(cancellation: () => Response) {
      fetchMock.mockImplementation((url) =>
        Promise.resolve(
          (url as string).endsWith('/cancellation')
            ? cancellation()
            : Response.json({ data: [running], total: 1 }),
        ),
      );
    }

    function countCalls(ending: string) {
      return fetchMock.mock.calls.filter(([url]) =>
        (url as string).endsWith(ending),
      ).length;
    }

    it('releases an order without paying and reads the stock again', async () => {
      answer(() => Response.json({ status: 'CANCELLED' }));
      const store = placeOrder();
      renderPage(store);

      await waitFor(() => expect(store.getState().purchase).toBeNull());
      await waitFor(() => expect(countCalls('limit=100')).toBe(2));
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/v1/orders/ORD-1/cancellation',
        expect.objectContaining({
          headers: expect.objectContaining({
            Authorization: 'Bearer access-token',
          }),
        }),
      );
    });

    it('forgets an order that is already closed', async () => {
      answer(() =>
        Response.json({ errorCode: 'ORDER.NOT_CANCELLABLE' }, { status: 409 }),
      );
      const store = placeOrder();
      renderPage(store);

      await waitFor(() => expect(store.getState().purchase).toBeNull());
    });

    it.each([
      [409, { errorCode: 'PAYMENT.IN_PROGRESS' }],
      [500, {}],
    ])('keeps the order when the API answers %i', async (status, body) => {
      answer(() => Response.json(body, { status }));
      const store = placeOrder();
      renderPage(store);
      await screen.findByRole('article');

      expect(countCalls('/cancellation')).toBe(1);
      expect(store.getState().purchase?.order?.reference).toBe('ORD-1');
    });

    it('forgets a paid order without cancelling it', async () => {
      answer(() => Response.json({}));
      const store = placeOrder();
      store.dispatch(purchaseCompleted());
      renderPage(store);
      await screen.findByRole('article');

      expect(store.getState().purchase).toBeNull();
      expect(countCalls('/cancellation')).toBe(0);
    });
  });
});
