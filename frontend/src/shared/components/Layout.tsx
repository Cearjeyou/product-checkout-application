import type { ReactNode } from 'react';
import { Link } from 'react-router';
import Footer from './Footer.tsx';

interface LayoutProps {
  children: ReactNode;
  headerAction?: ReactNode;
}

function Layout({ children, headerAction }: LayoutProps) {
  return (
    <div className="grid min-h-dvh grid-cols-[minmax(0,1fr)] grid-rows-[auto_1fr_auto]">
      <header className="bg-ink text-canvas">
        <div className="page-container flex items-center justify-between gap-4 py-2">
          <Link
            to="/"
            className="inline-flex min-h-control items-center font-display text-2xl uppercase md:text-3xl"
          >
            Shoes Star
          </Link>
          {headerAction}
        </div>
      </header>
      <main>{children}</main>
      <Footer />
    </div>
  );
}

export default Layout;
