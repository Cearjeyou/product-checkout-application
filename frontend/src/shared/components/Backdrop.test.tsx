import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import Backdrop from './Backdrop.tsx';
import Button from './Button.tsx';

function renderBackdrop() {
  render(
    <Backdrop
      title="Resumen"
      backLabel="Datos de entrega"
      backContent={<a href="#direccion">Cambiar dirección</a>}
    >
      <Button>Pagar</Button>
    </Backdrop>,
  );
  return {
    user: userEvent.setup(),
    toggle: screen.getByRole('button', { name: 'Datos de entrega' }),
    backContent: screen.getByText('Cambiar dirección'),
    frontContent: screen.getByText('Pagar'),
  };
}

describe('Backdrop', () => {
  it('starts with the front layer active', () => {
    const { toggle, backContent, frontContent } = renderBackdrop();

    expect(screen.getByRole('region', { name: 'Resumen' })).toBeVisible();
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(backContent.closest('[inert]')).not.toBeNull();
    expect(frontContent.closest('[inert]')).toBeNull();
  });

  it('opens and closes the back layer with the keyboard', async () => {
    const { user, toggle, backContent, frontContent } = renderBackdrop();

    await user.tab();
    expect(toggle).toHaveFocus();
    await user.keyboard('{Enter}');

    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(backContent.closest('[inert]')).toBeNull();
    expect(frontContent.closest('[inert]')).not.toBeNull();

    await user.keyboard(' ');

    expect(toggle).toHaveAttribute('aria-expanded', 'false');
  });

  it('closes with Escape and returns the focus to its button', async () => {
    const { user, toggle, backContent } = renderBackdrop();
    await user.click(toggle);
    await user.tab();
    expect(backContent).toHaveFocus();

    await user.keyboard('{Escape}');

    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(toggle).toHaveFocus();
  });

  it('ignores other keys while it is open', async () => {
    const { user, toggle } = renderBackdrop();
    await user.click(toggle);

    await user.keyboard('a');

    expect(toggle).toHaveAttribute('aria-expanded', 'true');
  });

  it('closes when the user presses the front layer', async () => {
    const { user, toggle, frontContent } = renderBackdrop();
    await user.click(toggle);

    await user.click(frontContent);

    expect(toggle).toHaveAttribute('aria-expanded', 'false');
  });
});
