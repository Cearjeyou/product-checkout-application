import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import { MemoryRouter, Route, Routes } from 'react-router';
import { createStore } from '@/app/store.ts';
import type { Product } from './product.ts';
import ProductDetailPage from './ProductDetailPage.tsx';

const running: Product = {
  id: 'running-id',
  name: 'Tenis Nube Running',
  description: 'Tenis de running con suela de amortiguación alta.',
  priceInCents: 45990000,
  currency: 'COP',
  availableUnits: 5,
  isSoldOut: false,
  images: ['de lado', 'desde arriba'].map((view) => ({
    url: `https://images.test/${view}.webp`,
    altText: `Tenis gris visto ${view}`,
    width: 1080,
    height: 1080,
  })),
  variants: [
    { id: 'variant-38', size: '38', availableUnits: 4, isSoldOut: false },
    { id: 'variant-38-5', size: '38.5', availableUnits: 1, isSoldOut: false },
    { id: 'variant-39', size: '39', availableUnits: 0, isSoldOut: true },
  ],
};

describe('ProductDetailPage', () => {
  const fetchMock = jest.spyOn(globalThis, 'fetch');

  function renderPage() {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    render(
      <Provider store={createStore()}>
        {' '}
        <QueryClientProvider client={queryClient}>
          <MemoryRouter initialEntries={['/products/running-id']}>
            <Routes>
              <Route
                path="products/:productId"
                element={<ProductDetailPage />}
              />
            </Routes>
          </MemoryRouter>
        </QueryClientProvider>
      </Provider>,
    );
  }

  afterEach(() => {
    fetchMock.mockReset();
  });

  it('shows the description, the price and the units of the product', async () => {
    fetchMock.mockResolvedValueOnce(Response.json(running));

    renderPage();

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Tenis Nube Running',
      }),
    ).toBeVisible();
    expect(screen.getByText(running.description)).toBeVisible();
    expect(screen.getByText('$ 459.900')).toBeVisible();
    expect(screen.getByText('5 unidades disponibles')).toBeVisible();
    expect(document.title).toBe('Tenis Nube Running | Shoes Star');
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/v1/products/running-id',
      expect.anything(),
    );
  });

  it('shows every photo of the product', async () => {
    fetchMock.mockResolvedValueOnce(Response.json(running));

    renderPage();
    const gallery = await screen.findByRole('list', {
      name: 'Fotos del producto',
    });

    expect(
      within(gallery)
        .getAllByRole('img')
        .map((photo) => photo.getAttribute('alt')),
    ).toEqual(['Tenis gris visto de lado', 'Tenis gris visto desde arriba']);
  });

  it('shows the units of every size and marks the sold out ones', async () => {
    fetchMock.mockResolvedValueOnce(Response.json(running));

    renderPage();
    const sizes = within(
      await screen.findByRole('group', { name: 'Tallas' }),
    ).getAllByRole('radio');

    expect(sizes[0]).toHaveAccessibleName('38 4 unidades');
    expect(sizes[1]).toHaveAccessibleName('38.5 1 unidad');
    expect(sizes[2]).toHaveAccessibleName('39 Agotada');
    expect(sizes[2]).toBeDisabled();
  });

  it('marks a sold out product and the missing photos', async () => {
    fetchMock.mockResolvedValueOnce(
      Response.json({
        ...running,
        availableUnits: 0,
        isSoldOut: true,
        images: [],
      }),
    );

    renderPage();

    expect(await screen.findByText('Agotado')).toBeVisible();
    expect(screen.getByText('Sin imagen')).toBeVisible();
    expect(screen.queryByText(/disponibles/)).not.toBeInTheDocument();
  });

  it('shows that the product is loading', () => {
    fetchMock.mockReturnValueOnce(new Promise(() => {}));

    renderPage();

    expect(screen.getByRole('status')).toHaveTextContent('Cargando producto');
  });

  it('loads the product again after an error', async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 500 }));
    fetchMock.mockResolvedValueOnce(Response.json(running));

    renderPage();
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No pudimos cargar este producto. Inténtalo de nuevo.',
    );
    await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }));

    expect(
      await screen.findByRole('heading', { name: 'Tenis Nube Running' }),
    ).toBeVisible();
  });

  it.each([400, 404])(
    'offers the way back to the list when the API responds with %i',
    async (status) => {
      fetchMock.mockResolvedValueOnce(new Response(null, { status }));

      renderPage();

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'Este producto no está disponible.',
      );
      expect(
        screen.getByRole('link', { name: 'Ver todo el calzado' }),
      ).toHaveAttribute('href', '/');
      expect(
        screen.queryByRole('button', { name: 'Reintentar' }),
      ).not.toBeInTheDocument();
    },
  );
});
