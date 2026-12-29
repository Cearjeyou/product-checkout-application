import type { ReactNode } from 'react';
import { Link } from 'react-router';
import SocialIcons from './SocialIcons.tsx';

const CURRENT_YEAR = new Date().getFullYear();
const LINK_STYLES =
  'inline-flex min-h-8 items-center underline-offset-4 transition-colors hover:text-accent hover:underline';

function Footer() {
  return (
    <footer className="bg-ink text-canvas">
      <div className="page-container grid gap-10 pt-12 pb-10 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1.5fr_1fr]">
        <div className="grid content-start gap-3">
          <p className="font-display text-title uppercase">Shoes Star</p>
          <p className="max-w-xs text-sm text-canvas/75">
            Calzado para correr, trabajar y celebrar.
          </p>
        </div>
        <FooterSection title="Tienda">
          <ul className="grid gap-1 text-sm">
            <li>
              <Link to="/" className={LINK_STYLES}>
                Todo el calzado
              </Link>
            </li>
            <li>
              <Link to="/cart" className={LINK_STYLES}>
                Tu compra
              </Link>
            </li>
          </ul>
        </FooterSection>
        <FooterSection title="Compra">
          <ul className="grid gap-2.5 pt-1.5 text-sm text-canvas/75">
            <li>Pago con tarjeta VISA o MasterCard</li>
            <li>Hasta 36 cuotas</li>
            <li>Envíos en toda Colombia</li>
          </ul>
        </FooterSection>
        <FooterSection title="Síguenos">
          <div className="pt-1.5">
            <SocialIcons />
          </div>
        </FooterSection>
      </div>
      <div className="page-container">
        <p className="border-t border-canvas/20 py-6 text-xs text-canvas/75">
          © {CURRENT_YEAR} Shoes Star. Todos los derechos reservados.
        </p>
      </div>
    </footer>
  );
}

function FooterSection({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="grid content-start gap-2">
      <h2 className="text-xs tracking-widest text-accent uppercase">{title}</h2>
      {children}
    </section>
  );
}

export default Footer;
