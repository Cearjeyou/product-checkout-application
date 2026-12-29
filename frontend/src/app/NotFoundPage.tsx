import ProductListLink from '@/shared/components/ProductListLink.tsx';
import StatusMessage from '@/shared/components/StatusMessage.tsx';

function NotFoundPage() {
  return (
    <>
      <title>Página no encontrada | Shoes Star</title>
      <StatusMessage action={<ProductListLink />}>
        Esta página no existe.
      </StatusMessage>
    </>
  );
}

export default NotFoundPage;
