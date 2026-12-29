import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import Layout from './Layout.tsx';

describe('Layout', () => {
  it('shows the content between the header and the footer', () => {
    render(<Layout>Contenido</Layout>, { wrapper: MemoryRouter });

    expect(
      within(screen.getByRole('banner')).getByRole('link', {
        name: 'Shoes Star',
      }),
    ).toHaveAttribute('href', '/');
    expect(screen.getByRole('main')).toHaveTextContent('Contenido');
    expect(screen.getByRole('contentinfo')).toBeInTheDocument();
  });
});
