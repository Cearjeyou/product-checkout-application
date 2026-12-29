import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import CardProvider from './CardProvider.tsx';
import { useCard } from './cardContext.ts';
import PayWithCardButton from './PayWithCardButton.tsx';

function SavedCard() {
  return <output>{JSON.stringify(useCard().card)}</output>;
}

describe('PayWithCardButton', () => {
  const user = userEvent.setup();

  beforeEach(() => {
    localStorage.clear();
  });

  async function openForm() {
    render(
      <CardProvider>
        <PayWithCardButton disabled={false} />
        <SavedCard />
      </CardProvider>,
    );
    await user.click(
      screen.getByRole('button', { name: 'Pay with credit card' }),
    );
  }

  async function fillForm() {
    await user.type(getField('Número de la tarjeta'), '4242424242424242');
    await user.type(getField('Nombre en la tarjeta'), 'Ana Pérez');
    await user.type(getField('Vencimiento'), '0899');
    await user.type(getField('Código de seguridad'), '123');
    await user.selectOptions(getField('Cuotas'), '3 cuotas');
  }

  function getField(label: string) {
    return screen.getByLabelText<HTMLInputElement>(label);
  }

  function submit() {
    return user.click(screen.getByRole('button', { name: 'Continuar' }));
  }

  async function submitAndClose() {
    await submit();
    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    );
  }

  async function expectError(label: string, message: string) {
    await waitFor(() =>
      expect(getField(label)).toHaveAccessibleDescription(message),
    );
  }

  it('asks for the card in a modal', async () => {
    await openForm();

    expect(
      screen.getByRole('dialog', { name: 'Tarjeta de crédito' }),
    ).toBeVisible();
  });

  it('formats the fields and draws the card while writing', async () => {
    await openForm();
    await fillForm();

    expect(getField('Número de la tarjeta')).toHaveValue('4242 4242 4242 4242');
    expect(getField('Vencimiento')).toHaveValue('08 / 99');
    expect(screen.getByText('4242 4242 4242 4242')).toBeVisible();
    expect(screen.getByRole('img', { name: 'VISA' })).toBeVisible();
  });

  it('turns the card around only while the security code is being written', async () => {
    await openForm();
    const sides = screen.getByTestId('card-sides');

    await user.click(getField('Código de seguridad'));
    expect(sides).toHaveAttribute('data-flipped', 'true');

    await user.click(getField('Vencimiento'));
    expect(sides).toHaveAttribute('data-flipped', 'false');
  });

  it('keeps the caret in place when a digit in the middle changes', async () => {
    await openForm();
    const number = getField('Número de la tarjeta');
    await user.type(number, '424242424242');

    await user.type(number, '9', {
      initialSelectionStart: 6,
      initialSelectionEnd: 6,
    });

    expect(number).toHaveValue('4242 4924 2424 2');
    expect(number.selectionStart).toBe(7);
  });

  it('keeps the card in memory and closes', async () => {
    await openForm();
    await fillForm();
    await submitAndClose();

    expect(JSON.parse(screen.getByRole('status').textContent)).toEqual({
      number: '4242 4242 4242 4242',
      holder: 'Ana Pérez',
      expiry: '08 / 99',
      securityCode: '123',
      installments: 3,
    });
    expect(localStorage).toHaveLength(0);
  });

  it('asks only for the security code when it opens again', async () => {
    await openForm();
    await fillForm();
    await submitAndClose();
    await user.click(
      screen.getByRole('button', { name: 'Pay with credit card' }),
    );

    expect(getField('Número de la tarjeta')).toHaveValue('4242 4242 4242 4242');
    expect(getField('Nombre en la tarjeta')).toHaveValue('Ana Pérez');
    expect(getField('Vencimiento')).toHaveValue('08 / 99');
    expect(getField('Cuotas')).toHaveValue('3');
    expect(getField('Código de seguridad')).toHaveValue('');
  });

  it('shows each error next to its field and does not continue', async () => {
    await openForm();
    await submit();

    await expectError(
      'Número de la tarjeta',
      'Escribe los 16 dígitos de la tarjeta.',
    );
    await expectError(
      'Nombre en la tarjeta',
      'Escribe el nombre como aparece en la tarjeta.',
    );
    await expectError('Vencimiento', 'Escribe el vencimiento como MM / AA.');
    await expectError(
      'Código de seguridad',
      'Escribe los 3 dígitos del código.',
    );
    await waitFor(() => expect(getField('Número de la tarjeta')).toHaveFocus());
    expect(screen.getByRole('dialog')).toBeVisible();
  });

  it('checks a field when leaving it and clears the error when fixed', async () => {
    await openForm();
    const expiry = getField('Vencimiento');

    await user.type(expiry, '0120');
    expect(expiry).toBeValid();
    await user.tab();
    await expectError('Vencimiento', 'Esta tarjeta está vencida.');

    await user.clear(expiry);
    await user.type(expiry, '0199');
    await waitFor(() => expect(expiry).toBeValid());
  });

  it('needs its provider', () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});

    expect(() => render(<PayWithCardButton disabled />)).toThrow(
      'useCard must be used inside CardProvider',
    );
  });
});
