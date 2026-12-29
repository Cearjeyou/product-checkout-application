import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  cleanup,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { routes } from '@/app/routes.tsx';
import { createStore } from '@/app/store.ts';
import { itemAdded } from '@/features/cart/cartSlice.ts';
import CardProvider from '@/features/payment/CardProvider.tsx';
import type { PaymentContracts } from '@/features/payment/paymentContractsQuery.ts';
import type { Product } from '@/features/products/product.ts';
import type { Breakdown } from './summaryQueries.ts';

const productId = '01a2be39-077f-7411-987e-a11652312c06';
const variantId = '01a2be39-0790-7000-8000-000000000038';
const antioquia = '01a2be39-0700-7000-8000-000000000005';
const valle = '01a2be39-0700-7000-8000-000000000076';
const medellin = '01a2be39-0700-7000-8000-000000005001';
const cali = '01a2be39-0700-7000-8000-000000076001';

const product: Product = {
  id: productId,
  name: 'Tenis Nube',
  description: '',
  priceInCents: 45990000,
  currency: 'COP',
  availableUnits: 5,
  isSoldOut: false,
  images: [],
  variants: [
    { id: variantId, size: '38', availableUnits: 5, isSoldOut: false },
  ],
};

const quote: Breakdown = {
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
};
const contracts: PaymentContracts = {
  terms: { url: 'https://contracts.test/terms.pdf', token: 'terms-token' },
  personalData: { url: 'https://contracts.test/data.pdf', token: 'data-token' },
};

const user = userEvent.setup({ delay: null });

