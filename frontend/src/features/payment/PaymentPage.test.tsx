import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import { MemoryRouter, Route, Routes } from 'react-router';
import { createStore } from '@/app/store.ts';
import { itemAdded } from '@/features/cart/cartSlice.ts';
import CardProvider from './CardProvider.tsx';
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
    store.dispatch(itemAdded({ productId: 'a', variantId: 'b', quantity: 1 }));

    if (hasOrder) {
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
    }

    render(
      <Provider store={store}>
        <QueryClientProvider
          client={
            new QueryClient({ defaultOptions: { queries: { retry: false } } })
          }
        >
          <CardProvider>
            <MemoryRouter initialEntries={['/payment']}>
              <Routes>
                <Route path="payment" element={<PaymentPage />} />
                <Route path="cart" element={<p>Compra</p>} />
              </Routes>
            </MemoryRouter>
          </CardProvider>
        </QueryClientProvider>
      </Provider>,
    );

    return store;
  }

  function answerStatus(status: string, orderStatus = 'PENDING') {
    fetchMock.mockResolvedValueOnce(Response.json({ status, orderStatus }));
  }

  function answerOrder() {
    fetchMock.mockResolvedValueOnce(
      Response.json({
        reference: 'ORD-1',
        items: [
          {
            productName: 'Tenis Nube',
            size: '38',
            quantity: 1,
            unitPriceInCents: 45990000,
            totalInCents: 45990000,
          },
        ],
        subtotalInCents: 45990000,
        baseFeeInCents: 300000,
        deliveryFeeInCents: 800000,
        totalInCents: 47090000,
        currency: 'COP',
      }),
    );
  }

  it('asks for the result until it arrives', async () => {
    jest.useFakeTimers();
    answerStatus('PENDING');
    answerStatus('PENDING');
    answerStatus('APPROVED', 'PAID');
    answerOrder();
    renderPage();

    expect(screen.getByRole('status')).toHaveTextContent(
      'Estamos procesando tu pago. No cierres esta página.',
    );
    await act(() => jest.advanceTimersByTimeAsync(4_100));

    expect(screen.getByText('Tu pago fue aprobado.')).toBeVisible();
    await act(() => jest.advanceTimersByTimeAsync(10_000));
    expect(fetchMock).toHaveBeenCalledTimes(4);
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/v1/orders/ORD-1/transactions/TRX-1',
      expect.objectContaining({
        headers: { Authorization: 'Bearer access-token' },
      }),
    );
  });

  it('confirms the order with its numbers, its products and its total', async () => {
    answerStatus('APPROVED', 'PAID');
    answerOrder();
    const store = renderPage();

    expect(await screen.findByText('Tu pedido está confirmado.')).toBeVisible();
    expect(screen.getByText('ORD-1')).toBeVisible();
    expect(screen.getByText('TRX-1')).toBeVisible();
    expect(await screen.findByText('Tenis Nube')).toBeVisible();
    expect(screen.getByText('$ 470.900')).toBeVisible();
    expect(
      screen.getByRole('link', { name: 'Volver a los productos' }),
    ).toHaveAttribute('href', '/');
    expect(store.getState()).toMatchObject({
      cart: { items: [] },
      delivery: null,
      purchase: { isPaid: true, order: { reference: 'ORD-1' } },
    });
  });

  it('does not confirm an order that was closed before its payment', async () => {
    answerStatus('APPROVED', 'EXPIRED');
    answerOrder();
    renderPage();

    expect(
      await screen.findByText(/vamos a devolverte el dinero/),
    ).toBeVisible();
    expect(screen.queryByText(/confirmado/)).not.toBeInTheDocument();
  });

  it.each([
    ['DECLINED', 'PENDING', 'Tu pago fue rechazado.'],
    ['ERROR', 'PENDING', 'No se pudo completar el pago.'],
    ['DECLINED', 'EXPIRED', 'El tiempo para pagar esta orden terminó.'],
    ['CANCELLED', 'EXPIRED', 'El tiempo para pagar esta orden terminó.'],
  ])(
    'explains a payment in %s of an order in %s and offers another try',
    async (status, orderStatus, message) => {
      answerStatus(status, orderStatus);
      const store = renderPage();

      expect(await screen.findByRole('alert')).toHaveTextContent(message);
      expect(
        screen.getByRole('link', { name: 'Volver a los productos' }),
      ).toHaveAttribute('href', '/');
      expect(store.getState().cart.items).toHaveLength(1);

      await userEvent.click(
        screen.getByRole('link', { name: 'Intentar de nuevo' }),
      );
      expect(screen.getByText('Compra')).toBeVisible();
    },
  );

  it('asks again after an error', async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 500 }));
    answerStatus('APPROVED', 'PAID');
    answerOrder();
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
