import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from './App.tsx';

describe('App', () => {
  beforeEach(() => {
    jest.spyOn(window, 'scrollTo').mockImplementation(() => {});
    jest
      .spyOn(globalThis, 'fetch')
      .mockImplementation(() =>
        Promise.resolve(Response.json({ data: [], total: 0 })),
      );
  });

  it('opens on the product list', async () => {
    render(<App />);

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Calzado' }),
    ).toBeInTheDocument();
    expect(await screen.findByText('Aún no hay productos.')).toBeVisible();
  });

  it('offers the way back from an address that does not exist', async () => {
    render(<App />);
    act(() => {
      window.history.pushState(null, '', '/unknown');
      window.dispatchEvent(new PopStateEvent('popstate'));
    });

    expect(await screen.findByText('Esta página no existe.')).toBeVisible();

    await userEvent.click(
      screen.getByRole('link', { name: 'Ver todo el calzado' }),
    );

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Calzado' }),
    ).toBeInTheDocument();
  });

  it('downloads the cart when it is opened', async () => {
    render(<App />);

    await userEvent.click(
      await screen.findByRole('link', { name: 'Compra (0)' }),
    );

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Tu compra' }),
    ).toBeInTheDocument();
  });
});
