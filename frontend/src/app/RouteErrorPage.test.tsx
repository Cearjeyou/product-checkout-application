import { render, screen } from '@testing-library/react';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import RouteErrorPage from './RouteErrorPage.tsx';

describe('RouteErrorPage', () => {
  it('offers to try again when a page cannot be downloaded', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    const router = createMemoryRouter([
      {
        path: '/',
        errorElement: <RouteErrorPage />,
        hydrateFallbackElement: <p>Cargando</p>,
        lazy: () => Promise.reject(new TypeError('Failed to fetch')),
      },
    ]);

    render(<RouterProvider router={router} />);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No pudimos abrir esta página. Inténtalo de nuevo.',
    );
    expect(screen.getByRole('button', { name: 'Reintentar' })).toBeEnabled();
  });
});
