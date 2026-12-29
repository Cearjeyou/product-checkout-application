import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import Button from './Button.tsx';

describe('Button', () => {
  it('runs its action with the keyboard', async () => {
    const user = userEvent.setup();
    const onClick = jest.fn();
    render(<Button onClick={onClick}>Pagar</Button>);

    await user.tab();
    expect(screen.getByRole('button', { name: 'Pagar' })).toHaveFocus();
    await user.keyboard('{Enter}');
    await user.keyboard(' ');

    expect(onClick).toHaveBeenCalledTimes(2);
  });

  it('does not submit a form unless its type says so', () => {
    render(
      <>
        <Button>Volver</Button>
        <Button type="submit">Continuar</Button>
      </>,
    );

    expect(screen.getByRole('button', { name: 'Volver' })).toHaveAttribute(
      'type',
      'button',
    );
    expect(screen.getByRole('button', { name: 'Continuar' })).toHaveAttribute(
      'type',
      'submit',
    );
  });

  it('does not run its action when it is disabled', async () => {
    const user = userEvent.setup();
    const onClick = jest.fn();
    render(
      <Button variant="secondary" disabled onClick={onClick}>
        Pagar
      </Button>,
    );

    await user.click(screen.getByRole('button', { name: 'Pagar' }));

    expect(onClick).not.toHaveBeenCalled();
  });
});
