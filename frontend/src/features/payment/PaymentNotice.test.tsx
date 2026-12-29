import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router';
import { createStore } from '@/app/store.ts';
import PaymentNotice from './PaymentNotice.tsx';
import {
  orderPlaced,
  purchaseCompleted,
  purchaseStarted,
} from './purchaseSlice.ts';

describe('PaymentNotice', () => {
  const fetchMock = jest.spyOn(globalThis, 'fetch');

  beforeEach(() => {
    jest.useFakeTimers();
    localStorage.clear();
    sessionStorage.clear();
    fetchMock.mockReset();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  function answer(status: string, installments: number | null = 1) {
    fetchMock.mockResolvedValueOnce(Response.json({ status, installments }));
  }

  async function renderNotice({ path = '/', isPaid = false } = {}) {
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

    if (isPaid) {
      store.dispatch(purchaseCompleted());
    }

    render(
      <Provider store={store}>
        <QueryClientProvider
          client={
            new QueryClient({ defaultOptions: { queries: { retry: false } } })
          }
        >
          <MemoryRouter initialEntries={[path]}>
            <PaymentNotice />
          </MemoryRouter>
        </QueryClientProvider>
      </Provider>,
    );
    await wait(10);
  }

  function wait(milliseconds: number) {
    return act(() => jest.advanceTimersByTimeAsync(milliseconds));
  }

  it('links to the payment in progress and then to its result', async () => {
    answer('PENDING');
    answer('DECLINED');
    await renderNotice();

    expect(screen.getByRole('status')).toHaveTextContent(
      'Tienes un pago en proceso.',
    );
    expect(screen.getByRole('link', { name: 'Ver estado' })).toHaveAttribute(
      'href',
      '/payment',
    );

    await wait(2_100);

    expect(screen.getByRole('status')).toHaveTextContent(
      'Ya hay un resultado de tu pago.',
    );
    expect(screen.getByRole('link', { name: 'Ver resultado' })).toHaveAttribute(
      'href',
      '/payment',
    );
  });

  it('announces an approval that nobody has seen', async () => {
    answer('APPROVED');
    await renderNotice();

    expect(
      screen.getByRole('link', { name: 'Ver resultado' }),
    ).toBeInTheDocument();
  });

  it.each([
    ['was not sent', 'PENDING', null],
    ['was declined and seen', 'DECLINED', 1],
  ])('says nothing of a payment that %s', async (_case, status, sent) => {
    answer(status, sent);
    await renderNotice();

    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it.each([{ path: '/payment' }, { isPaid: true }])(
    'does not ask for the payment with %j',
    async (options) => {
      await renderNotice(options);

      expect(fetchMock).not.toHaveBeenCalled();
      expect(screen.queryByRole('status')).not.toBeInTheDocument();
    },
  );
});
