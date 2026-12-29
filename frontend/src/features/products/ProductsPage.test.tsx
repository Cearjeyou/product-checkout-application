import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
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

  function renderPage() {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <ProductsPage />
        </MemoryRouter>
      </QueryClientProvider>,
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
    expect(screen.getByText('2 productos')).toBeVisible();
  });

  it('asks the API for every product of the catalog', async () => {
    respondWith(running);

    renderPage();
    await screen.findByText('1 producto');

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
});
