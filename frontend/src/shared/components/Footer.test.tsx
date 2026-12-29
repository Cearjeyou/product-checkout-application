import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import Footer from './Footer.tsx';

describe('Footer', () => {
  beforeEach(() => {
    render(<Footer />, { wrapper: MemoryRouter });
  });

  it('links only to the pages of the store', () => {
    expect(
      screen.getAllByRole('link').map((link) => link.getAttribute('href')),
    ).toEqual(['/', '/cart']);
  });

  it('shows the rights with the current year', () => {
    expect(
      screen.getByText(
        `© ${new Date().getFullYear()} Shoes Star. Todos los derechos reservados.`,
      ),
    ).toBeInTheDocument();
  });

  it.each(['Instagram', 'Facebook', 'TikTok'])('shows the %s icon', (name) => {
    expect(screen.getByRole('img', { name })).toBeInTheDocument();
  });
});
