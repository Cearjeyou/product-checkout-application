import { render, screen, within } from '@testing-library/react';
import Layout from './Layout.tsx';

describe('Layout', () => {
  it('shows the content between the header and the footer', () => {
    render(<Layout>Contenido</Layout>);

    expect(
      within(screen.getByRole('banner')).getByText('Shoes Star'),
    ).toBeInTheDocument();
    expect(screen.getByRole('main')).toHaveTextContent('Contenido');
    expect(screen.getByRole('contentinfo')).toBeInTheDocument();
  });
});
