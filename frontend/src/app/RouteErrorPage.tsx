import Button from '@/shared/components/Button.tsx';
import StatusMessage from '@/shared/components/StatusMessage.tsx';

function RouteErrorPage() {
  return (
    <>
      <title>Error | Shoes Star</title>
      <StatusMessage
        action={
          <Button onClick={() => window.location.reload()}>Reintentar</Button>
        }
      >
        No pudimos abrir esta página. Inténtalo de nuevo.
      </StatusMessage>
    </>
  );
}

export default RouteErrorPage;
