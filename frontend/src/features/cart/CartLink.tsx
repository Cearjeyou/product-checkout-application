import { Link } from 'react-router';
import { useAppSelector } from '@/app/hooks.ts';
import { selectCartUnits } from './cartSlice.ts';

function CartLink() {
  const units = useAppSelector(selectCartUnits);

  return (
    <Link
      to="/cart"
      className="inline-flex min-h-control items-center underline-offset-4 hover:underline"
    >
      Compra ({units})
    </Link>
  );
}

export default CartLink;
