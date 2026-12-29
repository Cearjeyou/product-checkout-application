import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import FormField from './FormField.tsx';

describe('FormField', () => {
  it('links its label to the input', async () => {
    const user = userEvent.setup();
    render(<FormField label="Correo electrónico" type="email" />);

    await user.click(screen.getByText('Correo electrónico'));
    await user.keyboard('ana@example.com');

    expect(screen.getByLabelText('Correo electrónico')).toHaveValue(
      'ana@example.com',
    );
  });

  it('is not marked as invalid without an error', () => {
    render(<FormField label="Nombre" />);

    const input = screen.getByRole('textbox', { name: 'Nombre' });
    expect(input).toBeValid();
    expect(input).not.toHaveAccessibleDescription();
  });

  it('shows its error message and links it to the input', () => {
    render(<FormField label="Nombre" error="Escribe tu nombre" />);

    const input = screen.getByRole('textbox', { name: 'Nombre' });
    expect(screen.getByText('Escribe tu nombre')).toBeVisible();
    expect(input).toBeInvalid();
    expect(input).toHaveAccessibleDescription('Escribe tu nombre');
  });
});
