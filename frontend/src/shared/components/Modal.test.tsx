import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import Button from './Button.tsx';
import FormField from './FormField.tsx';
import Modal from './Modal.tsx';

function renderModal() {
  render(
    <Modal title="Datos de pago" trigger={<Button>Pagar con tarjeta</Button>}>
      <FormField label="Número de tarjeta" />
    </Modal>,
  );
  return {
    user: userEvent.setup(),
    trigger: screen.getByRole('button', { name: 'Pagar con tarjeta' }),
  };
}

describe('Modal', () => {
  it('opens with the keyboard and moves the focus inside', async () => {
    const { user } = renderModal();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    await user.tab();
    await user.keyboard('{Enter}');

    const dialog = screen.getByRole('dialog', { name: 'Datos de pago' });
    expect(dialog).toContainElement(document.activeElement as HTMLElement);
  });

  it('keeps the focus inside while it is open', async () => {
    const { user, trigger } = renderModal();
    await user.click(trigger);
    const closeButton = screen.getByRole('button', { name: 'Cerrar' });
    const input = screen.getByLabelText('Número de tarjeta');

    expect(closeButton).toHaveFocus();
    await user.tab();
    expect(input).toHaveFocus();
    await user.tab();
    expect(closeButton).toHaveFocus();
    await user.tab({ shift: true });
    expect(input).toHaveFocus();
  });

  it('closes with Escape and returns the focus to its trigger', async () => {
    const { user, trigger } = renderModal();
    await user.click(trigger);

    await user.keyboard('{Escape}');

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  it('closes with its close button', async () => {
    const { user, trigger } = renderModal();
    await user.click(trigger);

    await user.keyboard('{Enter}');

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  it('stays open when the user presses outside', async () => {
    const { trigger } = renderModal();
    const user = userEvent.setup({ pointerEventsCheck: 0 });
    await user.click(trigger);

    await user.click(document.body);

    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('can be controlled from outside', async () => {
    const user = userEvent.setup();
    const onOpenChange = jest.fn();
    render(
      <Modal
        title="Datos de pago"
        trigger={<Button>Pagar con tarjeta</Button>}
        open
        onOpenChange={onOpenChange}
      >
        Contenido
      </Modal>,
    );

    await user.keyboard('{Escape}');

    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });
});
