import { render, screen } from '@testing-library/react';
import CardDrawing from './CardDrawing.tsx';

const empty = {
  number: '',
  holder: '',
  expiry: '',
  securityCodeLength: 0,
  isFlipped: false,
};

describe('CardDrawing', () => {
  it('shows the empty card with its guides', () => {
    render(<CardDrawing {...empty} />);

    expect(screen.getByText('•••• •••• •••• ••••')).toBeVisible();
    expect(screen.getByText('Nombre en la tarjeta')).toBeVisible();
    expect(screen.getByText('MM / AA')).toBeVisible();
    expect(screen.queryByLabelText('VISA')).not.toBeInTheDocument();
  });

  it('fills the card with what has been written', () => {
    render(
      <CardDrawing
        {...empty}
        number="4242 42"
        holder="Ana Pérez"
        expiry="08 / 29"
      />,
    );

    expect(screen.getByText('4242 42•• •••• ••••')).toBeVisible();
    expect(screen.getByText('Ana Pérez')).toBeVisible();
    expect(screen.getByText('08 / 29')).toBeVisible();
    expect(screen.getAllByLabelText('VISA')).not.toHaveLength(0);
  });

  it('turns around and shows only dots for the security code', () => {
    render(
      <CardDrawing {...empty} number="5555" securityCodeLength={3} isFlipped />,
    );

    expect(screen.getByTestId('card-sides')).toHaveAttribute(
      'data-flipped',
      'true',
    );
    expect(screen.getByText('•••')).toBeVisible();
    expect(screen.getAllByLabelText('MasterCard')).not.toHaveLength(0);
  });

  it('is hidden from screen readers', () => {
    render(<CardDrawing {...empty} number="4242" />);

    expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });
});
