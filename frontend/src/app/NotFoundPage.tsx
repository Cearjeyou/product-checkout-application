import { Link } from 'react-router';
import StatusMessage from '@/shared/components/StatusMessage.tsx';

function NotFoundPage() {
  return (
    <>
      <title>Página no encontrada | Shoes Star</title>
      <StatusMessage
        action={
          <Link to="/" className="underline underline-offset-4">
            Ver todo el calzado
          </Link>
        }
      >
        Esta página no existe.
      </StatusMessage>
    </>
  );
}

export default NotFoundPage;
