import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import { MemoryRouter, Route, Routes } from 'react-router';
import { createStore } from '@/app/store.ts';
import PaymentPage from './PaymentPage.tsx';
import { orderPlaced, purchaseStarted } from './purchaseSlice.ts';

describe('PaymentPage', () => {
  const fetchMock = jest.spyOn(globalThis, 'fetch');

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    fetchMock.mockReset();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  function renderPage({ hasOrder = true } = {}) {
    const store = createStore();

    if (hasOrder) {
      store.dispatch(purchaseStarted({ idempotencyKey: 'key', request: '{}' }));
      store.dispatch(
        orderPlaced({
          reference: 'ORD-1',
          accessToken: 'access-token',
          transactionReference: 'TRX-1',
        }),
      );
    }

    render(
      <Provider store={store}>
        <QueryClientProvider
          client={
            new QueryClient({ defaultOptions: { queries: { retry: false } } })
          }
        >
          <MemoryRouter initialEntries={['/payment']}>
            <Routes>
              <Route path="payment" element={<PaymentPage />} />
              <Route path="cart" element={<p>Compra</p>} />
            </Routes>
          </MemoryRouter>
        </QueryClientProvider>
      </Provider>,
    );
  }

  function answerStatus(status: string) {
    fetchMock.mockResolvedValueOnce(Response.json({ status }));
  }

  it('asks for the result until it arrives', async () => {
    jest.useFakeTimers();
    answerStatus('PENDING');
    answerStatus('PENDING');
    answerStatus('APPROVED');
    renderPage();

    expect(screen.getByRole('status')).toHaveTextContent(
      'Estamos procesando tu pago. No cierres esta página.',
    );
    await act(() => jest.advanceTimersByTimeAsync(4_100));

    expect(screen.getByText('Tu pago fue aprobado.')).toBeVisible();
    await act(() => jest.advanceTimersByTimeAsync(10_000));
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/v1/orders/ORD-1/transactions/TRX-1',
      expect.objectContaining({
        headers: { Authorization: 'Bearer access-token' },
      }),
    );
  });

  it.each(['DECLINED', 'ERROR', 'CANCELLED'])(
    'says that a payment in %s was not approved',
    async (status) => {
      answerStatus(status);
      renderPage();

      expect(await screen.findByText('Tu pago no fue aprobado.')).toBeVisible();
    },
  );

  it('asks again after an error', async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 500 }));
    answerStatus('APPROVED');
    renderPage();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No pudimos consultar tu pago. Inténtalo de nuevo.',
    );
    await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }));

    expect(await screen.findByText('Tu pago fue aprobado.')).toBeVisible();
  });

  it('goes to the cart when there is no payment', () => {
    renderPage({ hasOrder: false });

    expect(screen.getByText('Compra')).toBeVisible();
  });
});
