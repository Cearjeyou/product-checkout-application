import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import type { Delivery } from '@/features/delivery/deliverySchema.ts';
import type { Card } from '@/features/payment/cardSchema.ts';
import OrderSummary from './OrderSummary.tsx';

const items = [
  { productId: 'running', variantId: 'running-38', quantity: 2 },
  { productId: 'derby', variantId: 'derby-41', quantity: 1 },
];
const person: Delivery = {
  documentType: 'CC',
  documentNumber: '1.020.304.050',
  verificationDigit: '',
  firstName: 'Ana',
  lastName: 'Pérez',
  businessName: '',
  email: 'ana@example.com',
  phone: '300 123 4567',
  departmentId: 'antioquia',
  cityId: 'medellin',
  addressLine: 'Calle 10 # 20-30',
  additionalDetails: 'Apto 301',
};
const visa: Card = {
  number: '4242 4242 4242 4242',
  holder: 'Ana Pérez',
  expiry: '08 / 99',
  securityCode: '123',
  installments: 3,
};
const quote = {
  items: [
    {
      variantId: 'running-38',
      productName: 'Tenis Nube',
      size: '38',
      quantity: 2,
      unitPriceInCents: 45990000,
      totalInCents: 91980000,
    },
    {
      variantId: 'derby-41',
      productName: 'Derby Café',
      size: '41',
      quantity: 1,
      unitPriceInCents: 34990000,
      totalInCents: 34990000,
    },
  ],
  subtotalInCents: 126970000,
  baseFeeInCents: 300000,
  deliveryFeeInCents: 800000,
  totalInCents: 128070000,
  currency: 'COP',
};

describe('OrderSummary', () => {
  const fetchMock = jest.spyOn(globalThis, 'fetch');
  let responses: Record<string, () => Promise<Response>>;

  function fail(status: number) {
    return () => Promise.resolve(new Response(null, { status }));
  }

  function answer(body: unknown) {
    return () => Promise.resolve(Response.json(body));
  }

  beforeEach(() => {
    responses = {
      quotes: answer(quote),
      'payment-contracts': answer({
        terms: { url: 'https://contracts.test/terms.pdf', token: 'a' },
        personalData: { url: 'https://contracts.test/data.pdf', token: 'b' },
      }),
      departments: answer({ data: [{ id: 'antioquia', name: 'Antioquia' }] }),
      'departments/antioquia/cities': answer({
        data: [{ id: 'medellin', name: 'Medellín' }],
      }),
    };
    fetchMock
      .mockReset()
      .mockImplementation((url) =>
        responses[(url as string).replace('/api/v1/', '')](),
      );
  });

  function renderSummary({ delivery = person, card = visa } = {}) {
    render(
      <QueryClientProvider
        client={
          new QueryClient({ defaultOptions: { queries: { retry: false } } })
        }
      >
        <MemoryRouter>
          <OrderSummary items={items} delivery={delivery} card={card} />
        </MemoryRouter>
      </QueryClientProvider>,
    );
  }

  function findPayButton() {
    return screen.findByRole('button', { name: /^Pagar \$\s1\.280\.700$/ });
  }

  it('shows the products and the amounts that the API gives', async () => {
    renderSummary();

    const [running, derby] = within(
      await screen.findByRole('list', { name: 'Productos' }),
    ).getAllByRole('listitem');

    expect(running).toHaveTextContent('Tenis Nube');
    expect(running).toHaveTextContent('Talla 38 · 2 × $ 459.900');
    expect(running).toHaveTextContent('$ 919.800');
    expect(derby).toHaveTextContent('Derby Café');
    expect(
      screen.getAllByRole('definition').map((amount) => amount.textContent),
    ).toEqual([
      '$\u00a01.269.700',
      '$\u00a03.000',
      '$\u00a08.000',
      '$\u00a01.280.700',
    ]);
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/v1/quotes',
      expect.objectContaining({
        body: JSON.stringify({
          items: items.map(({ variantId, quantity }) => ({
            variantId,
            quantity,
          })),
          cityId: 'medellin',
        }),
      }),
    );
  });

  it('allows the payment only with the two contracts accepted', async () => {
    renderSummary();
    const pay = await findPayButton();
    const terms = await screen.findByRole('checkbox', { name: /términos/ });
    const personalData = screen.getByRole('checkbox', { name: /datos/ });

    expect(pay).toBeDisabled();
    await userEvent.click(terms);
    expect(pay).toBeDisabled();
    await userEvent.click(personalData);
    expect(pay).toBeEnabled();
    await userEvent.click(terms);
    expect(pay).toBeDisabled();

    expect(screen.getByRole('link', { name: /términos/ })).toHaveAttribute(
      'href',
      'https://contracts.test/terms.pdf',
    );
    expect(screen.getByRole('link', { name: /datos/ })).toHaveAttribute(
      'href',
      'https://contracts.test/data.pdf',
    );
  });

  it('shows the delivery and the end of the card behind', async () => {
    renderSummary();
    await userEvent.click(
      screen.getByRole('button', { name: 'Entrega y tarjeta' }),
    );

    expect(screen.getByText('Ana Pérez')).toBeVisible();
    expect(
      screen.getByText('Cédula de ciudadanía 1.020.304.050'),
    ).toBeVisible();
    expect(screen.getByText('+57 300 123 4567')).toBeVisible();
    expect(screen.getByText('Calle 10 # 20-30, Apto 301')).toBeVisible();
    expect(await screen.findByText('Medellín, Antioquia')).toBeVisible();
    expect(screen.getByText('VISA terminada en 4242')).toBeVisible();
    expect(screen.getByText('3 cuotas')).toBeVisible();
    expect(screen.queryByText(/4242 4242/)).not.toBeInTheDocument();
  });

  it('shows the data of a company', async () => {
    renderSummary({
      delivery: {
        ...person,
        documentType: 'NIT',
        documentNumber: '900373115',
        verificationDigit: '3',
        businessName: 'Zapatos SAS',
      },
      card: { ...visa, number: '5555 5555 5555 4444', installments: 1 },
    });

    expect(await screen.findByText('Zapatos SAS')).toBeInTheDocument();
    expect(screen.getByText('NIT 900373115-3')).toBeInTheDocument();
    expect(
      screen.getByText('MasterCard terminada en 4444'),
    ).toBeInTheDocument();
    expect(screen.getByText('1 cuota')).toBeInTheDocument();
  });

  it('shows that the total is being calculated', () => {
    responses.quotes = () => new Promise(() => {});
    renderSummary();

    expect(screen.getByRole('status')).toHaveTextContent('Calculando el total');
  });

  it('calculates the total again after an error', async () => {
    responses.quotes = fail(500);
    renderSummary();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No pudimos calcular el total. Inténtalo de nuevo.',
    );
    responses.quotes = answer(quote);
    await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }));

    expect(await findPayButton()).toBeVisible();
  });

  it('sends back to the cart when something is no longer sold', async () => {
    responses.quotes = fail(404);
    renderSummary();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Tu compra cambió. Revísala para continuar.',
    );
    expect(screen.getByRole('link', { name: 'Ver compra' })).toHaveAttribute(
      'href',
      '/cart',
    );
  });

  it('keeps the amounts and blocks the payment without the contracts', async () => {
    const loadContracts = responses['payment-contracts'];
    responses['payment-contracts'] = fail(503);
    renderSummary();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No pudimos cargar los contratos',
    );
    expect(await findPayButton()).toBeDisabled();

    responses['payment-contracts'] = loadContracts;
    await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }));

    expect(
      await screen.findByRole('checkbox', { name: /términos/ }),
    ).not.toBeChecked();
  });
});