describe('checkout', () => {
  let responses: Record<string, () => Response>;

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    jest.spyOn(window, 'scrollTo').mockImplementation(() => {});
    responses = {
      [`products/${productId}`]: () => Response.json(product),
      quotes: () => Response.json(quote),
      'payment-contracts': () => Response.json(contracts),
      departments: () =>
        Response.json({
          data: [
            { id: antioquia, name: 'Antioquia' },
            { id: valle, name: 'Valle del Cauca' },
          ],
        }),
      [`departments/${antioquia}/cities`]: () =>
        Response.json({ data: [{ id: medellin, name: 'Medellín' }] }),
      [`departments/${valle}/cities`]: () =>
        Response.json({ data: [{ id: cali, name: 'Cali' }] }),
    };
    jest
      .spyOn(globalThis, 'fetch')
      .mockImplementation((url) =>
        Promise.resolve(responses[(url as string).replace('/api/v1/', '')]()),
      );
  });

  let historyState: unknown;

  function renderApp(path: string, { isReload = false } = {}) {
    const store = createStore();
    const router = createMemoryRouter(routes, {
      initialEntries: [
        { pathname: path, state: isReload ? historyState : null },
      ],
    });
    router.subscribe(({ location }) => {
      historyState = location.state;
    });

    if (!isReload) {
      store.dispatch(itemAdded({ productId, variantId, quantity: 1 }));
    }

    render(
      <Provider store={store}>
        <QueryClientProvider
          client={
            new QueryClient({ defaultOptions: { queries: { retry: false } } })
          }
        >
          <CardProvider>
            <RouterProvider router={router} />
          </CardProvider>
        </QueryClientProvider>
      </Provider>,
    );

    return store;
  }

  function getField(label: string) {
    return screen.getByLabelText<HTMLInputElement>(label);
  }

  function clickButton(name: string) {
    return user.click(screen.getByRole('button', { name }));
  }

  async function fillCard() {
    await user.click(
      await screen.findByRole('button', { name: 'Pay with credit card' }),
    );
    await screen.findByRole('dialog');
    await fillCardFields();
  }

  async function fillCardFields() {
    await user.type(getField('Número de la tarjeta'), '4242424242424242');
    await user.type(getField('Nombre en la tarjeta'), 'Ana Pérez');
    await user.type(getField('Vencimiento'), '0899');
    await user.type(getField('Código de seguridad'), '123');
    await clickButton('Continuar');
    await screen.findByRole('option', { name: 'Antioquia' });
  }

  async function fillDelivery() {
    await user.type(getField('Número de documento'), '1020304050');
    await user.type(getField('Nombres'), 'Ana');
    await user.type(getField('Apellidos'), 'Pérez');
    await user.type(getField('Correo'), 'ana@example.com');
    await user.type(getField('Teléfono'), '3001234567');
    await user.selectOptions(getField('Departamento'), 'Antioquia');
    await screen.findByRole('option', { name: 'Medellín' });
    await user.selectOptions(getField('Ciudad'), 'Medellín');
    await user.type(getField('Dirección'), 'Calle 10 # 20-30');
  }

  it('goes from the card and the delivery to the summary and back', async () => {
    const store = renderApp('/cart');
    await fillCard();

    expect(screen.getByText('Paso 2 de 2')).toHaveFocus();
    await fillDelivery();
    expect(getField('Teléfono')).toHaveValue('300 123 4567');
    await clickButton('Ver resumen');

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Confirma tu compra',
      }),
    ).toBeVisible();
    expect(store.getState().delivery).toMatchObject({
      documentNumber: '1020304050',
      cityId: medellin,
    });

    await clickButton('Entrega y tarjeta');
    await user.click(
      screen.getByRole('link', { name: 'Editar tarjeta y entrega' }),
    );

    expect(
      await screen.findByRole('dialog', { name: 'Datos de entrega' }),
    ).toBeVisible();
    expect(getField('Nombres')).toHaveValue('Ana');
    expect(getField('Departamento')).toHaveDisplayValue('Antioquia');
    await waitFor(() =>
      expect(getField('Ciudad')).toHaveDisplayValue('Medellín'),
    );
  }, 15000);

  it('keeps what was written when going back to the card', async () => {
    renderApp('/cart');
    await fillCard();
    await user.type(getField('Nombres'), 'Ana');
    await clickButton('Atrás');

    expect(
      screen.getByRole('dialog', { name: 'Tarjeta de crédito' }),
    ).toBeVisible();
    await user.type(getField('Código de seguridad'), '123');
    await clickButton('Continuar');

    await waitFor(() => expect(getField('Nombres')).toHaveValue('Ana'));
  }, 15000);

  it('asks a company for its own data', async () => {
    renderApp('/cart');
    await fillCard();
    await user.selectOptions(getField('Tipo de documento'), 'NIT');

    expect(screen.queryByLabelText('Nombres')).not.toBeInTheDocument();
    expect(getField('Razón social')).toBeVisible();

    await user.type(getField('Número de documento'), '900373115');
    await user.type(getField('Dígito de verificación'), '4');
    await user.tab();
    await waitFor(() =>
      expect(getField('Dígito de verificación')).toHaveAccessibleDescription(
        'Este dígito no corresponde al NIT.',
      ),
    );

    await user.type(getField('Número de documento'), '{Backspace}');
    await waitFor(() => expect(getField('Dígito de verificación')).toBeValid());
  }, 15000);

  it('shows the errors next to each field and does not continue', async () => {
    renderApp('/cart');
    await fillCard();
    await clickButton('Ver resumen');

    await waitFor(() =>
      expect(getField('Correo')).toHaveAccessibleDescription(
        'Escribe un correo válido.',
      ),
    );
    expect(getField('Departamento')).toHaveAccessibleDescription(
      'Elige un departamento.',
    );
    expect(getField('Número de documento')).toHaveFocus();
    expect(screen.getByRole('dialog')).toBeVisible();
  }, 15000);

  it('chooses the city among the ones of the department', async () => {
    renderApp('/cart');
    await fillCard();

    expect(getField('Ciudad')).toBeDisabled();
    await user.selectOptions(getField('Departamento'), 'Antioquia');
    await screen.findByRole('option', { name: 'Medellín' });
    await user.selectOptions(getField('Ciudad'), 'Medellín');
    await user.selectOptions(getField('Departamento'), 'Valle del Cauca');

    expect(
      await screen.findByRole('option', { name: 'Cali' }),
    ).toBeInTheDocument();
    expect(getField('Ciudad')).toHaveValue('');
    expect(
      screen.queryByRole('option', { name: 'Medellín' }),
    ).not.toBeInTheDocument();
  }, 15000);

  it('loads the cities again after an error', async () => {
    const loadCities = responses[`departments/${antioquia}/cities`];
    responses[`departments/${antioquia}/cities`] = () =>
      new Response(null, { status: 500 });
    renderApp('/cart');
    await fillCard();
    await user.selectOptions(getField('Departamento'), 'Antioquia');

    const alert = await screen.findByText(/No pudimos cargar las ciudades/);
    responses[`departments/${antioquia}/cities`] = loadCities;
    await user.click(within(alert).getByRole('button', { name: 'Reintentar' }));

    expect(
      await screen.findByRole('option', { name: 'Medellín' }),
    ).toBeInTheDocument();
  }, 15000);

  function reload(path: string) {
    cleanup();
    renderApp(path, { isReload: true });
  }

  it('opens the card again after a reload and keeps what was written', async () => {
    renderApp('/cart');
    await fillCard();
    await user.type(getField('Nombres'), 'Ana');
    await user.type(getField('Teléfono'), '300');

    reload('/cart');

    expect(
      await screen.findByRole('dialog', { name: 'Tarjeta de crédito' }),
    ).toBeVisible();
    expect(getField('Número de la tarjeta')).toHaveValue('');

    await fillCardFields();
    await waitFor(() => expect(getField('Nombres')).toHaveValue('Ana'));
    expect(getField('Teléfono')).toHaveValue('300');
  }, 15000);

  it('stays closed after a reload when the customer closed it', async () => {
    renderApp('/cart');
    await fillCard();
    await user.type(getField('Nombres'), 'Ana');
    await clickButton('Cerrar');

    reload('/cart');
    await screen.findByRole('button', { name: 'Pay with credit card' });

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  }, 15000);

  it('asks for the card again when the summary is reloaded', async () => {
    renderApp('/cart');
    await fillCard();
    await fillDelivery();
    await clickButton('Ver resumen');
    await screen.findByRole('heading', { name: 'Confirma tu compra' });

    reload('/summary');

    expect(
      await screen.findByRole('dialog', { name: 'Tarjeta de crédito' }),
    ).toBeVisible();
    await fillCardFields();
    await waitFor(() =>
      expect(getField('Dirección')).toHaveValue('Calle 10 # 20-30'),
    );
  }, 15000);

  it.each(['/summary', '/payment'])(
    'goes to the cart from %s without the previous steps',
    async (path) => {
      renderApp(path);

      expect(
        await screen.findByRole('heading', { level: 1, name: 'Tu compra' }),
      ).toBeVisible();
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    },
  );
});
