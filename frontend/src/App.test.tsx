import { render, screen } from '@testing-library/react';
import App from './App.tsx';

describe('App', () => {
  it('shows the title of the page', () => {
    render(<App />);

    expect(
      screen.getByRole('heading', { level: 1, name: 'Zapatillas' }),
    ).toBeInTheDocument();
  });
});
