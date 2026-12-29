import type { ReactNode } from 'react';

interface LayoutProps {
  children: ReactNode;
}

function Layout({ children }: LayoutProps) {
  return (
    <div className="grid min-h-dvh grid-cols-[minmax(0,1fr)] grid-rows-[auto_1fr_auto]">
      <header className="bg-ink text-canvas">
        <p className="mx-auto max-w-page px-gutter py-4 font-display text-xl uppercase md:px-gutter-wide">
          Shoes Star
        </p>
      </header>
      <main className="mx-auto grid w-full max-w-page grid-cols-[minmax(0,1fr)] content-start gap-6 px-gutter py-8 md:px-gutter-wide md:py-12">
        {children}
      </main>
      <footer className="bg-ink text-canvas">
        <p className="mx-auto max-w-page px-gutter py-6 text-sm md:px-gutter-wide">
          Pago con tarjeta de crédito y envíos en Colombia
        </p>
      </footer>
    </div>
  );
}

export default Layout;
