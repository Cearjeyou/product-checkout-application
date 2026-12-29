import { Link } from 'react-router';

function ProductListLink() {
  return (
    <Link
      to="/"
      className="inline-flex min-h-control items-center underline underline-offset-4"
    >
      Ver todo el calzado
    </Link>
  );
}

export default ProductListLink;
