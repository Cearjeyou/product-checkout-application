import { render, screen } from '@testing-library/react';
import SelectField from './SelectField.tsx';

describe('SelectField', () => {
  it('links the label and the error to the list', () => {
    render(
      <SelectField label="Cuotas" error="Elige las cuotas.">
        <option>1 cuota</option>
      </SelectField>,
    );

    const select = screen.getByRole('combobox', { name: 'Cuotas' });

    expect(select).toBeInvalid();
    expect(select).toHaveAccessibleDescription('Elige las cuotas.');
  });

  it('has no error to describe when it is valid', () => {
    render(<SelectField label="Cuotas" />);

    expect(screen.getByRole('combobox')).not.toHaveAttribute(
      'aria-describedby',
    );
  });
});
